"""Web dashboard (Plotly Dash) on top of the DuckDB star schema + analytical marts.

Run:  python app/app.py   then open http://127.0.0.1:8050
"""
from pathlib import Path
from urllib.parse import parse_qs

import dash
import dash_bootstrap_components as dbc
import duckdb
import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
from dash import Input, Output, State, ctx, dash_table, dcc, html
from dash.dash_table.Format import Format, Scheme, Symbol

ROOT = Path(__file__).resolve().parents[1]
DB = str(ROOT / "data" / "retail_bi.duckdb")

GBP_FMT = Format(precision=0, scheme=Scheme.fixed, group=True, symbol=Symbol.yes, symbol_prefix="£")

# ------------------------------------------------------------------ design tokens (P14: neutral + status colours only)
INK, MUTED, GRID = "#1f2933", "#6b7280", "#e5e7eb"
BASE, BASE_LIGHT, HILITE = "#3b6ea5", "#a9c1dc", "#e07a1f"
RAG = {"Hijau": "#2e7d32", "Kuning": "#f2a900", "Merah": "#c62828"}
SEG_ORDER = ["Champions", "Loyal", "Potential", "New", "Need Attention", "At-Risk", "Hibernating"]


def sql(query, params=None):
    with duckdb.connect(DB, read_only=True) as con:
        return con.execute(query, params or []).df()


def style(fig, height=320, legend=False):
    fig.update_layout(template="simple_white", height=height, margin=dict(l=10, r=10, t=10, b=10),
                      font=dict(family="Inter, Segoe UI, sans-serif", size=12, color=INK),
                      showlegend=legend, hoverlabel=dict(bgcolor="white"),
                      legend=dict(orientation="h", y=1.08, x=0))
    fig.update_xaxes(showgrid=False, linecolor=GRID, ticks="")
    fig.update_yaxes(showgrid=True, gridcolor=GRID, linecolor="rgba(0,0,0,0)", ticks="")
    return fig


def card(title, body, subtitle=None):
    """Enclosure (Gestalt): a thin-border card per analytic context with an action title."""
    head = [html.Div(title, className="action-title")]
    if subtitle:
        head.append(html.Div(subtitle, className="subtitle"))
    return html.Div(head + [body], className="bi-card")


def gbp(v):
    return f"£{v:,.0f}"


def pct(v, d=1):
    return f"{v * 100:.{d}f}%"


# ------------------------------------------------------------------ static reference data
MONTHS = sql("SELECT DISTINCT year_month FROM dw.dim_date WHERE full_date <= DATE '2011-12-09' ORDER BY 1").year_month.tolist()
REGIONS = sql("SELECT DISTINCT region FROM dw.dim_country ORDER BY 1").region.tolist()
KPI = sql("SELECT * FROM mart.kpi")


def where_clause(month_range, regions, segments, alias="s"):
    lo, hi = MONTHS[month_range[0]], MONTHS[month_range[1]]
    w = [f"{alias}.year_month BETWEEN '{lo}' AND '{hi}'"]
    if regions:
        w.append(f"{alias}.region IN ({','.join(repr(r) for r in regions)})")
    if segments:
        w.append(f"r.segment IN ({','.join(repr(s) for s in segments)})")
    return " AND ".join(w)


SALES_FROM = "mart.v_sales s LEFT JOIN mart.customer_rfm r USING (customer_id)"

# ------------------------------------------------------------------ layout shell
# Minimal grid CSS lives in assets/ (no CDN needed, works offline during the demo)
app = dash.Dash(__name__, suppress_callback_exceptions=True,
                title="Retail BI Dashboard")
server = app.server

PAGES = [("/", "Ringkasan Eksekutif"), ("/sales", "Penjualan (OLAP)"), ("/crm", "Pelanggan & CRM"),
         ("/customer", "Profil Pelanggan"), ("/basket", "Market Basket"), ("/mining", "Segmentasi & Prediksi"),
         ("/quality", "Kualitas Data & Pipeline"), ("/kpi", "Kamus KPI")]

sidebar = html.Div([
    html.Div("Retail BI", className="brand"),
    html.Div("Online Retail II · 2009–2011", className="brand-sub"),
    dbc.Nav([dbc.NavLink(name, href=href, active="exact") for href, name in PAGES], vertical=True, pills=True),
], className="sidebar")

filters = html.Div([
    html.Div([html.Label("Periode"),
              dcc.RangeSlider(0, len(MONTHS) - 1, 1, value=[0, len(MONTHS) - 1], id="f-month",
                              allow_direct_input=False,
                              marks={i: m for i, m in enumerate(MONTHS) if m.endswith(("-01", "-07"))},
                              tooltip={"placement": "bottom", "always_visible": False})],
             className="filter-period"),
    html.Div([html.Label("Region"),
              dcc.Dropdown(REGIONS, multi=True, id="f-region", placeholder="Semua region")], className="filter-dd"),
    html.Div([html.Label("Segmen RFM"),
              dcc.Dropdown(SEG_ORDER, multi=True, id="f-segment", placeholder="Semua segmen")], className="filter-dd"),
], className="global-filter")

app.layout = html.Div([
    dcc.Location(id="url"),
    sidebar,
    html.Div([filters, html.Div(id="page")], className="content"),
])


@app.callback(Output("page", "children"), Input("url", "pathname"), Input("url", "search"))
def route(path, search):
    params = parse_qs((search or "").lstrip("?"))
    return {"/": page_overview, "/sales": page_sales, "/crm": page_crm,
            "/customer": lambda: page_customer(params.get("id", [None])[0]),
            "/basket": page_basket, "/mining": page_mining, "/quality": page_quality,
            "/kpi": page_kpi}.get(path, page_overview)()


# ================================================================== 1. EXECUTIVE OVERVIEW
KPI_LINK = {"FIN": "/sales", "CUS": "/crm", "INT": "/sales", "LG": "/quality"}


