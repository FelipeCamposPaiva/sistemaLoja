# Goals — ERP Tem de Tudo

## Meta da branch `20261206`

Entregar um ciclo utilizável de loja + operação interna com:

1. Cadastros e estoque/compras estáveis.
2. Vendas (PDV / pedidos) e financeiro básico (CR/CP, balancete).
3. Loja pública + admin com proxy Apache (HTTP/HTTPS/WS).
4. Backup MySQL versionado (zip, sem LFS).
5. Book de andamento (esta pasta) + wiki por serviço.
6. Cut-over Olist ingerido e front ligado à API (contatos/pedidos/CR).

## Definição de “módulo pronto”

Um módulo só conta como **pronto** quando:

- [ ] Tela React dedicada (não só `Modulo.jsx` / localStorage).
- [ ] API Spring com persistência MySQL (`temdetudo_db`).
- [ ] Rotas no menu e em `AppRoutes.jsx` alinhadas.
- [ ] Fluxo feliz testado (listar → criar/editar → gravar → reler).
- [ ] Erros tratados na UI (`AvisoErro` / status HTTP).

## Prioridades (ordem sugerida)

| # | Goal | Por quê |
|---|------|---------|
| P0 | NF-e / NFC-e reais (SEFAZ) | Hoje há telas; falta emissão/autorização de verdade |
| P0 | Conferência de compra + caixa financeiro além de stub | Fecha o ciclo compra → estoque → caixa |
| P1 | Contratos / cobranças / NFS-e de serviços no back | Menu Serviços ainda parcialmente UI |
| P1 | Extrato bancário + remessa/retorno cobrança | Financeiro “de verdade” |
| P1 | Pagamentos loja (Pix/cartão gateway) | Checkout hoje gera pedido; pagamento é limitado |
| P2 | RH/folha além de telas locais | Ponto existe; eSocial/folha completa não |
| P2 | WebSocket nativo no Spring | Apache já faz tunnel `/ws/`; back ainda não expõe WS |
| P2 | Multiempresa / webhooks / PrintNode | Preferências existem; integração incompleta |

## Metas de qualidade

- [ ] Testes de API nos fluxos P0 (pedido, estoque, CR).
- [ ] Remover ou marcar explicitamente rotas que caem em `Modulo` (lista local).
- [ ] Um único caminho de deploy documentado (Vite → Apache + Spring `-Pdesktop`).
- [ ] Book atualizado a cada fechamento de módulo.

## Fora de escopo (por enquanto)

- Reescrever o front em outro framework.
- Migrar banco para outro SGBD.
- Git LFS para backups (política: zip + split se > ~40 MB).
