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
    "SELECT numero, detalhes FROM pedidos_venda WHERE numero IN ('30689','30203','30617')"
)
for numero, detalhes in cur.fetchall():
    extra = json.loads(detalhes)
    itens = extra.get("itens") or []
    print(numero, extra.get("olistId"), len(itens), itens[0]["descricao"] if itens else "")
conn.close()
