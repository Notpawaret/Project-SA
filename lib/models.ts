// ---------- โต๊ะ ----------
export interface Table {
  id: string; // รหัสโต๊ะ เช่น T1, T2
  capacity: number; // ความจุของโต๊ะ
  status: "available" | "occupied" | "reserved"; // สถานะโต๊ะ
  qr: string; // path ของไฟล์ QR
}

// ---------- การจองโต๊ะ ----------
export interface Reservation {
  id: string; // รหัสการจอง เช่น R001
  tableId: string; // โต๊ะที่จอง
  name: string; // ชื่อลูกค้า
  phone: string; // เบอร์โทร
  dateTime: string; // วันที่และเวลาที่จอง (ISO string)
  people: number; // จำนวนคน
}

// ---------- ท็อปปิ้ง ----------
export interface Topping {
  id: string;
  name: string;
  price: number;
}

// ---------- รายการอาหารในออเดอร์ ----------
export interface OrderItem {
  menuId: string;
  name: string; // snapshot ตอนสั่ง
  qty: number;
  price: number; // snapshot ตอนสั่ง
  status: "pending" | "preparing" | "done" | "cancelled"; // ✅ เพิ่ม cancelled
  toppings: Topping[];
  note?: string;
}

// ---------- ออเดอร์อาหาร ----------
export interface Order {
  id: string;
  tableId: string;
  items: OrderItem[];
  orderStatus: "active" | "completed" | "closed" | "cancelled"; // ✅ เพิ่ม cancelled
  billStatus: "not_billed" | "unpaid" | "paid";
  dateTime: string;
}

// ---------- เมนูอาหาร ----------
export interface Menu {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
  description: string;
  recommended: boolean;
  ingredients: string[]; // ใช้ ingredientId
  toppings: string[]; // ใช้ toppingId
}

// ---------- วัตถุดิบ ----------
export interface Ingredient {
  id: string;
  name: string;
  category: string;
  status: "available" | "out_of_stock";
  stock: number; // ✅ แก้จาก amount → stock
  unit: string;
  detail: string;
  price: number; // ราคาต่อหน่วย
}

// ---------- พนักงาน ----------
export interface Employee {
  id: string;
  name: string;
  age: number;
  role: "cashier" | "chef" | "admin" | "waiter"; // ✅ ทำเป็น union type
  phone: string;
  email: string;
  startDate: string; // ISO string
  salary: number;
}

// ---------- หมวดหมู่เมนู ----------
export interface Category {
  id: string;
  name: string;
  description: string;
}

// ---------- สูตรอาหาร (Recipe) ----------
export interface RecipeItem {
  ingredientId: string;
  amount: number; // ปริมาณที่ใช้
}
export type Recipe = Record<string, RecipeItem[]>; 
// key = menuId

// ---------- ใบเสร็จ / Invoice ----------
export interface Invoice {
  invoiceId: string;
  orderId: string;
  tableId: string;
  subtotal: number;
  vat: number;
  serviceCharge: number;
  grandTotal: number;
  paidAt: string; // ISO string
}

// ---------- ประวัติการสต็อก ----------
export interface InventoryLog {
  id: string;
  ingredientId: string;
  amount?: number; // ถ้าเป็นการเพิ่ม stock
  price?: number;
  adjustTo?: number; // ถ้าเป็นการปรับยอดตรงๆ
  note: string;
  time: string; // ISO string
}

// ---------- Audit Logs ----------
export interface LogAction {
  id: string;
  action: string; // เช่น create, update, delete, pay
  entity: string; // เช่น order, reservation, ingredient
  refId: string;
  by: string; // ใครทำ เช่น admin, cashier
  time: string;
}
export type AuditLog = LogAction[]; // เรียงจากใหม่ → เก่า