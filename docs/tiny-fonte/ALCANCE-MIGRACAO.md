# Alcance de migração — Tiny/Olist ERP → Tem de Tudo (Spring + Apache)

Fonte capturada em **2026-12-06** a partir de `https://erp.olist.com/` (login via `erp.tiny.com.br` / Keycloak).  
Inventário bruto: [`menu.json`](./menu.json), volumes: [`volumes.json`](./volumes.json), mapeamento item a item: [`menu-servicos.json`](./menu-servicos.json).

Stack alvo: **Spring Boot (API :8080)** + **Apache Lounge (estático :8088/:8443)** + **Node BFF (:3000)** + **React/Vite**.

---

## 1. O que precisa migrar (núcleo operacional)

Dados e fluxos que a loja usa hoje no Tiny e sem os quais o ERP próprio não substitui o SaaS.

| Prioridade | Domínio Tiny | Volume / evidência | No nosso ERP hoje | Trabalho necessário |
|---|---|---|---|---|
| P0 | Contatos (clientes/fornecedores/transportadores) | 822 cadastros | Tela + API parciais | Importação completa (tipos, endereços, contatos, vendedor, lista de preços); unificar cadastros; etiquetas/SIGEP opcional |
| P0 | Produtos + categorias + embalagens | ~77 págs. estoque (Água Limpa) | Cadastro/listagem parcial | SKU/GTIN, variações, kits, fabricado/MP, mídia, fiscal (NCM/origem), depósitos multiempresa |
| P0 | Estoque (movimentação, inventário, transferência) | Depósito Água Limpa ativo | Controle + inventário + auditoria parciais | Saldos por depósito, transferência, inventário, reserva de pedido |
| P0 | Pedidos de venda | 1818 / 30 dias (405 abertos) | Pedido venda parcial | Status, faturamento, vínculo NF, e-commerce, consignada |
| P0 | NF-e / NFC-e | Menu ativo + guia Nível 2 no home | Telas parciais | Certificado, ambiente, emissão/cancelamento, DANFE, consumidor |
| P0 | Contas a receber / pagar + caixa | Caixa com dezenas de lançamentos | Telas parciais | Baixa, juros/multa, categorias, OFX, fechamento financeiro |
| P1 | Ordens de compra + notas de entrada + conferência | Menu Suprimentos completo | Rotas existem | Fluxo OC→entrada→estoque; rateio; vínculo fornecedor |
| P1 | Expedição / separação / devoluções | Menu Vendas | Telas parciais | Etiquetas, status de envio, sync marketplaces |
| P1 | PDV | Atalho no home | PDV parcial | Fechamento caixa PDV, formas pagamento, NFC-e |
| P1 | Integrações e-commerce | Loja Integrada, Shopee, ML, Nuvemshop, Google Shopping | Integrações + loja admin parciais | Import pedidos, estoque/preço, perguntas, pós-venda ML |
| P2 | Serviços (OS, contratos, NFS-e, cobranças) | 1 contrato ativo (histórico); scrape 2026-12-14 listou **0** — ver [`contratos/ALCANCE-MIGRACAO-CONTRATOS.md`](./contratos/ALCANCE-MIGRACAO-CONTRATOS.md) | API/tela parcial | NFS-e municipal, cobrança recorrente, OS; schema Olist capturado |
| P2 | Comissões, metas, margem, propostas | Só no Tiny | Ausente ou stub | Definir se entra no MVP pós cut-over |
| P2 | Preferências / multiempresa / API / webhooks | Configurações ricas | Usuários, agenda, preferências parciais | Paridade de parâmetros por módulo; token API próprio |
| Fora | Conta Digital Olist, Crédito Olist, WMS Novo, Loja de extensões | SaaS Olist | — | Não migrar; substituir por banco/caixa local |

---

## 2. Mapa por módulo (Tiny → Spring/Apache)

