package com.temdetudo.erp.service;

import com.temdetudo.erp.entity.ApiToken;
import com.temdetudo.erp.entity.ParametroSistema;
import com.temdetudo.erp.entity.Usuario;
import com.temdetudo.erp.entity.WebhookEndpoint;
import com.temdetudo.erp.repository.ApiTokenRepository;
import com.temdetudo.erp.repository.ParametroSistemaRepository;
import com.temdetudo.erp.repository.WebhookEndpointRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ConfigSistemaService {

    private final ParametroSistemaRepository parametros;
    private final ApiTokenRepository tokens;
    private final WebhookEndpointRepository webhooks;
    private final SecureRandom random = new SecureRandom();

    public ConfigSistemaService(
            ParametroSistemaRepository parametros,
            ApiTokenRepository tokens,
            WebhookEndpointRepository webhooks
    ) {
        this.parametros = parametros;
        this.tokens = tokens;
        this.webhooks = webhooks;
    }

    public List<ParametroSistema> listarParametros(String modulo) {
        if (modulo == null || modulo.isBlank()) {
            return parametros.findAllByOrderByModuloAscChaveAsc().stream()
                    .map(this::mascararSecret)
                    .toList();
        }
        return parametros.findByModuloOrderByChaveAsc(modulo.trim()).stream()
                .map(this::mascararSecret)
                .toList();
    }

    public Map<String, String> mapaModulo(String modulo) {
        Map<String, String> mapa = new LinkedHashMap<>();
        for (ParametroSistema p : parametros.findByModuloOrderByChaveAsc(modulo)) {
            if ("secret".equalsIgnoreCase(p.getTipo()) && p.getValor() != null && !p.getValor().isBlank()) {
                mapa.put(p.getChave(), "***");
            } else {
                mapa.put(p.getChave(), p.getValor());
            }
        }
        return mapa;
    }

    @Transactional
    public ParametroSistema salvarParametro(ParametroSistema pedido) {
        if (pedido.getModulo() == null || pedido.getChave() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "modulo e chave são obrigatórios");
        }
        Integer empresaId = pedido.getEmpresaId();
        ParametroSistema atual = parametros
                .findByEmpresaIdAndModuloAndChave(empresaId, pedido.getModulo(), pedido.getChave())
                .orElseGet(ParametroSistema::new);
        if (atual.getId() == null) {
            atual.setEmpresaId(empresaId);
            atual.setModulo(pedido.getModulo());
            atual.setChave(pedido.getChave());
            atual.setCriadoEm(LocalDateTime.now());
        }
        if (pedido.getTipo() != null) {
            atual.setTipo(pedido.getTipo());
        }
        if (pedido.getDescricao() != null) {
            atual.setDescricao(pedido.getDescricao());
        }
        if (pedido.getValor() != null && ! "***".equals(pedido.getValor())) {
            atual.setValor(pedido.getValor());
        }
        atual.setAtualizadoEm(LocalDateTime.now());
        return mascararSecret(parametros.save(atual));
    }

    @Transactional
    public void salvarMapaModulo(String modulo, Map<String, Object> mapa, Integer empresaId) {
        if (mapa == null) {
            return;
        }
        for (Map.Entry<String, Object> e : mapa.entrySet()) {
            ParametroSistema p = new ParametroSistema();
            p.setEmpresaId(empresaId);
            p.setModulo(modulo);
            p.setChave(e.getKey());
            p.setValor(e.getValue() == null ? null : String.valueOf(e.getValue()));
            if (e.getValue() instanceof Boolean) {
                p.setTipo("bool");
            } else if (e.getValue() instanceof Number) {
                p.setTipo("int");
            }
            salvarParametro(p);
        }
    }

    public List<ApiToken> listarTokens() {
        return tokens.findAllByOrderByCriadoEmDesc();
    }

    @Transactional
    public ApiToken gerarToken(Usuario usuario, String nome) {
        for (ApiToken ativo : tokens.findByAtivoTrueAndRevogadoEmIsNullOrderByCriadoEmDesc()) {
            ativo.setAtivo(false);
            ativo.setRevogadoEm(LocalDateTime.now());
            tokens.save(ativo);
        }
        String plain = segmento(4) + "/" + segmento(12) + "/" + segmento(6) + "/" + segmento(4);
        ApiToken novo = new ApiToken();
        novo.setNome(nome == null || nome.isBlank() ? "Token principal" : nome.trim());
        novo.setTokenPrefixo(plain.substring(0, Math.min(12, plain.length())));
        novo.setTokenHash(sha256(plain));
        novo.setEscopos("leitura,escrita");
        novo.setAtivo(true);
        novo.setCriadoEm(LocalDateTime.now());
        if (usuario != null && usuario.getId() != null) {
            novo.setUsuarioId(usuario.getId().intValue());
        }
        ApiToken salvo = tokens.save(novo);
        salvo.setTokenPlain(plain);
        return salvo;
    }

    @Transactional
    public void revogarToken(Long id) {
        ApiToken token = tokens.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token não encontrado"));
        token.setAtivo(false);
        token.setRevogadoEm(LocalDateTime.now());
        tokens.save(token);
    }

    @Transactional
    public void revogarTodos() {
        for (ApiToken ativo : tokens.findByAtivoTrueAndRevogadoEmIsNullOrderByCriadoEmDesc()) {
            ativo.setAtivo(false);
            ativo.setRevogadoEm(LocalDateTime.now());
            tokens.save(ativo);
        }
    }

    public Optional<ApiToken> autenticarTokenApi(String plain) {
        if (plain == null || plain.isBlank()) {
            return Optional.empty();
        }
        Optional<ApiToken> opt = tokens.findByTokenHashAndAtivoTrueAndRevogadoEmIsNull(sha256(plain.trim()));
        if (opt.isEmpty()) {
            return Optional.empty();
        }
        ApiToken token = opt.get();
        if (token.getExpiraEm() != null && token.getExpiraEm().isBefore(LocalDateTime.now())) {
            return Optional.empty();
        }
        token.setUltimoUsoEm(LocalDateTime.now());
        tokens.save(token);
        return Optional.of(token);
    }

    public List<WebhookEndpoint> listarWebhooks() {
        return webhooks.findAllByOrderByIdAsc();
    }

    @Transactional
    public WebhookEndpoint salvarWebhook(WebhookEndpoint pedido) {
        WebhookEndpoint alvo;
        if (pedido.getId() != null) {
            alvo = webhooks.findById(pedido.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Webhook não encontrado"));
        } else {
            alvo = new WebhookEndpoint();
            alvo.setCriadoEm(LocalDateTime.now());
        }
        if (pedido.getUrl() == null || pedido.getUrl().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "url é obrigatória");
        }
        alvo.setNome(pedido.getNome());
        alvo.setUrl(pedido.getUrl().trim());
        if (pedido.getSecret() != null) {
            alvo.setSecret(pedido.getSecret());
        }
        alvo.setEmpresaId(pedido.getEmpresaId());
        alvo.setAtivo(pedido.getAtivo() == null || pedido.getAtivo());
        alvo.setEventoVendas(Boolean.TRUE.equals(pedido.getEventoVendas()));
        alvo.setEventoPedidosEnviados(Boolean.TRUE.equals(pedido.getEventoPedidosEnviados()));
        alvo.setEventoEstoque(Boolean.TRUE.equals(pedido.getEventoEstoque()));
        alvo.setEventoNotasAutorizadas(Boolean.TRUE.equals(pedido.getEventoNotasAutorizadas()));
        alvo.setAtualizadoEm(LocalDateTime.now());
        return webhooks.save(alvo);
    }

    @Transactional
    public WebhookEndpoint salvarPreferenciasEventos(Map<String, Boolean> eventos, String urlPadrao) {
        WebhookEndpoint wh = webhooks.findAllByOrderByIdAsc().stream().findFirst().orElseGet(WebhookEndpoint::new);
        if (wh.getId() == null) {
            wh.setCriadoEm(LocalDateTime.now());
            wh.setNome("Webhook principal");
            wh.setUrl(urlPadrao == null || urlPadrao.isBlank() ? "https://exemplo.local/webhook" : urlPadrao);
        }
        if (eventos != null) {
            wh.setEventoVendas(Boolean.TRUE.equals(eventos.get("vendas")));
            wh.setEventoPedidosEnviados(Boolean.TRUE.equals(eventos.get("pedidosEnviados")));
            wh.setEventoEstoque(Boolean.TRUE.equals(eventos.get("estoque")));
            wh.setEventoNotasAutorizadas(Boolean.TRUE.equals(eventos.get("notasAutorizadas")));
        }
        wh.setAtivo(true);
        wh.setAtualizadoEm(LocalDateTime.now());
        return webhooks.save(wh);
    }

    @Transactional
    public void removerWebhook(Long id) {
        if (!webhooks.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Webhook não encontrado");
        }
        webhooks.deleteById(id);
    }

    private ParametroSistema mascararSecret(ParametroSistema p) {
        if (p != null && "secret".equalsIgnoreCase(p.getTipo())
                && p.getValor() != null && !p.getValor().isBlank()) {
            ParametroSistema copia = new ParametroSistema();
            copia.setId(p.getId());
            copia.setEmpresaId(p.getEmpresaId());
            copia.setModulo(p.getModulo());
            copia.setChave(p.getChave());
            copia.setValor("***");
            copia.setTipo(p.getTipo());
            copia.setDescricao(p.getDescricao());
            copia.setAtualizadoEm(p.getAtualizadoEm());
            copia.setCriadoEm(p.getCriadoEm());
            return copia;
        }
        return p;
    }

    private String segmento(int bytes) {
        byte[] buf = new byte[bytes];
        random.nextBytes(buf);
        return HexFormat.of().formatHex(buf);
    }

    public static String sha256(String texto) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] dig = md.digest(texto.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(dig);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 indisponível", e);
        }
    }
}
