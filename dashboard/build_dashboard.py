"""Build the single-file HTML dashboard for business (non-IT) users.

Reads the DuckDB warehouse + marts produced by the ETL/analytics pipeline and pre-aggregates
everything into a small JSON payload. Then:
  1. frontend/src/data/data.json -> React app (frontend/) built by Vite into one self-contained
     HTML file (JS, CSS, font inlined; works offline, opened by double-click) -> dashboard_penjualan.html
  2. the first (Plotly) version is still written to dashboard/dashboard_lama.html as a fallback.
If Node/npm is not installed, step 1 is skipped with a message and the existing dashboard_penjualan.html stays.

Usage:  python dashboard/build_dashboard.py
"""
import json
import os
import shutil
import subprocess
from pathlib import Path

import duckdb
import pandas as pd
import plotly

ROOT = Path(__file__).resolve().parents[1]
DB = str(ROOT / "data" / "retail_bi.duckdb")
OUT = ROOT / "dashboard_penjualan.html"                      # final deliverable (React build)
LEGACY_OUT = Path(__file__).with_name("dashboard_lama.html")  # previous Plotly version, kept as fallback
TEMPLATE = Path(__file__).with_name("template.html")
WEB = ROOT / "frontend"
WEB_DATA = WEB / "src" / "data" / "data.json"

WIL = """CASE WHEN region = 'UK' THEN 'Inggris'
              WHEN region LIKE 'Eropa%' THEN 'Eropa (luar Inggris)'
              ELSE 'Luar Eropa' END"""

COUNTRY_ID = {"United Kingdom": "Inggris", "EIRE": "Irlandia", "Germany": "Jerman", "France": "Prancis",
                                            "Netherlands": "Belanda", "Spain": "Spanyol", "Switzerland": "Swiss",
                                            "Belgium": "Belgia", "Sweden": "Swedia", "Australia": "Australia",
                                            "Portugal": "Portugal", "Denmark": "Denmark", "Norway": "Norwegia",
                                            "Italy": "Italia", "Channel Islands": "Kepulauan Channel",
                                            "Japan": "Jepang", "Finland": "Finlandia", "Cyprus": "Siprus"}

GROUP = {  # RFM segment -> plain-language customer group
    "Champions": "Pelanggan Terbaik",
    "Loyal": "Pelanggan Setia",
    "Potential": "Pelanggan Baru & Berpotensi",
    "New": "Pelanggan Baru & Berpotensi",
    "Need Attention": "Berisiko Hilang",
    "At-Risk": "Berisiko Hilang",
    "Hibernating": "Sudah Lama Tidak Belanja",
}
GROUP_INFO = {
    "Pelanggan Terbaik": ("Baru saja belanja, sering, dan nilainya besar.", "Pertahankan: layanan prioritas, akses produk baru lebih dulu."),
    "Pelanggan Setia": ("Sering belanja, tapi nilai atau kebaruannya belum setinggi kelompok terbaik.", "Tawarkan paket produk agar nilai belanja naik."),
    "Pelanggan Baru & Berpotensi": ("Belanja baru-baru ini, tapi baru 1-3 kali.", "Dorong pembelian kedua: voucher ucapan terima kasih."),
    "Berisiko Hilang": ("Dulu cukup sering atau besar belanjanya, tapi sudah lama tidak kembali.", "Hubungi sekarang: telepon/email pribadi, penawaran khusus."),
    "Sudah Lama Tidak Belanja": ("Terakhir belanja sangat lama, jarang, dan nilainya kecil.", "Prioritas rendah: cukup email promosi massal."),
}
GROUP_ORDER = list(GROUP_INFO)


def q(con, s, p=None):
    return con.execute(s, p or []).df()


def title_case(s):
    return " ".join(w.capitalize() if len(w) > 2 else w.lower() for w in str(s).split())


