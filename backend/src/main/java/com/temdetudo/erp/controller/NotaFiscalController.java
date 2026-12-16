package com.temdetudo.erp.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notas-fiscais")
@CrossOrigin("*")
public class NotaFiscalController {

    private static final Map<String, String> UF_IBGE = Map.ofEntries(
            Map.entry("11", "RO"), Map.entry("12", "AC"), Map.entry("13", "AM"), Map.entry("14", "RR"),
            Map.entry("15", "PA"), Map.entry("16", "AP"), Map.entry("17", "TO"), Map.entry("21", "MA"),
            Map.entry("22", "PI"), Map.entry("23", "CE"), Map.entry("24", "RN"), Map.entry("25", "PB"),
            Map.entry("26", "PE"), Map.entry("27", "AL"), Map.entry("28", "SE"), Map.entry("29", "BA"),
            Map.entry("31", "MG"), Map.entry("32", "ES"), Map.entry("33", "RJ"), Map.entry("35", "SP"),
            Map.entry("41", "PR"), Map.entry("42", "SC"), Map.entry("43", "RS"), Map.entry("50", "MS"),
            Map.entry("51", "MT"), Map.entry("52", "GO"), Map.entry("53", "DF")
    );

    private final JdbcTemplate jdbc;

    public NotaFiscalController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    public Map<String, Object> listar(
            @RequestParam(required = false) Integer ano,
            @RequestParam(required = false) Integer mes,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String modelo,
            @RequestParam(defaultValue = "500") int limit,
            @RequestParam(defaultValue = "0") int offset
    ) {
        int limite = Math.min(Math.max(limit, 1), 3000);
        int salto = Math.max(offset, 0);
        String modeloOk = normalizarModelo(modelo);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (modeloOk != null) {
            where.append(" AND n.modelo=?");
            args.add(modeloOk);
        }
        if (ano != null && mes != null && mes >= 1 && mes <= 12) {
            where.append(" AND YEAR(n.data_emissao)=? AND MONTH(n.data_emissao)=?");
            args.add(ano);
            args.add(mes);
        }
        String statusDb = statusBanco(status);
        if (statusDb != null) {
            where.append(" AND n.status=?");
            args.add(statusDb);
        } else if ("pendente".equalsIgnoreCase(status)) {
            where.append(" AND n.status NOT IN ('AUTORIZADA','CANCELADA')");
        }
        if (q != null && !q.isBlank()) {
            where.append(" AND (CAST(n.numero AS CHAR) LIKE ? OR n.chave LIKE ? OR c.nome LIKE ?)");
            String like = "%" + q.trim() + "%";
            args.add(like);
            args.add(like);
            args.add(like);
        }

        Long total = jdbc.queryForObject(
                "SELECT COUNT(*) FROM notas_fiscais n LEFT JOIN clientes c ON c.id=n.cliente_id" + where,
                Long.class,
                args.toArray()
        );
        List<Object> pageArgs = new ArrayList<>(args);
        pageArgs.add(limite);
        pageArgs.add(salto);
        List<Map<String, Object>> itens = jdbc.query(
                """
                SELECT n.id, n.modelo, n.numero, n.serie, n.chave, n.status, n.ambiente,
                       n.valor_total, n.data_emissao, n.cfop, n.protocolo,
                       COALESCE(NULLIF(c.nome,''), 'Consumidor') AS cliente
                FROM notas_fiscais n
                LEFT JOIN clientes c ON c.id = n.cliente_id
                """ + where + " ORDER BY n.data_emissao DESC, n.numero DESC LIMIT ? OFFSET ?",
                (rs, row) -> linha(rs),
                pageArgs.toArray()
        );

        String sqlUltimo = "SELECT YEAR(MAX(data_emissao)) ano, MONTH(MAX(data_emissao)) mes FROM notas_fiscais";
        Object[] ultimoArgs = new Object[0];
        if (modeloOk != null) {
            sqlUltimo += " WHERE modelo=?";
            ultimoArgs = new Object[]{modeloOk};
        }
        Map<String, Object> ultimo = jdbc.query(
                sqlUltimo,
                ultimoArgs,
                rs -> {
                    if (!rs.next() || rs.getObject("ano") == null) {
                        return null;
                    }
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("ano", rs.getInt("ano"));
                    m.put("mes", rs.getInt("mes") - 1);
                    return m;
                }
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", total == null ? 0 : total);
        out.put("limit", limite);
        out.put("offset", salto);
        out.put("modelo", modeloOk);
        out.put("ultimo", ultimo);
        out.put("itens", itens);
        return out;
    }

    @GetMapping("/{id}")
    public Map<String, Object> detalhe(@PathVariable long id) {
        List<Map<String, Object>> notas = jdbc.query(
                """
                SELECT n.id, n.modelo, n.numero, n.serie, n.chave, n.status, n.ambiente,
                       n.valor_total, n.data_emissao, n.cfop, n.protocolo, n.natureza_operacao,
                       COALESCE(NULLIF(c.nome,''), 'Consumidor') AS cliente
                FROM notas_fiscais n
                LEFT JOIN clientes c ON c.id = n.cliente_id
                WHERE n.id=?
                """,
                (rs, row) -> {
                    Map<String, Object> m = linha(rs);
                    m.put("natureza", rs.getString("natureza_operacao"));
                    return m;
                },
                id
        );
        if (notas.isEmpty()) {
            return Map.of("encontrada", false);
        }
        Map<String, Object> nota = notas.get(0);
        List<Map<String, Object>> itens = jdbc.query(
                """
                SELECT descricao, quantidade, valor_unitario, valor_total, ncm, cfop, unidade
                FROM notas_fiscais_itens WHERE nota_fiscal_id=? ORDER BY id
                """,
                (rs, row) -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("descricao", rs.getString("descricao"));
                    item.put("quantidade", rs.getBigDecimal("quantidade"));
                    item.put("valorUnitario", rs.getBigDecimal("valor_unitario"));
                    item.put("valorTotal", rs.getBigDecimal("valor_total"));
                    item.put("ncm", rs.getString("ncm"));
                    item.put("cfop", rs.getString("cfop"));
                    item.put("unidade", rs.getString("unidade"));
                    return item;
                },
                id
        );
        nota.put("itens", itens);
        nota.put("encontrada", true);
        return nota;
    }

