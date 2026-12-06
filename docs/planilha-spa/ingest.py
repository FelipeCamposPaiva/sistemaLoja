# -*- coding: utf-8 -*-
"""Cria tabelas, lê Planilha Anual.xlsx e ingere no MySQL temdetudo_db."""
from __future__ import annotations

import json
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

import openpyxl
import pymysql

ROOT = Path(__file__).resolve().parents[2]
XLSX = ROOT / "docs" / "Planilha Anual.xlsx"
SCHEMA = Path(__file__).with_name("schema.sql")
LOCAL = ROOT / "backend" / "config" / "local.properties"
OUT_JSON = Path(__file__).with_name("data")


def load_props() -> dict:
    props = {}
    if LOCAL.exists():
        for line in LOCAL.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            props[k.strip()] = v.strip()
    return props


def connect():
    p = load_props()
    user = p.get("DB_USERNAME", "temdetudo")
    password = p.get("DB_PASSWORD", "")
    root_pass = p.get("MYSQL_ROOT_PASSWORD", password)
    # prefer root for DDL
    return pymysql.connect(
        host="127.0.0.1",
        user="root",
        password=root_pass,
        database="temdetudo_db",
        charset="utf8mb4",
        autocommit=False,
        cursorclass=pymysql.cursors.DictCursor,
    )


def parse_date(v):
    if v is None or v == "":
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    s = str(v).strip().replace("\n", "")
    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(s[:19], fmt).date()
        except ValueError:
            continue
    return None


