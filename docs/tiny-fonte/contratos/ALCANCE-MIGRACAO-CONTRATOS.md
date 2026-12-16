# Alcance de migração — Contratos (Olist → Tem de Tudo)

Fonte: scrape **2026-12-14** de [`https://erp.olist.com/contratos#list`](https://erp.olist.com/contratos#list)  
Artefatos: esta pasta (`docs/tiny-fonte/contratos/`).  
Stack alvo: **Spring Boot (`/api/contratos-servico`)** + **React `/contratos`** + **Apache** (front estático).

---

## 1. O que é o módulo no Olist

No menu **Serviços**, o Tiny/Olist agrupa:

| Tiny | URL / tela | No nosso ERP | Status |
|---|---|---|---|
| Contratos | `/contratos#list` / `#add` | `/contratos` + API | Parcial |
| Ordens de Serviço | menu Serviços | OS / produção | Gap |
| Notas de Serviço | menu Serviços | NFS-e municipal | Gap |
| Cobranças | menu Serviços | Contas a receber / recorrência | Gap |
| Relatórios | menu Serviços | — | Backlog |

Abas da listagem de contratos (capturadas):

- Todos  
- Ativos  
- Ativos c/ contas em atraso  
- Demonstração  
- Inativos  
- Isentos  
- Baixados  
- Encerrados  

Ação principal: **Incluir contrato** (`#add`, `incluirContrato()`).

**Volume na conta (scrape atual):** `0` linhas na listagem. Histórico do inventário (`volumes.json`, 2026-12-06) apontava **1 ativo** — o registro pode ter sido encerrado/baixado; não veio planilha no zip Olist. Migrar o **modelo e o fluxo**, e cadastrar o contrato vigente manualmente se ainda existir no Olist.

---

## 2. Modelo de dados Olist (formulário `#add`)

Campos capturados em `CONTRATO-FORM-SCHEMA.json` / labels da UI:

### Cadastro / vínculo
- Cliente (`idContato`)
- Vendedor (`idPsqVendedor`)
- Marcador / marcadores
- Descrição do contrato (`descricao`)
- Situação (`situacao`: Ativo, Inativo, Demonstração, Baixado, Isento, Encerrado)
- Data do contrato (`dataContrato`)
- Observações / descrição detalhada

### Cobrança recorrente
- Valor (`valor`)
- Vencimento relativo (`mesVencimento`: mês corrente / seguinte / dois meses)
- Dia do vencimento (`diaVencimento`)
- Periodicidade (`periodicidadeCobranca`: Mensal, Bimestral, Trimestral, Semestral, Anual)
- Categoria financeira (`idCategoria`)
- Forma de recebimento (`idForma`)
- Meio boleto / gateway / banco / bandeira
- Data renovação, duração estimada, tipo manutenção
- Reajuste, desconto (R$), até (data), mês/valor 13º
- Término do contrato, carência (meses)
- Nro. parcelas / % sobre parcelas

### Fiscal (NFS-e)
- Emitir NF (`emiteNota`)
- ISS % específico (`percentualISS`)
- ISS retido
- Código da lista de serviços
- NBS
- Produto/serviço vinculado
- Texto para Nota Fiscal
- Impressão do período de cobrança
- Natureza de operação, CFOP, CNAE

---

## 3. O que já existe no Tem de Tudo

| Peça | Onde | Cobre |
|---|---|---|
| Tabela | `contratos_servico` | descricao, situacao, data_contrato, valor, dia_vencimento, periodicidade, emitir_nf, cliente_id, contato_id, observacoes |
| API | `GET/POST/PUT /api/contratos-servico` | listar (q, situacao), criar, atualizar parcial |
| Tela | `/contratos` (`ContratosServicos.jsx`) | listagem Olist + formulário `#add`/`#edit` |

**Não cobre ainda:** abas/situações Olist, vencimento relativo, categoria/forma pagamento, gateway/boleto, 13º, reajuste, carência, renovação, marcadores, vínculo produto/serviço, NFS-e (ISS/NBS/lista/CNAE/CFOP), geração automática de cobranças, OS e notas de serviço.

---

## 4. O que é necessário migrar (checklist)

### P0 — Cut-over mínimo (substituir o 1 contrato operacional)
- [ ] Confirmar no Olist se ainda há contrato ativo (tela mostrou 0 no scrape; validar com usuário)
- [ ] Cadastrar o contrato vigente em `/contratos` (cliente, valor, dia, periodicidade, situação ATIVO)
- [ ] Garantir vínculo `cliente_id`/`contato_id` com cadastro unificado
- [ ] Espelhar situação Olist → nosso enum (`ATIVO`, `INATIVO`, `ENCERRADO`, …)

### P1 — Paridade de cobrança recorrente
- [ ] Estender `contratos_servico` (ou tabela satélite) com: mes_vencimento, categoria_id, forma_recebimento, meio/gateway, renovação, término, carência, reajuste, 13º, parcelas
- [ ] Job/rotina que gera lançamentos em **contas a receber** na periodicidade
- [ ] Aba “Ativos c/ contas em atraso” (join contrato × títulos em aberto)

### P1 — Fiscal de serviço
- [ ] Flag emitir NF + texto NF + natureza/CFOP/CNAE
- [ ] ISS %, ISS retido, lista de serviços, NBS
- [ ] Emissão NFS-e municipal (fora do escopo NF-e 55/65 já em homolog)

### P2 — Ecossistema Serviços
- [ ] Ordens de Serviço
- [ ] Notas de Serviço (lista + XML/PDF)
- [ ] Cobranças (UI dedicada ou deep-link financeiro)
- [ ] Relatórios do módulo
- [ ] Preferências: “Configurações dos contratos” / marcadores

### Fora do MVP
- Conta Digital Olist / tarifas de gateway Olist  
- Stockfy / termos WMS acoplados à página de contratos  

---

## 5. Mapeamento sugerido (Olist → Spring)

| Campo Olist | Coluna / API Tem de Tudo | Notas |
|---|---|---|
| `descricao` | `descricao` | OK |
| `situacao` (A/…) | `situacao` | Normalizar para ATIVO/INATIVO/… |
| `dataContrato` | `data_contrato` | OK |
| `valor` | `valor` | OK |
| `diaVencimento` | `dia_vencimento` | OK |
| `periodicidadeCobranca` | `periodicidade` | Mapear 1→MENSAL etc. |
| `idContato` | `cliente_id` / `contato_id` | Resolver tiny_id → id local |
| `emiteNota` | `emitir_nf` | OK (boolean) |
| observações | `observacoes` | OK |
| demais campos cobranca/fiscal | JSON em `observacoes` **ou** novas colunas | Preferir colunas tipadas no P1 |

Endpoint de listagem Olist observado:  
`POST /services/contratos.server/2/Contrato/listar` (HTTP 200; corpo vazio na conta no momento do scrape).

---

## 6. Entregáveis desta captura

| Arquivo | Conteúdo |
|---|---|
| `CONTRATOS-LIST.json` | URL, abas, botões, DOM da listagem |
| `CONTRATO-FORM-SCHEMA.json` | Schema completo `#add` (53 inputs + labels) |
| `CONTRATO-DETALHE.json` | Snapshot do formulário/filtros |
| `CONTRATOS-SEED.json` | Resumo para ingestão futura |
| `CONTRATOS-API-PROBE.json` | Probes nos endpoints `contratos.server` |
| `CONTRATOS-NETWORK.json` | Rede (tokens redigidos) |
| `contratos-list*.png`, `contrato-incluir.png` | Capturas de tela |

Credenciais do scrape: `ops/tiny-scrape/.env` (**gitignored**).  
Sessão browser: `docs/tiny-fonte/storage-state.json` (**gitignored**).

---

## 7. UI espelhada (2026-12-14)

Interface Olist (botões, abas, formulário, ações) aplicada em `/contratos` — ver [`CONTRATOS-UI-APLICADO.md`](./CONTRATOS-UI-APLICADO.md) e [`CONTRATOS-BOTOES.md`](./CONTRATOS-BOTOES.md).

## 8. Próximo passo operacional

1. Validar no Olist se o contrato ativo ainda existe (se sim, exportar/abrir e gravar em `CONTRATOS-SEED.json`).  
2. Ingerir no MySQL via API `POST /api/contratos-servico` (ou Incluir contrato na tela nova).  
3. Planejar P1 (cobrança recorrente + NFS-e) só depois do cut-over P0 de vendas/estoque/NF-e.
