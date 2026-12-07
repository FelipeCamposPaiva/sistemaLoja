# Cut-over Tiny/Olist → Tem de Tudo

## Pré-requisitos

1. Ondas SQL `V20261206__tiny_p0`…`p6` aplicadas em `temdetudo_db`.
2. Backup Tiny/Bling em `Olist/` (`.zip` ou pasta com `.xls`) — **PII fora do Git**.
3. `backend/config/local.properties` com `DB_USERNAME` / `DB_PASSWORD` (não versionado).
4. Python 3 + `pymysql` + `xlrd`.

Parâmetros de exemplo: [`.env.example`](./.env.example).

## Reingestão (recomendado)

Script único e reexecutável — extrai zip, importa planilhas, backfill `tiny_id`, reconcilia e opcionalmente índices/views:

```powershell
cd C:\Projetos\ERP-TemDeTudo
.\ops\tiny-cutover\reingest-olist.ps1 -Indexes -Views

# Dry-run (só inventário + contagens BEFORE)
.\ops\tiny-cutover\reingest-olist.ps1 -DryRun

# Backup explícito
.\ops\tiny-cutover\reingest-olist.ps1 -Backup Olist\arquivo.zip -Indexes -Views
```

Equivalente Python:

```powershell
python ops/tiny-cutover/reingest_olist.py --backup Olist --indexes --views
```

Flags: `--skip-import`, `--skip-backfill`, `--skip-reconcile`, `--only-contatos`, `--include-xml`, `--extract-dir`.

Relatório da última carga: [`REINGESTAO-OLIST.md`](./REINGESTAO-OLIST.md).

Idempotente: contatos por `tiny_id`, produtos por SKU, pedidos/OS por número, contas/caixa pelo id da planilha.

## Ingestão manual (legado)

```powershell
cd C:\Projetos\ERP-TemDeTudo
$env:TINY_EXPORT_DIR = 'C:\Projetos\ERP-TemDeTudo\Olist\_extract'
python ops/import-bling-planilhas.py
python ops/tiny-cutover/backfill_contatos_tiny_id.py
python ops/tiny-cutover/reconcile.py
```

## Reconciliação

```powershell
python ops/tiny-cutover/reconcile.py
```

Gera `docs/tiny-fonte/RECONCILIACAO.json` e imprime gaps vs `volumes.json`.

API (Spring autenticado): `GET /api/migracao/status` e `GET /api/migracao/reconciliar`.

## Ainda manual (não automatizável só com planilha)

- Certificado A1 + NF-e/NFC-e produção SEFAZ
- OAuth Loja Integrada / Shopee / Mercado Livre
- Homologação PDV + caixa do dia no Apache `:8088`
- Contratos de serviço (export Tiny costuma não vir nas planilhas Bling deste backup)
