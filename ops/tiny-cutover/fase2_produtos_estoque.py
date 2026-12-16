#!/usr/bin/env python3
"""Fase 2 — completa SKU, NCM quando inferível, e alinha saldos estoque."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = Path(__import__("os").environ.get("ERP_DB_PROPS", ROOT / "backend" / "config" / "local.properties"))
OUT_JSON = ROOT / "docs" / "tiny-fonte" / "FASE2-PRODUTOS-ESTOQUE.json"
LOCAL_AGUA_LIMPA = 1


def _ler_texto(caminho: Path) -> str:
    bruto = caminho.read_bytes()
    for enc in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            return bruto.decode(enc)
        except UnicodeDecodeError:
            continue
    return bruto.decode("utf-8", errors="replace")


def props_db() -> dict:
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


def metricas(cur) -> dict:
    return {
        "produtos": count(cur, "SELECT COUNT(*) FROM produtos"),
        "sem_sku": count(cur, "SELECT COUNT(*) FROM produtos WHERE sku IS NULL OR sku=''"),
        "sem_ncm": count(cur, "SELECT COUNT(*) FROM produtos WHERE ncm IS NULL OR ncm=''"),
        "estoque_linhas": count(cur, "SELECT COUNT(*) FROM estoque"),
        "prod_sem_estoque_row": count(
            cur,
            """
            SELECT COUNT(*) FROM produtos p
            LEFT JOIN estoque e ON e.produto_id = p.id
            WHERE e.id IS NULL
            """,
        ),
        "divergentes_saldo": count(
            cur,
            """
            SELECT COUNT(*) FROM produtos p
            LEFT JOIN (
              SELECT produto_id, SUM(quantidade) q FROM estoque GROUP BY produto_id
            ) s ON s.produto_id = p.id
            WHERE ROUND(COALESCE(p.estoque,0), 2) <> ROUND(COALESCE(s.q, 0), 2)
            """,
        ),
        "estoque_agua_limpa": count(cur, "SELECT COUNT(*) FROM estoque WHERE local_id=%s" % LOCAL_AGUA_LIMPA),
    }


def sku_candidato(gtin, barras, origem_id, prod_id, usados: set[str]) -> str | None:
    for bruto in (gtin, barras):
        s = str(bruto or "").strip()
        if not s:
            continue
        s = s[:50]
        if s not in usados:
            return s
    if origem_id is not None:
        s = f"ORG-{int(origem_id)}"[:50]
        if s not in usados:
            return s
    s = f"SKU-{int(prod_id)}"[:50]
    if s not in usados:
        return s
    # colisão extrema
    n = 2
    while True:
        alt = f"SKU-{int(prod_id)}-{n}"[:50]
        if alt not in usados:
            return alt
        n += 1


def main() -> int:
    cfg = props_db()
    conn = pymysql.connect(
        host="127.0.0.1",
        port=3306,
        user=cfg.get("DB_USERNAME") or cfg.get("spring.datasource.username"),
        password=cfg.get("DB_PASSWORD") or cfg.get("spring.datasource.password"),
        database="temdetudo_db",
        charset="utf8mb4",
        autocommit=False,
    )
    cur = conn.cursor()
    antes = metricas(cur)
    stats = {
        "sku_preenchidos": 0,
        "ncm_inferidos": 0,
        "estoque_rows_criadas": 0,
        "produtos_saldo_sincronizados": 0,
        "local_padrao": LOCAL_AGUA_LIMPA,
    }

    # --- SKUs ---
    cur.execute("SELECT sku FROM produtos WHERE sku IS NOT NULL AND sku <> ''")
    usados = {str(r[0]) for r in cur.fetchall()}
    cur.execute(
        """
        SELECT id, gtin, codigo_barras, origem_id
        FROM produtos
        WHERE sku IS NULL OR sku = ''
        ORDER BY id
        """
    )
    for prod_id, gtin, barras, origem_id in cur.fetchall():
        sku = sku_candidato(gtin, barras, origem_id, prod_id, usados)
        if not sku:
            continue
        try:
            cur.execute("UPDATE produtos SET sku=%s WHERE id=%s AND (sku IS NULL OR sku='')", (sku, prod_id))
            if cur.rowcount:
                usados.add(sku)
                stats["sku_preenchidos"] += 1
        except pymysql.err.IntegrityError:
            # unique race: força SKU-id
            alt = f"SKU-{int(prod_id)}-X"[:50]
            n = 1
            while alt in usados:
                n += 1
                alt = f"SKU-{int(prod_id)}-X{n}"[:50]
            cur.execute("UPDATE produtos SET sku=%s WHERE id=%s AND (sku IS NULL OR sku='')", (alt, prod_id))
            if cur.rowcount:
                usados.add(alt)
                stats["sku_preenchidos"] += 1

    # --- NCM por categoria dominante (só se ≥3 produtos e ≥70% com mesmo NCM) ---
    cur.execute(
        """
        SELECT categoria, ncm, COUNT(*) c
        FROM produtos
        WHERE ncm IS NOT NULL AND ncm <> ''
          AND categoria IS NOT NULL AND TRIM(categoria) <> ''
        GROUP BY categoria, ncm
        """
    )
    por_cat: dict[str, list[tuple[str, int]]] = {}
    for cat, ncm, c in cur.fetchall():
        por_cat.setdefault(str(cat).strip().lower(), []).append((str(ncm).strip(), int(c)))

    ncm_por_cat: dict[str, str] = {}
    for cat, lista in por_cat.items():
        total = sum(c for _, c in lista)
        if total < 3:
            continue
        lista.sort(key=lambda x: -x[1])
        top_ncm, top_c = lista[0]
        if top_c / total >= 0.70 and re.fullmatch(r"\d{8}", top_ncm or ""):
            ncm_por_cat[cat] = top_ncm

    if ncm_por_cat:
        cur.execute(
            """
            SELECT id, categoria FROM produtos
            WHERE (ncm IS NULL OR ncm = '')
              AND categoria IS NOT NULL AND TRIM(categoria) <> ''
            """
        )
        for prod_id, cat in cur.fetchall():
            ncm = ncm_por_cat.get(str(cat or "").strip().lower())
            if not ncm:
                continue
            cur.execute("UPDATE produtos SET ncm=%s WHERE id=%s AND (ncm IS NULL OR ncm='')", (ncm, prod_id))
            if cur.rowcount:
                stats["ncm_inferidos"] += 1

    # --- estoque: cria linha em Água Limpa para produtos sem qualquer row ---
    cur.execute(
        """
        SELECT p.id, COALESCE(p.estoque, 0)
        FROM produtos p
        LEFT JOIN estoque e ON e.produto_id = p.id
        WHERE e.id IS NULL
        """
    )
    faltantes = cur.fetchall()
    for prod_id, qtd in faltantes:
        cur.execute(
            """
            INSERT INTO estoque (produto_id, local_id, quantidade, reservado)
            VALUES (%s, %s, %s, 0)
            ON DUPLICATE KEY UPDATE quantidade = VALUES(quantidade)
            """,
            (prod_id, LOCAL_AGUA_LIMPA, qtd),
        )
        stats["estoque_rows_criadas"] += 1

    # --- sincroniza produtos.estoque = SUM(estoque.quantidade) ---
    cur.execute(
        """
        UPDATE produtos p
        LEFT JOIN (
          SELECT produto_id, SUM(quantidade) AS q
          FROM estoque
          GROUP BY produto_id
        ) s ON s.produto_id = p.id
        SET p.estoque = COALESCE(s.q, 0)
        WHERE ROUND(COALESCE(p.estoque, 0), 2) <> ROUND(COALESCE(s.q, 0), 2)
           OR (s.q IS NULL AND COALESCE(p.estoque, 0) <> 0)
        """
    )
    stats["produtos_saldo_sincronizados"] = cur.rowcount

    conn.commit()
    depois = metricas(cur)

    cur.execute(
        """
        INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
        VALUES (
          'FASE2','produtos_estoque_sku','ops/tiny-cutover/fase2_produtos_estoque.py',
          %s,0,'OK',%s,NOW(),NOW()
        )
        """,
        (
            stats["sku_preenchidos"] + stats["ncm_inferidos"] + stats["estoque_rows_criadas"],
            json.dumps({"antes": antes, "depois": depois, "stats": stats}, ensure_ascii=False)[:2000],
        ),
    )
    conn.commit()

    relatorio = {"antes": antes, "depois": depois, "stats": stats}
    OUT_JSON.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    texto = json.dumps(relatorio, ensure_ascii=False, indent=2)
    try:
        print(texto)
    except UnicodeEncodeError:
        sys.stdout.buffer.write((texto + "\n").encode("utf-8", errors="replace"))

    cur.close()
    conn.close()
    ok = depois["sem_sku"] == 0 and depois["prod_sem_estoque_row"] == 0 and depois["divergentes_saldo"] == 0
    return 0 if ok else 2


if __name__ == "__main__":
    raise SystemExit(main())
