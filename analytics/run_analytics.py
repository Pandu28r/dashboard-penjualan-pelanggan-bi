"""Analytical layer: KPI scorecard, RFM/churn/LTV, K-Means, Apriori, churn classifier, trend regression.

Reads the star schema (dw.*) and writes result tables into schema `mart`.
Run after etl/run_etl.py:  python analytics/run_analytics.py
"""
import os
import time
from pathlib import Path

# Cap native thread pools before numpy/sklearn load: many cores x OpenMP buffers can exhaust WSL RAM.
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "2")

import duckdb
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score,
                             recall_score, roc_auc_score, silhouette_score)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "retail_bi.duckdb"
SNAPSHOT = pd.Timestamp("2011-12-10")  # 1 day after the last transaction
SEED = 42


def q(con, sql):
    return con.execute(sql).df()


def save(con, name, df):
    con.register("tmp_df", df)
    con.execute(f"CREATE OR REPLACE TABLE mart.{name} AS SELECT * FROM tmp_df")
    con.unregister("tmp_df")
    print(f"mart.{name}: {len(df):,} rows")


# ---------------------------------------------------------------- base views
def base_views(con):
    con.execute("CREATE SCHEMA IF NOT EXISTS mart")
    con.execute("""
        CREATE OR REPLACE VIEW mart.v_sales AS
        SELECT f.*, d.full_date, d.year, d.quarter, d.year_quarter, d.month, d.year_month,
               c.customer_id, c.first_purchase_date, p.stock_code, p.description, p.category,
               p.is_non_product, p.first_sold_date, k.country, k.region
        FROM dw.fact_sales f
        JOIN dw.dim_date d USING (date_key) JOIN dw.dim_customer c USING (customer_sk)
        JOIN dw.dim_product p USING (product_sk) JOIN dw.dim_country k USING (country_sk)
    """)


# ---------------------------------------------------------------- monthly series + regression (P12)
def monthly_and_regression(con):
    m = q(con, """
        SELECT year_month, sum(line_amount) revenue,
               count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled) n_invoice,
               count(DISTINCT invoice_no) FILTER (WHERE is_cancelled) n_cancel,
               count(*) FILTER (WHERE NOT is_cancelled) n_lines,
               count(DISTINCT customer_id) FILTER (WHERE customer_id <> 'UNKNOWN') n_customer
        FROM mart.v_sales GROUP BY 1 ORDER BY 1""")
    m["aov"] = m.revenue / m.n_invoice
    m["cancel_rate"] = m.n_cancel / (m.n_invoice + m.n_cancel)
    m["items_per_invoice"] = m.n_lines / m.n_invoice
    m["is_partial"] = m.year_month == "2011-12"
    save(con, "monthly", m)

    full = m[~m.is_partial].reset_index(drop=True)
    x = np.arange(1, len(full) + 1)
    y = full.revenue.to_numpy()
    b1, b0 = np.polyfit(x, y, 1)
    fitted = b0 + b1 * x
    r2 = 1 - ((y - fitted) ** 2).sum() / ((y - y.mean()) ** 2).sum()
    fut_x = np.arange(len(full) + 1, len(full) + 4)
    fut_months = pd.period_range(pd.Period(full.year_month.iloc[-1], "M") + 1, periods=3, freq="M").astype(str)
    fc = pd.DataFrame({"year_month": list(full.year_month) + list(fut_months),
                       "t": list(x) + list(fut_x),
                       "actual": list(y) + [None] * 3,
                       "fitted": list(fitted) + list(b0 + b1 * fut_x),
                       "is_forecast": [False] * len(x) + [True] * 3})
    save(con, "forecast", fc)
    save(con, "regression", pd.DataFrame([{"beta0": b0, "beta1": b1, "r2": r2, "n_months": len(x)}]))


