#!/usr/bin/env python3
"""
Reingestão Tiny/Olist → MySQL temdetudo_db (idempotente, reexecutável).

Fluxo:
  1. Localiza backup (pasta Olist/ ou TINY_BACKUP / --backup)
  2. Extrai .zip se necessário (apenas .xls no extract; XML NF-e opcional)
  3. Roda ops/import-bling-planilhas.py com TINY_EXPORT_DIR
  4. Backfill tiny_id em contatos
  5. Reconcile → docs/tiny-fonte/RECONCILIACAO.json
  6. Opcional: índices core + views EER

Credenciais: backend/config/local.properties (nunca imprime senha).
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CUTOVER = Path(__file__).resolve().parent
PROPS_DEFAULT = ROOT / "backend" / "config" / "local.properties"
OLIST_DEFAULT = ROOT / "Olist"
EXTRACT_DEFAULT = OLIST_DEFAULT / "_extract"
IMPORT_PY = ROOT / "ops" / "import-bling-planilhas.py"
BACKFILL_PY = CUTOVER / "backfill_contatos_tiny_id.py"
RECONCILE_PY = CUTOVER / "reconcile.py"
EER_VIEWS = ROOT / "backend" / "src" / "main" / "resources" / "db" / "V20261206__eer_views.sql"
REPORT_MD = CUTOVER / "REINGESTAO-OLIST.md"
VOLUMES = ROOT / "docs" / "tiny-fonte" / "volumes.json"

# Índices críticos pós-carga (mesmo padrão erp_create_index_if_missing das ondas).
CORE_INDEXES = [
    ("contatos", "uk_contatos_tiny_id", "CREATE UNIQUE INDEX uk_contatos_tiny_id ON contatos (tiny_id)"),
    ("contatos", "idx_contatos_cpf_cnpj", "CREATE INDEX idx_contatos_cpf_cnpj ON contatos (cpf_cnpj)"),
    ("contatos", "idx_contatos_nome", "CREATE INDEX idx_contatos_nome ON contatos (nome)"),
    ("clientes", "uk_clientes_tiny_id", "CREATE UNIQUE INDEX uk_clientes_tiny_id ON clientes (tiny_id)"),
    ("produtos", "uk_produtos_tiny_id", "CREATE UNIQUE INDEX uk_produtos_tiny_id ON produtos (tiny_id)"),
    ("produtos", "idx_produtos_sku", "CREATE INDEX idx_produtos_sku ON produtos (sku)"),
    ("estoque", "uk_estoque_produto_local", "CREATE UNIQUE INDEX uk_estoque_produto_local ON estoque (produto_id, local_id)"),
    ("pedidos_venda", "idx_pv_numero", "CREATE INDEX idx_pv_numero ON pedidos_venda (numero)"),
    ("pedidos_venda", "idx_pv_status", "CREATE INDEX idx_pv_status ON pedidos_venda (status)"),
    ("pedidos_venda", "uk_pv_tiny_id", "CREATE UNIQUE INDEX uk_pv_tiny_id ON pedidos_venda (tiny_id)"),
    ("caixa", "idx_caixa_origem_ref", "CREATE INDEX idx_caixa_origem_ref ON caixa (origem, referencia_id)"),
    ("contas_receber", "idx_cr_status", "CREATE INDEX idx_cr_status ON contas_receber (status)"),
    ("contas_pagar", "idx_cp_status", "CREATE INDEX idx_cp_status ON contas_pagar (status)"),
    ("ordens_servico", "uk_os_tiny_id", "CREATE UNIQUE INDEX uk_os_tiny_id ON ordens_servico (tiny_id)"),
    ("ordens_servico", "idx_os_numero", "CREATE INDEX idx_os_numero ON ordens_servico (numero)"),
    ("ordens_compra", "uk_oc_tiny_id", "CREATE UNIQUE INDEX uk_oc_tiny_id ON ordens_compra (tiny_id)"),
    ("contratos_servico", "uk_cs_tiny_id", "CREATE UNIQUE INDEX uk_cs_tiny_id ON contratos_servico (tiny_id)"),
    ("contratos_servico", "idx_cs_situacao", "CREATE INDEX idx_cs_situacao ON contratos_servico (situacao)"),
]


def props_path() -> Path:
    return Path(os.environ.get("ERP_DB_PROPS", PROPS_DEFAULT))


def read_text_flexible(path: Path) -> str:
    bruto = path.read_bytes()
    for enc in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            return bruto.decode(enc)
        except UnicodeDecodeError:
            continue
    return bruto.decode("utf-8", errors="replace")


def load_props(path: Path) -> dict[str, str]:
    dados: dict[str, str] = {}
    if not path.is_file():
        raise FileNotFoundError(f"Credenciais DB não encontradas: {path}")
    for linha in read_text_flexible(path).splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        k, v = linha.split("=", 1)
        dados[k.strip()] = v.strip()
    return dados


def db_connect(cfg: dict):
    import pymysql

    user = cfg.get("DB_USERNAME") or cfg.get("spring.datasource.username")
    password = cfg.get("DB_PASSWORD") or cfg.get("spring.datasource.password")
    if not user:
        raise RuntimeError("DB_USERNAME ausente em local.properties")
    return pymysql.connect(
        host=cfg.get("DB_HOST", "127.0.0.1"),
        port=int(cfg.get("DB_PORT", "3306")),
        user=user,
        password=password or "",
        database=cfg.get("DB_NAME", "temdetudo_db"),
        charset="utf8mb4",
        autocommit=True,
    )


def count_snapshot(conn) -> dict[str, int]:
    sqls = {
        "contatos": "SELECT COUNT(*) FROM contatos",
        "contatos_tiny_id": "SELECT COUNT(*) FROM contatos WHERE tiny_id IS NOT NULL",
        "produtos": "SELECT COUNT(*) FROM produtos",
        "estoque": "SELECT COUNT(*) FROM estoque",
        "pedidos": "SELECT COUNT(*) FROM pedidos_venda",
        "pedidos_abertos": (
            "SELECT COUNT(*) FROM pedidos_venda WHERE UPPER(COALESCE(status,'')) "
            "NOT IN ('CANCELADO','CANCELADA','ENTREGUE','FATURADO','CONCLUIDO','CONCLUÍDO')"
        ),
        "caixa": "SELECT COUNT(*) FROM caixa",
        "contas_receber": "SELECT COUNT(*) FROM contas_receber",
        "contas_pagar": "SELECT COUNT(*) FROM contas_pagar",
        "ordens_compra": "SELECT COUNT(*) FROM ordens_compra",
        "ordens_servico": "SELECT COUNT(*) FROM ordens_servico",
        "contratos_servico": "SELECT COUNT(*) FROM contratos_servico",
        "migracao_lotes": "SELECT COUNT(*) FROM migracao_lotes",
    }
    out: dict[str, int] = {}
    with conn.cursor() as cur:
        for nome, sql in sqls.items():
            try:
                cur.execute(sql)
                out[nome] = int(cur.fetchone()[0])
            except Exception:
                out[nome] = -1
    return out


def inventariar_pasta(pasta: Path) -> dict:
    por_ext: dict[str, dict] = {}
    xls_prefix: dict[str, int] = {}
    total = 0
    bytes_total = 0
    for caminho in pasta.rglob("*"):
        if not caminho.is_file():
            continue
        total += 1
        tamanho = caminho.stat().st_size
        bytes_total += tamanho
        ext = caminho.suffix.lower() or "(sem)"
        bucket = por_ext.setdefault(ext, {"count": 0, "bytes": 0})
        bucket["count"] += 1
        bucket["bytes"] += tamanho
        if ext == ".xls":
            import re

            nome = caminho.name.lower()
            m = re.match(r"^([a-z0-9_]+)_\d+-\d+\.xls$", nome)
            pref = m.group(1) if m else nome.replace(".xls", "")
            xls_prefix[pref] = xls_prefix.get(pref, 0) + 1
    return {
        "pasta": str(pasta),
        "arquivos": total,
        "bytes": bytes_total,
        "porExtensao": {
            k: {"count": v["count"], "sizeMB": round(v["bytes"] / 1_048_576, 2)}
            for k, v in sorted(por_ext.items())
        },
        "xlsPrefixos": dict(sorted(xls_prefix.items())),
    }


def inventariar_zip(zip_path: Path) -> dict:
    por_ext: dict[str, dict] = {}
    xls_prefix: dict[str, int] = {}
    total = 0
    bytes_total = 0
    import re

    with zipfile.ZipFile(zip_path, "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            total += 1
            bytes_total += info.file_size
            nome = Path(info.filename).name
            ext = Path(nome).suffix.lower() or "(sem)"
            bucket = por_ext.setdefault(ext, {"count": 0, "bytes": 0})
            bucket["count"] += 1
            bucket["bytes"] += info.file_size
            if ext == ".xls":
                m = re.match(r"^([a-z0-9_]+)_\d+-\d+\.xls$", nome.lower())
                pref = m.group(1) if m else nome.lower().replace(".xls", "")
                xls_prefix[pref] = xls_prefix.get(pref, 0) + 1
    return {
        "zip": str(zip_path),
        "arquivos": total,
        "bytes": bytes_total,
        "porExtensao": {
            k: {"count": v["count"], "sizeMB": round(v["bytes"] / 1_048_576, 2)}
            for k, v in sorted(por_ext.items())
        },
        "xlsPrefixos": dict(sorted(xls_prefix.items())),
    }


def escolher_backup(arg_backup: str | None) -> Path:
    candidatos = []
    if arg_backup:
        candidatos.append(Path(arg_backup))
    env_backup = os.environ.get("TINY_BACKUP") or os.environ.get("OLIST_BACKUP")
    if env_backup:
        candidatos.append(Path(env_backup))
    if os.environ.get("TINY_EXPORT_DIR"):
        candidatos.append(Path(os.environ["TINY_EXPORT_DIR"]))
    candidatos.append(OLIST_DEFAULT)

    for cand in candidatos:
        if cand.is_file() and cand.suffix.lower() == ".zip":
            return cand
        if cand.is_dir():
            zips = sorted(cand.glob("*.zip"), key=lambda p: p.stat().st_mtime, reverse=True)
            if zips:
                return zips[0]
            if any(cand.glob("*.xls")) or any(cand.rglob("*.xls")):
                return cand
    raise FileNotFoundError(
        "Backup não encontrado. Passe --backup, TINY_BACKUP ou coloque .zip/.xls em Olist/"
    )


def extrair_zip(zip_path: Path, destino: Path, incluir_xml: bool = False) -> Path:
    destino.mkdir(parents=True, exist_ok=True)
    marcador = destino / ".extract_source"
    fonte_atual = zip_path.resolve().as_posix() + f"|{zip_path.stat().st_size}|{int(zip_path.stat().st_mtime)}"
    if marcador.is_file() and marcador.read_text(encoding="utf-8").strip() == fonte_atual:
        xls = list(destino.glob("*.xls"))
        if xls:
            print(f"[extract] reusando {destino} ({len(xls)} xls)", flush=True)
            return destino

    print(f"[extract] extraindo {zip_path.name} -> {destino}", flush=True)
    with zipfile.ZipFile(zip_path, "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            nome = Path(info.filename).name
            ext = Path(nome).suffix.lower()
            if ext == ".xls":
                alvo = destino / nome
                if not alvo.exists() or alvo.stat().st_size != info.file_size:
                    with zf.open(info) as src, open(alvo, "wb") as dst:
                        shutil.copyfileobj(src, dst)
            elif incluir_xml and ext == ".xml":
                # NF-e ficam em subpasta; não entram no import de planilha
                sub = destino / "nfes"
                sub.mkdir(exist_ok=True)
                alvo = sub / nome
                if not alvo.exists():
                    with zf.open(info) as src, open(alvo, "wb") as dst:
                        shutil.copyfileobj(src, dst)
    marcador.write_text(fonte_atual, encoding="utf-8")
    qtd = len(list(destino.glob("*.xls")))
    print(f"[extract] {qtd} planilhas .xls prontas", flush=True)
    return destino


def resolver_export_dir(backup: Path, extract_dir: Path, incluir_xml: bool) -> tuple[Path, dict]:
    if backup.is_file() and backup.suffix.lower() == ".zip":
        inv = inventariar_zip(backup)
        pasta = extrair_zip(backup, extract_dir, incluir_xml=incluir_xml)
        return pasta, inv
    if backup.is_dir():
        # Se a pasta só tem zip, extrai; senão usa a pasta (ou _extract interno)
        xls = list(backup.glob("*.xls")) + list(backup.glob("*/*.xls"))
        if xls:
            # Preferir raiz com xls; se estiverem em subpasta única, usar essa
            raiz_xls = {p.parent for p in backup.rglob("*.xls")}
            pasta = backup if any(backup.glob("*.xls")) else next(iter(sorted(raiz_xls)))
            return pasta, inventariar_pasta(pasta)
        zips = sorted(backup.glob("*.zip"), key=lambda p: p.stat().st_mtime, reverse=True)
        if zips:
            inv = inventariar_zip(zips[0])
            pasta = extrair_zip(zips[0], extract_dir, incluir_xml=incluir_xml)
            return pasta, inv
    raise FileNotFoundError(f"Sem .xls nem .zip utilizável em {backup}")


def run_py(script: Path, env: dict, extra_args: list[str] | None = None) -> int:
    cmd = [sys.executable, str(script)] + (extra_args or [])
    print(f"[run] {' '.join(cmd)}", flush=True)
    proc = subprocess.run(cmd, cwd=str(ROOT), env=env)
    return proc.returncode


def aplicar_indices(conn) -> list[str]:
    """Idempotente: espelha erp_create_index_if_missing sem PROCEDURE (pymysql)."""
    criados: list[str] = []
    with conn.cursor() as cur:
        for tabela, nome, ddl in CORE_INDEXES:
            cur.execute(
                """
                SELECT COUNT(*) FROM information_schema.tables
                WHERE table_schema = DATABASE() AND table_name=%s
                """,
                (tabela,),
            )
            if int(cur.fetchone()[0]) == 0:
                print(f"[index] skip {tabela}.{nome}: tabela ausente", flush=True)
                continue
            cur.execute(
                """
                SELECT COUNT(*) FROM information_schema.statistics
                WHERE table_schema = DATABASE() AND table_name=%s AND index_name=%s
                """,
                (tabela, nome),
            )
            if int(cur.fetchone()[0]) > 0:
                continue
            try:
                cur.execute(ddl)
                criados.append(f"{tabela}.{nome}")
                print(f"[index] criado {tabela}.{nome}", flush=True)
            except Exception as exc:
                print(f"[index] skip {tabela}.{nome}: {exc}", flush=True)
    return criados


def aplicar_views_eer(conn) -> int:
    if not EER_VIEWS.is_file():
        print(f"[views] arquivo ausente: {EER_VIEWS}", flush=True)
        return 0
    sql = EER_VIEWS.read_text(encoding="utf-8")
    # Split por CREATE OR REPLACE VIEW; descarta INSERT/DDL pós-views.
    partes = []
    buf: list[str] = []
    for linha in sql.splitlines():
        if linha.strip().upper().startswith("CREATE OR REPLACE VIEW") and buf:
            partes.append("\n".join(buf))
            buf = [linha]
        else:
            buf.append(linha)
    if buf:
        partes.append("\n".join(buf))
    ok = 0
    with conn.cursor() as cur:
        for bloco in partes:
            bloco = bloco.strip()
            if not bloco.upper().startswith("CREATE OR REPLACE VIEW"):
                continue
            # Corta qualquer statement após o SELECT da view (ex.: INSERT migracao_lotes)
            linhas_view: list[str] = []
            for linha in bloco.splitlines():
                strip = linha.strip().upper()
                if linhas_view and (
                    strip.startswith("INSERT ")
                    or strip.startswith("UPDATE ")
                    or strip.startswith("DELETE ")
                    or strip.startswith("-- LOTE")
                ):
                    break
                linhas_view.append(linha)
            stmt = "\n".join(linhas_view).rstrip().rstrip(";")
            try:
                cur.execute(stmt)
                ok += 1
            except Exception as exc:
                nome = stmt.split()[4] if len(stmt.split()) > 4 else "?"
                print(f"[views] falha {nome}: {exc}", flush=True)
    print(f"[views] aplicadas {ok}", flush=True)
    return ok


def escrever_relatorio(
    inv: dict,
    antes: dict,
    depois: dict,
    indices: list[str],
    views: int,
    export_dir: Path,
    gaps: list[str] | None,
) -> None:
    agora = datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d %H:%M:%S %z")
    linhas = [
        "# Reingestão Olist → temdetudo_db",
        "",
        f"Gerado em: `{agora}`",
        "",
        "## Backup",
        "",
        f"- Fonte inventariada: `{inv.get('zip') or inv.get('pasta')}`",
        f"- Arquivos: **{inv.get('arquivos')}** (~{round(inv.get('bytes', 0)/1_048_576, 1)} MB descompactado/estimado)",
        f"- Pasta de export usada no import: `{export_dir}`",
        "",
        "### Por extensão",
        "",
        "| Ext | Qtd | MB |",
        "|---|---:|---:|",
    ]
    for ext, meta in (inv.get("porExtensao") or {}).items():
        linhas.append(f"| `{ext}` | {meta['count']} | {meta['sizeMB']} |")
    linhas += [
        "",
        "### Planilhas (.xls) por prefixo",
        "",
        "| Prefixo | Arquivos |",
        "|---|---:|",
    ]
    for pref, qtd in (inv.get("xlsPrefixos") or {}).items():
        linhas.append(f"| `{pref}` | {qtd} |")
    linhas += [
        "",
        "## Contagens MySQL",
        "",
        "| Entidade | Antes | Depois | Δ |",
        "|---|---:|---:|---:|",
    ]
    chaves = sorted(set(antes) | set(depois))
    for k in chaves:
        a, d = antes.get(k, 0), depois.get(k, 0)
        linhas.append(f"| `{k}` | {a} | {d} | {d - a} |")
    linhas += [
        "",
        "## Índices / views",
        "",
        f"- Índices criados nesta execução: {len(indices)}"
        + (f" (`{', '.join(indices)}`)" if indices else " (nenhum novo; já existiam)"),
        f"- Views EER reaplicadas: {views}",
        "",
        "## Gaps / observações",
        "",
    ]
    if gaps:
        for g in gaps:
            linhas.append(f"- {g}")
    else:
        linhas.append("- (sem gaps reportados pelo reconcile)")
    linhas += [
        "",
        "## Como reexecutar",
        "",
        "```powershell",
        "cd C:\\Projetos\\ERP-TemDeTudo",
        ".\\ops\\tiny-cutover\\reingest-olist.ps1",
        "# ou:",
        "python ops/tiny-cutover/reingest_olist.py --backup Olist --indexes --views",
        "```",
        "",
        "Parâmetros: `--backup`, `--extract-dir`, `--skip-import`, `--skip-backfill`,",
        "`--skip-reconcile`, `--indexes`, `--views`, `--include-xml`, `--dry-run`.",
        "",
        "Credenciais em `backend/config/local.properties` (não versionado).",
        "Backup bruto em `Olist/` permanece fora do Git (PII/volume).",
        "",
    ]
    REPORT_MD.write_text("\n".join(linhas), encoding="utf-8")
    print(f"[doc] {REPORT_MD}", flush=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Reingestão Tiny/Olist → temdetudo_db")
    parser.add_argument("--backup", default=None, help="Pasta Olist/, .zip ou pasta já extraída com .xls")
    parser.add_argument("--extract-dir", default=str(EXTRACT_DEFAULT), help="Destino da extração do zip")
    parser.add_argument("--skip-import", action="store_true")
    parser.add_argument("--skip-backfill", action="store_true")
    parser.add_argument("--skip-reconcile", action="store_true")
    parser.add_argument("--indexes", action="store_true", help="Garante índices core idempotentes")
    parser.add_argument("--views", action="store_true", help="Reaplica V20261206__eer_views.sql")
    parser.add_argument("--include-xml", action="store_true", help="Também extrai XML de NF-e (não importados)")
    parser.add_argument("--dry-run", action="store_true", help="Só inventário + contagens BEFORE")
    parser.add_argument("--only-contatos", action="store_true", help="Import só contatos")
    args = parser.parse_args(argv)

    cfg = load_props(props_path())
    # Nunca logar senha
    print(f"[db] user={cfg.get('DB_USERNAME') or cfg.get('spring.datasource.username')} db=temdetudo_db", flush=True)

    backup = escolher_backup(args.backup)
    print(f"[backup] {backup}", flush=True)
    export_dir, inv = resolver_export_dir(backup, Path(args.extract_dir), args.include_xml)
    print(json.dumps({"inventario": inv, "exportDir": str(export_dir)}, ensure_ascii=False, indent=2), flush=True)

    conn = db_connect(cfg)
    try:
        antes = count_snapshot(conn)
        print("[antes]", json.dumps(antes, ensure_ascii=False), flush=True)
        if args.dry_run:
            escrever_relatorio(inv, antes, antes, [], 0, export_dir, ["dry-run: nenhuma carga"])
            return 0

        env = os.environ.copy()
        env["TINY_EXPORT_DIR"] = str(export_dir)
        env["ERP_DB_PROPS"] = str(props_path())

        rc_import = 0
        if not args.skip_import:
            extra = ["contatos"] if args.only_contatos else None
            rc_import = run_py(IMPORT_PY, env, extra)
            if rc_import != 0:
                print(f"[import] exit={rc_import}", flush=True)
                return rc_import

        if not args.skip_backfill:
            rc_bf = run_py(BACKFILL_PY, env)
            if rc_bf != 0:
                print(f"[backfill] exit={rc_bf}", flush=True)
                return rc_bf

        indices: list[str] = []
        if args.indexes:
            indices = aplicar_indices(conn)

        views = 0
        if args.views:
            views = aplicar_views_eer(conn)

        gaps: list[str] = []
        if not args.skip_reconcile:
            rc_rec = run_py(RECONCILE_PY, env)
            # reconcile retorna 2 se ainda há gaps de cut-over de dados — não aborta o pipeline
            if rc_rec not in (0, 2):
                print(f"[reconcile] exit={rc_rec}", flush=True)
                return rc_rec
            rec_path = ROOT / "docs" / "tiny-fonte" / "RECONCILIACAO.json"
            if rec_path.is_file():
                try:
                    gaps = list(json.loads(rec_path.read_text(encoding="utf-8")).get("gaps") or [])
                except json.JSONDecodeError:
                    gaps = []

        depois = count_snapshot(conn)
        print("[depois]", json.dumps(depois, ensure_ascii=False), flush=True)

        # Gaps conhecidos do inventário do backup
        if not (inv.get("xlsPrefixos") or {}).get("contratos") and not (inv.get("xlsPrefixos") or {}).get(
            "contratos_servico"
        ):
            msg = "Backup sem planilha de contratos_servico (Tiny reportou 1 ativo)"
            if msg not in gaps:
                gaps.append(msg)
        contatos_xls = (inv.get("xlsPrefixos") or {}).get("contatos", 0)
        meta = 822
        if VOLUMES.is_file():
            try:
                meta = int(json.loads(VOLUMES.read_text(encoding="utf-8")).get("contatos", {}).get("todos", 822))
            except Exception:
                pass
        if depois.get("contatos", 0) < meta:
            msg = f"contatos {depois.get('contatos')} < meta {meta} (backup tem {contatos_xls} arquivo(s) contatos_*.xls)"
            if not any(g.startswith("contatos ") for g in gaps):
                gaps.append(msg)

        escrever_relatorio(inv, antes, depois, indices, views, export_dir, gaps)
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    sys.exit(main())
