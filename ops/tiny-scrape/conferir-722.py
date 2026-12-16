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
cur.execute("SELECT detalhes FROM ordens_servico WHERE numero=722")
extra = json.loads(cur.fetchone()[0])
print(extra.get("pedidoNumero"), extra.get("vendaTinyId"), extra.get("contasLancadasVenda"), repr(extra.get("emailTitulo")))
cur.execute(
    "SELECT COUNT(*) FROM ordens_servico WHERE JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.pedidoNumero')) NOT IN ('', 'null') AND JSON_EXTRACT(detalhes, '$.pedidoNumero') IS NOT NULL"
)
print("vinculos", cur.fetchone()[0])
conn.close()