# ---------------------------------------------------------------- quarterly retention / churn (P6)
def quarterly_retention(con):
    act = q(con, """SELECT DISTINCT customer_id, year_quarter, min(first_purchase_date) OVER (PARTITION BY customer_id) fp
                    FROM mart.v_sales WHERE customer_id <> 'UNKNOWN' AND NOT is_cancelled""")
    act["fp_q"] = pd.PeriodIndex(pd.to_datetime(act.fp), freq="Q").astype(str).str.replace("Q", "-Q")
    quarters = sorted(act.year_quarter.unique())
    rows = []
    for prev, cur in zip(quarters, quarters[1:]):
        S = set(act[act.year_quarter == prev].customer_id)
        E = set(act[act.year_quarter == cur].customer_id)
        N = set(act[(act.year_quarter == cur) & (act.fp_q == cur)].customer_id)
        lost = len(S - E)
        rows.append({"year_quarter": cur, "S": len(S), "E": len(E), "N": len(N), "lost": lost,
                     "churn_rate": lost / len(S), "crr": (len(E) - len(N)) / len(S),
                     # Q1-2010 compares to a 1-month quarter (Dec-2009); Q4-2011 is cut at 9 Dec
                     "is_comparable": cur not in ("2010-Q1", "2011-Q4")})
    df = pd.DataFrame(rows)
    save(con, "retention_quarterly", df)
    return df


# ---------------------------------------------------------------- RFM + LTV (P5-6)
def segment(r, f, m):
    code = f"{r}{f}{m}"
    if code in ("555", "554") or (r >= 4 and f >= 4 and m >= 4):
        return "Champions"
    if code in ("155", "245", "254") or (r <= 2 and f >= 4) or (r <= 2 and m >= 4 and f >= 3):
        return "At-Risk"
    if code in ("111", "121") or (r <= 2 and f <= 2):
        return "Hibernating"
    if f >= 4 and r >= 3:
        return "Loyal"
    if r >= 4 and f == 1:
        return "New"
    if r >= 3:
        return "Potential"
    return "Need Attention"


def rfm(con, ret):
    c = q(con, f"""
        WITH home AS (  -- customers who bought from several countries: keep the one with the most spend (then the latest)
            SELECT customer_id, arg_max(country, (spend, last_buy)) country, arg_max(region, (spend, last_buy)) region
            FROM (SELECT customer_id, country, region, sum(line_amount) spend, max(invoice_ts) last_buy
                  FROM mart.v_sales WHERE customer_id <> 'UNKNOWN' GROUP BY ALL)
            GROUP BY 1)
        SELECT customer_id, any_value(h.country) country, any_value(h.region) region,
               date_diff('day', max(invoice_ts) FILTER (WHERE NOT is_cancelled), TIMESTAMP '{SNAPSHOT}') recency,
               count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled) frequency,
               round(sum(line_amount), 2) monetary,
               min(invoice_ts) first_ts, max(invoice_ts) FILTER (WHERE NOT is_cancelled) last_ts
        FROM mart.v_sales JOIN home h USING (customer_id) WHERE customer_id <> 'UNKNOWN' GROUP BY 1 ORDER BY customer_id""")
    c = c[(c.frequency > 0) & (c.monetary > 0)].copy()
    rank = lambda s: s.rank(method="first")
    c["r_score"] = pd.qcut(rank(-c.recency), 5, labels=[1, 2, 3, 4, 5]).astype(int)
    c["f_score"] = pd.qcut(rank(c.frequency), 5, labels=[1, 2, 3, 4, 5]).astype(int)
    c["m_score"] = pd.qcut(rank(c.monetary), 5, labels=[1, 2, 3, 4, 5]).astype(int)
    c["rfm_code"] = c.r_score.astype(str) + c.f_score.astype(str) + c.m_score.astype(str)
    c["segment"] = [segment(r, f, m) for r, f, m in zip(c.r_score, c.f_score, c.m_score)]
    c["is_churned"] = c.recency > 90

    # LTV = AOV x purchase frequency per year x average lifespan (years)
    q_churn = ret[ret.is_comparable].churn_rate.mean()
    annual_churn = 1 - (1 - q_churn) ** 4
    lifespan = 1 / annual_churn
    observed_years = (SNAPSHOT - c.first_ts).dt.days.clip(lower=30) / 365
    c["aov"] = c.monetary / c.frequency
    c["freq_per_year"] = c.frequency / observed_years
    c["ltv"] = c.aov * c.freq_per_year * lifespan
    c["lifespan_years"] = lifespan
    return c


