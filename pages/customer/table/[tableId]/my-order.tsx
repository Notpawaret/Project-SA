// pages/customer/table/[tableId]/my-order.tsx
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import styles from "../../../../styles/myOrder.module.css";
import { loadMenus, addOrder, updateOrder } from "../../../../lib/api";

interface MenuItem {
  id: string;
  name: string;
  description?: string;   // บางเมนูอาจไม่มีรายละเอียด
  price: number;
  image?: string;         // บางเมนูอาจไม่มีรูป
  category: string;
}

interface Topping {
  id: string;
  name: string;
  price: number;
}

interface OrderItem {
  menuId: string;
  name: string;           
  qty: number;
  price: number;          
  status: "pending" | "completed" | "cancelled"; 
  toppings: Topping[];    
  note?: string;
}

export default function MyOrderPage() {
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const router = useRouter();
  const { tableId } = router.query;
  const tid = Array.isArray(tableId) ? tableId[0] : tableId; // ✅ normalize tableId

  // โหลดเมนูจาก API
  useEffect(() => {
    const fetchMenus = async () => {
      try {
        const data = await loadMenus();
        setMenus(data);
      } catch (err) {
        console.error("เมนู error:", err);
      }
    };
    fetchMenus();
  }, []);

  // โหลด order จาก localStorage (แยกตามโต๊ะ)
  useEffect(() => {
    if (typeof window === "undefined" || !tid) return;
    try {
      const stored = localStorage.getItem(`myOrder-${tid}`);
      if (stored) {
        const parsed = JSON.parse(stored).map((o: any) => ({
          menuId: o.menuId,
          qty: o.qty ?? o.quantity ?? 1,
          toppings:
            o.toppings?.map((t: any) => ({
              id: t.id,
              name: t.name,
              price: t.price ?? 0,
            })) ?? [],
          note: o.note || "",
        }));
        setOrders(parsed);
      }
    } catch (err) {
      console.error("localStorage parse error:", err);
    }
  }, [tid]);

  // คำนวณราคารวม
  const total = orders.reduce((sum, o) => {
    const menu = menus.find((m) => m.id === o.menuId);
    if (!menu) return sum;
    const toppingsTotal =
      o.toppings?.reduce((tSum, t) => tSum + (t.price ?? 0), 0) ?? 0;
    return sum + (menu.price + toppingsTotal) * o.qty;
  }, 0);

  // ✅ ฟังก์ชันส่งคำสั่งซื้อ
  const handleSubmitOrder = async () => {
    if (!tid || orders.length === 0) {
      alert("ไม่มีรายการอาหารหรือไม่พบ tableId");
      return;
    }

    let existingOrderId =
      typeof window !== "undefined"
        ? localStorage.getItem(`order-${tid}`)
        : null;

    const items = orders.map((o) => {
      const menu = menus.find((m) => m.id === o.menuId);
      return {
        menuId: o.menuId,
        name: menu?.name || "ไม่พบชื่อเมนู",
        qty: o.qty,
        price: menu?.price || 0,
        toppings: o.toppings ?? [],
        note: o.note || "",
        status: "pending",
      };
    });

    try {
      if (existingOrderId) {
        // 👉 ถ้ามี order อยู่แล้ว → PATCH update
        await updateOrder(existingOrderId, { items });
      } else {
        // 👉 ถ้าไม่มี order → POST สร้างใหม่
        const newOrder = await addOrder({
          tableId: tid,
          items,
          orderStatus: "active",
          billStatus: "unpaid",
          dateTime: new Date().toISOString(),
        });

        existingOrderId = newOrder.id;

        if (typeof window !== "undefined" && existingOrderId) {
          localStorage.setItem(`order-${tid}`, existingOrderId);
        }
      }

      alert("ส่งคำสั่งซื้อเรียบร้อยแล้ว!");
      if (tid) {
        localStorage.removeItem(`myOrder-${tid}`);
      }
      setOrders([]);
      router.push(`/customer/table/${tid}`);
    } catch (err) {
      console.error("❌ ส่งคำสั่งซื้อไม่สำเร็จ:", err);
      alert("ส่งคำสั่งซื้อไม่สำเร็จ");
    }
  };

  // ลบ item จากตะกร้า
  const handleRemoveItem = (index: number) => {
    const newOrders = orders.filter((_, idx) => idx !== index);
    setOrders(newOrders);
    if (tid) {
      localStorage.setItem(`myOrder-${tid}`, JSON.stringify(newOrders));
    }
  };

  return (
    <div className={styles.myOrderBg}>
      <div className={styles.myOrderHeader}>My Order</div>
      <div className={styles.myOrderMainBox}>
        <div className={styles.myOrderTitle1}>My</div>
        <div className={styles.myOrderTitle2}>Order</div>

        {orders.length === 0 ? (
          <div>ยังไม่มีรายการอาหาร</div>
        ) : (
          orders.map((o, idx) => {
            const menu = menus.find((m) => m.id === o.menuId);
            if (!menu) return null;

            const toppingsTotal =
              o.toppings?.reduce((tSum, t) => tSum + (t.price ?? 0), 0) ?? 0;

            return (
              <div
                key={idx}
                className={styles.myOrderItem}
                style={{ position: "relative" }}
              >
                <button
                  aria-label="ลบรายการนี้"
                  onClick={() => handleRemoveItem(idx)}
                  style={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    width: 32,
                    height: 32,
                    background: "#F44336",
                    border: "none",
                    borderRadius: "6px",
                    color: "#fff",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                    zIndex: 2,
                    padding: 0,
                  }}
                  title="ลบรายการนี้"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <line
                      x1="4"
                      y1="4"
                      x2="16"
                      y2="16"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="16"
                      y1="4"
                      x2="4"
                      y2="16"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>

                <div style={{ display: "flex", gap: "16px", flex: 1 }}>
                  <img
                    src={menu.image || "/placeholder.png"}
                    alt={menu.name}
                    style={{
                      width: "120px",
                      height: "120px",
                      borderRadius: "12px",
                      objectFit: "cover",
                      background: "#f5f5f5",
                      display: "block",
                    }}
                  />
                  <div>
                    <div className={styles.myOrderItemName}>{menu.name}</div>
                    <div className={styles.myOrderItemDesc}>
                      {menu.description}
                    </div>
                    {o.toppings && o.toppings.length > 0 && (
                      <div className={styles.myOrderItemTopping}>
                        ท็อปปิ้ง:{" "}
                        {o.toppings
                          .map((t) => `${t.name} (+${t.price}฿)`)
                          .join(", ")}
                      </div>
                    )}
                    {o.note && o.note.trim() !== "" && (
                      <div className={styles.myOrderItemNote}>
                        หมายเหตุ: {o.note}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ textAlign: "right", minWidth: "100px" }}>
                  <div className={styles.myOrderItemName}>
                    {menu.price + toppingsTotal} ฿
                  </div>
                  <div className={styles.myOrderItemQty}>x{o.qty}</div>
                </div>
              </div>
            );
          })
        )}

        <div className={styles.myOrderTotal}>
          <span>ราคารวมสุทธิ</span>
          <span>{total} ฿</span>
        </div>

        <div
          style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}
        >
          <button
            className={styles.myOrderBtn}
            onClick={() => {
              if (tid) router.push(`/customer/table/${tid}`);
              else router.push("/customer/table");
            }}
          >
            ตกลง
          </button>

          <button className={styles.myOrderBtn} onClick={handleSubmitOrder}>
            ส่งคำสั่งซื้อ
          </button>
        </div>
      </div>
    </div>
  );
}
