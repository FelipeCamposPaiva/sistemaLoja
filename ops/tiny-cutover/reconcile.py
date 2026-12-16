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
                "contatos_cliente": count(cur, "SELECT COUNT(*) FROM contatos WHERE eh_cliente = 1"),
                "contatos_fornecedor": count(cur, "SELECT COUNT(*) FROM contatos WHERE eh_fornecedor = 1"),
                "contatos_transportador": count(cur, "SELECT COUNT(*) FROM contatos WHERE eh_transportador = 1"),
                "clientes": count(cur, "SELECT COUNT(*) FROM clientes"),
                "produtos": count(cur, "SELECT COUNT(*) FROM produtos"),
                "produtos_sem_sku": count(cur, "SELECT COUNT(*) FROM produtos WHERE sku IS NULL OR sku = ''"),
                "produtos_sem_ncm": count(cur, "SELECT COUNT(*) FROM produtos WHERE ncm IS NULL OR ncm = ''"),
                "produtos_estoque_pos": count(cur, "SELECT COUNT(*) FROM produtos WHERE COALESCE(estoque,0) > 0"),
                "prod_sem_estoque_row": count(
                    cur,
                    "SELECT COUNT(*) FROM produtos p LEFT JOIN estoque e ON e.produto_id=p.id WHERE e.id IS NULL",
                ),
                "estoque": count(cur, "SELECT COUNT(*) FROM estoque"),
                "estoque_movimentacao": count(cur, "SELECT COUNT(*) FROM estoque_movimentacao"),
                "pedidos": count(cur, "SELECT COUNT(*) FROM pedidos_venda"),
                "pedidos_abertos": count(
                    cur,
                    "SELECT COUNT(*) FROM pedidos_venda WHERE UPPER(COALESCE(status,'')) "
                    "NOT IN ('CANCELADO','CANCELADA','ENTREGUE','FATURADO','CONCLUIDO','CONCLUÍDO')",
                ),
                "pedidos_em_aberto_status": count(
                    cur, "SELECT COUNT(*) FROM pedidos_venda WHERE UPPER(COALESCE(status,'')) = 'EM_ABERTO'"
                ),
                "pedidos_sem_cliente": count(
                    cur,
                    "SELECT COUNT(*) FROM pedidos_venda p "
                    "LEFT JOIN clientes c ON c.id = p.cliente_id WHERE c.id IS NULL",
                ),
                "clientes_sem_contato": count(
                    cur,
                    "SELECT COUNT(*) FROM clientes c LEFT JOIN contatos t "
                    "ON t.id = c.id OR t.legado_cliente_id = c.id WHERE t.id IS NULL",
                ),
                "caixa": count(cur, "SELECT COUNT(*) FROM caixa"),
                "contas_receber": count(cur, "SELECT COUNT(*) FROM contas_receber"),
                "contas_receber_abertas": count(
                    cur,
                    "SELECT COUNT(*) FROM contas_receber WHERE UPPER(COALESCE(status,'ABERTO')) "
                    "IN ('ABERTO','PARCIAL','ATRASADO','VENCIDO')",
                ),
                "contas_pagar": count(cur, "SELECT COUNT(*) FROM contas_pagar"),
                "contas_pagar_abertas": count(
                    cur,
                    "SELECT COUNT(*) FROM contas_pagar WHERE UPPER(COALESCE(status,'ABERTO')) "
                    "IN ('ABERTO','PARCIAL','ATRASADO','VENCIDO')",
                ),
                "notas_fiscais": count(cur, "SELECT COUNT(*) FROM notas_fiscais"),
                "notas_entrada": count(cur, "SELECT COUNT(*) FROM notas_entrada"),
                "ordens_compra": count(cur, "SELECT COUNT(*) FROM ordens_compra"),
                "ordens_servico": count(cur, "SELECT COUNT(*) FROM ordens_servico"),
                "contratos_servico": count(cur, "SELECT COUNT(*) FROM contratos_servico"),
                "anuncios": count(cur, "SELECT COUNT(*) FROM anuncios"),
                "naturezas_operacao": count(cur, "SELECT COUNT(*) FROM naturezas_operacao"),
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

    # PDV/caixa homologados em Apache :8088 (2026-12-06).
    checks = {
        "schema_ondas_0_6": len(lotes) >= 7,
        "contatos_ok": atual["contatos"] >= int(meta_contatos * 0.85),
        "produtos_ok": atual["produtos"] >= 1000,
        "pedidos_ok": atual["pedidos"] >= 1000,
        "financeiro_ok": atual["caixa"] >= 1000,
        "usuarios_locais": atual["usuarios"] >= 1,
        "nf_historico": atual["notas_fiscais"] > 0,
        "nf_producao": False,  # emissão SEFAZ ainda pendente
        "canais_ecommerce": False,
        "pdv_apache": True,
        "integridade_pedidos_cliente": atual["pedidos_sem_cliente"] == 0,
        "integridade_clientes_contato": atual["clientes_sem_contato"] == 0,
        "produtos_sku_ok": atual["produtos_sem_sku"] == 0,
        "estoque_cobertura_ok": atual.get("prod_sem_estoque_row", 0) == 0
        and atual["estoque"] >= atual["produtos"],
    }

    gaps = []
    if atual["contatos"] < meta_contatos:
        gaps.append(f"contatos {atual['contatos']} < meta {meta_contatos}")
    if atual["contratos_servico"] < 1:
        gaps.append("contratos_servico vazio (Tiny reportou 1 ativo)")
    if atual["notas_fiscais"] < 1:
        gaps.append("notas_fiscais vazio (zip Olist tem XML NF-e nao ingeridos)")
    if not checks.get("nf_producao"):
        gaps.append("SEFAZ homolog ok (status 107 + NF-e teste 100); falta PDV/NFC-e/producao")
    if not checks["canais_ecommerce"]:
        gaps.append("OAuth canais LI/Shopee/ML pendente")
    if atual["pedidos_sem_cliente"] > 0:
        gaps.append(f"pedidos sem cliente: {atual['pedidos_sem_cliente']}")
    if atual["clientes_sem_contato"] > 0:
        gaps.append(f"clientes sem contato: {atual['clientes_sem_contato']}")
    if atual["produtos_sem_sku"] > 0:
        gaps.append(f"produtos sem SKU: {atual['produtos_sem_sku']}")
    if atual.get("produtos_sem_ncm", 0) > 0:
        gaps.append(f"produtos sem NCM: {atual['produtos_sem_ncm']}")
    if atual["estoque"] < atual["produtos"]:
        gaps.append(
            f"estoque ({atual['estoque']}) < produtos ({atual['produtos']}) - saldos nao acompanharam cut-over"
        )

    fonte_verdade = {
        "cadastro_mestre": "contatos (tiny_id / documento)",
        "fk_vendas_financeiro": "clientes.id (pedidos_venda.cliente_id, contas_receber.cliente_id)",
        "produtos": "produtos.sku (+ tiny_id quando houver)",
        "pedidos": "pedidos_venda.numero / tiny_id",
        "financeiro": "contas_* e caixa (ids da planilha Olist)",
        "fiscal": "notas_fiscais (+ itens) a partir dos XML do zip Olist; emissao SEFAZ pendente",
        "doc": "docs/tiny-fonte/FONTE-VERDADE-DB.md",
    }

    if not (
        checks.get("integridade_pedidos_cliente") and checks.get("integridade_clientes_contato")
    ):
        proxima = "Fase 1 - unificar contatos/clientes e zerar pedidos/clientes orfaos"
    elif not (checks.get("produtos_sku_ok") and checks.get("estoque_cobertura_ok")):
        proxima = "Fase 2 - produtos SKU/NCM e saldos por deposito"
    elif atual["notas_fiscais"] < 1:
        proxima = "Fase 3 - ingerir XML NF-e e SEFAZ"
    elif not checks.get("canais_ecommerce"):
        proxima = "Fase 7 - OAuth canais LI/Shopee/ML + SEFAZ emissao"
    elif atual["contratos_servico"] < 1:
        proxima = "Fase 8 - contrato de servico"
    else:
        proxima = "Cut-over operacional - desligar Tiny"

    relatorio = {
        "atual": atual,
        "metaTiny": {
            "contatos": meta_contatos,
            "contatosCliente": volumes.get("contatos", {}).get("cliente"),
            "contatosFornecedor": volumes.get("contatos", {}).get("fornecedor"),
            "contatosTransportador": volumes.get("contatos", {}).get("transportador"),
            "pedidosAbertos": meta_abertos,
            "contratosAtivos": volumes.get("contratos", {}).get("ativos", 1),
        },
        "fonteVerdade": fonte_verdade,
        "lotes": lotes,
        "aceitacao": checks,
        "gaps": gaps,
        "prontoCutoverDados": checks["contatos_ok"]
        and checks["produtos_ok"]
        and checks["pedidos_ok"]
        and checks["financeiro_ok"]
        and checks["schema_ondas_0_6"],
        "proximaFase": proxima,
    }
    OUT.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    texto = json.dumps(relatorio, ensure_ascii=False, indent=2)
    try:
        print(texto)
    except UnicodeEncodeError:
        print(texto.encode("utf-8", errors="replace").decode("ascii", errors="replace"))
    return 0 if relatorio["prontoCutoverDados"] else 2


if __name__ == "__main__":
    sys.exit(main())
