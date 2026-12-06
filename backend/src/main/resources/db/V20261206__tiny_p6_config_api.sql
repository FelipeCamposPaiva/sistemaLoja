-- Onda 6 — Config / API / auditoria de migração
-- Preferências por módulo, tokens API, webhooks, multiempresa, enrich migracao_lotes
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
-- Usuários — 2FA / recuperação (espelho AuthSchema) + índices
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('usuarios', 'dois_fatores',
  'ALTER TABLE usuarios ADD COLUMN dois_fatores TINYINT(1) NOT NULL DEFAULT 0');
CALL erp_add_column_if_missing('usuarios', 'codigo_2fa',
  'ALTER TABLE usuarios ADD COLUMN codigo_2fa VARCHAR(12) DEFAULT NULL');
CALL erp_add_column_if_missing('usuarios', 'codigo_2fa_expira',
  'ALTER TABLE usuarios ADD COLUMN codigo_2fa_expira DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('usuarios', 'recuperacao_token',
  'ALTER TABLE usuarios ADD COLUMN recuperacao_token VARCHAR(64) DEFAULT NULL');
CALL erp_add_column_if_missing('usuarios', 'recuperacao_expira',
  'ALTER TABLE usuarios ADD COLUMN recuperacao_expira DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('usuarios', 'empresa_id',
  'ALTER TABLE usuarios ADD COLUMN empresa_id INT DEFAULT NULL');
CALL erp_add_column_if_missing('usuarios', 'tiny_id',
  'ALTER TABLE usuarios ADD COLUMN tiny_id BIGINT DEFAULT NULL');

CALL erp_create_index_if_missing('usuarios', 'idx_usuarios_empresa',
  'CREATE INDEX idx_usuarios_empresa ON usuarios (empresa_id)');
CALL erp_create_index_if_missing('usuarios', 'uk_usuarios_tiny_id',
  'CREATE UNIQUE INDEX uk_usuarios_tiny_id ON usuarios (tiny_id)');
CALL erp_create_index_if_missing('usuarios', 'idx_usuarios_recuperacao',
  'CREATE INDEX idx_usuarios_recuperacao ON usuarios (recuperacao_token)');
CALL erp_create_index_if_missing('usuarios', 'idx_usuarios_ativo_perfil',
  'CREATE INDEX idx_usuarios_ativo_perfil ON usuarios (ativo, perfil)');

UPDATE usuarios u
JOIN empresas e ON e.cnpj = '40424076000169'
SET u.empresa_id = e.id
WHERE u.empresa_id IS NULL;

