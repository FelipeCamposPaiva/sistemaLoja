package com.temdetudo.erp.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/migracao")
@CrossOrigin("*")
public class MigracaoCutoverController {

    private final JdbcTemplate jdbc;

    public MigracaoCutoverController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("contagens", contagens());
        out.put("lotes", jdbc.queryForList(
                "SELECT onda, entidade, arquivo, qtd_ok, qtd_erro, status, detalhe, criado_em "
                        + "FROM migracao_lotes ORDER BY id"));
        out.put("resumoOndas", jdbc.queryForList("SELECT * FROM vw_migracao_resumo ORDER BY onda"));
        out.put("aceitacao", aceitacao(contagens()));
        return out;
    }

    @GetMapping("/reconciliar")
    public Map<String, Object> reconciliar() {
        Map<String, Object> contagens = contagens();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("contagens", contagens);
        out.put("metasTiny", metasTiny());
        out.put("aceitacao", aceitacao(contagens));
        out.put("gaps", gaps(contagens));
        return out;
    }

    private Map<String, Object> contagens() {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("contatos", count("contatos"));
        c.put("contatosComTinyId", countWhere("contatos", "tiny_id IS NOT NULL"));
        c.put("produtos", count("produtos"));
        c.put("estoqueLinhas", count("estoque"));
        c.put("pedidos", count("pedidos_venda"));
        c.put("pedidosAbertos", countWhere("pedidos_venda",
                "UPPER(COALESCE(status,'')) NOT IN ('CANCELADO','CANCELADA','ENTREGUE','FATURADO','CONCLUIDO','CONCLUÍDO')"));
        c.put("caixa", count("caixa"));
        c.put("contasReceber", count("contas_receber"));
        c.put("contasPagar", count("contas_pagar"));
        c.put("ordensCompra", count("ordens_compra"));
        c.put("ordensServico", count("ordens_servico"));
        c.put("contratosServico", count("contratos_servico"));
        c.put("anuncios", count("produto_anuncio"));
        c.put("parametros", count("parametros_sistema"));
        c.put("apiTokensAtivos", countWhere("api_tokens", "ativo=1 AND revogado_em IS NULL"));
        c.put("webhooks", count("webhooks"));
        c.put("usuarios", count("usuarios"));
        return c;
    }

    private Map<String, Object> metasTiny() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("contatos", 822);
        m.put("pedidosAbertos", 405);
        m.put("contratosAtivos", 1);
        m.put("canais", List.of("Loja Integrada", "Shopee", "Mercado Livre"));
        return m;
    }

    private Map<String, Object> aceitacao(Map<String, Object> c) {
        Map<String, Object> a = new LinkedHashMap<>();
        long contatos = ((Number) c.get("contatos")).longValue();
        long produtos = ((Number) c.get("produtos")).longValue();
        long pedidos = ((Number) c.get("pedidos")).longValue();
        long caixa = ((Number) c.get("caixa")).longValue();
        long usuarios = ((Number) c.get("usuarios")).longValue();
        a.put("contatosCarregados", contatos >= 700);
        a.put("produtosCarregados", produtos >= 1000);
        a.put("pedidosCarregados", pedidos >= 1000);
        a.put("financeiroCarregado", caixa >= 1000);
        a.put("schemaOndas0a6", countWhere("migracao_lotes", "onda IN ('P0-Onda0','P0-Onda1','P0-Onda2','P0-Onda3','P1-Onda4','P2-Onda5','P2-Onda6')") >= 7);
        a.put("usuariosLocais", usuarios >= 1);
        a.put("nfProducao", false);
        a.put("canaisEcommerce", false);
        a.put("pdvApache", false);
        return a;
    }

    private List<String> gaps(Map<String, Object> c) {
        List<String> gaps = new java.util.ArrayList<>();
        long contatos = ((Number) c.get("contatos")).longValue();
        long comTiny = ((Number) c.get("contatosComTinyId")).longValue();
        if (contatos < 822) {
            gaps.add("Contatos abaixo da meta Tiny (822): atual=" + contatos);
        }
        if (comTiny < contatos * 0.5) {
            gaps.add("Poucos contatos com tiny_id: " + comTiny + "/" + contatos);
        }
        if (((Number) c.get("contratosServico")).longValue() < 1) {
            gaps.add("Contratos de serviço ainda não importados (meta Tiny=1 ativo)");
        }
        if (((Number) c.get("apiTokensAtivos")).longValue() < 1) {
            gaps.add("Nenhum token API ativo — gerar em Configurações > Token API");
        }
        gaps.add("NF-e/NFC-e produção SEFAZ: requer certificado A1 e ambiente (não automatizável aqui)");
        gaps.add("Sync canais LI/Shopee/ML: requer OAuth/credenciais dos marketplaces");
        return gaps;
    }

    private long count(String tabela) {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM " + tabela, Long.class);
        return n == null ? 0 : n;
    }

    private long countWhere(String tabela, String where) {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM " + tabela + " WHERE " + where, Long.class);
        return n == null ? 0 : n;
    }
}
