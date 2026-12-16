package com.temdetudo.erp.fiscal;

import com.temdetudo.erp.service.FiscalCertificadoService;
import com.temdetudo.erp.service.FiscalEmissaoService;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Properties;

/**
 * Emite NF-e mínima em homologação.
 * mvn -q exec:java -Dexec.mainClass=com.temdetudo.erp.fiscal.FiscalHomologCli -Dexec.classpathScope=runtime
 */
public final class FiscalHomologCli {

    private FiscalHomologCli() {
    }

    public static void main(String[] args) throws Exception {
        Path root = Path.of("").toAbsolutePath();
        if (root.getFileName().toString().equals("backend")) {
            root = root.getParent();
        }
        Path propsFile = root.resolve("backend/config/local.properties");
        if (!Files.isRegularFile(propsFile)) {
            propsFile = Path.of("config/local.properties");
        }
        Properties p = new Properties();
        try (var in = Files.newInputStream(propsFile)) {
            p.load(in);
        }
        String user = first(p, "DB_USERNAME", "spring.datasource.username");
        String pass = first(p, "DB_PASSWORD", "spring.datasource.password");
        String url = p.getProperty("spring.datasource.url", "jdbc:mysql://127.0.0.1:3306/temdetudo_db");
        if (url.startsWith("jdbc:mysql://")) {
            /* ok */
        } else {
            url = "jdbc:mysql://127.0.0.1:3306/temdetudo_db?useSSL=false&serverTimezone=America/Sao_Paulo";
        }
        DriverManagerDataSource ds = new DriverManagerDataSource();
        ds.setDriverClassName("com.mysql.cj.jdbc.Driver");
        ds.setUrl(url.contains("?") ? url : url + "?useSSL=false&serverTimezone=America/Sao_Paulo");
        ds.setUsername(user);
        ds.setPassword(pass);
        JdbcTemplate jdbc = new JdbcTemplate(ds);

        String certPath = p.getProperty("NFE_CERT_PATH", root.resolve("Certificado/temdetudo-a1.pfx").toString());
        String certPass = p.getProperty("NFE_CERT_PASSWORD", "");
        String cadeiaPass = p.getProperty("NFE_CADEIA_PASSWORD", "changeit");

        FiscalCertificadoService cert = new FiscalCertificadoService(jdbc, certPath, certPass, "homologacao");
        FiscalEmissaoService emissao = new FiscalEmissaoService(
                jdbc, cert, new com.fasterxml.jackson.databind.ObjectMapper(),
                certPath, certPass, "homologacao", Path.of(certPath).getParent().toString(), cadeiaPass
        );
        Map<String, Object> ret;
        if (args.length >= 2 && "nfce".equalsIgnoreCase(args[0]) && args[1].matches("\\d+")) {
            ret = emissao.emitirHomologacaoNfcePedido(Long.parseLong(args[1]));
        } else if (args.length > 0 && args[0].matches("\\d+")) {
            ret = emissao.emitirHomologacaoPedido(Long.parseLong(args[0]));
        } else {
            ret = emissao.emitirHomologacaoTeste();
        }
        System.out.println(ret);
        if (!Boolean.TRUE.equals(ret.get("ok"))) {
            System.exit(2);
        }
    }

    private static String first(Properties p, String a, String b) {
        String v = p.getProperty(a);
        if (v == null || v.isBlank()) {
            v = p.getProperty(b);
        }
        return v;
    }
}
