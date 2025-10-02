import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import sidebar from "../styles/sidebar.module.css";
import { Home, Users, UtensilsCrossed, Box, Menu, X } from "lucide-react";

const AdminSidebar: React.FC = () => {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Always show sidebar on desktop
  React.useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setOpen(true);
      } else {
        setOpen(false);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <>

      {/* Sidebar */}
      <aside className={`${sidebar.sidebarPanel} ${open ? sidebar.open : ""}`}>
        <div className={sidebar.sideInner}>
          <div className={sidebar.logo}>ผู้จัดการ</div>
          <nav className={sidebar.sideNav}>
            <Link href="/admin/dashboard" legacyBehavior>
              <a
                className={`${sidebar.sideItem} ${
                  router.pathname === "/admin/dashboard"
                    ? sidebar.sideActive
                    : ""
                }`}
                onClick={() => setOpen(false)}
              >
                <Home size={18} style={{ marginRight: 8 }} />
                แดชบอร์ด
              </a>
            </Link>
            <Link href="/admin/employees" legacyBehavior>
              <a
                className={`${sidebar.sideItem} ${
                  router.pathname === "/admin/employees"
                    ? sidebar.sideActive
                    : ""
                }`}
                onClick={() => setOpen(false)}
              >
                <Users size={18} style={{ marginRight: 8 }} />
                พนักงาน
              </a>
            </Link>
            <Link href="/admin/menus" legacyBehavior>
              <a
                className={`${sidebar.sideItem} ${
                  router.pathname === "/admin/menus" ? sidebar.sideActive : ""
                }`}
                onClick={() => setOpen(false)}
              >
                <UtensilsCrossed size={18} style={{ marginRight: 8 }} />
                จัดการเมนู
              </a>
            </Link>
            <Link href="/admin/ingredients" legacyBehavior>
              <a
                className={`${sidebar.sideItem} ${
                  router.pathname === "/admin/ingredients"
                    ? sidebar.sideActive
                    : ""
                }`}
                onClick={() => setOpen(false)}
              >
                <Box size={18} style={{ marginRight: 8 }} />
                สต็อกวัตถุดิบ
              </a>
            </Link>
          </nav>
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
