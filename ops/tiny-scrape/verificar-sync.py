import json
import pymysql
from pathlib import Path

cfg = {}
for line in Path(r"C:\Projetos\ERP-TemDeTudo\backend\config\local.properties").read_text(encoding="cp1252").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()

conn = pymysql.connect(
    host="127.0.0.1",
    user=cfg["DB_USERNAME"],
    password=cfg["DB_PASSWORD"],
    database="temdetudo_db",
    charset="utf8mb4",
)
cur = conn.cursor()
for oid in ("964570428", "964553650", "964517774"):
    cur.execute("SELECT id, numero FROM pedidos_venda WHERE detalhes LIKE %s", (f"%{oid}%",))
    print(oid, cur.fetchall())
cur.execute("SELECT COUNT(*) FROM pedidos_venda WHERE detalhes LIKE %s", ('%"olistId"%',))
print("com olistId", cur.fetchone()[0])
conn.close()
