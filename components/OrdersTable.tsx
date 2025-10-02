import React from "react";
import Image from "next/image";

type ReceiptItem = {
  name: string;
  price: number;
  qty: number;
};

type ReceiptProps = {
  customer: string;
  id: string;
  orderNo: string;
  table: string | number;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  total: number;
  cashier: string;
  status: "ยังไม่ชำระเงิน" | "ชำระแล้ว" | "ยังไม่มีรายการ";
};

export default function Receipt({
  customer,
  id,
  orderNo,
  table,
  items,
  subtotal,
  tax,
  total,
  cashier,
  status,
}: ReceiptProps) {
  const today = new Date().toLocaleString("th-TH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div
  style={{
    width: 360,
    margin: "0 auto",
    background: "#FAF5F4",
    borderRadius: 12,
    padding: 28,
    fontFamily: "sans-serif",
    color: "#333",
  }}
>
  {/* Logo + Date */}
  <div style={{ textAlign: "center", marginBottom: 16 }}>
    <img
      src="/uploads/menus/Logo.png"
      alt="Noodle Web Logo"
      style={{ display: "block", margin: "0 auto", width: 80, height: "auto" }}
    />
    <div style={{ fontSize: 13, color: "#555", marginTop: 6 }}>{today}</div>
  </div>

  {/* Title */}
  <div
    style={{
      textAlign: "center",
      border: "1px dashed #aaa",
      borderRadius: 12,
      padding: 10,
      marginBottom: 18,
      fontWeight: "bold",
      fontSize: 20,
    }}
  >
    ใบเสร็จ
  </div>

  {/* Status */}
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      marginBottom: 12,
      fontSize: 15,
    }}
  >
    <span>สถานะ</span>
    <span style={{ color: status === "ชำระแล้ว" ? "green" : "red" }}>
      {status}
    </span>
  </div>
  <div
    style={{
      textAlign: "center",
      borderTop: "1px dashed #aaa",
      marginBottom: 12,
    }}
  ></div>
  {/* Customer Info */}
  <div style={{ fontSize: 15, marginBottom: 18 }}>
    <div style={{ marginBottom: 8 }}>ชื่อลูกค้า : {customer}</div>
    <div style={{ marginBottom: 8 }}>ID : {id}</div>
    <div style={{ marginBottom: 8 }}>หมายเลขใบเสร็จ : {orderNo}</div>
    <div style={{ marginBottom: 8 }}>โต๊ะ : {table}</div>
  </div>

  {/* Items */}
  <div style={{ borderTop: "1px dashed #aaa", paddingTop: 10, marginBottom: 18 }}>
    {items.map((it, i) => (
      <div
        key={i}
        style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, fontSize: 15 }}
      >
        <span>
          {it.name} x {it.qty}
        </span>
        <span>{(it.price * it.qty).toFixed(2)} บาท</span>
      </div>
    ))}
  </div>

  {/* Totals */}
<div style={{ borderTop: "1px dashed #aaa", paddingTop: 10, marginTop: 0, marginBottom: 18 }}>
  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
    <span>ราคารวม</span>
    <span>{subtotal.toFixed(2)} บาท</span>
  </div>
  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
    <span>ภาษี (7%)</span>
    <span>{tax.toFixed(2)} บาท</span>
  </div>
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      fontWeight: "bold",
      fontSize: 16,
    }}
  >
    <span>ราคาสุทธิ</span>
    <span>{total.toFixed(2)} บาท</span>
  </div>
</div>


  {/* Footer */}
  <div style={{ marginTop: 16, fontSize: 15 }}>
    <div>ผู้ดำเนินการ: {cashier}</div>
  </div>
</div>
  );
}