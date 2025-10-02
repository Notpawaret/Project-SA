import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "../../styles/AdminMenus.module.css";
import AdminSidebar from "../../components/AdminSidebar";
import {
  loadMenus,
  addMenu,
  updateMenu,
  deleteMenu,
  loadIngredients,
} from "@/lib/api";

const categories = ["ก๋วยเตี๋ยว", "ของทานเล่น", "เครื่องดื่ม", "เมนูอื่นๆ"];

type Ingredient = {
  ingredientId: string;
  name: string;
  amount: number;
  unit: string;
};

type Menu = {
  id: string;
  name: string;
  category: string;
  price: number | string;
  description: string;
  image: string;
  ingredients: Ingredient[];
};

const MenusPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState(categories[0]);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [allIngredients, setAllIngredients] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);

  const [form, setForm] = useState<Menu>({
    id: "",
    name: "",
    category: categories[0],
    price: "",
    description: "",
    image: "",
    ingredients: [],
  });

  const [file, setFile] = useState<File | null>(null);


  // ✅ normalize กันไว้เผื่อ API ส่งมาเป็น ["L002","F006"] แทน object
  const normalizeIngredients = (ings: any[]) =>
    ings.map((ing) => {
      if (typeof ing === "string") {
        const found = allIngredients.find((x) => x.id === ing);
        return {
          ingredientId: ing,
          name: found?.name || ing,
          amount: 1,
          unit: found?.unit || "",
        };
      }
      return ing;
    });
  // โหลดเมนู + วัตถุดิบ
  useEffect(() => {
    (async () => {
      const menuList = await loadMenus();
      const ingredientList = await loadIngredients();
      setMenus(menuList);
      setAllIngredients(ingredientList);
    })();
  }, []);

  const filteredMenus = menus.filter((m) => m.category === selectedCategory);

  // เปลี่ยนค่าในฟอร์มทั่วไป
  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // เพิ่มวัตถุดิบ
  const handleIngredientAdd = (ingredient: any) => {
    setForm({
      ...form,
      ingredients: [
        ...form.ingredients,
        {
          ingredientId: ingredient.id,
          name: ingredient.name,
          amount: 1,
          unit: ingredient.unit || "",
        },
      ],
    });
  };

  // ลบวัตถุดิบ
  const handleIngredientRemove = (idx: number) => {
    const newIngs = [...form.ingredients];
    newIngs.splice(idx, 1);
    setForm({ ...form, ingredients: newIngs });
  };

  // อัปโหลดรูปภาพ
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  // เปิด modal เพิ่มเมนู
  const openAddModal = () => {
    setEditIndex(null);
    setForm({
      id: "",
      name: "",
      category: selectedCategory,
      price: "",
      description: "",
      image: "",
      ingredients: [],
    });
    setFile(null);
    setShowModal(true);
  };

  // เปิด modal แก้ไขเมนู
  const openEditModal = (id: string) => {
    const menu = menus.find((m) => m.id === id);
    if (!menu) return;

    setEditIndex(menus.findIndex((m) => m.id === id));

    setForm({
      id: menu.id,
      name: menu.name,
      category: menu.category,
      price: String(menu.price),
      description: menu.description,
      image: menu.image,
      ingredients: menu.ingredients || [],
    });
    setFile(null);
    setShowModal(true);
  };

  // บันทึกเมนู (Add/Update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const menuData = {
      name: form.name,
      category: form.category,
      price: form.price,
      description: form.description,
      ingredients: JSON.stringify(form.ingredients),
    };

    let result: Menu;

    const normalize = (m: any) => ({
      ...m,
      ingredients: Array.isArray(m.ingredients)
        ? (typeof m.ingredients[0] === "string"
          // server เก่า → คืนเป็น ["L004","F006",...]
          ? m.ingredients.map((id: string) => {
            const found = allIngredients.find((x) => x.id === id);
            return { ingredientId: id, name: found?.name || id, amount: 1, unit: found?.unit || "" };
          })
          : m.ingredients) // server ใหม่ (enriched แล้ว)
        : []
    });

    if (editIndex !== null) {
      result = await updateMenu(form.id, menuData, file);
      setMenus((prev) => prev.map((m) => (m.id === form.id ? result : m)));
    } else {
      result = await addMenu(menuData, file);
      setMenus((prev) => [...prev, result]);
    }

    setShowModal(false);
  };

  // ลบเมนู
  const handleDelete = async (id: string) => {
    await deleteMenu(id);
    setMenus((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <div className={styles.container}>
      <AdminSidebar />

      <main className={styles.main}>
        <header className={styles.header}>
          <h1>จัดการเมนู</h1>
          <p className={styles.subtitle}>ตั้งค่ารายการอาหารต่างๆ</p>
        </header>

        <div className={styles.categoryRow}>
          {categories.map((cat) => (
            <button
              key={cat}
              className={`${styles.categoryBtn} ${selectedCategory === cat ? styles.active : ""
                }`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <section className={styles.menuGrid}>
          <div
            className={styles.addMenuCard}
            onClick={openAddModal}
            style={{ cursor: "pointer" }}
          >
            <div className={styles.addMenuInner}>
              <span>+</span>
              <div>เพิ่มเมนูอาหาร</div>
            </div>
          </div>
          {filteredMenus.map((menu, idx) => (
            <div key={menu.id || idx} className={styles.menuCard} style={{
              background: '#fff',
              borderRadius: '18px',
              boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
              padding: '22px',
              height: '350px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              position: 'relative',
            }}>
              <img
                src={menu.image || "/icons/No_Image.png"}
                alt={menu.name || "No image available"}
                style={{
                  width: "100%",
                  height: "180px",
                  objectFit: "cover",
                  borderRadius: "14px",
                  marginBottom: "12px",
                }}
                onError={(e) => { e.currentTarget.src = "/icons/No_Image.png"; }}
              />
              <div style={{ fontSize: '0.85rem', color: '#888', marginBottom: '2px' }}>ID: {menu.id}</div>
              <div style={{ fontWeight: 600, fontSize: '1.15rem', marginBottom: '6px', color: '#3a2d2d' }}>{menu.name}</div>
              <div style={{ fontSize: '0.98rem', color: '#6c5c5c', marginBottom: '10px', minHeight: '38px' }}>{menu.description}</div>
              <div style={{ position: 'absolute', right: '18px', bottom: '18px', fontWeight: 600, fontSize: '1.15rem', color: '#e26a2c' }}>
                {Number(menu.price).toLocaleString('en-US', { minimumFractionDigits: 2 })} ฿
              </div>
              {/* ปุ่มแก้ไข/ลบ */}
              <div style={{ marginTop: 12, display: "flex", gap: 6 }}>
                <button
                  style={{
                    background: "#1e88e5",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "4px 12px",
                    cursor: "pointer",
                  }}
                  onClick={() => openEditModal(menu.id)}
                >
                  แก้ไข
                </button>
                <button
                  style={{
                    background: "#e57373",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "4px 12px",
                    cursor: "pointer",
                  }}
                  onClick={() => handleDelete(menu.id)}
                >
                  ลบ
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* Modal */}
        {showModal && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              background: "rgba(0,0,0,0.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 999,
            }}
          >
            <div
              style={{
                background: "#B23C24",
                borderRadius: 16,
                padding: 32,
                minWidth: 900,
                maxWidth: 900,
                boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
                display: "flex",
                flexDirection: "column",
                gap: 24,
              }}
            >
              {/* ภาพ preview */}
              <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
                <div>
                  {file ? (
                    <img
                      src={URL.createObjectURL(file)}
                      alt="preview"
                      style={{ width: 320, height: 320, objectFit: "cover", borderRadius: 12, boxShadow: "0 2px 8px #ccc" }}
                    />
                  ) : form.image ? (
                    <img
                      src={form.image}
                      alt="preview"
                      style={{ width: 320, height: 320, objectFit: "cover", borderRadius: 12, boxShadow: "0 2px 8px #ccc" }}
                      onError={(e) => { e.currentTarget.src = "/icons/No_Image.png"; }}
                    />
                  ) : (
                    <img
                      src="/icons/No_Image.png"
                      alt="no image"
                      style={{ width: 320, height: 320, objectFit: "cover", borderRadius: 12, boxShadow: "0 2px 8px #ccc" }}
                    />
                  )}
                  <div style={{ marginTop: 12 }}>
                    <input type="file" accept="image/*" onChange={handleImageChange} />
                  </div>
                </div>
                <form
                  onSubmit={handleSubmit}
                  style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}
                >
                  <h2 style={{ marginBottom: 12, fontWeight: 700, fontSize: 22 }}>
                    {editIndex !== null ? "แก้ไขเมนู" : "เพิ่มเมนู"}
                  </h2>

                  {/* ID (แสดงอย่างเดียว) */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ fontWeight: 600 }}>ID</label>
                    <input
                      name="id"
                      value={form.id}
                      placeholder="ID (auto)"
                      disabled
                      style={{
                        padding: 8,
                        borderRadius: 6,
                        border: "1px solid #ccc",
                        background: "#eee",
                        color: "#888",
                        width: "100%",
                      }}
                    />
                  </div>

                  {/* ชื่อเมนู */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ fontWeight: 600 }}>ชื่อเมนู</label>
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleFormChange}
                      placeholder="ชื่อเมนู"
                      required
                      style={{
                        padding: 8,
                        borderRadius: 6,
                        border: "1px solid #ccc",
                      }}
                    />
                  </div>

                  {/* หมวดหมู่ + ราคา */}
                  <div style={{ display: "flex", gap: 16 }}>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                      <label style={{ fontWeight: 600 }}>หมวดหมู่</label>
                      <select
                        name="category"
                        value={form.category}
                        onChange={handleFormChange}
                        style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat} style={{ color: "#222", background: "#f0f0f0" }}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ width: 160, display: "flex", flexDirection: "column", gap: 6 }}>
                      <label style={{ fontWeight: 600 }}>ราคา (บาท)</label>
                      <input
                        name="price"
                        value={form.price}
                        onChange={(e) => setForm({ ...form, price: String(Number(e.target.value) || 0) })}
                        type="number"
                        required
                        placeholder="ราคา"
                        style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                  </div>

                  {/* รายละเอียด */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ fontWeight: 600 }}>รายละเอียด</label>
                    <textarea
                      name="description"
                      value={form.description}
                      onChange={handleFormChange}
                      placeholder="รายละเอียด"
                      rows={3}
                      style={{
                        padding: 8,
                        borderRadius: 6,
                        border: "1px solid #ccc",
                        resize: "vertical",
                      }}
                    />
                  </div>

                  {/* วัตถุดิบ */}
                  <div style={{ margin: "12px 0" }}>
                    <b style={{ fontSize: 16 }}>วัตถุดิบ</b>
                    <table style={{ width: "100%", marginTop: 8, borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ background: "#f7f7f7", color: "#333" }}>
                          <th style={{ padding: "6px 8px", border: "1px solid #ddd", textAlign: "left" }}>ชื่อวัตถุดิบ</th>
                          <th style={{ padding: "6px 8px", border: "1px solid #ddd", textAlign: "left" }}>จำนวน/หน่วย</th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.ingredients
                          .filter((ing) => ing && ing.ingredientId) // ✅ กัน null และข้อมูลไม่ครบ
                          .map((ing, idx) => {
                            const ingInfo = allIngredients.find((i) => i.id === ing.ingredientId);
                            return (
                              <tr key={idx}>
                                <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>
                                  {ingInfo ? `${ingInfo.name} (${ing.ingredientId})` : ing.ingredientId}
                                </td>
                                <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>
                                  <input
                                    type="number"
                                    min="1"
                                    value={ing.amount}
                                    onChange={(e) => {
                                      const newIngs = [...form.ingredients];
                                      newIngs[idx].amount = Number(e.target.value);
                                      setForm({ ...form, ingredients: newIngs });
                                    }}
                                    style={{ width: 70, marginRight: 8 }}
                                  />
                                  <input
                                    type="text"
                                    value={ing.unit}
                                    placeholder="หน่วย"
                                    onChange={(e) => {
                                      const newIngs = [...form.ingredients];
                                      newIngs[idx].unit = e.target.value;
                                      setForm({ ...form, ingredients: newIngs });
                                    }}
                                    style={{ width: 100 }}
                                  />
                                </td>
                                <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>
                                  <button
                                    type="button"
                                    style={{
                                      border: "none",
                                      background: "none",
                                      color: "#e57373",
                                      fontSize: 18,
                                      cursor: "pointer",
                                    }}
                                    onClick={() => handleIngredientRemove(idx)}
                                  >
                                    ×
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                    {/* เพิ่มวัตถุดิบ */}
                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      <select
                        id="ingSelect"
                        style={{ padding: 6, borderRadius: 6, border: "1px solid #ccc", width: 180 }}
                      >
                        <option value="" style={{ color: "#222", background: "#f0f0f0", fontStyle: "italic" }}>
                          เลือกวัตถุดิบ
                        </option>
                        {allIngredients
                          .filter(
                            (ing) =>
                              ing &&
                              ing.id &&
                              !form.ingredients.some((i) => i && i.ingredientId === ing.id) // ✅ กัน null
                          )
                          .map((ing) => (
                            <option key={ing.id} value={ing.id} style={{ color: "#222", background: "#f0f0f0", fontStyle: "italic" }}>
                              {ing.name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        style={{ background: "#1e88e5", color: "#fff", border: "none", borderRadius: 6, padding: "6px 18px", fontWeight: 500 }}
                        onClick={() => {
                          const select = document.getElementById("ingSelect") as HTMLSelectElement;
                          const ing = allIngredients.find((i) => i.id === select.value);
                          if (ing) {
                            handleIngredientAdd(ing);
                            select.value = "";
                          }
                        }}
                      >
                        เพิ่มวัตถุดิบ
                      </button>
                    </div>
                  </div>

                  {/* ปุ่ม */}
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      style={{
                        padding: "8px 18px",
                        borderRadius: 6,
                        border: "none",
                        background: "#eee",
                        color: "#333",
                        fontWeight: 500,
                      }}
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      style={{
                        padding: "8px 18px",
                        borderRadius: 6,
                        border: "none",
                        background: "#1e88e5",
                        color: "#fff",
                        fontWeight: 500,
                      }}
                    >
                      ยืนยัน
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default MenusPage;
