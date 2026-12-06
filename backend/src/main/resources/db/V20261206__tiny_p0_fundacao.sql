-- Onda 0 — Fundação Tiny → Tem de Tudo (pré-import)
-- Idempotente. MySQL 8.x / temdetudo_db
-- Escopo: empresas, locais (+tiny_id), contatos ampliados, índices, views de compat.

SET NAMES utf8mb4;
SET @OLD_FK_CHECKS = @@FOREIGN_KEY_CHECKS;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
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
-- empresas
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS empresas (
  id INT NOT NULL AUTO_INCREMENT,
  razao_social VARCHAR(255) NOT NULL,
  nome_fantasia VARCHAR(255) DEFAULT NULL,
  cnpj VARCHAR(20) DEFAULT NULL,
  inscricao_estadual VARCHAR(30) DEFAULT NULL,
  inscricao_municipal VARCHAR(30) DEFAULT NULL,
  uf CHAR(2) DEFAULT NULL,
  cidade VARCHAR(100) DEFAULT NULL,
  cep VARCHAR(10) DEFAULT NULL,
  endereco TEXT,
  regime_tributario VARCHAR(40) DEFAULT NULL,
  crt TINYINT DEFAULT NULL,
  ambiente_nf VARCHAR(20) DEFAULT 'homologacao',
  certificado_meta VARCHAR(500) DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Se a tabela já existia (versão antiga), completa colunas
CALL erp_add_column_if_missing('empresas', 'nome_fantasia',
  'ALTER TABLE empresas ADD COLUMN nome_fantasia VARCHAR(255) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'cnpj',
  'ALTER TABLE empresas ADD COLUMN cnpj VARCHAR(20) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'inscricao_estadual',
  'ALTER TABLE empresas ADD COLUMN inscricao_estadual VARCHAR(30) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'inscricao_municipal',
  'ALTER TABLE empresas ADD COLUMN inscricao_municipal VARCHAR(30) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'uf',
  'ALTER TABLE empresas ADD COLUMN uf CHAR(2) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'cidade',
  'ALTER TABLE empresas ADD COLUMN cidade VARCHAR(100) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'cep',
  'ALTER TABLE empresas ADD COLUMN cep VARCHAR(10) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'endereco',
  'ALTER TABLE empresas ADD COLUMN endereco TEXT');
CALL erp_add_column_if_missing('empresas', 'regime_tributario',
  'ALTER TABLE empresas ADD COLUMN regime_tributario VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'crt',
  'ALTER TABLE empresas ADD COLUMN crt TINYINT DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'ambiente_nf',
  'ALTER TABLE empresas ADD COLUMN ambiente_nf VARCHAR(20) DEFAULT ''homologacao''');
CALL erp_add_column_if_missing('empresas', 'certificado_meta',
  'ALTER TABLE empresas ADD COLUMN certificado_meta VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'tiny_id',
  'ALTER TABLE empresas ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('empresas', 'ativo',
  'ALTER TABLE empresas ADD COLUMN ativo TINYINT(1) DEFAULT 1');
CALL erp_add_column_if_missing('empresas', 'criado_em',
  'ALTER TABLE empresas ADD COLUMN criado_em DATETIME DEFAULT CURRENT_TIMESTAMP');
CALL erp_add_column_if_missing('empresas', 'atualizado_em',
  'ALTER TABLE empresas ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL erp_create_index_if_missing('empresas', 'uk_empresas_cnpj',
  'CREATE UNIQUE INDEX uk_empresas_cnpj ON empresas (cnpj)');
CALL erp_create_index_if_missing('empresas', 'uk_empresas_tiny_id',
  'CREATE UNIQUE INDEX uk_empresas_tiny_id ON empresas (tiny_id)');

INSERT INTO empresas (razao_social, nome_fantasia, cnpj, uf, ambiente_nf, ativo)
SELECT 'Tem de Tudo', 'Tem de Tudo', '40424076000169', 'RJ', 'homologacao', 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM empresas WHERE cnpj = '40424076000169');

-- ---------------------------------------------------------------------------
-- locais — multi-depósito / vínculo empresa / tiny_id
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('locais', 'empresa_id',
  'ALTER TABLE locais ADD COLUMN empresa_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('locais', 'tiny_id',
  'ALTER TABLE locais ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('locais', 'codigo_externo',
  'ALTER TABLE locais ADD COLUMN codigo_externo VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('locais', 'observacao',
  'ALTER TABLE locais ADD COLUMN observacao VARCHAR(255) DEFAULT NULL');

