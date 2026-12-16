#!/usr/bin/env python3
"""Fase 1 — unifica contatos <-> clientes e corrige pedidos órfãos."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = Path(__import__("os").environ.get("ERP_DB_PROPS", ROOT / "backend" / "config" / "local.properties"))
OUT_JSON = ROOT / "docs" / "tiny-fonte" / "FASE1-UNIFICACAO.json"


def digitos(valor) -> str:
    return re.sub(r"\D", "", str(valor or ""))


def norm_nome(valor) -> str:
    return re.sub(r"\s+", " ", str(valor or "").strip().lower())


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


def count(cur, sql: str, args=()) -> int:
    cur.execute(sql, args)
    return int(cur.fetchone()[0])


def metricas(cur) -> dict:
    return {
        "contatos": count(cur, "SELECT COUNT(*) FROM contatos"),
        "clientes": count(cur, "SELECT COUNT(*) FROM clientes"),
        "clientes_sem_contato": count(
            cur,
            """
            SELECT COUNT(*) FROM clientes c
            LEFT JOIN contatos t
              ON t.id = c.contato_id
              OR t.legado_cliente_id = c.id
              OR t.id = c.id
            WHERE t.id IS NULL
            """,
        ),
        "pedidos_sem_cliente": count(
            cur,
            """
            SELECT COUNT(*) FROM pedidos_venda p
            LEFT JOIN clientes c ON c.id = p.cliente_id
            WHERE c.id IS NULL
            """,
        ),
        "legado_nn": count(cur, "SELECT COUNT(*) FROM contatos WHERE legado_cliente_id IS NOT NULL"),
        "contato_id_nn": count(cur, "SELECT COUNT(*) FROM clientes WHERE contato_id IS NOT NULL"),
        "eh_cliente": count(cur, "SELECT COUNT(*) FROM contatos WHERE eh_cliente = 1"),
        "eh_fornecedor": count(cur, "SELECT COUNT(*) FROM contatos WHERE eh_fornecedor = 1"),
        "eh_transportador": count(cur, "SELECT COUNT(*) FROM contatos WHERE eh_transportador = 1"),
    }


def vincular(cur, cliente_id: int, contato_id: int) -> bool:
    """Liga cliente <-> contato respeitando uniques."""
    cur.execute("SELECT contato_id FROM clientes WHERE id=%s", (cliente_id,))
    row = cur.fetchone()
    if not row:
        return False
    if row[0] and int(row[0]) != contato_id:
        return False

    cur.execute(
        "SELECT legado_cliente_id FROM contatos WHERE id=%s",
        (contato_id,),
    )
    legado = cur.fetchone()
    if not legado:
        return False
    if legado[0] is not None and int(legado[0]) != cliente_id:
        # legado ocupado por outro cliente
        cur.execute(
            "UPDATE clientes SET contato_id=%s WHERE id=%s AND contato_id IS NULL",
            (contato_id, cliente_id),
        )
        return cur.rowcount > 0

    cur.execute(
        "UPDATE clientes SET contato_id=%s WHERE id=%s AND (contato_id IS NULL OR contato_id=%s)",
        (contato_id, cliente_id, contato_id),
    )
    cur.execute(
        "UPDATE contatos SET legado_cliente_id=%s, eh_cliente=1 WHERE id=%s "
        "AND (legado_cliente_id IS NULL OR legado_cliente_id=%s)",
        (cliente_id, contato_id, cliente_id),
    )
    return True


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
        "vinculos_tiny": 0,
        "vinculos_doc": 0,
        "vinculos_nome": 0,
        "vinculos_id": 0,
        "contatos_criados": 0,
        "clientes_criados": 0,
        "pedidos_relink": 0,
        "consumidor_final_id": None,
    }

    # --- 1) mesmo id numérico ---
    cur.execute(
        """
        SELECT c.id FROM clientes c
        JOIN contatos t ON t.id = c.id
        WHERE c.contato_id IS NULL
        """
    )
    for (cid,) in cur.fetchall():
        if vincular(cur, int(cid), int(cid)):
            stats["vinculos_id"] += 1

    # --- 2) tiny_id ---
    cur.execute(
        """
        SELECT c.id, t.id FROM clientes c
        JOIN contatos t ON t.tiny_id = c.tiny_id AND c.tiny_id IS NOT NULL
        WHERE c.contato_id IS NULL
          AND (t.legado_cliente_id IS NULL OR t.legado_cliente_id = c.id)
        """
    )
    for cliente_id, contato_id in cur.fetchall():
        if vincular(cur, int(cliente_id), int(contato_id)):
            stats["vinculos_tiny"] += 1

    # --- 3) documento ---
    cur.execute(
        """
        SELECT c.id, c.cpf_cnpj FROM clientes c
        WHERE c.contato_id IS NULL AND c.cpf_cnpj IS NOT NULL AND c.cpf_cnpj <> ''
        """
    )
    orfaos_doc = cur.fetchall()
    cur.execute(
        """
        SELECT id, cpf_cnpj, legado_cliente_id FROM contatos
        WHERE cpf_cnpj IS NOT NULL AND cpf_cnpj <> ''
        """
    )
    por_doc: dict[str, list[tuple[int, int | None]]] = {}
    for cid, doc, legado in cur.fetchall():
        d = digitos(doc)
        if len(d) >= 11:
            por_doc.setdefault(d, []).append((int(cid), int(legado) if legado is not None else None))

    for cliente_id, doc in orfaos_doc:
        d = digitos(doc)
        candidatos = [x for x in por_doc.get(d, []) if x[1] is None or x[1] == cliente_id]
        if len(candidatos) == 1:
            if vincular(cur, int(cliente_id), candidatos[0][0]):
                stats["vinculos_doc"] += 1

    # --- 4) nome exato (só se único) ---
    cur.execute(
        """
        SELECT c.id, c.nome FROM clientes c
        WHERE c.contato_id IS NULL AND c.nome IS NOT NULL AND TRIM(c.nome) <> ''
        """
    )
    orfaos_nome = cur.fetchall()
    cur.execute("SELECT id, nome, legado_cliente_id FROM contatos WHERE nome IS NOT NULL AND TRIM(nome) <> ''")
    por_nome: dict[str, list[tuple[int, int | None]]] = {}
    for cid, nome, legado in cur.fetchall():
        n = norm_nome(nome)
        por_nome.setdefault(n, []).append((int(cid), int(legado) if legado is not None else None))

    for cliente_id, nome in orfaos_nome:
        n = norm_nome(nome)
        candidatos = [x for x in por_nome.get(n, []) if x[1] is None or x[1] == cliente_id]
        if len(candidatos) == 1:
            if vincular(cur, int(cliente_id), candidatos[0][0]):
                stats["vinculos_nome"] += 1

    # --- 5) criar contato para clientes ainda órfãos ---
    cur.execute(
        """
        SELECT c.id, c.nome, c.nome_fantasia, c.cpf_cnpj, c.telefone, c.email, c.cidade, c.estado,
               c.cep, c.endereco, c.tiny_id, c.tipo, c.tipo_pessoa, c.ie, c.inscricao_municipal,
               c.contribuinte, c.lista_preco, c.observacoes, c.ativo, c.vendedor_id
        FROM clientes c
        LEFT JOIN contatos t
          ON t.id = c.contato_id OR t.legado_cliente_id = c.id OR t.id = c.id
        WHERE t.id IS NULL
        """
    )
    for row in cur.fetchall():
        (
            cid, nome, fantasia, doc, tel, email, cidade, estado, cep, endereco,
            tiny, tipo, tipo_pessoa, ie, im, contrib, lista, obs, ativo, vend,
        ) = row
        # evita colisão de tiny_id / doc únicos
        if tiny is not None:
            cur.execute("SELECT id FROM contatos WHERE tiny_id=%s", (tiny,))
            if cur.fetchone():
                tiny = None
        doc_limpo = doc
        if doc_limpo:
            cur.execute(
                "SELECT id FROM contatos WHERE REPLACE(REPLACE(REPLACE(COALESCE(cpf_cnpj,''),'.',''),'-',''),'/','')=%s",
                (digitos(doc_limpo),),
            )
            if cur.fetchone():
                doc_limpo = None
        cur.execute(
            """
            INSERT INTO contatos (
              tipo, nome, fantasia, cpf_cnpj, telefone, email, cidade, estado, cep, endereco,
              tiny_id, ativo, eh_cliente, eh_fornecedor, tipo_pessoa, ie, inscricao_municipal,
              contribuinte, lista_preco, observacoes, vendedor_id, legado_cliente_id
            ) VALUES (
              %s,%s,%s,%s,%s,%s,%s,%s,%s,%s,
              %s,%s,1,0,%s,%s,%s,
              %s,%s,%s,%s,%s
            )
            """,
            (
                (tipo or "cliente")[:30],
                (nome or f"Cliente {cid}")[:150],
                (fantasia or None),
                doc_limpo,
                tel,
                email,
                cidade,
                (estado or None),
                cep,
                endereco,
                tiny,
                1 if ativo is None or ativo else 0,
                tipo_pessoa,
                ie,
                im,
                contrib or "9",
                lista,
                obs,
                vend,
                cid,
            ),
        )
        contato_id = int(cur.lastrowid)
        cur.execute("UPDATE clientes SET contato_id=%s WHERE id=%s", (contato_id, cid))
        stats["contatos_criados"] += 1

    # --- 6) criar clientes para contatos eh_cliente sem cliente ---
    cur.execute(
        """
        SELECT t.id, t.nome, t.fantasia, t.cpf_cnpj, t.telefone, t.email, t.cidade, t.estado,
               t.cep, t.endereco, t.tiny_id, t.tipo, t.tipo_pessoa, t.ie, t.inscricao_municipal,
               t.contribuinte, t.lista_preco, t.observacoes, t.ativo, t.vendedor_id
        FROM contatos t
        LEFT JOIN clientes c
          ON c.contato_id = t.id OR c.id = t.legado_cliente_id OR c.id = t.id
          OR (c.tiny_id IS NOT NULL AND t.tiny_id IS NOT NULL AND c.tiny_id = t.tiny_id)
        WHERE t.eh_cliente = 1 AND c.id IS NULL
        """
    )
    for row in cur.fetchall():
        (
            tid, nome, fantasia, doc, tel, email, cidade, estado, cep, endereco,
            tiny, tipo, tipo_pessoa, ie, im, contrib, lista, obs, ativo, vend,
        ) = row
        if tiny is not None:
            cur.execute("SELECT id FROM clientes WHERE tiny_id=%s", (tiny,))
            if cur.fetchone():
                tiny = None
        doc_limpo = doc
        if doc_limpo:
            cur.execute("SELECT id FROM clientes WHERE cpf_cnpj=%s", (doc_limpo,))
            if cur.fetchone():
                doc_limpo = None
        cur.execute(
            """
            INSERT INTO clientes (
              nome, nome_fantasia, cpf_cnpj, telefone, email, cidade, estado, cep, endereco,
              tiny_id, tipo, tipo_pessoa, ie, inscricao_municipal, contribuinte, lista_preco,
              observacoes, ativo, vendedor_id, contato_id
            ) VALUES (
              %s,%s,%s,%s,%s,%s,%s,%s,%s,
              %s,%s,%s,%s,%s,%s,%s,
              %s,%s,%s,%s
            )
            """,
            (
                (nome or f"Contato {tid}")[:150],
                fantasia,
                doc_limpo,
                tel,
                email,
                cidade,
                estado,
                cep,
                endereco,
                tiny,
                tipo or "cliente",
                tipo_pessoa,
                ie,
                im,
                contrib or "9",
                lista,
                obs,
                1 if ativo is None or ativo else 0,
                vend,
                tid,
            ),
        )
        cliente_id = int(cur.lastrowid)
        cur.execute(
            "UPDATE contatos SET legado_cliente_id=%s WHERE id=%s AND legado_cliente_id IS NULL",
            (cliente_id, tid),
        )
        stats["clientes_criados"] += 1

    # --- 7) pedidos sem cliente: garantir Consumidor Final + match por nome ---
    cur.execute(
        "SELECT id FROM clientes WHERE LOWER(TRIM(nome)) IN ('consumidor final','consumidor') LIMIT 1"
    )
    row = cur.fetchone()
    if row:
        consumidor_id = int(row[0])
    else:
        cur.execute(
            "INSERT INTO clientes (nome, tipo, ativo, consumidor_final) VALUES ('Consumidor Final','cliente',1,1)"
        )
        consumidor_id = int(cur.lastrowid)
        cur.execute(
            """
            INSERT INTO contatos (tipo, nome, ativo, eh_cliente, legado_cliente_id)
            VALUES ('cliente','Consumidor Final',1,1,%s)
            """,
            (consumidor_id,),
        )
        contato_id = int(cur.lastrowid)
        cur.execute("UPDATE clientes SET contato_id=%s WHERE id=%s", (contato_id, consumidor_id))
        stats["clientes_criados"] += 1
        stats["contatos_criados"] += 1
    stats["consumidor_final_id"] = consumidor_id

    cur.execute("SELECT id, nome FROM clientes WHERE nome IS NOT NULL AND TRIM(nome) <> ''")
    clientes_por_nome: dict[str, list[int]] = {}
    for cid, nome in cur.fetchall():
        clientes_por_nome.setdefault(norm_nome(nome), []).append(int(cid))

    cur.execute(
        """
        SELECT p.id, p.cliente_nome FROM pedidos_venda p
        LEFT JOIN clientes c ON c.id = p.cliente_id
        WHERE c.id IS NULL
        """
    )
    for pedido_id, cliente_nome in cur.fetchall():
        n = norm_nome(cliente_nome)
        if not n or n in ("consumidor final", "consumidor"):
            cur.execute(
                "UPDATE pedidos_venda SET cliente_id=%s, cliente_nome=COALESCE(NULLIF(cliente_nome,''),'Consumidor Final') WHERE id=%s",
                (consumidor_id, pedido_id),
            )
            stats["pedidos_relink"] += 1
            continue
        ids = clientes_por_nome.get(n, [])
        if len(ids) == 1:
            cur.execute(
                "UPDATE pedidos_venda SET cliente_id=%s WHERE id=%s",
                (ids[0], pedido_id),
            )
            stats["pedidos_relink"] += 1
            continue
        # cria cliente+contato a partir do nome do pedido
        cur.execute(
            "INSERT INTO clientes (nome, tipo, ativo, consumidor_final) VALUES (%s,'cliente',1,1)",
            ((cliente_nome or "Cliente pedido")[:150],),
        )
        novo_id = int(cur.lastrowid)
        cur.execute(
            """
            INSERT INTO contatos (tipo, nome, ativo, eh_cliente, legado_cliente_id)
            VALUES ('cliente',%s,1,1,%s)
            """,
            ((cliente_nome or "Cliente pedido")[:150], novo_id),
        )
        contato_id = int(cur.lastrowid)
        cur.execute("UPDATE clientes SET contato_id=%s WHERE id=%s", (contato_id, novo_id))
        cur.execute("UPDATE pedidos_venda SET cliente_id=%s WHERE id=%s", (novo_id, pedido_id))
        clientes_por_nome.setdefault(n, []).append(novo_id)
        stats["clientes_criados"] += 1
        stats["contatos_criados"] += 1
        stats["pedidos_relink"] += 1

    # --- 8) flags: cliente com vínculo => eh_cliente ---
    cur.execute(
        """
        UPDATE contatos t
        JOIN clientes c ON c.contato_id = t.id OR c.id = t.legado_cliente_id
        SET t.eh_cliente = 1
        WHERE COALESCE(t.eh_cliente,0) = 0
        """
    )
    stats["flags_eh_cliente"] = cur.rowcount

    conn.commit()
    depois = metricas(cur)

    cur.execute(
        """
        INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
        VALUES (
          'FASE1','unificar_contatos_clientes','ops/tiny-cutover/fase1_unificar_contatos_clientes.py',
          %s,0,'OK',%s,NOW(),NOW()
        )
        """,
        (
            stats["vinculos_tiny"]
            + stats["vinculos_doc"]
            + stats["vinculos_nome"]
            + stats["vinculos_id"]
            + stats["contatos_criados"]
            + stats["clientes_criados"]
            + stats["pedidos_relink"],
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
    ok = depois["clientes_sem_contato"] == 0 and depois["pedidos_sem_cliente"] == 0
    return 0 if ok else 2


if __name__ == "__main__":
    raise SystemExit(main())
