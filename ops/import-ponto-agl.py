"""Importa o espelho do relógio AGL para frontend/src/constants/pontoPlanilhas.js.

Fontes (SpreadsheetML com extensão .xls + log TSV):
  AGL_001 (2).TXT          batidas brutas
  Utilizador (2).xls       cadastro do relógio
  Turno&&Dept.xls          turno e departamento
  09-Relatorio (2).xls     setembro/2026
  10-Relatorio (2).xls     outubro/2026
  10-Cronograma.xls        escala de outubro/2026

As batidas do TXT são a fonte. Relatórios e cronograma conferem nomes, turno e escala.
"""
from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta
from pathlib import Path

DESKTOP = Path(r"D:\ITENS_AREA_TRABALHO\Desktop")
TXT = DESKTOP / "AGL_001 (2).TXT"
UTIL = DESKTOP / "Utilizador (2).xls"
TURNO = DESKTOP / "Turno&&Dept.xls"
CRONO = DESKTOP / "10-Cronograma.xls"
REL_09 = DESKTOP / "09-Relatorio (2).xls"
REL_10 = DESKTOP / "10-Relatorio (2).xls"
PLANILHA = Path(r"C:\Projetos\ERP-TemDeTudo\frontend\src\constants\pontoPlanilhas.js")

NS = {"ss": "urn:schemas-microsoft-com:office:spreadsheet"}
JANELA = timedelta(minutes=3)
INICIO = "2026-09-01"
FIM = "2026-10-31"

# EnNo do relógio -> funcionário já cadastrado no RH.
MAPA = {
    "1": {"id": "90", "nome": "FELIPE CAMPOS PAIVA"},
    "3": {"id": "105", "nome": "GABRIELA FERREIRA DE PAULA"},
    "4": {"id": "216", "nome": "NADIA CRISTINA LOPES DO CARMO CORDEIRO"},
    "5": {"id": "23", "nome": "ARTHUR BRITO DE JESUS"},
}


def linhas_xml(path: Path):
    root = ET.parse(path).getroot()
    folhas = []
    for ws in root.findall("ss:Worksheet", NS):
        nome = ws.attrib.get("{urn:schemas-microsoft-com:office:spreadsheet}Name", "?")
        table = ws.find("ss:Table", NS)
        parsed = []
        if table is not None:
            for row in table.findall("ss:Row", NS):
                cells = []
                col = 1
                for cell in row.findall("ss:Cell", NS):
                    idx = cell.attrib.get("{urn:schemas-microsoft-com:office:spreadsheet}Index")
                    if idx:
                        col = int(idx)
                    data = cell.find("ss:Data", NS)
                    text = "" if data is None or data.text is None else str(data.text).strip()
                    span = int(cell.attrib.get("{urn:schemas-microsoft-com:office:spreadsheet}MergeAcross", "0"))
                    while len(cells) < col - 1:
                        cells.append("")
                    cells.append(text)
                    for _ in range(span):
                        cells.append("")
                    col += 1 + span
                parsed.append(cells)
        folhas.append((nome, parsed))
    return folhas


def cel(row, i):
    return row[i].strip() if i < len(row) and row[i] else ""


def ler_utilizadores():
    _, rows = linhas_xml(UTIL)[0]
    gente = []
    for row in rows:
        if cel(row, 0).isdigit() and cel(row, 2):
            gente.append({"no": cel(row, 0), "id": cel(row, 1), "nome": cel(row, 2), "dept": cel(row, 3)})
    return gente


def ler_turno():
    _, rows = linhas_xml(TURNO)[0]
    for row in rows:
        if cel(row, 4) == "Turno 1":
            def hm(v):
                if "T" not in v:
                    return ""
                return v.split("T", 1)[1][:5]

            return {
                "nome": "Turno 1",
                "dept": "Dept 1",
                "periodos": [f"{hm(cel(row, 5))}-{hm(cel(row, 6))}", f"{hm(cel(row, 7))}-{hm(cel(row, 8))}"],
            }
    return {"nome": "Turno 1", "dept": "Dept 1", "periodos": []}


def ler_cronograma():
    _, rows = linhas_xml(CRONO)[0]
    escala = {}
    for row in rows:
        if not cel(row, 0).isdigit():
            continue
        dias = []
        for dia in range(1, 32):
            dias.append(cel(row, 3 + dia - 1) or "0")
        escala[cel(row, 0)] = "".join(dias)
    return escala


def ler_batidas():
    grupos = {}
    for linha in TXT.read_text(encoding="utf-8").splitlines()[1:]:
        partes = linha.split("\t")
        if len(partes) < 7:
            continue
        enno, nome, quando = partes[2].strip(), partes[3].strip(), partes[6].strip()
        dt = datetime.strptime(quando, "%Y/%m/%d %H:%M:%S")
        grupos.setdefault((enno, nome, dt.date().isoformat()), []).append(dt)
    return grupos