def fmt_kpi(v, unit):
    if pd.isna(v):
        return "—"
    return pct(v) if unit == "%" else (gbp(v) if unit == "£" else f"{v:,.1f}")


def kpi_card(r):
    arrow = "▲ lebih tinggi lebih baik" if r.polarity == "Maximize" else "▼ lebih rendah lebih baik"
    base = "" if r.code == "KPI-FIN-01" else f" · baseline {fmt_kpi(r.baseline, r.unit)}"
    return dcc.Link(html.Div([
        html.Div([html.Span(r.code, className="kpi-code"),
                  html.Span(r.status, className="rag", style={"background": RAG[r.status]})],
                 className="kpi-top"),
        html.Div(r["name"], className="kpi-name"),
        html.Div(fmt_kpi(r.value, r.unit), className="kpi-value"),
        html.Div(f"target {fmt_kpi(r.target, r.unit)}{base}", className="kpi-meta"),
        html.Div(arrow, className="kpi-meta"),
    ], className="kpi-card", style={"borderLeft": f"4px solid {RAG[r.status]}"}),
        href=KPI_LINK[r.code.split("-")[1]], className="kpi-link")


def page_overview():
    persp = ["Finansial", "Pelanggan", "Proses Internal", "Learning & Growth"]
    cols = [dbc.Col([html.Div(p, className="persp")] + [kpi_card(r) for _, r in KPI[KPI.perspective == p].iterrows()],
                    md=3) for p in persp]
    counts = KPI.status.value_counts()
    fc = sql("SELECT * FROM mart.forecast")
    reg = sql("SELECT * FROM mart.regression").iloc[0]
    m = sql("SELECT * FROM mart.monthly ORDER BY year_month")
    peak = m[~m.is_partial].sort_values("revenue").iloc[-1]
    fig = go.Figure()
    fig.add_bar(x=m.year_month, y=m.revenue, marker_color=[BASE_LIGHT if p else BASE for p in m.is_partial],
                name="Revenue aktual", hovertemplate="%{x}<br>£%{y:,.0f}<extra></extra>")
    fig.add_scatter(x=fc.year_month, y=fc.fitted, mode="lines", line=dict(color=HILITE, dash="dot", width=2),
                    name=f"Tren linier (R² {reg.r2:.2f})", hovertemplate="%{x}<br>tren £%{y:,.0f}<extra></extra>")
    fig.add_annotation(x=peak.year_month, y=peak.revenue, text=f"Puncak {peak.year_month}: {gbp(peak.revenue)}",
                       showarrow=True, arrowhead=0, ay=-30, font=dict(size=11, color=INK))
    fig.add_annotation(x="2011-12", y=m.revenue.iloc[-1], text="Des 2011 parsial<br>(s.d. 9 Des)",
                       showarrow=True, arrowhead=0, ay=-110, ax=10, font=dict(size=11, color=MUTED))
    style(fig, 330, legend=True)
    title = (f"Strategi retensi belum tercapai: {counts.get('Hijau', 0)} KPI hijau, "
             f"{counts.get('Kuning', 0)} kuning, {counts.get('Merah', 0)} merah di 2011")
    fin = KPI.set_index("code")
    story = (f"Revenue Jan–Nov 2011 hanya naik {pct(fin.loc['KPI-FIN-01', 'value'])} dari 2010 (target 10%). "
             f"Churn kuartalan naik dari {pct(fin.loc['KPI-CUS-02', 'baseline'])} ke {pct(fin.loc['KPI-CUS-02', 'value'])}, "
             f"terutama di 2011-Q1, sehingga LTV turun. Sisi positif: pembatalan turun dan item per invoice naik. "
             f"Rekomendasi: kampanye win-back untuk segmen At-Risk dan bundling produk dari aturan Apriori.")
    return html.Div([
        html.H4(title, className="page-title"),
        html.Div(f"Balanced Scorecard periode {KPI.period.iloc[0]} · target = baseline ±10% · klik kartu untuk detail. "
                 "Filter global tidak berlaku untuk scorecard (periode tetap).", className="page-sub"),
        dbc.Row(cols, className="g-3"),
        dbc.Row([
            dbc.Col(card(f"Revenue musiman, puncak tiap Nov; tren linier tumbuh {gbp(reg.beta1)}/bulan",
                         dcc.Graph(figure=fig, config={"displayModeBar": False}),
                         f"Regresi y = {reg.beta0:,.0f} + {reg.beta1:,.0f}·t · R² {reg.r2:.2f}: garis lurus hanya menjelaskan "
                         f"{reg.r2 * 100:.0f}% variasi karena pola musiman kuat"), md=8),
            dbc.Col(card("Ringkasan & rekomendasi", html.P(story, className="story")), md=4),
        ], className="g-3 mt-1"),
    ])


# ================================================================== 2. SALES (OLAP)
DIMS = {"Region": "s.region", "Negara": "s.country", "Kategori": "s.category", "Tahun": "CAST(s.year AS VARCHAR)",
        "Kuartal": "s.year_quarter", "Segmen": "coalesce(r.segment, 'Anonim')"}


