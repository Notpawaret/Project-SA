// api.js
// ฟังก์ชันรวมเรียก API ของ Noodle Shop
// รองรับ JSON และ FormData + error handling กลาง

async function apiFetch(url, { method = "GET", body } = {}) {
  const options = { method };

  if (body instanceof FormData) {
    options.body = body; // Browser จะใส่ Content-Type ให้อัตโนมัติ
  } else if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  const res = await fetch(url, options);

  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      errMsg = err.error || JSON.stringify(err);
    } catch {
      try {
        errMsg = await res.text();
      } catch {
        errMsg = res.statusText || errMsg;
      }
    }
    throw new Error(errMsg);
  }

  try {
    return await res.json();
  } catch {
    return { ok: true }; // response ไม่มี body
  }
}

//
// ---------- Tables ----------
//
export const loadTables   = () => apiFetch("/api/tables");
export const addTable     = (table) => apiFetch("/api/tables", { method: "POST", body: table });
export const updateTable  = (id, table) => apiFetch(`/api/tables/${id}`, { method: "PUT", body: table });
export const deleteTable  = (id) => apiFetch(`/api/tables/${id}`, { method: "DELETE" });

//
// ---------- Menus (รองรับ upload image) ----------
//
export const loadMenus  = () => apiFetch("/api/menus");

export const addMenu = (menu, file) => {
  const fd = new FormData();
  Object.entries(menu).forEach(([k, v]) => fd.append(k, v));
  if (file) fd.append("image", file);
  return apiFetch("/api/menus", { method: "POST", body: fd });
};

export const updateMenu = (id, menu, file) => {
  const fd = new FormData();
  Object.entries(menu).forEach(([k, v]) => fd.append(k, v));
  if (file) fd.append("image", file);
  return apiFetch(`/api/menus/${id}`, { method: "PUT", body: fd });
};

export const deleteMenu = (id) => apiFetch(`/api/menus/${id}`, { method: "DELETE" });

//
// ---------- Categories ----------
//
export const loadCategories = () => apiFetch("/api/categories");
export const addCategory    = (cat) => apiFetch("/api/categories", { method: "POST", body: cat });
export const updateCategory = (id, cat) => apiFetch(`/api/categories/${id}`, { method: "PUT", body: cat });
export const deleteCategory = (id) => apiFetch(`/api/categories/${id}`, { method: "DELETE" });

//
// ---------- Toppings ----------
//
export const loadToppings   = () => apiFetch("/api/toppings");
export const addTopping     = (topping) => apiFetch("/api/toppings", { method: "POST", body: topping });
export const updateTopping  = (id, topping) => apiFetch(`/api/toppings/${id}`, { method: "PUT", body: topping });
export const deleteTopping  = (id) => apiFetch(`/api/toppings/${id}`, { method: "DELETE" });

//
// ---------- Ingredients ----------
//
export const loadIngredients  = () => apiFetch("/api/ingredients");
export const addIngredient    = (ing) => apiFetch("/api/ingredients", { method: "POST", body: ing });
export const updateIngredient = (id, ing) => apiFetch(`/api/ingredients/${id}`, { method: "PUT", body: ing });
export const deleteIngredient = (id) => apiFetch(`/api/ingredients/${id}`, { method: "DELETE" });

//
// ---------- Employees ----------
//
export const loadEmployees  = () => apiFetch("/api/employees");
export const addEmployee    = (emp) => apiFetch("/api/employees", { method: "POST", body: emp });
export const updateEmployee = (id, emp) => apiFetch(`/api/employees/${id}`, { method: "PUT", body: emp });
export const deleteEmployee = (id) => apiFetch(`/api/employees/${id}`, { method: "DELETE" });

//
// ---------- Recipes ----------
//
export const loadRecipes  = () => apiFetch("/api/recipes");
export const addRecipe    = (rec) => apiFetch("/api/recipes", { method: "POST", body: rec });
export const updateRecipe = (id, rec) => apiFetch(`/api/recipes/${id}`, { method: "PUT", body: rec });
export const deleteRecipe = (id) => apiFetch(`/api/recipes/${id}`, { method: "DELETE" });

