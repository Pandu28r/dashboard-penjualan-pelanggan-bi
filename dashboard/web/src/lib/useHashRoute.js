import { useEffect, useState } from "react";

// Hash routing: history API does not work on file://, and #/halaman is shareable.
export const PAGES = [
  { id: "ringkasan", label: "Ringkasan" },
  { id: "penjualan", label: "Penjualan" },
  { id: "pelanggan", label: "Pelanggan" },
  { id: "paket", label: "Paket produk" },
];

const read = () => {
  const id = window.location.hash.replace(/^#\/?/, "");
  return PAGES.some((p) => p.id === id) ? id : PAGES[0].id;
};

export function useHashRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
