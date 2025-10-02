// server.js
// Node 18+ recommended
// ================================================
// Noodle Shop API + Next.js Custom Server
// ================================================

import express from "express";
import fs from "fs/promises";
import helmet from "helmet";
import cors from "cors";
import { v4 as uuidv4 } from "uuid";
import { fileURLToPath } from "url";
import PDFDocument from "pdfkit";
import next from "next";
import multer from "multer";
import path from "path";

const dev = process.env.NODE_ENV !== "production";
const appNext = next({ dev });
const handle = appNext.getRequestHandler();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;

async function main() {
  await appNext.prepare();
  const app = express();

  // ---------- Middleware ----------
  app.use(express.json({ limit: "1mb" }));
  app.use(cors());
  app.use(helmet({ contentSecurityPolicy: false }));

  // ---------- Data Directory ----------
  const dataDir = path.join(__dirname, "data");
  await fs.mkdir(dataDir, { recursive: true });

  // ---------- Utility: JSON IO with queue lock ----------
  let fileLock = Promise.resolve();

  async function readJSON(file) {
    const filePath = path.join(dataDir, `${file}.json`);
    try {
      const raw = await fs.readFile(filePath, "utf8");
      return JSON.parse(raw.replace(/^\uFEFF/, "").trim());
    } catch (err) {
      if (err.code === "ENOENT") return [];
      throw err;
    }
  }

  async function writeJSON(name, data) {
    const filePath = path.join(__dirname, "data", `${name}.json`);
    const tmpPath = `${filePath}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2));
    await fs.rename(tmpPath, filePath);
  }

  async function updateJSON(file, updater) {
    return (fileLock = fileLock.then(async () => {
      const data = await readJSON(file);
      const updated = await updater(data);
      await writeJSON(file, updated);
      return updated;
    }));
  }

  // ---------- SSE ----------
  let clients = [];
  function broadcast(event, payload) {
    const data = `event: ${event}\n` + `data: ${JSON.stringify(payload)}\n\n`;
    clients.forEach((res) => {
      try {
        res.write(data);
      } catch (e) {
        console.error("SSE client write error:", e);
      }
    });
  }

  app.get("/api/events", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    res.write("\n");

    clients.push(res);
    req.on("close", () => {
      clients = clients.filter((c) => c !== res);
    });
  });

  // ---------- Validation & Helpers ----------
  function check(cond, msg, status = 400) {
    if (!cond) {
      const err = new Error(msg);
      err.status = status;
      throw err;
    }
  }

  function pickBestFitTableByCapacity(tables, people) {
    const candidates = tables.filter(
      (t) => Number(t.capacity) >= Number(people) && t.status === "available"
    );
    if (candidates.length === 0) return [];
    candidates.sort(
      (a, b) => a.capacity - b.capacity || String(a.id).localeCompare(String(b.id))
    );
    return candidates;
  }

  const isNonEmptyStr = (s) => typeof s === "string" && s.trim() !== "";
  const isPositiveInt = (n) => Number.isInteger(n) && n > 0;
  const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  const isISODate = (s) => !Number.isNaN(Date.parse(String(s)));
  const isPhone = (s) => /^0\d{8,9}$/.test(s);
  const isPrice = (n) => typeof n === "number" && n >= 0 && n < 10000;
  const isQty = (n) => Number.isInteger(n) && n > 0 && n <= 100;
  const isPeople = (n) => Number.isInteger(n) && n > 0 && n <= 20;

  function nowUTC() {
    return new Date().toISOString();
  }
  function toBangkokTime(isoStr) {
    return new Date(isoStr).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
  }

  const wrap = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

  // ---------- CRUD Routes ----------
  function crudRoutes(resource, validate) {
    const file = resource;

    app.get(`/api/${resource}`, wrap(async (_req, res) => {
      const data = await readJSON(file);
      res.json(data);
    }));

    app.get(`/api/${resource}/:id`, wrap(async (req, res) => {
      const data = await readJSON(file);
      const item = data.find((x) => x.id === req.params.id);
      check(item, `${resource} not found`, 404);
      res.json(item);
    }));

    app.post(`/api/${resource}`, wrap(async (req, res) => {
      const data = await readJSON(file);
      const body = req.body || {};
      if (validate) await validate(body, true);

      const newItem = { ...body };
      if (!newItem.id) {
        newItem.id = uuidv4();
      }

      data.push(newItem);
      await writeJSON(file, data);
      broadcast(`${resource}:created`, newItem);
      res.status(201).json(newItem);
    }));

    app.put(`/api/${resource}/:id`, wrap(async (req, res) => {
      const data = await readJSON(file);
      const idx = data.findIndex((x) => x.id === req.params.id);
      check(idx !== -1, `${resource} not found`, 404);
      const body = req.body || {};
      if (validate) await validate(body, false);
      const updated = { ...data[idx], ...body, id: req.params.id };
      data[idx] = updated;
      await writeJSON(file, data);
      broadcast(`${resource}:updated`, updated);
      res.json(updated);
    }));

    app.delete(`/api/${resource}/:id`, wrap(async (req, res) => {
      const data = await readJSON(file);
      const idx = data.findIndex((x) => x.id === req.params.id);
      check(idx !== -1, `${resource} not found`, 404);
      const removed = data.splice(idx, 1)[0];
      await writeJSON(file, data);
      broadcast(`${resource}:deleted`, removed);
      res.json({ success: true });
    }));
  }

  // ---------- Entities CRUD ----------
  crudRoutes("tables", (b, isNew) => {
    assert(isNonEmptyStr(b.id) || !isNew, "id ต้องไม่ว่าง");
    assert(isPositiveInt(b.capacity), "capacity ต้องเป็นจำนวนเต็มบวก");
    assert(["available", "occupied", "reserved"].includes(b.status), "status ไม่ถูกต้อง");
    if (b.qr !== undefined) assert(isNonEmptyStr(b.qr), "qr ต้องไม่ว่าง");
  });

  // ---------- Menus CRUD + Image Upload ----------
  const uploadDir = path.join(__dirname, "public", "uploads", "menus");
  await fs.mkdir(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, uuidv4() + ext);
    },
  });

  const upload = multer({ storage });

  // อัปเดตหรือเพิ่ม recipe ของเมนู

  // ฟังก์ชันช่วย update recipes
  async function updateRecipe(menuId, ingredients) {
    const recipes = await readJSON("recipes");

    const idx = recipes.findIndex(r => r.menuId === menuId);
    if (idx >= 0) {
      recipes[idx].ingredients = ingredients;
    } else {
      recipes.push({ menuId, ingredients });
    }

    await writeJSON("recipes", recipes);
  }

  // POST /api/menus
  // POST /api/menus
  app.post("/api/menus", upload.single("image"), wrap(async (req, res) => {
    const menus = await readJSON("menus");
    const recipes = await readJSON("recipes");

    const { name, category, price, description } = req.body;
    const ingredients = JSON.parse(req.body.ingredients || "[]");

    const newMenuId = `M${String(menus.length + 1).padStart(3, "0")}`;

    const newMenu = {
      id: newMenuId,
      name,
      category,
      price: Number(price),
      description,
      image: req.file ? `/uploads/menus/${req.file.filename}` : "",  // ✅ path ให้ตรงโฟลเดอร์
      ingredients: ingredients.map((i) => i.ingredientId), // เก็บแค่ id ใน menus.json
    };

    menus.push(newMenu);
    await writeJSON("menus", menus);

    // เขียน recipes ด้วย amount/unit
    const recipePayload = {
      menuId: newMenuId,
      ingredients: ingredients.map(i => ({
        ingredientId: i.ingredientId,
        amount: Number(i.amount ?? 1),
        unit: i.unit || "",
      })),
    };
    recipes.push(recipePayload);
    await writeJSON("recipes", recipes);

    // ✅ enrich ก่อนส่งกลับ
    const allIngs = await readJSON("ingredients");
    const ingObjects = recipePayload.ingredients.map(ri => {
      const found = allIngs.find(x => x.id === ri.ingredientId);
      return {
        ingredientId: ri.ingredientId,
        name: found ? found.name : ri.ingredientId,
        amount: Number(ri.amount ?? 1),
        unit: ri.unit || (found?.unit ?? ""),
      };
    });

    res.json({ ...newMenu, ingredients: ingObjects });
  }));

  // PUT /api/menus/:id
  app.put("/api/menus/:id", upload.single("image"), wrap(async (req, res) => {
    const menus = await readJSON("menus");
    const recipes = await readJSON("recipes");

    const { name, category, price, description } = req.body;
    const ingredients = JSON.parse(req.body.ingredients || "[]");

    const idx = menus.findIndex(m => m.id === req.params.id);
    assert(idx !== -1, "Menu not found", 404);

    // ✅ อัปเดตเมนูใน menus.json
    menus[idx] = {
      ...menus[idx],
      name,
      category,
      price: Number(price),
      description,
      image: req.file ? `/uploads/menus/${req.file.filename}` : menus[idx].image,
      ingredients: ingredients.map(i => i.ingredientId),
    };
    await writeJSON("menus", menus);

    // ✅ อัปเดต recipes.json
    const rIdx = recipes.findIndex(r => r.menuId === req.params.id);
    if (rIdx !== -1) {
      recipes[rIdx] = {
        menuId: req.params.id,
        ingredients: ingredients.map(i => ({
          ingredientId: i.ingredientId,
          amount: i.amount || 1,
          unit: i.unit || "",
        })),
      };
    } else {
      // ถ้ายังไม่มี recipe ของเมนูนี้ ให้สร้างใหม่
      recipes.push({
        menuId: req.params.id,
        ingredients: ingredients.map(i => ({
          ingredientId: i.ingredientId,
          amount: i.amount || 1,
          unit: i.unit || "",
        })),
      });
    }
    await writeJSON("recipes", recipes);

    res.json(menus[idx]);
  }));

  // GET all menus (with ingredients detail)
  app.get("/api/menus", wrap(async (_req, res) => {
    const menus = await readJSON("menus");
    const recipes = await readJSON("recipes");
    const ingredients = await readJSON("ingredients");

    const enriched = menus.map(m => {
      const recipe = recipes.find(r => r.menuId === m.id);
      const ingObjects = (recipe?.ingredients || []).map(ri => {
        const found = ingredients.find(i => i.id === ri.ingredientId);
        return {
          ingredientId: ri.ingredientId,
          name: found ? found.name : ri.ingredientId,
          amount: ri.qty || 1,
          unit: found ? found.unit : "",
        };
      });

      return { ...m, ingredients: ingObjects };
    });

    res.json(enriched);
  }));

  // GET menu by id (with ingredients detail)
  app.get("/api/menus/:id", wrap(async (req, res) => {
    const menus = await readJSON("menus");
    const recipes = await readJSON("recipes");
    const ingredients = await readJSON("ingredients");

    const m = menus.find(x => x.id === req.params.id);
    assert(m, "menu not found", 404);

    const allIngs = await readJSON("ingredients");
    const recipe = recipes.find(r => r.menuId === req.params.id);
    const ingObjects = (recipe?.ingredients || []).map(ri => {
      const found = allIngs.find(x => x.id === ri.ingredientId);
      return {
        ingredientId: ri.ingredientId,
        name: found ? found.name : ri.ingredientId,
        amount: Number(ri.amount ?? ri.qty ?? 1),
        unit: ri.unit ?? (found?.unit ?? ""),
      };
    });

    res.json({ ...m, ingredients: ingObjects });
  }));

  // DELETE menu
  app.delete("/api/menus/:id", async (req, res) => {
    try {
      const { id } = req.params;

      let menus = await readJSON("menus");
      menus = menus.filter((m) => m.id !== id);
      await writeJSON("menus", menus);

      // ✅ ลบ recipes ที่เกี่ยวข้องด้วย
      let recipes = await readJSON("recipes");
      recipes = recipes.filter((r) => r.menuId !== id);
      await writeJSON("recipes", recipes);

      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /api/menus/:id error", err);
      res.status(500).json({ error: "Server error" });
    }
  });

  crudRoutes("categories", (b) => {
    assert(isNonEmptyStr(b.name), "name ต้องไม่ว่าง");
  });

  crudRoutes("toppings", (b) => {
    assert(isNonEmptyStr(b.name), "name ต้องไม่ว่าง");
    assert(typeof b.price === "number" && b.price >= 0, "price ต้องเป็นตัวเลข >= 0");
  });

  crudRoutes("ingredients", (b, method) => {
    if (method === "POST") {
      // ✅ ตอนสร้างใหม่ ต้องมีทุก field
      assert(isNonEmptyStr(b.name), "name ต้องไม่ว่าง");
      if (b.amount !== undefined) {
        b.stock = b.amount; // map amount -> stock
      }

      assert(Number.isInteger(b.stock) && b.stock >= 0, "stock ต้องเป็นจำนวนเต็ม >= 0");

      assert(b.unit && typeof b.unit === "string", "unit ต้องไม่ว่าง");
      if (b.price !== undefined) assert(typeof b.price === "number" && b.price >= 0, "price ต้อง >= 0");
    }

    if (method === "PUT") {
      // ✅ ตอนอัปเดต อนุญาต partial update
      if (b.name !== undefined) assert(isNonEmptyStr(b.name), "name ต้องไม่ว่าง");
      if (b.stock !== undefined) assert(Number.isInteger(b.stock) && b.stock >= 0, "stock ต้องเป็นจำนวนเต็ม >= 0");
      if (b.unit !== undefined) assert(typeof b.unit === "string", "unit ต้องไม่ว่าง");
      if (b.price !== undefined) assert(typeof b.price === "number" && b.price >= 0, "price ต้อง >= 0");
    }
  });


  crudRoutes("employees", async (b, isNew) => {
    assert(isNonEmptyStr(b.name), "name ต้องไม่ว่าง");
    assert(isEmail(b.email), "email ไม่ถูกต้อง");
    assert(["cashier", "chef", "manager"].includes(b.role), "role ไม่ถูกต้อง");

    const data = await readJSON("employees");

    if (isNew) {
      assert(!data.some((e) => e.email === b.email), "email ซ้ำ", 400);
    } else {
      const duplicate = data.find(
        (e) => e.email === b.email && e.id !== b.id
      );
      assert(!duplicate, "email ซ้ำกับพนักงานคนอื่น", 400);
    }
  });


  // recipes as a collection
  crudRoutes("recipes", (b) => {
    // Example schema:
    // { id, menuId, ingredients: [{ ingredientId, amount }] }
    check(isNonEmptyStr(b.menuId), "menuId ต้องไม่ว่าง");
    check(Array.isArray(b.ingredients), "ingredients ต้องเป็น array");
    b.ingredients.forEach((ri) => {
      check(isNonEmptyStr(ri.ingredientId), "ingredientId ต้องไม่ว่าง");
      check(isPositiveInt(ri.amount), "amount ต้องเป็นจำนวนเต็มบวก");
    });
  });


  // ---------- Reservations ----------
  function isOverlap(start1, end1, start2, end2) {
    return start1 < end2 && start2 < end1;
  }

  async function sweepReservations() {
    const tables = await readJSON("tables");
    const reservations = await readJSON("reservations");
    const orders = await readJSON("orders");
    const now = new Date();

    tables.forEach((t) => (t.status = "available"));

    reservations.forEach((r) => {
      const resTime = new Date(r.dateTime);
      if (Number.isNaN(resTime.getTime())) return;
      const start = new Date(resTime.getTime() - 10 * 60000);
      const end = new Date(resTime.getTime() + 60 * 60000);
      const table = tables.find((t) => t.id === r.tableId);
      if (table && r.status !== "cancelled" && start <= now && now <= end) {
        table.status = "reserved";
      }

    });

    orders.forEach((o) => {
      if (o.orderStatus === "active") {
        const table = tables.find((t) => t.id === o.tableId);
        if (table) table.status = "occupied";
      }
    });

    await writeJSON("tables", tables);
  }
  // ---------- Auto Cancel Reservations ----------
  async function autoCancelReservations() {
    const reservations = await readJSON("reservations");
    const orders = await readJSON("orders");
    const now = Date.now();

    let changed = false;

    for (const r of reservations) {
      if (r.status !== "cancelled") {
        const hasOrder = orders.some(
          (o) => o.tableId === r.tableId && o.orderStatus === "active"
        );

        if (!hasOrder) {
          const reservedAt = new Date(r.dateTime).getTime();
          if (now - reservedAt > 10 * 60 * 1000) {
            r.status = "cancelled";
            changed = true;
            console.log(`Reservation ${r.id} expired (10 min)`);
          }
        }
      }
    }

    if (changed) {
      await writeJSON("reservations", reservations);
      await sweepReservations();
    }
  }

  // run every 1 นาที
  setInterval(() => {
    autoCancelReservations().catch((err) =>
      console.error("autoCancelReservations error:", err)
    );
  }, 60 * 1000);

  // POST reservation
  app.post("/api/reservations", wrap(async (req, res) => {
    const { name, phone, dateTime, people } = req.body || {};
    assert(isNonEmptyStr(name), "name ต้องไม่ว่าง");
    assert(isPhone(phone), "phone ไม่ถูกต้อง (ต้องเป็นเบอร์ไทย 9-10 หลัก)");
    assert(isPeople(people), "people ต้องเป็นจำนวนเต็ม 1–20");
    assert(isISODate(dateTime), "dateTime ต้องเป็น ISO หรือ parse ได้");

    const dt = new Date(dateTime);
    const now = new Date();
    assert(dt >= now, "ห้ามจองย้อนหลัง", 400);

    await sweepReservations();
    const tables = await readJSON("tables");
    const reservations = await readJSON("reservations");

    const dtISO = dt.toISOString();

    const candidates = pickBestFitTableByCapacity(tables, people);
    assert(candidates.length > 0, "ไม่มีโต๊ะที่รองรับจำนวนคนนี้ได้", 400);

    let chosen = null;
    for (const c of candidates) {
      const conflict = reservations.some((r) => {
        if (r.tableId !== c.id) return false;
        const rtime = new Date(r.dateTime);
        const rStart = new Date(rtime.getTime());
        const rEnd = new Date(rtime.getTime() + 60 * 60000);
        const newStart = new Date(dt.getTime());
        const newEnd = new Date(dt.getTime() + 60 * 60000);
        return isOverlap(rStart, rEnd, newStart, newEnd);
      });
      if (!conflict) {
        chosen = c;
        break;
      }
    }

    assert(chosen, "ไม่มีโต๊ะว่างในช่วงเวลาที่เลือก", 400);

    const newRes = {
      id: "RES-" + uuidv4().split("-")[0],
      tableId: chosen.id,
      name,
      phone,
      dateTime: dtISO,
      people,
      status: "active"
    };

    reservations.push(newRes);
    await writeJSON("reservations", reservations);

    await sweepReservations();
    broadcast("reservations:created", newRes);
    res.status(201).json(newRes);
  }));

  // ---------- Reservations (เพิ่ม GET by id) ----------
  app.get("/api/reservations/:id", wrap(async (req, res) => {
    const reservations = await readJSON("reservations");
    const reservation = reservations.find((r) => r.id === req.params.id);
    check(reservation, "reservation not found", 404);
    res.json(reservation);
  }));


  // PATCH cancel reservation
  app.patch("/api/reservations/:id/cancel", wrap(async (req, res) => {
    const reservations = await readJSON("reservations");
    const idx = reservations.findIndex((r) => r.id === req.params.id);
    assert(idx !== -1, "reservation not found", 404);

    reservations[idx].status = "cancelled";
    await writeJSON("reservations", reservations);

    await sweepReservations();
    broadcast("reservations:cancelled", reservations[idx]);
    res.json(reservations[idx]);
  }));

  setInterval(() => {
    sweepReservations().catch((err) => console.error("sweepReservations error:", err));
  }, 60 * 1000);


  // ---------- Orders & Order Items ----------
  // GET /api/orders
  // รองรับ query ?tableId=...&orderStatus=...&latest=true
  app.get("/api/orders", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const { tableId, orderStatus, latest } = req.query;

    let filtered = orders;

    if (tableId) {
      filtered = filtered.filter(o => o.tableId === tableId);
    }

    if (orderStatus) {
      filtered = filtered.filter(o => o.orderStatus === orderStatus);
    }

    // ✅ ถ้า latest=true → ส่งแค่ order ล่าสุด (ตาม dateTime)
    if (latest === "true" && filtered.length > 0) {
      filtered = filtered.sort(
        (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
      );
      return res.json([filtered[0]]);
    }

    res.json(filtered);
  }));

  // GET order by id
  app.get("/api/orders/:id", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const o = orders.find((x) => x.id === req.params.id);
    assert(o, "order not found", 404);
    res.json(o);
  }));

  // POST create order
  app.post("/api/orders", wrap(async (req, res) => {
    const { tableId, reservationId } = req.body || {};
    assert(isNonEmptyStr(tableId), "tableId ต้องไม่ว่าง");

    const tables = await readJSON("tables");
    const reservations = await readJSON("reservations");
    const orders = await readJSON("orders");

    const t = tables.find((x) => x.id === tableId);
    assert(t, "table not found", 404);

    if (reservationId) {
      const r = reservations.find((x) => x.id === reservationId);
      assert(r, "reservationId ไม่ถูกต้อง", 400);
      assert(r.tableId === tableId, "reservationId ไม่ตรงกับ tableId", 400);
    }

    // ป้องกันไม่ให้เปิด order บนโต๊ะที่ยัง reserved แต่ไม่ใช่คนจอง
    const activeRes = reservations.find(r => r.tableId === tableId);
    if (activeRes && (!reservationId || activeRes.id !== reservationId)) {
      assert(false, `โต๊ะ ${tableId} ถูกจองไว้โดย reservation อื่น`, 400);
    }


    // avoid duplicate active order on same table
    const dup = orders.find((o) => o.tableId === tableId && o.orderStatus === "active");
    assert(!dup, `โต๊ะ ${tableId} มี order ที่ active อยู่แล้ว`, 400);

    const newOrder = {
      id: "ORD-" + uuidv4().split("-")[0],
      tableId,
      reservationId: reservationId || null,
      items: [],
      orderStatus: "active",
      billStatus: "unpaid",
      dateTime: nowUTC(),
    };
    orders.push(newOrder);
    await writeJSON("orders", orders);

    // mark table occupied
    const idx = tables.findIndex((x) => x.id === tableId);
    if (idx !== -1) {
      tables[idx].status = "occupied";
      await writeJSON("tables", tables);
    }

    broadcast("orders:created", newOrder);
    res.status(201).json(newOrder);
  }));

  // PATCH complete order
  app.patch("/api/orders/:id/complete", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const idx = orders.findIndex((o) => o.id === req.params.id);
    assert(idx !== -1, "order not found", 404);
    orders[idx].orderStatus = "completed";
    await writeJSON("orders", orders);
    await sweepReservations();
    broadcast("orders:completed", orders[idx]);
    res.json(orders[idx]);
  }));

  // PATCH cancel order
  app.patch("/api/orders/:id/cancel", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const idx = orders.findIndex((o) => o.id === req.params.id);
    assert(idx !== -1, "order not found", 404);
    orders[idx].orderStatus = "cancelled";
    await writeJSON("orders", orders);
    await sweepReservations();
    broadcast("orders:cancelled", orders[idx]);
    res.json(orders[idx]);
  }));

  // PATCH pay order (bill)
  app.patch("/api/orders/:id/pay", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const idx = orders.findIndex((o) => o.id === req.params.id);
    assert(idx !== -1, "order not found", 404);
    orders[idx].billStatus = "paid";
    orders[idx].orderStatus = "closed";
    await writeJSON("orders", orders);
    await sweepReservations();
    broadcast("orders:paid", orders[idx]);
    res.json(orders[idx]);
  }));

  // POST pay by tableId (quick pay)
  app.post("/api/pay", wrap(async (req, res) => {
    const { tableId } = req.body || {};
    assert(isNonEmptyStr(tableId), "tableId ต้องไม่ว่าง");

    const tables = await readJSON("tables");
    const orders = await readJSON("orders");

    // ตรวจว่าโต๊ะมีอยู่
    const tIdx = tables.findIndex((t) => t.id === tableId);
    assert(tIdx !== -1, "table not found", 404);

    // หา active order ของโต๊ะ
    const order = orders.find((o) => o.tableId === tableId && o.orderStatus === "active");
    if (order) {
      order.billStatus = "paid";
      order.orderStatus = "closed";
      await writeJSON("orders", orders);
      broadcast("orders:paid", order);
    }

    // คืนสถานะโต๊ะเป็น available
    tables[tIdx].status = "available";
    await writeJSON("tables", tables);
    broadcast("tables:updated", tables[tIdx]);

    // รีเฟรชสถานะจองโต๊ะ
    await sweepReservations();

    res.json({
      ok: true,
      table: tables[tIdx],
      paidOrder: order || null
    });
  }));


  // DELETE order
  app.delete("/api/orders/:id", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const idx = orders.findIndex((o) => o.id === req.params.id);
    assert(idx !== -1, "order not found", 404);
    const removed = orders.splice(idx, 1)[0];
    await writeJSON("orders", orders);
    await sweepReservations();
    broadcast("orders:deleted", removed);
    res.json({ success: true });
  }));

  // ----- Order Items -----
  // POST add item
  app.post("/api/orders/:id/items", wrap(async (req, res) => {
    const { menuId, name, qty, price, toppings, note } = req.body || {};
    assert(isNonEmptyStr(menuId), "menuId ต้องไม่ว่าง");
    assert(isNonEmptyStr(name), "name ต้องไม่ว่าง");
    assert(isQty(qty), "qty ต้องเป็นจำนวนเต็ม 1–100");
    assert(isPrice(price), "price ต้องเป็นตัวเลข 0–9999");

    const orders = await readJSON("orders");
    const idx = orders.findIndex((o) => o.id === req.params.id);
    assert(idx !== -1, "order not found", 404);

    const order = orders[idx];
    assert(order.orderStatus === "active", "ไม่สามารถเพิ่ม item ใน order ที่ปิดแล้ว", 400);

    // โหลด toppings.json มาแมปข้อมูล
    const allToppings = await readJSON("toppings");

    const normalizedToppings = (Array.isArray(toppings) ? toppings : []).map(tp => {
      if (typeof tp === "string") {
        const found = allToppings.find(t => t.id === tp);
        return found ? { id: found.id, name: found.name, price: found.price } : { id: tp, name: tp, price: 0 };
      }
      if (tp && tp.id) {
        const found = allToppings.find(t => t.id === tp.id);
        return {
          id: tp.id,
          name: tp.name || found?.name || tp.id,
          price: typeof tp.price === "number" ? tp.price : (found?.price || 0),
        };
      }
      return { id: "unknown", name: "ไม่ทราบชื่อ", price: 0 };
    });

    const item = {
      menuId,
      name,
      qty,
      price,
      status: "pending",
      toppings: normalizedToppings, // ✅ มี name/price เสมอ
      note: note || "",
    };

    orders[idx].items.push(item);
    await writeJSON("orders", orders);

    broadcast("orders:itemAdded", { orderId: req.params.id, item });
    res.status(201).json(item);
  }));

  // PATCH update item
  app.patch("/api/orders/:id/items/:idx", wrap(async (req, res) => {
    const { qty, status, note, toppings } = req.body || {};
    const orders = await readJSON("orders");
    const order = orders.find((o) => o.id === req.params.id);
    assert(order, "order not found", 404);

    const idx = parseInt(req.params.idx, 10);
    assert(Number.isInteger(idx) && idx >= 0 && idx < order.items.length, "item not found", 404);

    if (qty !== undefined) {
      assert(isQty(qty), "qty ต้องเป็นจำนวนเต็ม 1–100");
      order.items[idx].qty = qty;
    }
    if (status !== undefined) {
      assert(["pending", "done", "cancelled"].includes(status), "status ไม่ถูกต้อง");
      order.items[idx].status = status;
    }
    if (note !== undefined) {
      assert(typeof note === "string", "note ต้องเป็น string");
      order.items[idx].note = note;
    }
    if (toppings !== undefined) {
      assert(Array.isArray(toppings), "toppings ต้องเป็น array");
      order.items[idx].toppings = toppings;
    }

    await writeJSON("orders", orders);
    broadcast("orders:itemUpdated", { orderId: order.id, index: idx, item: order.items[idx] });
    res.json(order.items[idx]);
  }));

  // DELETE remove item
  app.delete("/api/orders/:id/items/:idx", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const order = orders.find((o) => o.id === req.params.id);
    assert(order, "order not found", 404);

    const idx = parseInt(req.params.idx, 10);
    assert(Number.isInteger(idx) && idx >= 0 && idx < order.items.length, "item not found", 404);

    const removed = order.items.splice(idx, 1)[0];
    await writeJSON("orders", orders);

    broadcast("orders:itemRemoved", { orderId: order.id, index: idx, item: removed });
    res.json({ success: true });
  }));

  // ================================================
  // PATCH /api/orders/:id
  // ใช้สำหรับอัปเดตข้อมูลบางส่วนของ order (เช่น items, orderStatus, billStatus)
  // ================================================
  app.patch("/api/orders/:id", wrap(async (req, res) => {
  const { id } = req.params;
  const body = req.body;
  const orders = await readJSON("orders");

  const idx = orders.findIndex(o => o.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: "Order not found" });
  }

  const order = orders[idx];

  if (body.items !== undefined) {
    assert(Array.isArray(body.items), "items must be an array");

    const mergedItems = [...(order.items || [])];

    body.items.forEach((newItem) => {
      const found = mergedItems.find(
        (m) =>
          m.menuId === newItem.menuId &&
          JSON.stringify(m.toppings || []) === JSON.stringify(newItem.toppings || []) &&
          (m.note || "") === (newItem.note || "")
      );

      if (found) {
        found.qty = Number(found.qty || 0) + Number(newItem.qty || 0);
      } else {
        mergedItems.push(newItem);
      }
    });

    order.items = mergedItems;
  }

  if (body.orderStatus !== undefined) {
    assert(
      ["active", "completed", "cancelled", "closed"].includes(body.orderStatus),
      "Invalid orderStatus"
    );
    order.orderStatus = body.orderStatus;
  }

  if (body.billStatus !== undefined) {
    assert(["unpaid", "paid"].includes(body.billStatus), "Invalid billStatus");
    order.billStatus = body.billStatus;
  }

  order.updatedAt = new Date().toISOString();

  orders[idx] = order;
  await writeJSON("orders", orders);

  res.json(order);
}));


  // ---------- MyOrder (Cart) ----------
  // เพิ่มของลงตะกร้า
  app.post("/api/myorder/:tableId/add", wrap(async (req, res) => {
    const { menuId, name, qty, price, toppings, note } = req.body || {};

    assert(isNonEmptyStr(menuId), "menuId ต้องไม่ว่าง");
    assert(isQty(qty), "qty ต้องเป็นจำนวนเต็ม 1–100");
    assert(isPrice(price), "price ต้องเป็นตัวเลข 0–9999");
    if (toppings !== undefined) {
      assert(Array.isArray(toppings), "toppings ต้องเป็น array");
    }

    const orders = await readJSON("orders");
    let order = orders.find((o) => o.tableId === req.params.tableId && o.orderStatus === "active");
    if (!order) {
      order = {
        id: uuidv4(),
        tableId: req.params.tableId,
        reservationId: null,
        items: [],
        orderStatus: "active",
        billStatus: "unpaid",
        dateTime: nowUTC(), // << ใช้ helper เก็บเวลาเป็น UTC มาตรฐาน
      };
      orders.push(order);
    }

    const item = {
      menuId,
      name: name || menuId,
      qty,
      price,
      status: "pending",
      toppings: Array.isArray(toppings) ? toppings : [],
      note: note || "",
    };
    order.items.push(item);

    await writeJSON("orders", orders);
    broadcast("myorder:itemAdded", { tableId: req.params.tableId, orderId: order.id, item });
    res.status(201).json(item);
  }));

  // ยืนยันตะกร้า (checkout)
  app.post("/api/myorder/:tableId/checkout", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const order = orders.find((o) => o.tableId === req.params.tableId && o.orderStatus === "active");
    assert(order, "ไม่มี order ที่ active สำหรับโต๊ะนี้", 404);

    // mark as confirmed สำหรับ kitchen flow
    order.orderStatus = "completed";
    await writeJSON("orders", orders);

    broadcast("myorder:checkedout", { tableId: req.params.tableId, order });
    res.json(order);
  }));


  // ---------- Chef API ----------
  // ดูออเดอร์ทั้งหมด
  app.get("/api/chef/orders", wrap(async (_req, res) => {
    const orders = await readJSON("orders");
    res.json(orders);
  }));

  // อัปเดตสถานะ item (พร้อมตัด stock)
  app.patch("/api/chef/orders/:orderId/items/:idx/status", wrap(async (req, res) => {
    const { status } = req.body || {};
    check(["pending", "done", "cancelled"].includes(status), "status ไม่ถูกต้อง");

    const orders = await readJSON("orders");
    const order = orders.find((o) => o.id === req.params.orderId);
    check(order, "order not found", 404);

    const idx = parseInt(req.params.idx, 10);
    check(Number.isInteger(idx) && idx >= 0 && idx < order.items.length, "item not found", 404);

    order.items[idx].status = status;

    if (status === "done") {
      const recipes = await readJSON("recipes"); // [{id,menuId,ingredients:[{ingredientId,amount}]}]
      const ingredients = await readJSON("ingredients");
      const item = order.items[idx];
      const recipe = recipes.find((r) => r.menuId === item.menuId);
      if (recipe && Array.isArray(recipe.ingredients)) {
        recipe.ingredients.forEach((ri) => {
          const ing = ingredients.find((i) => i.id === ri.ingredientId);
          if (ing) {
            const used = Number(ri.amount) * Number(item.qty); // ✅ ใช้ amount แทน qty
            ing.stock = Math.max(0, Number(ing.stock) - (Number.isFinite(used) ? used : 0));
            ing.status = ing.stock > 0 ? "คงเหลือ" : "หมด";
          }
        });
        await writeJSON("ingredients", ingredients);
      }
    }

    await writeJSON("orders", orders);
    broadcast("chef:itemUpdated", { orderId: order.id, index: idx, item: order.items[idx] });
    res.json(order.items[idx]);
  }));


  // ---------- Cashier API ----------
  // แนะนำโต๊ะที่เหมาะ
  app.post("/api/cashier/suggest-table", wrap(async (req, res) => {
    const { people, dateTime } = req.body || {};
    assert(isPeople(people), "people ต้องเป็นจำนวนเต็ม 1–20");
    assert(isISODate(dateTime), "dateTime ไม่ถูกต้อง");

    const tables = await readJSON("tables");
    const reservations = await readJSON("reservations");

    const candidates = tables.filter((t) => Number(t.capacity) >= Number(people));
    assert(candidates.length > 0, "ไม่มีโต๊ะที่รองรับจำนวนคนนี้ได้", 400);

    const dt = new Date(dateTime);
    const available = candidates.filter((t) => {
      return !reservations.some((r) => {
        if (r.tableId !== t.id) return false;
        const rtime = new Date(r.dateTime);
        const start = new Date(rtime.getTime() - 60 * 60000);
        const end = new Date(rtime.getTime() + 60 * 60000);
        return isOverlap(start, end, dt, dt);
      });
    });

    assert(available.length > 0, "ไม่มีโต๊ะว่างในเวลานี้", 400);
    available.sort((a, b) => a.capacity - b.capacity || String(a.id).localeCompare(String(b.id)));
    res.json(available[0]);
  }));

  // ---------- QR API ----------
  app.get("/api/qr/:tableId", wrap(async (req, res) => {
    const tables = await readJSON("tables");
    const t = tables.find((x) => x.id === req.params.tableId);
    assert(t, "table not found", 404);
    res.json({ tableId: t.id, qr: t.qr || null });
  }));

  // ---------- Inventory API ----------
  app.get("/api/inventory", wrap(async (_req, res) => {
    const ingredients = await readJSON("ingredients");
    res.json(ingredients);
  }));

  app.patch("/api/inventory/:id/add", wrap(async (req, res) => {
    const { qty } = req.body || {};
    assert(isPositiveInt(qty), "qty ต้องเป็นจำนวนเต็มบวก");

    const ingredients = await readJSON("ingredients");
    const ing = ingredients.find((i) => i.id === req.params.id);
    assert(ing, "ingredient not found", 404);

    ing.stock += qty;
    await writeJSON("ingredients", ingredients);
    broadcast("inventory:updated", ing);
    res.json(ing);
  }));

  // ---------- Invoice PDF ----------
  app.get("/api/orders/:id/invoice", wrap(async (req, res) => {
    const orders = await readJSON("orders");
    const o = orders.find((x) => x.id === req.params.id);
    assert(o, "order not found", 404);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=invoice-${o.id}.pdf`);
    const doc = new PDFDocument({ margin: 40 });
    doc.registerFont("THSarabun", path.join(__dirname, "Front", "THSarabunNew Bold.ttf"));
    doc.pipe(res);

    doc.fontSize(20).text("Noodle Shop Invoice", { align: "center" });
    doc.font("THSarabun").fontSize(12).text(`รหัสออเดอร์: ${o.id}`);
    doc.font("THSarabun").text(`โต๊ะ: ${o.tableId}`);
    doc.font("THSarabun").text(`วันที่: ${toBangkokTime(o.dateTime)}`);
    doc.moveDown();

    let subtotal = 0;
    o.items.forEach((it, i) => {
      const lineTotal = Number(it.price) * Number(it.qty);
      subtotal += lineTotal;
      doc.text(`${i + 1}. ${it.name} x${it.qty} - ${lineTotal.toFixed(2)} THB`);

      if (Array.isArray(it.toppings) && it.toppings.length > 0) {
        it.toppings.forEach((tp) => {
          if (tp && (tp.name || tp.id)) {
            const topTotal = Number(tp.price || 0) * Number(it.qty);
            doc.text(`   - topping: ${tp.name || tp.id} ${tp.price ? `(+${Number(tp.price).toFixed(2)})` : ""}`);
            subtotal += topTotal;
          }
        });
      }

    });

    const vat = +(subtotal * 0.07).toFixed(2);
    const total = +(subtotal + vat).toFixed(2);

    doc.moveDown();
    doc.text(`Subtotal: ${subtotal.toFixed(2)} THB`);
    doc.text(`VAT 7%: ${vat.toFixed(2)} THB`);
    doc.moveDown(0.5);
    doc.fontSize(14).text(`Grand Total: ${total.toFixed(2)} THB`, { align: "right" });
    doc.end();
  }));

  // ---------- Invoices ----------
  app.get("/api/invoices", wrap(async (req, res) => {
    const invoices = await readJSON("invoices");
    res.json(invoices);
  }));

  app.post("/api/invoices", wrap(async (req, res) => {
    const invoices = await readJSON("invoices");
    const { orderId, tableId, items, cashier } = req.body;

    // ✅ คำนวณใหม่ฝั่ง server กันพลาด
    const subtotal = items.reduce(
      (sum, it) => sum + Number(it.price) * Number(it.qty),
      0
    );
    const tax = +(subtotal * 0.07).toFixed(2);
    const total = +(subtotal + tax).toFixed(2);

    const invoiceId = "INV-" + uuidv4().split("-")[0];
    const newInvoice = {
      id: invoiceId,
      orderId,
      tableId,
      items,
      subtotal,
      tax,
      total,
      cashier,
      createdAt: new Date().toISOString()
    };

    invoices.push(newInvoice);
    await writeJSON("invoices", invoices);

    res.status(201).json(newInvoice);
  }));

  // ---------- Invoices (เพิ่ม GET by id) ----------
  app.get("/api/invoices/:id", wrap(async (req, res) => {
    const invoices = await readJSON("invoices");
    const invoice = invoices.find((i) => i.id === req.params.id);
    check(invoice, "invoice not found", 404);
    res.json(invoice);
  }));


  // ---------- Reports ----------
  app.get("/api/reports/sales", wrap(async (_req, res) => {
    const orders = await readJSON("orders");
    const sales = orders
      .filter((o) => o.billStatus === "paid")
      .reduce((sum, o) => {
        const items = Array.isArray(o.items) ? o.items : [];
        const base = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 0), 0);
        const tops = items.reduce((s, it) => {
          const tSum = (Array.isArray(it.toppings) ? it.toppings : []).reduce((st, tp) => st + Number(tp.price || 0), 0);
          return s + tSum * Number(it.qty || 0);
        }, 0);
        return sum + base + tops;
      }, 0);
    res.json({ totalSales: +sales.toFixed(2) });
  }));

  app.get("/api/reports/inventory", wrap(async (_req, res) => {
    const ingredients = await readJSON("ingredients");
    const value = ingredients.reduce((sum, i) => sum + Number(i.stock || 0) * Number(i.price || 0), 0);
    res.json({ inventoryValue: +value.toFixed(2) });
  }));

  // ---------- Reservations with Local Time ----------
  app.get("/api/reservations", wrap(async (_req, res) => {
    const reservations = await readJSON("reservations");
    res.json(reservations.map(r => ({ ...r, localTime: toBangkokTime(r.dateTime) })));
  }));


  // ---------- Logs ----------
  app.post("/api/logs", wrap(async (req, res) => {
    const logs = await readJSON("logs");
    const entry = { id: "LOG-" + uuidv4().split("-")[0], ...req.body, dateTime: nowUTC() };
    logs.push(entry);
    await writeJSON("logs", logs);
    res.status(201).json(entry);

  }));

  app.get("/api/logs", wrap(async (_req, res) => {
    const logs = await readJSON("logs");
    res.json(logs);
  }));

  // ---------- Error Handler ----------
  app.use((err, req, res, _next) => {
    console.error("Error:", err.message);
    res.status(err.status || 500).json({ error: err.message, traceId: uuidv4() });
  });

  // ---------- Next.js ----------
  app.all("*", (req, res) => handle(req, res));

  app.listen(PORT, () => {
    console.log(`🚀 Server ready on http://localhost:${PORT}`);
  });
}

main().catch((err) => console.error("❌ Server start error:", err));

