import React, { useEffect, useState } from "react";
import Receipt from "../../components/OrdersTable";
import styles from "../../styles/CashierPage.module.css";
import { QRCodeCanvas } from "qrcode.react";
// ...existing code...
import { loadTables, loadReservations } from "@/lib/api";
import { loadOrders, addOrder, updateTable, addReservation, quickPay , getInvoicePDF, addInvoice } from "@/lib/api";

type Table = {
  id: string;
  seats: number;
  capacity?: number;
  status?: "available" | "occupied" | "reserved";
  qr?: string;
};

type Reservation = {
  id: string;
  name: string;
  phone: string;
  dateTime: string;
  people: number;
  tableId?: string | null;
  source?: "online" | "walkin";
};

type OrderItem = {
  id: string;
  name: string;
  qty: number;
  price: number;
};

const Clock: React.FC = () => {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () =>
      setTime(new Date().toLocaleTimeString("th-TH", { hour12: false }));
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, []);
  return <div className={styles.headerClock}>{time}</div>;
};

const getTableStatusLabel = (table: Table) => {
  switch (table.status) {
    case "available":
      return "ว่าง";
    case "occupied":
      return "กำลังใช้งาน";
    case "reserved":
      return "จองแล้ว";
    default:
      return "ไม่ทราบสถานะ";
  }
};

const isSameDay = (a: string | Date, b: Date) => {
  const da = new Date(a);
  return (
    da.getFullYear() === b.getFullYear() &&
    da.getMonth() === b.getMonth() &&
    da.getDate() === b.getDate()
  );
};

