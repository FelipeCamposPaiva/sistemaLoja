-- EER views — catálogo operacional pós-ondas Tiny (0–6)
-- Idempotente: CREATE OR REPLACE. MySQL 8.x / temdetudo_db
-- Fonte documental: docs/eer/schema-eer.md

SET NAMES utf8mb4;

-- ===========================================================================
-- Cadastros / multiempresa
-- ===========================================================================
CREATE OR REPLACE VIEW vw_empresas_ativas AS
SELECT
  e.id,
  e.razao_social,
  e.nome_fantasia,
  e.cnpj,
  e.uf,
  e.cidade,
  e.regime_tributario,
  e.crt,
  e.ambiente_nf,
  e.tiny_id,
  e.ativo
FROM empresas e
WHERE COALESCE(e.ativo, 1) = 1;

CREATE OR REPLACE VIEW vw_contatos_clientes AS
SELECT
  c.id,
  c.tiny_id,
  c.nome,
  c.fantasia AS nome_fantasia,
  c.cpf_cnpj,
  c.telefone,
  c.email,
  c.cidade,
  c.estado,
  c.cep,
  c.endereco,
  c.vendedor_id,
  c.lista_preco,
  c.ativo,
  c.legado_cliente_id,
  c.empresa_id,
  c.criado_em
FROM contatos c
WHERE COALESCE(c.eh_cliente, 0) = 1
   OR (c.tipo IS NOT NULL AND UPPER(c.tipo) LIKE '%CLIENTE%');

CREATE OR REPLACE VIEW vw_contatos_fornecedores AS
SELECT
  c.id,
  c.tiny_id,
  c.nome AS razao_social,
  c.fantasia AS nome_fantasia,
  c.cpf_cnpj AS cnpj,
  c.telefone,
  c.email,
  c.cidade,
  c.estado,
  c.ie AS inscricao_estadual,
  c.ativo,
  c.legado_fornecedor_id,
  c.empresa_id,
  c.criado_em
FROM contatos c
WHERE COALESCE(c.eh_fornecedor, 0) = 1
   OR (c.tipo IS NOT NULL AND UPPER(c.tipo) LIKE '%FORNEC%');

CREATE OR REPLACE VIEW vw_locais_empresa AS
SELECT
  l.id,
  l.nome,
  l.sigla,
  l.tipo,
  l.ativo,
  l.tiny_id,
  l.codigo_externo,
  l.empresa_id,
  e.razao_social AS empresa_nome,
  e.cnpj AS empresa_cnpj
FROM locais l
LEFT JOIN empresas e ON e.id = l.empresa_id;

CREATE OR REPLACE VIEW vw_usuarios_empresa AS
SELECT
  u.id,
  u.nome,
  u.usuario,
  u.email,
  u.perfil,
  u.ativo,
  u.dois_fatores,
  u.empresa_id,
  e.razao_social AS empresa_nome,
  e.cnpj AS empresa_cnpj,
  u.ultimo_login,
  u.tiny_id
FROM usuarios u
LEFT JOIN empresas e ON e.id = u.empresa_id;

-- ===========================================================================
-- Estoque
-- ===========================================================================
CREATE OR REPLACE VIEW vw_estoque_por_local AS
SELECT
  e.id AS estoque_id,
  e.produto_id,
  p.sku,
  p.codigo_barras,
  p.gtin,
  p.nome AS produto_nome,
  p.tipo_produto,
  p.estoque_minimo,
  p.estoque_maximo,
  p.ativo AS produto_ativo,
  e.local_id,
  l.nome AS local_nome,
  l.sigla AS local_sigla,
  e.quantidade,
  COALESCE(e.reservado, 0) AS reservado,
  (e.quantidade - COALESCE(e.reservado, 0)) AS disponivel,
  CASE
    WHEN p.estoque_minimo IS NOT NULL AND p.estoque_minimo > 0
         AND e.quantidade <= p.estoque_minimo THEN 1
    ELSE 0
  END AS estoque_baixo
FROM estoque e
JOIN produtos p ON p.id = e.produto_id
LEFT JOIN locais l ON l.id = e.local_id;

