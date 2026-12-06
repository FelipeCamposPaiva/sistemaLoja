-- Onda 4 — Suprimentos: OC, notas entrada, conferência, serviços tomados, FCI
-- Idempotente. MySQL 8.x / temdetudo_db
-- Nota: FKs INT×BIGINT legadas NÃO são forçadas; usamos contato_id + índices.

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
-- ordens_compra
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('ordens_compra', 'tiny_id',
  'ALTER TABLE ordens_compra ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_compra', 'contato_id',
  'ALTER TABLE ordens_compra ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_compra', 'numero',
  'ALTER TABLE ordens_compra ADD COLUMN numero VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_compra', 'local_id',
  'ALTER TABLE ordens_compra ADD COLUMN local_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_compra', 'empresa_id',
  'ALTER TABLE ordens_compra ADD COLUMN empresa_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_compra', 'atualizado_em',
  'ALTER TABLE ordens_compra ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

-- contato_id a partir de fornecedor_id quando couber em INT
UPDATE ordens_compra
SET contato_id = fornecedor_id
WHERE contato_id IS NULL
  AND fornecedor_id IS NOT NULL
  AND fornecedor_id <= 2147483647;

CALL erp_create_index_if_missing('ordens_compra', 'uk_oc_tiny_id',
  'CREATE UNIQUE INDEX uk_oc_tiny_id ON ordens_compra (tiny_id)');
CALL erp_create_index_if_missing('ordens_compra', 'idx_ordens_compra_fornecedor',
  'CREATE INDEX idx_ordens_compra_fornecedor ON ordens_compra (fornecedor_id)');
CALL erp_create_index_if_missing('ordens_compra', 'idx_ordens_compra_status',
  'CREATE INDEX idx_ordens_compra_status ON ordens_compra (status)');
CALL erp_create_index_if_missing('ordens_compra', 'idx_oc_contato',
  'CREATE INDEX idx_oc_contato ON ordens_compra (contato_id)');
CALL erp_create_index_if_missing('ordens_compra', 'idx_oc_numero',
  'CREATE INDEX idx_oc_numero ON ordens_compra (numero)');

-- itens OC
CALL erp_add_column_if_missing('ordem_compra_itens', 'tiny_id',
  'ALTER TABLE ordem_compra_itens ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('ordem_compra_itens', 'quantidade_recebida',
  'ALTER TABLE ordem_compra_itens ADD COLUMN quantidade_recebida DECIMAL(14,4) DEFAULT 0');
CALL erp_add_column_if_missing('ordem_compra_itens', 'ncm',
  'ALTER TABLE ordem_compra_itens ADD COLUMN ncm VARCHAR(20) DEFAULT NULL');
CALL erp_add_column_if_missing('ordem_compra_itens', 'unidade',
  'ALTER TABLE ordem_compra_itens ADD COLUMN unidade VARCHAR(10) DEFAULT NULL');

CALL erp_create_index_if_missing('ordem_compra_itens', 'idx_oci_ordem_id',
  'CREATE INDEX idx_oci_ordem_id ON ordem_compra_itens (ordem_id)');
CALL erp_create_index_if_missing('ordem_compra_itens', 'idx_oci_produto_id',
  'CREATE INDEX idx_oci_produto_id ON ordem_compra_itens (produto_id)');
CALL erp_create_index_if_missing('ordem_compra_itens', 'uk_oci_tiny_id',
  'CREATE UNIQUE INDEX uk_oci_tiny_id ON ordem_compra_itens (tiny_id)');

-- ---------------------------------------------------------------------------
-- notas_entrada
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('notas_entrada', 'tiny_id',
  'ALTER TABLE notas_entrada ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada', 'contato_id',
  'ALTER TABLE notas_entrada ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada', 'local_id',
  'ALTER TABLE notas_entrada ADD COLUMN local_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada', 'chave_nfe',
  'ALTER TABLE notas_entrada ADD COLUMN chave_nfe VARCHAR(44) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada', 'serie',
  'ALTER TABLE notas_entrada ADD COLUMN serie VARCHAR(10) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada', 'modelo',
  'ALTER TABLE notas_entrada ADD COLUMN modelo VARCHAR(2) DEFAULT ''55''');
CALL erp_add_column_if_missing('notas_entrada', 'xml_path',
  'ALTER TABLE notas_entrada ADD COLUMN xml_path VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada', 'estoque_lancado',
  'ALTER TABLE notas_entrada ADD COLUMN estoque_lancado TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('notas_entrada', 'financeiro_lancado',
  'ALTER TABLE notas_entrada ADD COLUMN financeiro_lancado TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('notas_entrada', 'conferencia_id',
  'ALTER TABLE notas_entrada ADD COLUMN conferencia_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada', 'atualizado_em',
  'ALTER TABLE notas_entrada ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

UPDATE notas_entrada
SET contato_id = fornecedor_id
WHERE contato_id IS NULL
  AND fornecedor_id IS NOT NULL
  AND fornecedor_id <= 2147483647;

SET @local_al := (SELECT id FROM locais WHERE sigla = 'AL' OR nome = 'Água Limpa' ORDER BY id LIMIT 1);
UPDATE notas_entrada
SET local_id = @local_al
WHERE local_id IS NULL AND @local_al IS NOT NULL;

CALL erp_create_index_if_missing('notas_entrada', 'uk_ne_tiny_id',
  'CREATE UNIQUE INDEX uk_ne_tiny_id ON notas_entrada (tiny_id)');
CALL erp_create_index_if_missing('notas_entrada', 'uk_ne_chave',
  'CREATE UNIQUE INDEX uk_ne_chave ON notas_entrada (chave_nfe)');
CALL erp_create_index_if_missing('notas_entrada', 'idx_notas_entrada_fornecedor',
  'CREATE INDEX idx_notas_entrada_fornecedor ON notas_entrada (fornecedor_id)');
CALL erp_create_index_if_missing('notas_entrada', 'idx_notas_entrada_status',
  'CREATE INDEX idx_notas_entrada_status ON notas_entrada (status)');
CALL erp_create_index_if_missing('notas_entrada', 'idx_ne_contato',
  'CREATE INDEX idx_ne_contato ON notas_entrada (contato_id)');
CALL erp_create_index_if_missing('notas_entrada', 'idx_ne_oc',
  'CREATE INDEX idx_ne_oc ON notas_entrada (ordem_compra_id)');

CALL erp_add_column_if_missing('notas_entrada_itens', 'tiny_id',
  'ALTER TABLE notas_entrada_itens ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada_itens', 'ncm',
  'ALTER TABLE notas_entrada_itens ADD COLUMN ncm VARCHAR(20) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada_itens', 'cfop',
  'ALTER TABLE notas_entrada_itens ADD COLUMN cfop VARCHAR(4) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada_itens', 'unidade',
  'ALTER TABLE notas_entrada_itens ADD COLUMN unidade VARCHAR(10) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada_itens', 'quantidade_conferida',
  'ALTER TABLE notas_entrada_itens ADD COLUMN quantidade_conferida DECIMAL(15,3) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_entrada_itens', 'ordem_compra_item_id',
  'ALTER TABLE notas_entrada_itens ADD COLUMN ordem_compra_item_id INT DEFAULT NULL');

CALL erp_create_index_if_missing('notas_entrada_itens', 'idx_nei_produto_id',
  'CREATE INDEX idx_nei_produto_id ON notas_entrada_itens (produto_id)');
CALL erp_create_index_if_missing('notas_entrada_itens', 'uk_nei_tiny_id',
  'CREATE UNIQUE INDEX uk_nei_tiny_id ON notas_entrada_itens (tiny_id)');

-- ---------------------------------------------------------------------------
-- Conferência de compra
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conferencia_compra (
  id BIGINT NOT NULL AUTO_INCREMENT,
  nota_entrada_id BIGINT DEFAULT NULL,
  ordem_compra_id BIGINT DEFAULT NULL,
  status VARCHAR(30) DEFAULT 'ABERTA',
  usuario_id INT DEFAULT NULL,
  local_id INT DEFAULT NULL,
  iniciado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  finalizado_em DATETIME DEFAULT NULL,
  observacao VARCHAR(500) DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('conferencia_compra', 'nota_entrada_id',
  'ALTER TABLE conferencia_compra ADD COLUMN nota_entrada_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('conferencia_compra', 'ordem_compra_id',
  'ALTER TABLE conferencia_compra ADD COLUMN ordem_compra_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('conferencia_compra', 'status',
  'ALTER TABLE conferencia_compra ADD COLUMN status VARCHAR(30) DEFAULT ''ABERTA''');
CALL erp_add_column_if_missing('conferencia_compra', 'usuario_id',
  'ALTER TABLE conferencia_compra ADD COLUMN usuario_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('conferencia_compra', 'local_id',
  'ALTER TABLE conferencia_compra ADD COLUMN local_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('conferencia_compra', 'tiny_id',
  'ALTER TABLE conferencia_compra ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('conferencia_compra', 'idx_conf_nota',
  'CREATE INDEX idx_conf_nota ON conferencia_compra (nota_entrada_id)');
CALL erp_create_index_if_missing('conferencia_compra', 'idx_conf_status',
  'CREATE INDEX idx_conf_status ON conferencia_compra (status)');
CALL erp_create_index_if_missing('conferencia_compra', 'uk_conf_tiny_id',
  'CREATE UNIQUE INDEX uk_conf_tiny_id ON conferencia_compra (tiny_id)');

CREATE TABLE IF NOT EXISTS conferencia_compra_itens (
  id BIGINT NOT NULL AUTO_INCREMENT,
  conferencia_id BIGINT NOT NULL,
  produto_id INT DEFAULT NULL,
  quantidade_esperada DECIMAL(15,3) DEFAULT NULL,
  quantidade_conferida DECIMAL(15,3) DEFAULT NULL,
  divergencia DECIMAL(15,3) DEFAULT NULL,
  observacao VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_confi_conf (conferencia_id),
  KEY idx_confi_prod (produto_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Serviços tomados / FCI
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS servicos_tomados (
  id BIGINT NOT NULL AUTO_INCREMENT,
  contato_id INT DEFAULT NULL,
  fornecedor_id BIGINT DEFAULT NULL,
  descricao VARCHAR(255) DEFAULT NULL,
  numero_documento VARCHAR(60) DEFAULT NULL,
  data_emissao DATE DEFAULT NULL,
  data_competencia DATE DEFAULT NULL,
  valor DECIMAL(15,2) DEFAULT NULL,
  status VARCHAR(30) DEFAULT 'ABERTO',
  categoria_id INT DEFAULT NULL,
  conta_pagar_id INT DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  observacao TEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('servicos_tomados', 'contato_id',
  'ALTER TABLE servicos_tomados ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'fornecedor_id',
  'ALTER TABLE servicos_tomados ADD COLUMN fornecedor_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'descricao',
  'ALTER TABLE servicos_tomados ADD COLUMN descricao VARCHAR(255) DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'numero_documento',
  'ALTER TABLE servicos_tomados ADD COLUMN numero_documento VARCHAR(60) DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'data_emissao',
  'ALTER TABLE servicos_tomados ADD COLUMN data_emissao DATE DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'data_competencia',
  'ALTER TABLE servicos_tomados ADD COLUMN data_competencia DATE DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'valor',
  'ALTER TABLE servicos_tomados ADD COLUMN valor DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'status',
  'ALTER TABLE servicos_tomados ADD COLUMN status VARCHAR(30) DEFAULT ''ABERTO''');
CALL erp_add_column_if_missing('servicos_tomados', 'categoria_id',
  'ALTER TABLE servicos_tomados ADD COLUMN categoria_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'conta_pagar_id',
  'ALTER TABLE servicos_tomados ADD COLUMN conta_pagar_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('servicos_tomados', 'tiny_id',
  'ALTER TABLE servicos_tomados ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('servicos_tomados', 'uk_st_tiny_id',
  'CREATE UNIQUE INDEX uk_st_tiny_id ON servicos_tomados (tiny_id)');
CALL erp_create_index_if_missing('servicos_tomados', 'idx_st_status',
  'CREATE INDEX idx_st_status ON servicos_tomados (status)');
CALL erp_create_index_if_missing('servicos_tomados', 'idx_st_contato',
  'CREATE INDEX idx_st_contato ON servicos_tomados (contato_id)');

CREATE TABLE IF NOT EXISTS fci (
  id BIGINT NOT NULL AUTO_INCREMENT,
  produto_id INT DEFAULT NULL,
  numero_fci VARCHAR(40) DEFAULT NULL,
  descricao VARCHAR(255) DEFAULT NULL,
  valor_parcela_importada DECIMAL(15,2) DEFAULT NULL,
  percentual DECIMAL(8,4) DEFAULT NULL,
  vigencia_inicio DATE DEFAULT NULL,
  vigencia_fim DATE DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  tiny_id BIGINT DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('fci', 'produto_id',
  'ALTER TABLE fci ADD COLUMN produto_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('fci', 'numero_fci',
  'ALTER TABLE fci ADD COLUMN numero_fci VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('fci', 'tiny_id',
  'ALTER TABLE fci ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('fci', 'ativo',
  'ALTER TABLE fci ADD COLUMN ativo TINYINT(1) DEFAULT 1');

CALL erp_create_index_if_missing('fci', 'uk_fci_tiny_id',
  'CREATE UNIQUE INDEX uk_fci_tiny_id ON fci (tiny_id)');
CALL erp_create_index_if_missing('fci', 'idx_fci_produto',
  'CREATE INDEX idx_fci_produto ON fci (produto_id)');
CALL erp_create_index_if_missing('fci', 'idx_fci_numero',
  'CREATE INDEX idx_fci_numero ON fci (numero_fci)');

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Lote
-- ---------------------------------------------------------------------------
INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, detalhe)
SELECT
  'P1-Onda4',
  'suprimentos',
  'V20261206__tiny_p4_suprimentos.sql',
  (SELECT COUNT(*) FROM ordens_compra) + (SELECT COUNT(*) FROM notas_entrada),
  CONCAT(
    'oc=', (SELECT COUNT(*) FROM ordens_compra),
    '; oc_abertas=', (SELECT COUNT(*) FROM vw_oc_abertas),
    '; entradas=', (SELECT COUNT(*) FROM notas_entrada),
    '; pend_estoque=', (SELECT COUNT(*) FROM vw_entrada_pendente_estoque)
  )
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'P1-Onda4' AND entidade = 'suprimentos'
    AND arquivo = 'V20261206__tiny_p4_suprimentos.sql'
);

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

SET FOREIGN_KEY_CHECKS = @OLD_FK_CHECKS;
