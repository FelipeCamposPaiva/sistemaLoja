-- Espelha tiny_id de clientes → contatos (um contato por tiny_id)
DROP TEMPORARY TABLE IF EXISTS tmp_contato_tiny;
CREATE TEMPORARY TABLE tmp_contato_tiny AS
SELECT c.id AS contato_id, cl.tiny_id
FROM contatos c
JOIN clientes cl
  ON (
    (
      c.cpf_cnpj IS NOT NULL AND cl.cpf_cnpj IS NOT NULL
      AND REPLACE(REPLACE(REPLACE(IFNULL(c.cpf_cnpj,''), '.', ''), '-', ''), '/', '')
        = REPLACE(REPLACE(REPLACE(IFNULL(cl.cpf_cnpj,''), '.', ''), '-', ''), '/', '')
      AND REPLACE(REPLACE(REPLACE(IFNULL(c.cpf_cnpj,''), '.', ''), '-', ''), '/', '') <> ''
    )
    OR (
      NULLIF(TRIM(c.nome), '') IS NOT NULL
      AND LOWER(TRIM(c.nome)) = LOWER(TRIM(cl.nome))
    )
  )
WHERE c.tiny_id IS NULL
  AND cl.tiny_id IS NOT NULL;

-- Mantém o menor contato_id por tiny_id
DELETE t1 FROM tmp_contato_tiny t1
INNER JOIN tmp_contato_tiny t2
  ON t1.tiny_id = t2.tiny_id AND t1.contato_id > t2.contato_id;

-- Não sobrescreve tiny_id já usado
DELETE t FROM tmp_contato_tiny t
WHERE EXISTS (
  SELECT 1 FROM contatos c WHERE c.tiny_id = t.tiny_id
);

UPDATE contatos c
JOIN tmp_contato_tiny t ON t.contato_id = c.id
SET c.tiny_id = t.tiny_id
WHERE c.tiny_id IS NULL;

DROP TEMPORARY TABLE IF EXISTS tmp_contato_tiny;

INSERT INTO migracao_lotes (onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, iniciado_em, finalizado_em)
SELECT
  'CUTOVER',
  'bling_planilhas',
  'ops/import-bling-planilhas.py',
  (SELECT COUNT(*) FROM produtos),
  0,
  'OK',
  CONCAT(
    'contatos=', (SELECT COUNT(*) FROM contatos),
    ';contatos_tiny=', (SELECT COUNT(*) FROM contatos WHERE tiny_id IS NOT NULL),
    ';produtos=', (SELECT COUNT(*) FROM produtos),
    ';pedidos=', (SELECT COUNT(*) FROM pedidos_venda),
    ';caixa=', (SELECT COUNT(*) FROM caixa)
  ),
  NOW(),
  NOW()
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_lotes
  WHERE onda = 'CUTOVER' AND entidade = 'bling_planilhas'
    AND DATE(criado_em) = CURDATE()
);

SELECT 'contatos' AS t, COUNT(*) AS n FROM contatos
UNION ALL SELECT 'contatos_tiny', COUNT(*) FROM contatos WHERE tiny_id IS NOT NULL
UNION ALL SELECT 'clientes_tiny', COUNT(*) FROM clientes WHERE tiny_id IS NOT NULL;
