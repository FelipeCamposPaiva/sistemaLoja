import json
from pathlib import Path

doc = json.loads(Path(r"C:\Projetos\ERP-TemDeTudo\docs\tiny-fonte\OS-TINY.json").read_text(encoding="utf-8"))
itens = doc["itens"]
com_v = [r for r in itens if r.get("vendaTinyId")]
origem = [r for r in itens if r.get("origemVenda")]
print("total", doc.get("total"), "filtro", doc.get("filtro"))
print("origemVenda", len(origem), "com vendaTinyId", len(com_v))
print("sem id", sum(1 for r in origem if not r.get("vendaTinyId")))
ids = sorted({r["vendaTinyId"] for r in com_v})
print("vendas unicas", len(ids))
print("min", ids[0] if ids else "", "max", ids[-1] if ids else "")
print("amostra", [(r.get("numero"), r.get("olistId"), r.get("vendaTinyId")) for r in itens[:5]])
print("maior que 963993050", sum(1 for i in ids if int(i) > 963993050))
print("ate 963993050", sum(1 for i in ids if int(i) <= 963993050))
