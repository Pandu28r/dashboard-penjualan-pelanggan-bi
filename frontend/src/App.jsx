import { useEffect, useRef } from "react";
import Shell from "@/components/layout/Shell.jsx";
import Ringkasan from "@/pages/Ringkasan.jsx";
import Penjualan from "@/pages/Penjualan.jsx";
import Pelanggan from "@/pages/Pelanggan.jsx";
import Paket from "@/pages/Paket.jsx";
import { useHashRoute } from "@/hooks/useHashRoute.js";

const PAGE = { ringkasan: Ringkasan, penjualan: Penjualan, pelanggan: Pelanggan, paket: Paket };
const PERIOD = "Toko online perlengkapan hadiah di Inggris. Data Desember 2009 sampai 9 Desember 2011, dalam poundsterling (£).";

export default function App() {
  const route = useHashRoute();
  const first = useRef(true);
  // After a page change, move focus to the page's conclusion so screen-reader and keyboard users land on the new content.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const h = document.querySelector("main h2");
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }, [route]);
  const Page = PAGE[route];
  return (
    <Shell route={route} period={PERIOD}>
      <Page />
    </Shell>
  );
}
