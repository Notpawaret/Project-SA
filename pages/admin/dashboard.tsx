import React, { useState, useEffect, useMemo } from "react";
import styles from "../../styles/adminDashboard.module.css";
import AdminSidebar from "../../components/AdminSidebar";
import OrdersReport from "../../components/OrdersReport";
import {
  loadEmployees,
  loadOrders,
  loadMenus
} from "@/lib/api";

type OrderItem = {
  id: string;
  name: string;
  qty: number;
  price: number;
};

export default function DashboardPage() {
  const [ordersData, setOrdersData] = useState<any[]>([]);
  const [paidCount, setPaidCount] = useState<number>(0);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [menusData, setMenusData] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );

  useEffect(() => {
    async function fetchData() {
      try {
        const [ordersJson, menusJson] = await Promise.all([
          loadOrders(),
          loadMenus(),
        ]);

        setOrdersData(Array.isArray(ordersJson) ? ordersJson : []);
        setMenusData(Array.isArray(menusJson) ? menusJson : []);
      } catch (err) {
        console.error("โหลดข้อมูลล้มเหลว", err);
        setOrdersData([]);
        setMenusData([]);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const totalRevenue = useMemo(() => {
    if (!Array.isArray(ordersData)) return 0;
    return ordersData.reduce((sum: number, order: any) => {
      if (!Array.isArray(order.items)) return sum;
      const orderTotal = order.items.reduce((s: number, item: any) => {
        const base = (item.qty || 0) * (item.price || 0);
        const toppingsTotal = Array.isArray(item.toppings)
          ? item.toppings.reduce((ss: number, t: any) => ss + (t.price || 0), 0)
          : 0;
        return s + base + toppingsTotal;
      }, 0);
      return sum + orderTotal;
    }, 0);
  }, [ordersData]);

  const customersPerDay = useMemo(() => {
    if (!Array.isArray(ordersData)) return 0;
    return ordersData.reduce((sum: number, order: any) => {
      if (!Array.isArray(order.items)) return sum;
      return (
        sum + order.items.reduce((s: number, item: OrderItem) => s + (item.qty || 0), 0)
      );
    }, 0);
  }, [ordersData]);

  const ordersCount = Array.isArray(ordersData) ? ordersData.length : 0;

  const formattedDate = useMemo(() => {
    try {
      const d = new Date(selectedDate + "T00:00:00");
      return d.toLocaleDateString("th-TH", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch (e) {
      return selectedDate;
    }
  }, [selectedDate]);

  const avgSalary = useMemo(() => {
    try {
      const items = Array.isArray(employees) ? employees : [];
      const nums = items
        .map((e: any) => {
          if (!e || e.salary == null) return NaN;
          const s = String(e.salary).replace(/[^0-9.]/g, "");
          const n = Number(s);
          return Number.isFinite(n) ? n : NaN;
        })
        .filter((n: number) => !Number.isNaN(n) && n > 0);
      if (nums.length === 0) return 0;
      const sum = nums.reduce((a: number, b: number) => a + b, 0);
      return Math.round(sum / nums.length);
    } catch (err) {
      return 0;
    }
  }, [employees]);

  if (loading) {
    return <div className={styles.loading}>⏳ กำลังโหลดข้อมูล...</div>;
  }

  return (
    <div className={styles.layout}>
      <AdminSidebar />

      <main className={styles.main}>
        <header className={styles.header}>
          <div>
            <h2>แดชบอร์ด</h2>
            <div className={styles.date}>{formattedDate}</div>
          </div>
          <div>
            <label className={styles.dateLabel}>
              <span>วันที่:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className={styles.dateInput}
              />
            </label>
          </div>
        </header>

        <section className={styles.topRow}>
          <div className={styles.cardsRow}>
            <div className={styles.statCard}>
              <h3>รายได้รวม</h3>
              <p>{totalRevenue.toLocaleString()} บาท</p>
            </div>
            <div className={styles.statCard}>
              <h3>จำนวนคำสั่งซื้อ/วัน</h3>
              <p>{ordersCount}</p>
            </div>
            <div className={styles.statCard}>
              <h3>จำนวนลูกค้า/วัน</h3>
              <p>{customersPerDay}</p>
            </div>
            <div className={styles.statCard}>
              <h3>ชำระแล้ว</h3>
              <p>{paidCount}</p>
            </div>
            <div className={styles.statCard}>
              <h3>รอดำเนินการ</h3>
              <p>{pendingCount}</p>
            </div>
          </div>
        </section>
        <OrdersReport
          onStatusChange={({ paid, pending }) => {
            setPaidCount(paid);
            setPendingCount(pending);
          }}
        />
      </main>
    </div>
  );
}