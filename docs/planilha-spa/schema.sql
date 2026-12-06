-- Planilha Anual → MySQL (temdetudo_db)
-- Local / lab — não faz parte do schema.sql oficial do ERP.

CREATE TABLE IF NOT EXISTS planilha_anual_import (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  arquivo VARCHAR(255) NOT NULL,
  importado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  abas_json JSON NULL,
  observacao VARCHAR(500) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS planilha_copa_venda (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  import_id BIGINT NOT NULL,
  revendedor VARCHAR(120) NOT NULL,
  data_faturamento DATE NULL,
  cod_panini VARCHAR(64) NULL,
  descricao VARCHAR(500) NOT NULL,
  qtde DECIMAL(14,3) NULL,
  preco_un DECIMAL(14,4) NULL,
  preco_venda DECIMAL(14,4) NULL,
  total_custo DECIMAL(14,2) NULL,
  total_vendido DECIMAL(14,2) NULL,
  INDEX idx_copa_import (import_id),
  INDEX idx_copa_rev (revendedor),
  INDEX idx_copa_cod (cod_panini),
  CONSTRAINT fk_copa_import FOREIGN KEY (import_id) REFERENCES planilha_anual_import(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS planilha_copa_resumo (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  import_id BIGINT NOT NULL,
  descricao VARCHAR(500) NOT NULL,
  qtde DECIMAL(14,3) NULL,
  preco_un DECIMAL(14,4) NULL,
  preco_venda DECIMAL(14,4) NULL,
  total_custo DECIMAL(14,2) NULL,
  total_vendido DECIMAL(14,2) NULL,
  INDEX idx_copa_res_import (import_id),
  CONSTRAINT fk_copa_res_import FOREIGN KEY (import_id) REFERENCES planilha_anual_import(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS planilha_cartao_limite (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  import_id BIGINT NOT NULL,
  conta VARCHAR(160) NOT NULL,
  codigo_extra VARCHAR(40) NULL,
  limite DECIMAL(14,2) NULL,
  limite_investido DECIMAL(14,2) NULL,
  limite_disponivel DECIMAL(14,2) NULL,
  limite_em_uso DECIMAL(14,2) NULL,
  proxima_fatura DECIMAL(14,2) NULL,
  fatura_futura DECIMAL(14,2) NULL,
  data_vencimento DATE NULL,
  valor_extra DECIMAL(14,2) NULL,
  INDEX idx_cartao_import (import_id),
  INDEX idx_cartao_conta (conta),
  CONSTRAINT fk_cartao_import FOREIGN KEY (import_id) REFERENCES planilha_anual_import(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS planilha_fluxo_item (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  import_id BIGINT NOT NULL,
  competencia VARCHAR(40) NOT NULL,
  semana VARCHAR(40) NULL,
  descricao VARCHAR(255) NOT NULL,
  dia DATE NULL,
  valor DECIMAL(14,2) NULL,
  INDEX idx_fluxo_import (import_id),
  INDEX idx_fluxo_comp (competencia),
  INDEX idx_fluxo_dia (dia),
  CONSTRAINT fk_fluxo_import FOREIGN KEY (import_id) REFERENCES planilha_anual_import(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS planilha_faturamento_mes (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  import_id BIGINT NOT NULL,
  ano INT NOT NULL,
  mes VARCHAR(20) NOT NULL,
  mes_num TINYINT NULL,
  canal VARCHAR(80) NOT NULL,
  valor DECIMAL(14,2) NULL,
  INDEX idx_fat_import (import_id),
  INDEX idx_fat_ano (ano),
  CONSTRAINT fk_fat_import FOREIGN KEY (import_id) REFERENCES planilha_anual_import(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
