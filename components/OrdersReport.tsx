import React, { useMemo, useState, useEffect } from "react";
import styles from "../styles/adminDashboard.module.css";
import ordersData from "../data/orders.json";

type Order = {
  id: string;
  tableId: string;
  items: Array<{ name: string; qty: number; price: number }>;
  billStatus?: string;
  dateTime?: string;
};

function calcTotal(items: Order["items"]) {
  return items.reduce((s, it) => {
    const base = (it.qty || 0) * (it.price || 0);
    const toppingsTotal = Array.isArray((it as any).toppings)
      ? (it as any).toppings.reduce((ss: number, t: any) => ss + (t.price || 0), 0)
      : 0;
    return s + base + toppingsTotal;
  }, 0);
}

export default function OrdersReport({
  onStatusChange,
}: {
  onStatusChange?: (counts: { paid: number; pending: number; total: number }) => void;
}) {
  const orders: Order[] = Array.isArray(ordersData) ? ordersData : [];

  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "pending">("all");
  // we no longer use persistent checkResults to hide the button; allow repeated checks
  const [checkResults, setCheckResults] = useState<Record<string, 'idle' | 'found' | 'not-found'>>({});
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  function handleCheck(order: Order) {
    // open receipt modal for this order; keep checkResults for potential analytics but do not hide the button
    const isPaid = order.billStatus === 'paid';
    setCheckResults((s) => ({ ...s, [order.id]: isPaid ? 'found' : 'not-found' }));
    setSelectedOrder(order);
  }


  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter === "all") return true;
      if (statusFilter === "paid") return o.billStatus === "paid";
      // pending: anything that is not 'paid'
      return o.billStatus !== "paid";
    });
  }, [orders, statusFilter]);

  function closeModal() {
    setSelectedOrder(null);
  }

  function calcItemTotalWithToppings(item: Order["items"][0]) {
    const toppingsTotal = Array.isArray((item as any).toppings)
      ? (item as any).toppings.reduce((s: number, t: any) => s + (t.price || 0), 0)
      : 0;
    return (item.qty || 0) * (item.price || 0) + toppingsTotal;
  }

  function calcItemBaseTotal(item: Order["items"][0]) {
    return (item.qty || 0) * (item.price || 0);
  }

  function calcToppingsTotal(item: Order["items"][0]) {
    return Array.isArray((item as any).toppings)
      ? (item as any).toppings.reduce((s: number, t: any) => s + (t.price || 0), 0)
      : 0;
  }

  useEffect(() => {
    if (typeof onStatusChange !== "function") return;
    const paid = orders.filter((o) => o.billStatus === "paid").length;
    const pending = orders.filter((o) => o.billStatus !== "paid").length;
    const total = orders.length;
    onStatusChange({ paid, pending, total });
  }, [orders, onStatusChange]);

  return (
    <div className={styles.reportCard}>
      <div className={styles.reportHeader}>
        <h3>รายงานคำสั่งซื้อ</h3>
        <div className={styles.reportControls}>
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            สถานะ:
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | "paid" | "pending")}
            >
              <option value="all">ทั้งหมด</option>
              <option value="paid">ชำระแล้ว</option>
              <option value="pending">รอดำเนินการ</option>
            </select>
          </label>
        </div>
      </div>

      <table className={styles.reportTable}>
        <thead>
          <tr>
            <th>ชื่อลูกค้า/ผู้สั่ง</th>
            <th>ID</th>
            <th>ยอดชำระทั้งหมด</th>
            <th>สถานะ</th>
            <th>ใบเสร็จ</th>
          </tr>
        </thead>
        <tbody>
          {filteredOrders.map((o) => (
            <tr key={o.id}>
              <td>ลูกค้า</td>
              <td>{o.id}</td>
              <td>{calcTotal(o.items).toFixed(2)} บาท</td>
              <td>{o.billStatus === "paid" ? "ชำระแล้ว" : "รอดำเนินการ"}</td>
              <td>
                <button
                  className={`${styles.actionButton} ${styles.inspectButton}`}
                  onClick={() => handleCheck(o)}
                >
                  ตรวจสอบ
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Receipt Modal */}
      {selectedOrder && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.receiptCard}>
              <div className={styles.receiptHeader}>ใบเสร็จ</div>
              <div className={styles.receiptMeta}>
                <div>วันที่: {new Date(selectedOrder.dateTime || '').toLocaleString('th-TH')}</div>
                <div>สถานะ: {selectedOrder.billStatus === 'paid' ? 'ชำระแล้ว' : 'ยังไม่ชำระเงิน'}</div>
                <div>ชื่อลูกค้า: ลูกค้า</div>
                <div>ID : {selectedOrder.id}</div>
                <div>โต๊ะ : {selectedOrder.tableId}</div>
              </div>
              <div className={styles.receiptItems}>
                {selectedOrder.items.map((it, idx) => (
                  <div key={idx} className={styles.receiptItem}>
                    <div>
                      <div className={styles.itemName}>{it.name} x {it.qty}</div>
                      <div className={styles.itemBase}>ราคา (ไม่รวมท็อปปิ้ง): {calcItemBaseTotal(it).toFixed(2)} บาท</div>
                      {Array.isArray((it as any).toppings) && (it as any).toppings.length > 0 && (
                        <div className={styles.toppingsList}>
                          {(it as any).toppings.map((t: any, i: number) => (
                            <div key={i} className={styles.toppingLine}>{t.name} +{t.price} บาท</div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className={styles.itemPrice}>{calcItemTotalWithToppings(it).toFixed(2)} บาท</div>
                  </div>
                ))}
              </div>
              <div className={styles.receiptTotals}>
                <div className={styles.grandTotal}>ราคาสุทธิ: {selectedOrder.items.reduce((s, it) => s + calcItemTotalWithToppings(it), 0).toFixed(2)} บาท</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className={styles.actionButton} onClick={closeModal}>ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
