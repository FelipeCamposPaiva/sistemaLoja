# Reconcilia temdetudo_db vs metas Tiny (docs/tiny-fonte/volumes.json)
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = Path(os.environ.get("ERP_DB_PROPS", ROOT / "backend" / "config" / "local.properties"))
VOLUMES = ROOT / "docs" / "tiny-fonte" / "volumes.json"
OUT = ROOT / "docs" / "tiny-fonte" / "RECONCILIACAO.json"


def _ler_texto(caminho: Path) -> str:
    bruto = caminho.read_bytes()
    for enc in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            return bruto.decode(enc)
        except UnicodeDecodeError:
            continue
    return bruto.decode("utf-8", errors="replace")


def props_db():
    dados = {}
    for linha in _ler_texto(PROPS).splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        k, v = linha.split("=", 1)
        dados[k.strip()] = v.strip()
    return dados


def count(cur, sql: str) -> int:
    cur.execute(sql)
    return int(cur.fetchone()[0])


def main():
    volumes = json.loads(VOLUMES.read_text(encoding="utf-8")) if VOLUMES.exists() else {}
    cfg = props_db()
    conn = pymysql.connect(
        host="127.0.0.1",
        port=3306,
        user=cfg.get("DB_USERNAME") or cfg.get("spring.datasource.username"),
        password=cfg.get("DB_PASSWORD") or cfg.get("spring.datasource.password"),
        database="temdetudo_db",
        charset="utf8mb4",
    )
    try:
        with conn.cursor() as cur:
            atual = {
                "contatos": count(cur, "SELECT COUNT(*) FROM contatos"),
                "contatos_tiny_id": count(cur, "SELECT COUNT(*) FROM contatos WHERE tiny_id IS NOT NULL"),
                "produtos": count(cur, "SELECT COUNT(*) FROM produtos"),
                "estoque": count(cur, "SELECT COUNT(*) FROM estoque"),
                "pedidos": count(cur, "SELECT COUNT(*) FROM pedidos_venda"),
                "pedidos_abertos": count(
                    cur,
                    "SELECT COUNT(*) FROM pedidos_venda WHERE UPPER(COALESCE(status,'')) "
                    "NOT IN ('CANCELADO','CANCELADA','ENTREGUE','FATURADO','CONCLUIDO','CONCLUÍDO')",
                ),
                "caixa": count(cur, "SELECT COUNT(*) FROM caixa"),
                "contas_receber": count(cur, "SELECT COUNT(*) FROM contas_receber"),
                "contas_pagar": count(cur, "SELECT COUNT(*) FROM contas_pagar"),
                "ordens_compra": count(cur, "SELECT COUNT(*) FROM ordens_compra"),
                "ordens_servico": count(cur, "SELECT COUNT(*) FROM ordens_servico"),
                "contratos_servico": count(cur, "SELECT COUNT(*) FROM contratos_servico"),
                "parametros_sistema": count(cur, "SELECT COUNT(*) FROM parametros_sistema"),
                "migracao_lotes": count(cur, "SELECT COUNT(*) FROM migracao_lotes"),
                "usuarios": count(cur, "SELECT COUNT(*) FROM usuarios"),
            }
            cur.execute(
                "SELECT onda, entidade, qtd_ok, qtd_erro, status FROM migracao_lotes ORDER BY id"
            )
            lotes = [
                {"onda": r[0], "entidade": r[1], "qtd_ok": r[2], "qtd_erro": r[3], "status": r[4]}
                for r in cur.fetchall()
            ]
    finally:
        conn.close()

    meta_contatos = volumes.get("contatos", {}).get("todos", 822)
    meta_abertos = volumes.get("pedidosVenda", {}).get("emAberto", 405)

    checks = {
        "schema_ondas_0_6": len(lotes) >= 7,
        "contatos_ok": atual["contatos"] >= int(meta_contatos * 0.85),
        "produtos_ok": atual["produtos"] >= 1000,
        "pedidos_ok": atual["pedidos"] >= 1000,
        "financeiro_ok": atual["caixa"] >= 1000,
        "usuarios_locais": atual["usuarios"] >= 1,
        "nf_producao": False,
        "canais_ecommerce": False,
        "pdv_apache": False,
    }

    gaps = []
    if atual["contatos"] < meta_contatos:
        gaps.append(f"contatos {atual['contatos']} < meta {meta_contatos}")
    if atual["contratos_servico"] < 1:
        gaps.append("contratos_servico vazio (Tiny reportou 1 ativo)")
    if not checks["nf_producao"]:
        gaps.append("NF-e/NFC-e produção SEFAZ pendente (certificado/ambiente)")
    if not checks["canais_ecommerce"]:
        gaps.append("OAuth canais LI/Shopee/ML pendente")
    if not checks["pdv_apache"]:
        gaps.append("Homologar PDV+caixa do dia no Apache :8088")

    relatorio = {
        "atual": atual,
        "metaTiny": {"contatos": meta_contatos, "pedidosAbertos": meta_abertos},
        "lotes": lotes,
        "aceitacao": checks,
        "gaps": gaps,
        "prontoCutoverDados": checks["contatos_ok"]
        and checks["produtos_ok"]
        and checks["pedidos_ok"]
        and checks["financeiro_ok"]
        and checks["schema_ondas_0_6"],
    }
    OUT.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(relatorio, ensure_ascii=False, indent=2))
    return 0 if relatorio["prontoCutoverDados"] else 2


if __name__ == "__main__":
    sys.exit(main())
