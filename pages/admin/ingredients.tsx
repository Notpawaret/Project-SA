import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import styles from "../../styles/adminIngredients.module.css";
import sidebar from "../../styles/sidebar.module.css";
import AdminSidebar from "../../components/AdminSidebar";
import {
  loadIngredients,
  loadToppings,
  addIngredient,
  updateIngredient,
  deleteIngredient,
  addTopping,
  updateTopping,
  deleteTopping,
} from "@/lib/api";

type Ingredient = {
  id: string;
  name: string;
  category: string;
  status: string;
  stock: number;
  unit: string;
  detail: string;
  price: number;
  quantity?: number;
};

const categories = [
  "เส้น",
  "ท็อปปิ้ง",
  "ผัก",
  "ของสด",
  "เครื่องปรุง",
  "วัตถุดิบหวาน",
  "ผงชงดื่ม",
  "ซุป",
  "อื่นๆ",
];

// ✅ ฟังก์ชัน gen ID ตาม category
function generateIngredientId(category: string, allIngs: Ingredient[]) {
  let prefix = "I"; // default
  if (category === "เส้น") prefix = "L";
  else if (category === "ผัก") prefix = "V";
  else if (category === "ท็อปปิ้ง") prefix = "T";
  else if (category === "ของสด") prefix = "F";
  else if (category === "เครื่องปรุง") prefix = "C";
  else if (category === "วัตถุดิบหวาน") prefix = "S";
  else if (category === "ผงชงดื่ม") prefix = "P";
  else if (category === "ซุป") prefix = "W";
  else prefix = "O"; // อื่นๆ

  const ids = allIngs
    .map((i) => i.id)
    .filter((id) => id && id.startsWith(prefix))
    .map((id) => parseInt(id.replace(prefix, ""), 10))
    .filter((n) => !isNaN(n));

  const nextNum = ids.length > 0 ? Math.max(...ids) + 1 : 1;
  return `${prefix}${String(nextNum).padStart(3, "0")}`;
}

const IngredientsPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState(categories[0]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [filterText, setFilterText] = useState("");
  const [sortField, setSortField] = useState<"name" | "id" | "stock" | "price" | "">("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const router = useRouter();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);

  // โหลดข้อมูลจาก API
  useEffect(() => {
    async function loadData() {
      try {
        const [ingsRes, topsRes] = await Promise.all([
          loadIngredients(),
          loadToppings(),
        ]);

        const merged = [...ingsRes];
        topsRes.forEach((t: any) => {
          if (!merged.some((i: any) => i.id === t.id)) {
            merged.push({
              ...t,
              category: t.category || "ท็อปปิ้ง",
              stock: t.stock ?? 0,
              status: (t.stock ?? 0) === 0 ? "หมด" : (t.status || "คงเหลือ"), // ✅ set สถานะอัตโนมัติ
              unit: t.unit || "",
              detail: t.detail || "",
              price: t.price ?? 0,
            });
          }
        });
        setIngredients(merged);
      } catch (err) {
        console.error("โหลด ingredients/toppings error", err);
      }
    }
    loadData();
  }, []);

  let filteredIngredients = ingredients.filter(
    (i: any) =>
      i.category === selectedCategory &&
      (i.name?.toLowerCase().includes(filterText.toLowerCase()) ||
        i.id?.toLowerCase().includes(filterText.toLowerCase()))
  );

  if (sortField) {
    filteredIngredients = [...filteredIngredients].sort((a, b) => {
      if (sortField === "name" || sortField === "id") {
        // เรียง string
        const aStr = (a[sortField] || "").toString().toLowerCase();
        const bStr = (b[sortField] || "").toString().toLowerCase();
        if (aStr < bStr) return sortOrder === "asc" ? -1 : 1;
        if (aStr > bStr) return sortOrder === "asc" ? 1 : -1;
        return 0;
      } else {
        // เรียง number
        const aVal = Number(a[sortField]) || 0;
        const bVal = Number(b[sortField]) || 0;
        return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
      }
    });
  }

  // Modal form state
  const [form, setForm] = useState({
    name: "",
    id: "",
    category: selectedCategory,
    status: "",
    stock: 0,
    unit: "",
    price: 0,
    detail: "",
  });

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm({
      ...form,
      [name]: name === "stock" || name === "price" ? Number(value) : value,
    });
  };

  const handleEditIngredient = (id: string) => {
    const idx = ingredients.findIndex((i: any) => i.id === id);
    if (idx === -1) return;
    setEditIndex(idx);
    const ing = ingredients[idx];
    setForm({
      name: ing.name || "",
      id: ing.id || "",
      category: ing.category || selectedCategory,
      status: ing.status || "",
      stock: Number(ing.stock) || 0,
      unit: ing.unit || "",
      price: Number(ing.price) || 0,
      detail: ing.detail || "",
    });
    setShowEditModal(true);
  };

  const handleUpdateIngredient = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim() || !form.unit.trim() || form.price <= 0 || form.stock < 0) {
      alert("กรุณากรอกข้อมูลให้ครบและถูกต้อง (ชื่อ, ราคา, จำนวน, หน่วย)");
      return;
    }

    try {
      const isTopping = form.category === "ท็อปปิ้ง";
      const res = isTopping
        ? await updateTopping(form.id, form)
        : await updateIngredient(form.id, form);
      res.status = res.stock === 0 ? "หมด" : "คงเหลือ";
      setIngredients((prev) =>
        prev.map((i) => (i.id === form.id ? res : i))
      );
      setShowEditModal(false);
    } catch (err) {
      alert("แก้ไขไม่สำเร็จ: " + String(err));
    }
  };


  const handleDeleteIngredient = async (id: string, category: string) => {
    try {
      const isTopping = category === "ท็อปปิ้ง";
      if (isTopping) {
        await deleteTopping(id);
      } else {
        await deleteIngredient(id);
      }
      setIngredients((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      alert("ลบไม่สำเร็จ: " + String(err));
    }
  };

  //AddIngredient
  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim() || !form.unit.trim() || form.price <= 0 || form.stock < 0) {
      alert("กรุณากรอกข้อมูลให้ครบและถูกต้อง (ชื่อ, ราคา, จำนวน, หน่วย)");
      return;
    }

    try {
      const isTopping = form.category === "ท็อปปิ้ง";
      const res = isTopping ? await addTopping(form) : await addIngredient(form);
      res.status = res.stock === 0 ? "หมด" : "คงเหลือ";
      setIngredients((prev) => [...prev, res]);
      setShowAddModal(false);
    } catch (err) {
      alert("เพิ่มไม่สำเร็จ: " + String(err));
    }
  };

  return (
    <div className={styles.container}>
      <AdminSidebar />

      <main className={styles.main}>
        <header className={styles.header}>
          <h1>สต็อกวัตถุดิบ</h1>
          <div className={styles.subtitle}>ดูข้อมูลและจัดการวัตถุดิบในร้าน</div>
        </header>

        <div className={styles.categoryRow}>
          {categories.map((cat) => (
            <button
              key={cat}
              className={`${styles.categoryBtn} ${selectedCategory === cat ? styles.active : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <section className={styles.stockPanel}>
          <div className={styles.panelHeader}>
            <div>หมวด{selectedCategory}</div>
            <div className={styles.panelControls} style={{ display: 'flex', gap: 12 }}>
              <div className={styles.filterBar}>
                <input
                  type="text"
                  placeholder="ค้นหาชื่อหรือ ID..."
                  value={filterText}
                  onChange={e => setFilterText(e.target.value)}
                  className={styles.filterInput}
                  style={{ minWidth: 120, border: 'none', borderRadius: 6, padding: '6px 10px', color: '#0A0504' }}
                />
                <select
                  value={sortField}
                  onChange={e => setSortField(e.target.value as 'stock' | 'price' | '')}
                  className={styles.filterInput}
                  style={{ border: 'none', borderRadius: 6, padding: '6px 10px', color: '#0A0504' }}
                >
                  <option value="name">ชื่อสินค้า</option>
                  <option value="id">ไอดีสินค้า</option>
                  <option value="stock">จำนวนสินค้า</option>
                  <option value="price">ราคา</option>
                </select>
                <select
                  value={sortOrder}
                  onChange={e => setSortOrder(e.target.value as 'asc' | 'desc')}
                  className={styles.filterInput}
                  style={{ border: 'none', borderRadius: 6, padding: '6px 10px', color: '#0A0504' }}
                  disabled={!sortField}
                >
                  <option value="asc">น้อยไปมาก</option>
                  <option value="desc">มากไปน้อย</option>
                </select>
              </div>
              <button
                className={styles.addBtn}
                style={{ background: '#1e88e5', color: '#fff', borderRadius: 6, padding: '8px 20px', border: 'none', fontWeight: 500, cursor: 'pointer' }}
                onClick={() => {
                  const newId = generateIngredientId(selectedCategory, ingredients);
                  setForm({
                    name: "",
                    id: newId,
                    category: selectedCategory,
                    status: "",
                    stock: 0,
                    unit: "",
                    price: 0,
                    detail: "",
                  });
                  setShowAddModal(true);
                }}
              >
                + Add
              </button>
            </div>
          </div>
          <div className={styles.tablePanel}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>ชื่อ</th>
                  <th>ID</th>
                  <th>ประเภท</th>
                  <th>จำนวน</th>
                  <th>หน่วย</th>
                  <th>ราคา</th>
                  <th>รายละเอียด</th>
                  <th>สถานะ</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filteredIngredients.map((i: any) => (
                  <tr key={i.id} className={styles.tableRow}>
                    <td>{i.name}</td>
                    <td>{i.id}</td>
                    <td>{i.category}</td>
                    <td>{i.stock ?? 0}</td>
                    <td>{i.unit || '-'}</td>
                    <td>{i.price || '-'}</td>
                    <td>{i.detail}</td>
                    <td>{i.status}</td>
                    <td>
                      <button style={{ marginRight: 8, background: '#1e88e5', color: '#fff', borderRadius: 6, border: 'none', padding: '4px 12px', cursor: 'pointer' }} onClick={() => handleEditIngredient(i.id)}>แก้ไข</button>
                      <button
                        style={{ background: '#e57373', color: '#fff', borderRadius: 6, border: 'none', padding: '4px 12px', cursor: 'pointer' }}
                        onClick={() => handleDeleteIngredient(i.id, i.category)} // ✅ ใช้ category
                      >
                        ลบ
                      </button>
                    </td>
                  </tr>
                ))}
                {/* Edit Modal - ปรับ layout/style ให้เหมือน menus.tsx */}
                {showEditModal && (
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
                      <form
                        onSubmit={handleUpdateIngredient}
                        style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}
                      >
                        <h2 style={{ marginBottom: 12, fontWeight: 700, fontSize: 22 }}>
                          แก้ไขวัตถุดิบ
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
                        {/* ชื่อวัตถุดิบ */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <label style={{ fontWeight: 600 }}>ชื่อวัตถุดิบ</label>
                          <input
                            name="name"
                            value={form.name}
                            onChange={handleFormChange}
                            placeholder="ชื่อวัตถุดิบ"
                            required
                            style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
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
                              onChange={handleFormChange}
                              type="number"
                              required
                              placeholder="ราคา"
                              style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                            />
                          </div>
                        </div>
                        {/* จำนวน + หน่วย */}
                        <div style={{ display: "flex", gap: 16 }}>
                          <div style={{ width: 160, display: "flex", flexDirection: "column", gap: 6 }}>
                            <label style={{ fontWeight: 600 }}>จำนวน</label>
                            <input
                              name="stock"
                              value={form.stock}
                              onChange={handleFormChange}
                              type="number"
                              required
                              placeholder="จำนวน"
                              style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                            />
                          </div>
                          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                            <label style={{ fontWeight: 600 }}>หน่วย</label>
                            <input
                              name="unit"
                              value={form.unit}
                              onChange={handleFormChange}
                              placeholder="หน่วย (เช่น กิโลกรัม, ชิ้น)"
                              style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                            />
                          </div>
                        </div>
                        {/* สถานะ */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <label style={{ fontWeight: 600 }}>สถานะ</label>
                          <select
                            name="status"
                            value={form.status}
                            onChange={handleFormChange}
                            style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                            required
                          >
                            <option value="" style={{ color: "#222", background: "#f0f0f0" }} disabled>-- สถานะ --</option>
                            <option value="คงเหลือ" style={{ color: "#222", background: "#f0f0f0" }}>คงเหลือ</option>
                            <option value="หมด" style={{ color: "#222", background: "#f0f0f0" }} >หมด</option>
                          </select>
                        </div>
                        {/* รายละเอียด */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <label style={{ fontWeight: 600 }}>รายละเอียด</label>
                          <textarea
                            name="detail"
                            value={form.detail}
                            onChange={handleFormChange}
                            placeholder="รายละเอียด"
                            rows={2}
                            style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc", resize: "vertical" }}
                          />
                        </div>
                        {/* ปุ่ม */}
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
                          <button
                            type="button"
                            onClick={() => { setShowEditModal(false); setEditIndex(null); }}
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
                            บันทึก
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
                {filteredIngredients.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: 20, textAlign: 'center' }}>
                      ไม่พบข้อมูล
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      {/* Add Modal - ปรับ layout/style ให้เหมือน menus.tsx */}
      {showAddModal && (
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
            <form
              onSubmit={handleAddIngredient}
              style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}
            >
              <h2 style={{ marginBottom: 12, fontWeight: 700, fontSize: 22 }}>
                เพิ่มวัตถุดิบใหม่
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
              {/* ชื่อวัตถุดิบ */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontWeight: 600 }}>ชื่อวัตถุดิบ</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleFormChange}
                  placeholder="ชื่อวัตถุดิบ"
                  required
                  style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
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
                    onChange={handleFormChange}
                    type="number"
                    required
                    placeholder="ราคา"
                    style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                  />
                </div>
              </div>
              {/* จำนวน + หน่วย */}
              <div style={{ display: "flex", gap: 16 }}>
                <div style={{ width: 160, display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontWeight: 600 }}>จำนวน</label>
                  <input
                    name="stock"
                    value={form.stock}
                    onChange={handleFormChange}
                    type="number"
                    required
                    placeholder="จำนวน"
                    style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                  />
                </div>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontWeight: 600 }}>หน่วย</label>
                  <input
                    name="unit"
                    value={form.unit}
                    onChange={handleFormChange}
                    placeholder="หน่วย (เช่น กิโลกรัม, ชิ้น)"
                    style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                  />
                </div>
              </div>
              {/* สถานะ */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontWeight: 600 }}>สถานะ</label>
                <select
                  name="status"
                  value={form.status}
                  onChange={handleFormChange}
                  style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                  required
                >
                  <option value="" style={{ color: "#222", background: "#f0f0f0" }} disabled>-- สถานะ --</option>
                  <option value="คงเหลือ" style={{ color: "#222", background: "#f0f0f0" }} >คงเหลือ</option>
                  <option value="หมด" style={{ color: "#222", background: "#f0f0f0" }}>หมด</option>
                </select>
              </div>
              {/* รายละเอียด */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontWeight: 600 }}>รายละเอียด</label>
                <textarea
                  name="detail"
                  value={form.detail}
                  onChange={handleFormChange}
                  placeholder="รายละเอียด"
                  rows={2}
                  style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc", resize: "vertical" }}
                />
              </div>
              {/* ปุ่ม */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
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
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div style={{ position: "fixed", right: 20, bottom: 20 }}>
        <button
          className={styles.addBtn}
          onClick={async () => {
            const toDelete = window.prompt(
              "กรอก ID ของวัตถุดิบที่จะลบ (คั่นด้วยคอมม่า)"
            );
            if (!toDelete) return;
            const ids = toDelete
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

            if (ids.length && confirm(`ลบ ${ids.length} รายการใช่หรือไม่?`)) {
              try {
                for (const id of ids) {
                  const ing = ingredients.find((i) => i.id === id);
                  if (!ing) continue;
                  if (ing.category === "ท็อปปิ้ง") {
                    await deleteTopping(id);
                  } else {
                    await deleteIngredient(id);
                  }
                }
                setIngredients((prev) => prev.filter((i) => !ids.includes(i.id)));
              } catch (err) {
                console.error("delete error", err);
                alert("ลบไม่สำเร็จ: " + String(err));
              }
            }
          }}
        >
          ลบรายการโดย ID
        </button>
      </div>
    </div>
  );
};

export default IngredientsPage;
