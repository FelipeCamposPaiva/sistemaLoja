"""Cruza ids de venda das OS com pedidos_venda.detalhes.olistId."""
import json
import pymysql
from pathlib import Path

ROOT = Path(r"C:\Projetos\ERP-TemDeTudo")
doc = json.loads((ROOT / "docs" / "tiny-fonte" / "OS-TINY.json").read_text(encoding="utf-8"))
itens = doc["itens"]
datas = sorted({r.get("data") or "" for r in itens})
print("datas distintas", len(datas), "min", datas[0] if datas else "", "max", datas[-1] if datas else "")
meses = {}
for r in itens:
    d = r.get("data") or ""
    chave = d[3:] if len(d) == 10 else d
    meses[chave] = meses.get(chave, 0) + 1
print("por mes", meses)

cfg = {}
for line in (ROOT / "backend" / "config" / "local.properties").read_text(encoding="cp1252").splitlines():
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
cur.execute(
    """
    SELECT id, numero, JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId'))
    FROM pedidos_venda
    WHERE detalhes IS NOT NULL AND JSON_EXTRACT(detalhes, '$.olistId') IS NOT NULL
    """
)
por_olist = {}
for pid, numero, oid in cur.fetchall():
    if oid:
        por_olist[str(oid)] = (pid, numero)

casadas = 0
faltando = []
for r in itens:
    vid = str(r.get("vendaTinyId") or "")
    if not vid:
        continue
    if vid in por_olist:
        casadas += 1
    else:
        faltando.append((r.get("numero"), vid, r.get("data"), r.get("cliente")))

print("casadas", casadas, "faltando", len(faltando))
print("faltando amostra", faltando[:15])
print("faltando ids", [f[1] for f in faltando])
conn.close()