def page_sales():
    return html.Div([
        html.H4(id="sales-title", className="page-title"),
        html.Div("Klik batang waktu untuk drill-down (tahun → kuartal → bulan); klik negara untuk cross-filter "
                 "chart lain. Filter global = slice/dice.", className="page-sub"),
        dcc.Store(id="drill", data={"level": "year"}), dcc.Store(id="xf-country", data=None),
        dbc.Row([
            dbc.Col(card(html.Span(id="drill-title"), html.Div([
                dbc.Button("⤴ Roll-up", id="rollup", size="sm", color="light", className="mb-1"),
                dcc.Graph(id="g-drill", config={"displayModeBar": False})])), md=7),
            dbc.Col(card(html.Span(id="country-title"), html.Div([
                dbc.Button("Reset cross-filter", id="xf-reset", size="sm", color="light", className="mb-1"),
                dcc.Graph(id="g-country", config={"displayModeBar": False})])), md=5),
        ], className="g-3"),
        dbc.Row([
            dbc.Col(card(html.Span(id="cat-title"), dcc.Graph(id="g-cat", config={"displayModeBar": False})), md=5),
            dbc.Col(card(html.Span(id="prod-title"), dcc.Graph(id="g-prod", config={"displayModeBar": False})), md=7),
        ], className="g-3 mt-1"),
        dbc.Row([
            dbc.Col(card("Pivot revenue (tukar baris/kolom = operasi pivot)", html.Div([
                dbc.Row([dbc.Col(dcc.Dropdown(list(DIMS), "Region", id="pv-row", clearable=False), md=3),
                          dbc.Col(dcc.Dropdown(list(DIMS), "Tahun", id="pv-col", clearable=False), md=3),
                          dbc.Col(dbc.Button("⇄ Pivot", id="pv-swap", size="sm", color="light"), md=2)],
                         className="mb-2 g-2"),
                html.Div(id="pivot")])), md=7),
            dbc.Col(card("Diagnostic: kenapa revenue anjlok?", html.Div(id="diag")), md=5),
        ], className="g-3 mt-1"),
    ])


@app.callback(Output("drill", "data"), Input("g-drill", "clickData"), Input("rollup", "n_clicks"),
              State("drill", "data"), prevent_initial_call=True)
def drill(click, _, state):
    if ctx.triggered_id == "rollup":
        return {"level": "year"} if state["level"] == "quarter" else (
            {"level": "quarter", "year": state["year"]} if state["level"] == "month" else state)
    x = click["points"][0]["x"]
    if state["level"] == "year":
        return {"level": "quarter", "year": int(x)}
    if state["level"] == "quarter":
        return {"level": "month", "year": state["year"], "quarter": x}
    return state


@app.callback(Output("xf-country", "data"), Input("g-country", "clickData"), Input("xf-reset", "n_clicks"),
              State("xf-country", "data"), prevent_initial_call=True)
def cross_filter(click, _, cur):
    if ctx.triggered_id == "xf-reset":
        return None
    c = click["points"][0]["y"]
    return None if c == cur else c


@app.callback(Output("pv-row", "value"), Output("pv-col", "value"), Input("pv-swap", "n_clicks"),
              State("pv-row", "value"), State("pv-col", "value"), prevent_initial_call=True)
def swap(_, r, c):
    return c, r


@app.callback(Output("g-drill", "figure"), Output("drill-title", "children"),
              Output("g-country", "figure"), Output("country-title", "children"),
              Output("g-cat", "figure"), Output("cat-title", "children"),
              Output("g-prod", "figure"), Output("prod-title", "children"),
              Output("sales-title", "children"),
              Input("f-month", "value"), Input("f-region", "value"), Input("f-segment", "value"),
              Input("drill", "data"), Input("xf-country", "data"))
def sales_charts(mr, regions, segments, dr, xf):
    w = where_clause(mr, regions, segments)
    wx = w + (f" AND s.country = {xf!r}" if xf else "")
    # --- drill-down time
    if dr["level"] == "year":
        key, wd, lbl = "CAST(s.year AS VARCHAR)", "", "tahun"
    elif dr["level"] == "quarter":
        key, wd, lbl = "s.year_quarter", f" AND s.year = {dr['year']}", f"kuartal {dr['year']}"
    else:
        key, wd, lbl = "s.year_month", f" AND s.year_quarter = '{dr['quarter']}'", f"bulan {dr['quarter']}"
    t = sql(f"SELECT {key} k, sum(line_amount) rev FROM {SALES_FROM} WHERE {wx}{wd} GROUP BY 1 ORDER BY 1")
    f1 = style(px.bar(t, x="k", y="rev", labels={"k": "", "rev": "Revenue (£)"},
                      color_discrete_sequence=[BASE]), 290)
    f1.update_traces(hovertemplate="%{x}<br>£%{y:,.0f}<extra></extra>")
    f1.update_xaxes(type="category")
    top_t = t.sort_values("rev").iloc[-1] if len(t) else None
    drill_title = f"Revenue per {lbl}" + (f": tertinggi {top_t.k} ({gbp(top_t.rev)})" if top_t is not None else "")
    # --- country (cross-filter source); exclude UK option to read the rest
    c = sql(f"SELECT s.country, sum(line_amount) rev FROM {SALES_FROM} WHERE {w} GROUP BY 1 ORDER BY 2 DESC LIMIT 12")
    c = c.iloc[::-1]
    f2 = style(go.Figure(go.Bar(x=c.rev, y=c.country, orientation="h",
                                marker_color=[HILITE if x == xf else (BASE if not xf else BASE_LIGHT) for x in c.country],
                                hovertemplate="%{y}<br>£%{x:,.0f}<extra></extra>")), 320)
    tot = c.rev.sum()
    uk = c[c.country == "United Kingdom"].rev.sum()
    country_title = (f"UK menyumbang {pct(uk / tot, 0)} revenue 12 negara teratas" if uk
                     else "Revenue per negara (12 teratas)") + (f" · filter: {xf}" if xf else "")
    # --- category
    k = sql(f"SELECT s.category, sum(line_amount) rev FROM {SALES_FROM} WHERE {wx} GROUP BY 1 ORDER BY 2")
    f3 = style(px.bar(k, x="rev", y="category", orientation="h", labels={"rev": "Revenue (£)", "category": ""},
                      color_discrete_sequence=[BASE]), 320)
    f3.update_traces(hovertemplate="%{y}<br>£%{x:,.0f}<extra></extra>")
    kk = k[k.category != "Lainnya"].iloc[-1] if len(k) > 1 else None
    cat_title = f"Kategori terbesar (di luar 'Lainnya'): {kk.category}" if kk is not None else "Revenue per kategori"
    # --- top products
    p = sql(f"""SELECT s.description, sum(line_amount) rev, sum(quantity) qty FROM {SALES_FROM}
                WHERE {wx} AND NOT s.is_non_product GROUP BY 1 ORDER BY 2 DESC LIMIT 10""").iloc[::-1]
    f4 = style(go.Figure(go.Bar(x=p.rev, y=p.description, orientation="h", marker_color=BASE,
                                customdata=p.qty, hovertemplate="%{y}<br>£%{x:,.0f} · %{customdata:,} unit<extra></extra>")), 320)
    prod_title = f"Top 10 produk: {p.description.iloc[-1].title()} paling laku" if len(p) else "Top 10 produk"
    total = sql(f"SELECT sum(line_amount) v, count(DISTINCT invoice_no) n FROM {SALES_FROM} WHERE {wx}").iloc[0]
    title = f"Revenue {gbp(total.v or 0)} dari {int(total.n):,} invoice pada {MONTHS[mr[0]]} s.d. {MONTHS[mr[1]]}"
    return f1, drill_title, f2, country_title, f3, cat_title, f4, prod_title, title