def build():
    con = duckdb.connect(DB, read_only=True)
    # Sums are taken as DECIMAL and every GROUP BY is ordered, so two runs give byte-identical output.
    con.execute(f"CREATE TEMP VIEW s AS SELECT *, {WIL} AS wil FROM mart.v_sales")

    # ---- monthly sales cube: month x area x category
    cube = q(con, """SELECT year, month, wil, category, round(sum(line_amount::DECIMAL(18,4)), 2) rev,
                            sum(quantity) FILTER (WHERE NOT is_cancelled) qty
                     FROM s GROUP BY ALL ORDER BY ALL""")
    orders = q(con, """SELECT year, month, wil,
                              count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled) orders,
                              count(DISTINCT invoice_no) FILTER (WHERE is_cancelled) cancels,
                              count(DISTINCT customer_id) FILTER (WHERE customer_id <> 'UNKNOWN') customers
                       FROM s GROUP BY ALL ORDER BY ALL""")

    # ---- top products / countries per (year, area)
    prod = q(con, """SELECT CAST(year AS VARCHAR) yr, wil, description name, round(sum(line_amount::DECIMAL(18,4))) rev,
                            sum(quantity) qty FROM s WHERE NOT is_non_product AND NOT is_cancelled GROUP BY ALL ORDER BY ALL""")
    allyr = prod.groupby(["wil", "name"], as_index=False)[["rev", "qty"]].sum().assign(yr="Semua")
    prod = pd.concat([prod, allyr])
    allw = prod.groupby(["yr", "name"], as_index=False)[["rev", "qty"]].sum().assign(wil="Semua")
    prod = pd.concat([prod, allw])
    prod["name"] = prod.name.map(title_case)
    top = {f"{y}|{w}": g.nlargest(10, "rev")[["name", "rev", "qty"]].to_dict("records")
           for (y, w), g in prod.groupby(["yr", "wil"])}

    ctry = q(con, """SELECT CAST(year AS VARCHAR) yr, country, round(sum(line_amount::DECIMAL(18,4))) rev FROM s
                     WHERE country <> 'United Kingdom' GROUP BY ALL ORDER BY ALL""")
    ctry = pd.concat([ctry, ctry.groupby("country", as_index=False).rev.sum().assign(yr="Semua")])
    ctry["country"] = ctry.country.replace(COUNTRY_ID)
    countries = {y: g.nlargest(10, "rev")[["country", "rev"]].to_dict("records") for y, g in ctry.groupby("yr")}

    # ---- customers
    c = q(con, "SELECT * FROM mart.customer_rfm")
    c["wil"] = c.region.map(lambda r: "Inggris" if r == "UK" else ("Eropa (luar Inggris)" if str(r).startswith("Eropa") else "Luar Eropa"))
    c["grp"] = c.segment.map(GROUP)
    groups = {}
    for w, g in list(c.groupby("wil")) + [("Semua", c)]:
        agg = g.groupby("grp").agg(n=("customer_id", "size"), rev=("monetary", "sum"),
                                   avg=("monetary", "mean"), rec=("recency", "median")).reindex(GROUP_ORDER).fillna(0)
        groups[w] = [{"grp": k, **{kk: float(vv) for kk, vv in r.items()}} for k, r in agg.iterrows()]
    # customers who are "late" compared with their own usual buying rhythm
    fp, lp = pd.to_datetime(c.first_purchase), pd.to_datetime(c.last_purchase)
    c["interval"] = ((lp - fp).dt.days / (c.frequency - 1)).where(c.frequency >= 2)
    c["late"] = c.recency / c.interval.clip(lower=7)
    contact = c[(c.recency.between(30, 180)) & (c.late >= 1.5) & (c.m_score >= 3)].copy()
    contact["status"] = pd.cut(contact.late, [0, 3, 1e9], labels=["Terlambat", "Sangat terlambat"]).astype(str)
    contact["last"] = lp[contact.index].dt.strftime("%d %b %Y")
    contact["country"] = contact.country.replace(COUNTRY_ID)
    contact = contact.sort_values("monetary", ascending=False)
    contacts = {w: g.head(25).assign(interval=lambda d: d.interval.round(0), late=lambda d: d.late.round(1))
                [["customer_id", "country", "last", "recency", "interval", "late", "frequency", "monetary", "status"]]
                .to_dict("records") for w, g in list(contact.groupby("wil")) + [("Semua", contact)]}
    # full list (all rows) for the React dashboard's table + CSV download; ISO date so JS can format it in Indonesian
    contacts_all = (contact.assign(last_iso=lp[contact.index].dt.strftime("%Y-%m-%d"),
                                   interval=lambda d: d.interval.round(0), late=lambda d: d.late.round(1))
                    [["customer_id", "country", "last_iso", "recency", "interval", "late", "frequency", "monetary", "status"]]
                    .to_dict("records"))
    contact_total = {w: {"n": int(len(g)), "rev": float(g.monetary.sum())}
                     for w, g in list(contact.groupby("wil")) + [("Semua", contact)]}

    ret = q(con, "SELECT * FROM mart.retention_quarterly WHERE is_comparable ORDER BY year_quarter")
    retention = [{"q": r.year_quarter.replace("-Q", " K"), "kembali": round((r.S - r.lost) / r.S * 100, 1),
                  "S": int(r.S), "lost": int(r.lost)} for r in ret.itertuples()]

    # ---- product bundles (association rules -> sentences), keep one direction per pair
    rules = q(con, "SELECT * FROM mart.apriori_rules ORDER BY confidence DESC")
    rules["pair"] = rules.apply(lambda r: "|".join(sorted([r.antecedent, r.consequent])), axis=1)
    rules = rules[(rules.lift >= 5) & ~rules.antecedent.str.contains(r"\+") & ~rules.consequent.str.contains(r"\+")]
    rules = rules.drop_duplicates("pair").head(24)
    meta = q(con, "SELECT * FROM mart.apriori_meta").iloc[0]
    bundles = [{"a": title_case(r.antecedent), "b": title_case(r.consequent),
                "of10": round(r.confidence * 10), "conf": round(r.confidence * 100),
                "orders": round(r.support * meta.n_invoices), "lift": round(r.lift, 1),
                "strength": "Sangat kuat" if r.lift >= 20 else "Kuat"} for r in rules.itertuples()]

    # ---- headline numbers: 2011 vs 2010, Jan-Nov (Dec 2011 only has 9 days)
    def period(y):
        return q(con, f"""SELECT sum(line_amount::DECIMAL(18,4)) rev,
            count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled) orders,
            count(DISTINCT invoice_no) FILTER (WHERE is_cancelled) cancels,
            count(DISTINCT customer_id) FILTER (WHERE customer_id <> 'UNKNOWN') customers
            FROM s WHERE year = {y} AND month <= 11""").iloc[0]
    a, b = period(2011), period(2010)
    kret = {"2011": ret[ret.year_quarter.str.startswith("2011")], "2010": ret[ret.year_quarter.str.startswith("2010")]}
    back = {y: float(((d.S - d.lost) / d.S).mean()) for y, d in kret.items()}
    headline = {
        "rev": [float(a.rev), float(b.rev)], "orders": [int(a.orders), int(b.orders)],
        "aov": [float(a.rev / a.orders), float(b.rev / b.orders)],
        "customers": [int(a.customers), int(b.customers)],
        "back": [back["2011"], back["2010"]],
        "cancel": [float(a.cancels / (a.cancels + a.orders)), float(b.cancels / (b.cancels + b.orders))],
    }
    rank = rankings(con)
    con.close()
    return {"cube": cube.to_dict("records"), "orders": orders.to_dict("records"), "top": top,
            "countries": countries, "groups": groups, "groupInfo": GROUP_INFO, "contacts": contacts,
            "contactTotal": contact_total, "contactsAll": contacts_all, "retention": retention, "bundles": bundles,
            "basketOrders": int(meta.n_invoices), "headline": headline,
            "categories": sorted(cube.category.unique().tolist()), **rank}


