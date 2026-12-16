import json
from pathlib import Path

root = Path(r"C:\Projetos\ERP-TemDeTudo\docs\tiny-fonte")
vendas = {v["olistId"]: v for v in json.loads((root / "VENDAS-OS-FALTANDO.json").read_text(encoding="utf-8"))["itens"]}
itens = json.loads((root / "VENDAS-OS-ITENS.json").read_text(encoding="utf-8"))["itens"]
for venda in itens:
    linhas = [i for i in venda["itens"] if "UN" in (i.get("celulas") or [])]
    soma = round(sum((i.get("quantidade") or 0) * (i.get("valorUnitario") or 0) for i in linhas), 2)
    esperado = round(float(vendas[venda["olistId"]]["valor"]), 2)
    marca = "OK" if abs(soma - esperado) < 0.02 else "DIFF"
    print(marca, venda["numero"], "itens", len(linhas), "soma", soma, "venda", esperado, (linhas[0]["descricao"][:36] if linhas else ""))
