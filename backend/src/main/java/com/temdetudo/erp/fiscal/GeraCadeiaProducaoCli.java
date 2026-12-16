package com.temdetudo.erp.fiscal;

import com.fincatto.documentofiscal.DFAmbiente;
import com.fincatto.documentofiscal.utils.DFCadeiaCertificados;

import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Gera {@code Certificado/cadeia-producao.jks} sem alterar {@code nfe.ambiente}.
 * mvn -q exec:java -Dexec.mainClass=com.temdetudo.erp.fiscal.GeraCadeiaProducaoCli -Dexec.classpathScope=runtime
 */
public final class GeraCadeiaProducaoCli {

    private GeraCadeiaProducaoCli() {
    }

    public static void main(String[] args) throws Exception {
        Path root = Path.of("").toAbsolutePath();
        if (root.getFileName().toString().equals("backend")) {
            root = root.getParent();
        }
        Path dest = args.length > 0 ? Path.of(args[0]) : root.resolve("Certificado/cadeia-producao.jks");
        String senha = args.length > 1 ? args[1] : "changeit";
        byte[] bytes = DFCadeiaCertificados.geraCadeiaCertificados(DFAmbiente.PRODUCAO, senha);
        Files.createDirectories(dest.getParent());
        Files.write(dest, bytes);
        System.out.println("ok " + dest.toAbsolutePath() + " bytes=" + bytes.length);
    }
}
