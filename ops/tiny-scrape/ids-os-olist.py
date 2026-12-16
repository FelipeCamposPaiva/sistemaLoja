"""Exporta número e id Tiny das OS para a busca da descrição."""
import json
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
OUT = ROOT / "docs" / "tiny-fonte" / "ordem-servicos" / "OS-OLIST-IDS.json"


def conectar():
    cfg = {}
    for line in PROPS.read_text(encoding="cp1252").splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()
    return pymysql.connect(
        host="127.0.0.1",
        user=cfg["DB_USERNAME"],
        password=cfg["DB_PASSWORD"],
        database="temdetudo_db",
        charset="utf8mb4",
    )


def main():
    conn = conectar()
    cur = conn.cursor()
    cur.execute("SELECT numero, detalhes FROM ordens_servico ORDER BY numero")
    saida = []
    for numero, detalhes in cur.fetchall():
        extra = json.loads(detalhes or "{}")
        olist = str(extra.get("olistId") or "").strip()
        if numero is None or not olist:
            continue
        saida.append({"numero": int(numero), "olistId": olist})
    OUT.write_text(json.dumps(saida, ensure_ascii=False), encoding="utf-8")
    print(len(saida))
    conn.close()


if __name__ == "__main__":
    main()
