#!/usr/bin/env python3
"""Fase 3b — completa NCM em produtos a partir dos XML já extraídos / itens NF."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree as ET

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = Path(__import__("os").environ.get("ERP_DB_PROPS", ROOT / "backend" / "config" / "local.properties"))
XML_DIR = ROOT / "Olist" / "_extract" / "nfes"
OUT_JSON = ROOT / "docs" / "tiny-fonte" / "FASE3B-NCM.json"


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


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1] if "}" in tag else tag


def text_child(el: ET.Element, name: str) -> str | None:
    for child in list(el):
        if local(child.tag) == name and child.text and child.text.strip():
            return child.text.strip()
    return None


def count(cur, sql: str) -> int:
    cur.execute(sql)
    return int(cur.fetchone()[0])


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
    antes = count(cur, "SELECT COUNT(*) FROM produtos WHERE ncm IS NULL OR ncm=''")

    # 1) Itens já vinculados
    cur.execute(
        """
        UPDATE produtos p
        INNER JOIN (
          SELECT produto_id, MAX(ncm) ncm
          FROM notas_fiscais_itens
          WHERE produto_id IS NOT NULL
            AND ncm REGEXP '^[0-9]{8}$'
          GROUP BY produto_id
        ) x ON x.produto_id = p.id
        SET p.ncm = x.ncm
        WHERE p.ncm IS NULL OR p.ncm = ''
        """
    )
    via_itens = cur.rowcount
    conn.commit()

    # 2) Mapa SKU/EAN → NCM a partir dos XML em disco
    sku_ncm: dict[str, str] = {}
    ean_ncm: dict[str, str] = {}
    xml_lidos = 0
    if XML_DIR.is_dir():
        for path in XML_DIR.glob("*.xml"):
            xml_lidos += 1
            try:
                root = ET.fromstring(path.read_bytes())
            except ET.ParseError:
                continue
            for el in root.iter():
                if local(el.tag) != "prod":
                    continue
                ncm = text_child(el, "NCM")
                if not ncm or not re.fullmatch(r"\d{8}", ncm):
                    continue
                sku = (text_child(el, "cProd") or "").strip().upper()
                ean = (text_child(el, "cEAN") or "").strip()
                if sku and sku not in sku_ncm:
                    sku_ncm[sku] = ncm
                if ean and ean not in ("SEM GTIN", "NONE", "0") and ean not in ean_ncm:
                    ean_ncm[ean] = ncm

    via_sku = 0
    via_ean = 0
    if sku_ncm:
        cur.execute(
            "SELECT id, UPPER(TRIM(sku)) FROM produtos WHERE (ncm IS NULL OR ncm='') AND sku IS NOT NULL AND sku<>''"
        )
        for pid, sku in cur.fetchall():
            ncm = sku_ncm.get(str(sku or ""))
            if not ncm:
                continue
            cur.execute("UPDATE produtos SET ncm=%s WHERE id=%s AND (ncm IS NULL OR ncm='')", (ncm, pid))
            if cur.rowcount:
                via_sku += 1
        conn.commit()

    if ean_ncm:
        # coluna pode ser gtin/ean/codigo_barras
        cur.execute("SHOW COLUMNS FROM produtos")
        cols = {r[0].lower() for r in cur.fetchall()}
        ean_col = next((c for c in ("gtin", "ean", "codigo_barras", "cod_barras") if c in cols), None)
        if ean_col:
            cur.execute(
                f"SELECT id, TRIM({ean_col}) FROM produtos WHERE (ncm IS NULL OR ncm='') "
                f"AND {ean_col} IS NOT NULL AND {ean_col}<>''"
            )
            for pid, ean in cur.fetchall():
                ncm = ean_ncm.get(str(ean or "").strip())
                if not ncm:
                    continue
                cur.execute("UPDATE produtos SET ncm=%s WHERE id=%s AND (ncm IS NULL OR ncm='')", (ncm, pid))
                if cur.rowcount:
                    via_ean += 1
            conn.commit()

    depois = count(cur, "SELECT COUNT(*) FROM produtos WHERE ncm IS NULL OR ncm=''")
    cur.execute(
        """
        INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
        VALUES (
          'FASE3B','ncm_from_xml','ops/tiny-cutover/fase3b_ncm_from_xml.py',
          %s,0,'OK',%s,NOW(),NOW()
        )
        """,
        (
            via_itens + via_sku + via_ean,
            json.dumps(
                {
                    "antes_sem_ncm": antes,
                    "depois_sem_ncm": depois,
                    "via_itens": via_itens,
                    "via_sku": via_sku,
                    "via_ean": via_ean,
                    "xml_lidos": xml_lidos,
                    "sku_ncm": len(sku_ncm),
                    "ean_ncm": len(ean_ncm),
                },
                ensure_ascii=False,
            )[:2000],
        ),
    )
    conn.commit()

    relatorio = {
        "antes_sem_ncm": antes,
        "depois_sem_ncm": depois,
        "via_itens": via_itens,
        "via_sku": via_sku,
        "via_ean": via_ean,
        "xml_lidos": xml_lidos,
        "mapa_sku_ncm": len(sku_ncm),
        "mapa_ean_ncm": len(ean_ncm),
    }
    OUT_JSON.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(relatorio, ensure_ascii=False, indent=2))
    cur.close()
    conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
