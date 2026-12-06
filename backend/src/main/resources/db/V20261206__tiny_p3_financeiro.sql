-- Onda 3 — Financeiro: contas, caixa, OFX, cobranças, fechamento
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
-- Contas financeiras (caixa/banco)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contas_financeiras (
  id INT NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  tipo VARCHAR(30) DEFAULT 'CAIXA',
  banco VARCHAR(80) DEFAULT NULL,
  agencia VARCHAR(20) DEFAULT NULL,
  conta VARCHAR(30) DEFAULT NULL,
  saldo_inicial DECIMAL(15,2) DEFAULT 0,
  empresa_id INT DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('contas_financeiras', 'tipo',
  'ALTER TABLE contas_financeiras ADD COLUMN tipo VARCHAR(30) DEFAULT ''CAIXA''');
CALL erp_add_column_if_missing('contas_financeiras', 'banco',
  'ALTER TABLE contas_financeiras ADD COLUMN banco VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('contas_financeiras', 'agencia',
  'ALTER TABLE contas_financeiras ADD COLUMN agencia VARCHAR(20) DEFAULT NULL');
CALL erp_add_column_if_missing('contas_financeiras', 'conta',
  'ALTER TABLE contas_financeiras ADD COLUMN conta VARCHAR(30) DEFAULT NULL');
CALL erp_add_column_if_missing('contas_financeiras', 'saldo_inicial',
  'ALTER TABLE contas_financeiras ADD COLUMN saldo_inicial DECIMAL(15,2) DEFAULT 0');
CALL erp_add_column_if_missing('contas_financeiras', 'empresa_id',
  'ALTER TABLE contas_financeiras ADD COLUMN empresa_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_financeiras', 'tiny_id',
  'ALTER TABLE contas_financeiras ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_financeiras', 'ativo',
  'ALTER TABLE contas_financeiras ADD COLUMN ativo TINYINT(1) DEFAULT 1');

CALL erp_create_index_if_missing('contas_financeiras', 'uk_contas_fin_tiny_id',
  'CREATE UNIQUE INDEX uk_contas_fin_tiny_id ON contas_financeiras (tiny_id)');
CALL erp_create_index_if_missing('contas_financeiras', 'idx_contas_fin_empresa',
  'CREATE INDEX idx_contas_fin_empresa ON contas_financeiras (empresa_id)');

INSERT INTO contas_financeiras (nome, tipo, empresa_id, ativo)
SELECT 'Caixa', 'CAIXA', e.id, 1
FROM empresas e
WHERE e.cnpj = '40424076000169'
  AND NOT EXISTS (SELECT 1 FROM contas_financeiras WHERE nome = 'Caixa' AND tipo = 'CAIXA')
LIMIT 1;

SET @conta_caixa := (
  SELECT id FROM contas_financeiras WHERE nome = 'Caixa' ORDER BY id LIMIT 1
);

-- ---------------------------------------------------------------------------
-- caixa — vínculo conta / contato / categoria / tiny
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('caixa', 'conta_financeira_id',
  'ALTER TABLE caixa ADD COLUMN conta_financeira_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('caixa', 'contato_id',
  'ALTER TABLE caixa ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('caixa', 'categoria_id',
  'ALTER TABLE caixa ADD COLUMN categoria_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('caixa', 'marcadores',
  'ALTER TABLE caixa ADD COLUMN marcadores VARCHAR(255) DEFAULT NULL');
CALL erp_add_column_if_missing('caixa', 'tiny_id',
  'ALTER TABLE caixa ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('caixa', 'conciliado',
  'ALTER TABLE caixa ADD COLUMN conciliado TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('caixa', 'pedido_id',
  'ALTER TABLE caixa ADD COLUMN pedido_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('caixa', 'nota_fiscal_id',
  'ALTER TABLE caixa ADD COLUMN nota_fiscal_id BIGINT DEFAULT NULL');

UPDATE caixa
SET conta_financeira_id = @conta_caixa
WHERE conta_financeira_id IS NULL
  AND @conta_caixa IS NOT NULL;

-- categoria_id por nome em categorias_financeiras
UPDATE caixa cx
INNER JOIN categorias_financeiras cf
  ON cf.nome COLLATE utf8mb4_unicode_ci = cx.categoria COLLATE utf8mb4_unicode_ci
  OR cf.codigo COLLATE utf8mb4_unicode_ci = cx.categoria COLLATE utf8mb4_unicode_ci
SET cx.categoria_id = cf.id
WHERE cx.categoria_id IS NULL
  AND cx.categoria IS NOT NULL
  AND cx.categoria <> '';

CALL erp_create_index_if_missing('caixa', 'uk_caixa_tiny_id',
  'CREATE UNIQUE INDEX uk_caixa_tiny_id ON caixa (tiny_id)');
CALL erp_create_index_if_missing('caixa', 'idx_caixa_conta_data',
  'CREATE INDEX idx_caixa_conta_data ON caixa (conta_financeira_id, data_movimento)');
CALL erp_create_index_if_missing('caixa', 'idx_caixa_categoria_id',
  'CREATE INDEX idx_caixa_categoria_id ON caixa (categoria_id)');
CALL erp_create_index_if_missing('caixa', 'idx_caixa_contato',
  'CREATE INDEX idx_caixa_contato ON caixa (contato_id)');
CALL erp_create_index_if_missing('caixa', 'idx_caixa_data_tipo',
  'CREATE INDEX idx_caixa_data_tipo ON caixa (data_movimento, tipo)');

-- ---------------------------------------------------------------------------
-- contas_pagar / contas_receber
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('contas_pagar', 'contato_id',
  'ALTER TABLE contas_pagar ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_pagar', 'categoria_id',
  'ALTER TABLE contas_pagar ADD COLUMN categoria_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_pagar', 'conta_financeira_id',
  'ALTER TABLE contas_pagar ADD COLUMN conta_financeira_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_pagar', 'pedido_id',
  'ALTER TABLE contas_pagar ADD COLUMN pedido_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_pagar', 'nota_fiscal_id',
  'ALTER TABLE contas_pagar ADD COLUMN nota_fiscal_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_pagar', 'tiny_id',
  'ALTER TABLE contas_pagar ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_add_column_if_missing('contas_receber', 'contato_id',
  'ALTER TABLE contas_receber ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_receber', 'categoria_id',
  'ALTER TABLE contas_receber ADD COLUMN categoria_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_receber', 'conta_financeira_id',
  'ALTER TABLE contas_receber ADD COLUMN conta_financeira_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_receber', 'pedido_id',
  'ALTER TABLE contas_receber ADD COLUMN pedido_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_receber', 'nota_fiscal_id',
  'ALTER TABLE contas_receber ADD COLUMN nota_fiscal_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('contas_receber', 'tiny_id',
  'ALTER TABLE contas_receber ADD COLUMN tiny_id BIGINT DEFAULT NULL');

-- Espelha fornecedor_id/cliente_id → contato_id quando ainda vazio
UPDATE contas_pagar
SET contato_id = fornecedor_id
WHERE contato_id IS NULL AND fornecedor_id IS NOT NULL;

UPDATE contas_receber
SET contato_id = cliente_id
WHERE contato_id IS NULL AND cliente_id IS NOT NULL;

UPDATE contas_pagar cp
INNER JOIN categorias_financeiras cf
  ON cf.nome COLLATE utf8mb4_unicode_ci = cp.categoria COLLATE utf8mb4_unicode_ci
  OR cf.codigo COLLATE utf8mb4_unicode_ci = cp.categoria COLLATE utf8mb4_unicode_ci
SET cp.categoria_id = cf.id
WHERE cp.categoria_id IS NULL AND cp.categoria IS NOT NULL AND cp.categoria <> '';

UPDATE contas_receber cr
INNER JOIN categorias_financeiras cf
  ON cf.nome COLLATE utf8mb4_unicode_ci = cr.categoria COLLATE utf8mb4_unicode_ci
  OR cf.codigo COLLATE utf8mb4_unicode_ci = cr.categoria COLLATE utf8mb4_unicode_ci
SET cr.categoria_id = cf.id
WHERE cr.categoria_id IS NULL AND cr.categoria IS NOT NULL AND cr.categoria <> '';

CALL erp_create_index_if_missing('contas_pagar', 'uk_cp_tiny_id',
  'CREATE UNIQUE INDEX uk_cp_tiny_id ON contas_pagar (tiny_id)');
CALL erp_create_index_if_missing('contas_pagar', 'idx_contas_pagar_status_venc',
  'CREATE INDEX idx_contas_pagar_status_venc ON contas_pagar (status, vencimento)');
CALL erp_create_index_if_missing('contas_pagar', 'idx_cp_contato',
  'CREATE INDEX idx_cp_contato ON contas_pagar (contato_id)');
CALL erp_create_index_if_missing('contas_pagar', 'idx_cp_pedido',
  'CREATE INDEX idx_cp_pedido ON contas_pagar (pedido_id)');

CALL erp_create_index_if_missing('contas_receber', 'uk_cr_tiny_id',
  'CREATE UNIQUE INDEX uk_cr_tiny_id ON contas_receber (tiny_id)');
CALL erp_create_index_if_missing('contas_receber', 'idx_contas_receber_status_venc',
  'CREATE INDEX idx_contas_receber_status_venc ON contas_receber (status, vencimento)');
CALL erp_create_index_if_missing('contas_receber', 'idx_cr_contato',
  'CREATE INDEX idx_cr_contato ON contas_receber (contato_id)');
CALL erp_create_index_if_missing('contas_receber', 'idx_cr_pedido',
  'CREATE INDEX idx_cr_pedido ON contas_receber (pedido_id)');

-- ---------------------------------------------------------------------------
-- Extrato OFX / cobranças / fechamento
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS extratos_bancarios (
  id BIGINT NOT NULL AUTO_INCREMENT,
  conta_financeira_id INT NOT NULL,
  arquivo VARCHAR(255) DEFAULT NULL,
  data_inicio DATE DEFAULT NULL,
  data_fim DATE DEFAULT NULL,
  importado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  qtd_linhas INT DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_extrato_conta (conta_financeira_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS extrato_bancario_linhas (
  id BIGINT NOT NULL AUTO_INCREMENT,
  extrato_id BIGINT NOT NULL,
  conta_financeira_id INT NOT NULL,
  data_movimento DATE DEFAULT NULL,
  tipo VARCHAR(20) DEFAULT NULL,
  valor DECIMAL(15,2) DEFAULT NULL,
  descricao VARCHAR(255) DEFAULT NULL,
  hash_linha VARCHAR(64) DEFAULT NULL,
  conciliado TINYINT(1) DEFAULT 0,
  caixa_id INT DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_exl_extrato (extrato_id),
  KEY idx_exl_conta_data (conta_financeira_id, data_movimento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('extrato_bancario_linhas', 'hash_linha',
  'ALTER TABLE extrato_bancario_linhas ADD COLUMN hash_linha VARCHAR(64) DEFAULT NULL');
CALL erp_create_index_if_missing('extrato_bancario_linhas', 'uk_exl_hash',
  'CREATE UNIQUE INDEX uk_exl_hash ON extrato_bancario_linhas (conta_financeira_id, hash_linha)');

CREATE TABLE IF NOT EXISTS cobrancas_bancarias (
  id BIGINT NOT NULL AUTO_INCREMENT,
  conta_receber_id INT DEFAULT NULL,
  conta_financeira_id INT DEFAULT NULL,
  contato_id INT DEFAULT NULL,
  nosso_numero VARCHAR(40) DEFAULT NULL,
  linha_digitavel VARCHAR(80) DEFAULT NULL,
  pix_txid VARCHAR(80) DEFAULT NULL,
  status VARCHAR(30) DEFAULT 'ABERTA',
  valor DECIMAL(15,2) DEFAULT NULL,
  vencimento DATE DEFAULT NULL,
  pago_em DATETIME DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('cobrancas_bancarias', 'conta_receber_id',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN conta_receber_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'conta_financeira_id',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN conta_financeira_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'contato_id',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'nosso_numero',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN nosso_numero VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'linha_digitavel',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN linha_digitavel VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'pix_txid',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN pix_txid VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'status',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN status VARCHAR(30) DEFAULT ''ABERTA''');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'valor',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN valor DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'vencimento',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN vencimento DATE DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'pago_em',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN pago_em DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_bancarias', 'tiny_id',
  'ALTER TABLE cobrancas_bancarias ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('cobrancas_bancarias', 'uk_cob_tiny_id',
  'CREATE UNIQUE INDEX uk_cob_tiny_id ON cobrancas_bancarias (tiny_id)');
CALL erp_create_index_if_missing('cobrancas_bancarias', 'idx_cob_status_venc',
  'CREATE INDEX idx_cob_status_venc ON cobrancas_bancarias (status, vencimento)');
CALL erp_create_index_if_missing('cobrancas_bancarias', 'idx_cob_cr',
  'CREATE INDEX idx_cob_cr ON cobrancas_bancarias (conta_receber_id)');

CREATE TABLE IF NOT EXISTS financeiro_fechamentos (
  id BIGINT NOT NULL AUTO_INCREMENT,
  conta_financeira_id INT DEFAULT NULL,
  competencia CHAR(7) DEFAULT NULL,
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL,
  bloqueado TINYINT(1) DEFAULT 1,
  usuario_id INT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  observacao VARCHAR(500) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_ff_conta_comp (conta_financeira_id, competencia)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('financeiro_fechamentos', 'conta_financeira_id',
  'ALTER TABLE financeiro_fechamentos ADD COLUMN conta_financeira_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('financeiro_fechamentos', 'competencia',
  'ALTER TABLE financeiro_fechamentos ADD COLUMN competencia CHAR(7) DEFAULT NULL');
CALL erp_add_column_if_missing('financeiro_fechamentos', 'bloqueado',
  'ALTER TABLE financeiro_fechamentos ADD COLUMN bloqueado TINYINT(1) DEFAULT 1');

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Lote
-- ---------------------------------------------------------------------------
INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, detalhe)
SELECT
  'P0-Onda3',
  'financeiro',
  'V20261206__tiny_p3_financeiro.sql',
  (SELECT COUNT(*) FROM caixa),
  CONCAT(
    'caixa=', (SELECT COUNT(*) FROM caixa),
    '; pagar=', (SELECT COUNT(*) FROM contas_pagar),
    '; receber=', (SELECT COUNT(*) FROM contas_receber),
    '; contas_fin=', (SELECT COUNT(*) FROM contas_financeiras),
    '; abertas=', (SELECT COUNT(*) FROM vw_contas_abertas)
  )
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'P0-Onda3' AND entidade = 'financeiro'
    AND arquivo = 'V20261206__tiny_p3_financeiro.sql'
);

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

SET FOREIGN_KEY_CHECKS = @OLD_FK_CHECKS;