@app.callback(Output("pivot", "children"), Input("pv-row", "value"), Input("pv-col", "value"),
              Input("f-month", "value"), Input("f-region", "value"), Input("f-segment", "value"))
def pivot(rw, cl, mr, regions, segments):
    if rw == cl:
        return html.Div("Pilih dua dimensi berbeda.", className="subtitle")
    d = sql(f"SELECT {DIMS[rw]} r, {DIMS[cl]} c, sum(line_amount) rev FROM {SALES_FROM} "
            f"WHERE {where_clause(mr, regions, segments)} GROUP BY 1, 2")
    pv = d.pivot_table(index="r", columns="c", values="rev", aggfunc="sum", fill_value=0)
    pv["Total"] = pv.sum(axis=1)
    pv = pv.sort_values("Total", ascending=False).head(15).round(0).reset_index().rename(columns={"r": rw})
    pv.columns = [str(c) for c in pv.columns]
    return dash_table.DataTable(pv.to_dict("records"),
                                [{"name": c, "id": c, "type": "numeric",
                                  "format": GBP_FMT} if c != rw
                                 else {"name": c, "id": c} for c in pv.columns],
                                **TABLE_STYLE)


@app.callback(Output("diag", "children"), Input("url", "pathname"))
def diagnostic(path):
    if path != "/sales":
        raise dash.exceptions.PreventUpdate
    m = sql("SELECT year_month, revenue FROM mart.monthly WHERE NOT is_partial ORDER BY 1")
    m["chg"] = m.revenue.diff()
    worst = m.sort_values("chg").iloc[0]
    prev = m.year_month.iloc[m.index[m.year_month == worst.year_month][0] - 1]

    def by(dim):
        d = sql(f"""SELECT {dim} k, sum(line_amount) FILTER (WHERE year_month = ?) a,
                    sum(line_amount) FILTER (WHERE year_month = ?) b FROM mart.v_sales GROUP BY 1""",
                [prev, worst.year_month]).fillna(0)
        d["delta"] = d.b - d.a
        return d.sort_values("delta").head(3)

    reg, cat = by("region"), by("category")
    cat = by("category")
    cat = cat[cat.k != "Lainnya"] if (cat.k != "Lainnya").any() else cat
    li = [html.Li(f"Roll-up (bulanan): penurunan terbesar {prev} → {worst.year_month}, "
                  f"{gbp(worst.chg)} ({pct(worst.chg / (worst.revenue - worst.chg))}).")]
    li.append(html.Li("Drill-down per region: " + "; ".join(f"{r.k} {gbp(r.delta)}" for r in reg.itertuples())))
    li.append(html.Li("Slice per kategori: " + "; ".join(f"{r.k} {gbp(r.delta)}" for r in cat.itertuples())))
    share = reg.delta.iloc[0] / worst.chg
    li.append(html.Li(html.B(f"Akar masalah: {reg.k.iloc[0]} menyumbang {pct(share, 0)} penurunan; kategori "
                             f"'{cat.k.iloc[0]}' turun paling dalam. Ini pola musiman pasca-puncak belanja "
                             f"akhir tahun, bukan kehilangan pasar permanen.")))
    return html.Ul(li, className="diag")


# ================================================================== 3. CUSTOMER & CRM
def page_crm():
    return html.Div([
        html.H4(id="crm-title", className="page-title"),
        html.Div("Segmen RFM skor kuintil 1–5 · churn = tidak belanja > 90 hari · LTV = AOV × frekuensi/tahun × "
                 "lifespan. Klik batang segmen untuk cross-filter; klik baris tabel untuk drill-through ke profil.",
                 className="page-sub"),
        dcc.Store(id="xf-seg"),
        dbc.Row([
            dbc.Col(card(html.Span(id="seg-title"), dcc.Graph(id="g-seg", config={"displayModeBar": False})), md=6),
            dbc.Col(card(html.Span(id="churn-title"), dcc.Graph(id="g-churn", config={"displayModeBar": False}),
                         "Q1-2010 & Q4-2011 tidak sebanding (kuartal sebelumnya/berjalan tidak penuh)"), md=6),
        ], className="g-3"),
        dbc.Row([
            dbc.Col(card(html.Span(id="ltv-title"), dcc.Graph(id="g-ltv", config={"displayModeBar": False})), md=5),
            dbc.Col(card(html.Span(id="risk-title"), html.Div(id="risk-table"),
                         "M skor ≥ 4, probabilitas churn model ≥ 50%, terakhir belanja ≤ 180 hari lalu (masih bisa diselamatkan)"), md=7),
        ], className="g-3 mt-1"),
    ])


@app.callback(Output("xf-seg", "data"), Input("g-seg", "clickData"), State("xf-seg", "data"),
              prevent_initial_call=True)
def seg_click(click, cur):
    s = click["points"][0]["y"]
    return None if s == cur else s


@app.callback(Output("g-seg", "figure"), Output("seg-title", "children"), Output("g-churn", "figure"),
              Output("churn-title", "children"), Output("g-ltv", "figure"), Output("ltv-title", "children"),
              Output("risk-table", "children"), Output("risk-title", "children"), Output("crm-title", "children"),
              Input("f-region", "value"), Input("f-segment", "value"), Input("xf-seg", "data"))