CREATE OR REPLACE VIEW vw_produtos_estoque AS
SELECT
  p.id AS produto_id,
  p.sku,
  p.codigo_barras,
  p.gtin,
  p.nome,
  p.categoria,
  p.categoria_id,
  p.unidade,
  p.tipo_produto,
  COALESCE(s.qtd_total, 0) AS estoque,
  p.estoque_minimo,
  p.estoque_maximo,
  p.preco,
  p.custo,
  p.custo_medio,
  p.marca_id,
  m.nome AS marca_nome,
  p.local_id,
  l.nome AS local_nome,
  l.sigla AS local_sigla,
  p.localizacao,
  p.fornecedor_id,
  p.ativo,
  p.tiny_id,
  COALESCE(s.qtd_reservada, 0) AS reservado,
  COALESCE(s.qtd_total, 0) - COALESCE(s.qtd_reservada, 0) AS disponivel,
  CASE
    WHEN p.estoque_minimo IS NOT NULL AND p.estoque_minimo > 0
         AND COALESCE(s.qtd_total, 0) <= p.estoque_minimo THEN 1
    ELSE 0
  END AS estoque_baixo,
  CASE
    WHEN p.estoque_maximo IS NOT NULL AND COALESCE(s.qtd_total, 0) >= p.estoque_maximo THEN 1
    ELSE 0
  END AS estoque_acima_maximo
FROM produtos p
LEFT JOIN marcas m ON m.id = p.marca_id
LEFT JOIN locais l ON l.id = p.local_id
LEFT JOIN (
  SELECT
    produto_id,
    SUM(quantidade) AS qtd_total,
    SUM(COALESCE(reservado, 0)) AS qtd_reservada
  FROM estoque
  GROUP BY produto_id
) s ON s.produto_id = p.id;

CREATE OR REPLACE VIEW vw_estoque_baixo AS
SELECT *
FROM vw_produtos_estoque
WHERE estoque_baixo = 1
  AND (ativo IS NULL OR ativo = 1);

CREATE OR REPLACE VIEW vw_estoque_agua_limpa AS
SELECT v.*
FROM vw_estoque_por_local v
WHERE v.local_sigla = 'AL' OR v.local_nome = 'Água Limpa';

CREATE OR REPLACE VIEW vw_estoque_auditoria AS
SELECT
  m.id,
  m.data_movimento,
  m.usuario_id,
  COALESCE(m.usuario_nome, u.nome, u.usuario, u.email) AS usuario_nome,
  m.produto_id,
  p.sku AS produto_sku,
  p.nome AS produto_nome,
  m.tipo,
  m.origem,
  m.origem_id,
  m.origem_ref,
  m.quantidade,
  m.saldo_anterior,
  m.saldo_posterior,
  m.status,
  m.movimento_origem_id,
  m.local_origem,
  m.local_destino,
  m.observacao
FROM estoque_movimentacao m
LEFT JOIN produtos p ON p.id = m.produto_id
LEFT JOIN usuarios u ON u.id = m.usuario_id;

CREATE OR REPLACE VIEW vw_reservas_estoque_ativas AS
SELECT
  r.id,
  r.produto_id,
  p.sku,
  p.nome AS produto_nome,
  r.local_id,
  l.nome AS local_nome,
  l.sigla AS local_sigla,
  r.pedido_id,
  pv.numero AS pedido_numero,
  r.quantidade,
  r.status,
  r.criado_em,
  r.liberado_em,
  r.observacao
FROM estoque_reservas r
LEFT JOIN produtos p ON p.id = r.produto_id
LEFT JOIN locais l ON l.id = r.local_id
LEFT JOIN pedidos_venda pv ON pv.id = r.pedido_id
WHERE UPPER(COALESCE(r.status, 'ATIVA')) = 'ATIVA'
  AND r.liberado_em IS NULL;

-- ===========================================================================
-- Vendas / NF / PDV / expedição
-- ===========================================================================
CREATE OR REPLACE VIEW vw_pedidos_abertos AS
SELECT
  p.id,
  p.numero,
  p.tiny_id,
  p.cliente_id,
  p.contato_id,
  p.cliente_nome,
  p.data_pedido,
  p.valor_total,
  p.status,
  p.canal,
  p.origem,
  p.pedido_ecommerce,
  p.local_id,
  p.separacao,
  p.expedicao,
  p.nota_fiscal_id,
  p.vendedor,
  p.vendedor_id
