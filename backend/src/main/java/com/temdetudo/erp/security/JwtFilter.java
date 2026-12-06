package com.temdetudo.erp.security;

import com.temdetudo.erp.entity.ApiToken;
import com.temdetudo.erp.entity.Usuario;
import com.temdetudo.erp.repository.UsuarioRepository;
import com.temdetudo.erp.service.ConfigSistemaService;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

@Component
public class JwtFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UsuarioRepository usuarioRepository;
    private final ConfigSistemaService configSistemaService;

    public JwtFilter(
            JwtService jwtService,
            UsuarioRepository usuarioRepository,
            ConfigSistemaService configSistemaService
    ) {
        this.jwtService = jwtService;
        this.usuarioRepository = usuarioRepository;
        this.configSistemaService = configSistemaService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        if (entradaPublica(request)) {
            filterChain.doFilter(request, response);
            return;
        }

        String authorizationHeader = request.getHeader("Authorization");

        if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authorizationHeader.substring(7);

        if (jwtService.tokenValido(token)) {
            String usuarioLogin = jwtService.getUsuario(token);
            Optional<Usuario> usuarioOpt =
                    usuarioRepository.findByEmailOrUsuario(usuarioLogin, usuarioLogin);
            if (usuarioOpt.isEmpty()) {
                recusarSessao(response);
                return;
            }
            Usuario usuario = usuarioOpt.get();
            if (Boolean.FALSE.equals(usuario.getAtivo()) || Boolean.TRUE.equals(usuario.getBloqueado())) {
                recusarSessao(response);
                return;
            }
            autenticar(request, usuario, "ROLE_" + usuario.getPerfil().name());
            filterChain.doFilter(request, response);
            return;
        }

        Optional<ApiToken> apiToken = configSistemaService.autenticarTokenApi(token);
        if (apiToken.isPresent()) {
            ApiToken at = apiToken.get();
            Usuario apiUser = null;
            if (at.getUsuarioId() != null) {
                apiUser = usuarioRepository.findById(at.getUsuarioId().longValue()).orElse(null);
            }
            Object principal = apiUser != null ? apiUser : "api-token:" + at.getId();
            String role = apiUser != null ? "ROLE_" + apiUser.getPerfil().name() : "ROLE_API";
            autenticar(request, principal, role);
            filterChain.doFilter(request, response);
            return;
        }

        recusarSessao(response);
    }

    private void autenticar(HttpServletRequest request, Object principal, String role) {
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(
                        principal,
                        null,
                        List.of(new SimpleGrantedAuthority(role))
                );
        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    private static boolean entradaPublica(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return "/api/auth/login".equals(uri)
                || "/api/auth/verificar-2fa".equals(uri)
                || "/api/auth/recuperar".equals(uri)
                || "/api/auth/redefinir".equals(uri);
    }

    private void recusarSessao(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"mensagem\":\"Sua sessão expirou. Entre de novo.\"}");
    }
}