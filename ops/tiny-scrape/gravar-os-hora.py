"""Grava na OS a hora prevista lida do Tiny."""
import json
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
FONTE = ROOT / "docs" / "tiny-fonte" / "ordem-servicos" / "OS-HORAS.json"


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
        autocommit=False,
    )


def hora(valor):
    texto = str(valor or "").strip()
    if len(texto) >= 5 and texto[2] == ":":
        return texto[:5]
    return texto


def main():
    doc = json.loads(FONTE.read_text(encoding="utf-8"))
    conn = conectar()
    cur = conn.cursor()
    atualizados = 0
    com_hora = 0
    for item in doc.get("itens") or []:
        previsto = hora(item.get("hora"))
        if not previsto:
            continue
        cur.execute(
            "SELECT id, detalhes FROM ordens_servico WHERE numero=%s",
            (item["numero"],),
        )
        row = cur.fetchone()
        if not row:
            continue
        oid, detalhes = row
        extra = json.loads(detalhes or "{}")
        extra["hora"] = previsto
        cur.execute(
            "UPDATE ordens_servico SET detalhes=%s WHERE id=%s",
            (json.dumps(extra, ensure_ascii=False), oid),
        )
        atualizados += 1
        com_hora += 1
    conn.commit()
    cur.execute(
        """
        SELECT COUNT(*) FROM ordens_servico
        WHERE detalhes IS NOT NULL
          AND JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.hora')) IS NOT NULL
          AND JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.hora')) <> ''
        """
    )
    print("atualizados", atualizados, "com_hora", cur.fetchone()[0])
    cur.execute(
        "SELECT numero, JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.hora')) FROM ordens_servico WHERE numero IN (698, 706, 722, 723, 724) ORDER BY numero"
    )
    for numero, valor in cur.fetchall():
        print(numero, valor or "")
    conn.close()


if __name__ == "__main__":
    main()
