import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "@/styles/reserve.module.css";
import { loadReservations, addReservation } from '@/lib/api'

type Reservation = {
  id: string;
  tableId: string;
  name: string;
  phone: string;
  dateTime: string;
  people: number;
};

export default function ReservePage() {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    date: "",
    time: "",
    people: 1,
  });

  const [status, setStatus] =
    useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [lastReserved, setLastReserved] = useState<Reservation | null>(null);

  // โหลดรายการจอง
  const loadReservations = async () => {
    try {
      const data = await loadReservations();
      if (Array.isArray(data)) setReservations(data);
    } catch (err) {
      console.error("โหลด reservations ล้มเหลว", err);
    }
  };

  useEffect(() => {
    loadReservations();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg(null);

    try {
      // ✅ รวม date + time เป็น ISO string
      const dtString = `${form.date}T${form.time}`;
      const dt = new Date(dtString);

      if (isNaN(dt.getTime())) {
        setErrorMsg("วันที่หรือเวลาไม่ถูกต้อง");
        setStatus("error");
        return;
      }

      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        people: Number(form.people),
        dateTime: dt.toISOString(),
      };

      const data: Reservation = await addReservation(payload);
      if (data) {
        setStatus("success");
        setLastReserved(data); // ✅ เก็บโต๊ะที่เพิ่งจองได้
        setForm({ name: "", phone: "", date: "", time: "", people: 1 });
        loadReservations();
      } else {
        setErrorMsg("จองไม่สำเร็จ");
        setStatus("error");
      }
    } catch (err) {
      console.error("Reservation error:", err);
      setErrorMsg("เกิดข้อผิดพลาด");
      setStatus("error");
    }
  };

  return (
    <>
      {/* Navbar */}
      <nav className="bg-gradient-to-b from-[#4C0D01] via-[#A63C1A] to-[#FF5500] flex items-center justify-between h-16 px-4 relative z-30">
        <div className="absolute left-1/2 transform -translate-x-1/2">
          <h1 className="text-xl font-bold text-white flex items-center gap-3">
            <img src="/uploads/menus/Logo.png" alt="logo" className="w-35 object-contain" />
            ร้านก๊วยเตี๋ยว
          </h1>
        </div>
        <div className="ml-auto flex gap-4">
          <Link href="/" className="hover:underline text-white">หน้าแรก</Link>
        </div>
      </nav>

      {/* Content */}
      <main className={styles.main}>
        <div className={styles.container}>
          {/* Left */}
          <div>
            <h2 className={styles.leftTitle}>Book a Table</h2>
            <img
              src="/uploads/menus/background_bookatable.jpg"
              alt="noodle"
              className={styles.sideImage}
            />
          </div>

          {/* Right: Form */}
          <div className={styles.formCard}>
            <h3 className={styles.formTitle}>จองโต๊ะ</h3>
            <form onSubmit={handleSubmit} className={styles.form}>
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label>ชื่อ - นามสกุล</label>
                  <input name="name" value={form.name} onChange={handleChange} required />
                </div>
                <div className={styles.formGroup}>
                  <label>วันที่</label>
                  <input type="date" name="date" value={form.date} onChange={handleChange} required />
                </div>
                <div className={styles.formGroup}>
                  <label>เวลา</label>
                  <input type="time" name="time" value={form.time} onChange={handleChange} required />
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label>เบอร์โทรศัพท์</label>
                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    pattern="0[0-9]{8,9}" // ✅ ตรวจสอบเบอร์ไทย
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>จำนวนคน</label>
                  <input
                    type="number"
                    name="people"
                    min="1"
                    value={form.people}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="submit" disabled={status === "loading"} className={styles.submitButton}>
                  {status === "loading" ? "กำลังบันทึก..." : "ตกลง"}
                </button>
              </div>

              {status === "success" && lastReserved && (
                <div className={styles.successMsg}>
                  ✅ จองสำเร็จแล้ว! โต๊ะ {lastReserved.tableId} ({lastReserved.people} คน)
                </div>
              )}
              {status === "error" && errorMsg && <p className={styles.errorMsg}>❌ {errorMsg}</p>}
            </form>
          </div>
        </div>

        {/* รายการจอง */}
        {/* <div className="mt-8 p-4 bg-white shadow rounded">
          <h3 className="font-bold mb-2">รายการจอง</h3>
          {reservations.length === 0 ? (
            <p>ยังไม่มีการจอง</p>
          ) : (
            <ul className="space-y-2">
              {reservations.map((r) => (
                <li key={r.id} className="border p-2">
                  {r.name} — {new Date(r.dateTime).toLocaleString()} ({r.people} คน) [โต๊ะ {r.tableId}]
                </li>
              ))}
            </ul>
          )}
        </div> */}
      </main>
    </>
  );
}
