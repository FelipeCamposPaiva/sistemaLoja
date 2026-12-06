-- Onda 1 — Produtos & estoque multi-depósito (Tiny → Tem de Tudo)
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
-- produtos — fiscal, tipo, hierarquia, tiny_id, categoria_id
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('produtos', 'tiny_id',
  'ALTER TABLE produtos ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('produtos', 'categoria_id',
  'ALTER TABLE produtos ADD COLUMN categoria_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('produtos', 'produto_pai_id',
  'ALTER TABLE produtos ADD COLUMN produto_pai_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('produtos', 'origem_mercadoria',
  'ALTER TABLE produtos ADD COLUMN origem_mercadoria TINYINT DEFAULT 0');
CALL erp_add_column_if_missing('produtos', 'gtin',
  'ALTER TABLE produtos ADD COLUMN gtin VARCHAR(50) DEFAULT NULL');
CALL erp_add_column_if_missing('produtos', 'unidade_tributavel',
  'ALTER TABLE produtos ADD COLUMN unidade_tributavel VARCHAR(10) DEFAULT NULL');
CALL erp_add_column_if_missing('produtos', 'atualizado_em',
  'ALTER TABLE produtos ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

-- GTIN a partir de codigo_barras quando vazio
UPDATE produtos
SET gtin = codigo_barras
WHERE (gtin IS NULL OR gtin = '')
  AND codigo_barras IS NOT NULL
  AND codigo_barras <> '';

-- Normaliza tipo_produto para canônicos (força maiúsculas mesmo sob collation ci)
UPDATE produtos SET tipo_produto = 'KIT'
WHERE UPPER(COALESCE(tipo_produto, '')) LIKE '%KIT%';
UPDATE produtos SET tipo_produto = 'FABRICADO'
WHERE UPPER(COALESCE(tipo_produto, '')) LIKE '%FABRIC%'
   OR UPPER(COALESCE(tipo_produto, '')) LIKE '%PRODUZ%';
UPDATE produtos SET tipo_produto = 'MATERIA_PRIMA'
WHERE UPPER(COALESCE(tipo_produto, '')) LIKE '%MATERIA%'
   OR UPPER(COALESCE(tipo_produto, '')) LIKE '%PRIMA%';
UPDATE produtos SET tipo_produto = 'VARIACAO'
WHERE UPPER(COALESCE(tipo_produto, '')) LIKE '%VARI%';
UPDATE produtos SET tipo_produto = 'SERVICO'
WHERE UPPER(COALESCE(tipo_produto, '')) LIKE '%SERV%';
UPDATE produtos SET tipo_produto = 'SIMPLES'
WHERE tipo_produto IS NULL
   OR tipo_produto = ''
   OR tipo_produto NOT IN ('KIT', 'FABRICADO', 'MATERIA_PRIMA', 'SERVICO', 'VARIACAO', 'SIMPLES');

-- categoria_id por nome (quando categorias.nome bate com produtos.categoria)
UPDATE produtos p
INNER JOIN categorias c ON c.nome = p.categoria
SET p.categoria_id = c.id
WHERE p.categoria_id IS NULL
  AND p.categoria IS NOT NULL
  AND p.categoria <> '';

CALL erp_create_index_if_missing('produtos', 'uk_produtos_tiny_id',
  'CREATE UNIQUE INDEX uk_produtos_tiny_id ON produtos (tiny_id)');
CALL erp_create_index_if_missing('produtos', 'idx_produtos_tipo',
  'CREATE INDEX idx_produtos_tipo ON produtos (tipo_produto)');
CALL erp_create_index_if_missing('produtos', 'idx_produtos_ncm',
  'CREATE INDEX idx_produtos_ncm ON produtos (ncm)');
CALL erp_create_index_if_missing('produtos', 'idx_produtos_categoria_id',
  'CREATE INDEX idx_produtos_categoria_id ON produtos (categoria_id)');
CALL erp_create_index_if_missing('produtos', 'idx_produtos_pai',
  'CREATE INDEX idx_produtos_pai ON produtos (produto_pai_id)');
CALL erp_create_index_if_missing('produtos', 'idx_produtos_gtin',
  'CREATE INDEX idx_produtos_gtin ON produtos (gtin)');

-- ---------------------------------------------------------------------------
-- estoque — fonte de verdade por depósito
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('estoque', 'reservado',
  'ALTER TABLE estoque ADD COLUMN reservado DECIMAL(14,4) DEFAULT 0');
CALL erp_add_column_if_missing('estoque', 'atualizado_em',
  'ALTER TABLE estoque ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL erp_create_index_if_missing('estoque', 'uk_estoque_produto_local',
  'CREATE UNIQUE INDEX uk_estoque_produto_local ON estoque (produto_id, local_id)');
CALL erp_create_index_if_missing('estoque', 'idx_estoque_local_id',
  'CREATE INDEX idx_estoque_local_id ON estoque (local_id)');

-- Seed saldo a partir de produtos.estoque → depósito Água Limpa (ou local_id do produto)
SET @local_al := (SELECT id FROM locais WHERE sigla = 'AL' OR nome = 'Água Limpa' ORDER BY id LIMIT 1);

INSERT INTO estoque (produto_id, local_id, quantidade, reservado)
SELECT
  p.id,
  COALESCE(p.local_id, @local_al),
  COALESCE(p.estoque, 0),
  0
FROM produtos p
WHERE @local_al IS NOT NULL
  AND COALESCE(p.local_id, @local_al) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM estoque e
    WHERE e.produto_id = p.id
      AND e.local_id = COALESCE(p.local_id, @local_al)
  );

