"""Confere se os ids de venda do Tiny existem nos pedidos locais."""
import json
import pymysql
from pathlib import Path

cfg = {}
for line in Path(r"C:\Projetos\ERP-TemDeTudo\backend\config\local.properties").read_text(encoding="cp1252").splitlines():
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
cur.execute("SELECT COUNT(*) FROM pedidos_venda")
print("pedidos", cur.fetchone()[0])
cur.execute("SELECT MAX(numero), MIN(numero) FROM pedidos_venda")
print("numero min/max", cur.fetchone())
cur.execute(
    "SELECT id, numero, detalhes FROM pedidos_venda WHERE detalhes IS NOT NULL ORDER BY id DESC LIMIT 3"
)
for pid, numero, detalhes in cur.fetchall():
    extra = {}
    try:
        extra = json.loads(detalhes) if detalhes else {}
    except json.JSONDecodeError:
        extra = {"_raw": (detalhes or "")[:180]}
    print("recente", pid, numero, "olistId", extra.get("olistId"), "keys", sorted(extra)[:12] if isinstance(extra, dict) else type(extra))

for oid in ("964570428", "964553650", "964517774", "963993050"):
    cur.execute(
        "SELECT id, numero FROM pedidos_venda WHERE detalhes LIKE %s LIMIT 3",
        (f"%{oid}%",),
    )
    print("like", oid, cur.fetchall())
    cur.execute(
        "SELECT id, numero FROM pedidos_venda WHERE JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId')) = %s LIMIT 3",
        (oid,),
    )
    print("json", oid, cur.fetchall())

cur.execute(
    """
    SELECT JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId')) AS oid
    FROM pedidos_venda
    WHERE detalhes IS NOT NULL AND JSON_EXTRACT(detalhes, '$.olistId') IS NOT NULL
    ORDER BY CAST(JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId')) AS UNSIGNED) DESC
    LIMIT 5
    """
)
print("maiores olistId", cur.fetchall())
conn.close()