def num(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().replace(".", "").replace(",", ".") if False else str(v).strip()
    try:
        return float(s)
    except ValueError:
        return None


MES_NUM = {
    "janeiro": 1,
    "fevereiro": 2,
    "marco": 3,
    "março": 3,
    "abril": 4,
    "maio": 5,
    "junho": 6,
    "julho": 7,
    "agosto": 8,
    "setembro": 9,
    "outubro": 10,
    "novembro": 11,
    "dezembro": 12,
}


def apply_schema(cur):
    sql = SCHEMA.read_text(encoding="utf-8")
    for stmt in sql.split(";"):
        s = stmt.strip()
        if s:
            cur.execute(s)


def ingest_copa(cur, import_id, wb):
    ws = wb["Planejamento Copa 2026"]
    rows = list(ws.iter_rows(values_only=True))
    mode = "vendas"
    n_v = n_r = 0
    for row in rows:
        cells = list(row)
        a = cells[0] if len(cells) > 0 else None
        e = cells[4] if len(cells) > 4 else None
        f = cells[5] if len(cells) > 5 else None
        # header switch to resumo
        if a is None and str(f or "").strip().lower() == "descrição" and str(cells[6] or "").lower() == "qtde":
            mode = "resumo"
            continue
        if str(a or "").strip().lower() == "revendedor":
            mode = "vendas"
            continue
        if mode == "vendas":
            if not a or not f:
                continue
            if str(a).strip().lower() in ("total",):
                continue
            cur.execute(
                """
                INSERT INTO planilha_copa_venda
                (import_id, revendedor, data_faturamento, cod_panini, descricao, qtde, preco_un, preco_venda, total_custo, total_vendido)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                """,
                (
                    import_id,
                    str(a).strip(),
                    parse_date(cells[1]),
                    str(e).strip() if e else None,
                    str(f).strip(),
                    num(cells[6]),
                    num(cells[7]),
                    num(cells[8]),
                    num(cells[9]),
                    num(cells[10]),
                ),
            )
            n_v += 1
        else:
            if not f or str(f).strip().lower() == "descrição":
                continue
            # skip pure totals without description sense
            cur.execute(
                """
                INSERT INTO planilha_copa_resumo
                (import_id, descricao, qtde, preco_un, preco_venda, total_custo, total_vendido)
                VALUES (%s,%s,%s,%s,%s,%s,%s)
                """,
                (
                    import_id,
                    str(f).strip(),
                    num(cells[6]),
                    num(cells[7]),
                    num(cells[8]),
                    num(cells[9]),
                    num(cells[10]),
                ),
            )
            n_r += 1
    return n_v, n_r


def ingest_cartoes(cur, import_id, wb):
    ws = wb["Planilha3"]
    n = 0
    for row in ws.iter_rows(values_only=True):
        cells = list(row)
        conta = cells[2] if len(cells) > 2 else None
        if not conta or str(conta).strip().lower() == "conta":
            continue
        if str(conta).strip() in ("",):
            continue
        # skip blank aggregate rows with empty name
        cur.execute(
            """
            INSERT INTO planilha_cartao_limite
            (import_id, conta, codigo_extra, limite, limite_investido, limite_disponivel, limite_em_uso,
             proxima_fatura, fatura_futura, data_vencimento, valor_extra)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            """,
            (
                import_id,
                str(conta).strip(),
                str(cells[1]).strip() if cells[1] not in (None, "") else None,
                num(cells[3]),
                num(cells[4]),
                num(cells[5]),
                num(cells[6]),
                num(cells[7]),
                num(cells[8]),
                parse_date(cells[9]),
                num(cells[11]) if len(cells) > 11 else None,
            ),
        )
        n += 1
    return n


def ingest_fluxo(cur, import_id, wb):
    """Planilha1 (2): blocos laterais competência / dia / valor."""
    ws = wb["Planilha1 (2)"]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    if not rows:
        return 0

    def is_header(row):
        joined = " ".join(str(x).lower() for x in row if x is not None)
        return "dia" in joined and "valor" in joined

    header_idx = next((i for i, r in enumerate(rows) if is_header(r)), None)
    if header_idx is None:
        return 0
    header = rows[header_idx]

    # grupos: a cada 4 colunas a partir da 1ª com texto de competência
    groups = []
    c = 0
    while c < len(header):
        cell = header[c]
        if cell is not None and str(cell).strip() and str(cell).strip().lower() not in ("dia", "valor"):
            # competência nesta coluna; dia=c+1 valor=c+2
            groups.append((c, str(cell).strip()))
            c += 4
            continue
        c += 1

    n = 0
    semana_por_grupo = {g[0]: None for g in groups}
    for row in rows[header_idx + 1 :]:
        for c, competencia in groups:
            desc = row[c] if c < len(row) else None
            dia = row[c + 1] if c + 1 < len(row) else None
            valor = row[c + 2] if c + 2 < len(row) else None
            if desc is None or str(desc).strip() == "":
                continue
            d = str(desc).strip()
            if d.lower().startswith("semana"):
                semana_por_grupo[c] = d
                continue
            if d.lower() in ("total", "totais"):
                continue
            # competência efetiva: se a data indicar outro mês, anota no texto
            competencia_eff = competencia
            dt = parse_date(dia)
            if dt:
                competencia_eff = f"{competencia} ({dt.year}-{dt.month:02d})"
            cur.execute(
                """
                INSERT INTO planilha_fluxo_item
                (import_id, competencia, semana, descricao, dia, valor)
                VALUES (%s,%s,%s,%s,%s,%s)
                """,
                (import_id, competencia_eff, semana_por_grupo.get(c), d, dt, num(valor)),
            )
            n += 1
    return n


def normalizar_loja(nome: str | None) -> str | None:
    if not nome:
        return None
    s = str(nome).strip().lower()
    if s in ("total", "totais"):
        return None  # não grava coluna Total (é soma)
    if "agua" in s or "água" in s:
        return "Água Limpa"
    if "agostinho" in s or "santo" in s:
        return "Santo Agostinho"
    if "graf" in s:
        return "Gráfica"
    return str(nome).strip()


def ingest_faturamento(cur, import_id, wb):
    """Planilha1: duas lojas (Água Limpa + Santo Agostinho) por ano/mês.

    Layout típico a partir de 2022: colunas Ano → Água Limpa | Santo Agostinho | Total.
    Anos antigos (2014–2021) só Água Limpa.
    """
    ws = wb["Planilha1"]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]

    year_row_idx = None
    for i, row in enumerate(rows):
        vals = [v for v in row if isinstance(v, int) and 2000 <= v <= 2100]
        if len(vals) >= 2:
            year_row_idx = i
            break
    if year_row_idx is None:
        return 0

    year_row = rows[year_row_idx]
    loja_row = rows[year_row_idx + 1] if year_row_idx + 1 < len(rows) else []

    # Mapeia cada coluna de valor → (ano, loja).
    # Anos ficam na célula da 1ª loja do bloco; as colunas seguintes herdam o ano até o próximo.
    colunas = []  # (col_idx, ano, loja)
    ano_atual = None
    for j, cell in enumerate(year_row):
        if isinstance(cell, int) and 2000 <= cell <= 2100:
            ano_atual = cell
        loja = normalizar_loja(loja_row[j] if j < len(loja_row) else None)
        if ano_atual is None or loja is None:
            continue
        # só aceita lojas conhecidas (evita colunas lixo)
        if loja not in ("Água Limpa", "Santo Agostinho", "Gráfica"):
            continue
        colunas.append((j, ano_atual, loja))

    n = 0
    for row in rows[year_row_idx + 2 :]:
        mes = row[2] if len(row) > 2 else None
        if not mes or not isinstance(mes, str):
            continue
        mes_l = mes.strip().lower()
        if mes_l not in MES_NUM:
            continue
        for j, ano, loja in colunas:
            valor = num(row[j]) if j < len(row) else None
            if valor is None:
                continue
            cur.execute(
                """
                INSERT INTO planilha_faturamento_mes
                (import_id, ano, mes, mes_num, canal, valor)
                VALUES (%s,%s,%s,%s,%s,%s)
                """,
                (import_id, ano, mes.strip(), MES_NUM.get(mes_l), loja, valor),
            )
            n += 1
    return n