def rankings(con):
    """Top-10 products and countries for every (area, category) slice, Jan-Nov 2011 with the
    Jan-Nov 2010 value of the same item, so every chart on the sales page follows both filters.
    Keys: 'area|category' with 'Semua' for all. Used by the React dashboard."""
    def slices(df):
        for w in ["Semua"] + sorted(df.wil.unique()):
            for k in ["Semua"] + sorted(df.category.unique()):
                yield f"{w}|{k}", df[((df.wil == w) | (w == "Semua")) & ((df.category == k) | (k == "Semua"))]

    def top10(df, key):
        p = df.pivot_table(index=key, columns="year", values="rev", aggfunc="sum", fill_value=0)
        p = p.reindex(columns=[2010, 2011], fill_value=0).nlargest(10, 2011)
        p = p[p[2011] > 0]
        return [{"name": n, "rev": round(float(r[2011])), "prev": round(float(r[2010]))} for n, r in p.iterrows()]

    prod = q(con, """SELECT year, wil, category, description name, sum(line_amount::DECIMAL(18,4)) rev FROM s
                     WHERE NOT is_non_product AND NOT is_cancelled AND month <= 11 AND year IN (2010, 2011)
                     GROUP BY ALL ORDER BY ALL""")
    prod["name"] = prod.name.map(title_case)
    ctry = q(con, """SELECT year, wil, category, country name, sum(line_amount::DECIMAL(18,4)) rev FROM s
                     WHERE country <> 'United Kingdom' AND month <= 11 AND year IN (2010, 2011)
                     GROUP BY ALL ORDER BY ALL""")
    ctry["name"] = ctry.name.replace(COUNTRY_ID)
    return {"topProducts": {key: top10(d, "name") for key, d in slices(prod)},
            "topCountries": {key: top10(d, "name") for key, d in slices(ctry)}}


