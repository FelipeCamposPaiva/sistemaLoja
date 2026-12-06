package com.temdetudo.erp.controller;

import com.temdetudo.erp.entity.ApiToken;
import com.temdetudo.erp.entity.ParametroSistema;
import com.temdetudo.erp.entity.Usuario;
import com.temdetudo.erp.entity.WebhookEndpoint;
import com.temdetudo.erp.service.ConfigSistemaService;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/config")
@CrossOrigin("*")
public class ConfigSistemaController {

    private final ConfigSistemaService service;

    public ConfigSistemaController(ConfigSistemaService service) {
        this.service = service;
    }

    @GetMapping("/parametros")
    public List<ParametroSistema> parametros(@RequestParam(required = false) String modulo) {
        return service.listarParametros(modulo);
    }

    @GetMapping("/parametros/{modulo}")
    public Map<String, String> parametrosModulo(@PathVariable String modulo) {
        return service.mapaModulo(modulo);
    }

    @PutMapping("/parametros")
    public ParametroSistema salvarParametro(@RequestBody ParametroSistema parametro) {
        return service.salvarParametro(parametro);
    }

    @PutMapping("/parametros/{modulo}")
    public Map<String, String> salvarModulo(
            @PathVariable String modulo,
            @RequestBody Map<String, Object> mapa
    ) {
        service.salvarMapaModulo(modulo, mapa, null);
        return service.mapaModulo(modulo);
    }

    @GetMapping("/api-tokens")
    public List<ApiToken> tokens() {
        return service.listarTokens();
    }

    @PostMapping("/api-tokens")
    public ApiToken gerarToken(Authentication auth, @RequestBody(required = false) Map<String, String> body) {
        Usuario usuario = auth != null && auth.getPrincipal() instanceof Usuario u ? u : null;
        String nome = body == null ? null : body.get("nome");
        return service.gerarToken(usuario, nome);
    }

    @DeleteMapping("/api-tokens/{id}")
    public Map<String, String> revogar(@PathVariable Long id) {
        service.revogarToken(id);
        return Map.of("status", "revogado");
    }

    @DeleteMapping("/api-tokens")
    public Map<String, String> revogarTodos() {
        service.revogarTodos();
        return Map.of("status", "revogados");
    }

    @GetMapping("/webhooks")
    public List<WebhookEndpoint> webhooks() {
        return service.listarWebhooks();
    }

    @PutMapping("/webhooks")
    public WebhookEndpoint salvarWebhook(@RequestBody WebhookEndpoint webhook) {
        return service.salvarWebhook(webhook);
    }

    @PutMapping("/webhooks/eventos")
    public WebhookEndpoint salvarEventos(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        Map<String, Boolean> eventos = new LinkedHashMap<>();
        for (String k : List.of("vendas", "pedidosEnviados", "estoque", "notasAutorizadas")) {
            Object v = body.get(k);
            eventos.put(k, Boolean.TRUE.equals(v) || "true".equalsIgnoreCase(String.valueOf(v)));
        }
        String url = body.get("url") == null ? null : String.valueOf(body.get("url"));
        return service.salvarPreferenciasEventos(eventos, url);
    }

    @DeleteMapping("/webhooks/{id}")
    public Map<String, String> removerWebhook(@PathVariable Long id) {
        service.removerWebhook(id);
        return Map.of("status", "removido");
    }
}
