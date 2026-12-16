import pymysql
from pathlib import Path

cfg = {}
for line in Path(r"C:\Projetos\ERP-TemDeTudo\backend\config\local.properties").read_text(encoding="cp1252").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()
conn = pymysql.connect(host="127.0.0.1", user=cfg["DB_USERNAME"], password=cfg["DB_PASSWORD"], database="temdetudo_db", charset="utf8mb4")
cur = conn.cursor()
cur.execute(
    """
    SELECT COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA='temdetudo_db' AND TABLE_NAME='pedidos_venda' AND REFERENCED_TABLE_NAME IS NOT NULL
    """
)
print(cur.fetchall())
cur.execute("SELECT id, nome, tiny_id FROM clientes WHERE tiny_id IN (757428462, 765869138)")
print("clientes", cur.fetchall())
conn.close()
