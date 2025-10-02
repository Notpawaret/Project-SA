import { useEffect, useState, useMemo } from "react";
import styles from "../../styles/chef.module.css";
import Image from "next/image";

// ✅ ใช้ api.js
import {
  loadOrders,
  loadMenus,
  loadIngredients,
  loadToppings,
  updateChefItemStatus,
  cancelItem,
  completeOrder,
  cancelOrder,
} from "@/lib/api";

type Ingredient = {
  id: string;
  name: string;
  category: string;
  status: "คงเหลือ" | "หมด";
  stock: number;
  unit: string;
  detail: string;
  price: number;
  quantity?: number;
};

type OrderItem = {
  menuId: string;
  name: string;
  qty: number;
  price: number;
  status: "pending" | "done" | "cancelled";
  category: string;
  toppings: any[];
  note?: string;
};

type Order = {
  id: string;
  tableId: string;
  items: OrderItem[];
  orderStatus: "active" | "completed" | "closed" | "cancelled";
  billStatus: "unpaid" | "paid";
  dateTime: string;
};

export default function ChefOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [menus, setMenus] = useState<any[]>([]);
  const [toppings, setToppings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hideDone, setHideDone] = useState(false);

  // โหลดข้อมูลครั้งแรก
  useEffect(() => {
    const fetchAllData = async () => {
      try {
        const [ordersRes, menusRes, ingredientsRes, toppingsRes] =
          await Promise.all([
            loadOrders({ orderStatus: "active" }),
            loadMenus(),
            loadIngredients(),
            loadToppings(),
          ]);

        setOrders(Array.isArray(ordersRes) ? ordersRes : []);
        setMenus(Array.isArray(menusRes) ? menusRes : []);
        setIngredients(Array.isArray(ingredientsRes) ? ingredientsRes : []);
        setToppings(Array.isArray(toppingsRes) ? toppingsRes : []);

        localStorage.setItem(
          "ingredientsData",
          JSON.stringify(ingredientsRes)
        );
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, []);

  /** รวม items ที่ยังไม่เสร็จ */
  const pendingItems = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => o.orderStatus !== "completed" && o.orderStatus !== "cancelled"
    );

    return activeOrders.flatMap((o) =>
      o.items.map((it) => {
        const m = menus.find((mm) => mm.id === it.menuId);
        return {
          ...it,
          name: it.name ?? m?.name ?? "ไม่พบชื่อเมนู",
          category: it.category ?? m?.category ?? "เมนูอื่นๆ",
        };
      })
    );
  }, [orders, menus]);

  const totalPendingQty = useMemo(
    () => pendingItems.reduce((s, it) => s + it.qty, 0),
    [pendingItems]
  );

  // ฟังก์ชันแปลง toppings ให้เป็นชื่อจริง
  const formatToppings = (itemToppings: any[]) => {
    if (!itemToppings || itemToppings.length === 0) return "";
    return itemToppings
      .map((t) => {
        if (typeof t === "string") {
          const found = toppings.find((tp) => tp.id === t);
          return found?.name ?? t;
        }
        if (typeof t === "object") {
          return t.name ?? t.id;
        }
        return "";
      })
      .filter(Boolean)
      .join(", ");
  };

  // Sidebar Component
  function Sidebar() {
    const isDataLoaded = orders.length > 0;
    const categories = ["ก๋วยเตี๋ยว", "ของทานเล่น", "เครื่องดื่ม", "เมนูอื่นๆ"];

    return (
      <aside className={styles.sidebar}>
        <div className={styles.railHeader}>เชฟ</div>

        <div className={styles.summaryCard}>
          <div className={styles.iconBox}>
            <Image
              src="/icons/fork-knife.svg"
              alt="chef"
              width={36}
              height={36}
              priority
            />
          </div>
          <div className={styles.summaryNum}>{totalPendingQty}</div>
          <div className={styles.summaryLabel}>จำนวนรายการอาหาร</div>
        </div>

        <div className={styles.sideScroll}>
          <div className={styles.catCard}>
            {categories.map((cat) => {
              const filteredItems = isDataLoaded
                ? orders
                    .filter((o) => o.orderStatus !== "completed")
                    .flatMap((o) =>
                      o.items.map((item) => {
                        const menuInfo = menus.find(
                          (menu) => menu.id.toString() === item.menuId.toString()
                        );
                        return {
                          ...item,
                          name: menuInfo?.name || "ไม่พบชื่อเมนู",
                          category: menuInfo?.category || "เมนูอื่นๆ",
                        };
                      })
                    )
                    .filter((item) => item.category === cat)
                : [];

              return (
                <div className={styles.catSection} key={cat}>
                  <div className={styles.catTitle}>{cat}</div>
                  <ul className={styles.navList}>
                    {filteredItems.map((it, i) => (
                      <li key={`${cat}-${i}`} className={styles.navItem}>
                        <span className={styles.itemLabel}>{it.name}</span>
                        <span className={styles.badge}>{it.qty}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    );
  }

  return (
    <div style={{ display: "flex", background: "#FAF5F4", minHeight: "100vh" }}>
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}
      >
        {/* Orders Section */}
        <div className={styles.board}>
          <section className={styles.col}>
            <div className={styles.topButtons}>
              <button
                className={styles.orangeBtn}
                onClick={() => setHideDone(!hideDone)}
              >
                {hideDone ? "แสดงเมนูที่เสร็จแล้ว" : "ซ่อนเมนูที่เสร็จแล้ว"}
              </button>
            </div>

            <div className={styles.cardsGrid}>
              {orders.map((order) => (
                <div key={order.id} className={styles.card}>
                  {/* เวลา */}
                  <div className={styles.cardTime}>
                    {new Date(order.dateTime).toLocaleTimeString("th-TH", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </div>

                  {/* ข้อมูลลูกค้า */}
                  <div className={styles.cardHeaderInfo}>
                    โต๊ะ: {order.tableId}
                    <br />
                    ID: {order.id}
                  </div>

                  {/* รายการอาหาร */}
                  <ul className={styles.cardList}>
                    {order.items
                      .filter((item) => (hideDone ? item.status !== "done" : true))
                      .map((item, idx) => (
                        <li
                          key={`${order.id}-${idx}`}
                          className={styles.cardItemRow}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              flex: 1,
                            }}
                          >
                            <div style={{ fontWeight: "bold" }}>
                              {item.qty} x {item.name}
                            </div>

                            {item.toppings && item.toppings.length > 0 && (
                              <div className={styles.toppingText}>
                                รายละเอียด: {formatToppings(item.toppings)}
                              </div>
                            )}

                            {item.note && (
                              <div className={styles.noteText}>
                                หมายเหตุ: {item.note}
                              </div>
                            )}
                          </div>

                          {/* ปุ่ม ✔ ✖ */}
                          <div style={{ display: "flex", gap: "8px" }}>
                            <button
                              className={styles.primaryBtn}
                              style={{
                                width: "auto",
                                padding: "6px 12px",
                                fontWeight: "bold",
                              }}
                              onClick={async () => {
                                try {
                                  await updateChefItemStatus(
                                    order.id,
                                    idx,
                                    "done"
                                  );

                                  setOrders((prev) =>
                                    prev.map((o) => {
                                      if (o.id !== order.id) return o;

                                      const updatedItems = o.items.map((it, i) =>
                                        i === idx
                                          ? { ...it, status: "done" }
                                          : it
                                      );

                                      const allDone = updatedItems.every(
                                        (it) =>
                                          it.status === "done" ||
                                          it.status === "cancelled"
                                      );

                                      if (allDone) {
                                        completeOrder(order.id).catch(
                                          console.error
                                        );
                                      }

                                      return {
                                        ...o,
                                        items: updatedItems,
                                        orderStatus: allDone
                                          ? "completed"
                                          : o.orderStatus,
                                      };
                                    })
                                  );
                                } catch (err) {
                                  console.error("Error updating item:", err);
                                  alert("ไม่สามารถอัปเดตสถานะเมนูได้");
                                }
                              }}
                            >
                              {item.status === "done" ? "ทำเสร็จแล้ว" : "✔"}
                            </button>

                            <button
                              className={styles.cancelBtn}
                              style={{
                                width: "40px",
                                height: "40px",
                                padding: 0,
                              }}
                              onClick={async () => {
                                try {
                                  await cancelItem(order.id, idx);

                                  setOrders((prev) =>
                                    prev.map((o) => {
                                      if (o.id !== order.id) return o;

                                      const updatedItems = o.items.map((it, i) =>
                                        i === idx
                                          ? { ...it, status: "cancelled" }
                                          : it
                                      );

                                      const allCancelled = updatedItems.every(
                                        (it) => it.status === "cancelled"
                                      );

                                      if (allCancelled) {
                                        cancelOrder(order.id).catch(
                                          console.error
                                        );
                                      }

                                      return {
                                        ...o,
                                        items: updatedItems,
                                        orderStatus: allCancelled
                                          ? "cancelled"
                                          : o.orderStatus,
                                      };
                                    })
                                  );
                                } catch (err) {
                                  console.error("Error cancelling item:", err);
                                  alert("ไม่สามารถยกเลิกเมนูได้");
                                }
                              }}
                            >
                              ✖
                            </button>
                          </div>
                        </li>
                      ))}
                  </ul>

                  {/* สถานะ */}
                  <p className={styles.cardStatus}>
                    สถานะ:{" "}
                    <span
                      className={
                        order.orderStatus === "completed"
                          ? styles.statusDoneText
                          : order.orderStatus === "cancelled"
                          ? styles.statusCancelledText
                          : styles.statusPendingText
                      }
                    >
                      {order.orderStatus === "completed"
                        ? "✅ ทำเสร็จแล้ว"
                        : order.orderStatus === "cancelled"
                        ? "❌ ยกเลิกแล้ว"
                        : "⏳ กำลังทำ"}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