CALL erp_create_index_if_missing('locais', 'uk_locais_tiny_id',
  'CREATE UNIQUE INDEX uk_locais_tiny_id ON locais (tiny_id)');
CALL erp_create_index_if_missing('locais', 'idx_locais_empresa_id',
  'CREATE INDEX idx_locais_empresa_id ON locais (empresa_id)');
CALL erp_create_index_if_missing('locais', 'idx_locais_sigla',
  'CREATE INDEX idx_locais_sigla ON locais (sigla)');

UPDATE locais l
JOIN empresas e ON e.cnpj = '40424076000169'
SET l.empresa_id = e.id
WHERE l.empresa_id IS NULL;

INSERT INTO locais (nome, sigla, tipo, ativo, empresa_id)
SELECT 'Água Limpa', 'AL', 'LOJA', 1, e.id
FROM empresas e
WHERE e.cnpj = '40424076000169'
  AND NOT EXISTS (SELECT 1 FROM locais WHERE sigla = 'AL' OR nome = 'Água Limpa')
LIMIT 1;

-- ---------------------------------------------------------------------------
-- contatos — paridade Tiny (tipos, endereço, vínculo legado, tiny_id)
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('contatos', 'tiny_id',
  'ALTER TABLE contatos ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'ativo',
  'ALTER TABLE contatos ADD COLUMN ativo TINYINT(1) DEFAULT 1');
CALL erp_add_column_if_missing('contatos', 'eh_cliente',
  'ALTER TABLE contatos ADD COLUMN eh_cliente TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('contatos', 'eh_fornecedor',
  'ALTER TABLE contatos ADD COLUMN eh_fornecedor TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('contatos', 'eh_transportador',
  'ALTER TABLE contatos ADD COLUMN eh_transportador TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('contatos', 'eh_funcionario',
  'ALTER TABLE contatos ADD COLUMN eh_funcionario TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('contatos', 'eh_outro',
  'ALTER TABLE contatos ADD COLUMN eh_outro TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('contatos', 'tipo_pessoa',
  'ALTER TABLE contatos ADD COLUMN tipo_pessoa VARCHAR(20) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'ie',
  'ALTER TABLE contatos ADD COLUMN ie VARCHAR(30) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'inscricao_municipal',
  'ALTER TABLE contatos ADD COLUMN inscricao_municipal VARCHAR(30) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'contribuinte',
  'ALTER TABLE contatos ADD COLUMN contribuinte VARCHAR(2) DEFAULT ''9''');
CALL erp_add_column_if_missing('contatos', 'cep',
  'ALTER TABLE contatos ADD COLUMN cep VARCHAR(10) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'endereco',
  'ALTER TABLE contatos ADD COLUMN endereco VARCHAR(255) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'numero',
  'ALTER TABLE contatos ADD COLUMN numero VARCHAR(20) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'complemento',
  'ALTER TABLE contatos ADD COLUMN complemento VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'bairro',
  'ALTER TABLE contatos ADD COLUMN bairro VARCHAR(100) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'estado',
  'ALTER TABLE contatos ADD COLUMN estado CHAR(2) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'vendedor_id',
  'ALTER TABLE contatos ADD COLUMN vendedor_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'lista_preco',
  'ALTER TABLE contatos ADD COLUMN lista_preco VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'observacoes',
  'ALTER TABLE contatos ADD COLUMN observacoes TEXT');
