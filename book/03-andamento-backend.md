# 3. Andamento — Backend

Fonte: `backend/src/main/java/com/temdetudo/erp/controller/` (+ pacotes `whatsapp`, `ia`).

## Controllers presentes (~43 + WhatsApp/IA)

### Núcleo operacional — pronto / sólido

- Auth JWT
- Cliente / Produto / ProdutoMidia / Categoria / Marca
- EstoqueMovimentacao / Inventário (+ itens)
- OrdemCompra (+ itens) / NotaEntrada (+ itens)
- PedidoVenda / Caixa
- ContaReceber / ContaPagar
- Balancete / BalancoPatrimonial / BemPatrimonial
- NaturezaOperacao / FinanceiroParametros (juros/multa)
- AgendaEvento / Auditoria
- Dashboards: geral, vendas, financeiro, suprimentos, expedição
- OrdemServico / Orcamento / Producao / OsConsumo / Maquina (+ pública)
- Anuncio
- VitrinePublica (loja)
- GiroEstoque / NecessidadeCompra *(novos na branch)*
- ApagarDados / ContaUso / DocumentoErp *(novos)*

### Integrações — parcial

| Área | Status | Notas |
|------|--------|-------|
| WhatsApp Z-API | Parcial | Webhook + inbox em arquivo; QR/fluxo CRM |
| OpenAI | Parcial | Chave e chat assistente |
| Boleto em CR | Parcial | Endpoint existe; banco/CNAB incompleto |
| NF-e / NFC-e / NFS-e | **Faltando** | Sem stack SEFAZ/prefeitura completa nos controllers |
| WebSocket | **Faltando** | Front/Apache preparados; Spring sem endpoint `/ws` |
| Gateway Pix/cartão loja | **Faltando** | Pedido vitrine; pagamento real não |

### Persistência

- Schema base: `backend/src/main/resources/db/schema.sql` + migrações `V2026*`.
- `ddl-auto=none` — mudanças de tabela precisam de SQL explícito.
- Backup zip: `backups/mysql/20261206/`.

### Empacote desktop

- Perfil Maven `-Pdesktop` copia `frontend/dist` → `target/classes/static`.
- `ops/empacotar-exe.ps1` gera runtime Windows.

## Lacunas estruturais do back

1. **Fiscal:** autorização, cancelamento, carta de correção, XML/DANFE, contingência.
2. **Bancário:** remessa/retorno, conciliação OFX, tarifas.
3. **RH:** ponto ok na UI; eSocial, folha e guias sem domínio completo no Java.
4. **Multiempresa / webhooks outbound / PrintNode:** preferências sem serviços robustos.
5. **Conferência de mercadoria:** sem controller dedicado (só stub no front).
6. **Contratos/cobranças de serviço:** sem API dedicada equivalente ao menu.
7. **Testes automatizados:** poucos; cobertura dos fluxos P0 ainda baixa.
