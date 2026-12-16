"""Grava nos pedidos novos só as linhas de item com unidade UN."""
import json
import pymysql
from pathlib import Path

ROOT = Path(r"C:\Projetos\ERP-TemDeTudo")
doc = json.loads((ROOT / "docs/tiny-fonte/VENDAS-OS-ITENS.json").read_text(encoding="utf-8"))
cfg = {}
for line in (ROOT / "backend/config/local.properties").read_text(encoding="cp1252").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()

conn = pymysql.connect(host="127.0.0.1", user=cfg["DB_USERNAME"], password=cfg["DB_PASSWORD"], database="temdetudo_db", charset="utf8mb4")
cur = conn.cursor()
atualizados = 0
vazios = []
for venda in doc["itens"]:
    itens = []
    for item in venda.get("itens") or []:
        celulas = item.get("celulas") or []
        if "UN" not in celulas:
            continue
        itens.append({
            "sku": item.get("sku") or "",
            "descricao": item.get("descricao") or "",
            "quantidade": item.get("quantidade") or 0,
            "desconto": item.get("desconto") or 0,
            "valorUnitario": item.get("valorUnitario") or 0,
        })
    if not itens:
        vazios.append(venda["numero"])
        continue
    cur.execute(
        "SELECT id, detalhes FROM pedidos_venda WHERE JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId'))=%s",
        (venda["olistId"],),
    )
    row = cur.fetchone()
    if not row:
        vazios.append(venda["numero"])
        continue
    extra = json.loads(row[1] or "{}")
    extra["itens"] = itens
    cur.execute("UPDATE pedidos_venda SET detalhes=%s WHERE id=%s", (json.dumps(extra, ensure_ascii=False), row[0]))
    atualizados += 1
    print(venda["numero"], len(itens), itens[0]["descricao"][:40], itens[0]["valorUnitario"])
conn.commit()
print("atualizados", atualizados, "vazios", vazios)
conn.close()