def export_json(cur, import_id):
    OUT_JSON.mkdir(parents=True, exist_ok=True)

    def dump(name, sql, args=None):
        cur.execute(sql, args or ())
        rows = cur.fetchall()
        for r in rows:
            for k, v in list(r.items()):
                if isinstance(v, (date, datetime)):
                    r[k] = v.isoformat()
                elif isinstance(v, Decimal):
                    r[k] = float(v)
                elif isinstance(v, bytes):
                    r[k] = v.decode("utf-8", "ignore")
        (OUT_JSON / name).write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")
        return len(rows)

    dump(
        "copa_venda.json",
        "SELECT * FROM planilha_copa_venda WHERE import_id=%s ORDER BY data_faturamento, id",
        (import_id,),
    )
    dump(
        "copa_resumo.json",
        "SELECT * FROM planilha_copa_resumo WHERE import_id=%s ORDER BY id",
        (import_id,),
    )
    dump(
        "cartoes.json",
        "SELECT * FROM planilha_cartao_limite WHERE import_id=%s ORDER BY conta",
        (import_id,),
    )
    dump(
        "fluxo.json",
        "SELECT * FROM planilha_fluxo_item WHERE import_id=%s ORDER BY dia, id",
        (import_id,),
    )
    dump(
        "faturamento.json",
        "SELECT * FROM planilha_faturamento_mes WHERE import_id=%s ORDER BY ano, mes_num, canal",
        (import_id,),
    )

    # Comparativo anual por loja (barras / tendência)
    cur.execute(
        """
        SELECT ano, canal AS loja, SUM(valor) AS total
        FROM planilha_faturamento_mes
        WHERE import_id=%s
        GROUP BY ano, canal
        ORDER BY ano, canal
        """,
        (import_id,),
    )
    por_ano = cur.fetchall()
    for r in por_ano:
        if isinstance(r.get("total"), Decimal):
            r["total"] = float(r["total"])
    anos = sorted({int(r["ano"]) for r in por_ano})
    lojas = sorted({r["loja"] for r in por_ano})
    mapa = {(int(r["ano"]), r["loja"]): float(r["total"] or 0) for r in por_ano}
    comparativo = []
    for ano in anos:
        item = {"ano": ano, "lojas": {}, "total": 0.0}
        for loja in lojas:
            v = mapa.get((ano, loja), 0.0)
            item["lojas"][loja] = round(v, 2)
            item["total"] += v
        item["total"] = round(item["total"], 2)
        al = item["lojas"].get("Água Limpa", 0.0)
        sa = item["lojas"].get("Santo Agostinho", 0.0)
        base = al + sa
        item["pct_agua_limpa"] = round(100 * al / base, 2) if base else None
        item["pct_santo_agostinho"] = round(100 * sa / base, 2) if base else None
        prev = ano - 1
        if prev in anos:
            tot_prev = sum(mapa.get((prev, l), 0.0) for l in lojas)
            item["total_ano_anterior"] = round(tot_prev, 2)
            item["variacao_pct"] = (
                round(100 * (item["total"] - tot_prev) / tot_prev, 2) if tot_prev else None
            )
            vp = item["variacao_pct"] or 0
            item["tendencia"] = "alta" if vp > 0 else "baixa" if vp < 0 else "estavel"
        else:
            item["total_ano_anterior"] = None
            item["variacao_pct"] = None
            item["tendencia"] = None
        comparativo.append(item)
    (OUT_JSON / "faturamento_comparativo.json").write_text(
        json.dumps(comparativo, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Pivot mensal com as duas lojas + proporção
    cur.execute(
        """
        SELECT ano, mes, mes_num, canal, valor
        FROM planilha_faturamento_mes
        WHERE import_id=%s
        ORDER BY ano, mes_num, canal
        """,
        (import_id,),
    )
    mensal_raw = cur.fetchall()
    pivot = {}
    for r in mensal_raw:
        key = (int(r["ano"]), int(r["mes_num"] or 0), r["mes"])
        if key not in pivot:
            pivot[key] = {
                "ano": key[0],
                "mes_num": key[1],
                "mes": key[2],
                "agua_limpa": 0.0,
                "santo_agostinho": 0.0,
                "grafica": 0.0,
            }
        v = float(r["valor"] or 0)
        if isinstance(r["valor"], Decimal):
            v = float(r["valor"])
        if r["canal"] == "Água Limpa":
            pivot[key]["agua_limpa"] = v
        elif r["canal"] == "Santo Agostinho":
            pivot[key]["santo_agostinho"] = v
        elif r["canal"] == "Gráfica":
            pivot[key]["grafica"] = v
    mensal = []
    for key in sorted(pivot.keys()):
        row = pivot[key]
        base = row["agua_limpa"] + row["santo_agostinho"]
        row["total_lojas"] = round(base, 2)
        row["pct_agua_limpa"] = round(100 * row["agua_limpa"] / base, 2) if base else None
        row["pct_santo_agostinho"] = round(100 * row["santo_agostinho"] / base, 2) if base else None
        mensal.append(row)
    (OUT_JSON / "faturamento_mensal.json").write_text(
        json.dumps(mensal, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    cur.execute(
        """
        SELECT
          (SELECT COUNT(*) FROM planilha_copa_venda WHERE import_id=%s) AS copa_venda,
          (SELECT COUNT(*) FROM planilha_copa_resumo WHERE import_id=%s) AS copa_resumo,
          (SELECT COUNT(*) FROM planilha_cartao_limite WHERE import_id=%s) AS cartoes,
          (SELECT COUNT(*) FROM planilha_fluxo_item WHERE import_id=%s) AS fluxo,
          (SELECT COUNT(*) FROM planilha_faturamento_mes WHERE import_id=%s) AS faturamento
        """,
        (import_id,) * 5,
    )
    meta = cur.fetchone()
    meta["import_id"] = import_id
    meta["arquivo"] = XLSX.name
    (OUT_JSON / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    return meta


def main():
    if not XLSX.exists():
        raise SystemExit(f"Arquivo não encontrado: {XLSX}")
    wb = openpyxl.load_workbook(XLSX, data_only=True)
    conn = connect()
    try:
        with conn.cursor() as cur:
            apply_schema(cur)
            # limpa cargas anteriores desta planilha
            cur.execute("SELECT id FROM planilha_anual_import WHERE arquivo=%s", (XLSX.name,))
            old = cur.fetchall()
            for o in old:
                cur.execute("DELETE FROM planilha_anual_import WHERE id=%s", (o["id"],))
            cur.execute(
                "INSERT INTO planilha_anual_import (arquivo, abas_json, observacao) VALUES (%s,%s,%s)",
                (
                    XLSX.name,
                    json.dumps(wb.sheetnames, ensure_ascii=False),
                    "Ingest local docs/planilha-spa",
                ),
            )
            import_id = cur.lastrowid
            nv, nr = ingest_copa(cur, import_id, wb)
            nc = ingest_cartoes(cur, import_id, wb)
            nf = ingest_fluxo(cur, import_id, wb)
            nfat = ingest_faturamento(cur, import_id, wb)
            meta = export_json(cur, import_id)
            conn.commit()
            print("import_id", import_id)
            print("copa_venda", nv, "copa_resumo", nr, "cartoes", nc, "fluxo", nf, "faturamento", nfat)
            print("meta", meta)
            print("json", OUT_JSON)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
