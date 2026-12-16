package com.temdetudo.erp.fiscal;

import com.fincatto.documentofiscal.DFAmbiente;
import com.fincatto.documentofiscal.DFModelo;
import com.fincatto.documentofiscal.DFUnidadeFederativa;
import com.fincatto.documentofiscal.nfe400.classes.statusservico.consulta.NFStatusServicoConsultaRetorno;
import com.fincatto.documentofiscal.nfe400.webservices.WSFacade;
import com.fincatto.documentofiscal.utils.DFCadeiaCertificados;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

/**
 * Smoke CLI: gera cadeia e consulta status SEFAZ (homologação).
 * Uso: mvn -q exec:java -Dexec.mainClass=com.temdetudo.erp.fiscal.FiscalSefazCli
 */
public final class FiscalSefazCli {

    private FiscalSefazCli() {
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
        Path cert = Path.of(p.getProperty("NFE_CERT_PATH", root.resolve("Certificado/temdetudo-a1.pfx").toString()));
        String senha = p.getProperty("NFE_CERT_PASSWORD", "");
        String cadeiaSenha = p.getProperty("NFE_CADEIA_PASSWORD", "changeit");
        Path cadeiaDir = cert.getParent();
        Path cadeia = cadeiaDir.resolve("cadeia-homologacao.jks");
        if (!Files.isRegularFile(cadeia) || Files.size(cadeia) == 0) {
            System.out.println("Gerando cadeia homologacao...");
            byte[] bytes = DFCadeiaCertificados.geraCadeiaCertificados(DFAmbiente.HOMOLOGACAO, cadeiaSenha);
            Files.write(cadeia, bytes);
        }
        TemDeTudoNFeConfig config = new TemDeTudoNFeConfig(
                cert, senha, cadeia, cadeiaSenha, DFUnidadeFederativa.RJ, DFAmbiente.HOMOLOGACAO
        );
        WSFacade ws = new WSFacade(config);
        NFStatusServicoConsultaRetorno ret = ws.consultaStatus(DFUnidadeFederativa.RJ, DFModelo.NFE);
        System.out.println("cStat=" + ret.getStatus());
        System.out.println("xMotivo=" + ret.getMotivo());
        System.out.println("verAplic=" + ret.getVersaoAplicacao());
        System.out.println("ok=" + "107".equals(ret.getStatus()));
    }
}
