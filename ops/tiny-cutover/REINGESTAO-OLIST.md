# Reingestão Olist → temdetudo_db

Gerado em: `2026-12-06` (carga via `reingest_olist.py`).

## Backup

- Fonte: `Olist/5a0b3a8e472b8dce876ec1e5b6faa307.zip` (~106 MB compactado)
- Conteúdo inventariado: **23 231** arquivos (~233 MB): **214** `.xls` + **23 017** `.xml` (NF-e, não ingeridos nesta carga)
- Extract idempotente: `Olist/_extract/` (somente planilhas)
- **Não versionar** zip/extract (PII/volume) — ver `.gitignore` + `Olist/README.md`

### Planilhas (.xls) por prefixo

| Prefixo | Arquivos | Linhas úteis (aprox.) |
|---|---:|---|
| `contatos` | 3 | 823 (500+323+0) |
| `produtos` | 21 | ~10 172 |
| `pedidos_venda` | 97 | carga incremental |
| `caixa_bancos` | 50 | ~24 727 |
| `contas_receber` | 35 | ~17 k |
| `contas_pagar` | 4 | ~1 6k |
| `ordens_servico` | 2 | OS |
| `pedidos_compra` | 1 | OC |
| `propostas` | 1 | orçamentos |
| *(contratos)* | **0** | gap conhecido |

## Contagens MySQL (antes → depois da carga completa)

Baseline pré-Olist vs pós-`reingest_olist.py`:

| Entidade | Antes | Depois | Δ |
|---|---:|---:|---:|
| `contatos` | 754 | **829** | +75 |
| `contatos_tiny_id` | 711 | **797** | +86 |
| `produtos` | 11 001 | **11 445** | +444 |
| `estoque` | 10 948 | 10 948 | 0 |
| `pedidos` | 26 474 | **29 815** | +3 341 |
| `pedidos_abertos` | 826 | 894 | +68 |
| `caixa` | 22 173 | **24 735** | +2 562 |
| `contas_receber` | 14 387 | **17 410** | +3 023 |
| `contas_pagar` | 1 466 | **1 682** | +216 |
| `ordens_servico` | 609 | **697** | +88 |
| `ordens_compra` | 11 | 11 | 0 |
| `contratos_servico` | 0 | 0 | 0 |

Meta Tiny contatos: **822** → **fechada** (829 ≥ 822).

## Índices / views

Índices criados nesta sessão (já existentes foram ignorados):

- `produtos.idx_produtos_sku`
- `pedidos_venda.idx_pv_numero`
- `pedidos_venda.idx_pv_status`
- `pedidos_venda.uk_pv_tiny_id`
- `caixa.idx_caixa_origem_ref`
- `contas_receber.idx_cr_status`
- `contas_pagar.idx_cp_status`

Views EER (`V20261206__eer_views.sql`): **37** (reaplicação idempotente via `--views`).

## Gaps restantes

- `contratos_servico` vazio — backup **sem** planilha de contratos (Tiny reportou 1 ativo)
- `estoque` não acompanhou +444 produtos novos (saldos só onde a planilha/produto já tinha vínculo)
- NF-e/NFC-e produção SEFAZ, OAuth LI/Shopee/ML, homologação PDV `:8088` (fora de planilha)
- XML de NF-e no zip não foram importados (opcional `--include-xml` só extrai; sem parser NF→tabelas ainda)

## Como reexecutar

```powershell
cd C:\Projetos\ERP-TemDeTudo
.\ops\tiny-cutover\reingest-olist.ps1 -Indexes -Views
# ou:
python ops/tiny-cutover/reingest_olist.py --backup Olist --indexes --views
```

Ver também: [`README.md`](./README.md), [`.env.example`](./.env.example), `docs/tiny-fonte/RECONCILIACAO.json`.