def crm_charts(regions, segments, xf):
    w = ["1=1"]
    if regions:
        w.append(f"region IN ({','.join(map(repr, regions))})")
    segs = [xf] if xf else segments
    ws = list(w) + ([f"segment IN ({','.join(map(repr, segs))})"] if segs else [])
    c = sql(f"SELECT * FROM mart.customer_rfm WHERE {' AND '.join(w)}")
    cs = sql(f"SELECT * FROM mart.customer_rfm WHERE {' AND '.join(ws)}")
    g = c.groupby("segment").agg(n=("customer_id", "size"), rev=("monetary", "sum")).reindex(SEG_ORDER).fillna(0)
    g = g.iloc[::-1]
    colors = [HILITE if s == xf else (RAG["Merah"] if s == "At-Risk" and not xf else (BASE if not xf else BASE_LIGHT))
              for s in g.index]
    f1 = go.Figure(go.Bar(x=g.rev, y=g.index, orientation="h", marker_color=colors, customdata=g.n,
                          hovertemplate="%{y}<br>£%{x:,.0f} · %{customdata:,} pelanggan<extra></extra>"))
    style(f1, 300)
    f1.update_xaxes(title="Revenue (£)")
    ch = g.loc["Champions"]
    seg_title = (f"Champions: {pct(ch.n / g.n.sum(), 0)} pelanggan, {pct(ch.rev / g.rev.sum(), 0)} revenue")

    rq = sql("SELECT * FROM mart.retention_quarterly ORDER BY year_quarter")
    f2 = go.Figure()
    f2.add_scatter(x=rq.year_quarter, y=rq.churn_rate, mode="lines+markers", name="Churn rate",
                   line=dict(color=RAG["Merah"]), hovertemplate="%{x}<br>churn %{y:.1%}<extra></extra>")
    f2.add_scatter(x=rq.year_quarter, y=rq.crr, mode="lines+markers", name="Retention rate (CRR)",
                   line=dict(color=BASE), hovertemplate="%{x}<br>CRR %{y:.1%}<extra></extra>")
    style(f2, 300, legend=True)
    f2.update_yaxes(tickformat=".0%")
    worst = rq[rq.is_comparable].sort_values("churn_rate").iloc[-1]
    churn_title = f"Churn melonjak ke {pct(worst.churn_rate, 0)} di {worst.year_quarter}, lalu pulih"

    f3 = px.histogram(cs[cs.ltv < cs.ltv.quantile(0.95)], x="ltv", nbins=40, color_discrete_sequence=[BASE],
                      labels={"ltv": "LTV (£)"})
    style(f3, 300)
    f3.update_yaxes(title="Pelanggan")
    ltv_title = (f"LTV median {gbp(cs.ltv.median())}, rata-rata {gbp(cs.ltv.mean())} (distribusi miring kanan; "
                 f"5% teratas disembunyikan)") if len(cs) else "LTV"

    risk = cs[(cs.m_score >= 4) & (cs.churn_prob >= 0.5) & (cs.recency <= 180)].sort_values("monetary", ascending=False)
    t = risk[["customer_id", "country", "segment", "recency", "frequency", "monetary", "ltv", "churn_prob"]].head(50).copy()
    t["link"] = "[Profil →](/customer?id=" + t.customer_id + ")"
    table = dash_table.DataTable(
        t.round(2).to_dict("records"),
        [{"name": "ID", "id": "customer_id"}, {"name": "Negara", "id": "country"}, {"name": "Segmen", "id": "segment"},
         {"name": "Recency (hari)", "id": "recency"}, {"name": "Freq", "id": "frequency"},
         {"name": "Monetary", "id": "monetary", "type": "numeric", "format": GBP_FMT},
         {"name": "LTV", "id": "ltv", "type": "numeric", "format": GBP_FMT},
         {"name": "P(churn)", "id": "churn_prob", "type": "numeric", "format": dash_table.FormatTemplate.percentage(0)},
         {"name": "", "id": "link", "presentation": "markdown"}],
        page_size=8, sort_action="native", markdown_options={"link_target": "_self"},
        style_data_conditional=[{"if": {"filter_query": "{churn_prob} >= 0.8", "column_id": "churn_prob"},
                                 "color": RAG["Merah"], "fontWeight": "600"}], **TABLE_STYLE)
    risk_title = f"{len(risk):,} pelanggan bernilai tinggi berisiko churn, total belanja historis {gbp(risk.monetary.sum())}"
    title = (f"{len(cs):,} pelanggan · {pct(cs.is_churned.mean(), 0)} sudah tidak aktif > 90 hari"
             + (f" · segmen {xf}" if xf else ""))
    return f1, seg_title, f2, churn_title, f3, ltv_title, table, risk_title, title


# ================================================================== 4. CUSTOMER PROFILE (drill-through)
def page_customer(cid):
    ids = sql("SELECT customer_id FROM mart.customer_rfm ORDER BY monetary DESC").customer_id.tolist()
    cid = cid if cid in ids else ids[0]
    return html.Div([
        html.H4("Profil pelanggan (drill-through)", className="page-title"),
        html.Div("Dibuka dari tabel risiko di halaman Pelanggan & CRM, atau pilih ID.", className="page-sub"),
        dcc.Dropdown(ids, cid, id="cust-id", clearable=False, style={"maxWidth": 260}),
        html.Div(id="cust-body", className="mt-3"),
    ])


