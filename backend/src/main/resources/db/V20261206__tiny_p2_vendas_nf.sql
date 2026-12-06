-- Onda 2 — Pedidos, NF-e/NFC-e, expedição, devolução, PDV
-- Idempotente. MySQL 8.x / temdetudo_db

SET NAMES utf8mb4;
SET @OLD_FK_CHECKS = @@FOREIGN_KEY_CHECKS;
SET FOREIGN_KEY_CHECKS = 0;

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

DELIMITER $$

CREATE PROCEDURE erp_add_column_if_missing(
  IN p_table VARCHAR(64),
  IN p_column VARCHAR(64),
  IN p_ddl TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = p_table
      AND column_name = p_column
  ) THEN
    SET @erp_col_sql = p_ddl;
    PREPARE erp_col_stmt FROM @erp_col_sql;
    EXECUTE erp_col_stmt;
    DEALLOCATE PREPARE erp_col_stmt;
  END IF;
END$$

CREATE PROCEDURE erp_create_index_if_missing(
  IN p_table VARCHAR(64),
  IN p_index VARCHAR(64),
  IN p_ddl TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = p_table
      AND index_name = p_index
  ) THEN
    SET @erp_idx_sql = p_ddl;
    PREPARE erp_idx_stmt FROM @erp_idx_sql;
    EXECUTE erp_idx_stmt;
    DEALLOCATE PREPARE erp_idx_stmt;
  END IF;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------------
