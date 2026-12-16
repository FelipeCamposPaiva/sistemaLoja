import pymysql
from pathlib import Path

cfg = {}
for line in Path(r"C:\Projetos\ERP-TemDeTudo\backend\config\local.properties").read_text(encoding="cp1252").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()
conn = pymysql.connect(host="127.0.0.1", user=cfg["DB_USERNAME"], password=cfg["DB_PASSWORD"], database="temdetudo_db", charset="utf8mb4")
cur = conn.cursor()
cur.execute("SELECT COUNT(*) FROM ordens_servico")
print("total", cur.fetchone()[0])
cur.execute("SELECT COUNT(*) FROM ordens_servico WHERE data_abertura >= '2026-12-01' AND data_abertura < '2027-01-01'")
print("dez", cur.fetchone()[0])
cur.execute("SELECT COUNT(*) FROM ordens_servico WHERE data_abertura >= '2026-11-01' AND data_abertura < '2026-12-01'")
print("nov", cur.fetchone()[0])
conn.close()
