# Fonte da verdade — `temdetudo_db` (Fase 0–3)

Gerado na baseline de adequação scrape × DB (**2026-12-07**).  
Snapshot numérico: [`RECONCILIACAO.json`](./RECONCILIACAO.json) · metas de UI: [`volumes.json`](./volumes.json) · fiscal: [`FASE3-NFE-XML.json`](./FASE3-NFE-XML.json).

## Papéis das tabelas

| Domínio | Fonte da verdade | Observação |
| --- | --- | --- |
| Cadastro de pessoas | **`contatos`** (`tiny_id`, CPF/CNPJ, flags `eh_*`) | Espelho do Tiny “Clientes e Fornecedores” |
| FK de vendas / CR | **`clientes.id`** | `pedidos_venda.cliente_id`, `contas_receber.cliente_id` |
| Produtos | **`produtos.sku`** (+ `tiny_id` se existir) | Kits/MP em meta/`observacoes` |
| Saldos | **`estoque`** + views `vw_estoque_*` | Não confundir com `produtos.estoque` sozinho |
| Pedidos | **`pedidos_venda.numero` / `tiny_id`** | Histórico Olist > snapshot 30 dias do scrape |
| Financeiro | **`contas_receber` / `contas_pagar` / `caixa`** | IDs vindos da planilha |
| Fiscal | **`notas_fiscais`** (+ itens) | Histórico Olist + listagens; SEFAZ homolog **cStat 107** e emissão teste **cStat 100** (NF-e 1230); falta PDV/NFC-e/produção |
| Contratos | **`contratos_servico`** | API `/api/contratos-servico` + tela `/contratos`; Tiny 1 ativo sem planilha — cadastrar |

## Aceite por domínio (checklist)

- [x] Volumes P0 (contatos/produtos/pedidos/financeiro) ≥ meta scrape
- [x] PDV + caixa do dia no Apache `:8088`
- [x] Usuários locais (JWT)
- [x] 0 pedidos sem `clientes` · 0 `clientes` sem `contatos` → **Fase 1** (`fase1_unificar_contatos_clientes.py`, 2026-12-07)
- [x] SKU completo + cobertura `estoque` (Água Limpa) + `produtos.estoque` = Σ estoque → **Fase 2** (`fase2_produtos_estoque.py`)
- [x] Histórico `notas_fiscais` a partir dos XML do zip → **Fase 3** (`fase3_ingest_nfe_xml.py`: 23 011 notas / 41 968 itens; mod 55=1 157 · mod 65=21 854)
- [x] Tentativa NCM via XML/itens → **Fase 3b** (`fase3b_ncm_from_xml.py`): mapa 3 543 SKU / 3 972 EAN; residual **546** sem match (produtos sem venda nessas NF)
- [x] Biblioteca SEFAZ no Spring (`wmixvideo/nfe` + `/api/fiscal/sefaz/status`) — ver [`FASE-SEFAZ-STATUS.json`](./FASE-SEFAZ-STATUS.json)
- [x] Cadeia + consulta homologação **cStat 107** (SVRS) — 2026-12-07
- [x] Emitente Tem de Tudo preenchido do XML (`fase4_empresa_emitente_from_xml.py`)
- [x] Emissão NF-e teste homologação **cStat 100** (nº 1230, prot. 333260001141313) — `FiscalHomologCli` / `POST /api/fiscal/nfe/homologacao/teste`
- [x] Pedido→NF-e homolog **cStat 100** (pedido 29815 → NF 1231 id 23013) — `POST /api/fiscal/nfe/homologacao/pedido/{id}`
- [x] Pedido→NFC-e homolog **cStat 100** QR 3.0 sem CSC (pedido 29814 → NFC-e 22233 id 23014) — `POST .../homologacao/nfce/pedido/{id}`
- [ ] `NFE_AMBIENTE=producao` (checklist + cadeia produção)
- [ ] Canais LI/Shopee/ML → **Fase 7**
- [~] API/tela contratos → **Fase 8** (falta cadastrar o 1 contrato Tiny)

## Próximo passo

1. Checklist produção SEFAZ (cadeia produção, numeração, go-live consciente).  
2. Credenciais LI/Shopee ([`FASE7-CANAIS-STATUS.json`](./FASE7-CANAIS-STATUS.json)).  
3. Incluir o contrato ativo em `/contratos`.
