import { PAGES } from "@/hooks/useHashRoute.js";

const link = (active) =>
  `no-underline ${active ? "text-ink font-bold" : "text-muted hover:text-ink"}`;

// Top tabs on desktop; bottom bar with text labels on phones. Same links, same order, same place.
export default function Shell({ route, period, children }) {
  return (
    <div className="min-h-dvh pb-16 md:pb-0">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-x-8 gap-y-2 px-4 pt-4 md:px-6">
          <div className="pb-3">
            <h1 className="m-0 text-body font-bold">Dashboard Penjualan &amp; Pelanggan</h1>
            <p className="m-0 text-small text-muted">{period}</p>
          </div>
          <nav aria-label="Halaman" className="hidden md:block">
            <ul className="m-0 flex list-none gap-6 p-0">
              {PAGES.map((p) => (
                <li key={p.id}>
                  <a href={`#/${p.id}`} aria-current={route === p.id ? "page" : undefined}
                     className={`block border-b-[3px] pb-3 ${link(route === p.id)} ${route === p.id ? "border-base" : "border-transparent"}`}>
                    {p.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-16">{children}</main>

      <footer className="mx-auto max-w-[1200px] px-4 pb-10 text-small text-muted md:px-6">
        Sumber data: Online Retail II (UCI Machine Learning Repository). Tugas akhir Business Intelligence.
      </footer>

      <nav aria-label="Halaman (ponsel)" className="fixed inset-x-0 bottom-0 z-10 border-t border-rule bg-ground md:hidden">
        <ul className="m-0 grid list-none grid-cols-4 p-0">
          {PAGES.map((p) => (
            <li key={p.id}>
              <a href={`#/${p.id}`} aria-current={route === p.id ? "page" : undefined}
                 className={`flex min-h-14 items-center justify-center border-t-[3px] px-1 text-center text-small leading-tight ${link(route === p.id)} ${route === p.id ? "border-base" : "border-transparent"}`}>
                {p.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
