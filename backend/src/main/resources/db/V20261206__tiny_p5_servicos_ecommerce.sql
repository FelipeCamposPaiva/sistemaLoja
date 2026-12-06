-- Onda 5 — Serviços (contratos/OS/NFS-e) + e-commerce (anúncios/perguntas/pós-venda)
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
-- Contratos de serviço + cobranças + NFS-e
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contratos_servico (
  id BIGINT NOT NULL AUTO_INCREMENT,
  contato_id INT DEFAULT NULL,
  cliente_id INT DEFAULT NULL,
  descricao VARCHAR(255) DEFAULT NULL,
  situacao VARCHAR(30) DEFAULT 'ATIVO',
  data_contrato DATE DEFAULT NULL,
  valor DECIMAL(15,2) DEFAULT NULL,
  dia_vencimento INT DEFAULT NULL,
  periodicidade VARCHAR(30) DEFAULT 'MENSAL',
  categoria_id INT DEFAULT NULL,
  forma_recebimento VARCHAR(80) DEFAULT NULL,
  produto_servico_id INT DEFAULT NULL,
  emitir_nf TINYINT(1) DEFAULT 0,
  iss_aliquota DECIMAL(8,4) DEFAULT NULL,
  iss_retido TINYINT(1) DEFAULT 0,
  codigo_servico VARCHAR(20) DEFAULT NULL,
  nbs VARCHAR(20) DEFAULT NULL,
  natureza_operacao VARCHAR(180) DEFAULT NULL,
  cfop VARCHAR(4) DEFAULT NULL,
  cnae VARCHAR(20) DEFAULT NULL,
  vendedor_id INT DEFAULT NULL,
  data_renovacao DATE DEFAULT NULL,
  termino DATE DEFAULT NULL,
  observacoes TEXT,
  tiny_id BIGINT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('contratos_servico', 'contato_id',
  'ALTER TABLE contratos_servico ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'cliente_id',
  'ALTER TABLE contratos_servico ADD COLUMN cliente_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'descricao',
  'ALTER TABLE contratos_servico ADD COLUMN descricao VARCHAR(255) DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'situacao',
  'ALTER TABLE contratos_servico ADD COLUMN situacao VARCHAR(30) DEFAULT ''ATIVO''');
CALL erp_add_column_if_missing('contratos_servico', 'data_contrato',
  'ALTER TABLE contratos_servico ADD COLUMN data_contrato DATE DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'valor',
  'ALTER TABLE contratos_servico ADD COLUMN valor DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'dia_vencimento',
  'ALTER TABLE contratos_servico ADD COLUMN dia_vencimento INT DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'periodicidade',
  'ALTER TABLE contratos_servico ADD COLUMN periodicidade VARCHAR(30) DEFAULT ''MENSAL''');
CALL erp_add_column_if_missing('contratos_servico', 'emitir_nf',
  'ALTER TABLE contratos_servico ADD COLUMN emitir_nf TINYINT(1) DEFAULT 0');
CALL erp_add_column_if_missing('contratos_servico', 'tiny_id',
  'ALTER TABLE contratos_servico ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'vendedor_id',
  'ALTER TABLE contratos_servico ADD COLUMN vendedor_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('contratos_servico', 'termino',
  'ALTER TABLE contratos_servico ADD COLUMN termino DATE DEFAULT NULL');

CALL erp_create_index_if_missing('contratos_servico', 'uk_cs_tiny_id',
  'CREATE UNIQUE INDEX uk_cs_tiny_id ON contratos_servico (tiny_id)');
CALL erp_create_index_if_missing('contratos_servico', 'idx_cs_situacao',
  'CREATE INDEX idx_cs_situacao ON contratos_servico (situacao)');
CALL erp_create_index_if_missing('contratos_servico', 'idx_cs_contato',
  'CREATE INDEX idx_cs_contato ON contratos_servico (contato_id)');

CREATE TABLE IF NOT EXISTS cobrancas_servico (
  id BIGINT NOT NULL AUTO_INCREMENT,
  contrato_id BIGINT NOT NULL,
  competencia CHAR(7) DEFAULT NULL,
  vencimento DATE DEFAULT NULL,
  valor DECIMAL(15,2) DEFAULT NULL,
  status VARCHAR(30) DEFAULT 'ABERTA',
  conta_receber_id INT DEFAULT NULL,
  nota_servico_id BIGINT DEFAULT NULL,
  pago_em DATETIME DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_cobs_contrato (contrato_id),
  KEY idx_cobs_status_venc (status, vencimento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('cobrancas_servico', 'contrato_id',
  'ALTER TABLE cobrancas_servico ADD COLUMN contrato_id BIGINT NOT NULL');
CALL erp_add_column_if_missing('cobrancas_servico', 'competencia',
  'ALTER TABLE cobrancas_servico ADD COLUMN competencia CHAR(7) DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_servico', 'status',
  'ALTER TABLE cobrancas_servico ADD COLUMN status VARCHAR(30) DEFAULT ''ABERTA''');
CALL erp_add_column_if_missing('cobrancas_servico', 'conta_receber_id',
  'ALTER TABLE cobrancas_servico ADD COLUMN conta_receber_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_servico', 'nota_servico_id',
  'ALTER TABLE cobrancas_servico ADD COLUMN nota_servico_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('cobrancas_servico', 'tiny_id',
  'ALTER TABLE cobrancas_servico ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('cobrancas_servico', 'uk_cobs_tiny_id',
  'CREATE UNIQUE INDEX uk_cobs_tiny_id ON cobrancas_servico (tiny_id)');

CREATE TABLE IF NOT EXISTS notas_servico (
  id BIGINT NOT NULL AUTO_INCREMENT,
  numero VARCHAR(40) DEFAULT NULL,
  status VARCHAR(40) DEFAULT 'RASCUNHO',
  ambiente VARCHAR(20) DEFAULT 'homologacao',
  contrato_id BIGINT DEFAULT NULL,
  cobranca_id BIGINT DEFAULT NULL,
  contato_id INT DEFAULT NULL,
  cliente_id INT DEFAULT NULL,
  valor_servicos DECIMAL(15,2) DEFAULT NULL,
  valor_iss DECIMAL(15,2) DEFAULT NULL,
  valor_total DECIMAL(15,2) DEFAULT NULL,
  data_emissao DATETIME DEFAULT NULL,
  codigo_verificacao VARCHAR(80) DEFAULT NULL,
  xml_path VARCHAR(500) DEFAULT NULL,
  pdf_path VARCHAR(500) DEFAULT NULL,
  mensagem VARCHAR(500) DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  empresa_id INT DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('notas_servico', 'numero',
  'ALTER TABLE notas_servico ADD COLUMN numero VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_servico', 'status',
  'ALTER TABLE notas_servico ADD COLUMN status VARCHAR(40) DEFAULT ''RASCUNHO''');
CALL erp_add_column_if_missing('notas_servico', 'contrato_id',
  'ALTER TABLE notas_servico ADD COLUMN contrato_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_servico', 'cobranca_id',
  'ALTER TABLE notas_servico ADD COLUMN cobranca_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_servico', 'contato_id',
  'ALTER TABLE notas_servico ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('notas_servico', 'valor_total',
  'ALTER TABLE notas_servico ADD COLUMN valor_total DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('notas_servico', 'tiny_id',
  'ALTER TABLE notas_servico ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('notas_servico', 'uk_ns_tiny_id',
  'CREATE UNIQUE INDEX uk_ns_tiny_id ON notas_servico (tiny_id)');
CALL erp_create_index_if_missing('notas_servico', 'idx_ns_status',
  'CREATE INDEX idx_ns_status ON notas_servico (status)');
CALL erp_create_index_if_missing('notas_servico', 'idx_ns_contrato',
  'CREATE INDEX idx_ns_contrato ON notas_servico (contrato_id)');

-- ---------------------------------------------------------------------------
-- Ordens de serviço — vínculo contrato / tiny / contato
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('ordens_servico', 'tiny_id',
  'ALTER TABLE ordens_servico ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_servico', 'contato_id',
  'ALTER TABLE ordens_servico ADD COLUMN contato_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_servico', 'contrato_id',
  'ALTER TABLE ordens_servico ADD COLUMN contrato_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_servico', 'vendedor_id',
  'ALTER TABLE ordens_servico ADD COLUMN vendedor_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('ordens_servico', 'atualizado_em',
  'ALTER TABLE ordens_servico ADD COLUMN atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

UPDATE ordens_servico
SET contato_id = cliente_id
WHERE contato_id IS NULL AND cliente_id IS NOT NULL;

CALL erp_create_index_if_missing('ordens_servico', 'uk_os_tiny_id',
  'CREATE UNIQUE INDEX uk_os_tiny_id ON ordens_servico (tiny_id)');
CALL erp_create_index_if_missing('ordens_servico', 'idx_os_status',
  'CREATE INDEX idx_os_status ON ordens_servico (status)');
CALL erp_create_index_if_missing('ordens_servico', 'idx_os_numero',
  'CREATE INDEX idx_os_numero ON ordens_servico (numero)');
CALL erp_create_index_if_missing('ordens_servico', 'idx_os_contato',
  'CREATE INDEX idx_os_contato ON ordens_servico (contato_id)');
CALL erp_create_index_if_missing('ordens_servico', 'idx_os_contrato',
  'CREATE INDEX idx_os_contrato ON ordens_servico (contrato_id)');

-- ---------------------------------------------------------------------------
-- E-commerce: anúncios, perguntas, pós-venda
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('produto_anuncio', 'tiny_id',
  'ALTER TABLE produto_anuncio ADD COLUMN tiny_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('produto_anuncio', 'url',
  'ALTER TABLE produto_anuncio ADD COLUMN url VARCHAR(500) DEFAULT NULL');
CALL erp_add_column_if_missing('produto_anuncio', 'preco',
  'ALTER TABLE produto_anuncio ADD COLUMN preco DECIMAL(15,2) DEFAULT NULL');
CALL erp_add_column_if_missing('produto_anuncio', 'estoque_publicado',
  'ALTER TABLE produto_anuncio ADD COLUMN estoque_publicado DECIMAL(14,4) DEFAULT NULL');
CALL erp_add_column_if_missing('produto_anuncio', 'titulo',
  'ALTER TABLE produto_anuncio ADD COLUMN titulo VARCHAR(255) DEFAULT NULL');
CALL erp_add_column_if_missing('produto_anuncio', 'sincronizado_em',
  'ALTER TABLE produto_anuncio ADD COLUMN sincronizado_em DATETIME DEFAULT NULL');

CALL erp_create_index_if_missing('produto_anuncio', 'uk_anuncio_canal_codigo',
  'CREATE UNIQUE INDEX uk_anuncio_canal_codigo ON produto_anuncio (canal, codigo)');
CALL erp_create_index_if_missing('produto_anuncio', 'uk_anuncio_tiny_id',
  'CREATE UNIQUE INDEX uk_anuncio_tiny_id ON produto_anuncio (tiny_id)');

CREATE TABLE IF NOT EXISTS ecommerce_perguntas (
  id BIGINT NOT NULL AUTO_INCREMENT,
  canal VARCHAR(40) NOT NULL,
  anuncio_codigo VARCHAR(80) DEFAULT NULL,
  produto_id BIGINT DEFAULT NULL,
  pergunta_id_ext VARCHAR(80) DEFAULT NULL,
  pergunta TEXT,
  resposta TEXT,
  status VARCHAR(30) DEFAULT 'ABERTA',
  perguntado_em DATETIME DEFAULT NULL,
  respondido_em DATETIME DEFAULT NULL,
  tiny_id BIGINT DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('ecommerce_perguntas', 'canal',
  'ALTER TABLE ecommerce_perguntas ADD COLUMN canal VARCHAR(40) NOT NULL');
CALL erp_add_column_if_missing('ecommerce_perguntas', 'anuncio_codigo',
  'ALTER TABLE ecommerce_perguntas ADD COLUMN anuncio_codigo VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('ecommerce_perguntas', 'produto_id',
  'ALTER TABLE ecommerce_perguntas ADD COLUMN produto_id BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('ecommerce_perguntas', 'status',
  'ALTER TABLE ecommerce_perguntas ADD COLUMN status VARCHAR(30) DEFAULT ''ABERTA''');
CALL erp_add_column_if_missing('ecommerce_perguntas', 'tiny_id',
  'ALTER TABLE ecommerce_perguntas ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('ecommerce_perguntas', 'uk_perg_tiny_id',
  'CREATE UNIQUE INDEX uk_perg_tiny_id ON ecommerce_perguntas (tiny_id)');
CALL erp_create_index_if_missing('ecommerce_perguntas', 'idx_perg_status_canal',
  'CREATE INDEX idx_perg_status_canal ON ecommerce_perguntas (status, canal)');
CALL erp_create_index_if_missing('ecommerce_perguntas', 'uk_perg_ext',
  'CREATE UNIQUE INDEX uk_perg_ext ON ecommerce_perguntas (canal, pergunta_id_ext)');

CREATE TABLE IF NOT EXISTS ecommerce_pos_venda (
  id BIGINT NOT NULL AUTO_INCREMENT,
  canal VARCHAR(40) NOT NULL,
  pedido_id INT DEFAULT NULL,
  pedido_ecommerce VARCHAR(80) DEFAULT NULL,
  tipo VARCHAR(40) DEFAULT NULL,
  status VARCHAR(40) DEFAULT NULL,
  mensagem VARCHAR(500) DEFAULT NULL,
  payload LONGTEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  tiny_id BIGINT DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL erp_add_column_if_missing('ecommerce_pos_venda', 'canal',
  'ALTER TABLE ecommerce_pos_venda ADD COLUMN canal VARCHAR(40) NOT NULL');
CALL erp_add_column_if_missing('ecommerce_pos_venda', 'pedido_id',
  'ALTER TABLE ecommerce_pos_venda ADD COLUMN pedido_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('ecommerce_pos_venda', 'pedido_ecommerce',
  'ALTER TABLE ecommerce_pos_venda ADD COLUMN pedido_ecommerce VARCHAR(80) DEFAULT NULL');
CALL erp_add_column_if_missing('ecommerce_pos_venda', 'tipo',
  'ALTER TABLE ecommerce_pos_venda ADD COLUMN tipo VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('ecommerce_pos_venda', 'status',
  'ALTER TABLE ecommerce_pos_venda ADD COLUMN status VARCHAR(40) DEFAULT NULL');
CALL erp_add_column_if_missing('ecommerce_pos_venda', 'tiny_id',
  'ALTER TABLE ecommerce_pos_venda ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('ecommerce_pos_venda', 'uk_pos_tiny_id',
  'CREATE UNIQUE INDEX uk_pos_tiny_id ON ecommerce_pos_venda (tiny_id)');
CALL erp_create_index_if_missing('ecommerce_pos_venda', 'idx_pos_pedido',
  'CREATE INDEX idx_pos_pedido ON ecommerce_pos_venda (pedido_id)');
CALL erp_create_index_if_missing('ecommerce_pos_venda', 'idx_pos_canal_status',
  'CREATE INDEX idx_pos_canal_status ON ecommerce_pos_venda (canal, status)');

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_contratos_ativos AS
SELECT
  c.id,
  c.tiny_id,
  c.contato_id,
  c.cliente_id,
  COALESCE(ct.nome, cli.nome) AS cliente_nome,
  c.descricao,
  c.situacao,
  c.valor,
  c.dia_vencimento,
  c.periodicidade,
  c.data_contrato,
  c.termino,
  c.emitir_nf
FROM contratos_servico c
LEFT JOIN contatos ct ON ct.id = c.contato_id
LEFT JOIN clientes cli ON cli.id = c.cliente_id
WHERE UPPER(COALESCE(c.situacao, '')) IN ('ATIVO', 'ATIVOS', 'DEMONSTRACAO')
   OR c.situacao IS NULL;

CREATE OR REPLACE VIEW vw_cobrancas_servico_abertas AS
SELECT
  cb.id,
  cb.contrato_id,
  cb.competencia,
  cb.vencimento,
  cb.valor,
  cb.status,
  cb.conta_receber_id,
  cb.nota_servico_id,
  c.descricao AS contrato_descricao,
  CASE WHEN cb.vencimento IS NOT NULL AND cb.vencimento < CURDATE()
            AND UPPER(COALESCE(cb.status,'')) NOT IN ('PAGA','PAGO','CANCELADA') THEN 1 ELSE 0 END AS vencida
FROM cobrancas_servico cb
LEFT JOIN contratos_servico c ON c.id = cb.contrato_id
WHERE UPPER(COALESCE(cb.status, '')) NOT IN ('PAGA', 'PAGO', 'CANCELADA', 'BAIXADA');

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

-- Atualiza view OS (já existia) para incluir contrato/contato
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

-- ---------------------------------------------------------------------------
-- Lote
-- ---------------------------------------------------------------------------
INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, detalhe)
SELECT
  'P2-Onda5',
  'servicos_ecommerce',
  'V20261206__tiny_p5_servicos_ecommerce.sql',
  (SELECT COUNT(*) FROM ordens_servico) + (SELECT COUNT(*) FROM produto_anuncio),
  CONCAT(
    'os=', (SELECT COUNT(*) FROM ordens_servico),
    '; anuncios=', (SELECT COUNT(*) FROM produto_anuncio),
    '; contratos=', (SELECT COUNT(*) FROM contratos_servico)
  )
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'P2-Onda5' AND entidade = 'servicos_ecommerce'
    AND arquivo = 'V20261206__tiny_p5_servicos_ecommerce.sql'
);

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

SET FOREIGN_KEY_CHECKS = @OLD_FK_CHECKS;