def agrupar(momentos):
    """Junta batidas seguidas com até 3 minutos entre uma e a próxima. Fica a primeira."""
    saida = []
    ultimo = None
    for dt in sorted(momentos):
        if ultimo is not None and dt - ultimo <= JANELA:
            ultimo = dt
            continue
        saida.append(dt)
        ultimo = dt
    return saida


def hhmmss(dt):
    return dt.strftime("%H:%M:%S")


def minutos(hora):
    h, m, *_ = hora.split(":")
    return int(h) * 60 + int(m)


def encaixar(momentos):
    horas = [hhmmss(dt) for dt in momentos]
    vazio = {"e1": "", "s1": "", "e2": "", "s2": ""}
    if not horas:
        return vazio, []
    if len(horas) == 1:
        return {**vazio, "e1": horas[0]}, []
    if len(horas) == 2:
        return {**vazio, "e1": horas[0], "s2": horas[1]}, []
    if len(horas) == 3:
        return {**vazio, "e1": horas[0], "s1": horas[1], "s2": horas[2]}, []
    if len(horas) == 4:
        return {"e1": horas[0], "s1": horas[1], "e2": horas[2], "s2": horas[3]}, []
    e1, s2 = horas[0], horas[-1]
    meio = horas[1:-1]
    antes = [t for t in meio if minutos(t) <= 13 * 60 + 30]
    s1 = antes[-1] if antes else meio[0]
    depois = [t for t in meio if minutos(t) > minutos(s1)]
    e2 = depois[0] if depois else ""
    usados = {e1, s1, e2, s2}
    extras = [t for t in horas if t not in usados]
    return {"e1": e1, "s1": s1, "e2": e2, "s2": s2}, extras


def dia_lixo(dia):
    if not isinstance(dia, dict):
        return False
    horas = [str(dia.get(k) or "") for k in ("e1", "s1", "e2", "s2")]
    if any(h not in ("", "00:00:00") for h in horas):
        return False
    texto = str(dia.get("justificativa") or "")
    if "1899" in texto:
        return True
    return all(h == "00:00:00" for h in horas) and dia.get("status") == "ok"


def carregar_planilha():
    bruto = PLANILHA.read_text(encoding="utf-8")
    inicio = bruto.index("{")
    fim = bruto.rindex("}")
    return json.loads(bruto[inicio : fim + 1])


def main():
    gente = ler_utilizadores()
    turno = ler_turno()
    escala = ler_cronograma()
    batidas = ler_batidas()
    base = carregar_planilha()
    resumo = []

    por_pessoa = {}
    sem_mapa = []
    for (enno, nome, iso), momentos in sorted(batidas.items()):
        if enno not in MAPA:
            sem_mapa.append((enno, nome, iso, len(momentos)))
            continue
        marcas = agrupar(momentos)
        slots, extras = encaixar(marcas)
        just = ""
        if extras:
            just = "Batidas extras: " + ", ".join(h[:5] for h in extras)
        por_pessoa.setdefault(enno, {})[iso] = {
            **slots,
            "justificativa": just,
            "status": "ok",
            "local": "Relógio AGL",
        }

    for enno, info in MAPA.items():
        fid = info["id"]
        atual = base.get(fid) or {"nome": info["nome"], "arquivo": TXT.name, "dias": {}}
        dias = atual.setdefault("dias", {})
        novos = por_pessoa.get(enno, {})
        removidos = 0
        for iso in list(dias):
            if INICIO <= iso <= FIM and iso not in novos and dia_lixo(dias[iso]):
                del dias[iso]
                removidos += 1
        dias.update(novos)
        atual["relogio"] = {
            "origem": "AGL",
            "enNo": enno,
            "nomeNoRelogio": next((g["nome"] for g in gente if g["id"] == enno), ""),
            "dept": "Dept 1",
            "turno": turno["nome"],
            "periodos": turno["periodos"],
            "cronogramaOutubro": escala.get(enno, ""),
            "arquivos": [TXT.name, UTIL.name, TURNO.name, REL_09.name, REL_10.name, CRONO.name],
        }
        base[fid] = atual
        resumo.append({
            "id": fid,
            "nome": atual["nome"],
            "relogio": atual["relogio"]["nomeNoRelogio"],
            "dias": len(novos),
            "lixoRemovido": removidos,
            "amostra": {k: {c: novos[k][c] for c in ("e1", "s1", "e2", "s2")} for k in list(novos)[:3]},
        })

    corpo = "export const PONTO_PLANILHAS = " + json.dumps(base, ensure_ascii=False, indent=2) + ";\n"
    PLANILHA.write_text(corpo, encoding="utf-8")
    print(json.dumps({
        "utilizadores": gente,
        "turno": turno,
        "escala": escala,
        "semMapa": sem_mapa,
        "resumo": resumo,
        "bytes": len(corpo),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