FROM pedidos_venda p
WHERE p.status IS NULL
   OR UPPER(p.status) NOT IN ('FATURADO', 'CANCELADO', 'CANCELADA', 'ENTREGUE', 'CONCLUIDO', 'CONCLUIDA');

CREATE OR REPLACE VIEW vw_pedidos_itens_resumo AS
SELECT
  p.id AS pedido_id,
  p.numero,
  p.status,
  p.data_pedido,
  p.valor_total,
  COUNT(i.id) AS qtd_itens,
  COALESCE(SUM(i.quantidade), 0) AS qtd_pecas,
  COALESCE(SUM(i.valor_total), 0) AS valor_itens
FROM pedidos_venda p
LEFT JOIN pedidos_venda_itens i ON i.pedido_id = p.id
GROUP BY p.id, p.numero, p.status, p.data_pedido, p.valor_total;

CREATE OR REPLACE VIEW vw_pedidos_faturamento_periodo AS
SELECT
  DATE(COALESCE(p.data_faturamento, p.data_pedido)) AS data_ref,
  COALESCE(p.canal, 'ERP') AS canal,
  COUNT(*) AS qtd_pedidos,
  COALESCE(SUM(p.valor_total), 0) AS valor_total
FROM pedidos_venda p
WHERE p.status IS NULL
   OR UPPER(p.status) NOT IN ('CANCELADO', 'CANCELADA')
GROUP BY DATE(COALESCE(p.data_faturamento, p.data_pedido)), COALESCE(p.canal, 'ERP');

CREATE OR REPLACE VIEW vw_nf_pendentes AS
SELECT
  n.id,
  n.modelo,
  n.numero,
  n.serie,
  n.chave,
  n.status,
  n.ambiente,
  n.pedido_id,
  n.valor_total,
  n.data_emissao,
  n.mensagem_sefaz
FROM notas_fiscais n
WHERE UPPER(COALESCE(n.status, '')) IN ('RASCUNHO', 'PENDENTE', 'REJEITADA', 'PROCESSANDO', 'ERRO')
   OR n.status IS NULL;

CREATE OR REPLACE VIEW vw_expedicoes_pendentes AS
SELECT
  e.id,
  e.pedido_id,
  p.numero AS pedido_numero,
  e.status,
  e.codigo_rastreio,
  e.data_envio,
  p.separacao,
  p.expedicao AS pedido_expedicao,
  p.canal
FROM expedicoes e
LEFT JOIN pedidos_venda p ON p.id = e.pedido_id
WHERE UPPER(COALESCE(e.status, '')) IN ('PENDENTE', 'SEPARACAO', 'AGUARDANDO')
   OR e.status IS NULL;

CREATE OR REPLACE VIEW vw_pdv_sessoes_abertas AS
SELECT
  s.id,
  s.usuario_id,
  COALESCE(s.usuario_nome, u.nome) AS usuario_nome,
  s.local_id,
  l.nome AS local_nome,
  s.conta_financeira_id,
  cf.nome AS conta_nome,
  s.status,
  s.abertura,
  s.valor_abertura,
  s.observacao
FROM pdv_sessoes s
LEFT JOIN usuarios u ON u.id = s.usuario_id
LEFT JOIN locais l ON l.id = s.local_id
LEFT JOIN contas_financeiras cf ON cf.id = s.conta_financeira_id
WHERE UPPER(COALESCE(s.status, 'ABERTA')) = 'ABERTA'
  AND s.fechamento IS NULL;

-- ===========================================================================
-- Financeiro
-- ===========================================================================
CREATE OR REPLACE VIEW vw_caixa_resumo AS
SELECT
  DATE(c.data_movimento) AS data_ref,
  c.conta_financeira_id,
  cf.nome AS conta_nome,
  c.tipo,
  COUNT(*) AS qtd_lancamentos,
  COALESCE(SUM(c.valor), 0) AS total
