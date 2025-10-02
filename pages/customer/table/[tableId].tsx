// pages/customer/table/[tableId].tsx
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import styles from "../../../styles/tablePage.module.css";

// import api.js utilities
import {
  loadMenus,
  loadOrders,
  getOrder,
  addOrder,
} from "/lib/api";

// ---------- Interfaces ----------
interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
}

interface Topping {
  id: string;
  name: string;
  price: number;
}

interface OrderItem {
  menuId: string;
  qty: number;
  toppings?: Topping[];
  note?: string;
}

interface Order {
  id: string;
  tableId: string;
  items: OrderItem[];
  orderStatus: "active" | "completed" | "closed" | "cancelled";
  billStatus: "unpaid" | "paid";
  dateTime: string;
  updatedAt?: string;
}

// ---------- Component ----------
export default function TablePage() {
  const router = useRouter();
  const { tableId } = router.query;
  const tid = Array.isArray(tableId) ? tableId[0] : tableId;

  const [order, setOrder] = useState<Order | null>(null);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [group, setGroup] = useState<string>("ก๋วยเตี๋ยว");
  const [loadingMenus, setLoadingMenus] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string>("");

  // โหลดเมนู
  useEffect(() => {
    const fetchMenus = async () => {
      try {
        const data = await loadMenus();
        setMenus(data);
      } catch (err) {
        console.error("เมนู error:", err);
        setErrorMsg("ไม่สามารถโหลดเมนูได้");
      } finally {
        setLoadingMenus(false);
      }
    };
    fetchMenus();
  }, []);

  // โหลดหรือสร้าง order
  useEffect(() => {
    if (!tid) return;

    const fetchOrCreateOrder = async () => {
      try {
        // 1) localStorage
        const existingOrderId =
          typeof window !== "undefined"
            ? localStorage.getItem(`order-${tid}`)
            : null;

        if (existingOrderId) {
          try {
            const data = await getOrder(existingOrderId);
            if (
              data &&
              data.orderStatus === "active" &&
              data.billStatus !== "paid"
            ) {
              setOrder(data);
              return;
            } else {
              localStorage.removeItem(`order-${tid}`);
            }
          } catch (err) {
            console.warn("order ใน localStorage ใช้ไม่ได้ ลบแล้วสร้างใหม่");
            localStorage.removeItem(`order-${tid}`);
          }
        }

        // 2) เช็ค backend → หา active order ล่าสุดของโต๊ะ
        const activeOrders = await loadOrders({
          tableId: tid,
          orderStatus: "active",
        });

        if (Array.isArray(activeOrders) && activeOrders.length > 0) {
          const latestOrder = activeOrders.sort(
            (a, b) =>
              new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
          )[0];

          if (latestOrder.billStatus !== "paid") {
            setOrder(latestOrder);
            if (typeof window !== "undefined") {
              localStorage.setItem(`order-${tid}`, latestOrder.id);
            }
            return;
          }
        }

        // 3) ไม่มี active order → สร้างใหม่
        const data = await addOrder({
          tableId: tid,
          items: [],
          orderStatus: "active",
          billStatus: "unpaid",
          dateTime: new Date().toISOString(),
        });

        setOrder(data);
        if (typeof window !== "undefined") {
          localStorage.setItem(`order-${tid}`, data.id);
        }
      } catch (err) {
        console.error("ไม่สามารถสร้าง/ดึงออเดอร์ได้", err);
        setErrorMsg("ไม่สามารถสร้าง/ดึงออเดอร์ได้");
      }
    };

    fetchOrCreateOrder();
  }, [tid]);

  if (!tid) return <p>Loading...</p>;

  return (
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <h2 className={styles.sidebarTitle}>โต๊ะหมายเลข: {tid}</h2>
        {order ? (
          <>
            <div>
              <strong>Order ID:</strong> {order.id}
            </div>
            <div>
              <strong>สถานะ:</strong> {order.orderStatus}
            </div>
            <div>
              <strong>เวลา:</strong>{" "}
              {order.dateTime
                ? new Date(order.dateTime).toLocaleString("th-TH", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })
                : "-"}
            </div>
          </>
        ) : (
          <div>กำลังสร้างออเดอร์...</div>
        )}
      </aside>

      {/* Main Content */}
      <main className={styles.mainContent}>
        <div className={styles.menuGroup}>
          {menuGroups.map((g) => (
            <button
              key={g.value}
              className={
                group === g.value ? styles.menuBtnActive : styles.menuBtn
              }
              onClick={() => {
                if (g.value === "order") {
                  router.push(`/customer/table/${tid}/my-order`);
                } else {
                  setGroup(g.value);
                }
              }}
            >
              {g.label}
            </button>
          ))}
        </div>

        {loadingMenus ? (
          <div>กำลังโหลดเมนู...</div>
        ) : errorMsg ? (
          <div style={{ color: "red" }}>{errorMsg}</div>
        ) : (
          <div className={styles.menuGrid}>
            {group === "all" ? (
              order?.items?.length ? (
                order.items.map((item, idx) => {
                  const menu = menus.find((m) => m.id === item.menuId);
                  if (!menu) return null;
                  return (
                    <div
                      key={`${order.id}-${item.menuId}-${idx}`}
                      className={styles.menuCard}
                    >
                      <img
                        src={menu.image || "/placeholder.png"}
                        alt={menu.name}
                        className={styles.menuImg}
                      />
                      <div className={styles.menuName}>{menu.name}</div>
                      <div className={styles.menuDesc}>{menu.description}</div>
                      <div className={styles.menuPrice}>
                        ราคา {menu.price} บาท
                      </div>
                      <div>จำนวน: {item.qty}</div>
                      {item.toppings && item.toppings.length > 0 && (
                        <div>
                          ท็อปปิ้ง:{" "}
                          {item.toppings.map((t) => t.name).join(", ")}
                        </div>
                      )}
                      {item.note && <div>หมายเหตุ: {item.note}</div>}
                    </div>
                  );
                })
              ) : (
                <div>ยังไม่มีรายการอาหารที่สั่ง</div>
              )
            ) : (
              getMenusByGroup(group, menus).map((menu) => (
                <div key={menu.id} className={styles.menuCard}>
                  <img
                    src={menu.image || "/placeholder.png"}
                    alt={menu.name}
                    className={styles.menuImg}
                  />
                  <div className={styles.menuName}>{menu.name}</div>
                  <div className={styles.menuDesc}>{menu.description}</div>
                  <div className={styles.menuPrice}>
                    ราคา {menu.price} บาท
                  </div>
                  <button
                    className={styles.orderBtn}
                    disabled={!order} // ✅ ป้องกันกดก่อน order ถูกสร้าง
                    onClick={() =>
                      order &&
                      router.push(
                        `/customer/table/${tid}/menu/${menu.id}?orderId=${order.id}&tableId=${tid}`
                      )
                    }
                  >
                    สั่งเลย
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}

// Group ปุ่มหมวดเมนู
const menuGroups = [
  { label: "🍜 ก๋วยเตี๋ยว", value: "ก๋วยเตี๋ยว" },
  { label: "🥗 ของทานเล่น", value: "ของทานเล่น" },
  { label: "🥤 เครื่องดื่ม", value: "เครื่องดื่ม" },
  { label: "🍧 เมนูอื่นๆ", value: "เมนูอื่นๆ" },
  { label: "🛒 ตะกร้า", value: "order" },
  { label: "🧾 รายการอาหาร", value: "all" },
];

// Helper แยกเมนูตาม category
function getMenusByGroup(group: string, menus: MenuItem[]): MenuItem[] {
  if (
    ["ก๋วยเตี๋ยว", "ของทานเล่น", "เครื่องดื่ม", "เมนูอื่นๆ"].includes(
      group
    )
  ) {
    return menus.filter((m) => m.category === group);
  }
  return [];
}
