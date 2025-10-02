import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

const dataDir = path.join(process.cwd(), "data");

/**
 * ตรวจสอบว่ามีโฟลเดอร์ data หรือยัง ถ้าไม่มีก็สร้าง
 */
async function ensureDataDir() {
  await fs.mkdir(dataDir, { recursive: true });
}

/**
 * อ่าน JSON file อย่างปลอดภัย
 * @param file ชื่อไฟล์ (ไม่ต้องใส่นามสกุล .json)
 * @param fallback ค่าที่จะ return ถ้าไฟล์ไม่มีหรืออ่านไม่ได้
 */
export async function readJSON<T>(file: string, fallback: T): Promise<T> {
  await ensureDataDir();
  const filePath = path.join(dataDir, `${file}.json`);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch (err: any) {
    if (err.code === "ENOENT") {
      return fallback;
    }
    if (err.name === "SyntaxError") {
      const backup = filePath + ".corrupt-" + Date.now();
      await fs.rename(filePath, backup);
      console.error(`[data.ts] JSON parse error, backup to ${backup}`);
      return fallback;
    }
    throw err;
  }
}

/**
 * เขียน JSON file แบบ atomic (ปลอดภัยกว่า)
 */
export async function writeJSON<T>(file: string, data: T): Promise<void> {
  await ensureDataDir();
  const filePath = path.join(dataDir, `${file}.json`);
  const tmpPath =
    filePath + "." + crypto.randomBytes(6).toString("hex") + ".tmp";
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpPath, filePath);
}

/**
 * เพิ่มข้อมูลใหม่เข้า array JSON
 * @param file ชื่อไฟล์ (ไม่ต้องใส่นามสกุล .json)
 * @param item ข้อมูลที่จะเพิ่ม
 */
export async function appendJSON<T>(file: string, item: T): Promise<T[]> {
  const arr = await readJSON<T[]>(file, []);
  arr.push(item);
  await writeJSON(file, arr);
  return arr;
}

/**
 * ลบข้อมูลจาก array JSON ตามเงื่อนไข
 * @param file ชื่อไฟล์
 * @param predicate ฟังก์ชันกรอง (true = ลบ)
 */
export async function removeJSON<T>(
  file: string,
  predicate: (x: T) => boolean
): Promise<T[]> {
  const arr = await readJSON<T[]>(file, []);
  const newArr = arr.filter((x) => !predicate(x));
  await writeJSON(file, newArr);
  return newArr;
}

/**
 * อัปเดตข้อมูลใน array JSON ตาม id หรือเงื่อนไข
 * @param file ชื่อไฟล์
 * @param predicate เงื่อนไขหา object ที่จะอัปเดต
 * @param updater ฟังก์ชันแก้ไข object
 */
export async function updateJSON<T>(
  file: string,
  predicate: (x: T) => boolean,
  updater: (x: T) => T
): Promise<T[]> {
  const arr = await readJSON<T[]>(file, []);
  const newArr = arr.map((x) => (predicate(x) ? updater(x) : x));
  await writeJSON(file, newArr);
  return newArr;
}

/**
 * หา object ตัวเดียวจากไฟล์ JSON
 * @param file ชื่อไฟล์
 * @param predicate เงื่อนไขหา object
 */
export async function findJSON<T>(
  file: string,
  predicate: (x: T) => boolean
): Promise<T | undefined> {
  const arr = await readJSON<T[]>(file, []);
  return arr.find(predicate);
}

/**
 * ตรวจสอบว่ามี object ตามเงื่อนไขในไฟล์ JSON หรือไม่
 */
export async function existsJSON<T>(
  file: string,
  predicate: (x: T) => boolean
): Promise<boolean> {
  const arr = await readJSON<T[]>(file, []);
  return arr.some(predicate);
}

//ตัวอย่างการใช้
// import { appendJSON, updateJSON, removeJSON, findJSON, existsJSON } from "./lib/data";
// // เพิ่มโต๊ะใหม่
// await appendJSON("tables", { id: "T5", capacity: 4, status: "available", qr: "/qr/T5.png" });
// // อัปเดตสถานะโต๊ะ
// await updateJSON("tables", t => t.id === "T5", t => ({ ...t, status: "reserved" }));
// // ลบโต๊ะ
// await removeJSON("tables", t => t.id === "T5");
// // หาโต๊ะ
// const t1 = await findJSON("tables", t => t.id === "T1");
// // เช็กว่ามีโต๊ะ T2 หรือไม่
// const hasT2 = await existsJSON("tables", t => t.id === "T2");
