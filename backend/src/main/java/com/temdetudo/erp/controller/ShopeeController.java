package com.temdetudo.erp.controller;

import com.temdetudo.erp.service.ConfigSistemaService;
import com.temdetudo.erp.service.ShopeeClient;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/integracoes/shopee")
@CrossOrigin("*")
public class ShopeeController {

    private final ShopeeClient client;
    private final ConfigSistemaService config;

    public ShopeeController(ShopeeClient client, ConfigSistemaService config) {
        this.client = client;
        this.config = config;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        return client.status();
    }

    @PutMapping("/credenciais")
    public Map<String, Object> salvar(@RequestBody Map<String, Object> body) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        put(mapa, body, "partnerId", "shopee_partner_id");
        put(mapa, body, "partnerKey", "shopee_partner_key");
        put(mapa, body, "shopId", "shopee_shop_id");
        put(mapa, body, "accessToken", "shopee_access_token");
        if (body.get("ativa") != null) {
            mapa.put("shopee_ativa", body.get("ativa"));
        } else {
            mapa.put("shopee_ativa", true);
        }
        Integer empresaId = 1;
        try {
            empresaId = config.listarParametros("ecommerce").stream()
                    .map(p -> p.getEmpresaId())
                    .filter(id -> id != null)
                    .findFirst()
                    .orElse(1);
        } catch (Exception ignored) {
            /* default */
        }
        config.salvarMapaModulo("ecommerce", mapa, empresaId);
        return client.status();
    }

    private static void put(Map<String, Object> mapa, Map<String, Object> body, String camel, String chave) {
        Object v = body.get(camel);
        if (v == null) {
            v = body.get(chave);
        }
        if (v != null) {
            mapa.put(chave, v);
        }
    }
}
