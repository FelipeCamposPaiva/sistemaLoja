# EER — ERP Tem de Tudo (`temdetudo_db`)

Modelo alinhado ao MySQL 8 após as ondas Tiny `V20261206__tiny_p0`…`p6` (2026-12-06), cruzado com JPA em `backend/src/main/java/com/temdetudo/erp/entity`.  
`ddl-auto=none`: o schema vive no MySQL.

| Arquivo | Função |
| --- | --- |
| `backend/src/main/resources/db/schema.sql` | Referência / bootstrap das tabelas de operação |
| `backend/src/main/resources/db/V20260829__indexes_views.sql` | FKs/índices legados + views base |
| `backend/src/main/resources/db/V20261206__tiny_p0`…`p6_*.sql` | Adequação Tiny (DDL + views por onda) |
| `backend/src/main/resources/db/V20261206__eer_views.sql` | **Catálogo consolidado de views** (reaplicar) |
| Este arquivo | Relacionamentos, gaps JPA ↔ banco, catálogo de views |

Não há arquivo `.mwb`. Diagrama abaixo (Mermaid) + SQL são o modelo.

## Diagrama (núcleo + Tiny)

```mermaid
erDiagram
    EMPRESAS ||--o{ LOCAIS : possui
    EMPRESAS ||--o{ USUARIOS : multiempresa
    EMPRESAS ||--o{ CONTATOS : escopo
    EMPRESAS ||--o{ PARAMETROS_SISTEMA : config
    USUARIOS ||--o{ USUARIO_EMPRESAS : vinculo
    EMPRESAS ||--o{ USUARIO_EMPRESAS : vinculo
    USUARIOS ||--o{ ESTOQUE_MOVIMENTACAO : registra
    USUARIOS ||--o{ API_TOKENS : gera
    LOCAIS ||--o{ ESTOQUE : saldo
    LOCAIS ||--o{ ESTOQUE_RESERVAS : reserva
    LOCAIS ||--o{ ESTOQUE_MOVIMENTACAO : origem_destino
    MARCAS ||--o{ PRODUTOS : marca
    PRODUTOS ||--o{ ESTOQUE : saldo
    PRODUTOS ||--o{ ESTOQUE_RESERVAS : reserva
    PRODUTOS ||--o{ PRODUTO_ANUNCIO : anuncia
    PRODUTOS ||--o{ PEDIDOS_VENDA_ITENS : vende
    PRODUTOS ||--o{ ORDEM_COMPRA_ITENS : compra
    CONTATOS ||--o{ PEDIDOS_VENDA : compra
    CONTATOS ||--o{ CONTAS_PAGAR : paga
    CONTATOS ||--o{ CONTAS_RECEBER : recebe
    CONTATOS ||--o{ ORDENS_SERVICO : solicita
    CONTATOS ||--o{ CONTRATOS_SERVICO : contrata
    CONTATOS ||--o{ ORDENS_COMPRA : fornece
    CLIENTES ||--o{ PEDIDOS_VENDA : legado
    PEDIDOS_VENDA ||--|{ PEDIDOS_VENDA_ITENS : itens
    PEDIDOS_VENDA ||--o{ NOTAS_FISCAIS : fatura
    PEDIDOS_VENDA ||--o{ EXPEDICOES : envia
    PEDIDOS_VENDA ||--o{ ESTOQUE_RESERVAS : reserva
    CONTAS_FINANCEIRAS ||--o{ CAIXA : movimenta
    CONTAS_RECEBER ||--o{ COBRANCAS_BANCARIAS : boleto_pix
    ORDENS_COMPRA ||--|{ ORDEM_COMPRA_ITENS : itens
    ORDENS_COMPRA ||--o{ NOTAS_ENTRADA : atende
    NOTAS_ENTRADA ||--o{ CONFERENCIA_COMPRA : confere
    CONTRATOS_SERVICO ||--o{ COBRANCAS_SERVICO : recorrencia
    CONTRATOS_SERVICO ||--o{ NOTAS_SERVICO : nfs_e
    CONTRATOS_SERVICO ||--o{ ORDENS_SERVICO : gera
    ORDENS_SERVICO ||--o{ OS_ITENS : itens
    ORDENS_SERVICO ||--o{ OS_CONSUMO : consumo
    ORDENS_SERVICO ||--o{ PRODUCAO : produz
    EMPRESAS ||--o{ WEBHOOKS : notifica
    MIGRACAO_LOTES {
        bigint id PK
        varchar onda
        varchar entidade
        int qtd_ok
        varchar status
    }
```

## Entidades JPA ↔ tabelas (pós-Tiny)