@app.callback(Output("cust-body", "children"), Input("cust-id", "value"))
def customer_body(cid):
    r = sql("SELECT * FROM mart.customer_rfm WHERE customer_id = ?", [cid]).iloc[0]
    tl = sql("""SELECT year_month, sum(line_amount) rev, count(DISTINCT invoice_no) n FROM mart.v_sales
                WHERE customer_id = ? GROUP BY 1 ORDER BY 1""", [cid])
    tl = pd.DataFrame({"year_month": MONTHS}).merge(tl, how="left").fillna(0)
    f = style(px.bar(tl, x="year_month", y="rev", color_discrete_sequence=[BASE],
                     labels={"year_month": "", "rev": "Belanja (£)"}), 280)
    f.update_xaxes(type="category")
    top = sql("""SELECT description, sum(quantity) qty, sum(line_amount) rev FROM mart.v_sales
                 WHERE customer_id = ? AND NOT is_cancelled GROUP BY 1 ORDER BY 3 DESC LIMIT 8""", [cid])
    stat = lambda k, v: html.Div([html.Div(k, className="kpi-meta"), html.Div(v, className="kpi-value small")],
                                 className="kpi-card")
    prob = "—" if pd.isna(r.churn_prob) else pct(r.churn_prob, 0)
    return html.Div([
        html.H5(f"Pelanggan {cid} · {r.country} · segmen {r.segment} (RFM {r.rfm_code}) · klaster '{r.cluster_name}'",
                className="action-title"),
        dbc.Row([dbc.Col(stat(k, v)) for k, v in [
            ("Recency", f"{r.recency} hari"), ("Frequency", f"{r.frequency} invoice"), ("Monetary", gbp(r.monetary)),
            ("AOV", gbp(r.aov)), ("LTV", gbp(r.ltv)), ("P(churn 90 hari)", prob)]], className="g-2"),
        dbc.Row([
            dbc.Col(card("Riwayat belanja bulanan", dcc.Graph(figure=f, config={"displayModeBar": False})), md=7),
            dbc.Col(card("Produk favorit", dash_table.DataTable(top.round(0).to_dict("records"),
                         [{"name": "Produk", "id": "description"}, {"name": "Qty", "id": "qty"},
                          {"name": "£", "id": "rev"}], **TABLE_STYLE)), md=5),
        ], className="g-3 mt-1"),
    ])


# ================================================================== 5. MARKET BASKET
def page_basket():
    meta = sql("SELECT * FROM mart.apriori_meta").iloc[0]
    return html.Div([
        html.H4(id="basket-title", className="page-title"),
        html.Div(f"Apriori pada {int(meta.n_invoices):,} invoice UK 2011 · {int(meta.n_items)} produk dengan support ≥ 1% · "
                 f"min support {meta.min_support:.1%}, min confidence {meta.min_confidence:.0%}. "
                 "Support = P(A∩B), Confidence = P(B|A), Lift = Confidence / Support(B).", className="page-sub"),
        html.Div([html.Label("Lift minimum"), dcc.Slider(1, 20, 1, value=3, id="lift-min",
                                                         marks={i: str(i) for i in (1, 5, 10, 15, 20)})],
                 style={"maxWidth": 420}),
        dbc.Row([
            dbc.Col(card("Aturan kuat ada di kanan-atas: sering muncul dan peluang ikut terbeli tinggi",
                         dcc.Graph(id="g-rules", config={"displayModeBar": False})), md=6),
            dbc.Col(card("Aturan teratas → kandidat bundling & rekomendasi cross-selling", html.Div(id="rules-table")),
                    md=6),
        ], className="g-3 mt-1"),
    ])


@app.callback(Output("g-rules", "figure"), Output("rules-table", "children"), Output("basket-title", "children"),
              Input("lift-min", "value"))
def basket(lmin):
    r = sql("SELECT * FROM mart.apriori_rules WHERE lift >= ?", [lmin])
    f = px.scatter(r, x="support", y="confidence", color="lift", color_continuous_scale="Blues",
                   hover_data={"antecedent": True, "consequent": True, "lift": ":.1f",
                               "support": ":.2%", "confidence": ":.0%"})
    style(f, 380)
    f.update_xaxes(tickformat=".1%", title="Support")
    f.update_yaxes(tickformat=".0%", title="Confidence")
    t = r.sort_values(["lift", "confidence"], ascending=False).drop_duplicates(subset=["lift", "support"]).head(15)
    tbl = dash_table.DataTable(
        t.to_dict("records"),
        [{"name": "Jika membeli (A)", "id": "antecedent"}, {"name": "Juga membeli (B)", "id": "consequent"},
         {"name": "Support", "id": "support", "type": "numeric", "format": dash_table.FormatTemplate.percentage(2)},
         {"name": "Confidence", "id": "confidence", "type": "numeric", "format": dash_table.FormatTemplate.percentage(0)},
         {"name": "Lift", "id": "lift", "type": "numeric", "format": {"specifier": ".1f"}}],
        page_size=8, **TABLE_STYLE)
    if len(t):
        b = t.iloc[0]
        title = (f"{len(r)} aturan dengan lift ≥ {lmin}: pembeli '{b.antecedent.title()}' {b.lift:.0f}× lebih mungkin "
                 f"membeli '{b.consequent.title()}'")
    else:
        title = "Tidak ada aturan pada lift ini"
    return f, tbl, title