//
// ---------- Reservations ----------
//
export const loadReservations  = () => apiFetch("/api/reservations");
export const getReservation    = (id) => apiFetch(`/api/reservations/${id}`);
export const addReservation    = (resv) => apiFetch("/api/reservations", { method: "POST", body: resv });
export const cancelReservation = (id) => apiFetch(`/api/reservations/${id}/cancel`, { method: "PATCH" });

//
// ---------- Orders ----------
//

// ✅ loadOrders รองรับ query param เช่น { tableId: "T1", orderStatus: "active", latest: true }
export const loadOrders = (params = {}) => {
  const query = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params).map(([k, v]) => [k, String(v)]) // แปลงค่าเป็น string ให้แน่ใจ
    )
  ).toString();

  const url = query ? `/api/orders?${query}` : "/api/orders";
  return apiFetch(url);
};

export const getOrder      = (id) => apiFetch(`/api/orders/${id}`);
export const addOrder      = (order) => apiFetch("/api/orders", { method: "POST", body: order });
export const updateOrder   = (id, data) => apiFetch(`/api/orders/${id}`, { method: "PATCH", body: data });
export const completeOrder = (id) => apiFetch(`/api/orders/${id}/complete`, { method: "PATCH" });
export const cancelOrder   = (id) => apiFetch(`/api/orders/${id}/cancel`, { method: "PATCH" });
export const payOrder      = (id) => apiFetch(`/api/orders/${id}/pay`, { method: "PATCH" });
export const quickPay      = (tableId) => apiFetch("/api/pay", { method: "POST", body: { tableId } });
export const deleteOrder   = (id) => apiFetch(`/api/orders/${id}`, { method: "DELETE" });
export const getInvoicePDF = (id) => fetch(`/api/orders/${id}/invoice`).then((res) => res.blob());

//
// ---------- Order Items ----------
//
export const addItemToOrder = (orderId, item) => apiFetch(`/api/orders/${orderId}/items`, { method: "POST", body: item });
export const updateItem     = (orderId, idx, item) => apiFetch(`/api/orders/${orderId}/items/${idx}`, { method: "PATCH", body: item });
export const deleteItem     = (orderId, idx) => apiFetch(`/api/orders/${orderId}/items/${idx}`, { method: "DELETE" });
export const cancelItem     = (orderId, idx) => apiFetch(`/api/orders/${orderId}/items/${idx}`, { method: "PATCH", body: { status: "cancelled" } });

//
// ---------- MyOrder (Cart) ----------
//
export const addMyOrderItem  = (tableId, item) => apiFetch(`/api/myorder/${tableId}/add`, { method: "POST", body: item });
export const checkoutMyOrder = (tableId) => apiFetch(`/api/myorder/${tableId}/checkout`, { method: "POST" });

//
// ---------- Chef ----------
//
export const loadChefOrders       = () => apiFetch("/api/chef/orders");
export const updateChefItemStatus = (orderId, idx, status) =>
  apiFetch(`/api/chef/orders/${orderId}/items/${idx}/status`, { method: "PATCH", body: { status } });

//
// ---------- Inventory ----------
//
export const loadInventory = () => apiFetch("/api/inventory");
export const addInventory  = (id, qty) => apiFetch(`/api/inventory/${id}/add`, { method: "PATCH", body: { qty } });

//
// ---------- QR ----------
//
export const loadQR = (tableId) => apiFetch(`/api/qr/${tableId}`);

//
// ---------- Reports ----------
//
export const reportSales     = () => apiFetch("/api/reports/sales");
export const reportInventory = () => apiFetch("/api/reports/inventory");

//
// ---------- Logs ----------
//
export const addLog   = (entry) => apiFetch("/api/logs", { method: "POST", body: entry });
export const loadLogs = () => apiFetch("/api/logs");

//
// ---------- Invoices ----------
//
export const addInvoice   = (invoice) => apiFetch("/api/invoices", { method: "POST", body: invoice });
export const loadInvoices = () => apiFetch("/api/invoices");
export const getInvoice   = (id) => apiFetch(`/api/invoices/${id}`);