# ---------------------------------------------------------------- K-Means (P11)
def kmeans(con, c):
    X = StandardScaler().fit_transform(np.log1p(c[["recency", "frequency", "monetary"]]))
    evals, models = [], {}
    rng = np.random.RandomState(SEED)
    sample = rng.choice(len(X), size=min(4000, len(X)), replace=False)
    for k in range(2, 9):
        km = KMeans(n_clusters=k, n_init=10, random_state=SEED).fit(X)
        sil = silhouette_score(X[sample], km.labels_[sample])
        evals.append({"k": k, "inertia": km.inertia_, "silhouette": sil})
        models[k] = km
    ev = pd.DataFrame(evals)
    # k=2 nearly always wins silhouette but is useless for marketing; choose best among 3..6
    best_k = int(ev[ev.k.between(3, 6)].sort_values("silhouette", ascending=False).k.iloc[0])
    ev["chosen"] = ev.k == best_k
    save(con, "kmeans_eval", ev)
    c["cluster"] = models[best_k].labels_
    prof = c.groupby("cluster").agg(n=("customer_id", "size"), recency=("recency", "mean"),
                                    frequency=("frequency", "mean"), monetary=("monetary", "mean")).reset_index()
    # readable names derived from each centroid's profile
    med_m = prof.monetary.median()

    def name(r):
        if r.recency < 90:
            return "Aktif, nilai tinggi" if r.monetary >= med_m else "Aktif, nilai kecil"
        return "Pernah loyal, kini pasif" if r.frequency >= 3 else "Tidur / sekali beli"

    label = {r.cluster: name(r) for r in prof.itertuples()}
    prof["cluster_name"] = prof.cluster.map(label)
    c["cluster_name"] = c.cluster.map(label)
    save(con, "kmeans_profile", prof)
    return c


