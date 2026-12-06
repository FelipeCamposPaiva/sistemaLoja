# Cut-over Tiny/Olist → Tem de Tudo

## Pré-requisitos

1. Ondas SQL `V20261206__tiny_p0`…`p6` aplicadas em `temdetudo_db`.
2. Planilhas exportadas do Tiny/Bling (`.xls`) em pasta local (PII fora do Git).
3. `backend/config/local.properties` com `DB_USERNAME` / `DB_PASSWORD`.

## Ingestão

```powershell
cd C:\Projetos\ERP-TemDeTudo
$env:TINY_EXPORT_DIR = 'D:\ITENS_AREA_TRABALHO\Downloads\b310f7e55ef406bdaed39e75b56750ba'
python ops/import-bling-planilhas.py
```

Idempotente: contatos por `tiny_id`, produtos por SKU, pedidos/OS por número.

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
