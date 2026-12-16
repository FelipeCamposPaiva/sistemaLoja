package com.temdetudo.erp.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/contratos-servico")
@CrossOrigin("*")
public class ContratoServicoController {

    private final JdbcTemplate jdbc;

    public ContratoServicoController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    public Map<String, Object> listar(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String situacao,
            @RequestParam(defaultValue = "200") int limit
    ) {
        int limite = Math.min(Math.max(limit, 1), 1000);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (situacao != null && !situacao.isBlank()) {
            where.append(" AND c.situacao=?");
            args.add(situacao.trim().toUpperCase());
        }
        if (q != null && !q.isBlank()) {
            where.append(" AND (c.descricao LIKE ? OR cl.nome LIKE ?)");
            String like = "%" + q.trim() + "%";
            args.add(like);
            args.add(like);
        }
        Long total = jdbc.queryForObject(
                "SELECT COUNT(*) FROM contratos_servico c LEFT JOIN clientes cl ON cl.id=c.cliente_id" + where,
                Long.class,
                args.toArray()
        );
        List<Object> page = new ArrayList<>(args);
        page.add(limite);
        List<Map<String, Object>> itens = jdbc.query(
                """
                SELECT c.id, c.descricao, c.situacao, c.data_contrato, c.valor, c.dia_vencimento,
                       c.periodicidade, c.emitir_nf, c.cliente_id, c.contato_id, c.observacoes,
                       COALESCE(NULLIF(cl.nome,''), '') AS cliente
                FROM contratos_servico c
                LEFT JOIN clientes cl ON cl.id = c.cliente_id
                """ + where + " ORDER BY c.id DESC LIMIT ?",
                (rs, row) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("descricao", rs.getString("descricao"));
                    m.put("situacao", rs.getString("situacao"));
                    Date data = rs.getDate("data_contrato");
                    m.put("dataContrato", data == null ? null : data.toLocalDate().toString());
                    m.put("valor", rs.getBigDecimal("valor"));
                    m.put("diaVencimento", rs.getObject("dia_vencimento"));
                    m.put("periodicidade", rs.getString("periodicidade"));
                    m.put("emitirNf", rs.getBoolean("emitir_nf"));
                    m.put("clienteId", rs.getObject("cliente_id"));
                    m.put("contatoId", rs.getObject("contato_id"));
                    m.put("cliente", rs.getString("cliente"));
                    m.put("observacoes", rs.getString("observacoes"));
                    m.put("nome", rs.getString("descricao"));
                    m.put("codigo", "CT-" + rs.getLong("id"));
                    m.put("status", rs.getString("situacao"));
                    return m;
                },
                page.toArray()
        );
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", total == null ? 0 : total);
        out.put("itens", itens);
        return out;
    }

    @PostMapping
    public Map<String, Object> criar(@RequestBody Map<String, Object> body) {
        String descricao = texto(body.get("descricao"), texto(body.get("nome"), "Contrato de serviço"));
        String situacao = texto(body.get("situacao"), "ATIVO").toUpperCase();
        BigDecimal valor = money(body.get("valor"));
        Integer clienteId = inteiro(body.get("clienteId"));
        Integer contatoId = inteiro(body.get("contatoId"));
        Integer dia = inteiro(body.get("diaVencimento"));
        String periodicidade = texto(body.get("periodicidade"), "MENSAL");
        String obs = texto(body.get("observacoes"), null);
        LocalDate data = parseData(body.get("dataContrato"));
        boolean emitirNf = Boolean.TRUE.equals(body.get("emitirNf"))
                || "S".equalsIgnoreCase(String.valueOf(body.get("emitirNf")))
                || "true".equalsIgnoreCase(String.valueOf(body.get("emitirNf")));
        jdbc.update(
                """
                INSERT INTO contratos_servico
                  (descricao, situacao, data_contrato, valor, dia_vencimento, periodicidade,
                   cliente_id, contato_id, emitir_nf, observacoes)
                VALUES (?,?,?,?,?,?,?,?,?,?)
                """,
                descricao, situacao, data == null ? null : Date.valueOf(data), valor, dia, periodicidade,
                clienteId, contatoId, emitirNf ? 1 : 0, obs
        );
        Long id = jdbc.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        return Map.of("id", id == null ? 0 : id, "ok", true);
    }

    @PutMapping("/{id}")
    public Map<String, Object> atualizar(@PathVariable long id, @RequestBody Map<String, Object> body) {
        String descricao = texto(body.get("descricao"), texto(body.get("nome"), null));
        String situacao = body.get("situacao") == null ? null : texto(body.get("situacao"), "ATIVO").toUpperCase();
        BigDecimal valor = body.containsKey("valor") ? money(body.get("valor")) : null;
        String obs = body.containsKey("observacoes") ? texto(body.get("observacoes"), null) : null;
        jdbc.update(
                """
                UPDATE contratos_servico SET
                  descricao=COALESCE(?, descricao),
                  situacao=COALESCE(?, situacao),
                  valor=COALESCE(?, valor),
                  observacoes=COALESCE(?, observacoes),
                  atualizado_em=NOW()
                WHERE id=?
                """,
                descricao, situacao, valor, obs, id
        );
        return Map.of("id", id, "ok", true);
    }

    private static String texto(Object v, String def) {
        if (v == null) {
            return def;
        }
        String s = String.valueOf(v).trim();
        return s.isEmpty() ? def : s;
    }

    private static Integer inteiro(Object v) {
        if (v == null || String.valueOf(v).isBlank()) {
            return null;
        }
        try {
            return Integer.valueOf(String.valueOf(v).replaceAll("\\D", ""));
        } catch (Exception e) {
            return null;
        }
    }

    private static BigDecimal money(Object v) {
        if (v == null || String.valueOf(v).isBlank()) {
            return null;
        }
        try {
            return new BigDecimal(String.valueOf(v).replace(",", "."));
        } catch (Exception e) {
            return null;
        }
    }

    private static LocalDate parseData(Object v) {
        if (v == null || String.valueOf(v).isBlank()) {
            return LocalDate.now();
        }
        try {
            return LocalDate.parse(String.valueOf(v).substring(0, 10));
        } catch (Exception e) {
            return LocalDate.now();
        }
    }
}
