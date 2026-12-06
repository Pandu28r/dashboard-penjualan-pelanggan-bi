"""ETL pipeline: raw CSV -> staging (stg) -> data warehouse star schema (dw).

Usage:
    python etl/run_etl.py            # initial load (2009-12..2010-12) + incremental monthly loads for 2011
Demonstrates P10: staging area, profiling, cleansing, surrogate keys,
dimension lookup, load-dimensions-first, initial vs incremental (CDC-style) loads.
"""
import sys
import time
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "online_retail_ii.csv"
DB = ROOT / "data" / "retail_bi.duckdb"

# Country -> region mapping (manual reference table = second "source")
REGION = {
    "United Kingdom": "UK", "EIRE": "Eropa Barat", "Channel Islands": "UK",
    "France": "Eropa Barat", "Germany": "Eropa Barat", "Netherlands": "Eropa Barat",
    "Belgium": "Eropa Barat", "Switzerland": "Eropa Barat", "Austria": "Eropa Barat",
    "Luxembourg": "Eropa Barat", "Spain": "Eropa Selatan", "Portugal": "Eropa Selatan",
    "Italy": "Eropa Selatan", "Greece": "Eropa Selatan", "Malta": "Eropa Selatan",
    "Cyprus": "Eropa Selatan", "Denmark": "Eropa Utara", "Sweden": "Eropa Utara",
    "Norway": "Eropa Utara", "Finland": "Eropa Utara", "Iceland": "Eropa Utara",
    "Poland": "Eropa Timur", "Czech Republic": "Eropa Timur", "Lithuania": "Eropa Timur",
    "European Community": "Eropa Barat", "USA": "Amerika", "Canada": "Amerika",
    "Brazil": "Amerika", "West Indies": "Amerika", "Bermuda": "Amerika", "Australia": "Asia Pasifik",
    "Japan": "Asia Pasifik", "Singapore": "Asia Pasifik", "Hong Kong": "Asia Pasifik",
    "Korea": "Asia Pasifik", "Thailand": "Asia Pasifik", "Israel": "Timur Tengah & Afrika",
    "Bahrain": "Timur Tengah & Afrika", "United Arab Emirates": "Timur Tengah & Afrika",
    "Saudi Arabia": "Timur Tengah & Afrika", "Lebanon": "Timur Tengah & Afrika",
    "RSA": "Timur Tengah & Afrika", "Nigeria": "Timur Tengah & Afrika",
    "Unspecified": "Tidak diketahui",
}

# Keyword rules -> product category (dataset has no category column)
CATEGORY_RULES = [
    ("Natal & Musiman", ["CHRISTMAS", "XMAS", "EASTER", "ADVENT", "SANTA", "REINDEER"]),
    ("Lilin & Lampu", ["CANDLE", "T-LIGHT", "LIGHT", "LANTERN", "TEALIGHT"]),
    ("Tas", ["BAG", "TOTE", "PURSE", "SHOPPER"]),
    ("Dapur & Makan", ["MUG", "CUP", "PLATE", "BOWL", "TEA", "CAKE", "LUNCH", "BOTTLE",
                       "SPOON", "JAR", "TRAY", "NAPKIN", "BAKING", "KITCHEN", "TIN"]),
    ("Dekorasi Rumah", ["FRAME", "CLOCK", "MIRROR", "HEART", "SIGN", "DOORMAT", "CUSHION",
                        "VASE", "HOOK", "DECORATION", "GARLAND", "BUNTING", "WREATH"]),
    ("Kertas & Alat Tulis", ["CARD", "WRAP", "PAPER", "NOTEBOOK", "PEN", "PENCIL", "STICKER",
                             "ENVELOPE", "TISSUE"]),
    ("Mainan & Anak", ["TOY", "DOLL", "GAME", "SPACEBOY", "DOLLY", "CHILDREN", "KIDS", "PUZZLE"]),
    ("Perhiasan & Aksesoris", ["NECKLACE", "BRACELET", "EARRINGS", "RING", "HAIR", "UMBRELLA"]),
]


def category_case() -> str:
    parts = []
    for cat, words in CATEGORY_RULES:
        cond = " OR ".join(f"description LIKE '%{w}%'" for w in words)
        parts.append(f"WHEN {cond} THEN '{cat}'")
    return "CASE WHEN is_non_product THEN 'Non-produk' " + " ".join(parts) + " ELSE 'Lainnya' END"


