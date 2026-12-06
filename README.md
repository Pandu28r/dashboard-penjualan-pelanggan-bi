# Dashboard Penjualan & Pelanggan: Tugas Akhir Business Intelligence

Proyek ini adalah solusi Business Intelligence lengkap untuk sebuah toko online perlengkapan hadiah di Inggris. Datanya adalah **Online Retail II** dari UCI: 1.067.371 transaksi dari Desember 2009 sampai 9 Desember 2011, dalam poundsterling (£).

Studi kasusnya adalah target menaikkan penjualan dan retensi pelanggan sebesar 10% pada 2011 dibanding 2010. Perbandingan selalu memakai periode Januari–November, karena data Desember 2011 hanya sampai tanggal 9.

Hasil akhirnya adalah **dashboard satu file HTML** untuk pemilik dan manajer non-IT. Dashboard ini berbahasa Indonesia sehari-hari dan bisa dibuka dengan klik dua kali, tanpa internet dan tanpa instalasi.

## Isi dashboard

| Halaman | Isi |
| --- | --- |
| Ringkasan | Kesimpulan apakah target tercapai, Rapor target 2011 (6 indikator), tren penjualan bulanan, dan tiga hal yang perlu dikerjakan minggu ini |
| Penjualan | Filter wilayah dan kategori, tren bulanan 2011 vs 2010, porsi kategori, 10 produk terlaris, 10 negara pembeli terbesar di luar Inggris |
| Pelanggan | Daftar pelanggan bernilai yang perlu dihubungi (bisa diunduh sebagai CSV), lima kelompok pelanggan, dan berapa dari 100 pelanggan yang kembali belanja tiap kuartal |
| Paket produk | Pasangan produk yang sering dibeli bersama ("8 dari 10 pembeli A juga membeli B"), dengan pencarian produk |

## Langsung melihat hasil

Buka `dashboard_penjualan.html` di browser (Chrome, Edge, atau Firefox). Tidak ada yang perlu dipasang.

## Alur data

```
data/raw/online_retail_ii.csv               dataset mentah (diunduh otomatis)
  → etl/run_etl.py                          DuckDB: staging (stg) → star schema Kimball (dw)
  → analytics/run_analytics.py              mart: KPI, RFM, K-Means, Apriori, model churn, tren
  → dashboard/build_dashboard.py            agregat → dashboard/web/src/data.json
  → dashboard/web (React + Vite + Recharts) → dashboard_penjualan.html (satu file, offline)
```

Database hasil ETL tersimpan di `data/retail_bi.duckdb` dan tidak ikut di repo, karena dibuat ulang oleh pipeline.

## Struktur folder

| Folder / file | Fungsi |
| --- | --- |
| `etl/` | Unduh dataset, profiling, pembersihan, dan pemuatan ke data warehouse |
| `analytics/` | Analisis pelanggan dan data mining |
| `dashboard/build_dashboard.py` | Menyiapkan data dashboard dan mem-build versi React |
| `dashboard/web/` | Kode sumber dashboard (React 19, Tailwind CSS 4, Recharts) |
| `dashboard/dashboard_lama.html` | Versi Plotly sebelumnya (cadangan) |
| `app/app.py` | Dashboard teknis 8 halaman (Plotly Dash) untuk analis |
| `run_all.py` | Menjalankan seluruh pipeline dengan satu perintah |

## Menjalankan ulang dari awal

Yang dibutuhkan:
- **Python 3.11 atau lebih baru**;
- **Node.js 20.19 atau lebih baru** (untuk mem-build dashboard);
- koneksi internet saat pertama kali, untuk mengunduh dataset (±110 MB).

### Windows (PowerShell)

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run_all.py
```

### Linux / macOS

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python run_all.py
```

`run_all.py` menjalankan empat langkah berurutan:
1. Mengunduh dataset ke `data/raw/` (dari UCI, dengan cadangan mirror GitHub).
2. Menjalankan ETL.
3. Menjalankan analitik.
4. Membangun `dashboard_penjualan.html`. Langkah ini menjalankan `npm ci` dan `npm run build` secara otomatis. Kalau Node.js tidak terpasang, langkah ini dilewati dan file dashboard yang sudah ada tetap dipakai.

Setelah dataset terunduh, seluruh proses selesai dalam waktu kurang dari satu menit, dengan pemakaian RAM di bawah 1 GB.

### Perintah tambahan

```bash
# Mengembangkan tampilan dashboard dengan hot reload
cd dashboard/web
npm install
npm run dev

# Dashboard teknis untuk analis di http://127.0.0.1:8050
python app/app.py
```

## Angka kunci (untuk cek konsistensi)

| Ukuran | Nilai |
| --- | --- |
| Baris mentah | 1.067.371 |
| Baris fakta setelah dibersihkan | 1.027.004 |
| Penjualan Jan–Nov 2011 | £8.568.706 (naik 1,4% dari 2010) |
| Pelanggan yang dianalisis | 5.837 (22% pelanggan menghasilkan 69% penjualan) |
| Aturan asosiasi produk | 627 |
| Model prediksi pelanggan berhenti | Logistic Regression, F1 0,749 |

## Sumber data

Chen, D. (2019). *Online Retail II* [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C5CG6D
