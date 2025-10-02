// ---------- โต๊ะ ----------
export interface Table {
  id: string; // เช่น T1, T2
  capacity: number; // ความจุ
  status: "available" | "occupied" | "reserved";
  qr: string; // path QR
}

// ---------- การจองโต๊ะ ----------
export interface Reservation {
  id: string;
  tableId: string;
  name: string;
  phone: string;
  dateTime: string; // ISO string
  people: number;
  status: "active" | "cancelled"; // ✅ server ใช้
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
  status: "pending" | "done" | "cancelled"; // ✅ server รองรับ 3 ค่า
  toppings: Topping[];
  note?: string;
}

// ---------- ออเดอร์อาหาร ----------
export interface Order {
  id: string;
  tableId: string;
  items: OrderItem[];
  orderStatus: "active" | "completed" | "closed" | "cancelled";
  billStatus: "unpaid" | "paid"; // ✅ server ใช้ 2 ค่า
  dateTime: string;
  updatedAt?: string;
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
  status: "คงเหลือ" | "หมด"; // ✅ server เก็บเป็นไทย
  stock: number;
  unit: string;
  detail: string;
  price: number;
}

// ---------- พนักงาน ----------
export interface Employee {
  id: string;
  name: string;
  age: number;
  role: "cashier" | "chef" | "admin" | "waiter";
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
  amount: number;
}
export interface Recipe {
  menuId: string;
  ingredients: RecipeItem[];
}

// ---------- ใบเสร็จ / Invoice ----------
export interface Invoice {
  id: string;
  orderId: string;
  tableId: string;
  items: OrderItem[]; // snapshot ตอนออกบิล
  subtotal: number;
  tax: number;
  total: number;
  cashier: string;
  createdAt: string;
}

// ---------- ประวัติการสต็อก ----------
export interface InventoryLog {
  id: string;
  ingredientId: string;
  amount?: number;
  price?: number;
  adjustTo?: number;
  note: string;
  time: string;
}

// ---------- Audit Logs ----------
export interface LogAction {
  id: string;
  action: string; // เช่น create, update, delete, pay
  entity: string; // เช่น order, reservation, ingredient
  refId: string;
  by: string;
  time: string;
}
export type AuditLog = LogAction[];
