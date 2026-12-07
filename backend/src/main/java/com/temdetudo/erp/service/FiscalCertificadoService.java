package com.temdetudo.erp.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.cert.X509Certificate;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class FiscalCertificadoService {

    private static final Pattern CNPJ_DN = Pattern.compile("(\\d{14})");
    private static final DateTimeFormatter DIA = DateTimeFormatter.ISO_LOCAL_DATE;

    private final JdbcTemplate jdbc;
    private final Path certPath;
    private final String certPassword;
    private final String ambiente;

    public FiscalCertificadoService(
            JdbcTemplate jdbc,
            @Value("${nfe.cert.path:}") String certPath,
            @Value("${nfe.cert.password:}") String certPassword,
            @Value("${nfe.ambiente:homologacao}") String ambiente
    ) {
        this.jdbc = jdbc;
        this.certPath = certPath == null || certPath.isBlank() ? null : Path.of(certPath);
        this.certPassword = certPassword == null ? "" : certPassword;
        this.ambiente = ambiente == null || ambiente.isBlank() ? "homologacao" : ambiente.trim().toLowerCase();
    }

    public Map<String, Object> status() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ambiente", ambiente);
        out.put("pathConfigurado", certPath != null);
        out.put("arquivoExiste", certPath != null && Files.isRegularFile(certPath));
        if (certPath == null) {
            out.put("ok", false);
            out.put("mensagem", "NFE_CERT_PATH não configurado em local.properties");
            return out;
        }
        out.put("arquivo", certPath.getFileName().toString());
        if (!Files.isRegularFile(certPath)) {
            out.put("ok", false);
            out.put("mensagem", "Arquivo do certificado não encontrado");
            return out;
        }
        if (certPassword.isBlank()) {
            out.put("ok", false);
            out.put("mensagem", "NFE_CERT_PASSWORD não configurado");
            return out;
        }
        try {
            X509Certificate cert = carregarCertificado();
            LocalDate validade = Instant.ofEpochMilli(cert.getNotAfter().getTime())
                    .atZone(ZoneId.systemDefault()).toLocalDate();
            LocalDate inicio = Instant.ofEpochMilli(cert.getNotBefore().getTime())
                    .atZone(ZoneId.systemDefault()).toLocalDate();
            String subject = cert.getSubjectX500Principal().getName();
            String cnpj = extrairCnpj(subject);
            boolean vigente = !LocalDate.now().isAfter(validade) && !LocalDate.now().isBefore(inicio);
            out.put("ok", vigente);
            out.put("sujeito", subject);
            out.put("cnpjCertificado", cnpj);
            out.put("validoDe", inicio.format(DIA));
            out.put("validoAte", validade.format(DIA));
            out.put("vigente", vigente);
            out.put("mensagem", vigente
                    ? "Certificado A1 carregado e vigente (" + ambiente + ")"
                    : "Certificado fora da validade");
            sincronizarEmpresa(cnpj, validade, vigente);
        } catch (Exception e) {
            out.put("ok", false);
            out.put("mensagem", "Falha ao abrir PKCS#12: " + e.getClass().getSimpleName());
        }
        return out;
    }

    public KeyStore keyStore() throws Exception {
        if (certPath == null || !Files.isRegularFile(certPath)) {
            throw new IllegalStateException("Certificado A1 não configurado");
        }
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream in = Files.newInputStream(certPath)) {
            ks.load(in, certPassword.toCharArray());
        }
        return ks;
    }

    public X509Certificate carregarCertificado() throws Exception {
        KeyStore ks = keyStore();
        Enumeration<String> aliases = ks.aliases();
        while (aliases.hasMoreElements()) {
            String alias = aliases.nextElement();
            if (ks.isKeyEntry(alias)) {
                return (X509Certificate) ks.getCertificate(alias);
            }
        }
        aliases = ks.aliases();
        if (aliases.hasMoreElements()) {
            return (X509Certificate) ks.getCertificate(aliases.nextElement());
        }
        throw new IllegalStateException("Nenhum certificado no PKCS#12");
    }

    public String ambiente() {
        return ambiente;
    }

    private void sincronizarEmpresa(String cnpj, LocalDate validade, boolean vigente) {
        try {
            String meta = "A1 PKCS12; arquivo=" + certPath.getFileName()
                    + "; validade=" + validade.format(DIA)
                    + "; vigente=" + vigente
                    + "; ambiente=" + ambiente;
            if (cnpj != null && !cnpj.isBlank()) {
                jdbc.update(
                        "UPDATE empresas SET certificado_meta=?, ambiente_nf=?, atualizado_em=NOW() WHERE REPLACE(REPLACE(REPLACE(IFNULL(cnpj,''),'.',''),'-',''),'/','')=? OR cnpj=?",
                        meta, ambiente, cnpj, cnpj
                );
            } else {
                jdbc.update(
                        "UPDATE empresas SET certificado_meta=?, ambiente_nf=?, atualizado_em=NOW() WHERE cnpj='40424076000169' OR id=(SELECT id FROM (SELECT MIN(id) id FROM empresas) t)",
                        meta, ambiente
                );
            }
        } catch (Exception ignored) {
            /* status da API não depende do update */
        }
    }

    private static String extrairCnpj(String subject) {
        if (subject == null) {
            return null;
        }
        Matcher m = CNPJ_DN.matcher(subject.replaceAll("\\D", ""));
        if (m.find()) {
            return m.group(1);
        }
        return null;
    }
}
