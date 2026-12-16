package com.temdetudo.erp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.annotation.PostConstruct;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class DocumentoErpService {

    private static final Logger LOG = LoggerFactory.getLogger(DocumentoErpService.class);
    private static final int MAX_PAYLOAD = 8_000_000;
    private static final Pattern CHAVE = Pattern.compile("[A-Za-z0-9_.:-]{1,80}");
    private static final Set<String> SEM_PROJECAO = Set.of(
            "erp-pedidos-venda-v1",
            "erp-contatos-v2",
            "erp-notas-entrada-v2",
            "erp-notas-entrada-v1",
            "erp-nfe-terceiros-v1",
            "erp-maquinas-v1"
    );

    private final DataSource dataSource;
    private final ObjectMapper json;

    public DocumentoErpService(DataSource dataSource, ObjectMapper json) {
        this.dataSource = dataSource;
        this.json = json;
    }

    @PostConstruct
    void criarTabelas() {
        try (Connection conexao = dataSource.getConnection(); Statement stmt = conexao.createStatement()) {
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS documento_erp (
                      chave VARCHAR(80) NOT NULL,
                      payload LONGTEXT NOT NULL,
                      atualizado_em TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                      PRIMARY KEY (chave)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS cadastro_registro (
                      id BIGINT NOT NULL AUTO_INCREMENT,
                      origem_chave VARCHAR(80) NOT NULL,
                      modulo VARCHAR(40) NOT NULL,
                      ref VARCHAR(120) NOT NULL,
                      codigo VARCHAR(80) DEFAULT NULL,
                      nome VARCHAR(255) DEFAULT NULL,
                      status VARCHAR(40) DEFAULT NULL,
                      pai_ref VARCHAR(120) DEFAULT NULL,
                      dados LONGTEXT,
                      PRIMARY KEY (id),
                      UNIQUE KEY uk_cadastro_origem_ref (origem_chave, modulo, ref),
                      KEY idx_cadastro_modulo (modulo),
                      KEY idx_cadastro_pai (modulo, pai_ref)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
        } catch (SQLException ex) {
            LOG.warn("Não foi possível preparar as tabelas de espelho do ERP: {}", ex.getMessage());
        }
    }

    public void salvar(String chave, String payload) {
        String id = validarChave(chave);
        if (payload == null) {
            throw new IllegalArgumentException("Conteúdo ausente.");
        }
        if (payload.length() > MAX_PAYLOAD) {
            throw new IllegalArgumentException("Cadastro maior do que o banco aceita neste envio.");
        }
        try (Connection conexao = dataSource.getConnection()) {
            boolean auto = conexao.getAutoCommit();
            conexao.setAutoCommit(false);
            try {
                gravarDocumento(conexao, id, payload);
                projetar(conexao, id, payload);
                conexao.commit();
                espelharCategoriasSePreciso(id, payload);
            } catch (Exception ex) {
                conexao.rollback();
                if (ex instanceof IllegalArgumentException ilegal) {
                    throw ilegal;
                }
                throw new IllegalStateException("Não foi possível gravar o cadastro no banco.");
            } finally {
                conexao.setAutoCommit(auto);
            }
        } catch (SQLException ex) {
            throw new IllegalStateException("Não foi possível gravar o cadastro no banco.");
        }
    }

    public List<Map<String, Object>> listar() {
        List<Map<String, Object>> saida = new ArrayList<>();
        try (Connection conexao = dataSource.getConnection();
             PreparedStatement ps = conexao.prepareStatement(
                     "SELECT chave, payload, atualizado_em FROM documento_erp ORDER BY chave");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Map<String, Object> linha = new LinkedHashMap<>();
                linha.put("chave", rs.getString("chave"));
                linha.put("payload", rs.getString("payload"));
                linha.put("atualizadoEm", rs.getTimestamp("atualizado_em"));
                saida.add(linha);
            }
        } catch (SQLException ex) {
            throw new IllegalStateException("Não foi possível ler os cadastros do banco.");
        }
        return saida;
    }

    public List<Map<String, Object>> registros(String modulo) {
        String filtro = modulo == null ? "" : modulo.trim();
        String sql = filtro.isEmpty()
                ? """
                SELECT origem_chave, modulo, ref, codigo, nome, status, pai_ref
                FROM cadastro_registro
                ORDER BY modulo, nome, ref
                """
                : """
                SELECT origem_chave, modulo, ref, codigo, nome, status, pai_ref
                FROM cadastro_registro
                WHERE modulo = ?
                ORDER BY nome, ref
                """;
        List<Map<String, Object>> saida = new ArrayList<>();
        try (Connection conexao = dataSource.getConnection();
             PreparedStatement ps = conexao.prepareStatement(sql)) {
            if (!filtro.isEmpty()) {
                ps.setString(1, cortar(filtro, 40));
            }
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> linha = new LinkedHashMap<>();
                    linha.put("origem", rs.getString("origem_chave"));
                    linha.put("modulo", rs.getString("modulo"));
                    linha.put("ref", rs.getString("ref"));
                    linha.put("codigo", rs.getString("codigo"));
                    linha.put("nome", rs.getString("nome"));
                    linha.put("status", rs.getString("status"));
                    linha.put("paiRef", rs.getString("pai_ref"));
                    saida.add(linha);
                }
            }
        } catch (SQLException ex) {
            throw new IllegalStateException("Não foi possível ler os registros do banco.");
        }
        return saida;
    }

    private void gravarDocumento(Connection conexao, String chave, String payload) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement("""
                INSERT INTO documento_erp (chave, payload)
                VALUES (?, ?)
                ON DUPLICATE KEY UPDATE payload = VALUES(payload), atualizado_em = CURRENT_TIMESTAMP
                """)) {
            ps.setString(1, chave);
            ps.setString(2, payload);
            ps.executeUpdate();
        }
    }

    private void projetar(Connection conexao, String chave, String payload) throws SQLException {
        try (PreparedStatement apagar = conexao.prepareStatement(
                "DELETE FROM cadastro_registro WHERE origem_chave = ?")) {
            apagar.setString(1, chave);
            apagar.executeUpdate();
        }
        if (SEM_PROJECAO.contains(chave)) {
            return;
        }
        JsonNode raiz;
        try {
            raiz = json.readTree(payload);
        } catch (Exception ex) {
            return;
        }
        if (raiz == null || raiz.isNull()) {
            return;
        }
        List<Linha> linhas = new ArrayList<>();
        coletar(moduloDe(chave), raiz, linhas);
        if (linhas.isEmpty()) {
            return;
        }
        try (PreparedStatement ps = conexao.prepareStatement("""
                INSERT INTO cadastro_registro
                  (origem_chave, modulo, ref, codigo, nome, status, pai_ref, dados)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """)) {
            for (Linha linha : linhas) {
                ps.setString(1, chave);
                ps.setString(2, linha.modulo);
                ps.setString(3, linha.ref);
                ps.setString(4, vazio(linha.codigo));
                ps.setString(5, vazio(linha.nome));
                ps.setString(6, vazio(linha.status));
                ps.setString(7, vazio(linha.pai));
                ps.setString(8, linha.dados);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private void espelharCategoriasSePreciso(String chave, String payload) {
        if (!"erp-categorias-produtos-v2".equals(chave)) {
            return;
        }
        JsonNode raiz;
        try {
            raiz = json.readTree(payload);
        } catch (Exception ex) {
            return;
        }
        if (raiz == null || !raiz.isArray()) {
            return;
        }
        try (Connection conexao = dataSource.getConnection()) {
            espelharCategorias(conexao, raiz);
        } catch (Exception ex) {
            LOG.warn("Categorias do catálogo não foram espelhadas na tabela categorias: {}", ex.getMessage());
        }
    }

    private void coletar(String modulo, JsonNode node, List<Linha> saida) {
        if (node == null || node.isNull()) {
            return;
        }
        if (node.isArray()) {
            Set<String> refs = new HashSet<>();
            int i = 0;
            for (JsonNode item : node) {
                if (item == null || !item.isObject()) {
                    i++;
                    continue;
                }
                String ref = cortar(primeiro(item, "id", "codigo", "chave", "sku"), 120);
                if (ref.isBlank()) {
                    ref = String.valueOf(i + 1);
                }
                if (!refs.add(ref)) {
                    ref = cortar(ref + "-" + i, 120);
                }
                saida.add(new Linha(
                        cortar(modulo, 40),
                        ref,
                        cortar(primeiro(item, "codigo", "sku"), 80),
                        cortar(primeiro(item, "nome", "descricao", "titulo", "email", "detalhe"), 255),
                        cortar(statusDe(item), 40),
                        cortar(primeiro(item, "paiId", "pai", "paiRef", "funcId"), 120),
                        dadosDe(item)
                ));
                i++;
            }
            return;
        }
        if (!node.isObject()) {
            return;
        }
        boolean temLista = false;
        Iterator<String> campos = node.fieldNames();
        while (campos.hasNext()) {
            String campo = campos.next();
            JsonNode filho = node.get(campo);
            if (filho != null && filho.isArray() && (filho.isEmpty() || filho.get(0).isObject())) {
                temLista = true;
                coletar(cortar(modulo + "-" + campo, 40), filho, saida);
            }
        }
        if (!temLista) {
            saida.add(new Linha(
                    cortar(modulo, 40),
                    "_",
                    "",
                    cortar(primeiro(node, "nome", "titulo", "descricao"), 255),
                    cortar(statusDe(node), 40),
                    "",
                    dadosDe(node)
            ));
        }
    }

    private void espelharCategorias(Connection conexao, JsonNode raiz) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement("""
                INSERT INTO categorias (nome, descricao, ativo)
                SELECT ?, ?, ?
                FROM DUAL
                WHERE ? <> ''
                  AND NOT EXISTS (SELECT 1 FROM categorias WHERE nome = ?)
                """)) {
            for (JsonNode item : raiz) {
                if (item == null || !item.isObject()) {
                    continue;
                }
                String nome = cortar(primeiro(item, "nome"), 100);
                if (nome.isBlank()) {
                    continue;
                }
                String descricao = cortar(primeiro(item, "descricao"), 255);
                boolean ativo = !item.has("ativo") || item.get("ativo").asBoolean(true);
                ps.setString(1, nome);
                ps.setString(2, descricao.isBlank() ? null : descricao);
                ps.setBoolean(3, ativo);
                ps.setString(4, nome);
                ps.setString(5, nome);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static String moduloDe(String chave) {
        String modulo = chave.startsWith("erp-") ? chave.substring(4) : chave;
        modulo = modulo.replaceFirst("-v\\d+$", "");
        return cortar(modulo, 40);
    }

    private static String validarChave(String chave) {
        String id = chave == null ? "" : chave.trim();
        if (!CHAVE.matcher(id).matches()) {
            throw new IllegalArgumentException("Identificador de cadastro inválido.");
        }
        return id;
    }

    private static String primeiro(JsonNode item, String... campos) {
        for (String campo : campos) {
            JsonNode valor = item.get(campo);
            if (valor == null || valor.isNull()) {
                continue;
            }
            String texto = valor.isValueNode() ? valor.asText("") : "";
            texto = texto.trim();
            if (!texto.isEmpty() && !"null".equalsIgnoreCase(texto)) {
                return texto;
            }
        }
        return "";
    }

    private static String statusDe(JsonNode item) {
        String status = primeiro(item, "status", "situacao");
        if (!status.isBlank()) {
            return status;
        }
        if (item.has("excluido") && item.get("excluido").asBoolean(false)) {
            return "excluido";
        }
        if (item.has("ativo")) {
            return item.get("ativo").asBoolean(true) ? "ativo" : "inativo";
        }
        return "";
    }

    private static String dadosDe(JsonNode item) {
        String texto = item.toString();
        if (texto.length() > 1_500_000) {
            return null;
        }
        return texto;
    }

    private static String vazio(String valor) {
        return valor == null || valor.isBlank() ? null : valor;
    }

    private static String cortar(String valor, int max) {
        if (valor == null) {
            return "";
        }
        String texto = valor.trim();
        if (texto.length() <= max) {
            return texto;
        }
        return texto.substring(0, max);
    }

    private record Linha(String modulo, String ref, String codigo, String nome, String status, String pai, String dados) {
    }
}