### Início
| Tiny | Destino Tem de Tudo | Migração |
|---|---|---|
| Índice / Dashboard | `/index`, `/dashboard` | Widgets de pedidos/integrações; não copiar “Guia do Nível” Olist |
| Agenda | `/home_agenda` | Eventos + config agenda |
| Minha conta / Integrações / Ferramentas | `/dados_conta`, `/integracoes`, `/ferramentas_geral` | Conta local; conectores próprios (não Keycloak Olist) |

### Cadastros
| Tiny | Destino | Gap |
|---|---|---|
| Clientes e Fornecedores | `/contatos` | Import 822; tipos; export/import planilha |
| Produtos | `/produtos` | Dados fiscais, kits, variações, anúncios |
| Anúncios | — | Canal marketplace; ligar a integrações |
| Campanhas promocionais | promoções / listas de preço | Paridade de campanha |
| Serviços (cadastro) | `/servicos` | Catálogo para OS/NFS-e |
| Categorias / Vendedores / Embalagens | rotas equivalentes | OK estrutural |
| *(nosso extra)* Móveis, Máquinas, Técnicos, Marcas, Localizações | já no menu | Manter (não existem no Tiny) |

### Suprimentos
| Tiny | Destino | Gap |
|---|---|---|
| Controle de Estoques | `/estoque` | Multi-depósito (Água Limpa + demais) |
| OC / Notas entrada / Conferência | rotas já no menu | Fluxo ponta a ponta + XML |
| Serviços tomados / Giro / FCI / Necessidades | rotas existem | Validar regras e relatórios |
| Ordens de Produção | produção interna | Alinhar com OS/produção |
| WMS Novo | — | Fora do MVP |

### Vendas
| Tiny | Destino | Gap |
|---|---|---|
| Pedidos / NF / NFC-e / PDV / Separação / Expedição / Devoluções | rotas menu Vendas | Completar emissão e status |
| CRM / Perguntas / Pedidos e-commerce / Pós-venda ML | E-commerce + CRM | Sync marketplaces |
| Propostas, consignada, comissões, metas, margem, automações | — | Backlog P2 |

### Finanças
| Tiny | Destino | Gap |
|---|---|---|
| Caixa / Pagar / Receber / Cobranças / Extratos | Financeiro | Import lançamentos; OFX; boletos |
| Transações de vendas / Painel contadores | — | Relatórios contábeis P2 |
| Conta Digital / Crédito Olist | — | Não migrar |
| *(nosso extra)* Balancete / Balanço / Dashboard financeiro | já no menu | Manter além do Tiny |

### Serviços
| Tiny | Destino | Gap |
|---|---|---|
| Contratos / OS / Notas de serviço / Cobranças | módulo Serviços | NFS-e + recorrência |
| *(nosso extra)* Painel produção / Orçamentos / OP interna | já no menu | Manter |

### Configurações
Migrar **conceitos**, não a UI Olist: empresa, usuários, e-mail, etiquetas, agenda, notificações, multiempresa, API/webhooks, preferências por módulo (cadastros…tributação RTC).  
Apache serve o front estático; Spring guarda parâmetros e JWT.

---

## 3. Dados a extrair do Tiny (cut-over)

Ordem sugerida de exportação (planilha/API Tiny onde existir):

1. Empresa / depósitos / contas financeiras / categorias financeiras  
2. Contatos (822) + contatos filhos  
3. Categorias, embalagens, vendedores  
4. Produtos + saldos por depósito + imagens  
5. Naturezas de operação / regras fiscais  
6. Pedidos abertos (405+) e históricos recentes  
7. Contas a receber/pagar em aberto + lançamentos caixa  
8. Ordens de compra abertas / notas entrada pendentes  
9. Contratos/OS ativos  
10. Mapeamento de integrações (IDs anúncio × SKU) — recriar conectores no nosso lado  

Artefatos deste scrape: menus e volumes em `docs/tiny-fonte/`. Exports massivos ficam fora do Git (volume/PII).

---

## 4. Infra Spring / Apache (como o alvo entrega)

