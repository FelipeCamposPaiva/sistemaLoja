"""Ingere docs/tiny-fonte/NOTAS-ENTRADA-OLIST.json → MySQL notas_entrada (+ seed front)."""
from __future__ import annotations

import json
import re
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "docs/tiny-fonte/NOTAS-ENTRADA-OLIST.json"
SEED = ROOT / "docs/tiny-fonte/NOTAS-ENTRADA-SEED.json"

SIT = {
    "1": ("pendente", "PENDENTE"),
    "2": ("emitida", "RECEBIDA"),
    "3": ("cancelada", "CANCELADA"),
    "4": ("cancelada", "CANCELADA"),
    "5": ("pendente", "PENDENTE"),
    "6": ("cancelada", "CANCELADA"),
    "7": ("pendente", "PENDENTE"),
    "8": ("registrada", "LANÇADA"),
    "9": ("registrada", "LANÇADA"),
}


def props():
    raw = (ROOT / "backend/config/local.properties").read_bytes()
    text = raw.decode("cp1252", errors="replace")
    out = {}
    for line in text.splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip()
    return out


def money(v) -> Decimal:
    if v is None or v == "":
        return Decimal("0")
    s = str(v).strip().replace("R$", "").replace(" ", "")
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        return Decimal(s)
    except InvalidOperation:
        return Decimal("0")


def badges(txt: str) -> list[str]:
    t = (txt or "").upper().replace(" ", "")
    out = []
    for code in ("CC", "E", "C", "P", "M", "D", "S"):
        if code in t:
            out.append(code)
            t = t.replace(code, "", 1)
    return out


def parse_html_rows(html: str) -> list[dict]:
    rows = []
    for m in re.finditer(
        r"data-id=['\"](\d+)['\"][^>]*data-valor=['\"]([^'\"]*)['\"][^>]*data-situacao=['\"]([^'\"]*)['\"][^>]*"
        r"data-notatipo=['\"]([^'\"]*)['\"][^>]*data-modelo=['\"]([^'\"]*)['\"][^>]*data-numero=['\"]([^'\"]*)['\"][^>]*"
        r"data-dataemissao=['\"]([^'\"]*)['\"][^>]*data-tipologistica=['\"]([^'\"]*)['\"][^>]*"
        r"data-idcontato=['\"]([^'\"]*)['\"][^>]*data-nome=['\"]([^'\"]*)['\"]",
        html,
        re.I,
    ):
        rows.append(
            {
                "id": m.group(1),
                "valor": m.group(2),
                "situacao": m.group(3),
                "notaTipo": m.group(4),
                "modelo": m.group(5),
                "numero": m.group(6),
                "dataEmissao": m.group(7),
                "idContato": m.group(9),
                "nome": m.group(10).replace("&amp;", "&"),
            }
        )
    # fallback looser
    if not rows:
        for m in re.finditer(
            r"data-id=['\"](\d+)['\"][\s\S]{0,400}?data-numero=['\"]([^'\"]*)['\"][\s\S]{0,200}?"
            r"data-dataemissao=['\"]([^'\"]*)['\"][\s\S]{0,200}?data-nome=['\"]([^'\"]*)['\"][\s\S]{0,120}?"
            r"data-valor=['\"]([^'\"]*)['\"][\s\S]{0,80}?data-situacao=['\"]([^'\"]*)['\"]",
            html,
            re.I,
        ):
            rows.append(
                {
                    "id": m.group(1),
                    "numero": m.group(2),
                    "dataEmissao": m.group(3),
                    "nome": m.group(4).replace("&amp;", "&"),
                    "valor": m.group(5),
                    "situacao": m.group(6),
                    "modelo": "55",
                    "idContato": None,
                }
            )
    return rows


def normalize(row: dict) -> dict:
    cells = row.get("cells") or []
    uf = row.get("uf") or ""
    if not uf:
        for c in cells:
            if re.fullmatch(r"[A-Z]{2}", c or ""):
                uf = c
                break
    integ = badges(cells[10] if len(cells) > 10 else row.get("integracoes") or "")
    sit = str(row.get("situacao") or "")
    front_st, api_st = SIT.get(sit, ("registrada", "LANÇADA"))
    data = (row.get("dataEmissao") or "")[:10]
    if data and "/" in data:
        # dd/mm/yyyy
        try:
            data = datetime.strptime(data, "%d/%m/%Y").strftime("%Y-%m-%d")
        except ValueError:
            data = data[:10]
    valor = money(row.get("valor") or (cells[7] if len(cells) > 7 else 0))
    return {
        "tiny_id": int(row["id"]) if row.get("id") and str(row["id"]).isdigit() else None,
        "numero": str(row.get("numero") or "").strip(),
        "data_emissao": data or None,
        "remetente": (row.get("nome") or row.get("remetente") or "").strip(),
        "contato_tiny": int(row["idContato"]) if str(row.get("idContato") or "").isdigit() else None,
        "uf": uf,
        "valor": valor,
        "modelo": str(row.get("modelo") or "55"),
        "situacao_tiny": sit,
        "status_front": front_st,
        "status_api": api_st,
        "integracoes": integ,
        "serie": "1",
    }