-- ---------------------------------------------------------------------------
-- Multiempresa — vínculo usuário × empresa
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuario_empresas (
  id BIGINT NOT NULL AUTO_INCREMENT,
  usuario_id INT NOT NULL,
  empresa_id INT NOT NULL,
  perfil VARCHAR(40) DEFAULT NULL,
  padrao TINYINT(1) DEFAULT 0,
  ativo TINYINT(1) DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_usuario_empresa (usuario_id, empresa_id),
  KEY idx_ue_empresa (empresa_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO usuario_empresas (usuario_id, empresa_id, perfil, padrao, ativo)
SELECT u.id, u.empresa_id, u.perfil, 1, 1
FROM usuarios u
WHERE u.empresa_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM usuario_empresas ue
    WHERE ue.usuario_id = u.id AND ue.empresa_id = u.empresa_id
  );

-- ---------------------------------------------------------------------------
-- Preferências / parâmetros por módulo (espelho Tiny preferencias_*)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS parametros_sistema (
  id BIGINT NOT NULL AUTO_INCREMENT,
  empresa_id INT DEFAULT NULL,
  modulo VARCHAR(40) NOT NULL,
  chave VARCHAR(120) NOT NULL,
  valor TEXT,
  tipo VARCHAR(20) DEFAULT 'string',
  descricao VARCHAR(255) DEFAULT NULL,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_param_emp_mod_chave (empresa_id, modulo, chave),
  KEY idx_param_modulo (modulo),
  KEY idx_param_empresa (empresa_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seeds conceituais por aba Tiny (valores neutros; UI/API preenchem depois)
INSERT INTO parametros_sistema (empresa_id, modulo, chave, valor, tipo, descricao)
SELECT e.id, v.modulo, v.chave, v.valor, v.tipo, v.descricao
FROM empresas e
CROSS JOIN (
  SELECT 'geral' AS modulo, 'fuso_horario' AS chave, 'America/Sao_Paulo' AS valor, 'string' AS tipo, 'Fuso padrão' AS descricao
  UNION ALL SELECT 'geral', 'moeda', 'BRL', 'string', 'Moeda padrão'
  UNION ALL SELECT 'geral', 'casas_decimais', '2', 'int', 'Casas decimais valor'
  UNION ALL SELECT 'cadastros', 'contato_exige_cpf_cnpj', '1', 'bool', 'Exigir documento em contatos'
  UNION ALL SELECT 'suprimentos', 'estoque_negativo', '0', 'bool', 'Permitir estoque negativo'
  UNION ALL SELECT 'vendas', 'reserva_estoque_pedido', '1', 'bool', 'Reservar estoque ao abrir pedido'
  UNION ALL SELECT 'notas_fiscais', 'ambiente', 'homologacao', 'string', 'Ambiente NF-e/NFC-e'
  UNION ALL SELECT 'financeiro', 'juros_mes_percentual', '1', 'decimal', 'Juros mês % (espelho financeiro_parametros)'
  UNION ALL SELECT 'servicos', 'os_numero_automatico', '1', 'bool', 'Numerar OS automaticamente'
  UNION ALL SELECT 'ecommerce', 'sincronizar_estoque_canais', '0', 'bool', 'Push de estoque para canais'
  UNION ALL SELECT 'tributacao', 'rtc_habilitado', '0', 'bool', 'Reforma tributária (RTC)'
  UNION ALL SELECT 'email', 'smtp_host', '', 'string', 'Host SMTP'
  UNION ALL SELECT 'email', 'smtp_porta', '587', 'int', 'Porta SMTP'
  UNION ALL SELECT 'email', 'smtp_ssl', '1', 'bool', 'Usar TLS/SSL'
  UNION ALL SELECT 'etiquetas', 'formato_padrao', 'A4', 'string', 'Formato etiqueta'
  UNION ALL SELECT 'agenda', 'lembrete_minutos', '30', 'int', 'Lembrete padrão agenda'
  UNION ALL SELECT 'notificacoes', 'email_habilitado', '0', 'bool', 'Notificar por e-mail'
  UNION ALL SELECT 'printnode', 'api_key', '', 'secret', 'Chave PrintNode (não versionar)'
  UNION ALL SELECT 'envio_documentos', 'pdf_anexar_email', '1', 'bool', 'Anexar PDF no envio'
) v
WHERE e.cnpj = '40424076000169'
  AND NOT EXISTS (
    SELECT 1 FROM parametros_sistema p
    WHERE p.empresa_id = e.id AND p.modulo = v.modulo AND p.chave = v.chave
  );

-- ---------------------------------------------------------------------------
-- Token API (substitui Token API Olist — hash, não plaintext)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS api_tokens (
  id BIGINT NOT NULL AUTO_INCREMENT,
  empresa_id INT DEFAULT NULL,
  usuario_id INT DEFAULT NULL,
  nome VARCHAR(120) DEFAULT 'Token principal',
  token_prefixo VARCHAR(16) DEFAULT NULL,
  token_hash CHAR(64) NOT NULL,
  escopos VARCHAR(500) DEFAULT 'leitura,escrita',
  ativo TINYINT(1) DEFAULT 1,
  ultimo_uso_em DATETIME DEFAULT NULL,
  expira_em DATETIME DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  revogado_em DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_api_token_hash (token_hash),
  KEY idx_api_token_empresa (empresa_id),
  KEY idx_api_token_ativo (ativo),
  KEY idx_api_token_prefixo (token_prefixo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Webhooks outbound (substitui configuracoes_webhooks_empresa)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS webhooks (
  id BIGINT NOT NULL AUTO_INCREMENT,
  empresa_id INT DEFAULT NULL,
  nome VARCHAR(120) DEFAULT NULL,
  url VARCHAR(500) NOT NULL,
  secret VARCHAR(120) DEFAULT NULL,
  ativo TINYINT(1) DEFAULT 1,
  evento_vendas TINYINT(1) DEFAULT 0,
  evento_pedidos_enviados TINYINT(1) DEFAULT 0,
  evento_estoque TINYINT(1) DEFAULT 0,
  evento_notas_autorizadas TINYINT(1) DEFAULT 0,
  ultimo_status_http INT DEFAULT NULL,
  ultimo_envio_em DATETIME DEFAULT NULL,
  falhas_consecutivas INT DEFAULT 0,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_webhooks_empresa (empresa_id),
  KEY idx_webhooks_ativo (ativo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webhook_entregas (
  id BIGINT NOT NULL AUTO_INCREMENT,
  webhook_id BIGINT NOT NULL,
  evento VARCHAR(60) NOT NULL,
  payload_resumo VARCHAR(500) DEFAULT NULL,
  status_http INT DEFAULT NULL,
  sucesso TINYINT(1) DEFAULT 0,
  tentativa INT DEFAULT 1,
  erro TEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_wh_ent_webhook (webhook_id, criado_em),
  KEY idx_wh_ent_evento (evento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- migracao_lotes — auditoria cut-over (ranges tiny_id, status, tempos)
-- ---------------------------------------------------------------------------
CALL erp_add_column_if_missing('migracao_lotes', 'status',
  'ALTER TABLE migracao_lotes ADD COLUMN status VARCHAR(30) DEFAULT ''OK''');
CALL erp_add_column_if_missing('migracao_lotes', 'tiny_id_min',
  'ALTER TABLE migracao_lotes ADD COLUMN tiny_id_min BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('migracao_lotes', 'tiny_id_max',
  'ALTER TABLE migracao_lotes ADD COLUMN tiny_id_max BIGINT DEFAULT NULL');
CALL erp_add_column_if_missing('migracao_lotes', 'iniciado_em',
  'ALTER TABLE migracao_lotes ADD COLUMN iniciado_em DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('migracao_lotes', 'finalizado_em',
  'ALTER TABLE migracao_lotes ADD COLUMN finalizado_em DATETIME DEFAULT NULL');
CALL erp_add_column_if_missing('migracao_lotes', 'operador',
  'ALTER TABLE migracao_lotes ADD COLUMN operador VARCHAR(120) DEFAULT NULL');

CALL erp_create_index_if_missing('migracao_lotes', 'idx_migracao_status',
  'CREATE INDEX idx_migracao_status ON migracao_lotes (status)');

UPDATE migracao_lotes
SET status = COALESCE(status, 'OK'),
    finalizado_em = COALESCE(finalizado_em, criado_em)
WHERE status IS NULL OR finalizado_em IS NULL;

-- ---------------------------------------------------------------------------
-- Views de config / migração
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Lote
-- ---------------------------------------------------------------------------
INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
SELECT
  'P2-Onda6',
  'config_api',
  'V20261206__tiny_p6_config_api.sql',
  (SELECT COUNT(*) FROM parametros_sistema)
    + (SELECT COUNT(*) FROM usuario_empresas),
  0,
  'OK',
  CONCAT(
    'params=', (SELECT COUNT(*) FROM parametros_sistema),
    '; usuario_empresas=', (SELECT COUNT(*) FROM usuario_empresas),
    '; api_tokens=', (SELECT COUNT(*) FROM api_tokens),
    '; webhooks=', (SELECT COUNT(*) FROM webhooks),
    '; usuarios=', (SELECT COUNT(*) FROM usuarios)
  ),
  NOW(),
  NOW()
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'P2-Onda6' AND entidade = 'config_api'
    AND arquivo = 'V20261206__tiny_p6_config_api.sql'
);

DROP PROCEDURE IF EXISTS erp_add_column_if_missing;
DROP PROCEDURE IF EXISTS erp_create_index_if_missing;

SET FOREIGN_KEY_CHECKS = @OLD_FK_CHECKS;
