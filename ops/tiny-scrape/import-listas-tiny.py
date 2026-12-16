"""Grava produtos e ordens baixados do Olist no MySQL local."""
import json
import re
from datetime import datetime
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
PRODUTOS = ROOT / "docs" / "tiny-fonte" / "PRODUTOS-TINY.json"
ORDENS = ROOT / "docs" / "tiny-fonte" / "OS-TINY.json"

STATUS = {
    "0": "EM_ABERTO",
    "1": "ORCAMENTO",
    "2": "PRONTO",
    "3": "FINALIZADA",
    "4": "NAO_APROVADA",
    "5": "APROVADO",
    "6": "EM_ANDAMENTO",
    "7": "CANCELADA",
}


def props():
    out = {}
    for line in PROPS.read_text(encoding="cp1252").splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        out[k.strip()] = v.strip()
    return out


def dec(valor):
    if valor is None or valor == "":
        return None
    try:
        return round(float(str(valor).replace(",", ".")), 4)
    except ValueError:
        return None


def data_br(texto):
    texto = (texto or "").strip()
    if not re.fullmatch(r"\d{2}/\d{2}/\d{4}", texto):
        return None
    d, m, a = texto.split("/")
    if int(a) < 1990:
        return None
    return f"{a}-{m}-{d}"


def data_hora(texto):
    texto = (texto or "").strip()
    m = re.fullmatch(r"(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})", texto)
    if not m:
        return None
    return f"{m.group(1)} {m.group(2)}"


def ncm(cf):
    digitos = re.sub(r"\D", "", cf or "")
    if len(digitos) == 8:
        return digitos
    bruto = (cf or "").strip()
    return bruto[:20] or None


def corte(texto, maximo):
    if texto is None:
        return None
    t = str(texto).strip()
    if not t or t.upper() in {"SEM GTIN", "SEMGTIN"}:
        return None
    return t[:maximo]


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


def colunas(cur, tabela):
    cur.execute(f"SHOW COLUMNS FROM {tabela}")
    return {row[0] for row in cur.fetchall()}


def importar_produtos(cur):
    doc = json.loads(PRODUTOS.read_text(encoding="utf-8"))
    itens = doc["itens"]
    cols = colunas(cur, "produtos")
    cur.execute("SELECT id, origem_id, sku, codigo_barras FROM produtos")
    por_origem, por_sku, por_ean = {}, {}, {}
    for pid, origem, sku, ean in cur.fetchall():
        if origem:
            por_origem[int(origem)] = pid
        if sku:
            por_sku.setdefault(sku.lower(), pid)
        if ean:
            por_ean.setdefault(ean, pid)

    novos = atualizados = 0
    for p in itens:
        origem = int(p["id"])
        sku = corte(p.get("codigo"), 50)
        ean = corte(p.get("gtin"), 50)
        nome = corte(p.get("nome"), 255)
        if not nome:
            continue
        custo = dec(p.get("precoCustoReal"))
        if custo is None:
            custo = dec(p.get("precoCusto"))
        estoque = dec(p.get("estoqueAtual"))
        if estoque is None:
            estoque = dec(p.get("estoqueDisponivel"))
        ativo = 1 if str(p.get("situacao") or "A").upper() == "A" else 0
        atualizado = data_hora(p.get("dataAlteracao"))
        obs = " | ".join(
            x for x in [
                f"olist-situacao:{p.get('situacao') or ''}",
                f"classe:{p.get('classeProduto') or ''}",
                f"marca:{p.get('marca') or ''}",
                f"atualizado:{p.get('dataAlteracao') or ''}",
                f"codigo-fabricante:{p.get('codigoNoFabricante') or ''}",
            ] if not x.endswith(":")
        )
        dados = {
            "origem_id": origem,
            "sku": sku,
            "codigo_barras": ean,
            "nome": nome,
            "unidade": corte(p.get("unidade") or "UN", 10) or "UN",
            "custo": custo or 0,
            "preco": dec(p.get("preco")) or 0,
            "preco_promocional": dec(p.get("precoPromocional")) or 0,
            "estoque": estoque if estoque is not None else 0,
            "estoque_minimo": dec(p.get("estoqueMinimo")) or 0,
            "localizacao": corte(p.get("localizacao"), 255),
            "ncm": ncm(p.get("cf")),
            "produto_producao": 1 if p.get("classeProduto") == "F" else 0,
            "consome_estoque": 1 if p.get("gerenciarEstoque") == "S" else 0,
            "ativo": ativo,
            "observacoes": obs[:4000],
            "imagem": corte(p.get("miniatura"), 500),
        }
        if atualizado and "criado_em" in cols:
            dados["criado_em"] = atualizado
        pid = por_origem.get(origem) or (por_sku.get(sku.lower()) if sku else None) or (por_ean.get(ean) if ean else None)
        if sku:
            dono = por_sku.get(sku.lower())
            if dono and dono != pid:
                cur.execute("UPDATE produtos SET sku=NULL WHERE id=%s AND sku=%s", (dono, sku))
                por_sku.pop(sku.lower(), None)
        if ean:
            dono = por_ean.get(ean)
            if dono and dono != pid:
                cur.execute("UPDATE produtos SET codigo_barras=NULL WHERE id=%s AND codigo_barras=%s", (dono, ean))
                por_ean.pop(ean, None)
        campos = {k: v for k, v in dados.items() if k in cols}
        if pid:
            if "criado_em" in campos:
                campos.pop("criado_em")
            sets = ", ".join(f"{k}=%s" for k in campos)
            cur.execute(f"UPDATE produtos SET {sets} WHERE id=%s", [*campos.values(), pid])
            if sku:
                por_sku[sku.lower()] = pid
            if ean:
                por_ean[ean] = pid
            atualizados += 1
        else:
            keys = ", ".join(campos)
            marks = ", ".join(["%s"] * len(campos))
            cur.execute(f"INSERT INTO produtos ({keys}) VALUES ({marks})", list(campos.values()))
            novo_id = cur.lastrowid
            por_origem[origem] = novo_id
            if sku:
                por_sku[sku.lower()] = novo_id
            if ean:
                por_ean[ean] = novo_id
            novos += 1
    return {"lidos": len(itens), "novos": novos, "atualizados": atualizados, "capturadoEm": doc.get("capturadoEm")}


