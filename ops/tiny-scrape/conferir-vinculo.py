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
cur.execute("SELECT COUNT(*) FROM ordens_servico")
print("os", cur.fetchone()[0])
cur.execute(
    """
    SELECT COUNT(*) FROM ordens_servico
    WHERE JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.pedidoNumero')) IS NOT NULL
      AND JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.pedidoNumero')) <> ''
    """
)
print("com pedido", cur.fetchone()[0])
for numero in (724, 722, 1):
    cur.execute("SELECT id, numero, detalhes FROM ordens_servico WHERE numero=%s", (numero,))
    row = cur.fetchone()
    extra = json.loads(row[2]) if row and row[2] else {}
    print("os", numero, "pedido", extra.get("pedidoNumero"), "venda", extra.get("vendaTinyId"), "id", extra.get("pedidoVendaId"))
cur.execute("SELECT id, numero, cliente_nome, valor_total, status FROM pedidos_venda WHERE numero IN ('30689','30617','30082')")
print("vendas", cur.fetchall())
cur.execute(
    """
    SELECT COUNT(*) FROM ordens_servico o
    JOIN pedidos_venda p ON p.numero = JSON_UNQUOTE(JSON_EXTRACT(o.detalhes, '$.pedidoNumero'))
    WHERE JSON_UNQUOTE(JSON_EXTRACT(p.detalhes, '$.olistId')) = JSON_UNQUOTE(JSON_EXTRACT(o.detalhes, '$.vendaTinyId'))
    """
)
print("pares conferidos", cur.fetchone()[0])
conn.close()
