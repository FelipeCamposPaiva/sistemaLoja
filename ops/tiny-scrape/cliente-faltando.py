import json
import pymysql
from pathlib import Path

root = Path(r"C:\Projetos\ERP-TemDeTudo")
vendas = json.loads((root / "docs/tiny-fonte/VENDAS-OS-FALTANDO.json").read_text(encoding="utf-8"))["itens"]
cfg = {}
for line in (root / "backend/config/local.properties").read_text(encoding="cp1252").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()
conn = pymysql.connect(host="127.0.0.1", user=cfg["DB_USERNAME"], password=cfg["DB_PASSWORD"], database="temdetudo_db", charset="utf8mb4")
cur = conn.cursor()
for v in vendas:
    cur.execute("SELECT id, nome FROM clientes WHERE tiny_id=%s LIMIT 2", (v["contatoOlistId"],))
    por_tiny = cur.fetchall()
    cur.execute("SELECT id, nome FROM clientes WHERE nome=%s LIMIT 2", (v["cliente"],))
    por_nome = cur.fetchall()
    if not por_tiny:
        print("sem tiny", v["numero"], v["contatoOlistId"], v["cliente"], "nome", por_nome)
print("ok")
conn.close()