def log(con, step, batch, rows, note=""):
    con.execute("INSERT INTO dw.etl_log VALUES (now(), ?, ?, ?, ?)", [step, batch, rows, note])
    print(f"[{step}] {batch}: {rows:,} rows {note}")


def extract(con):
    """EXTRACT: copy source as-is into staging (no transformation)."""
    con.execute("CREATE SCHEMA IF NOT EXISTS stg; CREATE SCHEMA IF NOT EXISTS dw;")
    con.execute("""
        CREATE OR REPLACE TABLE stg.raw_sales AS
        SELECT CAST(Invoice AS VARCHAR) AS invoice, CAST(StockCode AS VARCHAR) AS stock_code,
               Description AS description, Quantity AS quantity, InvoiceDate AS invoice_ts,
               Price AS price, "Customer ID" AS customer_id_raw, Country AS country
        FROM read_csv_auto(?, header=true, all_varchar=false)
    """, [str(RAW)])
    con.execute("CREATE OR REPLACE TABLE dw.etl_log(ts TIMESTAMP, step VARCHAR, batch VARCHAR, n_rows BIGINT, note VARCHAR)")
    log(con, "extract", "full", con.execute("SELECT count(*) FROM stg.raw_sales").fetchall()[0][0], "CSV -> stg.raw_sales")


def profile(con, table, stage):
    """Profiling by the 6 data-quality dimensions (P3). Each check = % rows passing."""
    q = f"""
    WITH t AS (SELECT * FROM {table}),
    dup AS (SELECT count(*) - count(DISTINCT (invoice, stock_code, description, quantity, invoice_ts, price, customer_id_raw, country)) AS n FROM t)
    SELECT * FROM (VALUES
      ('Completeness', 'Customer ID terisi',       (SELECT avg((customer_id_raw IS NOT NULL)::INT) FROM t)),
      ('Completeness', 'Description terisi',       (SELECT avg((description IS NOT NULL)::INT) FROM t)),
      ('Accuracy',     'Price > 0',                (SELECT avg((price > 0)::INT) FROM t)),
      ('Accuracy',     'Quantity wajar (|q|<10.000)', (SELECT avg((abs(quantity) < 10000)::INT) FROM t)),
      ('Validity',     'StockCode produk valid (5 digit)', (SELECT avg(regexp_matches(stock_code, '^[0-9]{{5}}')::INT) FROM t)),
      ('Validity',     'Qty negatif hanya pada invoice batal', (SELECT avg((quantity > 0 OR invoice LIKE 'C%')::INT) FROM t)),
      ('Consistency',  'StockCode punya 1 deskripsi', (SELECT avg((n_desc <= 1)::INT) FROM t JOIN (SELECT stock_code, count(DISTINCT description) n_desc FROM t GROUP BY 1) d USING (stock_code))),
      ('Uniqueness',   'Baris tidak duplikat',     (SELECT 1 - (SELECT n FROM dup) / count(*) FROM t)),
      ('Timeliness',   'Transaksi di bulan lengkap', (SELECT avg((invoice_ts < TIMESTAMP '2011-12-01')::INT) FROM t))
    ) v(dimension, rule, pass_rate)
    """
    con.execute(f"CREATE TABLE IF NOT EXISTS dw.dq_profile(stage VARCHAR, dimension VARCHAR, rule VARCHAR, pass_rate DOUBLE)")
    con.execute(f"DELETE FROM dw.dq_profile WHERE stage = '{stage}'")
    con.execute(f"INSERT INTO dw.dq_profile SELECT '{stage}', * FROM ({q})")