# ---------------------------------------------------------------- Apriori (P11)
def market_basket(con, min_support=0.015, min_conf=0.3, item_min_support=0.01):
    """Apriori (level-wise, max 3 items) computed inside DuckDB.

    Same algorithm as mlxtend's apriori, but candidate counting runs as SQL joins so memory
    stays low (the pandas one-hot basket matrix crashed WSL on 8 GB laptops).
    Level 1: frequent items. Level 2: pairs of frequent items. Level 3: triples whose
    every 2-item subset is frequent (Apriori pruning).
    """
    con.execute("""CREATE OR REPLACE TEMP TABLE bk AS
        SELECT DISTINCT invoice_no AS inv, description AS item FROM mart.v_sales
        WHERE country = 'United Kingdom' AND NOT is_cancelled AND NOT is_non_product AND year = 2011""")
    n_inv = con.execute("SELECT count(DISTINCT inv) FROM bk").fetchall()[0][0]
    n1 = item_min_support * n_inv
    n = min_support * n_inv
    con.execute(f"""
        CREATE OR REPLACE TEMP TABLE l1 AS SELECT item, count(*) c FROM bk GROUP BY 1 HAVING count(*) >= {n1};
        CREATE OR REPLACE TEMP TABLE b1 AS SELECT bk.* FROM bk JOIN l1 USING (item);
        CREATE OR REPLACE TEMP TABLE l2 AS
          SELECT x.item a, y.item b, count(*) c FROM b1 x JOIN b1 y ON x.inv = y.inv AND x.item < y.item
          GROUP BY 1, 2 HAVING count(*) >= {n};
        CREATE OR REPLACE TEMP TABLE b2 AS SELECT b1.* FROM b1 WHERE item IN (SELECT a FROM l2 UNION SELECT b FROM l2);
        CREATE OR REPLACE TEMP TABLE l3 AS
          SELECT p.a, p.b, z.item c3, count(*) c
          FROM (SELECT x.inv, x.item a, y.item b FROM b2 x JOIN b2 y ON x.inv = y.inv AND x.item < y.item
                SEMI JOIN l2 ON l2.a = x.item AND l2.b = y.item) p
          JOIN b2 z ON z.inv = p.inv AND z.item > p.b
          SEMI JOIN l2 q1 ON q1.a = p.a AND q1.b = z.item
          SEMI JOIN l2 q2 ON q2.a = p.b AND q2.b = z.item
          GROUP BY 1, 2, 3 HAVING count(*) >= {n};
    """)
    rules = con.execute(f"""
        WITH sup1 AS (SELECT item, c FROM l1),
        r2 AS (
          SELECT a ant, b con_, l2.c cab FROM l2 UNION ALL SELECT b, a, l2.c FROM l2),
        r3 AS (  -- {{x,y}} -> z for each item of the triple as consequent
          SELECT a || ' + ' || b ant, c3 con_, c cab, a i1, b i2 FROM l3
          UNION ALL SELECT a || ' + ' || c3, b, c, a, c3 FROM l3
          UNION ALL SELECT b || ' + ' || c3, a, c, b, c3 FROM l3)
        SELECT r.ant antecedent, r.con_ consequent, r.cab / {n_inv} support,
               r.cab / s.c confidence, (r.cab / s.c) / (k.c / {n_inv}) lift
        FROM r2 r JOIN sup1 s ON s.item = r.ant JOIN sup1 k ON k.item = r.con_
        UNION ALL
        SELECT r.ant, r.con_, r.cab / {n_inv}, r.cab / p.c, (r.cab / p.c) / (k.c / {n_inv})
        FROM r3 r JOIN l2 p ON p.a = least(r.i1, r.i2) AND p.b = greatest(r.i1, r.i2)
        JOIN sup1 k ON k.item = r.con_
        UNION ALL  -- x -> {{y,z}}
        SELECT t.x, t.y || ' + ' || t.z, l3.c / {n_inv}, l3.c / s.c, (l3.c / s.c) / (p.c / {n_inv})
        FROM l3, LATERAL (VALUES (l3.a, l3.b, l3.c3), (l3.b, l3.a, l3.c3), (l3.c3, l3.a, l3.b)) t(x, y, z)
        JOIN sup1 s ON s.item = t.x
        JOIN l2 p ON p.a = least(t.y, t.z) AND p.b = greatest(t.y, t.z)
    """).df()
    out = rules[(rules.confidence >= min_conf) & (rules.lift > 1)].sort_values("lift", ascending=False) \
        .reset_index(drop=True)
    n_items = int(con.execute("SELECT count(*) FROM l1").fetchall()[0][0])
    save(con, "apriori_rules", out)
    save(con, "apriori_meta", pd.DataFrame([{"n_invoices": n_inv, "n_items": n_items,
                                              "min_support": min_support, "min_confidence": min_conf}]))


# ---------------------------------------------------------------- churn classifier (P11)
def features_at(con, cutoff):
    return q(con, f"""
        SELECT customer_id,
          date_diff('day', max(invoice_ts) FILTER (WHERE NOT is_cancelled), TIMESTAMP '{cutoff}') recency,
          count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled) frequency,
          round(sum(line_amount), 2) monetary,
          date_diff('day', min(invoice_ts), TIMESTAMP '{cutoff}') tenure_days,
          count(DISTINCT stock_code) n_products,
          count(DISTINCT invoice_no) FILTER (WHERE is_cancelled) * 1.0
            / count(DISTINCT invoice_no) cancel_ratio,
          count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled
            AND invoice_ts >= TIMESTAMP '{cutoff}' - INTERVAL 90 DAY) freq_last_90d
        FROM mart.v_sales WHERE customer_id <> 'UNKNOWN' AND invoice_ts < TIMESTAMP '{cutoff}'
        GROUP BY 1 HAVING frequency > 0 AND monetary > 0
        ORDER BY customer_id""")  # fixed order -> reproducible train/test split