CALL erp_add_column_if_missing('contatos', 'legado_cliente_id',
  'ALTER TABLE contatos ADD COLUMN legado_cliente_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'legado_fornecedor_id',
  'ALTER TABLE contatos ADD COLUMN legado_fornecedor_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contatos', 'atualizado_em',
  'ALTER TABLE contatos ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
CALL erp_add_column_if_missing('contatos', 'empresa_id',
  'ALTER TABLE contatos ADD COLUMN empresa_id INT DEFAULT NULL');

-- Backfill flags a partir de tipo textual legado
UPDATE contatos
SET eh_cliente = 1
WHERE eh_cliente = 0
  AND tipo IS NOT NULL
  AND UPPER(tipo) LIKE '%CLIENTE%';

UPDATE contatos
SET eh_fornecedor = 1
WHERE eh_fornecedor = 0
  AND tipo IS NOT NULL
  AND UPPER(tipo) LIKE '%FORNEC%';

UPDATE contatos
SET eh_transportador = 1
WHERE eh_transportador = 0
  AND tipo IS NOT NULL
  AND (UPPER(tipo) LIKE '%TRANSPORT%' OR UPPER(tipo) LIKE '%TRANSPORTADOR%');

UPDATE contatos
SET eh_funcionario = 1
WHERE eh_funcionario = 0
  AND tipo IS NOT NULL
  AND (UPPER(tipo) LIKE '%FUNCION%' OR UPPER(tipo) LIKE '%COLABOR%');

UPDATE contatos
SET eh_outro = 1
WHERE eh_cliente = 0 AND eh_fornecedor = 0 AND eh_transportador = 0 AND eh_funcionario = 0
  AND tipo IS NOT NULL
  AND UPPER(tipo) LIKE '%OUTRO%';

-- Se tipo vazio mas registro existe, marca como outro para não sumir em filtros
UPDATE contatos
SET eh_outro = 1
WHERE COALESCE(eh_cliente,0)=0 AND COALESCE(eh_fornecedor,0)=0
  AND COALESCE(eh_transportador,0)=0 AND COALESCE(eh_funcionario,0)=0
  AND COALESCE(eh_outro,0)=0;

UPDATE contatos c
JOIN empresas e ON e.cnpj = '40424076000169'
SET c.empresa_id = e.id
WHERE c.empresa_id IS NULL;

CALL erp_create_index_if_missing('contatos', 'uk_contatos_tiny_id',
  'CREATE UNIQUE INDEX uk_contatos_tiny_id ON contatos (tiny_id)');
CALL erp_create_index_if_missing('contatos', 'idx_contatos_cpf_cnpj',
  'CREATE INDEX idx_contatos_cpf_cnpj ON contatos (cpf_cnpj)');
CALL erp_create_index_if_missing('contatos', 'idx_contatos_nome',
  'CREATE INDEX idx_contatos_nome ON contatos (nome)');
CALL erp_create_index_if_missing('contatos', 'idx_contatos_cidade_uf',
  'CREATE INDEX idx_contatos_cidade_uf ON contatos (cidade, estado)');
CALL erp_create_index_if_missing('contatos', 'idx_contatos_flags',
  'CREATE INDEX idx_contatos_flags ON contatos (eh_cliente, eh_fornecedor, eh_transportador, ativo)');
CALL erp_create_index_if_missing('contatos', 'uk_contatos_legado_cliente',
  'CREATE UNIQUE INDEX uk_contatos_legado_cliente ON contatos (legado_cliente_id)');
CALL erp_create_index_if_missing('contatos', 'uk_contatos_legado_fornecedor',
  'CREATE UNIQUE INDEX uk_contatos_legado_fornecedor ON contatos (legado_fornecedor_id)');
CALL erp_create_index_if_missing('contatos', 'idx_contatos_empresa_id',
  'CREATE INDEX idx_contatos_empresa_id ON contatos (empresa_id)');

-- ---------------------------------------------------------------------------
-- clientes / fornecedores — ponte de merge (tiny_id + espelho contato)
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('clientes', 'contato_id',
  'ALTER TABLE clientes ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('fornecedores', 'contato_id',
  'ALTER TABLE fornecedores ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('fornecedores', 'tiny_id',
  'ALTER TABLE fornecedores ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('clientes', 'uk_clientes_contato_id',
  'CREATE UNIQUE INDEX uk_clientes_contato_id ON clientes (contato_id)');
CALL erp_create_index_if_missing('clientes', 'uk_clientes_tiny_id',
  'CREATE UNIQUE INDEX uk_clientes_tiny_id ON clientes (tiny_id)');
CALL erp_create_index_if_missing('fornecedores', 'uk_fornecedores_contato_id',
  'CREATE UNIQUE INDEX uk_fornecedores_contato_id ON fornecedores (contato_id)');
CALL erp_create_index_if_missing('fornecedores', 'uk_fornecedores_tiny_id',
  'CREATE UNIQUE INDEX uk_fornecedores_tiny_id ON fornecedores (tiny_id)');

-- ---------------------------------------------------------------------------
-- Views de compatibilidade (API / listagens)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Controle de migração
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS migracao_lotes (
  id BIGINT NOT NULL AUTO_INCREMENT,
  onda VARCHAR(40) NOT NULL,
  entidade VARCHAR(80) NOT NULL,
  arquivo VARCHAR(255) DEFAULT NULL,
  qtd_ok INT DEFAULT 0,
  qtd_erro INT DEFAULT 0,
  detalhe TEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_migracao_onda (onda, entidade)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, detalhe)
VALUES (
  'P0-Onda0',
  'fundacao',
  'V20261206__tiny_p0_fundacao.sql',
  1,
  'empresas/locais/contatos/views aplicadas'
);

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

SET FOREIGN_KEY_CHECKS = @OLD_FK_CHECKS;
