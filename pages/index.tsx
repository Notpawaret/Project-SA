import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import style from "/styles/index.module.css";
import { loadMenus } from '@/lib/api'

interface Menu {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
  description: string;
  recommended: boolean;
}

export default function HomePage() {
  const [menus, setMenus] = useState<Menu[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    loadMenus()
      .then((data) => {
        setMenus(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const categories = ["ก๋วยเตี๋ยว", "ของทานเล่น", "เครื่องดื่ม", "เมนูอื่นๆ"];
  const recommendedMenus = menus.filter((m) => m.recommended);

  const allGroupedMenus = categories.reduce(
    (acc: { [key: string]: Menu[] }, cat) => {
      acc[cat] = menus.filter((m) => m.category === cat);
      return acc;
    },
    {}
  );

  const sectionRefs: Record<string, React.RefObject<HTMLDivElement | null>> = {
    "ก๋วยเตี๋ยว": useRef<HTMLDivElement>(null),
    "ของทานเล่น": useRef<HTMLDivElement>(null),
    "เครื่องดื่ม": useRef<HTMLDivElement>(null),
    "เมนูอื่นๆ": useRef<HTMLDivElement>(null),
  };

  const scrollToCategory = (cat: string) => {
    sectionRefs[cat]?.current?.scrollIntoView({ behavior: "smooth" });
    setOpen(false);
  };

  return (
    <div className="bg-[#EE9685] flex flex-col min-h-screen">
      {/* Navbar */}
      <nav className="bg-gradient-to-b from-[#4C0D01] via-[#A63C1A] to-[#FF5500]
                flex items-center justify-between h-16 px-4 relative z-30">
        <div className="absolute left-1/2 transform -translate-x-1/2">
          <h1 className="text-xl font-bold text-white flex items-center gap-3">
            <img src="/uploads/menus/Logo.png" alt="logo" className="w-35 object-contain"/>
             ร้านก๊วยเตี๋ยว
          </h1>
        </div>
        <div className="ml-auto">
          <Link href="/customer/reserve" className="hover:underline text-white">
            จองโต๊ะ
          </Link>
        </div>
      </nav>

      {/* Sidebar Menu */}
      <div className="fixed top-0 left-0 w-64 
                bg-gradient-to-b from-[#4C0D01] via-[#A63C1A] to-[#FF5500]
                shadow-none z-50 rounded-br-3xl">
        <div className="h-16 flex items-center justify-between px-6">
          <h2 className="pl-8 text-2xl text-white font-extrabold italic drop-shadow-md uppercase tracking-wide">
            MENU
          </h2>
          <button
            className="text-white text-2xl focus:outline-none"
            onClick={() => setOpen(!open)}
          >
            {open ? "✖" : "☰"}
          </button>
        </div>
        <div
          className={`overflow-hidden transition-all duration-300 ${open ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
            }`}
        >
          <div className="flex flex-col space-y-4 py-4 px-6">
            <button
              className="flex items-center gap-2 text-lg text-white whitespace-nowrap px-2 py-1 rounded hover:bg-white/10 hover:translate-x-2 transition text-left cursor-pointer"
              onClick={() => scrollToCategory('ก๋วยเตี๋ยว')}
            >
              <img src="/icons/noodles.png" alt="" className="w-6 h-6 object-contain" />
              <span>ก๋วยเตี๋ยว</span>
            </button>
            <button
              className="flex items-center gap-2 text-lg text-white whitespace-nowrap px-2 py-1 rounded hover:bg-white/10 hover:translate-x-2 transition text-left cursor-pointer"
              onClick={() => scrollToCategory('ของทานเล่น')}
            >
              <img src="/icons/appetizer.png" alt="" className="w-6 h-6 object-contain" />
              <span>ของทานเล่น</span>
            </button>
            <button
              className="flex items-center gap-2 text-lg text-white whitespace-nowrap px-2 py-1 rounded hover:bg-white/10 hover:translate-x-2 transition text-left cursor-pointer"
              onClick={() => scrollToCategory('เครื่องดื่ม')}
            >
              <img src="/icons/drink.png" alt="" className="w-6 h-6 object-contain" />
              <span>เครื่องดื่ม</span>
            </button>
            <button
              className="flex items-center gap-2 text-lg text-white whitespace-nowrap px-2 py-1 rounded hover:bg-white/10 hover:translate-x-2 transition text-left cursor-pointer"
              onClick={() => scrollToCategory('เมนูอื่นๆ')}
            >
              <img src="/icons/restaurant_1.png" alt="" className="w-6 h-6 object-contain" />
              <span>เมนูอื่นๆ</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <div className="relative w-full h-[340px] md:h-[730px] flex items-center justify-center overflow-hidden">
        <img
          src="/uploads/menus/home.png"
          alt="ร้านก๋วยเตี๊ยว"
          className="absolute inset-0 w-full h-full object-cover brightness-75"
        />
        <h1 className="absolute text-5xl md:text-7xl font-extrabold text-white drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)] text-center tracking-wide">
          WELCOME TO NOODLE TOWN!
        </h1>
      </div>

      {/* Content */}
      <main className="flex-1 p-6">
        <h2 className="text-2xl mb-4 font-bold text-[#4C0D01]">เมนูแนะนำ</h2>

        {loading ? (
          <p>กำลังโหลดเมนู...</p>
        ) : recommendedMenus.length === 0 ? (
          <p>ยังไม่มีเมนูแนะนำ</p>
        ) : (
          <div className="mb-12">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recommendedMenus.map((menu) => (
                <div
                  key={menu.id}
                  className="border border-[#FD6344] rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl bg-[#FFD9CC] transition transform hover:-translate-y-1"
                >
                  <img
                    src={menu.image}
                    alt={menu.name}
                    className="w-full h-60 object-cover rounded-t-2xl"
                  />
                  <div className="p-4">
                    <h4 className="mt-2 font-semibold text-[#4C0D01]">{menu.name}</h4>
                    <p className="text-sm text-[#4C0D01]/80">{menu.description}</p>
                    <p className="mt-1 font-bold text-[#FD6344]">{menu.price} บาท</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* All Menus */}
        <h2 className="text-2xl mb-4 font-bold text-[#4C0D01]">เมนูทั้งหมด</h2>
        {categories.map((category) => (
          <div key={category} ref={sectionRefs[category]} className="mb-8">
            <h3 className="text-xl font-bold mb-2">{category}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {allGroupedMenus[category].map((menu) => (
                <div
                  key={menu.id}
                  className="border border-[#FD6344] rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl bg-[#FFD9CC] transition transform hover:-translate-y-1"
                >
                  <img
                    src={menu.image}
                    alt={menu.name}
                    className="w-full h-60 object-cover rounded-t-2xl"
                  />
                  <div className="p-4">
                    <h4 className="mt-2 font-semibold text-[#4C0D01]">{menu.name}</h4>
                    <p className="text-sm text-[#4C0D01]/80">{menu.description}</p>
                    <p className="mt-1 font-bold text-[#FD6344]">{menu.price} บาท</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </main>

      {/* Footer */}
      <h3 className="pl-10 font-bold text-xl mb-2 text-[#4C0D01]">รายละเอียดสาขา</h3>
      <footer className="bg-[#FD6344] text-white">
        <img src="/uploads/menus/Logo.png" alt="logo" className="pt-5 pl-7 w-60  object-contain"/>
        <p className="pt-5 pl-15">เปิดให้บริการทั้งหมด 5 สาขา</p>
        <section className="pt-10 pl-20 pb-5">
          <div className="grid grid-cols-3 gap-x-10 gap-y-10">
            <div>
              <p>สาขาที่ 1</p>
              <p>สาขา : สยามสแควร์</p>
              <p>เวลาเปิด - ปิด : 10.00-21.00 น.</p>
              <p>เบอร์โทร : 02-100-1122</p>
            </div>
            <div>
              <p>สาขาที่ 2</p>
              <p>สาขา : บางนา</p>
              <p>เวลาเปิด - ปิด : 9.00-20.30 น. </p>
              <p>เบอร์โทร : 02-200-3344</p>
            </div>
            <div>
              <p>สาขาที่ 3</p>
              <p>สาขา : อนุสาวรีย์ชัยสมรภูมิ</p>
              <p>เวลาเปิด - ปิด : 10.00-21.30 น.</p>
              <p>เบอร์โทร : 02-300-5566</p>
            </div>
            <div>
              <p>สาขาที่ 4</p>
              <p>สาขา : เดอะมอลล์บางกะปิ</p>
              <p>เวลาเปิด - ปิด : 11.00-21.30 น.</p>
              <p>เบอร์โทร : 02-556-9587</p>
            </div>
            <div>
              <p>สาขาที่ 5</p>
              <p>สาขา : แฟชั่นไอซ์แลนด์</p>
              <p>เวลาเปิด - ปิด : 11.00-21.00 น.</p>
              <p>เบอร์โทร : 02-500-9911</p>
            </div>
          </div>
        </section>
      </footer>
    </div>
  );
}
