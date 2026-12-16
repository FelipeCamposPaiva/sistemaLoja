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
cur.execute("SHOW COLUMNS FROM pedidos_venda")
for row in cur.fetchall():
    print(row[0], row[1], row[2], row[3])
cur.execute(
    "SELECT id, numero, cliente_id, cliente_nome, valor, status, data_pedido, tiny_id, origem FROM pedidos_venda ORDER BY id DESC LIMIT 1"
)
print("sample", cur.fetchone())
conn.close()
