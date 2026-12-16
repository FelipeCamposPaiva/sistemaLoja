#!/usr/bin/env python3
"""Fase 4a — completa empresas (emitente Tem de Tudo) a partir dos XML próprios."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree as ET

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
XML_DIR = ROOT / "Olist" / "_extract" / "nfes"
OUT = ROOT / "docs" / "tiny-fonte" / "FASE4-EMPRESA-EMITENTE.json"
CNPJ_ALVO = "40424076000169"


def ler_props() -> dict:
    bruto = PROPS.read_bytes()
    for enc in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            texto = bruto.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        texto = bruto.decode("latin-1", errors="replace")
    dados = {}
    for linha in texto.splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        k, v = linha.split("=", 1)
        dados[k.strip()] = v.strip()
    return dados


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1] if "}" in tag else tag


def text_child(el: ET.Element | None, name: str) -> str | None:
    if el is None:
        return None
    for child in list(el):
        if local(child.tag) == name and child.text and child.text.strip():
            return child.text.strip()
    return None


def parse_emit(path: Path) -> dict | None:
    try:
        root = ET.fromstring(path.read_bytes())
    except ET.ParseError:
        return None
    emit = None
    for el in root.iter():
        if local(el.tag) == "emit":
            emit = el
            break
    if emit is None:
        return None
    ender = None
    for child in list(emit):
        if local(child.tag) == "enderEmit":
            ender = child
            break
    cnpj = re.sub(r"\D", "", text_child(emit, "CNPJ") or "")
    if cnpj != CNPJ_ALVO:
        return None
    return {
        "cnpj": cnpj,
        "razao": text_child(emit, "xNome"),
        "fantasia": text_child(emit, "xFant"),
        "ie": text_child(emit, "IE"),
        "crt": text_child(emit, "CRT"),
        "logradouro": text_child(ender, "xLgr"),
        "numero": text_child(ender, "nro"),
        "complemento": text_child(ender, "xCpl"),
        "bairro": text_child(ender, "xBairro"),
        "cidade": text_child(ender, "xMun"),
        "cMun": text_child(ender, "cMun"),
        "uf": text_child(ender, "UF"),
        "cep": re.sub(r"\D", "", text_child(ender, "CEP") or ""),
        "fone": text_child(ender, "fone"),
        "xml": str(path.relative_to(ROOT)).replace("\\", "/"),
    }


def main() -> int:
    if not XML_DIR.is_dir():
        print("XML_DIR ausente", file=sys.stderr)
        return 2
    emitente = None
    # NFC-e/NF-e próprias: CNPJ do emitente na chave (posições 6-19)
    for path in XML_DIR.glob("*.xml"):
        nome = path.stem
        if len(nome) >= 20 and nome[6:20] == CNPJ_ALVO:
            emitente = parse_emit(path)
            if emitente:
                break
    if emitente is None:
        for path in XML_DIR.glob("*.xml"):
            emitente = parse_emit(path)
            if emitente:
                break
    if not emitente:
        print("Emitente Tem de Tudo nao encontrado nos XML", file=sys.stderr)
        return 2

    cfg = ler_props()
    cn = pymysql.connect(
        host="127.0.0.1",
        user=cfg.get("DB_USERNAME") or cfg.get("spring.datasource.username"),
        password=cfg.get("DB_PASSWORD") or cfg.get("spring.datasource.password"),
        database="temdetudo_db",
        charset="utf8mb4",
        autocommit=False,
    )
    cur = cn.cursor()
    cur.execute(
        "SELECT id, cnpj, razao_social, inscricao_estadual, endereco, cidade, uf, cep, crt FROM empresas WHERE id=1"
    )
    antes = cur.fetchone()
    endereco = " ".join(
        x for x in [emitente.get("logradouro"), emitente.get("numero"), emitente.get("bairro")] if x
    ).strip()
    cur.execute(
        """
        UPDATE empresas SET
          razao_social=%s,
          nome_fantasia=COALESCE(NULLIF(%s,''), nome_fantasia),
          cnpj=%s,
          inscricao_estadual=%s,
          endereco=%s,
          cidade=%s,
          uf=%s,
          cep=%s,
          telefone=COALESCE(NULLIF(%s,''), telefone),
          crt=%s,
          ambiente_nf='homologacao',
          atualizado_em=NOW()
        WHERE id=1
        """,
        (
            emitente.get("razao") or "Tem de Tudo",
            emitente.get("fantasia"),
            emitente["cnpj"],
            emitente.get("ie"),
            endereco or None,
            emitente.get("cidade"),
            emitente.get("uf"),
            emitente.get("cep") or None,
            emitente.get("fone"),
            emitente.get("crt"),
        ),
    )
    extras = {
        "nfe_codigo_municipio": emitente.get("cMun") or "",
        "nfe_serie_55": "1",
        "nfce_serie_65": "1",
    }
    cur.execute(
        "SELECT COALESCE(MAX(numero),0)+1 FROM notas_fiscais WHERE modelo='55' AND chave LIKE %s",
        (f"______{CNPJ_ALVO}%",),
    )
    extras["nfe_proximo_numero_55"] = str(cur.fetchone()[0])
    cur.execute(
        "SELECT COALESCE(MAX(numero),0)+1 FROM notas_fiscais WHERE modelo='65' AND chave LIKE %s",
        (f"______{CNPJ_ALVO}%",),
    )
    extras["nfce_proximo_numero_65"] = str(cur.fetchone()[0])
    for chave, valor in extras.items():
        cur.execute(
            """
            INSERT INTO parametros_sistema (empresa_id, modulo, chave, valor, atualizado_em)
            VALUES (1, 'fiscal', %s, %s, NOW())
            ON DUPLICATE KEY UPDATE valor=VALUES(valor), atualizado_em=NOW()
            """,
            (chave, valor),
        )
    cur.execute(
        """
        INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
        VALUES ('FASE4','empresa_emitente_xml','ops/tiny-cutover/fase4_empresa_emitente_from_xml.py',1,0,'OK',%s,NOW(),NOW())
        """,
        (json.dumps({"emitente": emitente, "extras": extras}, ensure_ascii=False)[:2000],),
    )
    cn.commit()
    cur.execute(
        "SELECT id, razao_social, cnpj, inscricao_estadual, endereco, cidade, uf, cep, crt FROM empresas WHERE id=1"
    )
    depois = cur.fetchone()
    rel = {
        "antes": {
            "id": antes[0],
            "cnpj": antes[1],
            "razao": antes[2],
            "ie": antes[3],
            "endereco": antes[4],
            "cidade": antes[5],
            "uf": antes[6],
            "cep": antes[7],
            "crt": antes[8],
        },
        "depois": {
            "id": depois[0],
            "razao": depois[1],
            "cnpj": depois[2],
            "ie": depois[3],
            "endereco": depois[4],
            "cidade": depois[5],
            "uf": depois[6],
            "cep": depois[7],
            "crt": depois[8],
        },
        "emitenteXml": emitente,
        "parametros": extras,
    }
    OUT.write_text(json.dumps(rel, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(rel, ensure_ascii=False, indent=2))
    cur.close()
    cn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