    private static Map<String, Object> linha(java.sql.ResultSet rs) throws java.sql.SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getLong("id"));
        String modelo = rs.getString("modelo");
        m.put("modelo", modelo);
        String numero = rs.getString("numero");
        m.put("numero", numero == null ? "" : numero);
        m.put("serie", rs.getString("serie"));
        String chave = rs.getString("chave");
        m.put("chave", chave);
        String status = rs.getString("status");
        String statusTela = statusTela(status);
        m.put("status", statusTela);
        m.put("statusOrigem", status);
        m.put("ambiente", rs.getString("ambiente"));
        m.put("valor", rs.getBigDecimal("valor_total"));
        Timestamp emissao = rs.getTimestamp("data_emissao");
        m.put("dataEmissao", emissao == null ? null : emissao.toLocalDateTime().toLocalDate().toString());
        m.put("dataAutorizacao", "AUTORIZADA".equals(status) && emissao != null
                ? emissao.toLocalDateTime().toLocalDate().toString() : "");
        m.put("cfop", rs.getString("cfop"));
        m.put("protocolo", rs.getString("protocolo"));
        m.put("cliente", rs.getString("cliente"));
        m.put("fantasia", "");
        m.put("uf", ufDaChave(chave));
        m.put("marcadores", List.of());
        m.put("integracoes", List.of("V"));
        m.put("venda", true);
        m.put("estoque", "emitida".equals(statusTela));
        m.put("contas", "emitida".equals(statusTela));
        m.put("erro", false);
        m.put("sinal", sinalDe(statusTela));
        return m;
    }

    private static String normalizarModelo(String modelo) {
        if (modelo == null || modelo.isBlank()) {
            return null;
        }
        String digits = modelo.replaceAll("\\D", "");
        if ("55".equals(digits) || "65".equals(digits)) {
            return digits;
        }
        return null;
    }

    private static String ufDaChave(String chave) {
        if (chave == null || chave.length() < 2) {
            return "";
        }
        return UF_IBGE.getOrDefault(chave.substring(0, 2), "");
    }

    private static String sinalDe(String statusTela) {
        if ("emitida".equals(statusTela)) {
            return "verde";
        }
        if ("cancelada".equals(statusTela)) {
            return "rosa";
        }
        return "amarelo";
    }

    private static String statusBanco(String status) {
        if (status == null || status.isBlank() || "todas".equalsIgnoreCase(status)) {
            return null;
        }
        if ("emitida".equalsIgnoreCase(status)) {
            return "AUTORIZADA";
        }
        if ("cancelada".equalsIgnoreCase(status)) {
            return "CANCELADA";
        }
        return null;
    }

    private static String statusTela(String status) {
        if ("AUTORIZADA".equalsIgnoreCase(status)) {
            return "emitida";
        }
        if ("CANCELADA".equalsIgnoreCase(status)) {
            return "cancelada";
        }
        return "pendente";
    }
}
