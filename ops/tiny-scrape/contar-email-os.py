import json
from pathlib import Path

itens = json.loads(Path(r"C:\Projetos\ERP-TemDeTudo\docs\tiny-fonte\OS-TINY.json").read_text(encoding="utf-8"))["itens"]
print("total", len(itens), "venda", sum(1 for r in itens if r.get("vendaTinyId")))
print("contas venda", sum(1 for r in itens if r.get("contasLancadasVenda")), "contas", sum(1 for r in itens if r.get("contasLancadas")))
emails = [r for r in itens if r.get("emailTitulo")]
print("email", len(emails))
for r in emails[:8]:
    print(r.get("numero"), repr(r.get("emailTitulo")))
print("722", repr(next((r.get("emailTitulo") for r in itens if r.get("numero") == "722"), None)))
print("724", repr(next((r.get("emailTitulo") for r in itens if r.get("numero") == "724"), None)))