-- pedidos_venda
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('pedidos_venda', 'tiny_id',
  'ALTER TABLE pedidos_venda ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'pedido_ecommerce',
  'ALTER TABLE pedidos_venda ADD COLUMN pedido_ecommerce VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'canal',
  'ALTER TABLE pedidos_venda ADD COLUMN canal VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'contato_id',
  'ALTER TABLE pedidos_venda ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'vendedor_id',
  'ALTER TABLE pedidos_venda ADD COLUMN vendedor_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'data_faturamento',
  'ALTER TABLE pedidos_venda ADD COLUMN data_faturamento DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'nota_fiscal_id',
  'ALTER TABLE pedidos_venda ADD COLUMN nota_fiscal_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'pdv_sessao_id',
  'ALTER TABLE pedidos_venda ADD COLUMN pdv_sessao_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'forma_pagamento',
  'ALTER TABLE pedidos_venda ADD COLUMN forma_pagamento VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda', 'atualizado_em',
  'ALTER TABLE pedidos_venda ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

-- canal a partir de origem quando vazio
UPDATE pedidos_venda
SET canal = CASE
  WHEN UPPER(COALESCE(origem, '')) LIKE '%SHOPEE%' THEN 'SHOPEE'
  WHEN UPPER(COALESCE(origem, '')) LIKE '%MERCADO%' OR UPPER(COALESCE(origem, '')) LIKE '%ML%' THEN 'MERCADO_LIVRE'
  WHEN UPPER(COALESCE(origem, '')) LIKE '%NUVEM%' THEN 'NUVEMSHOP'
  WHEN UPPER(COALESCE(origem, '')) LIKE '%INTEGRADA%' OR UPPER(COALESCE(origem, '')) LIKE '%LOJA%' THEN 'LOJA_INTEGRADA'
  WHEN UPPER(COALESCE(origem, '')) LIKE '%PDV%' THEN 'PDV'
  WHEN origem IS NOT NULL AND origem <> '' THEN UPPER(LEFT(origem, 40))
  ELSE 'ERP'
END
WHERE canal IS NULL OR canal = '';

-- normaliza separacao/expedicao
UPDATE pedidos_venda SET separacao = 'PENDENTE'
WHERE separacao IS NULL OR separacao = '';
UPDATE pedidos_venda SET expedicao = 'PENDENTE'
WHERE expedicao IS NULL OR expedicao = '';

CALL erp_create_index_if_missing('pedidos_venda', 'uk_pedidos_tiny_id',
  'CREATE UNIQUE INDEX uk_pedidos_tiny_id ON pedidos_venda (tiny_id)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_status_data',
  'CREATE INDEX idx_pedidos_status_data ON pedidos_venda (status, data_pedido)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_canal',
  'CREATE INDEX idx_pedidos_canal ON pedidos_venda (canal)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_origem',
  'CREATE INDEX idx_pedidos_origem ON pedidos_venda (origem)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_ecommerce',
  'CREATE INDEX idx_pedidos_ecommerce ON pedidos_venda (pedido_ecommerce)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_contato',
  'CREATE INDEX idx_pedidos_contato ON pedidos_venda (contato_id)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_separacao',
  'CREATE INDEX idx_pedidos_separacao ON pedidos_venda (separacao)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_expedicao',
  'CREATE INDEX idx_pedidos_expedicao ON pedidos_venda (expedicao)');
CALL erp_create_index_if_missing('pedidos_venda', 'idx_pedidos_nf',
  'CREATE INDEX idx_pedidos_nf ON pedidos_venda (nota_fiscal_id)');

-- ---------------------------------------------------------------------------
-- pedidos_venda_itens
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('pedidos_venda_itens', 'local_id',
  'ALTER TABLE pedidos_venda_itens ADD COLUMN local_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda_itens', 'desconto',
  'ALTER TABLE pedidos_venda_itens ADD COLUMN desconto DECIMAL(15,2) DEFAULT 0');
CALL erp_add_column_if_missing('pedidos_venda_itens', 'cfop',
  'ALTER TABLE pedidos_venda_itens ADD COLUMN cfop VARCHAR(4) DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda_itens', 'ncm',
  'ALTER TABLE pedidos_venda_itens ADD COLUMN ncm VARCHAR(20) DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda_itens', 'custo_unitario',
  'ALTER TABLE pedidos_venda_itens ADD COLUMN custo_unitario DECIMAL(15,4) DEFAULT NULL');
CALL erp_add_column_if_missing('pedidos_venda_itens', 'tiny_id',
  'ALTER TABLE pedidos_venda_itens ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('pedidos_venda_itens', 'idx_pvi_pedido',
  'CREATE INDEX idx_pvi_pedido ON pedidos_venda_itens (pedido_id)');
CALL erp_create_index_if_missing('pedidos_venda_itens', 'idx_pvi_produto',
  'CREATE INDEX idx_pvi_produto ON pedidos_venda_itens (produto_id)');
CALL erp_create_index_if_missing('pedidos_venda_itens', 'uk_pvi_tiny_id',
  'CREATE UNIQUE INDEX uk_pvi_tiny_id ON pedidos_venda_itens (tiny_id)');

-- ---------------------------------------------------------------------------
-- Notas fiscais (modelo 55 NF-e / 65 NFC-e)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notas_fiscais (
  id BIGINT NOT NULL AUTO_INCREMENT,
  modelo VARCHAR(2) NOT NULL DEFAULT '55',
  numero INT DEFAULT NULL,
  serie VARCHAR(10) DEFAULT NULL,
  chave VARCHAR(44) DEFAULT NULL,
  status VARCHAR(40) DEFAULT 'RASCUNHO',
  ambiente VARCHAR(20) DEFAULT 'homologacao',
  pedido_id INT DEFAULT NULL,
  cliente_id INT DEFAULT NULL,
  contato_id INT DEFAULT NULL,
  natureza_operacao_id INT DEFAULT NULL,
  natureza_operacao VARCHAR(180) DEFAULT NULL,
  cfop VARCHAR(4) DEFAULT NULL,
  valor_produtos DECIMAL(15,2) DEFAULT NULL,
  valor_total DECIMAL(15,2) DEFAULT NULL,
  data_emissao DATETIME DEFAULT NULL,
  protocolo VARCHAR(60) DEFAULT NULL,
  xml_path VARCHAR(500) DEFAULT NULL,
  danfe_path VARCHAR(500) DEFAULT NULL,
  mensagem_sefaz VARCHAR(500) DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  empresa_id INT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('notas_fiscais', 'modelo',
  'ALTER TABLE notas_fiscais ADD COLUMN modelo VARCHAR(2) NOT NULL DEFAULT ''55''');
CALL erp_add_column_if_missing('notas_fiscais', 'numero',
  'ALTER TABLE notas_fiscais ADD COLUMN numero INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'serie',
  'ALTER TABLE notas_fiscais ADD COLUMN serie VARCHAR(10) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'chave',
  'ALTER TABLE notas_fiscais ADD COLUMN chave VARCHAR(44) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'status',
  'ALTER TABLE notas_fiscais ADD COLUMN status VARCHAR(40) DEFAULT ''RASCUNHO''');
CALL erp_add_column_if_missing('notas_fiscais', 'ambiente',
  'ALTER TABLE notas_fiscais ADD COLUMN ambiente VARCHAR(20) DEFAULT ''homologacao''');
CALL erp_add_column_if_missing('notas_fiscais', 'pedido_id',
  'ALTER TABLE notas_fiscais ADD COLUMN pedido_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'cliente_id',
  'ALTER TABLE notas_fiscais ADD COLUMN cliente_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'contato_id',
  'ALTER TABLE notas_fiscais ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'natureza_operacao_id',
  'ALTER TABLE notas_fiscais ADD COLUMN natureza_operacao_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'natureza_operacao',
  'ALTER TABLE notas_fiscais ADD COLUMN natureza_operacao VARCHAR(180) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'cfop',
  'ALTER TABLE notas_fiscais ADD COLUMN cfop VARCHAR(4) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'valor_produtos',
  'ALTER TABLE notas_fiscais ADD COLUMN valor_produtos DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'valor_total',
  'ALTER TABLE notas_fiscais ADD COLUMN valor_total DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'data_emissao',
  'ALTER TABLE notas_fiscais ADD COLUMN data_emissao DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'protocolo',
  'ALTER TABLE notas_fiscais ADD COLUMN protocolo VARCHAR(60) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'xml_path',
  'ALTER TABLE notas_fiscais ADD COLUMN xml_path VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'danfe_path',
  'ALTER TABLE notas_fiscais ADD COLUMN danfe_path VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'mensagem_sefaz',
  'ALTER TABLE notas_fiscais ADD COLUMN mensagem_sefaz VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'tiny_id',
  'ALTER TABLE notas_fiscais ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_fiscais', 'empresa_id',
  'ALTER TABLE notas_fiscais ADD COLUMN empresa_id INT DEFAULT NULL');

CALL erp_create_index_if_missing('notas_fiscais', 'uk_nf_chave',
  'CREATE UNIQUE INDEX uk_nf_chave ON notas_fiscais (chave)');
CALL erp_create_index_if_missing('notas_fiscais', 'uk_nf_tiny_id',
  'CREATE UNIQUE INDEX uk_nf_tiny_id ON notas_fiscais (tiny_id)');
CALL erp_create_index_if_missing('notas_fiscais', 'idx_nf_pedido',
  'CREATE INDEX idx_nf_pedido ON notas_fiscais (pedido_id)');
CALL erp_create_index_if_missing('notas_fiscais', 'idx_nf_status_modelo',
  'CREATE INDEX idx_nf_status_modelo ON notas_fiscais (status, modelo)');
CALL erp_create_index_if_missing('notas_fiscais', 'idx_nf_numero_serie',
  'CREATE INDEX idx_nf_numero_serie ON notas_fiscais (modelo, serie, numero)');

CREATE TABLE IF NOT EXISTS notas_fiscais_itens (
  id BIGINT NOT NULL AUTO_INCREMENT,
  nota_fiscal_id BIGINT NOT NULL,
  produto_id INT DEFAULT NULL,
  descricao VARCHAR(255) DEFAULT NULL,
  quantidade DECIMAL(14,4) DEFAULT NULL,
  valor_unitario DECIMAL(15,4) DEFAULT NULL,
  valor_total DECIMAL(15,2) DEFAULT NULL,
  ncm VARCHAR(20) DEFAULT NULL,
  cfop VARCHAR(4) DEFAULT NULL,
  unidade VARCHAR(10) DEFAULT NULL,
  pedido_item_id INT DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_nfi_nota (nota_fiscal_id),
  KEY idx_nfi_produto (produto_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notas_fiscais_eventos (
  id BIGINT NOT NULL AUTO_INCREMENT,
  nota_fiscal_id BIGINT NOT NULL,
  tipo VARCHAR(40) NOT NULL,
  protocolo VARCHAR(60) DEFAULT NULL,
  mensagem VARCHAR(500) DEFAULT NULL,
  xml_path VARCHAR(500) DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_nfevt_nota (nota_fiscal_id, tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Expedição / devolução
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expedicoes (
  id BIGINT NOT NULL AUTO_INCREMENT,
  pedido_id INT NOT NULL,
  status VARCHAR(40) DEFAULT 'PENDENTE',
  transportadora_id INT DEFAULT NULL,
  codigo_rastreio VARCHAR(80) DEFAULT NULL,
  etiqueta_path VARCHAR(500) DEFAULT NULL,
  data_envio DATETIME DEFAULT NULL,
  observacao VARCHAR(500) DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('expedicoes', 'pedido_id',
  'ALTER TABLE expedicoes ADD COLUMN pedido_id INT NOT NULL');
CALL erp_add_column_if_missing('expedicoes', 'status',
  'ALTER TABLE expedicoes ADD COLUMN status VARCHAR(40) DEFAULT ''PENDENTE''');
CALL erp_add_column_if_missing('expedicoes', 'transportadora_id',
  'ALTER TABLE expedicoes ADD COLUMN transportadora_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('expedicoes', 'codigo_rastreio',
  'ALTER TABLE expedicoes ADD COLUMN codigo_rastreio VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('expedicoes', 'etiqueta_path',
  'ALTER TABLE expedicoes ADD COLUMN etiqueta_path VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('expedicoes', 'data_envio',
  'ALTER TABLE expedicoes ADD COLUMN data_envio DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('expedicoes', 'observacao',
  'ALTER TABLE expedicoes ADD COLUMN observacao VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('expedicoes', 'tiny_id',
  'ALTER TABLE expedicoes ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('expedicoes', 'idx_expedicoes_pedido',
  'CREATE INDEX idx_expedicoes_pedido ON expedicoes (pedido_id)');
CALL erp_create_index_if_missing('expedicoes', 'idx_expedicoes_status',
  'CREATE INDEX idx_expedicoes_status ON expedicoes (status)');
CALL erp_create_index_if_missing('expedicoes', 'uk_expedicoes_tiny_id',
  'CREATE UNIQUE INDEX uk_expedicoes_tiny_id ON expedicoes (tiny_id)');

CREATE TABLE IF NOT EXISTS devolucoes_venda (
  id BIGINT NOT NULL AUTO_INCREMENT,
  pedido_id INT DEFAULT NULL,
  nota_fiscal_id BIGINT DEFAULT NULL,
  status VARCHAR(40) DEFAULT 'ABERTA',
  motivo VARCHAR(255) DEFAULT NULL,
  valor_total DECIMAL(15,2) DEFAULT NULL,
  data_devolucao DATETIME DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('devolucoes_venda', 'pedido_id',
  'ALTER TABLE devolucoes_venda ADD COLUMN pedido_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('devolucoes_venda', 'nota_fiscal_id',
  'ALTER TABLE devolucoes_venda ADD COLUMN nota_fiscal_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('devolucoes_venda', 'status',
  'ALTER TABLE devolucoes_venda ADD COLUMN status VARCHAR(40) DEFAULT ''ABERTA''');
CALL erp_add_column_if_missing('devolucoes_venda', 'motivo',
  'ALTER TABLE devolucoes_venda ADD COLUMN motivo VARCHAR(255) DEFAULT NULL');
CALL erp_add_column_if_missing('devolucoes_venda', 'valor_total',
  'ALTER TABLE devolucoes_venda ADD COLUMN valor_total DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('devolucoes_venda', 'data_devolucao',
  'ALTER TABLE devolucoes_venda ADD COLUMN data_devolucao DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('devolucoes_venda', 'tiny_id',
  'ALTER TABLE devolucoes_venda ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('devolucoes_venda', 'idx_dev_pedido',
  'CREATE INDEX idx_dev_pedido ON devolucoes_venda (pedido_id)');
CALL erp_create_index_if_missing('devolucoes_venda', 'uk_dev_tiny_id',
  'CREATE UNIQUE INDEX uk_dev_tiny_id ON devolucoes_venda (tiny_id)');

CREATE TABLE IF NOT EXISTS devolucao_itens (
  id BIGINT NOT NULL AUTO_INCREMENT,
  devolucao_id BIGINT NOT NULL,
  produto_id INT DEFAULT NULL,
  quantidade DECIMAL(14,4) DEFAULT NULL,
  valor_unitario DECIMAL(15,4) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_devi_dev (devolucao_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- PDV
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pdv_sessoes (
  id BIGINT NOT NULL AUTO_INCREMENT,
  usuario_id INT DEFAULT NULL,
  usuario_nome VARCHAR(150) DEFAULT NULL,
  local_id INT DEFAULT NULL,
  conta_financeira_id INT DEFAULT NULL,
  status VARCHAR(20) DEFAULT 'ABERTA',
  abertura DATETIME DEFAULT CURRENT_TIMESTAMP,
  fechamento DATETIME DEFAULT NULL,
  valor_abertura DECIMAL(15,2) DEFAULT 0,
  valor_fechamento DECIMAL(15,2) DEFAULT NULL,
  observacao VARCHAR(500) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_pdv_status (status),
  KEY idx_pdv_usuario (usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('pdv_sessoes', 'usuario_id',
  'ALTER TABLE pdv_sessoes ADD COLUMN usuario_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('pdv_sessoes', 'usuario_nome',
  'ALTER TABLE pdv_sessoes ADD COLUMN usuario_nome VARCHAR(150) DEFAULT NULL');
CALL erp_add_column_if_missing('pdv_sessoes', 'local_id',
  'ALTER TABLE pdv_sessoes ADD COLUMN local_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('pdv_sessoes', 'conta_financeira_id',
  'ALTER TABLE pdv_sessoes ADD COLUMN conta_financeira_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('pdv_sessoes', 'status',
  'ALTER TABLE pdv_sessoes ADD COLUMN status VARCHAR(20) DEFAULT ''ABERTA''');
CALL erp_add_column_if_missing('pdv_sessoes', 'abertura',
  'ALTER TABLE pdv_sessoes ADD COLUMN abertura DATETIME DEFAULT CURRENT_TIMESTAMP');
CALL erp_add_column_if_missing('pdv_sessoes', 'fechamento',
  'ALTER TABLE pdv_sessoes ADD COLUMN fechamento DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('pdv_sessoes', 'valor_abertura',
  'ALTER TABLE pdv_sessoes ADD COLUMN valor_abertura DECIMAL(15,2) DEFAULT 0');
CALL erp_add_column_if_missing('pdv_sessoes', 'valor_fechamento',
  'ALTER TABLE pdv_sessoes ADD COLUMN valor_fechamento DECIMAL(15,2) DEFAULT NULL');

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Lote
-- ---------------------------------------------------------------------------
INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, detalhe)
SELECT
  'P0-Onda2',
  'vendas_nf',
  'V20261206__tiny_p2_vendas_nf.sql',
  (SELECT COUNT(*) FROM pedidos_venda),
  CONCAT(
    'pedidos=', (SELECT COUNT(*) FROM pedidos_venda),
    '; abertos_view=', (SELECT COUNT(*) FROM vw_pedidos_abertos),
    '; nf_tabela=ok; pdv_sessoes=ok'
  )
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'P0-Onda2' AND entidade = 'vendas_nf'
    AND arquivo = 'V20261206__tiny_p2_vendas_nf.sql'
);

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

SET FOREIGN_KEY_CHECKS = @OLD_FK_CHECKS;