const CashierPage: React.FC = () => {
  const [tables, setTables] = useState<Table[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<"reserve" | "order" | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<"online" | "walkin">("online");
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formDateTime, setFormDateTime] = useState("");
  const [formPeople, setFormPeople] = useState<number>(1);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"qr" | "cash" | null>(null);
  const [cashInput, setCashInput] = useState<number>(0);
  const [showQrOverlay, setShowQrOverlay] = useState(false);
  const [qrGenerated, setQrGenerated] = useState(false);

  const currentOrder =
    orders.find((o) => o.tableId === selectedTableId && o.orderStatus === "active");

  const currentReservation = reservations.find(
    (r) => r.tableId === selectedTableId
  );

  const displayId = currentReservation?.id || currentOrder?.id || "-";

  const fetchData = async () => {
    try {
      const [tablesRes, reservationsRes, ordersRes] = await Promise.all([
        loadTables(),
        loadReservations(),
        loadOrders(),
      ]);

      const normalized: Table[] = Array.isArray(tablesRes)
        ? (tablesRes as any[]).map((t: any, idx: number) => {
            let id = t.id;
            if (!id && typeof t.qr === "string") {
              const m = t.qr.match(/T\d+/i);
              if (m) id = m[0].toUpperCase();
            }
            if (!id) id = `T${idx + 1}`;
            const seats = Number(t.seats ?? t.capacity ?? 4);
            const status: Table["status"] = t.status ?? "available";
            return {
              ...t,
              id,
              seats,
              capacity: t.capacity,
              status,
            } as Table;
          })
        : [];

      setTables(normalized);
      // ...existing code...
      setReservations(Array.isArray(reservationsRes) ? reservationsRes : []);
      setOrders(Array.isArray(ordersRes) ? ordersRes : []);
      // ไม่เก็บคำสั่งที่จ่ายแล้วไว้ใน state (จะไม่แสดงใน UI)
     setOrders(
        Array.isArray(ordersRes)
          ? (ordersRes as any[]).filter((o) => o.billStatus !== "paid")
          : []
      );
    } catch (e) {
      console.error("fetchData error:", e);
    }
  };
// ...existing code...
  // update table status via api.js updateTable
  const updateTableStatus = async (
    tableId: string,
    status: "available" | "occupied" | "reserved"
  ) => {
    try {
      const current = tables.find((t) => t.id === tableId);
      const capacityRaw = current?.capacity ?? current?.seats ?? 4;
      const capacity = Number.isFinite(Number(capacityRaw))
        ? Math.max(1, Math.floor(Number(capacityRaw)))
        : 4;

            const updated = await updateTable(tableId, { status, capacity });

      setTables((prev) =>
        prev.map((t) =>
          t.id === updated.id
            ? {
                ...t,
                ...updated,
                seats: updated.seats ?? updated.capacity ?? t.seats,
                capacity: updated.capacity ?? t.capacity,
              }
            : t
        )
      );
      return updated;
    } catch (e) {
      console.error("updateTableStatus error:", e);
      throw e;
    }
  };

  // lazy-create order (called when user presses "สร้าง QR")
 const createOrderForTable = async (tableId?: string | null) => {
  if (!tableId) return null;

  // ถ้ามี open order อยู่แล้ว ให้คืนค่าเดิม (ใช้ order เดิมเสมอ)
  const existing = orders.find(
    (o) =>
      o.tableId === tableId &&
      !(o.orderStatus === "closed" || o.billStatus === "paid")
  );
  if (existing) {
    // อัปเดตสถานะโต๊ะเป็น occupied ถ้ายังไม่ใช่
    if (tables.find(t => t.id === tableId)?.status !== "occupied") {
      await updateTableStatus(tableId, "occupied").catch(() => {});
      setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status: "occupied" } : t)));
    }
    return existing;
  }

  // รีเฟรช reservations จาก server เพื่อเปรียบเทียบ
  let serverReservations: Reservation[] = [];
  try {
    const res = await loadReservations();
    serverReservations = Array.isArray(res) ? res : [];
  } catch (err) {
    console.warn("loadReservations failed:", err);
  }

  const serverRes = serverReservations.find((r) => r.tableId === tableId);
  const localRes = reservations.find((r) => r.tableId === tableId);

  // debug log สั้น ๆ ช่วยหาสาเหตุ
  console.debug("createOrderForTable:", { tableId, serverRes, localRes });

  // ถ้ามี reservation บน server แต่ไม่ตรงกับ reservation ที่ UI แสดง -> หยุด
  if (serverRes && (!localRes || serverRes.id !== localRes.id)) {
    try { await fetchData(); } catch (_) {}
    alert(`โต๊ะ ${tableId} ถูกจองไว้โดย reservation อื่น`);
    return null;
  }

  const nowIso = new Date().toISOString();

  // optimistic local update (UI)
  if (localRes) {
    setReservations((prev) =>
      prev.map((r) => (r.tableId === tableId ? { ...r, dateTime: nowIso } : r))
    );
  }
  setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status: "occupied" } : t)));

  try {
    await updateTableStatus(tableId, "occupied").catch((e) => {
      console.warn("updateTableStatus (occupied) failed, continuing:", e);
    });

    // ถ้า backend รองรับ reservationId ให้ส่งไปด้วย (ช่วยให้ backend ยืนยันเจ้าของได้)
    const payload: any = { tableId, items: [] };
    if (localRes?.id) payload.reservationId = localRes.id;

    // เรียก create order
    const newOrder = await addOrder(payload);
    setOrders((prev) => [newOrder, ...prev]);

    // ถ้าไม่มี reservation ใน state ให้สร้าง mock
    const hasRes = reservations.some((r) => r.tableId === tableId);
    if (!hasRes) {
      const mockReservation: Reservation = {
        id: newOrder.id,
        name: "Walk-in",
        phone: "-",
        dateTime: newOrder.dateTime || nowIso,
        people: 1,
        tableId,
        source: "walkin",
      };
      setReservations((prev) => [mockReservation, ...prev]);
    } else {
      setReservations((prev) =>
        prev.map((r) => (r.tableId === tableId ? { ...r, dateTime: nowIso } : r))
      );
    }

    return newOrder;
  } catch (err: any) {
    console.error("createOrderForTable error:", err);

    // ถ้า backend ตอบ conflict ให้รีเฟรชข้อมูลและแจ้งผู้ใช้
    const msg = (err && err.message) ? err.message : String(err);
    try { await fetchData(); } catch (_) {}
    alert(msg);
    return null;
  }
};

