package com.temdetudo.erp.config;

import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Component
public class MaquinaSchema {

    private final DataSource dataSource;

    public MaquinaSchema(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @PostConstruct
    void alinhar() {
        try (Connection conexao = dataSource.getConnection(); Statement stmt = conexao.createStatement()) {
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS maquinas (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      nome VARCHAR(180) NOT NULL,
                      detalhe VARCHAR(500) DEFAULT NULL,
                      tipo VARCHAR(80) DEFAULT NULL,
                      modelo VARCHAR(120) DEFAULT NULL,
                      marca VARCHAR(120) DEFAULT NULL,
                      localizacao VARCHAR(120) DEFAULT NULL,
                      status VARCHAR(20) DEFAULT 'operacao',
                      prox_manutencao DATE DEFAULT NULL,
                      horas_uso INT DEFAULT 0,
                      bem_id BIGINT DEFAULT NULL,
                      numero_serie VARCHAR(80) DEFAULT NULL,
                      valor_compra DECIMAL(12,2) DEFAULT 0,
                      data_compra DATE DEFAULT NULL,
                      fornecedor VARCHAR(180) DEFAULT NULL,
                      fornecedor_id BIGINT DEFAULT NULL,
                      nota_entrada_id BIGINT DEFAULT NULL,
                      nota_fiscal VARCHAR(40) DEFAULT NULL,
                      garantia_ate DATE DEFAULT NULL,
                      previsao_retorno DATE DEFAULT NULL,
                      ultima_utilizacao DATETIME DEFAULT NULL,
                      energia_kwh DECIMAL(10,2) DEFAULT 0,
                      energia_valor DECIMAL(12,2) DEFAULT 0,
                      material_media DECIMAL(10,3) DEFAULT 0,
                      material_unidade VARCHAR(10) DEFAULT NULL,
                      material_valor DECIMAL(12,2) DEFAULT 0,
                      observacao TEXT,
                      codigo_publico VARCHAR(40) DEFAULT NULL,
                      PRIMARY KEY (id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            adicionar(conexao, stmt, "maquinas", "numero_serie", "ALTER TABLE maquinas ADD COLUMN numero_serie VARCHAR(80) DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "valor_compra", "ALTER TABLE maquinas ADD COLUMN valor_compra DECIMAL(12,2) DEFAULT 0");
            adicionar(conexao, stmt, "maquinas", "data_compra", "ALTER TABLE maquinas ADD COLUMN data_compra DATE DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "fornecedor", "ALTER TABLE maquinas ADD COLUMN fornecedor VARCHAR(180) DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "fornecedor_id", "ALTER TABLE maquinas ADD COLUMN fornecedor_id BIGINT DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "nota_entrada_id", "ALTER TABLE maquinas ADD COLUMN nota_entrada_id BIGINT DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "nota_fiscal", "ALTER TABLE maquinas ADD COLUMN nota_fiscal VARCHAR(40) DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "garantia_ate", "ALTER TABLE maquinas ADD COLUMN garantia_ate DATE DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "previsao_retorno", "ALTER TABLE maquinas ADD COLUMN previsao_retorno DATE DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "ultima_utilizacao", "ALTER TABLE maquinas ADD COLUMN ultima_utilizacao DATETIME DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "energia_kwh", "ALTER TABLE maquinas ADD COLUMN energia_kwh DECIMAL(10,2) DEFAULT 0");
            adicionar(conexao, stmt, "maquinas", "energia_valor", "ALTER TABLE maquinas ADD COLUMN energia_valor DECIMAL(12,2) DEFAULT 0");
            adicionar(conexao, stmt, "maquinas", "material_media", "ALTER TABLE maquinas ADD COLUMN material_media DECIMAL(10,3) DEFAULT 0");
            adicionar(conexao, stmt, "maquinas", "material_unidade", "ALTER TABLE maquinas ADD COLUMN material_unidade VARCHAR(10) DEFAULT NULL");
            adicionar(conexao, stmt, "maquinas", "material_valor", "ALTER TABLE maquinas ADD COLUMN material_valor DECIMAL(12,2) DEFAULT 0");
            adicionar(conexao, stmt, "maquinas", "observacao", "ALTER TABLE maquinas ADD COLUMN observacao TEXT");
            adicionar(conexao, stmt, "maquinas", "codigo_publico", "ALTER TABLE maquinas ADD COLUMN codigo_publico VARCHAR(40) DEFAULT NULL");
            try {
                stmt.execute("ALTER TABLE maquinas MODIFY detalhe VARCHAR(500) NULL");
                stmt.execute("ALTER TABLE maquinas MODIFY tipo VARCHAR(80) NULL");
            } catch (Exception ignored) {
                /* coluna ainda no tamanho antigo */
            }
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS maquina_fotos (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      maquina_id BIGINT NOT NULL,
                      arquivo VARCHAR(500) DEFAULT NULL,
                      legenda VARCHAR(180) DEFAULT NULL,
                      ordem INT DEFAULT 0,
                      PRIMARY KEY (id),
                      KEY maquina_id (maquina_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS maquina_consumiveis (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      maquina_id BIGINT NOT NULL,
                      nome VARCHAR(120) DEFAULT NULL,
                      atual DECIMAL(12,3) DEFAULT 0,
                      capacidade DECIMAL(12,3) DEFAULT 0,
                      unidade VARCHAR(10) DEFAULT NULL,
                      cor VARCHAR(20) DEFAULT NULL,
                      PRIMARY KEY (id),
                      KEY maquina_id (maquina_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS maquina_manutencoes (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      maquina_id BIGINT NOT NULL,
                      data DATE DEFAULT NULL,
                      tipo VARCHAR(40) DEFAULT NULL,
                      descricao TEXT,
                      responsavel VARCHAR(120) DEFAULT NULL,
                      custo DECIMAL(12,2) DEFAULT 0,
                      status VARCHAR(30) DEFAULT NULL,
                      previsao_retorno DATE DEFAULT NULL,
                      peca VARCHAR(180) DEFAULT NULL,
                      PRIMARY KEY (id),
                      KEY maquina_id (maquina_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS maquina_manutencao_fotos (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      manutencao_id BIGINT NOT NULL,
                      arquivo VARCHAR(500) DEFAULT NULL,
                      PRIMARY KEY (id),
                      KEY manutencao_id (manutencao_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS maquina_documentos (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      maquina_id BIGINT NOT NULL,
                      nome VARCHAR(180) DEFAULT NULL,
                      arquivo VARCHAR(500) DEFAULT NULL,
                      tipo VARCHAR(40) DEFAULT NULL,
                      PRIMARY KEY (id),
                      KEY maquina_id (maquina_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS maquina_checklist (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      maquina_id BIGINT NOT NULL,
                      titulo VARCHAR(180) NOT NULL,
                      periodicidade VARCHAR(20) NOT NULL,
                      ordem INT DEFAULT 0,
                      ultima_execucao DATE DEFAULT NULL,
                      responsavel VARCHAR(120) DEFAULT NULL,
                      PRIMARY KEY (id),
                      KEY maquina_id (maquina_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            garantirCodigos(conexao);
            try {
                stmt.execute("CREATE UNIQUE INDEX uk_maquinas_codigo ON maquinas (codigo_publico)");
            } catch (Exception ignored) {
                /* índice já existe */
            }
            if (!DadosApagados.marcado(conexao)) {
                if (soAmostra(conexao)) {
                    System.out.println("[maquinas] amostra de demonstracao encontrada; carregando inventario real");
                    limparCatalogo(conexao);
                }
                try (ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM maquinas")) {
                    if (rs.next() && rs.getLong(1) == 0) {
                        semear(conexao);
                        System.out.println("[maquinas] inventario real gravado: 17 registros");
                    }
                }
                completarDemo(conexao);
            }
        } catch (Exception ex) {
            System.out.println("[maquinas] schema: " + ex.getMessage());
        }
    }

    private boolean soAmostra(Connection conexao) throws Exception {
        Set<String> amostra = Set.of(
                "Epson WorkForce 5710",
                "Epson L3150",
                "Epson L1800",
                "Plotter T3150",
                "Creality MAGE S 14K",
                "Sonic Touch 33W",
                "Prensa Térmica",
                "Guilhotina"
        );
        int total = 0;
        try (Statement st = conexao.createStatement();
             ResultSet rs = st.executeQuery("SELECT nome FROM maquinas")) {
            while (rs.next()) {
                total++;
                if (!amostra.contains(rs.getString(1))) {
                    return false;
                }
            }
        }
        return total > 0;
    }

    private void limparCatalogo(Connection conexao) throws Exception {
        try (Statement st = conexao.createStatement()) {
            st.execute("DELETE FROM maquina_manutencao_fotos");
            st.execute("DELETE FROM maquina_manutencoes");
            st.execute("DELETE FROM maquina_consumiveis");
            st.execute("DELETE FROM maquina_fotos");
            st.execute("DELETE FROM maquina_documentos");
            st.execute("DELETE FROM maquina_checklist");
            st.execute("DELETE FROM maquinas");
        }
    }

    private void semear(Connection conexao) throws Exception {
        String sql = """
                INSERT INTO maquinas
                (id, nome, detalhe, tipo, modelo, marca, localizacao, status, horas_uso, observacao)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'inativa', NULL, ?)
                """;
        Object[][] linhas = inventarioReal();
        try (PreparedStatement ps = conexao.prepareStatement(sql)) {
            for (Object[] linha : linhas) {
                for (int i = 0; i < linha.length; i++) {
                    ps.setObject(i + 1, linha[i]);
                }
                ps.addBatch();
            }
            ps.executeBatch();
        }
        try (Statement st = conexao.createStatement()) {
            st.execute("ALTER TABLE maquinas AUTO_INCREMENT = 638291521");
        }
    }

    /** Inventário da planilha maquinas_preenchida_com_dados_reais.xlsx. Horas e manutenção ficam em branco. */
    private Object[][] inventarioReal() {
        return new Object[][] {
                linha(638291504L,
                        "Impressora 3D de resina Creality HALOT-MAGE S 14K",
                        "Impressora 3D de resina", "Impressora 3D", "HALOT-MAGE S 14K", "Creality", "Produção (STG)",
                        "Tecnologia MSLA/LCD monocromático 14K; volume de impressão 223 × 126 × 230 mm; resina UV de 405 nm.",
                        "https://crealitybrasil.com.br/products/impressora-3d-creality-halot-mage-s-velocidade-maxima-150mm-s-usb-ethernet-bivolt",
                        "Confirmar localização e status atual; preencher horas de uso e próxima manutenção com dados internos. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291505L,
                        "Impressora fotográfica Epson EcoTank L1800",
                        "Impressora fotográfica tanque de tinta", "Impressora fotográfica", "L1800", "Epson", "Produção (AL)",
                        "Impressão em 6 cores; resolução otimizada de até 5760 × 1440 dpi; impressão sem bordas até A3+.",
                        "https://epson.com.br/Para-casa/Impressoras/Impressoras-de-fotos/Impressora-Epson-EcoTank%C2%AE-L1800/p/C11CD82302",
                        "Confirmar status atual; preencher horas de uso e próxima manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291506L,
                        "Impressora multifuncional Epson EcoTank L3150",
                        "Multifuncional tanque de tinta", "Impressora", "L3150", "Epson", "Produção (STG)",
                        "Imprime, copia e digitaliza; Wi-Fi e Wi-Fi Direct; resolução otimizada de até 5760 × 1440 dpi.",
                        "https://epson.com.br/Para-casa/Impressoras/Impressoras-jato-de-tinta/Impressora-Multifuncional-EcoTank-L3150/p/C11CG86302",
                        "Confirmar status atual; preencher horas de uso e próxima manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291507L,
                        "Impressora multifuncional Epson WorkForce Pro WF-C5710",
                        "Multifuncional jato de tinta corporativa", "Impressora", "WF-C5710", "Epson", "Produção (AL)",
                        "Impressão colorida; resolução otimizada de até 4800 × 1200 dpi; impressão duplex; linha WorkForce Pro.",
                        "https://epson.com.br/Para-empresas/Impressoras/Impressoras-a-Jato-de-Tinta/Impressora-Multifuncional-WorkForce-Pro-WF-C5710/p/C11CG03301",
                        "Confirmar status atual; preencher horas de uso e próxima manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291508L,
                        "Guilhotina manual — corte informado de 300 mm",
                        "Guilhotina de papel", "Corte", "Capacidade informada: 15 folhas; base 255 × 295 mm", null, "Produção (AL)",
                        "Descrição baseada apenas nos dados do cadastro original: corte de 300 mm, capacidade declarada de 15 folhas e base 255 × 295 mm.",
                        null,
                        "Confirmar marca, modelo exato e especificações na etiqueta/manual; confirmar status e manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291509L,
                        "Plotter Epson SureColor T3170 com sistema bulk ink",
                        "Plotter de impressão de grande formato", "Plotter", "SureColor T3170", "Epson", "Produção (AL)",
                        "Impressão de grande formato até 24 polegadas (aprox. 61 cm); resolução máxima de até 2400 × 1200 dpi; indicada para desenhos e pôsteres.",
                        "https://epson.com.br/Para-empresas/Impressoras/Impressoras-de-Grande-Formato/Impressora-Wireless-SureColor-T3170/p/SCT3170SR",
                        "Modelo corrigido para T3170 conforme o nome do equipamento; confirmar instalação do sistema bulk ink e status atual. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291510L,
                        "Prensa térmica plana 38 × 38 cm",
                        "Prensa térmica", "Prensa", "Área/plato informado: 38 × 38 cm", null, "Produção (AL)",
                        "Área de prensagem indicada no cadastro: 38 × 38 cm; demais especificações dependem da etiqueta/manual do equipamento.",
                        null,
                        "Confirmar marca, modelo, tensão e faixa de temperatura; preencher manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291511L,
                        "Máquina de corte e gravação a laser SCULPFUN S30 Ultra 33W",
                        "Gravadora e cortadora a laser de diodo", "Laser", "S30 Ultra 33W", "SCULPFUN", "Produção (STG)",
                        "Potência óptica do laser de 33 W; área de trabalho padrão de 590 × 595 mm; comprimento de onda 455 ± 5 nm.",
                        "https://eu.sculpfun.com/pt/products/sculpfun-s30-ultra-33w-gravura-e-maquina-de-corte",
                        "Modelo corrigido a partir do nome do equipamento; confirmar status atual e manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291512L,
                        "Impressora multifuncional Epson WorkForce Pro WF-C5810",
                        "Multifuncional jato de tinta corporativa", "Impressora", "WF-C5810", "Epson", null,
                        "Tecnologia PrecisionCore Heat-Free; impressão colorida; até 25 páginas ISO/min em preto e em cores, conforme especificação do fabricante.",
                        "https://epson.com.br/Para-empresas/Impressoras/Impressoras-a-Jato-de-Tinta/Impressora-WorkForce-Pro-WF-C5810/p/C11CK24301",
                        "Localização não informada no cadastro; confirmar status, horas de uso e manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291513L,
                        "Impressora multifuncional Epson EcoTank L3150",
                        "Multifuncional tanque de tinta", "Impressora", "L3150", "Epson", null,
                        "Imprime, copia e digitaliza; Wi-Fi e Wi-Fi Direct; resolução otimizada de até 5760 × 1440 dpi.",
                        "https://epson.com.br/Para-casa/Impressoras/Impressoras-jato-de-tinta/Impressora-Multifuncional-EcoTank-L3150/p/C11CG86302",
                        "Cadastro duplicado do modelo L3150; confirmar se é outro equipamento físico; localização, status e manutenção pendentes. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291514L,
                        "Impressora multifuncional Epson EcoTank L3150",
                        "Multifuncional tanque de tinta", "Impressora", "L3150", "Epson", null,
                        "Imprime, copia e digitaliza; Wi-Fi e Wi-Fi Direct; resolução otimizada de até 5760 × 1440 dpi.",
                        "https://epson.com.br/Para-casa/Impressoras/Impressoras-jato-de-tinta/Impressora-Multifuncional-EcoTank-L3150/p/C11CG86302",
                        "Cadastro duplicado do modelo L3150; confirmar se é outro equipamento físico; localização, status e manutenção pendentes. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291515L,
                        "Impressora multifuncional Canon MegaTank G3110",
                        "Multifuncional tanque de tinta", "Impressora", "G3110", "Canon", null,
                        "Imprime, copia, digitaliza e possui conexão Wi-Fi; resolução de impressão colorida de até 4800 × 1200 dpi.",
                        "https://www.canon.com.br/para-voce/impressoras-e-multifuncionais/serie-mega-tank/megatank-g3110",
                        "Localização não informada no cadastro; confirmar status, horas de uso e manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291516L,
                        "Impressora multifuncional Epson EcoTank L3250",
                        "Multifuncional tanque de tinta", "Impressora", "L3250", "Epson", null,
                        "Imprime, copia e digitaliza; USB, Wi-Fi e Wi-Fi Direct; resolução de impressão de até 5760 × 1440 dpi.",
                        "https://epson.com.br/Para-casa/Impressoras/Impressoras-jato-de-tinta/Impressora-Multifuncional-3-em-1-Epson-EcoTank-L3250/p/C11CJ67303",
                        "Localização não informada no cadastro; confirmar status, horas de uso e manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291517L,
                        "Plotter de recorte Silhouette Cameo 3",
                        "Plotter de recorte", "Corte", "Cameo 3", "Silhouette", null,
                        "Equipamento de recorte eletrônico para materiais compatíveis; confirmar largura útil e acessórios na etiqueta/manual da unidade.",
                        null,
                        "Localização não informada no cadastro; confirmar status, horas de uso e manutenção. Status registrado no arquivo original como Inativa; confirmar se continua assim."),
                linha(638291518L,
                        "Cadastro sem nome",
                        "Registro 638291518 — identificar o equipamento", "Outro", null, null, null,
                        null, null,
                        "Cadastro sem nome da máquina: identificar o equipamento fisicamente antes de preencher marca, modelo, localização, horas e manutenção. Status veio como Inativa no arquivo original; confirmar."),
                linha(638291519L,
                        "Cadastro sem nome",
                        "Registro 638291519 — identificar o equipamento", "Outro", null, null, null,
                        null, null,
                        "Cadastro sem nome da máquina: identificar o equipamento fisicamente antes de preencher marca, modelo, localização, horas e manutenção. Status veio como Inativa no arquivo original; confirmar."),
                linha(638291520L,
                        "Cadastro sem nome",
                        "Registro 638291520 — identificar o equipamento", "Outro", null, null, null,
                        null, null,
                        "Cadastro sem nome da máquina: identificar o equipamento fisicamente antes de preencher marca, modelo, localização, horas e manutenção. Status veio como Inativa no arquivo original; confirmar.")
        };
    }

    private Object[] linha(Long id, String nome, String detalhe, String tipo, String modelo, String marca, String localizacao, String especificacao, String fonte, String pendencia) {
        StringBuilder obs = new StringBuilder();
        if (especificacao != null && !especificacao.isBlank()) {
            obs.append(especificacao);
        }
        if (fonte != null && !fonte.isBlank()) {
            if (!obs.isEmpty()) {
                obs.append("\n");
            }
            obs.append("Fonte: ").append(fonte);
        }
        if (pendencia != null && !pendencia.isBlank()) {
            if (!obs.isEmpty()) {
                obs.append("\n");
            }
            obs.append(pendencia);
        }
        return new Object[] {id, nome, detalhe, tipo, modelo, marca, localizacao, obs.isEmpty() ? null : obs.toString()};
    }

    private void completarDemo(Connection conexao) throws Exception {
        Long id = null;
        try (PreparedStatement ps = conexao.prepareStatement(
                "SELECT id FROM maquinas WHERE nome = 'Creality MAGE S 14K' AND (numero_serie IS NULL OR numero_serie = '') LIMIT 1")) {
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    id = rs.getLong(1);
                }
            }
        }
        if (id == null) {
            return;
        }
        boolean auto = conexao.getAutoCommit();
        conexao.setAutoCommit(false);
        try {
        try (PreparedStatement ps = conexao.prepareStatement("""
                UPDATE maquinas SET
                  detalhe = ?,
                  numero_serie = ?,
                  valor_compra = ?,
                  data_compra = ?,
                  fornecedor = ?,
                  nota_fiscal = ?,
                  garantia_ate = ?,
                  previsao_retorno = ?,
                  ultima_utilizacao = ?,
                  energia_kwh = ?,
                  energia_valor = ?,
                  material_media = ?,
                  material_unidade = ?,
                  material_valor = ?,
                  prox_manutencao = ?
                WHERE id = ?
                """)) {
            ps.setString(1, "Impressora 3D de alta resolução para produção de personalizados e protótipos.");
            ps.setString(2, "CR-MAGE14K-001");
            ps.setBigDecimal(3, new java.math.BigDecimal("2850.00"));
            ps.setDate(4, java.sql.Date.valueOf("2025-08-15"));
            ps.setString(5, "CREALITY BRASIL");
            ps.setString(6, "NF-001234");
            ps.setDate(7, java.sql.Date.valueOf("2026-08-15"));
            ps.setDate(8, java.sql.Date.valueOf("2026-10-10"));
            ps.setTimestamp(9, java.sql.Timestamp.valueOf("2026-10-02 14:32:00"));
            ps.setBigDecimal(10, new java.math.BigDecimal("48.50"));
            ps.setBigDecimal(11, new java.math.BigDecimal("36.40"));
            ps.setBigDecimal(12, new java.math.BigDecimal("1.800"));
            ps.setString(13, "kg");
            ps.setBigDecimal(14, new java.math.BigDecimal("142.00"));
            ps.setDate(15, java.sql.Date.valueOf("2026-11-15"));
            ps.setLong(16, id);
            ps.executeUpdate();
        }
        try (PreparedStatement ps = conexao.prepareStatement(
                "INSERT INTO maquina_consumiveis (maquina_id, nome, atual, capacidade, unidade, cor) VALUES (?, ?, ?, ?, ?, ?)")) {
            Object[][] linhas = {
                    {id, "Resina 14K Cinza", new java.math.BigDecimal("680"), new java.math.BigDecimal("1000"), "ml", "#6b7280"},
                    {id, "Resina 14K Preta", new java.math.BigDecimal("320"), new java.math.BigDecimal("1000"), "ml", "#111827"}
            };
            for (Object[] linha : linhas) {
                for (int i = 0; i < linha.length; i++) {
                    ps.setObject(i + 1, linha[i]);
                }
                ps.addBatch();
            }
            ps.executeBatch();
        }
        try (PreparedStatement ps = conexao.prepareStatement("""
                INSERT INTO maquina_manutencoes
                (maquina_id, data, tipo, descricao, responsavel, custo, status, previsao_retorno, peca)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """)) {
            Object[][] linhas = {
                    {id, java.sql.Date.valueOf("2026-09-28"), "Corretiva", "Troca do filme FEP e nivelamento da mesa.", "Produção", new java.math.BigDecimal("180.00"), "Em andamento", java.sql.Date.valueOf("2026-10-10"), "Filme FEP"},
                    {id, java.sql.Date.valueOf("2026-08-12"), "Preventiva", "Limpeza do tanque e do filtro de resina.", "Produção", new java.math.BigDecimal("0.00"), "Concluída", null, ""},
                    {id, java.sql.Date.valueOf("2026-06-02"), "Troca de peça", "Substituição do LCD 14K.", "Assistência", new java.math.BigDecimal("640.00"), "Concluída", null, "LCD 14K"},
                    {id, java.sql.Date.valueOf("2026-04-18"), "Preventiva", "Calibração do eixo Z.", "Produção", new java.math.BigDecimal("0.00"), "Concluída", null, ""},
                    {id, java.sql.Date.valueOf("2026-02-03"), "Corretiva", "Substituição da fonte.", "Assistência", new java.math.BigDecimal("210.00"), "Concluída", null, "Fonte"}
            };
            for (Object[] linha : linhas) {
                for (int i = 0; i < linha.length; i++) {
                    ps.setObject(i + 1, linha[i]);
                }
                ps.addBatch();
            }
            ps.executeBatch();
        }
            conexao.commit();
        } catch (Exception ex) {
            conexao.rollback();
            throw ex;
        } finally {
            conexao.setAutoCommit(auto);
        }
    }

    private void garantirCodigos(Connection conexao) throws Exception {
        List<Long> semCodigo = new ArrayList<>();
        try (Statement stmt = conexao.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT id FROM maquinas WHERE codigo_publico IS NULL OR codigo_publico = ''")) {
            while (rs.next()) {
                semCodigo.add(rs.getLong(1));
            }
        }
        for (Long id : semCodigo) {
            String codigo = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            try (PreparedStatement ps = conexao.prepareStatement("UPDATE maquinas SET codigo_publico = ? WHERE id = ?")) {
                ps.setString(1, codigo);
                ps.setLong(2, id);
                ps.executeUpdate();
            }
        }
    }

    private void adicionar(Connection conexao, Statement stmt, String tabela, String coluna, String sql) {
        try {
            if (existe(conexao, tabela, coluna)) {
                return;
            }
            stmt.execute(sql);
        } catch (Exception ignored) {
            /* coluna já existe */
        }
    }

    private boolean existe(Connection conexao, String tabela, String coluna) {
        String sql = "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?";
        try (PreparedStatement ps = conexao.prepareStatement(sql)) {
            ps.setString(1, tabela);
            ps.setString(2, coluna);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        } catch (Exception ignored) {
            return false;
        }
    }
}