# ================================================================== 6. SEGMENTATION & PREDICTION
def page_mining():
    ev = sql("SELECT * FROM mart.kmeans_eval")
    prof = sql("SELECT * FROM mart.kmeans_profile ORDER BY monetary DESC")
    c = sql("SELECT recency, frequency, monetary, cluster_name FROM mart.customer_rfm")
    met = sql("SELECT * FROM mart.churn_model_metrics")
    cm = sql("SELECT * FROM mart.churn_confusion")
    imp = sql("SELECT * FROM mart.churn_importance")
    meta = sql("SELECT * FROM mart.churn_model_meta").iloc[0]
    k = int(ev[ev.chosen].k.iloc[0])
    sil = ev[ev.chosen].silhouette.iloc[0]
    pal = [BASE, HILITE, "#5b8c5a", "#9aa5b1", "#b05a7a", "#7a9cc6"]
    c = c[c.monetary >= 1]
    f1 = px.scatter(c.sample(min(3000, len(c)), random_state=1), x="recency", y="monetary", color="cluster_name",
                    log_y=True, opacity=0.6, color_discrete_sequence=pal,
                    labels={"recency": "Recency (hari)", "monetary": "Monetary (£, log)", "cluster_name": ""})
    style(f1, 340, legend=True)
    f2 = go.Figure()
    f2.add_scatter(x=ev.k, y=ev.silhouette, mode="lines+markers", line=dict(color=BASE),
                   hovertemplate="K=%{x}<br>silhouette %{y:.3f}<extra></extra>")
    f2.add_scatter(x=[k], y=[sil], mode="markers", marker=dict(color=HILITE, size=12))
    style(f2, 200)
    f2.update_xaxes(title="K", dtick=1)
    f2.update_yaxes(title="Silhouette")
    ptab = prof[["cluster_name", "n", "recency", "frequency", "monetary"]].round(1)
    # confusion matrices
    cmf = []
    for _, r in cm.iterrows():
        z = [[r.tn, r.fp], [r.fn, r.tp]]
        f = go.Figure(go.Heatmap(z=z, x=["Prediksi: aktif", "Prediksi: churn"], y=["Aktual: aktif", "Aktual: churn"],
                                 colorscale=[[0, "#f3f6fa"], [1, BASE]], showscale=False, text=z,
                                 texttemplate="%{text}", hoverinfo="skip"))
        style(f, 220)
        f.update_yaxes(autorange="reversed", showgrid=False)
        cmf.append(dbc.Col([html.Div(r.model, className="subtitle"),
                            dcc.Graph(figure=f, config={"displayModeBar": False})], md=6))
    best = met.sort_values("f1", ascending=False).iloc[0]
    bi = imp[imp.model == best.model].sort_values("importance")
    f3 = style(px.bar(bi, x="importance", y="feature", orientation="h", color_discrete_sequence=[BASE],
                      labels={"importance": "Kepentingan relatif", "feature": ""}), 260)
    return html.Div([
        html.H4(f"K-Means menemukan {k} kelompok perilaku; model churn {best.model} menangkap "
                f"{pct(best.recall, 0)} pelanggan yang benar-benar churn", className="page-title"),
        html.Div("Setiap model ditulis mengikuti CRISP-DM: business understanding → data understanding → preparation → "
                 "modeling → evaluation → deployment (hasilnya dipakai di halaman CRM & profil).", className="page-sub"),
        dbc.Row([
            dbc.Col(card(f"Klaster K-Means (K={k}, fitur log R-F-M terstandardisasi)",
                         dcc.Graph(figure=f1, config={"displayModeBar": False})), md=7),
            dbc.Col(card(f"K={k} dipilih: silhouette {sil:.2f} tertinggi di rentang 3–6", html.Div([
                dcc.Graph(figure=f2, config={"displayModeBar": False}),
                dash_table.DataTable(ptab.to_dict("records"),
                                     [{"name": n, "id": i} for i, n in [("cluster_name", "Klaster"), ("n", "Jumlah"),
                                      ("recency", "R rata2"), ("frequency", "F rata2"), ("monetary", "M rata2 £")]],
                                     **TABLE_STYLE)]),
                         "K=2 punya silhouette lebih tinggi tapi terlalu kasar untuk keputusan pemasaran"), md=5),
        ], className="g-3"),
        dbc.Row([
            dbc.Col(card("Evaluasi model churn (data uji 30%)", html.Div([
                dash_table.DataTable(met.round(3).to_dict("records"),
                                     [{"name": c, "id": c} for c in met.columns], **TABLE_STYLE),
                dbc.Row(cmf, className="mt-2")]),
                f"Cutoff {str(meta.cutoff)[:10]}: fitur dari data sebelum cutoff, label = tidak belanja s.d. {str(meta.horizon_end)[:10]} "
                f"(mencegah data leakage). {int(meta.n_customers):,} pelanggan, {pct(meta.churn_share, 0)} churn. "
                "Recall diutamakan: kehilangan pelanggan lebih mahal daripada salah kirim promo."), md=7),
            dbc.Col(card(f"Fitur paling berpengaruh ({best.model}): {bi.feature.iloc[-1]}",
                         dcc.Graph(figure=f3, config={"displayModeBar": False})), md=5),
        ], className="g-3 mt-1"),
    ])


