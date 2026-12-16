"""Grava vendedor, técnico, pagamento e vínculo do cliente lidos do Tiny."""
import json
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
FONTE = ROOT / "docs" / "tiny-fonte" / "ordem-servicos" / "OS-RESTANTE.json"

FORMAS = {
    "887598171": "Dinheiro",
    "887598172": "Cartão de crédito",
    "887598173": "Cartão de débito",
    "887598174": "Boleto",
    "887598175": "Cheque",
    "887598176": "Depósito",
    "887598177": "Crediário",
    "887598178": "Vale-troca",
    "887598179": "Pix",
    "923351698": "Link de pagamento",
    "1": "Múltiplas",
}
CATEGORIAS = {"918183951": "Receita"}
CONTAS = {
    "943651559": "Sicoob Credirochas - Cooperativa de Credito CrediR",
    "922014517": "Nu Pagamentos S.A. - Instituição de Pagamentos",
    "920729201": "Internet Banking Inter",
    "917478228": "Nu Bank - gateway",
    "917477514": "Pag Seguro - gateway",
    "943706093": "Sicoob - gateway",
}
BANDEIRAS = {"1": "Visa", "2": "Mastercard", "5": "Elo"}


def conectar():
    cfg = {}
    for line in PROPS.read_text(encoding="cp1252").splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        cfg[k.strip()] = v.strip()
    return pymysql.connect(
        host="127.0.0.1",
        user=cfg["DB_USERNAME"],
        password=cfg["DB_PASSWORD"],
        database="temdetudo_db",
        charset="utf8mb4",
        autocommit=False,
    )


def data_iso(texto):
    texto = str(texto or "").strip()
    if len(texto) == 10 and texto[2] == "/" and texto[5] == "/":
        d, m, a = texto.split("/")
        return f"{a}-{m}-{d}"
    return None


def condicao(valor):
    texto = str(valor or "").strip()
    if not texto or texto in {"0", "0 0 0"}:
        return ""
    return texto


def main():
    doc = json.loads(FONTE.read_text(encoding="utf-8"))
    conn = conectar()
    cur = conn.cursor()
    cur.execute("SELECT id, tiny_id, nome FROM contatos")
    por_tiny = {}
    por_nome = {}
    for cid, tiny, nome in cur.fetchall():
        if tiny:
            por_tiny[str(tiny)] = cid
        chave = str(nome or "").strip().lower()
        if chave:
            por_nome.setdefault(chave, []).append(cid)

    atualizados = 0
    vinculados = 0
    for item in doc.get("itens") or []:
        cur.execute(
            "SELECT id, cliente_id, cliente_nome, data_conclusao, detalhes FROM ordens_servico WHERE numero=%s",
            (item["numero"],),
        )
        row = cur.fetchone()
        if not row:
            continue
        oid, cliente_id, cliente_nome, data_conclusao, detalhes = row
        extra = json.loads(detalhes or "{}")
        forma = FORMAS.get(str(item.get("formaId") or ""), "")
        categoria = CATEGORIAS.get(str(item.get("categoriaId") or ""), "")
        meio_id = str(item.get("meioId") or "")
        conta_nome = CONTAS.get(meio_id, "")
        meio = {"B": "Banco", "G": "Gateway"}.get(str(item.get("meio") or ""), "")
        bandeira = BANDEIRAS.get(str(item.get("bandeira") or ""), "")
        prazo = condicao(item.get("condicao"))
        vencimento = data_iso(item.get("vencimento"))
        conclusao = data_iso(item.get("dataConclusao"))

        if item.get("vendedor"):
            extra["vendedor"] = item["vendedor"]
        if item.get("desconto"):
            extra["desconto"] = item["desconto"]
        if item.get("comissaoPct"):
            extra["comissaoPct"] = item["comissaoPct"]
        if item.get("valorComissao"):
            extra["valorComissao"] = item["valorComissao"]
        if item.get("tecnico"):
            extra["tecnicos"] = [{"id": item["tecnico"], "nome": item["tecnico"], "pct": 1}]
        if prazo:
            extra["condicao"] = prazo
        if item.get("contatoOlistId"):
            extra["contatoOlistId"] = item["contatoOlistId"]

        pagamento = dict(extra.get("pagamentoOs") or {})
        if meio:
            pagamento["meio"] = meio
        if conta_nome and forma in {"Pix", "Boleto", "Depósito"}:
            pagamento["conta"] = conta_nome
        if conta_nome and forma in {"Cartão de crédito", "Cartão de débito"}:
            pagamento["gateway"] = conta_nome
        if bandeira:
            pagamento["bandeira"] = bandeira
        if vencimento:
            pagamento["vencimento"] = vencimento
        if prazo:
            pagamento["condicao"] = prazo
        if pagamento:
            extra["pagamentoOs"] = pagamento

        novo_cliente = cliente_id
        if not novo_cliente:
            tiny = str(item.get("contatoOlistId") or extra.get("contatoOlistId") or "")
            novo_cliente = por_tiny.get(tiny)
            if not novo_cliente:
                nomes = por_nome.get(str(cliente_nome or "").strip().lower()) or []
                if len(nomes) == 1:
                    novo_cliente = nomes[0]
            if novo_cliente:
                vinculados += 1

        nova_conclusao = data_conclusao or conclusao
        cur.execute(
            """
            UPDATE ordens_servico
            SET cliente_id=COALESCE(%s, cliente_id),
                responsavel=COALESCE(NULLIF(%s, ''), responsavel),
                forma_pagamento=COALESCE(NULLIF(%s, ''), forma_pagamento),
                categoria=COALESCE(NULLIF(%s, ''), categoria),
                data_conclusao=COALESCE(data_conclusao, %s),
                detalhes=%s
            WHERE id=%s
            """,
            (
                novo_cliente,
                item.get("vendedor") or "",
                forma,
                categoria,
                nova_conclusao,
                json.dumps(extra, ensure_ascii=False),
                oid,
            ),
        )
        atualizados += 1

    conn.commit()
    cur.execute("SELECT COUNT(*) FROM ordens_servico WHERE responsavel IS NOT NULL AND responsavel<>''")
    com_vendedor = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM ordens_servico WHERE forma_pagamento IS NOT NULL AND forma_pagamento<>''")
    com_forma = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM ordens_servico WHERE cliente_id IS NULL")
    sem_cliente = cur.fetchone()[0]
    cur.execute(
        "SELECT numero, cliente_id, responsavel, forma_pagamento, categoria FROM ordens_servico WHERE numero IN (1,698,722,723,724) ORDER BY numero"
    )
    print("atualizados", atualizados, "vinculados", vinculados, "vendedor", com_vendedor, "forma", com_forma, "sem_cliente", sem_cliente)
    for row in cur.fetchall():
        print(row)
    conn.close()


if __name__ == "__main__":
    main()