FROM caixa c
LEFT JOIN contas_financeiras cf ON cf.id = c.conta_financeira_id
GROUP BY DATE(c.data_movimento), c.conta_financeira_id, cf.nome, c.tipo;

CREATE OR REPLACE VIEW vw_fluxo_caixa_diario AS
SELECT
  data_ref,
  conta_financeira_id,
  conta_nome,
  COALESCE(SUM(CASE WHEN UPPER(tipo) IN ('ENTRADA','CREDITO','C','RECEITA') THEN total ELSE 0 END), 0) AS entradas,
  COALESCE(SUM(CASE WHEN UPPER(tipo) IN ('SAIDA','DEBITO','D','DESPESA') THEN total ELSE 0 END), 0) AS saidas,
  COALESCE(SUM(CASE WHEN UPPER(tipo) IN ('ENTRADA','CREDITO','C','RECEITA') THEN total
                    WHEN UPPER(tipo) IN ('SAIDA','DEBITO','D','DESPESA') THEN -total
                    ELSE 0 END), 0) AS saldo_dia
FROM vw_caixa_resumo
GROUP BY data_ref, conta_financeira_id, conta_nome;

CREATE OR REPLACE VIEW vw_contas_abertas AS
SELECT
  'PAGAR' AS tipo_conta,
  cp.id,
  COALESCE(cp.contato_id, cp.fornecedor_id) AS pessoa_id,
  COALESCE(ct.nome, f.razao_social, f.nome_fantasia) AS pessoa_nome,
  cp.valor,
  cp.vencimento,
  cp.status,
  cp.nota_entrada_id,
  cp.data_pagamento AS data_liquidacao,
  cp.pedido_id,
  cp.tiny_id,
  CASE WHEN cp.vencimento IS NOT NULL AND cp.vencimento < CURDATE() THEN 1 ELSE 0 END AS vencida
FROM contas_pagar cp
LEFT JOIN contatos ct ON ct.id = COALESCE(cp.contato_id, cp.fornecedor_id)
LEFT JOIN fornecedores f ON f.id = cp.fornecedor_id
WHERE cp.status IS NULL
   OR UPPER(cp.status) NOT IN ('PAGO', 'CANCELADO', 'QUITADO')

UNION ALL

SELECT
  'RECEBER' AS tipo_conta,
  cr.id,
  COALESCE(cr.contato_id, cr.cliente_id) AS pessoa_id,
  COALESCE(ct.nome, c.nome, c.nome_fantasia) AS pessoa_nome,
  cr.valor,
  cr.vencimento,
  cr.status,
  NULL AS nota_entrada_id,
  cr.data_recebimento AS data_liquidacao,
  cr.pedido_id,
  cr.tiny_id,
  CASE WHEN cr.vencimento IS NOT NULL AND cr.vencimento < CURDATE() THEN 1 ELSE 0 END AS vencida
FROM contas_receber cr
LEFT JOIN contatos ct ON ct.id = COALESCE(cr.contato_id, cr.cliente_id)
LEFT JOIN clientes c ON c.id = cr.cliente_id
WHERE cr.status IS NULL
   OR UPPER(cr.status) NOT IN ('RECEBIDO', 'PAGO', 'CANCELADO', 'QUITADO');

CREATE OR REPLACE VIEW vw_cobrancas_abertas AS
SELECT
  cb.id,
  cb.conta_receber_id,
  cb.contato_id,
  cb.nosso_numero,
  cb.status,
  cb.valor,
  cb.vencimento,
  cb.pix_txid,
  CASE WHEN cb.vencimento IS NOT NULL AND cb.vencimento < CURDATE()
            AND UPPER(COALESCE(cb.status,'')) NOT IN ('PAGA','PAGO','CANCELADA') THEN 1 ELSE 0 END AS vencida
FROM cobrancas_bancarias cb
WHERE UPPER(COALESCE(cb.status, '')) NOT IN ('PAGA', 'PAGO', 'CANCELADA', 'BAIXADA');

