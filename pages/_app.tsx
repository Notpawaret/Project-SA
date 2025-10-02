import type { AppProps } from "next/app";
import "@/styles/globals.css"; // 👈 ใช้ global theme + tailwind

export default function App({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