useEffect(() => {
  fetchData(); // โหลดครั้งแรก
  const interval = setInterval(() => {
    fetchData(); // โหลดซ้ำทุก 5 วินาที
  }, 5000);

  return () => clearInterval(interval); // เคลียร์เมื่อ unmount
}, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowModal(false);
        setShowPaymentModal(false);
        setShowQrOverlay(false);
        setQrGenerated(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

const openModal = (mode: "reserve" | "order", tableId?: string | null) => {
    setModalMode(mode);
    setSelectedTableId(tableId ?? null);
    if (mode === "reserve") {
      setSourceType("online");
      setFormName("");
      setFormPhone("");
      setFormDateTime("");
      setFormPeople(1);
    } else if (mode === "order" && tableId) {
      const order = orders.find((o) => o.tableId === tableId);
      if (order) {
        setOrderItems(
          order.items.map((it: any) => ({
            id: it.menuId || it.id,
            name: it.name,
            qty: it.qty,
            price: it.price,
          }))
        );
      } else {
        setOrderItems([]);
      }
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setModalMode(null);
  };

  const changeDate = (days: number) => {
    setSelectedDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + days);
      return d;
    });
  };

const reservationsForDay = reservations.filter((r) =>
    isSameDay(r.dateTime, selectedDate)
  );

  const now = new Date();

  const sittingList = tables
    .filter((t) => t.status === "occupied")
    .map((t) => {
      const reservation = reservations.find((r) => r.tableId === t.id);
      const order = orders.find(
        (o) => o.tableId === t.id && o.orderStatus === "active"
      );

      return {
        id: reservation?.id || order?.id || "-",
        name: reservation?.name || "Walk-in",
        people: reservation?.people || 1,
        tableId: t.id,
        dateTime:
          reservation?.dateTime || order?.dateTime || new Date().toISOString(),
      };
    });

  const sittingIds = new Set(sittingList.map((r) => r.id));

  const reservedList: Reservation[] = reservationsForDay.filter(
    (r) => !sittingIds.has(r.id)
  );

  const sittingPeople = sittingList.reduce((s, r) => s + (r.people || 0), 0);
  const reservedPeople = reservedList.reduce((s, r) => s + (r.people || 0), 0);

  // save reservation via api.js (no order creation here)
  const saveReservation = async () => {
    const body = {
      name: formName || "ไม่ระบุชื่อ",
      phone: formPhone || "",
      dateTime: formDateTime || new Date().toISOString(),
      people: formPeople,
      tableId: selectedTableId || "",
    };

    try {
      const newRes = await addReservation(body);
      setReservations((prev) => [newRes, ...prev]);
      if (selectedTableId) {
        await updateTableStatus(selectedTableId, "reserved");
        setTables((prev) =>
          prev.map((t) =>
            t.id === selectedTableId ? { ...t, status: "reserved" } : t
          )
        );
      }
    } catch (e) {
      console.error("saveReservation error:", e);
    }
    closeModal();
  };

 const incItem = (id: string) =>
    setOrderItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, qty: it.qty + 1 } : it))
    );

  const decItem = (id: string) =>
    setOrderItems((prev) =>
      prev
        .map((it) =>
          it.id === id ? { ...it, qty: Math.max(0, it.qty - 1) } : it
        )
        .filter((it) => it.qty > 0)
    );

const removeItem = (id: string) =>
    setOrderItems((prev) => prev.filter((it) => it.id !== id));

  const orderSubtotal = orderItems.reduce(
    (s: number, it: OrderItem) => s + it.qty * it.price,
    0
  );
  const orderTax = Math.round(orderSubtotal * 0.07);
  const orderTotal = orderSubtotal + orderTax;

  // payOrder uses quickPay helper from api.js