| Camada | Papel na migração |
|---|---|
| MySQL `temdetudo_db` | Destino dos dados migrados |
| Spring Boot `:8080` | Domínio, JWT, emissão fiscal, estoque, financeiro |
| Node BFF `:3000` | Proxy `/api` → Spring; deploy de estáticos |
| Apache `:8088`/`:8443` | Front React em `htdocs/erp`; TLS; WS se necessário |
| Vite build | Bundle servido pelo Apache (não depender de `:5173` em produção) |

Não há dependência de runtime do Tiny após cut-over; apenas paridade funcional + dados.

---

## 5. Critérios de “pode desligar o Tiny”

- [x] Contatos e produtos reconciliados (contagem ≈ 822 / estoque Água Limpa) — **pós-Olist 2026-12-06: contatos 829 / tiny_id 797 / produtos 11 445**; ver `RECONCILIACAO.json`  
- [x] Pedidos em aberto e financeiro em aberto migrados sem perda de saldo — reingestão `ops/tiny-cutover/reingest_olist.py` (pedidos 29 815, caixa 24 735, CR 17 410, CP 1 682)  
- [~] Histórico NF-e/NFC-e no MySQL — **Fase 3** (`fase3_ingest_nfe_xml.py`: 23 011 notas / 41 968 itens; mod 55=1 157, mod 65=21 854). Emissão em produção no Spring ainda pendente — A1 em `Certificado/` + `/api/fiscal/certificado/status`; falta biblioteca SEFAZ e virar `producao`  
- [ ] Entrada de pedidos dos canais usados (pelo menos Loja Integrada / Shopee / ML) — LI: falta chave API painel; Shopee: login OK + shop_id `1503625672` (`tem_de_tudovr`), falta Partner ID/Key Open Platform; ML pendente  
- [x] PDV + caixa do dia operando no Apache — homologado em `http://127.0.0.1:8088` (login JWT, `/pdv`, `/financeiro` caixa do dia via `/api/caixa?data=YYYY-MM-DD`; capturas `docs/tiny-fonte/capturas/homolog-*.png`)  
- [x] Usuários e permissões locais no lugar do login Olist — JWT + 2FA + token API (`/api/config`)  
- [ ] Contrato de serviço ativo (1 no Tiny) — **backup Olist sem planilha `contratos_*`; `contratos_servico` ainda 0**  

---

## 6. Fora do alcance (não migrar)

- Conta Digital Olist, Crédito Olist, Shopping de Serviços, Loja de extensões, Upgrade de plano  
- WMS “Novo” Olist (avaliar depois se houver operação warehouse dedicada)  
- Branding/ajuda/canal de ideias Olist  
- Autenticação Keycloak Olist (substituída por JWT próprio)

---

## 7. Próximos passos técnicos

1. ~~Rodar scrape Tiny~~ — `docs/tiny-fonte/` atualizado.  
2. ~~Ondas SQL 0–6~~ — `V20261206__tiny_p0`…`p6` aplicadas.  
3. ~~Ingestão planilha~~ — `ops/tiny-cutover/reingest_olist.py` (zip `Olist/` → MySQL) + `reconcile.py`. Relatório: `ops/tiny-cutover/REINGESTAO-OLIST.md`.  
4. ~~Config API/webhooks/params~~ — Spring `/api/config/*` + front Token/Webhooks/Config API.  
5. ~~Histórico XML~~ + ~~SEFAZ 107~~ + ~~NF-e homolog~~ + ~~pedido→NF-e 1231~~ + ~~pedido→NFC-e QR3.0 22233~~ (cStat 100, sem CSC). Restante: `NFE_AMBIENTE=producao` (checklist) + chaves LI/Shopee.  
6. Conectar OAuth LI/Shopee/ML. ~~Homologar PDV no Apache `:8088`~~ (feito).  
7. ~~API/tela contratos~~ (`/api/contratos-servico`). Cadastrar o **1 contrato** ativo (não veio no zip).  
8. Ver status: `GET /api/migracao/reconciliar` ou `python ops/tiny-cutover/reconcile.py`.  
9. ~~Bind do front à base ingerida~~ — `/api/contatos`, pedidos com `desde`/`ate`/`limit`, CR com `limit`; menu Loja virtual enxuto; deploy Apache. Wiki por serviço atualizada.