def importar_os(cur):
    doc = json.loads(ORDENS.read_text(encoding="utf-8"))
    itens = doc["itens"]
    cols = colunas(cur, "ordens_servico")
    cur.execute("SELECT id, numero, detalhes FROM ordens_servico")
    por_numero = {}
    por_olist = {}
    detalhes_atuais = {}
    for oid, numero, detalhes in cur.fetchall():
        if numero is not None:
            por_numero[int(numero)] = oid
        detalhes_atuais[oid] = detalhes or ""
        try:
            extra = json.loads(detalhes) if detalhes else {}
        except json.JSONDecodeError:
            extra = {}
        if extra.get("olistId"):
            por_olist[str(extra["olistId"])] = oid

    novos = atualizados = 0
    for row in itens:
        numero = int(row["numero"]) if str(row.get("numero") or "").isdigit() else None
        if numero is None:
            continue
        status = STATUS.get(str(row.get("situacao")), "EM_ABERTO")
        cliente = corte(row.get("cliente"), 255)
        extra_ant = {}
        oid = por_olist.get(str(row["olistId"])) or (por_numero.get(numero) if numero is not None else None)
        if oid and detalhes_atuais.get(oid):
            try:
                extra_ant = json.loads(detalhes_atuais[oid])
            except json.JSONDecodeError:
                extra_ant = {}
        extra = dict(extra_ant)
        extra.update({
            "olistId": row.get("olistId"),
            "contatoOlistId": row.get("contatoOlistId"),
            "situacaoOlist": row.get("situacao"),
            "status": status,
            "contasLancadas": bool(row.get("contasLancadas")),
            "contasLancadasVenda": bool(row.get("contasLancadasVenda")),
            "emailTitulo": row.get("emailTitulo") or extra_ant.get("emailTitulo") or "",
            "estoqueLancado": bool(row.get("estoqueLancado")),
            "origemVenda": bool(row.get("origemVenda")),
            "vendaTinyId": row.get("vendaTinyId") or extra_ant.get("vendaTinyId") or "",
            "existeDuplicatas": row.get("existeDuplicatas"),
            "existeEstoque": row.get("existeEstoque"),
            "existeNotaServico": row.get("existeNotaServico"),
            "integracoes": row.get("integracoes") or "",
            "sincronizadoEm": doc.get("capturadoEm"),
        })
        dados = {
            "numero": numero,
            "cliente_nome": cliente,
            "nome_fantasia": corte(row.get("fantasia"), 255),
            "equipamento": corte(row.get("equipamento"), 255),
            "marcadores": corte(row.get("marcadores"), 255),
            "valor": dec(row.get("valor")) or 0,
            "status": status,
            "data_abertura": data_br(row.get("data")),
            "data_previsao": data_br(row.get("dataPrevista")),
            "data_conclusao": data_br(row.get("dataConclusao")),
            "prioridade": "MEDIA",
            "detalhes": json.dumps(extra, ensure_ascii=False),
        }
        campos = {k: v for k, v in dados.items() if k in cols and (v is not None or k.startswith("data_"))}
        if oid:
            sets = ", ".join(f"{k}=%s" for k in campos)
            cur.execute(f"UPDATE ordens_servico SET {sets} WHERE id=%s", [*campos.values(), oid])
            atualizados += 1
        else:
            keys = ", ".join(campos)
            marks = ", ".join(["%s"] * len(campos))
            cur.execute(f"INSERT INTO ordens_servico ({keys}) VALUES ({marks})", list(campos.values()))
            novo = cur.lastrowid
            if numero is not None:
                por_numero[numero] = novo
            por_olist[str(row["olistId"])] = novo
            novos += 1
    return {"lidos": len(itens), "novos": novos, "atualizados": atualizados, "capturadoEm": doc.get("capturadoEm")}


def main():
    conn = conectar()
    try:
        with conn.cursor() as cur:
            prod = importar_produtos(cur)
            os_ = importar_os(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    print(json.dumps({"produtos": prod, "ordens": os_}, ensure_ascii=False))


if __name__ == "__main__":
    main()
