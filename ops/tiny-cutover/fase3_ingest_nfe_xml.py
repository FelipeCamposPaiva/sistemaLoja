#!/usr/bin/env python3
"""Fase 3 — ingere XML NF-e/NFC-e do zip Olist em notas_fiscais (+ itens) e completa NCM."""
from __future__ import annotations

import json
import re
import sys
import zipfile
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from xml.etree import ElementTree as ET

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = Path(__import__("os").environ.get("ERP_DB_PROPS", ROOT / "backend" / "config" / "local.properties"))
ZIP_DEFAULT = ROOT / "Olist" / "5a0b3a8e472b8dce876ec1e5b6faa307.zip"
XML_DIR = ROOT / "Olist" / "_extract" / "nfes"
OUT_JSON = ROOT / "docs" / "tiny-fonte" / "FASE3-NFE-XML.json"
BATCH = 100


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


def digitos(valor) -> str:
    return re.sub(r"\D", "", str(valor or ""))


def local(tag: str) -> str:
    if "}" in tag:
        return tag.rsplit("}", 1)[-1]
    return tag


def find(el: ET.Element | None, path: str) -> ET.Element | None:
    if el is None:
        return None
    cur = el
    for part in path.split("/"):
        nxt = None
        for child in list(cur):
            if local(child.tag) == part:
                nxt = child
                break
        if nxt is None:
            return None
        cur = nxt
    return cur


def text(el: ET.Element | None, path: str | None = None, default: str | None = None) -> str | None:
    node = find(el, path) if path else el
    if node is None or node.text is None:
        return default
    valor = node.text.strip()
    return valor if valor else default


def money(valor) -> Decimal | None:
    if valor is None or valor == "":
        return None
    try:
        return Decimal(str(valor))
    except (InvalidOperation, ValueError):
        return None


def parse_dh(valor: str | None) -> datetime | None:
    if not valor:
        return None
    bruto = valor.strip()
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
        try:
            if fmt.endswith("%z") and len(bruto) >= 19:
                # normaliza -03:00 -> -0300
                cand = re.sub(r"([+-]\d{2}):(\d{2})$", r"\1\2", bruto)
                return datetime.strptime(cand, "%Y-%m-%dT%H:%M:%S%z").replace(tzinfo=None)
            return datetime.strptime(bruto[:19] if "T" in bruto else bruto[:10], fmt.replace("%z", ""))
        except ValueError:
            continue
    return None


def status_de(c_stat: str | None) -> str:
    mapa = {
        "100": "AUTORIZADA",
        "150": "AUTORIZADA",
        "101": "CANCELADA",
        "151": "CANCELADA",
        "110": "DENEGADA",
        "301": "DENEGADA",
        "302": "DENEGADA",
    }
    return mapa.get(str(c_stat or "").strip(), "AUTORIZADA" if c_stat else "IMPORTADA")


def parse_nfe(xml_bytes: bytes) -> dict | None:
    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError:
        return None
    inf = None
    for el in root.iter():
        if local(el.tag) == "infNFe":
            inf = el
            break
    if inf is None:
        return None
    ide = find(inf, "ide")
    total = find(inf, "total/ICMSTot")
    dest = find(inf, "dest")
    chave = (inf.attrib.get("Id") or "").replace("NFe", "")
    if not chave or len(chave) < 44:
        # tenta protNFe
        for el in root.iter():
            if local(el.tag) == "chNFe" and el.text:
                chave = el.text.strip()
                break
    if not chave:
        return None
    protocolo = None
    c_stat = None
    for el in root.iter():
        if local(el.tag) == "nProt" and el.text and not protocolo:
            protocolo = el.text.strip()
        if local(el.tag) == "cStat" and el.text and c_stat is None:
            c_stat = el.text.strip()
    itens = []
    for det in inf:
        if local(det.tag) != "det":
            continue
        prod = find(det, "prod")
        if prod is None:
            continue
        itens.append(
            {
                "sku": text(prod, "cProd"),
                "ean": text(prod, "cEAN"),
                "descricao": text(prod, "xProd"),
                "ncm": text(prod, "NCM"),
                "cfop": text(prod, "CFOP"),
                "unidade": text(prod, "uCom"),
                "quantidade": money(text(prod, "qCom")),
                "valor_unitario": money(text(prod, "vUnCom")),
                "valor_total": money(text(prod, "vProd")),
            }
        )
    tp_amb = text(ide, "tpAmb", "1")
    return {
        "chave": chave[:44],
        "modelo": text(ide, "mod", "55"),
        "serie": text(ide, "serie"),
        "numero": int(text(ide, "nNF", "0") or 0) or None,
        "natureza": text(ide, "natOp"),
        "cfop": itens[0]["cfop"] if itens else None,
        "data_emissao": parse_dh(text(ide, "dhEmi")),
        "ambiente": "producao" if tp_amb == "1" else "homologacao",
        "valor_produtos": money(text(total, "vProd")),
        "valor_total": money(text(total, "vNF")),
        "protocolo": protocolo,
        "status": status_de(c_stat),
        "dest_doc": digitos(text(dest, "CNPJ") or text(dest, "CPF")),
        "dest_nome": text(dest, "xNome"),
        "itens": itens,
    }


