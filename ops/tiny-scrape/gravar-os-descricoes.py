"""Grava na OS a descrição, observações e itens lidos do Tiny."""
import json
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
FONTE = ROOT / "docs" / "tiny-fonte" / "ordem-servicos" / "OS-DESCRICOES.json"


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


def texto(valor):
    return str(valor or "").replace("\r\n", "\n").strip()


def main():
    doc = json.loads(FONTE.read_text(encoding="utf-8"))
    conn = conectar()
    cur = conn.cursor()
    atualizados = 0
    for item in doc.get("itens") or []:
        cur.execute(
            "SELECT id, descricao, observacoes, detalhes FROM ordens_servico WHERE numero=%s",
            (item["numero"],),
        )
        row = cur.fetchone()
        if not row:
            continue
        oid, descricao_atual, observacoes_atual, detalhes = row
        extra = json.loads(detalhes or "{}")
        descricao = texto(item.get("descricao"))
        previsto = texto(item.get("hora"))
        if previsto:
            extra["hora"] = previsto[:5] if len(previsto) >= 5 and previsto[2] == ":" else previsto
        consideracoes = texto(item.get("consideracoes"))
        observacoes = texto(item.get("observacoes"))
        internas = texto(item.get("observacoesInternas"))
        if descricao:
            descricao_nova = descricao
        else:
            descricao_nova = descricao_atual
        if observacoes and not texto(observacoes_atual):
            observacoes_nova = item.get("observacoes") or ""
        else:
            observacoes_nova = observacoes_atual
        if consideracoes:
            extra["consideracoes"] = item.get("consideracoes") or ""
        if internas:
            extra["observacoesInternas"] = item.get("observacoesInternas") or ""
        if item.get("itens"):
            extra["itens"] = item["itens"]
        cur.execute(
            "UPDATE ordens_servico SET descricao=%s, observacoes=%s, detalhes=%s WHERE id=%s",
            (descricao_nova, observacoes_nova, json.dumps(extra, ensure_ascii=False), oid),
        )
        atualizados += 1
    conn.commit()
    cur.execute(
        "SELECT COUNT(*) FROM ordens_servico WHERE descricao IS NOT NULL AND descricao<>''"
    )
    print("atualizados", atualizados, "com_descricao", cur.fetchone()[0])
    conn.close()


if __name__ == "__main__":
    main()
