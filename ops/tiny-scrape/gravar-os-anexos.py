"""Grava na OS os anexos baixados do Tiny."""
import json
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
FONTE = ROOT / "docs" / "tiny-fonte" / "ordem-servicos" / "OS-ANEXOS.json"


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


def main():
    doc = json.loads(FONTE.read_text(encoding="utf-8"))
    conn = conectar()
    cur = conn.cursor()
    atualizados = 0
    for item in doc.get("itens") or []:
        anexos = [
            {"nome": anexo.get("nome") or "", "dataUrl": anexo.get("dataUrl") or ""}
            for anexo in item.get("anexos") or []
            if anexo.get("dataUrl")
        ]
        if not anexos:
            continue
        cur.execute("SELECT id, detalhes FROM ordens_servico WHERE numero=%s", (item["numero"],))
        row = cur.fetchone()
        if not row:
            continue
        extra = json.loads(row[1] or "{}")
        extra["anexos"] = anexos
        cur.execute(
            "UPDATE ordens_servico SET detalhes=%s WHERE id=%s",
            (json.dumps(extra, ensure_ascii=False), row[0]),
        )
        atualizados += 1
    conn.commit()
    cur.execute("SELECT COUNT(*) FROM ordens_servico WHERE JSON_LENGTH(JSON_EXTRACT(detalhes,'$.anexos'))>0")
    print("atualizados", atualizados, "com_anexo", cur.fetchone()[0])
    conn.close()


if __name__ == "__main__":
    main()
