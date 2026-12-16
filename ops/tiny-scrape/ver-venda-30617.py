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
    "SELECT id, numero, cliente_nome, vendedor, status, valor_total, data_pedido, estoque_lancado, contas_lancadas, detalhes FROM pedidos_venda WHERE numero=%s",
    ("30617",),
)
row = cur.fetchone()
print("pedido", row[:9] if row else None)
if row:
    extra = json.loads(row[9] or "{}")
    print("olist", extra.get("olistId"), "pag", extra.get("formaPagamento"), extra.get("pagamento"), "itens", extra.get("itens"))
cur.execute(
    "SELECT numero, JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.integracoes')), JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.pedidoNumero')) FROM ordens_servico WHERE numero IN (722, 724)"
)
print("os", cur.fetchall())
conn.close()
