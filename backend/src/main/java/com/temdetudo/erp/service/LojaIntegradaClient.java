package com.temdetudo.erp.service;

import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class LojaIntegradaClient {

    private static final String BASE = "https://api.lojaintegrada.com.br/v1";

    private final JdbcTemplate jdbc;
    private final RestClient http = RestClient.builder().baseUrl(BASE).build();

    public LojaIntegradaClient(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, String> credenciais() {
        Map<String, String> out = new LinkedHashMap<>();
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT chave, valor FROM parametros_sistema WHERE modulo='ecommerce' "
                        + "AND chave IN ('loja_integrada_api_key','loja_integrada_app_key','loja_integrada_ativa')"
        );
        for (Map<String, Object> row : rows) {
            out.put(String.valueOf(row.get("chave")), row.get("valor") == null ? "" : String.valueOf(row.get("valor")));
        }
        // fallback env
        if (blank(out.get("loja_integrada_api_key"))) {
            String env = System.getenv("LI_API_KEY");
            if (env != null && !env.isBlank()) {
                out.put("loja_integrada_api_key", env);
            }
        }
        if (blank(out.get("loja_integrada_app_key"))) {
            String env = System.getenv("LI_APP_KEY");
            if (env != null && !env.isBlank()) {
                out.put("loja_integrada_app_key", env);
            }
        }
        return out;
    }

    public Map<String, Object> status() {
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, String> cred = credenciais();
        String apiKey = cred.getOrDefault("loja_integrada_api_key", "");
        String appKey = cred.getOrDefault("loja_integrada_app_key", "");
        boolean ativa = "1".equals(cred.get("loja_integrada_ativa"))
                || "true".equalsIgnoreCase(cred.getOrDefault("loja_integrada_ativa", ""));
        out.put("ativa", ativa);
        out.put("apiKeyConfigurada", !blank(apiKey));
        out.put("appKeyConfigurada", !blank(appKey));
        if (blank(apiKey) || blank(appKey)) {
            out.put("ok", false);
            out.put("mensagem", "Informe chave_api e chave_aplicacao (painel LI → API) em parametros ecommerce ou LI_API_KEY/LI_APP_KEY");
            return out;
        }
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> conta = http.get()
                    .uri(uriBuilder -> uriBuilder.path("/conta")
                            .queryParam("chave_api", apiKey)
                            .queryParam("chave_aplicacao", appKey)
                            .build())
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(Map.class);
            out.put("ok", true);
            out.put("mensagem", "Conexão Loja Integrada OK");
            out.put("conta", conta);
        } catch (RestClientResponseException e) {
            out.put("ok", false);
            out.put("mensagem", "HTTP " + e.getStatusCode().value() + " na API LI");
            out.put("corpo", safe(e.getResponseBodyAsString()));
        } catch (Exception e) {
            out.put("ok", false);
            out.put("mensagem", "Falha ao consultar API LI: " + e.getClass().getSimpleName());
        }
        return out;
    }

    public Map<String, Object> listarPedidos(int limite) {
        Map<String, String> cred = credenciais();
        String apiKey = cred.getOrDefault("loja_integrada_api_key", "");
        String appKey = cred.getOrDefault("loja_integrada_app_key", "");
        if (blank(apiKey) || blank(appKey)) {
            return Map.of("ok", false, "mensagem", "Credenciais API ausentes");
        }
        int lim = Math.max(1, Math.min(limite, 50));
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> body = http.get()
                    .uri(uriBuilder -> uriBuilder.path("/pedido/search/")
                            .queryParam("chave_api", apiKey)
                            .queryParam("chave_aplicacao", appKey)
                            .queryParam("limit", lim)
                            .build())
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(Map.class);
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("ok", true);
            out.put("dados", body);
            return out;
        } catch (RestClientResponseException e) {
            return Map.of(
                    "ok", false,
                    "mensagem", "HTTP " + e.getStatusCode().value(),
                    "corpo", safe(e.getResponseBodyAsString())
            );
        } catch (Exception e) {
            return Map.of("ok", false, "mensagem", e.getClass().getSimpleName());
        }
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String safe(String s) {
        if (s == null) {
            return "";
        }
        return s.length() > 400 ? s.substring(0, 400) : s;
    }
}
