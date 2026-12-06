ALTER TABLE produtos ADD COLUMN origem_id BIGINT NULL;
CREATE UNIQUE INDEX uk_produtos_origem_id ON produtos (origem_id);
