package com.temdetudo.erp.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ShopeeClient {

    private final JdbcTemplate jdbc;

    public ShopeeClient(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, String> credenciais() {
        Map<String, String> out = new LinkedHashMap<>();
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT chave, valor FROM parametros_sistema WHERE modulo='ecommerce' "
                        + "AND chave IN ('shopee_partner_id','shopee_partner_key','shopee_shop_id','shopee_access_token','shopee_ativa')"
        );
        for (Map<String, Object> row : rows) {
            out.put(String.valueOf(row.get("chave")), row.get("valor") == null ? "" : String.valueOf(row.get("valor")));
        }
        putEnv(out, "shopee_partner_id", "SHOPEE_PARTNER_ID");
        putEnv(out, "shopee_partner_key", "SHOPEE_PARTNER_KEY");
        putEnv(out, "shopee_shop_id", "SHOPEE_SHOP_ID");
        putEnv(out, "shopee_access_token", "SHOPEE_ACCESS_TOKEN");
        return out;
    }

    public Map<String, Object> status() {
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, String> cred = credenciais();
        boolean ativa = "1".equals(cred.get("shopee_ativa"))
                || "true".equalsIgnoreCase(cred.getOrDefault("shopee_ativa", ""));
        out.put("ativa", ativa);
        out.put("partnerIdConfigurado", !blank(cred.get("shopee_partner_id")));
        out.put("partnerKeyConfigurado", !blank(cred.get("shopee_partner_key")));
        out.put("shopIdConfigurado", !blank(cred.get("shopee_shop_id")));
        out.put("accessTokenConfigurado", !blank(cred.get("shopee_access_token")));
        boolean pronto = !blank(cred.get("shopee_partner_id"))
                && !blank(cred.get("shopee_partner_key"))
                && !blank(cred.get("shopee_shop_id"));
        out.put("ok", pronto);
        out.put("mensagem", pronto
                ? (blank(cred.get("shopee_access_token"))
                    ? "Partner/Shop OK — falta access_token OAuth da Open Platform"
                    : "Credenciais Shopee Open API presentes")
                : "Informe Partner ID/Key e Shop ID (Open Platform) ou SHOPEE_* no ambiente");
        if (pronto && !blank(cred.get("shopee_partner_key"))) {
            long ts = System.currentTimeMillis() / 1000;
            String base = cred.get("shopee_partner_id") + "/api/v2/shop/get_shop_info" + ts
                    + (blank(cred.get("shopee_access_token")) ? "" : cred.get("shopee_access_token"));
            out.put("assinaturaDemo", hmacSha256(cred.get("shopee_partner_key"), base).substring(0, 16) + "…");
            out.put("timestamp", ts);
        }
        return out;
    }

    private static void putEnv(Map<String, String> out, String chave, String env) {
        if (!blank(out.get(chave))) {
            return;
        }
        String v = System.getenv(env);
        if (v != null && !v.isBlank()) {
            out.put(chave, v);
        }
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String hmacSha256(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return "";
        }
    }
}