-- ===========================================================================
-- Suprimentos
-- ===========================================================================
CREATE OR REPLACE VIEW vw_oc_abertas AS
SELECT
  oc.id,
  oc.numero,
  oc.tiny_id,
  oc.fornecedor_id,
  oc.contato_id,
  COALESCE(ct.nome, f.razao_social, f.nome_fantasia) AS fornecedor_nome,
  oc.data_emissao,
  oc.previsao_entrega,
  oc.status,
  oc.valor_total,
  oc.local_id,
  (SELECT COUNT(*) FROM ordem_compra_itens i WHERE i.ordem_id = oc.id) AS qtd_itens
FROM ordens_compra oc
LEFT JOIN contatos ct ON ct.id = oc.contato_id
LEFT JOIN fornecedores f ON f.id = oc.fornecedor_id
WHERE oc.status IS NULL
   OR UPPER(oc.status) NOT IN ('RECEBIDA', 'RECEBIDO', 'CANCELADA', 'CANCELADO', 'CONCLUIDA', 'CONCLUIDO', 'FINALIZADA');

CREATE OR REPLACE VIEW vw_entrada_pendente_estoque AS
SELECT
  ne.id,
  ne.numero_nf,
  ne.chave_nfe,
  ne.tiny_id,
  ne.fornecedor_id,
  ne.contato_id,
  COALESCE(ct.nome, f.razao_social, f.nome_fantasia) AS fornecedor_nome,
  ne.ordem_compra_id,
  ne.data_entrada,
  ne.status,
  ne.valor_total,
  ne.local_id,
  ne.estoque_lancado,
  ne.financeiro_lancado
FROM notas_entrada ne
LEFT JOIN contatos ct ON ct.id = ne.contato_id
LEFT JOIN fornecedores f ON f.id = ne.fornecedor_id
WHERE COALESCE(ne.estoque_lancado, 0) = 0
  AND (ne.status IS NULL OR UPPER(ne.status) NOT IN ('CANCELADA', 'CANCELADO'));

CREATE OR REPLACE VIEW vw_conferencias_abertas AS
SELECT
  c.id,
  c.nota_entrada_id,
  c.ordem_compra_id,
  c.status,
  c.local_id,
  c.usuario_id,
  c.iniciado_em,
  ne.numero_nf
FROM conferencia_compra c
LEFT JOIN notas_entrada ne ON ne.id = c.nota_entrada_id
WHERE c.status IS NULL
   OR UPPER(c.status) IN ('ABERTA', 'EM_ANDAMENTO', 'PENDENTE');

-- ===========================================================================
-- Serviços / e-commerce / produção
-- ===========================================================================
CREATE OR REPLACE VIEW vw_os_resumo AS
SELECT
  os.id,
  os.numero,
  os.cliente_id,
  os.contato_id,
  os.contrato_id,
  COALESCE(cli.nome, ct.nome) AS cliente_nome,
  os.status,
  os.status_id,
  st.nome AS status_nome,
  os.prioridade,
  os.valor,
  os.data_abertura,
  os.data_previsao,
  os.data_entrega,
  os.data_conclusao,
  os.responsavel,
  os.local_id,
  loc.nome AS local_nome,
  os.tiny_id,
  (SELECT COUNT(*) FROM os_itens i WHERE i.os_id = os.id) AS qtd_itens,
  (SELECT COUNT(*) FROM os_consumo c WHERE c.os_id = os.id) AS qtd_consumos,
  (SELECT COALESCE(SUM(c.quantidade), 0) FROM os_consumo c WHERE c.os_id = os.id) AS qtd_consumo_total
FROM ordens_servico os
LEFT JOIN clientes cli ON cli.id = os.cliente_id
LEFT JOIN contatos ct ON ct.id = COALESCE(os.contato_id, os.cliente_id)
LEFT JOIN os_status st ON st.id = os.status_id
LEFT JOIN locais loc ON loc.id = os.local_id;

CREATE OR REPLACE VIEW vw_producao_aberta AS
SELECT
  pr.id,
  pr.os_id,
  pr.cliente,
  pr.produto,
  pr.quantidade,
  pr.data_entrega,
  pr.prioridade,
  pr.responsavel,
  pr.etapa,
  pr.status,
  pr.inicio,
  pr.local_id,
  loc.nome AS local_nome