FEATURES = ["recency", "frequency", "monetary", "tenure_days", "n_products", "cancel_ratio", "freq_last_90d"]


def churn_model(con, c):
    cutoff = pd.Timestamp("2011-09-01")
    horizon_end = cutoff + pd.Timedelta(days=90)
    X = features_at(con, cutoff)
    future = set(q(con, f"""SELECT DISTINCT customer_id FROM mart.v_sales
        WHERE NOT is_cancelled AND invoice_ts >= TIMESTAMP '{cutoff}'
          AND invoice_ts < TIMESTAMP '{horizon_end}'""").customer_id)
    X["label"] = (~X.customer_id.isin(future)).astype(int)  # 1 = churned (no purchase next 90 days)
    X["aov"] = X.monetary / X.frequency
    feats = FEATURES + ["aov"]
    Xtr, Xte, ytr, yte = train_test_split(X[feats], X.label, test_size=0.3, stratify=X.label, random_state=SEED)
    models = {
        "Decision Tree": DecisionTreeClassifier(max_depth=5, min_samples_leaf=30, class_weight="balanced",
                                                random_state=SEED),
        "Logistic Regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000,
                                                                                  class_weight="balanced")),
    }
    metrics, cms, imps = [], [], []
    for name, mdl in models.items():
        Xa, Xb = (np.log1p(Xtr.clip(lower=0)), np.log1p(Xte.clip(lower=0))) if "Logistic" in name else (Xtr, Xte)
        mdl.fit(Xa, ytr)
        p = mdl.predict(Xb)
        prob = mdl.predict_proba(Xb)[:, 1]
        metrics.append({"model": name, "accuracy": accuracy_score(yte, p), "precision": precision_score(yte, p),
                        "recall": recall_score(yte, p), "f1": f1_score(yte, p), "roc_auc": roc_auc_score(yte, prob)})
        tn, fp, fn, tp = confusion_matrix(yte, p).ravel()
        cms.append({"model": name, "tn": tn, "fp": fp, "fn": fn, "tp": tp})
        if "Tree" in name:
            imp = mdl.feature_importances_
        else:
            imp = np.abs(mdl[-1].coef_[0])
            imp = imp / imp.sum()
        imps += [{"model": name, "feature": f, "importance": v} for f, v in zip(feats, imp)]
    met = pd.DataFrame(metrics)
    save(con, "churn_model_metrics", met)
    save(con, "churn_confusion", pd.DataFrame(cms))
    save(con, "churn_importance", pd.DataFrame(imps))
    save(con, "churn_model_meta", pd.DataFrame([{"cutoff": cutoff.date(), "horizon_end": horizon_end.date(),
                                                  "n_customers": len(X), "churn_share": X.label.mean()}]))
    # score current customers with the model that has the best F1 (refit on all labelled data)
    best = met.sort_values("f1", ascending=False).model.iloc[0]
    mdl = models[best]
    log_tf = "Logistic" in best
    mdl.fit(np.log1p(X[feats].clip(lower=0)) if log_tf else X[feats], X.label)
    now = features_at(con, SNAPSHOT)
    now["aov"] = now.monetary / now.frequency
    Z = np.log1p(now[feats].clip(lower=0)) if log_tf else now[feats]
    now["churn_prob"] = mdl.predict_proba(Z)[:, 1]
    c = c.merge(now[["customer_id", "churn_prob"]], on="customer_id", how="left")
    c["churn_model"] = best
    return c


