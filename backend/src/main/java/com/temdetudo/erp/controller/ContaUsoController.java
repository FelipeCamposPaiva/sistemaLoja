package com.temdetudo.erp.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/conta")
@CrossOrigin("*")
public class ContaUsoController {

    private final DataSource dataSource;
    private final String uploadsDir;

    public ContaUsoController(DataSource dataSource, @Value("${erp.uploads.dir:uploads}") String uploadsDir) {
        this.dataSource = dataSource;
        this.uploadsDir = uploadsDir;
    }

    @GetMapping("/uso")
    public Map<String, Object> uso() throws Exception {
        Map<String, Object> resposta = new LinkedHashMap<>();
        try (Connection conexao = dataSource.getConnection(); Statement stmt = conexao.createStatement()) {
            long dados = 0;
            Map<String, Long> modulos = new LinkedHashMap<>();
            try (ResultSet rs = stmt.executeQuery("""
                    SELECT table_name, data_length, index_length
                    FROM information_schema.tables
                    WHERE table_schema = DATABASE()
                    """)) {
                while (rs.next()) {
                    long bytes = rs.getLong("data_length") + rs.getLong("index_length");
                    dados += bytes;
                    String nome = modulo(rs.getString("table_name"));
                    modulos.merge(nome, bytes, Long::sum);
                }
            }
            resposta.put("dadosBytes", dados);
            resposta.put("modulos", modulos.entrySet().stream()
                    .filter(item -> item.getValue() > 0)
                    .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()))
                    .map(item -> {
                        Map<String, Object> linha = new LinkedHashMap<>();
                        linha.put("nome", item.getKey());
                        linha.put("bytes", item.getValue());
                        return linha;
                    })
                    .toList());

            resposta.put("contagens", contar(stmt));
            resposta.put("abertas", abertas(stmt));
            resposta.put("recebidos", recebidos(stmt));
            resposta.put("ecommerce", escalar(stmt, """
                    SELECT COUNT(DISTINCT canal) FROM produto_anuncio
                    WHERE canal IS NOT NULL AND canal <> ''
                    """));
        }
        resposta.put("arquivosBytes", tamanhoPasta(Path.of(uploadsDir)));
        return resposta;
    }

    private Map<String, Object> contar(Statement stmt) {
        Map<String, Object> contagens = new LinkedHashMap<>();
        contagens.put("produtos", escalar(stmt, "SELECT COUNT(*) FROM produtos"));
        contagens.put("clientes", escalar(stmt, "SELECT COUNT(*) FROM clientes"));
        contagens.put("pedidos", escalar(stmt, "SELECT COUNT(*) FROM pedidos_venda"));
        contagens.put("ordensServico", escalar(stmt, "SELECT COUNT(*) FROM ordens_servico"));
        contagens.put("usuarios", escalar(stmt, "SELECT COUNT(*) FROM usuarios"));
        contagens.put("usuariosAtivos", escalar(stmt, "SELECT COUNT(*) FROM usuarios WHERE ativo = 1"));
        return contagens;
    }

    private Map<String, Object> abertas(Statement stmt) throws Exception {
        Map<String, Object> bloco = new LinkedHashMap<>();
        String filtro = """
                data_recebimento IS NULL
                AND UPPER(COALESCE(status, 'ABERTO')) NOT IN ('RECEBIDO', 'PAGO', 'CANCELADO', 'AGRUPADO')
                """;
        try (ResultSet rs = stmt.executeQuery("""
                SELECT COUNT(*) quantidade, COALESCE(SUM(COALESCE(valor_atualizado, valor, 0)), 0) total
                FROM contas_receber
                WHERE %s
                """.formatted(filtro))) {
            if (rs.next()) {
                bloco.put("quantidade", rs.getLong("quantidade"));
                bloco.put("total", rs.getDouble("total"));
            }
        }
        List<Map<String, Object>> itens = new ArrayList<>();
        try (ResultSet rs = stmt.executeQuery("""
                SELECT vencimento, descricao, COALESCE(valor_atualizado, valor, 0) valor
                FROM contas_receber
                WHERE %s
                ORDER BY COALESCE(valor_atualizado, valor, 0) DESC
                LIMIT 8
                """.formatted(filtro))) {
            while (rs.next()) {
                Map<String, Object> linha = new LinkedHashMap<>();
                Object vencimento = rs.getObject("vencimento");
                linha.put("vencimento", vencimento == null ? "" : vencimento.toString());
                linha.put("descricao", rs.getString("descricao"));
                linha.put("valor", rs.getDouble("valor"));
                itens.add(linha);
            }
        }
        bloco.put("itens", itens);
        return bloco;
    }

    private List<Map<String, Object>> recebidos(Statement stmt) throws Exception {
        List<Map<String, Object>> itens = new ArrayList<>();
        try (ResultSet rs = stmt.executeQuery("""
                SELECT descricao,
                       COALESCE(data_recebimento, vencimento) data,
                       COALESCE(valor_pago, valor, 0) valor,
                       status
                FROM contas_receber
                WHERE UPPER(COALESCE(status, '')) IN ('RECEBIDO', 'PAGO')
                ORDER BY COALESCE(data_recebimento, vencimento) DESC
                LIMIT 12
                """)) {
            while (rs.next()) {
                Map<String, Object> linha = new LinkedHashMap<>();
                linha.put("descricao", rs.getString("descricao"));
                Object data = rs.getObject("data");
                linha.put("data", data == null ? "" : data.toString());
                linha.put("valor", rs.getDouble("valor"));
                linha.put("status", rs.getString("status"));
                itens.add(linha);
            }
        }
        return itens;
    }

    private long escalar(Statement stmt, String sql) {
        try (ResultSet rs = stmt.executeQuery(sql)) {
            return rs.next() ? rs.getLong(1) : 0;
        } catch (Exception ignored) {
            return 0;
        }
    }

    private long tamanhoPasta(Path raiz) {
        if (raiz == null || !Files.isDirectory(raiz)) {
            return 0;
        }
        try (var arquivos = Files.walk(raiz)) {
            return arquivos.filter(Files::isRegularFile).mapToLong(arquivo -> {
                try {
                    return Files.size(arquivo);
                } catch (Exception ignored) {
                    return 0;
                }
            }).sum();
        } catch (Exception ignored) {
            return 0;
        }
    }

    private String modulo(String tabela) {
        String nome = String.valueOf(tabela).toLowerCase(Locale.ROOT);
        if (nome.startsWith("produto")) {
            return "Produtos";
        }
        if (nome.contains("cliente") || nome.contains("contato") || nome.contains("fornecedor")) {
            return "Contatos";
        }
        if (nome.contains("pedido")) {
            return "Pedidos";
        }
        if (nome.contains("nota")) {
            return "Notas Fiscais";
        }
        if (nome.contains("caixa")) {
            return "Caixa";
        }
        if (nome.contains("conta") || nome.contains("financ") || nome.contains("categoria_financ")) {
            return "Finanças";
        }
        if (nome.startsWith("os_") || nome.contains("servico")) {
            return "Ordens de Serviço";
        }
        if (nome.contains("orcament")) {
            return "Orçamentos";
        }
        if (nome.contains("compra")) {
            return "Ordens de Compra";
        }
        if (nome.contains("produc")) {
            return "Ordem de Produção";
        }
        if (nome.contains("estoque") || nome.contains("invent")) {
            return "Estoque";
        }
        if (nome.contains("vendedor")) {
            return "Vendedores";
        }
        if (nome.contains("maquina")) {
            return "Máquinas";
        }
        return "Outros";
    }
}
