import json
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
    SELECT id, numero, cliente_id, cliente_nome, data_pedido, valor_total, status, vendedor, origem,
           estoque_lancado, contas_lancadas, tiny_id, contato_id, LEFT(detalhes, 400)
    FROM pedidos_venda WHERE id=29815
    """
)
print(cur.fetchone())
cur.execute("SELECT status, COUNT(*) FROM pedidos_venda GROUP BY status ORDER BY COUNT(*) DESC LIMIT 12")
print("status", cur.fetchall())
cur.execute("SHOW COLUMNS FROM clientes")
print("clientes", [r[0] for r in cur.fetchall()])
cur.execute("SELECT id, nome, tiny_id FROM clientes ORDER BY id DESC LIMIT 1")
print("cliente sample cols check")
conn.close()
