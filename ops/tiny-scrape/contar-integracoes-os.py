import json
from collections import Counter
from pathlib import Path

itens = json.loads(Path(r"C:\Projetos\ERP-TemDeTudo\docs\tiny-fonte\OS-TINY.json").read_text(encoding="utf-8"))["itens"]
c = Counter()
env = []
for r in itens:
    t = r.get("integracoes") or ""
    c[t] += 1
    if "Enviado" in t or "envelope" in t.lower() or "Acessado" in t:
        env.append((r.get("numero"), t))
print("padroes", len(c))
for texto, n in c.most_common(12):
    print(n, texto[:180])
print("envelope", len(env))
print("amostra", env[:5])
print("os722", next((r.get("integracoes") for r in itens if r.get("numero") == "722"), ""))