const payOrder = async () => {
    if (!selectedTableId) return false;

    try {
      const data = await quickPay(selectedTableId);

      if (data.paidOrder) {
        // อัปเดต order state
        setOrders((prev) =>
          prev.map((o) => (o.id === data.paidOrder.id ? data.paidOrder : o))
        );
         // ถ้าปิดบิลแล้ว ให้เอา order ออกจาก state (ไม่แสดงใน UI)
        if (data.paidOrder.billStatus === "paid") {
          setOrders((prev) => prev.filter((o) => o.id !== data.paidOrder.id));
       } else {
          setOrders((prev) =>
            prev.map((o) => (o.id === data.paidOrder.id ? data.paidOrder : o))
          );
       }
        // อัปเดต table state -> available
        setTables((prev) =>
          prev.map((t) =>
            t.id === selectedTableId ? { ...t, status: "available" } : t
          )
        );

        // คำนวณยอดรวม
        const subtotal = data.paidOrder.items.reduce(
          (sum: number, it: { price: number; qty: number }) =>
            sum + Number(it.price) * Number(it.qty),
          0
        );
        const tax = +(subtotal * 0.07).toFixed(2);
        const total = +(subtotal + tax).toFixed(2);

        // เพิ่มเข้า invoices.json
        await addInvoice({
          orderId: data.paidOrder.id,
          tableId: selectedTableId,
          items: data.paidOrder.items,
          subtotal,
          tax,
          total,
          cashier: "Cashier",
        });

      // เปิด PDF
      const blob = await getInvoicePDF(data.paidOrder.id);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    }

    return true;
  } catch (e) {
    console.error("payOrder error:", e);
    alert("เกิดข้อผิดพลาดในการปิดบิล");
    return false;
  }
};

  useEffect(() => {
    return;
  }, [reservations, tables]);

  const allTotal = tables.length;
  const allNotAvailable = tables.filter((t) => t.status !== "available").length;

  const smallTotal = tables.filter((t) => t.seats <= 4).length;
  const smallNotAvailable = tables.filter(
    (t) => t.seats <= 4 && t.status !== "available"
  ).length;

  const largeTotal = tables.filter((t) => t.seats > 4).length;
  const largeNotAvailable = tables.filter(
    (t) => t.seats > 4 && t.status !== "available"
  ).length;