def transform(con):
    """TRANSFORM: cleansing + standardisation into stg.clean_sales. Rejects go to stg.rejects."""
    con.execute(r"""
        CREATE OR REPLACE TABLE stg.dedup AS SELECT DISTINCT * FROM stg.raw_sales;
        CREATE OR REPLACE TABLE stg.rejects AS
          SELECT *, CASE WHEN price < 0 THEN 'price negatif (bad debt adj.)'
                         WHEN price = 0 THEN 'price nol'
                         WHEN quantity < 0 AND invoice NOT LIKE 'C%' THEN 'qty negatif tanpa invoice batal'
                         ELSE 'qty ekstrem' END AS reason
          FROM stg.dedup
          WHERE price <= 0 OR (quantity < 0 AND invoice NOT LIKE 'C%') OR abs(quantity) >= 10000;
        CREATE OR REPLACE TABLE stg.clean_sales AS
          SELECT invoice, upper(trim(stock_code)) AS stock_code,
                 trim(description) AS description, quantity, invoice_ts, price,
                 CASE WHEN customer_id_raw IS NULL THEN NULL
                      ELSE CAST(CAST(customer_id_raw AS BIGINT) AS VARCHAR) END AS customer_id,
                 coalesce(country, 'Unspecified') AS country,
                 invoice LIKE 'C%' AS is_cancelled,
                 NOT regexp_matches(upper(stock_code), '^[0-9]{5}') AS is_non_product
          FROM stg.dedup
          WHERE NOT (price <= 0 OR (quantity < 0 AND invoice NOT LIKE 'C%') OR abs(quantity) >= 10000);
        -- conformed description: most frequent description per stock code
        CREATE OR REPLACE TABLE stg.product_desc AS
          SELECT stock_code, arg_max(description, n) AS description FROM (
            SELECT stock_code, description, count(*) n FROM stg.clean_sales
            WHERE description IS NOT NULL GROUP BY 1, 2) GROUP BY 1;
    """)
    raw = con.execute("SELECT count(*) FROM stg.raw_sales").fetchall()[0][0]
    ded = con.execute("SELECT count(*) FROM stg.dedup").fetchall()[0][0]
    log(con, "transform", "dedup", raw - ded, "duplikat dibuang")
    log(con, "transform", "reject", con.execute("SELECT count(*) FROM stg.rejects").fetchall()[0][0], "gagal aturan validasi")
    log(con, "transform", "clean", con.execute("SELECT count(*) FROM stg.clean_sales").fetchall()[0][0], "lolos ke stg.clean_sales")
    # profile the cleaned data with the same rules (customer_id renamed back for the check)
    con.execute("""CREATE OR REPLACE VIEW stg.clean_for_profile AS
        SELECT s.invoice, s.stock_code, coalesce(d.description, s.description) AS description, s.quantity,
               s.invoice_ts, s.price, s.customer_id AS customer_id_raw, s.country
        FROM stg.clean_sales s LEFT JOIN stg.product_desc d USING (stock_code)""")
    profile(con, "stg.clean_for_profile", "sesudah")


def create_dw(con):
    con.execute(f"""
        CREATE SEQUENCE IF NOT EXISTS dw.seq_customer START 1;
        CREATE SEQUENCE IF NOT EXISTS dw.seq_product START 1;
        CREATE SEQUENCE IF NOT EXISTS dw.seq_country START 1;
        CREATE OR REPLACE TABLE dw.dim_date AS
          SELECT CAST(strftime(d, '%Y%m%d') AS INT) AS date_key, CAST(d AS DATE) AS full_date,
                 year(d) AS year, quarter(d) AS quarter, year(d) || '-Q' || quarter(d) AS year_quarter,
                 month(d) AS month, strftime(d, '%Y-%m') AS year_month, strftime(d, '%b') AS month_name,
                 dayofweek(d) AS day_of_week, strftime(d, '%a') AS day_name
          FROM range(DATE '2009-12-01', DATE '2012-01-01', INTERVAL 1 DAY) r(d);
        CREATE OR REPLACE TABLE dw.dim_country(country_sk INT PRIMARY KEY, country VARCHAR, region VARCHAR);
        CREATE OR REPLACE TABLE dw.dim_customer(customer_sk INT PRIMARY KEY, customer_id VARCHAR,
               home_country VARCHAR, first_purchase_date DATE);
        CREATE OR REPLACE TABLE dw.dim_product(product_sk INT PRIMARY KEY, stock_code VARCHAR,
               description VARCHAR, category VARCHAR, is_non_product BOOLEAN, first_sold_date DATE);
        CREATE OR REPLACE TABLE dw.fact_sales(date_key INT, customer_sk INT, product_sk INT, country_sk INT,
               invoice_no VARCHAR, invoice_ts TIMESTAMP, quantity INT, unit_price DOUBLE,
               line_amount DOUBLE, is_cancelled BOOLEAN);
        -- unknown member for anonymous (NULL Customer ID) transactions
        INSERT INTO dw.dim_customer VALUES (0, 'UNKNOWN', NULL, NULL);
    """)
    con.execute("CREATE OR REPLACE TABLE stg.ref_region(country VARCHAR, region VARCHAR)")
    con.executemany("INSERT INTO stg.ref_region VALUES (?, ?)", list(REGION.items()))