def main():
    data = json.loads(SRC.read_text(encoding="utf-8"))
    by_id: dict[str, dict] = {}

    # rows do scrape DOM
    for r in data.get("rows") or []:
        if not r.get("id"):
            continue
        by_id[str(r["id"])] = r

    # HTML das respostas API
    parsed = data.get("parsed")
    if isinstance(parsed, dict):
        resp = parsed.get("response") or []
        if isinstance(resp, list):
            for item in resp:
                html = item.get("val") if isinstance(item, dict) else None
                if isinstance(html, str) and "data-id" in html:
                    for r in parse_html_rows(html):
                        by_id[str(r["id"])] = {**by_id.get(str(r["id"]), {}), **r}

    # networkCaptures preview too short; skip

    notas = [normalize(r) for r in by_id.values() if r.get("id")]
    notas = [n for n in notas if n["tiny_id"] and n["numero"]]
    notas.sort(key=lambda n: (n["data_emissao"] or "", n["tiny_id"]), reverse=True)
    print(f"unicas={len(notas)}")

    p = props()
    cn = pymysql.connect(
        host="127.0.0.1",
        user=p.get("DB_USERNAME") or p.get("spring.datasource.username"),
        password=p.get("DB_PASSWORD") or p.get("spring.datasource.password"),
        database="temdetudo_db",
        charset="utf8mb4",
        autocommit=False,
    )
    cur = cn.cursor()

    # map contato tiny → contatos.id
    cur.execute("SELECT id, tiny_id FROM contatos WHERE tiny_id IS NOT NULL")
    contato_map = {int(t): int(i) for i, t in cur.fetchall() if t}

    inserted = updated = 0
    seed = []
    for n in notas:
        fornecedor_id = contato_map.get(n["contato_tiny"]) if n["contato_tiny"] else None
        obs = json.dumps(
            {
                "remetente": n["remetente"],
                "uf": n["uf"],
                "cnpj": "",
                "chave": "",
                "serie": n["serie"],
                "natureza": "Compra de mercadorias",
                "marcadores": [],
                "integracoes": n["integracoes"],
                "xml": True,
                "situacaoTiny": n["situacao_tiny"],
                "tinyId": n["tiny_id"],
                "observacao": "Importado Olist notas_entrada",
            },
            ensure_ascii=False,
        )
        dt = None
        if n["data_emissao"]:
            dt = f"{n['data_emissao']} 12:00:00"

        cur.execute("SELECT id FROM notas_entrada WHERE tiny_id=%s LIMIT 1", (n["tiny_id"],))
        row = cur.fetchone()
        if row:
            cur.execute(
                """
                UPDATE notas_entrada SET
                  numero_nf=%s, fornecedor_id=COALESCE(%s, fornecedor_id), contato_id=COALESCE(%s, contato_id),
                  data_emissao=COALESCE(%s, data_emissao), data_entrada=COALESCE(%s, data_entrada),
                  valor_produtos=%s, valor_total=%s, status=%s, observacao=%s,
                  serie=%s, modelo=%s, atualizado_em=NOW()
                WHERE id=%s
                """,
                (
                    n["numero"],
                    fornecedor_id,
                    fornecedor_id,
                    dt,
                    dt,
                    n["valor"],
                    n["valor"],
                    n["status_api"],
                    obs,
                    n["serie"],
                    n["modelo"],
                    row[0],
                ),
            )
            db_id = row[0]
            updated += 1
        else:
            cur.execute(
                """
                INSERT INTO notas_entrada
                  (numero_nf, fornecedor_id, contato_id, data_emissao, data_entrada,
                   valor_produtos, valor_frete, valor_desconto, valor_total, status, observacao,
                   tiny_id, serie, modelo, estoque_lancado, financeiro_lancado, atualizado_em)
                VALUES (%s,%s,%s,%s,%s,%s,0,0,%s,%s,%s,%s,%s,%s,%s,%s,NOW())
                """,
                (
                    n["numero"],
                    fornecedor_id,
                    fornecedor_id,
                    dt,
                    dt,
                    n["valor"],
                    n["valor"],
                    n["status_api"],
                    obs,
                    n["tiny_id"],
                    n["serie"],
                    n["modelo"],
                    1 if "E" in n["integracoes"] else 0,
                    1 if ("C" in n["integracoes"] or "CC" in n["integracoes"]) else 0,
                ),
            )
            db_id = cur.lastrowid
            inserted += 1

        seed.append(
            {
                "id": db_id,
                "backendId": db_id,
                "tinyId": n["tiny_id"],
                "numero": n["numero"],
                "serie": n["serie"],
                "dataEmissao": n["data_emissao"],
                "dataEntrada": n["data_emissao"],
                "remetente": n["remetente"],
                "cnpj": "",
                "uf": n["uf"],
                "valor": float(n["valor"]),
                "chave": "",
                "natureza": "Compra de mercadorias",
                "marcadores": [],
                "observacao": "",
                "status": n["status_front"],
                "integracoes": n["integracoes"],
                "xml": True,
                "fornecedorId": fornecedor_id,
            }
        )

    cn.commit()
    cur.execute("SELECT COUNT(*) FROM notas_entrada")
    total = cur.fetchone()[0]
    cn.close()

    SEED.write_text(json.dumps({"capturedAt": datetime.now().isoformat(), "total": len(seed), "itens": seed}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"inserted={inserted} updated={updated} db_total={total} seed={SEED}")


if __name__ == "__main__":
    main()
