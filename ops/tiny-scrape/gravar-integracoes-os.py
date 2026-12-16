"""Guarda na OS o texto do selo de contas e do envelope, sem mexer no vínculo da venda."""
import json
import pymysql
from pathlib import Path

ROOT = Path(r"C:\Projetos\ERP-TemDeTudo")
itens = json.loads((ROOT / "docs/tiny-fonte/OS-TINY.json").read_text(encoding="utf-8"))["itens"]
cfg = {}
for line in (ROOT / "backend/config/local.properties").read_text(encoding="cp1252").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()

conn = pymysql.connect(host="127.0.0.1", user=cfg["DB_USERNAME"], password=cfg["DB_PASSWORD"], database="temdetudo_db", charset="utf8mb4")
cur = conn.cursor()
cur.execute("SELECT id, numero, detalhes FROM ordens_servico")
por_olist = {}
por_numero = {}
atuais = {}
for oid, numero, detalhes in cur.fetchall():
    atuais[oid] = detalhes or ""
    try:
        extra = json.loads(detalhes) if detalhes else {}
    except json.JSONDecodeError:
        extra = {}
    if extra.get("olistId"):
        por_olist[str(extra["olistId"])] = oid
    if numero is not None:
        por_numero[int(numero)] = oid

atualizados = 0
emails = 0
for row in itens:
    os_id = por_olist.get(str(row.get("olistId")))
    if not os_id and str(row.get("numero") or "").isdigit():
        os_id = por_numero.get(int(row["numero"]))
    if not os_id:
        continue
    try:
        extra = json.loads(atuais.get(os_id) or "{}")
    except json.JSONDecodeError:
        extra = {}
    extra["contasLancadas"] = bool(row.get("contasLancadas"))
    extra["contasLancadasVenda"] = bool(row.get("contasLancadasVenda"))
    extra["emailTitulo"] = row.get("emailTitulo") or ""
    if extra["emailTitulo"]:
        emails += 1
    cur.execute("UPDATE ordens_servico SET detalhes=%s WHERE id=%s", (json.dumps(extra, ensure_ascii=False), os_id))
    atualizados += 1
conn.commit()
print("atualizados", atualizados, "email", emails)
conn.close()