return (
    <div className={styles.page}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <h4 className={styles.sidebarTitle}>กำลังนั่ง</h4>
        <div className={styles.sidebarSearchRow}>
          <input
            type="text"
            placeholder="ค้นหา"
            className={styles.sidebarSearchInput}
          />
          <span className={styles.sidebarSearchIcon}>🔍</span>
        </div>

        <div className={styles.sidebarContent}>
          <div>
            <div className={styles.sidebarSectionGroup}>
              <span className={styles.sidebarSectionRow}>
                <div>กำลังใช้งาน</div>
                <div className={styles.personicon}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="8" r="4" fill="#fff" />
                    <rect x="6" y="14" width="12" height="6" rx="3" fill="#fff" />
                  </svg>
                </div>
                <span className={styles.sidebarSectionIcon}>
                  {sittingPeople} คน
                </span>
              </span>
            </div>

            {sittingList.map((it) => {
              const order = orders.find(
                (o) => o.tableId === it.tableId && o.orderStatus === "active"
              );
              const displayId = it.id || order?.id || "-";

              return (
                <div
                  key={displayId + (it.dateTime || "")}
                  className={styles.sidebarCard}
                >
                  <div className={styles.sidebarCardContent}>
                    <div className={styles.sidebarCardName}>{it.name}</div>
                    <div className={styles.sidebarCardInfo}>ID: {displayId}</div>
                    <div className={styles.sidebarCardPeople}>
                      👤 {it.people} คน
                    </div>
                  </div>
                  <div className={styles.sidebarCardRight}>
                    <div className={styles.sidebarCardTable}>
                      โต๊ะ: {it.tableId || "-"}
                    </div>
                    <div className={styles.sidebarCardStatus}>
                      สถานะ:{" "}
                      <span style={{ color: "#ffbaba", fontWeight: "bold" }}>
                        กำลังใช้งาน
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className={styles.sidebarDivider}></div>

            <div>
              <span className={styles.sidebarSectionRow}>
                <div>จองแล้ว</div>
                <div className={styles.personicon1}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="8" r="4" fill="#fff" />
                    <rect x="6" y="14" width="12" height="6" rx="3" fill="#fff" />
                  </svg>
                </div>
                <span className={styles.sidebarSectionIcon}>
                  {reservedPeople} คน
                </span>
              </span>

              {reservedList.map((it) => (
                <div
                  key={(it.id || "") + (it.dateTime || "")}
                  className={styles.sidebarCardReserved}
                >
                  <div className={styles.sidebarCardTimeReserved}>
                    {it.dateTime
                      ? new Date(it.dateTime).toLocaleTimeString("th-TH", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </div>
                  <div className={styles.sidebarCardHeader}>
                    <span className={styles.sidebarCardName}>{it.name}</span>
                    <span className={styles.sidebarCardInfo}>
                      ID: {it.id || "-"} {it.phone ? `| ${it.phone}` : ""}
                    </span>
                    <span className={styles.sidebarCardPeople}>
                      👤 {it.people} คน
                    </span>
                  </div>
                  <div className={styles.sidebarCardTable}>
                    โต๊ะ: {it.tableId || "-"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

<main className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerDateRow}>
            <button onClick={() => changeDate(-1)} className={styles.headerDateBtn}>
              ◀
            </button>
            <div className={styles.headerDateBox}>{selectedDate.getDate()}</div>
            <span>
              {selectedDate.toLocaleDateString("th-TH", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <button onClick={() => changeDate(1)} className={styles.headerDateBtn}>
              ▶
            </button>
          </div>
          <div className={styles.headerClock}>
            <Clock />
            <div className={styles.headerClockDate}>
              {new Date().toLocaleDateString("th-TH", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}{" "}
              (GMT+7)
              <div>ประเทศไทย</div>
            </div>
          </div>
        </header>

        <div className={styles.tableSummaryRow}>
          <span className={styles.tableSummaryTag}>
            โต๊ะ: {allNotAvailable}/{allTotal}
          </span>
          <span className={styles.tableSummaryTag}>
            โต๊ะเล็ก: {smallNotAvailable}/{smallTotal}
          </span>
          <span className={styles.tableSummaryTag}>
            โต๊ะใหญ่: {largeNotAvailable}/{largeTotal}
          </span>
        </div>

        
        <div style={{ flex: 1, padding: 32 }}>
          <div className={styles.legendCol}>
            <div className={styles.legendRow}>
              <div className={`${styles.legendIcon} ${styles.legendIconAvailable}`} />
              <span className={styles.legendLabel}>ว่าง</span>
            </div>
            <div className={styles.legendRow}>
              <div className={`${styles.legendIcon} ${styles.legendIconReserved}`} />
              <span className={styles.legendLabel}>จองแล้ว</span>
            </div>
            <div className={styles.legendRow}>
              <div className={`${styles.legendIcon} ${styles.legendIconOccupied}`} />
              <span className={styles.legendLabel}>กำลังใช้งาน</span>
            </div>
          </div>
       <div className={styles.tableGrid}>
            {tables.map((table) => (
              <div
                key={table.id}
                onClick={() => openModal("order", table.id)}
                className={
                  table.status === "available"
                    ? styles.tableCardAvailable
                    : table.status === "reserved"
                    ? styles.tableCardReserved
                    : styles.tableCardOccupied
                }
              >
                <div className={styles.tableCardId}>{table.id}</div>
                <div className={styles.tableCardSeats}>
                  {table.seats} ที่นั่ง
                </div>
                <div className={styles.tableCardStatus}>
                  {getTableStatusLabel(table)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
      {/* Order Modal */}
     {showModal && modalMode === "order" && (
        <div className={styles.overlay} onClick={closeModal}>
          <div
            className={styles.orderModalCustom}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.orderModalCustomLeft}>
              <div className={styles.orderModalCustomHeader}>
                <span className={styles.orderModalCustomTitle}>
                  รายการอาหาร
                </span>
                <button
                  onClick={closeModal}
                  className={styles.orderModalCustomClose}
                >
                  ✖
                </button>
              </div>

              <div className={styles.orderModalCustomItemsGrid}>
                {orderItems.length === 0 ? (
                  <div className={styles.orderModalCustomEmpty}>ยังไม่มีรายการอาหาร</div>
                ) : (
                  orderItems.map((it) => (
                    <div key={it.id} className={styles.orderModalCustomItem}>
                      <div className={styles.orderModalCustomItemRow}>
                        <div>
                          <div className={styles.orderModalCustomItemName}>{it.name}</div>
                        </div>
                      </div>
                      <div className={styles.orderModalCustomItemDetail}>
                        <span>จำนวน <b>x{it.qty}</b></span>
                        <span>ราคา <b>{it.price} ฿</b></span>
                      </div>
                      <div className={styles.orderModalCustomItemActions}>
                        <button onClick={() => incItem(it.id)} className={styles.orderModalCustomIncBtn}>+</button>
                        <button onClick={() => decItem(it.id)} className={styles.orderModalCustomDecBtn}>-</button>
                        <button onClick={() => removeItem(it.id)} className={styles.orderModalCustomRemoveBtn}>ลบ</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className={styles.orderModalCustomRight}>
              <div className={styles.orderModalCustomReceiptBox}>
<Receipt
  customer={
    reservations.find((r) => r.tableId === selectedTableId)?.name ||
    formName ||
    "-"
  }
  id={
    reservations.find((r) => r.tableId === selectedTableId)?.id ||
    orders.find(
      (o) => o.tableId === selectedTableId && o.orderStatus === "active"
    )?.id ||
    "-"
  }
  orderNo={`INV${Date.now().toString().slice(-6)}`}
  table={selectedTableId || "-"}
  items={orderItems}
  subtotal={orderSubtotal}
  tax={orderTax}
  total={orderTotal}
  cashier="Cashier"
  status={orderItems.length > 0 ? "ยังไม่ชำระเงิน" : "ยังไม่มีรายการ"}
/>

                <div className={styles.orderModalCustomActions}>
                  <button
                    className={styles.orderModalCustomQrBtn}
                    onClick={() => { setQrGenerated(false); setShowQrOverlay(true); }}
                  >
                    QR
                  </button>
                  <button onClick={() => { setShowModal(false); setShowPaymentModal(true); }} className={styles.orderModalCustomPayBtn}>+ ชำระเงิน</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showQrOverlay && (
        <div className={styles.overlay} onClick={() => { setShowQrOverlay(false); setQrGenerated(false); }}>
          <div className={styles.qrOrderOverlay} onClick={(e) => e.stopPropagation()}>
            <div className={styles.qrOrderHeader}>สำหรับสั่งอาหาร</div>
            <div className={styles.qrOrderTable}>โต๊ะ: {selectedTableId || "-"}</div>
            <div className={styles.qrOrderCenter}>
              {!selectedTableId ? (
                <p>ยังไม่ได้เลือกโต๊ะ</p>
              ) : !qrGenerated ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                  <button
                    className={styles.qrOrderPrintBtn}
                    onClick={async () => {
                      // สร้าง order ผ่าน api.js ก่อนแสดง QR
                      const ord = await createOrderForTable(selectedTableId);
                      if (ord) {
                        setQrGenerated(true);
                        // sync order items if any
                        const orderFromState = orders.find((o) => o.id === ord.id) || ord;
                        if (orderFromState && Array.isArray(orderFromState.items)) {
                          setOrderItems(orderFromState.items.map((it: any) => ({
                            id: it.menuId || it.id,
                            name: it.name,
                            qty: it.qty,
                            price: it.price,
                          })));
                        }
                      } else {
                        alert("เกิดข้อผิดพลาดในการสร้างคำสั่ง/บิล");
                      }
                    }}
                  >
                    สร้าง QR
                  </button>
                  <div style={{ color: "#fff", opacity: 0.85 }}>กด "สร้าง QR" เพื่อแสดงรหัส</div>
                </div>
              ) : (
                <QRCodeCanvas
                  value={`${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/order/${selectedTableId}`}
                  size={220}
                  includeMargin={true}
                />
              )}
            </div>

            {qrGenerated && (
              <button className={styles.qrOrderPrintBtn} style={{ marginBottom: 8 }} onClick={() => window.print()}>ปริ้น</button>
            )}
            <button className={styles.qrOrderCloseBtn} onClick={() => { setShowQrOverlay(false); setQrGenerated(false); }}>ปิด</button>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div className={styles.overlay} onClick={() => setShowPaymentModal(false)}>
          <div className={styles.paymentModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.paymentModalLeft}>
              <div style={{ fontWeight: "bold", fontSize: 22, marginBottom: 12 }}>รายการอาหาร</div>
              <div style={{ height: 5, background: "#FFF", borderRadius: 2, marginBottom: 12 }} />
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <div className={styles.orderModalTableTag}>โต๊ะ: {selectedTableId || "-"}</div>
                <div className={styles.orderModalTableTag}>ID: {reservations.find((r) => r.tableId === selectedTableId)?.id || "-"}</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {orderItems.map((it) => (
                  <div key={it.id} className={styles.paymentModalItem}>
                    <div className={styles.paymentModalItemName}>{it.name}</div>
                    <div className={styles.paymentModalItemDetail}>จำนวน x{it.qty} | ราคา {it.price} ฿</div>
                  </div>
                ))}
              </div>
            </div>
            <div className={styles.paymentModalCenter}>
              <button className={styles.paymentBackBtn} onClick={() => { setShowPaymentModal(false); setShowModal(true); setModalMode("order"); }} aria-label="ย้อนกลับ">←</button>
              <div className={styles.paymentModalReceiptBox}>
<Receipt
  customer={
    reservations.find((r) => r.tableId === selectedTableId)?.name ||
    formName ||
    "-"
  }
  id={
    reservations.find((r) => r.tableId === selectedTableId)?.id ||
    orders.find(
      (o) => o.tableId === selectedTableId && o.orderStatus === "active"
    )?.id ||
    "-"
  }
  orderNo={`INV${Date.now().toString().slice(-6)}`}
  table={selectedTableId || "-"}
  items={orderItems}
  subtotal={orderSubtotal}
  tax={orderTax}
  total={orderTotal}
  cashier="Cashier"
  status={orderItems.length > 0 ? "ยังไม่ชำระเงิน" : "ยังไม่มีรายการ"}
/>

              </div>
            </div>
            <div className={styles.paymentModalRight}>
              <div className={styles.paymentSection}>
                <h3 className={styles.paymentTitle}>การชำระเงิน</h3>
                <div className={styles.paymentDivider} />
                <div className={styles.paymentMethodTitle}>รูปแบบการชำระเงิน</div>
                <div className={styles.paymentMethodRow}>
                  <button onClick={() => setPaymentMethod("qr")} className={`${styles.paymentMethodBtn} ${paymentMethod === "qr" ? styles.paymentMethodBtnActive : ""}`}>QR CODE</button>
                  <button onClick={() => setPaymentMethod("cash")} className={`${styles.paymentMethodBtn} ${paymentMethod === "cash" ? styles.paymentMethodBtnActive : ""} ${paymentMethod !== "cash" ? styles.paymentMethodBtnCashInactive : ""}`}>เงินสด</button>
                </div>

                {paymentMethod === "qr" && (
                  <div className={styles.qrSection}>
                    <QRCodeCanvas value={`${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/pay/${selectedTableId}?total=${orderTotal}`} size={200} />
                    <div className={styles.qrAmount}>{orderTotal.toLocaleString()} บาท</div>
                    <button className={styles.qrSaveBtn} onClick={() => setShowPaymentModal(false)}>บันทึก QR code</button>
                  </div>
                )}

                {paymentMethod === "cash" && (
                  <div>
                    <div className={styles.cashSectionTitle}>เงินสด</div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cashInput === 0 ? "" : cashInput.toString()}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCashInput(val === "" ? 0 : Number(val));
                      }}
                      className={styles.cashInput}
                      placeholder="0"
                    />
                    <div className={styles.cashChangeTitle}>เงินทอน</div>
                    <div className={styles.cashChangeValue}>
                      {cashInput > orderTotal ? (cashInput - orderTotal).toFixed(2) : "0.00"} ฿
                    </div>
                    <button
                      onClick={async () => {
                        const ok = await payOrder();
                        if (ok) {
                          setShowPaymentModal(false);
                          setShowModal(false);
                          setOrderItems([]);
                          setSelectedTableId(null);
                        }
                      }}
                      className={styles.cashConfirmBtn}
                      disabled={cashInput < orderTotal}
                    >
                      ยืนยันการชำระ
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default CashierPage;