package com.temdetudo.erp.controller;

import com.temdetudo.erp.service.ConfigSistemaService;
import com.temdetudo.erp.service.LojaIntegradaClient;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/integracoes/loja-integrada")
@CrossOrigin("*")
public class LojaIntegradaController {

    private final LojaIntegradaClient client;
    private final ConfigSistemaService config;

    public LojaIntegradaController(LojaIntegradaClient client, ConfigSistemaService config) {
        this.client = client;
        this.config = config;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        return client.status();
    }

    @GetMapping("/pedidos")
    public Map<String, Object> pedidos(@RequestParam(defaultValue = "20") int limit) {
        return client.listarPedidos(limit);
    }

    @PutMapping("/credenciais")
    public Map<String, Object> salvarCredenciais(@RequestBody Map<String, Object> body) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        if (body.get("apiKey") != null || body.get("loja_integrada_api_key") != null) {
            Object v = body.get("apiKey") != null ? body.get("apiKey") : body.get("loja_integrada_api_key");
            mapa.put("loja_integrada_api_key", v);
        }
        if (body.get("appKey") != null || body.get("loja_integrada_app_key") != null) {
            Object v = body.get("appKey") != null ? body.get("appKey") : body.get("loja_integrada_app_key");
            mapa.put("loja_integrada_app_key", v);
        }
        if (body.get("ativa") != null) {
            mapa.put("loja_integrada_ativa", body.get("ativa"));
        } else {
            mapa.put("loja_integrada_ativa", true);
        }
        Integer empresaId = null;
        try {
            empresaId = config.listarParametros("ecommerce").stream()
                    .map(p -> p.getEmpresaId())
                    .filter(id -> id != null)
                    .findFirst()
                    .orElse(1);
        } catch (Exception ignored) {
            empresaId = 1;
        }
        config.salvarMapaModulo("ecommerce", mapa, empresaId);
        return client.status();
    }
}
