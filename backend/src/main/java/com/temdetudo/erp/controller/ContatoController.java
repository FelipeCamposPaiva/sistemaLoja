package com.temdetudo.erp.controller;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Lê a tabela {@code contatos} ingerida do Olist/Tiny e devolve o mesmo
 * formato camelCase usado por {@code /api/clientes} no front.
 */
@RestController
@RequestMapping("/api/contatos")
@CrossOrigin("*")
public class ContatoController {

    private final JdbcTemplate jdbc;

    public ContatoController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    public List<Map<String, Object>> listar(
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT id, tipo, nome, fantasia, cpf_cnpj, telefone, email, cidade, criado_em,
                       tiny_id, ativo, eh_cliente, eh_fornecedor, eh_transportador, eh_funcionario, eh_outro,
                       tipo_pessoa, ie, inscricao_municipal, contribuinte, cep, endereco, numero,
                       complemento, bairro, estado, vendedor_id, lista_preco, observacoes,
                       legado_cliente_id, atualizado_em
                FROM contatos
                WHERE 1=1
                """);
        List<Object> args = new ArrayList<>();
        String filtroTipo = tipo == null ? "" : tipo.trim().toLowerCase();
        if (!filtroTipo.isEmpty() && !"todos".equals(filtroTipo)) {
            switch (filtroTipo) {
                case "cliente", "clientes" -> sql.append(" AND eh_cliente = 1");
                case "fornecedor", "fornecedores" -> sql.append(" AND eh_fornecedor = 1");
                case "transportador", "transportadores" -> sql.append(" AND eh_transportador = 1");
                case "funcionario", "funcionarios", "vendedor", "vendedores" -> sql.append(" AND eh_funcionario = 1");
                default -> {
                    sql.append(" AND (LOWER(COALESCE(tipo,'')) LIKE ? OR LOWER(COALESCE(tipo,'')) = ?)");
                    args.add("%" + filtroTipo + "%");
                    args.add(filtroTipo);
                }
            }
        }
        String busca = q == null ? "" : q.trim();
        if (!busca.isEmpty()) {
            sql.append("""
                     AND (
                        nome LIKE ? OR fantasia LIKE ? OR cpf_cnpj LIKE ?
                        OR email LIKE ? OR telefone LIKE ? OR cidade LIKE ?
                     )
                    """);
            String like = "%" + busca + "%";
            args.add(like);
            args.add(like);
            args.add(like);
            args.add(like);
            args.add(like);
            args.add(like);
        }
        sql.append(" ORDER BY nome ASC, id ASC");
        int lim = limit == null ? 5000 : Math.min(Math.max(limit, 1), 20000);
        int off = offset == null ? 0 : Math.max(offset, 0);
        sql.append(" LIMIT ? OFFSET ?");
        args.add(lim);
        args.add(off);
        return jdbc.query(sql.toString(), (rs, row) -> mapear(rs), args.toArray());
    }

    @GetMapping("/{id}")
    public Map<String, Object> buscar(@PathVariable long id) {
        List<Map<String, Object>> lista = jdbc.query("""
                SELECT id, tipo, nome, fantasia, cpf_cnpj, telefone, email, cidade, criado_em,
                       tiny_id, ativo, eh_cliente, eh_fornecedor, eh_transportador, eh_funcionario, eh_outro,
                       tipo_pessoa, ie, inscricao_municipal, contribuinte, cep, endereco, numero,
                       complemento, bairro, estado, vendedor_id, lista_preco, observacoes,
                       legado_cliente_id, atualizado_em
                FROM contatos
                WHERE id = ? OR legado_cliente_id = ? OR tiny_id = ?
                LIMIT 1
                """, (rs, row) -> mapear(rs), id, id, id);
        if (lista.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Contato não encontrado");
        }
        return lista.get(0);
    }

    private static Map<String, Object> mapear(ResultSet rs) throws SQLException {
        Map<String, Object> out = new LinkedHashMap<>();
        long id = rs.getLong("id");
        Integer legado = (Integer) rs.getObject("legado_cliente_id");
        out.put("id", legado != null && legado > 0 ? legado.longValue() : id);
        out.put("contatoId", id);
        out.put("legadoClienteId", legado);
        out.put("nome", rs.getString("nome"));
        out.put("nomeFantasia", rs.getString("fantasia"));
        out.put("cpfCnpj", rs.getString("cpf_cnpj"));
        out.put("telefone", rs.getString("telefone"));
        out.put("email", rs.getString("email"));
        out.put("cidade", rs.getString("cidade"));
        out.put("estado", rs.getString("estado"));
        out.put("cep", rs.getString("cep"));
        out.put("endereco", rs.getString("endereco"));
        out.put("ativo", rs.getObject("ativo") == null || rs.getBoolean("ativo"));
        Object tiny = rs.getObject("tiny_id");
        out.put("tinyId", tiny == null ? null : ((Number) tiny).longValue());
        out.put("tipoPessoa", rs.getString("tipo_pessoa"));
        out.put("ie", rs.getString("ie"));
        out.put("inscricaoMunicipal", rs.getString("inscricao_municipal"));
        out.put("contribuinte", rs.getString("contribuinte"));
        Object vend = rs.getObject("vendedor_id");
        out.put("vendedorId", vend == null ? null : ((Number) vend).longValue());
        out.put("listaPreco", rs.getString("lista_preco"));
        out.put("observacoes", rs.getString("observacoes"));
        out.put("tipo", montarTipo(rs));
        Timestamp criado = rs.getTimestamp("criado_em");
        out.put("dataCadastro", criado == null ? null : criado.toLocalDateTime().toString());
        Map<String, Object> pessoais = new LinkedHashMap<>();
        pessoais.put("numero", nvl(rs.getString("numero")));
        pessoais.put("complemento", nvl(rs.getString("complemento")));
        pessoais.put("bairro", nvl(rs.getString("bairro")));
        out.put("dadosPessoais", pessoais);
        out.put("numero", nvl(rs.getString("numero")));
        out.put("complemento", nvl(rs.getString("complemento")));
        out.put("bairro", nvl(rs.getString("bairro")));
        return out;
    }

    private static String montarTipo(ResultSet rs) throws SQLException {
        List<String> tipos = new ArrayList<>();
        if (flag(rs, "eh_cliente")) {
            tipos.add("cliente");
        }
        if (flag(rs, "eh_fornecedor")) {
            tipos.add("fornecedor");
        }
        if (flag(rs, "eh_transportador")) {
            tipos.add("transportador");
        }
        if (flag(rs, "eh_funcionario")) {
            tipos.add("vendedor");
        }
        if (flag(rs, "eh_outro")) {
            tipos.add("outro");
        }
        if (!tipos.isEmpty()) {
            return String.join(",", tipos);
        }
        String bruto = rs.getString("tipo");
        return bruto == null || bruto.isBlank() ? "cliente" : bruto;
    }

    private static boolean flag(ResultSet rs, String coluna) throws SQLException {
        Object v = rs.getObject(coluna);
        if (v == null) {
            return false;
        }
        if (v instanceof Boolean b) {
            return b;
        }
        if (v instanceof Number n) {
            return n.intValue() != 0;
        }
        return "1".equals(String.valueOf(v)) || "true".equalsIgnoreCase(String.valueOf(v));
    }

    private static String nvl(String valor) {
        return valor == null ? "" : valor;
    }
}
