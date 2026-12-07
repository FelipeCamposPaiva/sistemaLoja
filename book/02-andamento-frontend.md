# 2. Andamento — Frontend

Fonte: `frontend/src/routes/AppRoutes.jsx`, `constants/menu.js`, páginas em `pages/`.

## Legenda

- **Pronto:** tela dedicada + uso real de API (na prática do código atual).
- **Parcial:** UI rica, mas fluxo incompleto / mock / integração externa faltando.
- **Stub:** cai em `Modulo.jsx` (lista em `localStorage`) ou página só cosméticas.

## Por módulo do menu

### Início — parcial → pronto

| Item | Status | Notas |
|------|--------|-------|
| Índice / Dashboard | Pronto | Painéis vendas/estoque/financas/expedição |
| Agenda | Pronto | API `AgendaEvento` |
| Minha Conta / Dados conta | Pronto | Tela nova `DadosConta` |
| Integrações | Parcial | OpenAI/Z-API configuráveis; demais conectores incompletos |
| Ferramentas | Parcial | Importadores existem; várias subpáginas ainda lista genérica |
| Sobre a versão | Pronto | |

### Cadastros — avançado

| Item | Status | Notas |
|------|--------|-------|
| Clientes/Fornecedores | Pronto | Bind `/api/contatos` (fallback `/clientes`); sem seed inicial |
| Produtos | Pronto | Form/view, mídia, kits, problemas fiscais, preços anúncio |
| Serviços / Categorias / Marcas | Pronto | |
| Móveis / Máquinas | Pronto | Inclui página pública `/m/:codigo` |
| Vendedores / Técnicos / Embalagens | Pronto | |
| Localizações | Pronto | |
| Relatórios cadastros | Parcial | Hub; profundidade varia por relatório |

### Suprimentos — avançado

| Item | Status | Notas |
|------|--------|-------|
| Controle / auditoria estoque | Pronto | |
| Inventário / OC / NF entrada | Pronto | |
| Necessidade compra / Giro / FCI | Pronto | Controllers novos na branch |
| Serviços tomados | Pronto | |
| Conferência de compra | **Stub** | Rota → `Modulo` |

### Vendas — avançado / parcial fiscal

| Item | Status | Notas |
|------|--------|-------|
| PDV | Pronto | Caixa/movimento na UI |
| Pedidos de venda | Pronto | Filtro período → API `desde`/`ate`/`limit`; sem seed demo |
| Promoções / reajuste | Pronto | |
| Separação / Expedição / Devoluções | Pronto | |
| NF-e / NFC-e | **Parcial** | Telas de lista/form; sem SEFAZ completo |

### Financeiro — parcial

| Item | Status | Notas |
|------|--------|-------|
| Contas receber / pagar | Pronto | CR com `limit` (base ~17k) |
| Balancete / Balanço | Pronto | |
| Cobrança bancária | Parcial | UI + endpoints; remessa/banco real limitado |
| Extrato bancário | **Parcial/Stub** | Página existe; profundidade de OFX/conciliação limitada |
| Caixa (`/financeiro` via menu residual) | Verificar | Pode cair em `Modulo` se não houver rota explícita |

### Serviços / Produção — parcial

| Item | Status | Notas |
|------|--------|-------|
| OS / Orçamentos / Painel produção / OP | Pronto | |
| NFS serviços | Parcial | UI; emissão municipal tipicamente incompleta |
| Contratos / Cobranças serviços | **Stub** | Menu → tende a `Modulo` |

### E-commerce / Loja — parcial

| Item | Status | Notas |
|------|--------|-------|
| CRM / perguntas | Pronto | |
| Loja pública (home, catálogo, produto, carrinho, checkout) | Pronto | Arte/banners papelaria na branch |
| Loja admin / painel | Parcial | Menu enxuto (removidos SaaS LI: Dropshipping/Enviaí/Pagai, canais, planos…) |
| Pós-venda / custos e-commerce | **Stub** | |

### RH / Painel funcionário — parcial

| Item | Status | Notas |
|------|--------|-------|
| Ponto | Pronto | |
| Funcionários / férias / comissões / hub RH | Parcial | Muito em tela; persistência/folha incompleta |
| Holerite / guias / eSocial | **Parcial** | |

### Configurações — misto

| Item | Status | Notas |
|------|--------|-------|
| Preferências gerais / juros / auditoria / apagar dados | Pronto ou parcial | Apagar dados API nova |
| Usuários / empresa / dados usuário | Parcial | |
| Email, etiquetas, PrintNode, webhooks, multiempresa, API tokens | **Parcial/Stub** | Telas existem; provedores reais faltando |

## Padrão técnico a eliminar

Qualquer rota do menu que não tenha `<Route>` explícita em `AppRoutes.jsx` cai no mapa `rotasMenu` → **`Modulo`** (CRUD fake em `localStorage`). Isso **não** é backend.