-- Índices movimentação extras
CALL erp_create_index_if_missing('estoque_movimentacao', 'idx_estq_mov_local_origem_data',
  'CREATE INDEX idx_estq_mov_local_origem_data ON estoque_movimentacao (local_origem, data_movimento)');
CALL erp_create_index_if_missing('estoque_movimentacao', 'idx_estq_mov_local_destino_data',
  'CREATE INDEX idx_estq_mov_local_destino_data ON estoque_movimentacao (local_destino, data_movimento)');

-- ---------------------------------------------------------------------------
-- produto_componentes (kits)
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('produto_componentes', 'unidade',
  'ALTER TABLE produto_componentes ADD COLUMN unidade VARCHAR(10) DEFAULT NULL');

CALL erp_create_index_if_missing('produto_componentes', 'uk_produto_componente',
  'CREATE UNIQUE INDEX uk_produto_componente ON produto_componentes (produto_id, componente_id)');
CALL erp_create_index_if_missing('produto_componentes', 'idx_pc_componente',
  'CREATE INDEX idx_pc_componente ON produto_componentes (componente_id)');

-- ---------------------------------------------------------------------------
-- Cadastros satélite: embalagens, vendedores, listas/campanhas
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS embalagens (
  id INT NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  largura_cm DECIMAL(10,2) DEFAULT NULL,
  altura_cm DECIMAL(10,2) DEFAULT NULL,
  comprimento_cm DECIMAL(10,2) DEFAULT NULL,
  peso_kg DECIMAL(10,3) DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('embalagens', 'largura_cm',
  'ALTER TABLE embalagens ADD COLUMN largura_cm DECIMAL(10,2) DEFAULT NULL');
CALL erp_add_column_if_missing('embalagens', 'altura_cm',
  'ALTER TABLE embalagens ADD COLUMN altura_cm DECIMAL(10,2) DEFAULT NULL');
CALL erp_add_column_if_missing('embalagens', 'comprimento_cm',
  'ALTER TABLE embalagens ADD COLUMN comprimento_cm DECIMAL(10,2) DEFAULT NULL');
CALL erp_add_column_if_missing('embalagens', 'peso_kg',
  'ALTER TABLE embalagens ADD COLUMN peso_kg DECIMAL(10,3) DEFAULT NULL');
CALL erp_add_column_if_missing('embalagens', 'tiny_id',
  'ALTER TABLE embalagens ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('embalagens', 'ativo',
  'ALTER TABLE embalagens ADD COLUMN ativo TINYINT(1) DEFAULT 1');

CALL erp_create_index_if_missing('embalagens', 'uk_embalagens_tiny_id',
  'CREATE UNIQUE INDEX uk_embalagens_tiny_id ON embalagens (tiny_id)');

CREATE TABLE IF NOT EXISTS produto_embalagem (
  id BIGINT NOT NULL AUTO_INCREMENT,
  produto_id INT NOT NULL,
  embalagem_id INT NOT NULL,
  quantidade DECIMAL(14,4) DEFAULT 1,
  principal TINYINT(1) DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_create_index_if_missing('produto_embalagem', 'uk_produto_embalagem',
  'CREATE UNIQUE INDEX uk_produto_embalagem ON produto_embalagem (produto_id, embalagem_id)');

CREATE TABLE IF NOT EXISTS vendedores (
  id INT NOT NULL AUTO_INCREMENT,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) DEFAULT NULL,
  telefone VARCHAR(30) DEFAULT NULL,
  comissao_pct DECIMAL(8,4) DEFAULT NULL,
  contato_id INT DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('vendedores', 'email',
  'ALTER TABLE vendedores ADD COLUMN email VARCHAR(150) DEFAULT NULL');
CALL erp_add_column_if_missing('vendedores', 'telefone',
  'ALTER TABLE vendedores ADD COLUMN telefone VARCHAR(30) DEFAULT NULL');
CALL erp_add_column_if_missing('vendedores', 'comissao_pct',
  'ALTER TABLE vendedores ADD COLUMN comissao_pct DECIMAL(8,4) DEFAULT NULL');
CALL erp_add_column_if_missing('vendedores', 'contato_id',
  'ALTER TABLE vendedores ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('vendedores', 'tiny_id',
  'ALTER TABLE vendedores ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('vendedores', 'ativo',
  'ALTER TABLE vendedores ADD COLUMN ativo TINYINT(1) DEFAULT 1');

CALL erp_create_index_if_missing('vendedores', 'uk_vendedores_tiny_id',
  'CREATE UNIQUE INDEX uk_vendedores_tiny_id ON vendedores (tiny_id)');
CALL erp_create_index_if_missing('vendedores', 'idx_vendedores_nome',
  'CREATE INDEX idx_vendedores_nome ON vendedores (nome)');

CREATE TABLE IF NOT EXISTS listas_preco (
  id INT NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  tiny_id BIGINT DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('listas_preco', 'tiny_id',
  'ALTER TABLE listas_preco ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('listas_preco', 'ativo',
  'ALTER TABLE listas_preco ADD COLUMN ativo TINYINT(1) DEFAULT 1');

CALL erp_create_index_if_missing('listas_preco', 'uk_listas_preco_tiny_id',
  'CREATE UNIQUE INDEX uk_listas_preco_tiny_id ON listas_preco (tiny_id)');
CALL erp_create_index_if_missing('listas_preco', 'uk_listas_preco_nome',
  'CREATE UNIQUE INDEX uk_listas_preco_nome ON listas_preco (nome)');

CREATE TABLE IF NOT EXISTS lista_preco_itens (
  id BIGINT NOT NULL AUTO_INCREMENT,
  lista_id INT NOT NULL,
  produto_id INT NOT NULL,
  preco DECIMAL(15,2) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_create_index_if_missing('lista_preco_itens', 'uk_lista_produto',
  'CREATE UNIQUE INDEX uk_lista_produto ON lista_preco_itens (lista_id, produto_id)');

CREATE TABLE IF NOT EXISTS campanhas_promocionais (
  id INT NOT NULL AUTO_INCREMENT,
  nome VARCHAR(180) NOT NULL,
  inicio DATE DEFAULT NULL,
  fim DATE DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  tiny_id BIGINT DEFAULT NULL,
  observacao VARCHAR(500) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('campanhas_promocionais', 'inicio',
  'ALTER TABLE campanhas_promocionais ADD COLUMN inicio DATE DEFAULT NULL');
CALL erp_add_column_if_missing('campanhas_promocionais', 'fim',
  'ALTER TABLE campanhas_promocionais ADD COLUMN fim DATE DEFAULT NULL');
CALL erp_add_column_if_missing('campanhas_promocionais', 'ativo',
  'ALTER TABLE campanhas_promocionais ADD COLUMN ativo TINYINT(1) DEFAULT 1');
CALL erp_add_column_if_missing('campanhas_promocionais', 'tiny_id',
  'ALTER TABLE campanhas_promocionais ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('campanhas_promocionais', 'observacao',
  'ALTER TABLE campanhas_promocionais ADD COLUMN observacao VARCHAR(500) DEFAULT NULL');

CALL erp_create_index_if_missing('campanhas_promocionais', 'uk_campanhas_tiny_id',
  'CREATE UNIQUE INDEX uk_campanhas_tiny_id ON campanhas_promocionais (tiny_id)');

CREATE TABLE IF NOT EXISTS campanha_itens (
  id BIGINT NOT NULL AUTO_INCREMENT,
  campanha_id INT NOT NULL,
  produto_id INT NOT NULL,
  preco_promocional DECIMAL(15,2) DEFAULT NULL,
  desconto_pct DECIMAL(7,2) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_create_index_if_missing('campanha_itens', 'uk_campanha_produto',
  'CREATE UNIQUE INDEX uk_campanha_produto ON campanha_itens (campanha_id, produto_id)');

-- ---------------------------------------------------------------------------
-- Reservas de estoque (pedidos abertos)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS estoque_reservas (
  id BIGINT NOT NULL AUTO_INCREMENT,
  produto_id INT NOT NULL,
  local_id INT NOT NULL,
  pedido_id INT DEFAULT NULL,
  quantidade DECIMAL(14,4) NOT NULL,
  status VARCHAR(20) DEFAULT 'ATIVA',
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  liberado_em DATETIME DEFAULT NULL,
  observacao VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_reserva_produto_local (produto_id, local_id, status),
  KEY idx_reserva_pedido (pedido_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Views — saldo por local (fonte estoque.*)
-- ---------------------------------------------------------------------------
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
    WHEN COALESCE(s.qtd_total, 0) IS NULL THEN 0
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

-- ---------------------------------------------------------------------------
-- Lote de migração
-- ---------------------------------------------------------------------------
INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, detalhe)
SELECT
  'P0-Onda1',
  'produtos_estoque',
  'V20261206__tiny_p1_produtos_estoque.sql',
  (SELECT COUNT(*) FROM produtos),
  CONCAT(
    'produtos=', (SELECT COUNT(*) FROM produtos),
    '; estoque_linhas=', (SELECT COUNT(*) FROM estoque),
    '; tipos_norm=', (SELECT COUNT(*) FROM produtos WHERE tipo_produto IN ('SIMPLES','KIT','FABRICADO','MATERIA_PRIMA','SERVICO'))
  )
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'P0-Onda1' AND entidade = 'produtos_estoque' AND arquivo = 'V20261206__tiny_p1_produtos_estoque.sql'
);

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

SET FOREIGN_KEY_CHECKS = @OLD_FK_CHECKS;