def load_batch(con, start, end, label):
    """LOAD one batch: dimensions first (new members get surrogate keys), then fact via dimension lookup."""
    con.execute(f"CREATE OR REPLACE TEMP TABLE batch AS SELECT * FROM stg.clean_sales WHERE invoice_ts >= TIMESTAMP '{start}' AND invoice_ts < TIMESTAMP '{end}'")
    con.execute("""
        INSERT INTO dw.dim_country
        SELECT nextval('dw.seq_country'), b.country, coalesce(r.region, 'Lainnya')
        FROM (SELECT DISTINCT country FROM batch) b LEFT JOIN stg.ref_region r USING (country)
        WHERE b.country NOT IN (SELECT country FROM dw.dim_country);
    """)
    con.execute(f"""
        INSERT INTO dw.dim_product
        SELECT nextval('dw.seq_product'), p.stock_code, coalesce(d.description, 'TANPA DESKRIPSI'), NULL, p.is_non_product, p.first_sold
        FROM (SELECT stock_code, bool_or(is_non_product) is_non_product, min(invoice_ts)::DATE first_sold
              FROM batch GROUP BY 1) p
        LEFT JOIN stg.product_desc d USING (stock_code)
        WHERE p.stock_code NOT IN (SELECT stock_code FROM dw.dim_product);
        UPDATE dw.dim_product SET category = {category_case()} WHERE category IS NULL;
    """)
    con.execute("""
        INSERT INTO dw.dim_customer
        SELECT nextval('dw.seq_customer'), c.customer_id, c.home_country, c.first_purchase
        FROM (SELECT customer_id, mode(country) home_country, min(invoice_ts)::DATE first_purchase
              FROM batch WHERE customer_id IS NOT NULL GROUP BY 1) c
        WHERE c.customer_id NOT IN (SELECT customer_id FROM dw.dim_customer);
    """)
    n = con.execute("""
        INSERT INTO dw.fact_sales
        SELECT CAST(strftime(b.invoice_ts, '%Y%m%d') AS INT), coalesce(c.customer_sk, 0), p.product_sk, k.country_sk,
               b.invoice, b.invoice_ts, b.quantity, b.price, round(b.quantity * b.price, 2), b.is_cancelled
        FROM batch b
        JOIN dw.dim_product p USING (stock_code)
        JOIN dw.dim_country k USING (country)
        LEFT JOIN dw.dim_customer c ON c.customer_id = b.customer_id
    """).fetchall()[0][0]
    log(con, "load", label, n, "fact_sales")


def main():
    t0 = time.time()
    if not RAW.exists():
        sys.exit(f"Dataset tidak ditemukan: {RAW}. Jalankan dulu: python etl/download_data.py")
    DB.unlink(missing_ok=True)
    con = duckdb.connect(str(DB))
    # Keep laptops/WSL safe: fixed RAM cap + few threads; DuckDB spills the rest to disk.
    con.execute("SET memory_limit = '1GB'")
    con.execute("SET threads = 2")
    con.execute(f"SET temp_directory = '{(ROOT / 'data' / 'tmp').as_posix()}'")
    extract(con)
    profile(con, "stg.raw_sales", "sebelum")
    transform(con)
    create_dw(con)
    # Initial load: full history up to end of 2010
    load_batch(con, "2009-12-01", "2011-01-01", "initial 2009-12..2010-12")
    # Incremental loads: one batch per month of 2011 (CDC by invoice timestamp)
    for m in range(1, 13):
        end = f"2012-01-01" if m == 12 else f"2011-{m + 1:02d}-01"
        load_batch(con, f"2011-{m:02d}-01", end, f"incremental 2011-{m:02d}")
    # Referential integrity check (relationship discovery): orphan facts
    orphans = con.execute("""SELECT count(*) FROM dw.fact_sales f
        LEFT JOIN dw.dim_product p USING (product_sk) LEFT JOIN dw.dim_date d USING (date_key)
        WHERE p.product_sk IS NULL OR d.date_key IS NULL""").fetchall()[0][0]
    log(con, "check", "orphan facts", orphans, "harus 0")
    con.close()
    print(f"ETL selesai dalam {time.time() - t0:.1f} detik -> {DB}")


if __name__ == "__main__":
    main()