# ---------------------------------------------------------------- KPI scorecard (P13)
def kpis(con, ret, c):
    def period(where):
        return q(con, f"""SELECT sum(line_amount) rev,
            count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled) inv,
            count(DISTINCT invoice_no) FILTER (WHERE is_cancelled) canc,
            count(*) FILTER (WHERE NOT is_cancelled) lines,
            count(DISTINCT customer_id) FILTER (WHERE customer_id <> 'UNKNOWN') cust,
            sum(line_amount) FILTER (WHERE customer_id <> 'UNKNOWN') rev_known,
            count(DISTINCT invoice_no) FILTER (WHERE NOT is_cancelled AND customer_id <> 'UNKNOWN') inv_known
            FROM mart.v_sales WHERE {where}""").iloc[0]

    base = period("full_date BETWEEN DATE '2010-01-01' AND DATE '2010-11-30'")
    cur = period("full_date BETWEEN DATE '2011-01-01' AND DATE '2011-11-30'")
    newp = lambda y: q(con, f"""SELECT sum(line_amount) FILTER (WHERE date_diff('day', first_sold_date, full_date) < 180)
        / sum(line_amount) v FROM mart.v_sales WHERE NOT is_non_product
        AND full_date BETWEEN DATE '{y}-07-01' AND DATE '{y}-11-30'""").v.iloc[0]
    rb = ret[ret.is_comparable & ret.year_quarter.str.startswith("2010")]
    rc = ret[ret.is_comparable & ret.year_quarter.str.startswith("2011")]

    def ltv(p, rr):
        annual = 1 - (1 - rr.churn_rate.mean()) ** 4
        return (p.rev_known / p.inv_known) * (p.inv_known / p.cust * 12 / 11) * (1 / annual)

    raw = con.execute("SELECT n_rows FROM dw.etl_log WHERE step='extract'").fetchall()[0][0]
    clean = con.execute("SELECT count(*) FROM dw.fact_sales").fetchall()[0][0]
    dq_base = con.execute("SELECT avg(pass_rate) FROM dw.dq_profile WHERE stage='sebelum'").fetchall()[0][0]

    rows = [
        ("KPI-FIN-01", "Finansial", "Pertumbuhan Revenue (YoY, Jan–Nov)", "(Rev 2011 − Rev 2010) / Rev 2010",
         "%", "Maximize", cur.rev / base.rev - 1, 0.0, 0.10, "fact_sales.line_amount, dim_date"),
        ("KPI-FIN-02", "Finansial", "Average Order Value (AOV)", "Revenue / jumlah invoice tidak batal",
         "£", "Maximize", cur.rev / cur.inv, base.rev / base.inv, None, "fact_sales.line_amount, invoice_no"),
        ("KPI-CUS-01", "Pelanggan", "Customer Retention Rate (rata-rata kuartal)", "(E − N) / S × 100",
         "%", "Maximize", rc.crr.mean(), rb.crr.mean(), None, "fact_sales, dim_customer.first_purchase_date"),
        ("KPI-CUS-02", "Pelanggan", "Churn Rate (rata-rata kuartal)", "Pelanggan hilang / pelanggan awal × 100",
         "%", "Minimize", rc.churn_rate.mean(), rb.churn_rate.mean(), None, "fact_sales, dim_customer"),
        ("KPI-CUS-03", "Pelanggan", "Rata-rata Customer Lifetime Value", "AOV × frekuensi/tahun × lifespan",
         "£", "Maximize", ltv(cur, rc), ltv(base, rb), None, "fact_sales, dim_customer, mart.customer_rfm"),
        ("KPI-INT-01", "Proses Internal", "Cancellation Rate", "Invoice batal (C) / total invoice",
         "%", "Minimize", cur.canc / (cur.canc + cur.inv), base.canc / (base.canc + base.inv), None,
         "fact_sales.is_cancelled"),
        ("KPI-INT-02", "Proses Internal", "Item per Invoice (cross-selling)", "Baris produk / invoice",
         "item", "Maximize", cur.lines / cur.inv, base.lines / base.inv, None, "fact_sales"),
        ("KPI-LG-01", "Learning & Growth", "Data Quality Score", "Baris lolos validasi & dedup / baris mentah",
         "%", "Maximize", clean / raw, dq_base, 0.95, "dw.etl_log, dw.dq_profile"),
        ("KPI-LG-02", "Learning & Growth", "Kontribusi Produk Baru (Jul–Nov)",
         "Revenue SKU umur < 180 hari / total revenue", "%", "Maximize", newp(2011), newp(2010), None,
         "dim_product.first_sold_date, fact_sales"),
    ]
    df = pd.DataFrame(rows, columns=["code", "perspective", "name", "formula", "unit", "polarity", "value",
                                     "baseline", "target", "lineage"])
    df["target"] = [t if pd.notna(t) else (b * 1.10 if p == "Maximize" else b * 0.90)
                    for t, b, p in zip(df.target, df.baseline, df.polarity)]

    def rag(v, t, p):
        if p == "Maximize":
            return "Hijau" if v >= t else ("Kuning" if v >= 0.9 * t else "Merah")
        return "Hijau" if v <= t else ("Kuning" if v <= t / 0.9 else "Merah")

    df["status"] = [rag(v, t, p) for v, t, p in zip(df.value, df.target, df.polarity)]
    df["threshold_rule"] = np.where(df.polarity == "Maximize",
                                    "Hijau ≥ target · Kuning ≥ 90% target · Merah < 90% target",
                                    "Hijau ≤ target · Kuning ≤ target/0,9 · Merah > target/0,9")
    df["strategic_goal"] = df.perspective.map({
        "Finansial": "Revenue tumbuh 10% dari retensi & nilai pelanggan",
        "Pelanggan": "Pertahankan & naikkan nilai pelanggan 10%",
        "Proses Internal": "Kurangi transaksi batal, dorong cross-selling",
        "Learning & Growth": "Data layak untuk keputusan & produk baru diterima pasar"})
    df["kpq"] = df.code.map({
        "KPI-FIN-01": "Apakah pendapatan tumbuh sesuai target strategi?",
        "KPI-FIN-02": "Berapa nilai rata-rata setiap transaksi?",
        "KPI-CUS-01": "Berapa banyak pelanggan lama yang bertahan?",
        "KPI-CUS-02": "Berapa banyak pelanggan yang berhenti belanja?",
        "KPI-CUS-03": "Seberapa bernilai pelanggan kita sepanjang hubungannya?",
        "KPI-INT-01": "Berapa banyak transaksi yang dibatalkan?",
        "KPI-INT-02": "Apakah cross-selling berjalan (keranjang makin besar)?",
        "KPI-LG-01": "Seberapa layak data kita untuk pengambilan keputusan?",
        "KPI-LG-02": "Apakah produk baru diterima pasar?"})
    df["period"] = "2011 vs baseline 2010"
    save(con, "kpi", df)


def main():
    t0 = time.time()
    con = duckdb.connect(str(DB))
    # Keep laptops/WSL safe: fixed RAM cap + few threads; DuckDB spills the rest to disk.
    con.execute("SET memory_limit = '1GB'")
    con.execute("SET threads = 2")
    con.execute(f"SET temp_directory = '{(ROOT / 'data' / 'tmp').as_posix()}'")
    base_views(con)
    monthly_and_regression(con)
    ret = quarterly_retention(con)
    c = rfm(con, ret)
    c = kmeans(con, c)
    print("Apriori (paket produk) ...", flush=True)
    market_basket(con)
    c = churn_model(con, c)
    save(con, "customer_rfm", c.drop(columns=["first_ts", "last_ts"]).assign(
        first_purchase=c.first_ts.dt.date, last_purchase=c.last_ts.dt.date))
    kpis(con, ret, c)
    con.close()
    print(f"Analitik selesai dalam {time.time() - t0:.1f} detik")


if __name__ == "__main__":
    main()
