package com.temdetudo.erp.config;

import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;

@Component
public class CaixaSchema {

    private static final String[] CONTAS_PADRAO = {
            "Caixa",
            "Adam - Banco do Brasil",
            "Adeline - Caixa Econômica",
            "Adeline - NuBank",
            "Adeline - Santander",
            "Caixa Econômica Federal",
            "Felipe - NuBank",
            "Felipe - PicPay",
            "Internet Banking Inter",
            "Mercado Pago - Felipe",
            "Mercado Pago Instituição de Pagamento Ltda",
            "Nu Pagamentos S.A. - Instituição de Pagamentos",
            "NuBank - STG",
            "Olist Conta Digital",
            "PagSeguro - STG",
            "PagSeguro Internet Instituição de Pagamento S/A",
            "Sicoob - STG",
            "Sicoob Credirochas - Cooperativa de Credito CrediR"
    };

    private final DataSource dataSource;

    public CaixaSchema(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @PostConstruct
    void alinhar() {
        try (Connection conexao = dataSource.getConnection(); Statement stmt = conexao.createStatement()) {
            adicionar(conexao, stmt, "competencia", "ALTER TABLE caixa ADD COLUMN competencia DATE NULL");
            adicionar(conexao, stmt, "cliente_id", "ALTER TABLE caixa ADD COLUMN cliente_id INT NULL");
            adicionar(conexao, stmt, "cliente_nome", "ALTER TABLE caixa ADD COLUMN cliente_nome VARCHAR(180) NULL");
            adicionar(conexao, stmt, "marcadores", "ALTER TABLE caixa ADD COLUMN marcadores VARCHAR(255) NULL");
            adicionar(conexao, stmt, "conta", "ALTER TABLE caixa ADD COLUMN conta VARCHAR(80) NULL");
            adicionar(conexao, stmt, "forma_pagamento", "ALTER TABLE caixa ADD COLUMN forma_pagamento VARCHAR(40) NULL");
            adicionar(conexao, stmt, "anexos", "ALTER TABLE caixa ADD COLUMN anexos LONGTEXT NULL");
            adicionar(conexao, stmt, "saldo_informado", "ALTER TABLE caixa ADD COLUMN saldo_informado DECIMAL(15,2) NULL");
            stmt.execute("UPDATE caixa SET conta='Caixa' WHERE conta IS NULL OR conta=''");
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS caixa_contas (
                      id INT NOT NULL AUTO_INCREMENT,
                      nome VARCHAR(80) NOT NULL,
                      ativo TINYINT(1) DEFAULT 1,
                      PRIMARY KEY (id),
                      UNIQUE KEY uk_caixa_conta_nome (nome)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                    """);
            for (String nome : CONTAS_PADRAO) {
                stmt.execute("INSERT IGNORE INTO caixa_contas (nome, ativo) VALUES ('" + nome.replace("'", "''") + "', 1)");
            }
            stmt.execute("""
                    INSERT IGNORE INTO caixa_contas (nome, ativo)
                    SELECT DISTINCT TRIM(conta), 1
                    FROM caixa
                    WHERE conta IS NOT NULL AND TRIM(conta) <> ''
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS caixa_fechamento (
                      id INT NOT NULL,
                      data_fechamento DATE NULL,
                      atualizado_em DATETIME NULL,
                      PRIMARY KEY (id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                    """);
            stmt.execute("INSERT IGNORE INTO caixa_fechamento (id, data_fechamento) VALUES (1, NULL)");
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS caixa_bloqueios (
                      id INT NOT NULL AUTO_INCREMENT,
                      caixa_id BIGINT NULL,
                      data_movimento DATE NULL,
                      descricao VARCHAR(255) NULL,
                      motivo VARCHAR(180) NULL,
                      criado_em DATETIME NULL,
                      PRIMARY KEY (id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                    """);
        } catch (Exception ignored) {
            /* schema legado */
        }
    }

    private void adicionar(Connection conexao, Statement stmt, String coluna, String ddl) throws Exception {
        try (PreparedStatement ps = conexao.prepareStatement(
                "SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'caixa' AND column_name = ?"
        )) {
            ps.setString(1, coluna);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return;
                }
            }
        }
        stmt.execute(ddl);
    }
}