FROM producao pr
LEFT JOIN locais loc ON loc.id = pr.local_id
WHERE pr.status IS NULL
   OR UPPER(pr.status) NOT IN ('CONCLUIDO', 'CONCLUIDA', 'FINALIZADO', 'CANCELADO');

CREATE OR REPLACE VIEW vw_contratos_ativos AS
SELECT
  c.id,
  c.contato_id,
  c.cliente_id,
  COALESCE(ct.nome, cli.nome) AS cliente_nome,
  c.descricao,
  c.situacao,
  c.data_contrato,
  c.valor,
  c.dia_vencimento,
  c.periodicidade,
  c.termino,
  c.tiny_id
FROM contratos_servico c
LEFT JOIN contatos ct ON ct.id = c.contato_id
LEFT JOIN clientes cli ON cli.id = c.cliente_id
WHERE UPPER(COALESCE(c.situacao, 'ATIVO')) IN ('ATIVO', 'ATIVA', 'VIGENTE');

CREATE OR REPLACE VIEW vw_cobrancas_servico_abertas AS
SELECT
  cb.id,
  cb.contrato_id,
  c.descricao AS contrato_descricao,
  cb.competencia,
  cb.vencimento,
  cb.valor,
  cb.status,
  cb.conta_receber_id,
  cb.nota_servico_id,
  CASE WHEN cb.vencimento IS NOT NULL AND cb.vencimento < CURDATE()
            AND UPPER(COALESCE(cb.status,'')) NOT IN ('PAGA','PAGO','CANCELADA') THEN 1 ELSE 0 END AS vencida
FROM cobrancas_servico cb
LEFT JOIN contratos_servico c ON c.id = cb.contrato_id
WHERE UPPER(COALESCE(cb.status, '')) NOT IN ('PAGA', 'PAGO', 'CANCELADA', 'BAIXADA');

CREATE OR REPLACE VIEW vw_notas_servico_pendentes AS
SELECT
  n.id,
  n.numero,
  n.status,
  n.ambiente,
  n.contrato_id,
  n.cobranca_id,
  n.contato_id,
  COALESCE(ct.nome, cli.nome) AS cliente_nome,
  n.valor_total,
  n.data_emissao,
  n.mensagem,
  n.tiny_id
FROM notas_servico n
LEFT JOIN contatos ct ON ct.id = n.contato_id
LEFT JOIN clientes cli ON cli.id = n.cliente_id
WHERE UPPER(COALESCE(n.status, 'RASCUNHO')) IN ('RASCUNHO', 'PENDENTE', 'REJEITADA', 'ERRO', 'PROCESSANDO')
   OR n.status IS NULL;

CREATE OR REPLACE VIEW vw_anuncios_canais AS
SELECT
  a.id,
  a.produto_id,
  p.sku,
  p.nome AS produto_nome,
  a.canal,
  a.codigo,
  a.titulo,
  a.status,
  a.preco,
  a.estoque_publicado,
  a.url,
  a.sincronizado_em,
  a.tiny_id
FROM produto_anuncio a
LEFT JOIN produtos p ON p.id = a.produto_id;

CREATE OR REPLACE VIEW vw_perguntas_ecommerce_abertas AS
SELECT *
FROM ecommerce_perguntas
WHERE UPPER(COALESCE(status, '')) IN ('ABERTA', 'PENDENTE')
   OR status IS NULL;

CREATE OR REPLACE VIEW vw_pos_venda_abertos AS
SELECT
  pv.id,
  pv.canal,
  pv.pedido_id,
  p.numero AS pedido_numero,
  pv.pedido_ecommerce,
  pv.tipo,
  pv.status,
  pv.mensagem,
  pv.criado_em,
  pv.tiny_id
FROM ecommerce_pos_venda pv
LEFT JOIN pedidos_venda p ON p.id = pv.pedido_id
WHERE UPPER(COALESCE(pv.status, '')) IN ('ABERTO', 'ABERTA', 'PENDENTE', 'EM_ANDAMENTO')
   OR pv.status IS NULL;

