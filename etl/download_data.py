"""Download Online Retail II to data/raw/online_retail_ii.csv.

Source 1 (official): UCI ML Repository, dataset 502 (Excel, 2 sheets).
Source 2 (fallback mirror): GitHub release CSV of the same data (verified: 1,067,371 rows).
"""
import io
import urllib.request
import zipfile
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "raw" / "online_retail_ii.csv"
UCI = "https://archive.ics.uci.edu/static/public/502/online+retail+ii.zip"
MIRROR = "https://github.com/Palakshchat15/retail-churn-analytics/releases/download/data-v1/online_retail_ii.csv"
EXPECTED_ROWS = 1_067_371


def from_uci():
    print("Mengunduh dari UCI ...")
    raw = urllib.request.urlopen(UCI, timeout=120).read()
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        xlsx = next(n for n in z.namelist() if n.endswith(".xlsx"))
        print("Membaca Excel (bisa 2-4 menit) ...")
        sheets = pd.read_excel(z.open(xlsx), sheet_name=None, dtype={"Invoice": str, "StockCode": str})
    df = pd.concat([d.assign(source_sheet=name) for name, d in sheets.items()], ignore_index=True)
    df.to_csv(OUT, index=False)


def from_mirror():
    print("Mengunduh dari mirror GitHub ...")
    urllib.request.urlretrieve(MIRROR, OUT)


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if OUT.exists():
        print(f"Sudah ada: {OUT}")
    else:
        try:
            from_uci()
        except Exception as e:
            print(f"UCI gagal ({e}); pakai mirror.")
            from_mirror()
    n = sum(1 for _ in open(OUT, encoding="utf-8", errors="ignore")) - 1
    print(f"{n:,} baris ({'OK' if n >= EXPECTED_ROWS else 'PERIKSA: harusnya ' + format(EXPECTED_ROWS, ',')})")


if __name__ == "__main__":
    main()