# ================================================================== 7. DATA QUALITY & PIPELINE
def page_quality():
    dq = sql("SELECT * FROM dw.dq_profile")
    dims = sql("SELECT stage, dimension, avg(pass_rate) v FROM dw.dq_profile GROUP BY 1, 2")
    pv = dims.pivot(index="dimension", columns="stage", values="v").reset_index()
    f = go.Figure()
    f.add_bar(x=pv.dimension, y=pv.sebelum, name="Sebelum cleansing", marker_color=BASE_LIGHT,
              hovertemplate="%{x}<br>%{y:.1%}<extra></extra>")
    f.add_bar(x=pv.dimension, y=pv.sesudah, name="Sesudah cleansing", marker_color=BASE,
              hovertemplate="%{x}<br>%{y:.1%}<extra></extra>")
    style(f, 300, legend=True)
    f.update_yaxes(tickformat=".0%", range=[0.5, 1.0])
    log = sql("SELECT strftime(ts, '%H:%M:%S') waktu, step, batch, n_rows, note FROM dw.etl_log ORDER BY ts")
    counts = sql("""SELECT 'fact_sales' t, count(*) n FROM dw.fact_sales UNION ALL
                    SELECT 'dim_customer', count(*) FROM dw.dim_customer UNION ALL
                    SELECT 'dim_product', count(*) FROM dw.dim_product UNION ALL
                    SELECT 'dim_country', count(*) FROM dw.dim_country UNION ALL
                    SELECT 'dim_date', count(*) FROM dw.dim_date""")
    rej = sql("SELECT reason, count(*) n FROM stg.rejects GROUP BY 1 ORDER BY 2 DESC")
    worst = dq[dq.stage == "sebelum"].sort_values("pass_rate").iloc[0]
    left = dq[dq.stage == "sesudah"].sort_values("pass_rate").iloc[0]
    gov = pd.DataFrame([
        ("Data Owner", "Head of Sales (fiktif)", "Menetapkan definisi KPI & aturan bisnis data penjualan"),
        ("Data Steward", "Tim BI (mahasiswa)", "Aturan validasi, cleansing, dedup, kamus KPI"),
        ("Data Custodian", "File DuckDB + repositori Git", "Penyimpanan, backup, kontrol akses teknis")],
        columns=["Peran", "Pemegang", "Tanggung jawab"])
    return html.Div([
        html.H4(f"Isu terbesar sebelum cleansing: '{worst.rule}' (hanya {pct(worst.pass_rate, 0)} lolos); "
                f"setelah cleansing yang tersisa: '{left.rule}' {pct(left.pass_rate, 0)}", className="page-title"),
        html.Div("Profiling 3 pendekatan: structure (tipe/format), content (NULL, outlier, distribusi), relationship "
                 "(orphan fact = 0). Baris tanpa Customer ID dipertahankan untuk analisis penjualan (customer_sk = 0) "
                 "tetapi tidak masuk analisis pelanggan.", className="page-sub"),
        dbc.Row([
            dbc.Col(card("Skor 6 dimensi kualitas data, sebelum vs sesudah",
                         dcc.Graph(figure=f, config={"displayModeBar": False})), md=7),
            dbc.Col(card("Detail aturan validasi", dash_table.DataTable(
                dq.pivot(index=["dimension", "rule"], columns="stage", values="pass_rate").reset_index().round(4)
                .to_dict("records"),
                [{"name": "Dimensi", "id": "dimension"}, {"name": "Aturan", "id": "rule"},
                 {"name": "Sebelum", "id": "sebelum", "type": "numeric", "format": dash_table.FormatTemplate.percentage(1)},
                 {"name": "Sesudah", "id": "sesudah", "type": "numeric", "format": dash_table.FormatTemplate.percentage(1)}],
                **TABLE_STYLE)), md=5),
        ], className="g-3"),
        dbc.Row([
            dbc.Col(card("Star schema (Kimball): grain = 1 item produk dalam 1 invoice",
                         html.Img(src=app.get_asset_url("star_schema.svg"), style={"width": "100%"})), md=7),
            dbc.Col([card("Isi data warehouse", dash_table.DataTable(counts.to_dict("records"),
                                                                   [{"name": "Tabel", "id": "t"},
                                                                    {"name": "Baris", "id": "n"}], **TABLE_STYLE)),
                     html.Div(className="mt-3"),
                     card("Baris ditolak (stg.rejects)", dash_table.DataTable(rej.to_dict("records"),
                          [{"name": "Alasan", "id": "reason"}, {"name": "Baris", "id": "n"}], **TABLE_STYLE))], md=5),
        ], className="g-3 mt-1"),
        dbc.Row([
            dbc.Col(card("Log ETL: initial load lalu incremental load per bulan (simulasi CDC)",
                         dash_table.DataTable(log.to_dict("records"), [{"name": c, "id": c} for c in log.columns],
                                              page_size=10, **TABLE_STYLE)), md=7),
            dbc.Col(card("Data governance", dash_table.DataTable(gov.to_dict("records"),
                                                               [{"name": c, "id": c} for c in gov.columns],
                                                               **TABLE_STYLE)), md=5),
        ], className="g-3 mt-1"),
    ])


# ================================================================== 8. KPI DICTIONARY
def page_kpi():
    k = KPI.copy()
    for col in ("value", "baseline", "target"):
        k[col] = [fmt_kpi(v, u) if not (col == "baseline" and c == "KPI-FIN-01") else "—"
                  for v, u, c in zip(k[col], k.unit, k.code)]
    cols = [("code", "Kode"), ("perspective", "Perspektif BSC"), ("strategic_goal", "Tujuan strategis"),
            ("kpq", "Key Performance Question"), ("name", "KPI"), ("formula", "Formula"), ("unit", "Satuan"), ("polarity", "Polaritas"),
            ("baseline", "Baseline 2010"), ("target", "Target"), ("value", "Aktual 2011"), ("status", "Status"),
            ("threshold_rule", "Threshold RAG"), ("lineage", "Data lineage")]
    return html.Div([
        html.H4("Kamus KPI (KPI Definition Sheet)", className="page-title"),
        html.Div("Rantai Bernard Marr: strategi → KPQ → KPI → kebutuhan data. Target = baseline 2010 × 1,10 "
                 "(Maximize) atau × 0,90 (Minimize), kecuali FIN-01 (10%) dan LG-01 (95%).", className="page-sub"),
        dash_table.DataTable(k.to_dict("records"), [{"name": n, "id": i} for i, n in cols],
                             filter_action="native", sort_action="native",
                             style_table={"overflowX": "auto"},
                             style_cell={"whiteSpace": "normal", "height": "auto", "textAlign": "left",
                                         "fontSize": 12, "padding": "6px", "minWidth": 90, "maxWidth": 220,
                                         "fontFamily": "Inter, Segoe UI, sans-serif"},
                             style_header={"fontWeight": "600", "background": "#f5f7fa"},
                             style_data_conditional=[{"if": {"filter_query": f'{{status}} = "{s}"', "column_id": "status"},
                                                      "color": "white", "backgroundColor": c} for s, c in RAG.items()]),
    ])


TABLE_STYLE = dict(style_cell={"fontSize": 12, "padding": "5px 8px", "textAlign": "left", "border": "none",
                               "fontFamily": "Inter, Segoe UI, sans-serif", "maxWidth": 260,
                               "overflow": "hidden", "textOverflow": "ellipsis"},
                   style_header={"fontWeight": "600", "borderBottom": f"1px solid {GRID}", "background": "white"},
                   style_data={"borderBottom": f"1px solid {GRID}"}, style_table={"overflowX": "auto"})

if __name__ == "__main__":
    app.run(debug=False, host="127.0.0.1", port=8050)