-- ===========================================================================
-- Config / migração / cut-over
-- ===========================================================================
CREATE OR REPLACE VIEW vw_parametros_por_modulo AS
SELECT
  p.id,
  p.empresa_id,
  e.razao_social AS empresa_nome,
  p.modulo,
  p.chave,
  CASE WHEN p.tipo = 'secret' AND p.valor IS NOT NULL AND p.valor <> '' THEN '***' ELSE p.valor END AS valor,
  p.tipo,
  p.descricao,
  p.atualizado_em
FROM parametros_sistema p
LEFT JOIN empresas e ON e.id = p.empresa_id;

CREATE OR REPLACE VIEW vw_api_tokens_ativos AS
SELECT
  t.id,
  t.empresa_id,
  t.usuario_id,
  t.nome,
  t.token_prefixo,
  t.escopos,
  t.ativo,
  t.ultimo_uso_em,
  t.expira_em,
  t.criado_em
FROM api_tokens t
WHERE t.ativo = 1
  AND t.revogado_em IS NULL
  AND (t.expira_em IS NULL OR t.expira_em > NOW());

CREATE OR REPLACE VIEW vw_webhooks_ativos AS
SELECT
  w.id,
  w.empresa_id,
  w.nome,
  w.url,
  w.ativo,
  w.evento_vendas,
  w.evento_pedidos_enviados,
  w.evento_estoque,
  w.evento_notas_autorizadas,
  w.ultimo_status_http,
  w.ultimo_envio_em,
  w.falhas_consecutivas
FROM webhooks w
WHERE w.ativo = 1;

CREATE OR REPLACE VIEW vw_migracao_resumo AS
SELECT
  onda,
  COUNT(*) AS lotes,
  SUM(COALESCE(qtd_ok, 0)) AS qtd_ok,
  SUM(COALESCE(qtd_erro, 0)) AS qtd_erro,
  MIN(tiny_id_min) AS tiny_id_min,
  MAX(tiny_id_max) AS tiny_id_max,
  MAX(COALESCE(finalizado_em, criado_em)) AS ultima_execucao
FROM migracao_lotes
GROUP BY onda;

CREATE OR REPLACE VIEW vw_cutover_metricas AS
SELECT
  (SELECT COUNT(*) FROM contatos) AS contatos,
  (SELECT COUNT(*) FROM contatos WHERE tiny_id IS NOT NULL) AS contatos_tiny_id,
  (SELECT COUNT(*) FROM produtos) AS produtos,
  (SELECT COUNT(*) FROM estoque) AS estoque_linhas,
  (SELECT COUNT(*) FROM pedidos_venda) AS pedidos,
  (SELECT COUNT(*) FROM vw_pedidos_abertos) AS pedidos_abertos,
  (SELECT COUNT(*) FROM caixa) AS caixa,
  (SELECT COUNT(*) FROM contas_receber) AS contas_receber,
  (SELECT COUNT(*) FROM contas_pagar) AS contas_pagar,
  (SELECT COUNT(*) FROM ordens_compra) AS ordens_compra,
  (SELECT COUNT(*) FROM ordens_servico) AS ordens_servico,
  (SELECT COUNT(*) FROM contratos_servico) AS contratos_servico,
  (SELECT COUNT(*) FROM notas_fiscais) AS notas_fiscais,
  (SELECT COUNT(*) FROM parametros_sistema) AS parametros,
  (SELECT COUNT(*) FROM migracao_lotes) AS lotes_migracao,
  (SELECT COUNT(*) FROM information_schema.views
     WHERE table_schema = DATABASE() AND table_name LIKE 'vw_%') AS views_operacionais;

-- Lote
INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
SELECT
  'EER-Views',
  'catalogo_views',
  'V20261206__eer_views.sql',
  (SELECT COUNT(*) FROM information_schema.views
     WHERE table_schema = DATABASE() AND table_name LIKE 'vw_%'),
  0,
  'OK',
  'Catálogo EER de views operacionais reaplicado',
  NOW(),
  NOW()
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'EER-Views' AND entidade = 'catalogo_views'
    AND arquivo = 'V20261206__eer_views.sql'
);
