from __future__ import annotations

import re
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"


def digitos(valor) -> str:
    return re.sub(r"\D", "", str(valor or ""))


def _ler_texto(caminho: Path) -> str:
    bruto = caminho.read_bytes()
    for enc in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            return bruto.decode(enc)
        except UnicodeDecodeError:
            continue
    return bruto.decode("utf-8", errors="replace")


def main() -> None:
    props = {}
    for linha in _ler_texto(PROPS).splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        k, v = linha.split("=", 1)
        props[k.strip()] = v.strip()

    conn = pymysql.connect(
        host="127.0.0.1",
        user=props.get("DB_USERNAME") or props.get("spring.datasource.username"),
        password=props.get("DB_PASSWORD") or props.get("spring.datasource.password"),
        database="temdetudo_db",
        charset="utf8mb4",
        autocommit=False,
    )
    cur = conn.cursor()
    cur.execute("SELECT id, tiny_id FROM contatos WHERE tiny_id IS NOT NULL")
    usados = {int(t) for _, t in cur.fetchall()}
    cur.execute("SELECT id, nome, cpf_cnpj FROM contatos WHERE tiny_id IS NULL")
    contatos = cur.fetchall()
    por_doc = {}
    por_nome = {}
    for cid, nome, doc in contatos:
        d = digitos(doc)
        if d and d not in por_doc:
            por_doc[d] = cid
        n = (nome or "").strip().lower()
        if n and n not in por_nome:
            por_nome[n] = cid

    cur.execute("SELECT tiny_id, nome, cpf_cnpj FROM clientes WHERE tiny_id IS NOT NULL")
    updates = []
    for tiny, nome, doc in cur.fetchall():
        tiny = int(tiny)
        if tiny in usados:
            continue
        cid = por_doc.get(digitos(doc)) or por_nome.get((nome or "").strip().lower())
        if not cid:
            continue
        updates.append((tiny, cid))
        usados.add(tiny)

    for tiny, cid in updates:
        cur.execute(
            "UPDATE contatos SET tiny_id=%s WHERE id=%s AND tiny_id IS NULL",
            (tiny, cid),
        )
    conn.commit()
    cur.execute("SELECT COUNT(*) FROM contatos WHERE tiny_id IS NOT NULL")
    print(f"contatos_tiny={cur.fetchone()[0]} updates={len(updates)}")

    cur.execute(
        """
        INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
        SELECT 'CUTOVER','bling_planilhas','ops/import-bling-planilhas.py',
         (SELECT COUNT(*) FROM produtos),0,'OK',
         CONCAT('contatos=',(SELECT COUNT(*) FROM contatos),
                ';contatos_tiny=',(SELECT COUNT(*) FROM contatos WHERE tiny_id IS NOT NULL),
                ';produtos=',(SELECT COUNT(*) FROM produtos),
                ';pedidos=',(SELECT COUNT(*) FROM pedidos_venda),
                ';caixa=',(SELECT COUNT(*) FROM caixa)),
         NOW(),NOW() FROM DUAL
         WHERE NOT EXISTS (
           SELECT 1 FROM migracao_lotes
           WHERE onda='CUTOVER' AND entidade='bling_planilhas' AND DATE(criado_em)=CURDATE()
         )
        """
    )
    conn.commit()
    cur.close()
    conn.close()


if __name__ == "__main__":
    main()
