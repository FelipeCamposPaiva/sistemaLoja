# 4. O que falta para terminar front e back

Checklist objetivo. Marque `[x]` quando o critério de `goals.md` (“módulo pronto”) for atendido.

## Frontend — faltando / incompleto

### Stubs a substituir (`Modulo` / localStorage)

- [ ] Conferência de compra (`/entrada_de_mercadorias`)
- [ ] Contratos de serviço (`/contratos_servicos`)
- [ ] Cobranças de serviço (`/cobrancas_servicos`)
- [ ] Pós-venda e-commerce (`/pos-venda-ecommerce`)
- [ ] Custos e-commerce (`/custo-ecommerce`)
- [ ] Demais itens do menu que ainda caem em `rotasMenu` → `Modulo` (auditar lista gerada em runtime)

### Parciais a fechar

- [ ] NF-e / NFC-e: fluxo completo na UI (transmitir, protocolo, DANFE, cancelar)
- [ ] NFS-e: emissão e retorno da prefeitura
- [ ] Extrato bancário: importação OFX + conciliação
- [ ] Cobrança bancária: remessa/retorno + status no CR
- [ ] Checkout loja: Pix/cartão com confirmação automática
- [x] Loja admin: menu SaaS enxuto (Dropshipping/canais/planos removidos); seções restantes ainda parciais
- [x] Bind listagens chave (contatos/pedidos/CR) à base ingerida com limite/período
- [ ] RH: holerite/guias/documentos ligados a API
- [ ] Config: email SMTP testado, PrintNode, webhooks, multiempresa
- [ ] Notificações em tempo real (WS) no app autenticado
- [ ] Relatórios de grupo: conteúdo além do hub genérico

### Dívida de UX/engenharia front

- [ ] Inventário das rotas stub (script ou página “saúde do menu”)
- [ ] Reduzir duplicação hash vs path em cadastros
- [ ] Remover artefato `frontend/NUL.css` (nome reservado no Windows)

## Backend — faltando / incompleto

### Fiscal e documentos

- [ ] Integração SEFAZ NF-e / NFC-e (assinatura, envio, consulta, cancelamento)
- [ ] Armazenamento XML + PDF DANFE
- [ ] NFS-e (provedor municipal / nacional conforme UF)

### Financeiro avançado

- [ ] CNAB / API bancária para boletos
- [ ] Conciliação e extrato (OFX/CSV)
- [ ] Caixa consolidado com regras de fechamento auditáveis

### Suprimentos / vendas

- [ ] API de conferência de compra (divergência NF × pedido × físico)
- [ ] Devolução compra (se ainda só no fluxo de venda)

### Serviços

- [ ] Entidades/API de contratos e cobranças recorrentes
- [ ] Fechar NFS-e ligada à OS

### Loja / integração

- [ ] WebSocket Spring (`/ws/**`) para notificações
- [ ] Gateway de pagamento + webhook de confirmação
- [ ] Carrinho/pedido: antifraude básico e estoque reservado

### RH

- [ ] Modelo de folha / eventos além do ponto
- [ ] Exportações legais (quando forem requisito)

### Plataforma

- [ ] Multiempresa real (tenant isolation)
- [ ] Webhooks outbound assinados
- [ ] Testes de integração nos fluxos P0
- [ ] Healthchecks + métricas simples

## Critério de “ERP terminado” (macro)

Só declarar fechado quando:

1. Stubs P0/P1 do menu sumirem ou forem ocultados.
2. Fiscal de saída (pelo menos NFC-e) emitir em homologação.
3. Compra → estoque → venda → CR fechar sem gambiarra localStorage.
4. Loja pública vender e baixar estoque com pagamento confirmado.
5. Book `04` com os itens P0/P1 marcados.
