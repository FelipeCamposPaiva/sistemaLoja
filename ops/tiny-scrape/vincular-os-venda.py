"""Grava nas OS o vínculo com a venda de origem do Tiny e inclui as vendas que faltavam."""
import json
import re
from datetime import datetime
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
OS_JSON = ROOT / "docs" / "tiny-fonte" / "OS-TINY.json"
VENDAS_JSON = ROOT / "docs" / "tiny-fonte" / "VENDAS-OS-FALTANDO.json"

SITUACAO = {
    "0": "EM_ABERTO",
    "1": "FATURADO",
}


def props():
    out = {}
    for line in PROPS.read_text(encoding="cp1252").splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        out[k.strip()] = v.strip()
    return out


def conectar():
    cfg = props()
    return pymysql.connect(
        host="127.0.0.1",
        user=cfg["DB_USERNAME"],
        password=cfg["DB_PASSWORD"],
        database="temdetudo_db",
        charset="utf8mb4",
        autocommit=False,
    )


def data_br(texto):
    texto = (texto or "").strip()
    if not re.fullmatch(r"\d{2}/\d{2}/\d{4}", texto):
        return None
    d, m, a = texto.split("/")
    return f"{a}-{m}-{d} 12:00:00"


def dinheiro(texto):
    try:
        return round(float(str(texto or "0").replace(",", ".")), 2)
    except ValueError:
        return 0


def carregar(detalhes):
    try:
        return json.loads(detalhes) if detalhes else {}
    except json.JSONDecodeError:
        return {}


def cliente_id(cur, contato, nome):
    if contato:
        cur.execute("SELECT id FROM clientes WHERE tiny_id=%s LIMIT 1", (contato,))
        row = cur.fetchone()
        if row:
            return row[0]
    if nome:
        cur.execute("SELECT id FROM clientes WHERE LOWER(nome)=LOWER(%s) LIMIT 1", (nome,))
        row = cur.fetchone()
        if row:
            return row[0]
    return None


def importar_vendas(cur):
    if not VENDAS_JSON.exists():
        return {"lidos": 0, "novos": 0}
    doc = json.loads(VENDAS_JSON.read_text(encoding="utf-8"))
    cur.execute(
        """
        SELECT id, numero, JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId'))
        FROM pedidos_venda
        """
    )
    por_olist = {}
    por_numero = {}
    for pid, numero, oid in cur.fetchall():
        if oid:
            por_olist[str(oid)] = pid
        if numero:
            por_numero[str(numero)] = pid

    novos = 0
    for row in doc["itens"]:
        oid = str(row.get("olistId") or "")
        numero = str(row.get("numero") or "")
        if not oid or not numero:
            continue
        if oid in por_olist or numero in por_numero:
            continue
        status = SITUACAO.get(str(row.get("situacao")), "EM_ABERTO")
        detalhes = {
            "itens": [],
            "vendedores": [],
            "poolPct": 0,
            "previsto": "",
            "dataLimiteDespacho": "",
            "rastreio": "",
            "marcadores": "",
            "numeroPedido": numero,
            "uf": row.get("uf") or "",
            "cidade": row.get("cidade") or "",
            "pagamento": "",
            "formaPagamento": "",
            "formaEnvio": "",
            "volumes": "",
            "notaFiscal": "",
            "fantasia": row.get("fantasia") or "",
            "documento": row.get("documento") or "",
            "contatoOlistId": row.get("contatoOlistId") or "",
            "olistId": oid,
            "embalagem": "",
            "condicao": row.get("condicao") or "",
            "naturezaOperacao": row.get("natureza") or "",
        }
        cur.execute(
            """
            INSERT INTO pedidos_venda (
                numero, cliente_id, cliente_nome, data_pedido, valor_total, status,
                vendedor, origem, estoque_lancado, contas_lancadas, detalhes, natureza_operacao
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                numero,
                cliente_id(cur, row.get("contatoOlistId"), row.get("cliente")),
                (row.get("cliente") or "")[:255] or None,
                data_br(row.get("data")),
                dinheiro(row.get("valor")),
                status,
                (row.get("vendedor") or "")[:500] or None,
                "Olist",
                1 if status == "FATURADO" else 0,
                0,
                json.dumps(detalhes, ensure_ascii=False),
                (row.get("natureza") or "")[:180] or None,
            ),
        )
        por_olist[oid] = cur.lastrowid
        por_numero[numero] = cur.lastrowid
        novos += 1
    return {"lidos": len(doc["itens"]), "novos": novos}


def vincular(cur):
    doc = json.loads(OS_JSON.read_text(encoding="utf-8"))
    cur.execute(
        """
        SELECT id, numero, JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId'))
        FROM pedidos_venda
        WHERE detalhes IS NOT NULL
        """
    )
    vendas = {}
    for pid, numero, oid in cur.fetchall():
        if oid:
            vendas[str(oid)] = {"id": pid, "numero": str(numero or "")}

    cur.execute("SELECT id, numero, detalhes FROM ordens_servico")
    por_olist = {}
    por_numero = {}
    atuais = {}
    for oid, numero, detalhes in cur.fetchall():
        atuais[oid] = detalhes or ""
        extra = carregar(detalhes)
        if extra.get("olistId"):
            por_olist[str(extra["olistId"])] = oid
        if numero is not None:
            por_numero[int(numero)] = oid

    vinculadas = 0
    sem_venda = 0
    sem_os = 0
    for row in doc["itens"]:
        os_id = por_olist.get(str(row.get("olistId"))) or (
            por_numero.get(int(row["numero"])) if str(row.get("numero") or "").isdigit() else None
        )
        if not os_id:
            sem_os += 1
            continue
        extra = carregar(atuais.get(os_id))
        venda_id = str(row.get("vendaTinyId") or "")
        extra["origemVenda"] = bool(row.get("origemVenda") or venda_id)
        if venda_id:
            extra["vendaTinyId"] = venda_id
            local = vendas.get(venda_id)
            if local and local["numero"]:
                extra["pedidoVendaId"] = local["id"]
                extra["pedidoNumero"] = local["numero"]
                vinculadas += 1
            else:
                extra.pop("pedidoVendaId", None)
                extra.pop("pedidoNumero", None)
                sem_venda += 1
        else:
            extra.pop("vendaTinyId", None)
            extra.pop("pedidoVendaId", None)
            extra.pop("pedidoNumero", None)
        texto = json.dumps(extra, ensure_ascii=False)
        cur.execute("UPDATE ordens_servico SET detalhes=%s WHERE id=%s", (texto, os_id))
        atuais[os_id] = texto
    return {"vinculadas": vinculadas, "semVendaLocal": sem_venda, "osNaoEncontrada": sem_os}


def main():
    conn = conectar()
    try:
        with conn.cursor() as cur:
            vendas = importar_vendas(cur)
            vinculo = vincular(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    print(json.dumps({"vendas": vendas, "vinculo": vinculo, "em": datetime.now().isoformat(timespec="seconds")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
