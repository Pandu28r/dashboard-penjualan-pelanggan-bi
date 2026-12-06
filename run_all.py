"""One command: download -> ETL -> analytics -> build business dashboard (dashboard_penjualan.html)."""
import subprocess
import sys

print("Pipeline: unduh data -> ETL -> analitik -> dashboard", flush=True)

for step in ["etl/download_data.py", "etl/run_etl.py", "analytics/run_analytics.py", "dashboard/build_dashboard.py"]:
    print(f"\n=== {step} ===")
    subprocess.run([sys.executable, "-u", step], check=True)
print("\nSelesai. Buka dashboard_penjualan.html di browser (versi bisnis).\n"
      "Cadangan versi Plotly: dashboard/dashboard_lama.html. Versi teknis: python app/app.py")
