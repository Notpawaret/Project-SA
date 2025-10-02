import React from 'react';
import Link from 'next/link';
import Style from '@/styles/indexadmin.module.css';

export default function AdminIndex() {
  return (
    <div className={Style.body}>
      <div className={Style.header}>
        <h1>Management</h1>
        <h2>ดูข้อมูลและจัดการพนักงาน</h2>
      </div>

      <section className={Style.layout}>
        <div><Link href="/admin/dashboard">
          <button className={Style.buttonmanu}>แดชบอร์ด</button>
        </Link></div>
        <div> <Link href="/admin/employees">
          <button className={Style.buttonmanu}>พนักงาน</button>
        </Link></div>
        <div><Link href="/admin/menus">
          <button className={Style.buttonmanu}>จัดการเมนู</button>
        </Link></div>
        <div><Link href="/admin/ingredients">
          <button className={Style.buttonmanu}>สต็อกวัตถุดิบ</button>
        </Link></div>
      </section>
    </div>
  );
}
