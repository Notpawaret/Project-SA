// pages/customer/table/[tableId]/menu/[menuId].tsx
import React, { useState, useEffect } from "react";
import styles from "@/styles/menuDetail.module.css";
import { useRouter } from "next/router";
import { loadMenus, loadToppings } from "@/lib/api";

type Menu = {
  id: string;
  name: string;
  price: number;
  description?: string;
  image?: string;
};

type Topping = {
  id: string;
  name: string;
  price: number;
};

export default function MenuDetail() {
  const [qty, setQty] = useState(1);
  const [selectedToppings, setSelectedToppings] = useState<Topping[]>([]);
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState<Menu | null>(null);
  const [toppings, setToppings] = useState<Topping[]>([]);

  const router = useRouter();
  const { menuId, tableId } = router.query;
  const tid = Array.isArray(tableId) ? tableId[0] : tableId;
  const id = Array.isArray(menuId) ? menuId[0] : menuId;

  // โหลดเมนูและท็อปปิ้งจาก API
  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      try {
        const menuData: Menu[] = await loadMenus();
        const found =
          (Array.isArray(menuData) ? menuData : []).find((m) => m.id === id) ||
          null;
        setMenu(found);

        const toppingData: Topping[] = await loadToppings();

        // ✅ แสดงท็อปปิ้งเฉพาะเมนู M001–M004 (ตาม logic เดิม)
        if (["M001", "M002", "M003", "M004"].includes(id)) {
          setToppings(Array.isArray(toppingData) ? toppingData : []);
        } else {
          setToppings([]);
        }
      } catch (error) {
        console.error("โหลดข้อมูลไม่สำเร็จ:", error);
      }
    };

    fetchData();
  }, [id]);

  const handleToppingChange = (topping: Topping) => {
    setSelectedToppings((prev) =>
      prev.find((t) => t.id === topping.id)
        ? prev.filter((t) => t.id !== topping.id)
        : [...prev, topping]
    );
  };

  // ✅ ฟังก์ชัน normalize topping ids (เพื่อ compare)
  const normalizeToppings = (tops: Topping[]) =>
    tops.map((t) => t.id).sort().join(",");

  const handleAddToCart = () => {
    if (!menu || !tid) return;

    const stored =
      typeof window !== "undefined"
        ? localStorage.getItem(`myOrder-${tid}`)
        : null;

    let orders = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(orders)) orders = [];

    const idx = orders.findIndex(
      (o: any) =>
        o.menuId === menu.id &&
        normalizeToppings(o.toppings) === normalizeToppings(selectedToppings) &&
        o.note === note
    );

    if (idx > -1) {
      orders[idx].qty += qty; // ✅ ใช้ qty
    } else {
      orders.push({
        menuId: menu.id,
        name: menu.name,
        qty, // ✅ ใช้ qty
        price: menu.price,
        toppings: selectedToppings,
        note,
      });
    }

    localStorage.setItem(`myOrder-${tid}`, JSON.stringify(orders));
    alert("เพิ่มลงตะกร้าแล้ว!");
  };

  return (
    <div className={styles.menuDetailBg}>
      <div className={styles.menuDetailContainer}>
        {/* Left */}
        <div className={styles.menuDetailLeft}>
          <div className={styles.menuDetailBox}>
            {menu?.image ? (
              <img
                className={styles.menuDetailImg}
                src={menu.image}
                alt={menu.name}
              />
            ) : (
              <div
                className={styles.menuDetailImg}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {menu ? "ไม่มีภาพ" : "กำลังโหลด..."}
              </div>
            )}
          </div>
          <div className={styles.menuDetailImageContainer}>
            <div className={styles.menuDetailQtyBox}>
              <button
                className={styles.menuDetailQtyBtn}
                onClick={() => setQty(Math.max(1, qty - 1))}
              >
                -
              </button>
              <div className={styles.menuDetailQtyNum}>{qty}</div>
              <button
                className={styles.menuDetailQtyBtn}
                onClick={() => setQty(qty + 1)}
              >
                +
              </button>
            </div>
          </div>
          <div className={styles.menuDetailNoteBox}>
            <label htmlFor="notes" className={styles.menuDetailNoteLabel}>
              หมายเหตุเพิ่มเติม
            </label>
            <textarea
              id="notes"
              placeholder="เช่น ไม่ใส่ผงชูรส / เผ็ดน้อย"
              className={styles.menuDetailNoteInput}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        {/* Right */}
        <div className={styles.menuDetailRight}>
          <div className={styles.menuDetailTitleBox}>
            <h1 className={styles.menuDetailTitle}>
              {menu ? menu.name : "กำลังโหลด..."}
            </h1>
            <div className={styles.menuDetailPriceDescBox}>
              <div className={styles.menuDetailPrice}>
                {menu ? `${menu.price} ฿` : ""}
              </div>
              <div className={styles.menuDetailDesc}>
                {menu ? menu.description : ""}
              </div>
            </div>
          </div>

          {/* toppings */}
          {toppings.length > 0 && (
            <div className={styles.menuDetailToppingBox}>
              <h3 className={styles.menuDetailToppingTitle}>เพิ่มท็อปปิ้ง</h3>
              {toppings.map((topping) => (
                <div key={topping.id} className={styles.menuDetailToppingItem}>
                  <div className={styles.menuDetailToppingCheckBoxWrap}>
                    <input
                      type="checkbox"
                      checked={selectedToppings.some(
                        (t) => t.id === topping.id
                      )}
                      onChange={() => handleToppingChange(topping)}
                      className={styles.menuDetailToppingCheckBox}
                    />
                    <div className={styles.menuDetailToppingName}>
                      {topping.name}
                    </div>
                  </div>
                  <div className={styles.menuDetailToppingPrice}>
                    {topping.price} ฿
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className={styles.menuDetailBtnBox}>
            <button
              className={styles.menuDetailBackBtn}
              onClick={() => {
                router.back();
              }}
            >
              ย้อนกลับ
            </button>
            <button
              className={styles.menuDetailAddBtn}
              onClick={handleAddToCart}
            >
              ใส่ตะกร้า
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
