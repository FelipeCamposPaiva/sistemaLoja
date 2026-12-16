import pymysql
from pathlib import Path

cfg = {}
for line in Path(r"C:\Projetos\ERP-TemDeTudo\backend\config\local.properties").read_text(encoding="cp1252").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()
conn = pymysql.connect(host="127.0.0.1", user=cfg["DB_USERNAME"], password=cfg["DB_PASSWORD"], database="temdetudo_db", charset="utf8mb4")
cur = conn.cursor()
cur.execute("SELECT id, nome, tiny_id, contato_id FROM clientes WHERE tiny_id=%s OR contato_id=%s OR nome=%s LIMIT 5", (757428462, 757428462, "ELEN LACERDA CLARO"))
print("cliente", cur.fetchall())
cur.execute("SHOW COLUMNS FROM contatos")
print("contatos", [r[0] for r in cur.fetchall()][:20])
cur.execute("SELECT id, nome, tiny_id FROM contatos WHERE tiny_id=%s OR nome=%s LIMIT 5", (757428462, "ELEN LACERDA CLARO"))
print("contato", cur.fetchall())
cur.execute("SELECT COUNT(*) FROM pedidos_venda WHERE numero=%s", ("30689",))
print("numero 30689", cur.fetchone())
cur.execute("SELECT MAX(CAST(numero AS UNSIGNED)) FROM pedidos_venda WHERE numero REGEXP '^[0-9]+$'")
print("max numero", cur.fetchone())
conn.close()