def count(cur, sql: str) -> int:
    cur.execute(sql)
    return int(cur.fetchone()[0])


def metricas(cur) -> dict:
    return {
        "notas_fiscais": count(cur, "SELECT COUNT(*) FROM notas_fiscais"),
        "notas_fiscais_itens": count(cur, "SELECT COUNT(*) FROM notas_fiscais_itens"),
        "produtos_sem_ncm": count(cur, "SELECT COUNT(*) FROM produtos WHERE ncm IS NULL OR ncm=''"),
        "nf_autorizadas": count(cur, "SELECT COUNT(*) FROM notas_fiscais WHERE status='AUTORIZADA'"),
        "nf_modelo_55": count(cur, "SELECT COUNT(*) FROM notas_fiscais WHERE modelo='55'"),
        "nf_modelo_65": count(cur, "SELECT COUNT(*) FROM notas_fiscais WHERE modelo='65'"),
    }


def main() -> int:
    zip_path = Path(sys.argv[1]) if len(sys.argv) > 1 else ZIP_DEFAULT
    if not zip_path.is_file():
        print(f"ZIP nao encontrado: {zip_path}", file=sys.stderr)
        return 2

    XML_DIR.mkdir(parents=True, exist_ok=True)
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

    # mapas de match
    cur.execute(
        "SELECT id, REPLACE(REPLACE(REPLACE(COALESCE(cpf_cnpj,''),'.',''),'-',''),'/','') FROM clientes "
        "WHERE cpf_cnpj IS NOT NULL AND cpf_cnpj<>''"
    )
    cliente_por_doc = {digitos(doc): int(cid) for cid, doc in cur.fetchall() if len(digitos(doc)) >= 11}

    cur.execute("SELECT id, contato_id FROM clientes WHERE contato_id IS NOT NULL")
    contato_por_cliente = {int(cid): int(ct) for cid, ct in cur.fetchall()}

    cur.execute("SELECT id, sku FROM produtos WHERE sku IS NOT NULL AND sku<>''")
    prod_por_sku = {str(sku).strip().upper(): int(pid) for pid, sku in cur.fetchall()}
    cur.execute(
        "SELECT id, COALESCE(NULLIF(gtin,''), NULLIF(codigo_barras,'')) FROM produtos "
        "WHERE COALESCE(NULLIF(gtin,''), NULLIF(codigo_barras,'')) IS NOT NULL"
    )
    prod_por_ean = {str(ean).strip(): int(pid) for pid, ean in cur.fetchall() if ean}

    cur.execute("SELECT chave FROM notas_fiscais WHERE chave IS NOT NULL")
    chaves_ok = {str(r[0]) for r in cur.fetchall()}

    stats = {
        "xml_lidos": 0,
        "xml_parse_ok": 0,
        "xml_erro": 0,
        "inseridas": 0,
        "ja_existiam": 0,
        "itens": 0,
        "ncm_produtos": 0,
        "com_cliente": 0,
    }

    insert_nf = """
        INSERT INTO notas_fiscais (
          modelo, numero, serie, chave, status, ambiente, cliente_id, contato_id,
          natureza_operacao, cfop, valor_produtos, valor_total, data_emissao,
          protocolo, xml_path, mensagem_sefaz
        ) VALUES (
          %s,%s,%s,%s,%s,%s,%s,%s,
          %s,%s,%s,%s,%s,
          %s,%s,%s
        )
    """
    insert_item = """
        INSERT INTO notas_fiscais_itens (
          nota_fiscal_id, produto_id, descricao, quantidade, valor_unitario,
          valor_total, ncm, cfop, unidade
        ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
    """

    with zipfile.ZipFile(zip_path, "r") as zf:
        nomes = [n for n in zf.namelist() if n.lower().endswith(".xml") and not n.endswith("/")]
        for idx, nome in enumerate(nomes, 1):
            stats["xml_lidos"] += 1
            try:
                bruto = zf.read(nome)
                dados = parse_nfe(bruto)
                if not dados:
                    stats["xml_erro"] += 1
                    continue
                stats["xml_parse_ok"] += 1
                chave = dados["chave"]
                if chave in chaves_ok:
                    stats["ja_existiam"] += 1
                    continue

                # persiste xml
                alvo = XML_DIR / f"{chave}.xml"
                if not alvo.exists():
                    alvo.write_bytes(bruto)
                rel_path = str(alvo.relative_to(ROOT)).replace("\\", "/")

                cliente_id = cliente_por_doc.get(dados["dest_doc"] or "")
                contato_id = contato_por_cliente.get(cliente_id) if cliente_id else None
                if cliente_id:
                    stats["com_cliente"] += 1

                cur.execute(
                    insert_nf,
                    (
                        (dados["modelo"] or "55")[:2],
                        dados["numero"],
                        (dados["serie"] or None),
                        chave,
                        dados["status"],
                        dados["ambiente"],
                        cliente_id,
                        contato_id,
                        (dados["natureza"] or None),
                        (dados["cfop"] or None),
                        dados["valor_produtos"],
                        dados["valor_total"],
                        dados["data_emissao"],
                        dados["protocolo"],
                        rel_path[:500],
                        f"import zip:{zip_path.name}",
                    ),
                )
                nota_id = int(cur.lastrowid)
                chaves_ok.add(chave)
                stats["inseridas"] += 1

                for item in dados["itens"]:
                    prod_id = None
                    ean = str(item.get("ean") or "").strip()
                    sku = str(item.get("sku") or "").strip().upper()
                    if ean and ean not in ("SEM GTIN", "NONE", "0"):
                        prod_id = prod_por_ean.get(ean)
                    if not prod_id and sku:
                        prod_id = prod_por_sku.get(sku)
                    cur.execute(
                        insert_item,
                        (
                            nota_id,
                            prod_id,
                            (item.get("descricao") or "")[:255],
                            item.get("quantidade"),
                            item.get("valor_unitario"),
                            item.get("valor_total"),
                            item.get("ncm"),
                            item.get("cfop"),
                            (item.get("unidade") or None),
                        ),
                    )
                    stats["itens"] += 1
                    ncm = item.get("ncm")
                    if prod_id and ncm and re.fullmatch(r"\d{8}", str(ncm)):
                        cur.execute(
                            "UPDATE produtos SET ncm=%s WHERE id=%s AND (ncm IS NULL OR ncm='')",
                            (ncm, prod_id),
                        )
                        if cur.rowcount:
                            stats["ncm_produtos"] += 1

                if stats["inseridas"] % BATCH == 0:
                    conn.commit()
                    print(f"[fase3] {idx}/{len(nomes)} xml · inseridas={stats['inseridas']}", flush=True)
            except Exception as ex:  # noqa: BLE001
                stats["xml_erro"] += 1
                conn.rollback()
                if stats["xml_erro"] <= 20:
                    print(f"[fase3] erro {nome}: {ex}", flush=True)

    conn.commit()
    depois = metricas(cur)
    cur.execute(
        """
        INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
        VALUES (
          'FASE3','nfe_xml_olist','ops/tiny-cutover/fase3_ingest_nfe_xml.py',
          %s,%s,'OK',%s,NOW(),NOW()
        )
        """,
        (
            stats["inseridas"],
            stats["xml_erro"],
            json.dumps({"antes": antes, "depois": depois, "stats": stats}, ensure_ascii=False)[:2000],
        ),
    )
    conn.commit()

    relatorio = {"antes": antes, "depois": depois, "stats": stats, "zip": str(zip_path)}
    OUT_JSON.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    texto = json.dumps(relatorio, ensure_ascii=False, indent=2)
    try:
        print(texto)
    except UnicodeEncodeError:
        sys.stdout.buffer.write((texto + "\n").encode("utf-8", errors="replace"))

    cur.close()
    conn.close()
    return 0 if depois["notas_fiscais"] > 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())