def strict(o):
    """Replace NaN with None so the payload is valid JSON (JSON.parse / bundler import reject NaN)."""
    if isinstance(o, float) and o != o:
        return None
    if isinstance(o, dict):
        return {k: strict(v) for k, v in o.items()}
    if isinstance(o, list):
        return [strict(v) for v in o]
    return o


def build_web():
    """npm build of frontend/, then copy the single-file result to the project root. Returns True on success."""
    npm = shutil.which("npm")  # resolves npm.cmd on Windows too
    if not npm:
        print("Node/npm tidak ditemukan: langkah React dilewati, dashboard_penjualan.html yang ada tetap dipakai.")
        return False
    if not (WEB / "node_modules").exists():
        subprocess.run([npm, "ci"], cwd=WEB, check=True)
    subprocess.run([npm, "run", "build"], cwd=WEB, check=True)
    shutil.copyfile(WEB / "dist" / "index.html", OUT)
    return True


def main():
    data = build()
    WEB_DATA.write_text(json.dumps(strict(data), default=float, allow_nan=False), encoding="utf-8")

    plotly_js = Path(os.path.dirname(plotly.__file__), "package_data", "plotly.min.js").read_text(encoding="utf-8")
    html = TEMPLATE.read_text(encoding="utf-8")
    html = html.replace("/*__PLOTLY__*/", plotly_js).replace("__DATA__", json.dumps(data, default=float))
    LEGACY_OUT.write_text(html, encoding="utf-8")
    print(f"Versi lama (cadangan) ditulis: {LEGACY_OUT} ({LEGACY_OUT.stat().st_size / 1e6:.1f} MB)")

    if build_web():
        print(f"Dashboard ditulis: {OUT} ({OUT.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