| JPA / domínio | Tabela | Notas |
| --- | --- | --- |
| `Usuario` | `usuarios` | + `dois_fatores`, `empresa_id`, `tiny_id` (Onda 6) |
| `Produto` | `produtos` | multi-depósito via `estoque`; `tiny_id`, `tipo_produto`, `gtin` |
| `Cliente` | `clientes` | espelho parcial; pessoa unificada em `contatos` |
| — | `contatos` | hub Tiny (cliente/fornecedor/transportador) |
| — | `empresas` / `locais` | multiempresa + depósitos |
| `PedidoVenda` | `pedidos_venda` | `contato_id`, `canal`, `tiny_id`, vínculo NF |
| — | `notas_fiscais` | modelo 55/65 |
| `Caixa` / contas | `caixa`, `contas_*`, `contas_financeiras` | OFX/cobranças nas ondas 3 |
| `OrdemCompra` / `NotaEntrada` | `ordens_compra`, `notas_entrada` | + `conferencia_compra`, `servicos_tomados` |
| `OrdemServico` | `ordens_servico` | + `contrato_id`, `contato_id` |
| — | `contratos_servico`, `cobrancas_servico`, `notas_servico` | Onda 5 |
| `ProdutoAnuncio` | `produto_anuncio` | + `ecommerce_perguntas`, `ecommerce_pos_venda` |
| — | `parametros_sistema`, `api_tokens`, `webhooks` | Onda 6 / `/api/config` |
| — | `migracao_lotes` | auditoria cut-over |

### Inconsistência consciente

Contas/OS/OC ainda podem apontar IDs em `clientes`/`fornecedores` **e** `contatos`. Views usam `COALESCE(contato, legado)`.

## Views (catálogo EER)

Aplicar / reaplicar:

```text
mysql ... temdetudo_db -e "source .../V20261206__eer_views.sql"
```

### Cadastros / multiempresa

| View | Uso |
| --- | --- |
| `vw_empresas_ativas` | Empresas operacionais |
| `vw_contatos_clientes` | Contatos marcados cliente |
| `vw_contatos_fornecedores` | Contatos marcados fornecedor |
| `vw_locais_empresa` | Depósitos × empresa |
| `vw_usuarios_empresa` | Usuários × empresa / 2FA |

### Estoque

| View | Uso |
| --- | --- |
| `vw_estoque_por_local` | Saldo + reservado + disponível por depósito |
| `vw_produtos_estoque` | Produto + soma multi-depósito + flags min/max |
| `vw_estoque_baixo` | Recorte operacional abaixo do mínimo |
| `vw_estoque_agua_limpa` | Filtro depósito Água Limpa (AL) |
| `vw_estoque_auditoria` | Movimentações com usuário/produto |
| `vw_reservas_estoque_ativas` | Reservas de pedido ainda ativas |

### Vendas / NF / PDV

| View | Uso |
| --- | --- |
| `vw_pedidos_abertos` | Pedidos não faturados/cancelados |
| `vw_pedidos_itens_resumo` | Totais de itens por pedido |
| `vw_pedidos_faturamento_periodo` | Agregado diário × canal |
| `vw_nf_pendentes` | NF-e/NFC-e não autorizadas |
| `vw_expedicoes_pendentes` | Envios em aberto |
| `vw_pdv_sessoes_abertas` | Caixa PDV aberto |

### Financeiro

| View | Uso |
| --- | --- |
| `vw_caixa_resumo` | Lançamentos por dia/conta/tipo |
| `vw_fluxo_caixa_diario` | Entradas/saídas/saldo do dia |
| `vw_contas_abertas` | Pagar + receber em aberto (contatos+legado) |
| `vw_cobrancas_abertas` | Boleto/PIX registrados abertos |

### Suprimentos

| View | Uso |
| --- | --- |
| `vw_oc_abertas` | Ordens de compra abertas |
| `vw_entrada_pendente_estoque` | NF entrada sem estoque lançado |
| `vw_conferencias_abertas` | Conferências de compra abertas |

### Serviços / e-commerce / produção

| View | Uso |
| --- | --- |
| `vw_os_resumo` | OS + cliente/contrato + totais |
| `vw_producao_aberta` | Produção não finalizada |
| `vw_contratos_ativos` | Contratos de serviço vigentes |
| `vw_cobrancas_servico_abertas` | Cobranças recorrentes abertas |
| `vw_notas_servico_pendentes` | NFS-e pendentes |
| `vw_anuncios_canais` | Anúncios × SKU/canal |
| `vw_perguntas_ecommerce_abertas` | Perguntas marketplace abertas |
| `vw_pos_venda_abertos` | Pós-venda ML/etc. em aberto |

### Config / cut-over

| View | Uso |
| --- | --- |
| `vw_parametros_por_modulo` | Preferências (mascara `secret`) |
| `vw_api_tokens_ativos` | Tokens API válidos (sem hash) |
| `vw_webhooks_ativos` | Endpoints outbound ativos |
| `vw_migracao_resumo` | Agregado por onda em `migracao_lotes` |
| `vw_cutover_metricas` | Contagens para reconciliação Tiny |

## FKs (resumo)

- Mantidas: `estoque`→produto/local; contas/OS legado→`contatos`; pedidos→`clientes`/`locais`.
- Ondas Tiny preferem colunas `contato_id` / `empresa_id` / `tiny_id` + índices UK; FKs novas só onde tipos batem.
- Dívida INT×BIGINT (`os_consumo`, itens OC/NF) permanece documentada — views não dependem dessas FKs.

## Como aplicar (lab)

```text
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --defaults-extra-file=... --database=temdetudo_db --default-character-set=utf8mb4 -e "source C:/Projetos/ERP-TemDeTudo/backend/src/main/resources/db/V20261206__eer_views.sql"
```

Banco vazio: `schema.sql` → ondas `tiny_p0`…`p6` → `eer_views.sql`.
