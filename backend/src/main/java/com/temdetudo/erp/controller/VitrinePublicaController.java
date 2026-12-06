package com.temdetudo.erp.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.temdetudo.erp.service.VitrinePublicaService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/publico/vitrine")
@CrossOrigin("*")
public class VitrinePublicaController {

    private final VitrinePublicaService vitrine;

    public VitrinePublicaController(VitrinePublicaService vitrine) {
        this.vitrine = vitrine;
    }

    @GetMapping
    public Map<String, Object> catalogo() {
        return vitrine.catalogo();
    }

    @PostMapping("/pedido")
    public Map<String, Object> pedir(@RequestBody Map<String, Object> corpo) {
        return vitrine.pedir(corpo);
    }

    @PostMapping("/instagram")
    public Map<String, Object> instagram(@RequestBody Map<String, Object> corpo) {
        String token = String.valueOf(corpo.getOrDefault("token", "")).trim();
        if (!token.matches("[A-Za-z0-9._\\-]{20,400}")) {
            return Map.of("ok", false, "erro", "Token inválido. Gere um novo no Facebook Developers e cole só o token.");
        }
        try {
            JsonNode cheio = consultarInstagram(token, "id,username,name,profile_picture_url,followers_count,media.limit(12){id,media_type,media_url,thumbnail_url,permalink}");
            JsonNode dados = cheio.has("error")
                    ? consultarInstagram(token, "id,username,media.limit(12){id,media_type,media_url,thumbnail_url,permalink}")
                    : cheio;
            if (dados.has("error")) {
                String mensagem = dados.path("error").path("message").asText("O Instagram recusou o token.");
                return Map.of("ok", false, "erro", mensagem);
            }
            List<Map<String, String>> posts = new ArrayList<>();
            for (JsonNode item : dados.path("media").path("data")) {
                String imagem = item.path("thumbnail_url").asText("");
                if (imagem.isBlank()) {
                    imagem = item.path("media_url").asText("");
                }
                if (imagem.isBlank()) {
                    continue;
                }
                Map<String, String> post = new LinkedHashMap<>();
                post.put("id", item.path("id").asText(""));
                post.put("imagem", imagem);
                post.put("link", item.path("permalink").asText(""));
                posts.add(post);
            }
            Map<String, Object> resposta = new LinkedHashMap<>();
            resposta.put("ok", true);
            resposta.put("username", dados.path("username").asText(""));
            resposta.put("nome", dados.path("name").asText(""));
            resposta.put("foto", dados.path("profile_picture_url").asText(""));
            resposta.put("seguidores", dados.path("followers_count").asInt(0));
            resposta.put("posts", posts);
            return resposta;
        } catch (Exception ex) {
            return Map.of("ok", false, "erro", "Não foi possível consultar o Instagram agora.");
        }
    }

    private JsonNode consultarInstagram(String token, String fields) throws Exception {
        String url = "https://graph.instagram.com/v25.0/me?fields="
                + URLEncoder.encode(fields, StandardCharsets.UTF_8)
                + "&access_token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);
        HttpRequest pedido = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(8))
                .GET()
                .build();
        HttpResponse<String> resposta = INSTAGRAM_HTTP.send(pedido, HttpResponse.BodyHandlers.ofString());
        return INSTAGRAM_JSON.readTree(resposta.body());
    }

    private static final HttpClient INSTAGRAM_HTTP = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(Duration.ofSeconds(4))
            .build();
    private static final ObjectMapper INSTAGRAM_JSON = new ObjectMapper();
}
