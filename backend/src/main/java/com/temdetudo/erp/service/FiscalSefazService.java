package com.temdetudo.erp.service;

import com.fincatto.documentofiscal.DFAmbiente;
import com.fincatto.documentofiscal.DFModelo;
import com.fincatto.documentofiscal.DFUnidadeFederativa;
import com.fincatto.documentofiscal.utils.DFCadeiaCertificados;
import com.fincatto.documentofiscal.nfe400.classes.statusservico.consulta.NFStatusServicoConsultaRetorno;
import com.fincatto.documentofiscal.nfe400.webservices.WSFacade;
import com.temdetudo.erp.fiscal.TemDeTudoNFeConfig;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class FiscalSefazService {

    private final FiscalCertificadoService certificadoService;
    private final JdbcTemplate jdbc;
    private final Path certPath;
    private final String certPassword;
    private final String ambienteCfg;
    private final Path cadeiaDir;
    private final String cadeiaSenha;

    public FiscalSefazService(
            FiscalCertificadoService certificadoService,
            JdbcTemplate jdbc,
            @Value("${nfe.cert.path:}") String certPath,
            @Value("${nfe.cert.password:}") String certPassword,
            @Value("${nfe.ambiente:homologacao}") String ambiente,
            @Value("${nfe.cadeia.dir:}") String cadeiaDir,
            @Value("${nfe.cadeia.password:changeit}") String cadeiaSenha
    ) {
        this.certificadoService = certificadoService;
        this.jdbc = jdbc;
        this.certPath = certPath == null || certPath.isBlank() ? null : Path.of(certPath);
        this.certPassword = certPassword == null ? "" : certPassword;
        this.ambienteCfg = ambiente == null || ambiente.isBlank() ? "homologacao" : ambiente.trim().toLowerCase();
        if (cadeiaDir != null && !cadeiaDir.isBlank()) {
            this.cadeiaDir = Path.of(cadeiaDir);
        } else if (this.certPath != null) {
            this.cadeiaDir = this.certPath.getParent();
        } else {
            this.cadeiaDir = Path.of("Certificado");
        }
        this.cadeiaSenha = cadeiaSenha == null || cadeiaSenha.isBlank() ? "changeit" : cadeiaSenha;
    }

    public Map<String, Object> status() {
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, Object> cert = certificadoService.status();
        out.put("certificado", cert);
        out.put("biblioteca", "com.github.wmixvideo:nfe:4.0.113");
        out.put("ambiente", ambienteCfg);
        out.put("emissaoHabilitada", false);
        out.put("mensagemEmissao", "Montagem/envio de NF-e ainda não ligado ao PDV; use statusServico para homologar canal SEFAZ");

        DFAmbiente ambiente = "producao".equals(ambienteCfg) ? DFAmbiente.PRODUCAO : DFAmbiente.HOMOLOGACAO;
        DFUnidadeFederativa uf = ufEmpresa();
        out.put("uf", uf.getCodigo());

        if (!Boolean.TRUE.equals(cert.get("ok"))) {
            out.put("ok", false);
            out.put("mensagem", "Certificado A1 indisponível — " + cert.get("mensagem"));
            return out;
        }

        try {
            Path cadeia = garantirCadeia(ambiente);
            out.put("cadeia", cadeia.toAbsolutePath().toString());
            out.put("cadeiaOk", true);
            TemDeTudoNFeConfig config = new TemDeTudoNFeConfig(
                    certPath, certPassword, cadeia, cadeiaSenha, uf, ambiente
            );
            WSFacade ws = new WSFacade(config);
            NFStatusServicoConsultaRetorno ret = ws.consultaStatus(uf, DFModelo.NFE);
            out.put("ok", "107".equals(ret.getStatus()));
            out.put("cStat", ret.getStatus());
            out.put("xMotivo", ret.getMotivo());
            out.put("tpAmb", ret.getAmbiente() == null ? null : ret.getAmbiente().getCodigo());
            out.put("verAplic", ret.getVersaoAplicacao());
            out.put("mensagem", "SEFAZ " + uf + ": " + ret.getStatus() + " — " + ret.getMotivo());
        } catch (Exception e) {
            out.put("ok", false);
            out.put("cadeiaOk", false);
            out.put("mensagem", "Falha ao consultar SEFAZ: " + e.getClass().getSimpleName() + " — " + trunc(e.getMessage()));
            out.put("dica", "Gere Certificado/cadeia-homologacao.jks (DFCadeiaCertificados) com JDK cacerts íntegro; A1 já ok");
        }
        return out;
    }

    private Path garantirCadeia(DFAmbiente ambiente) throws Exception {
        Files.createDirectories(cadeiaDir);
        String nome = ambiente == DFAmbiente.PRODUCAO ? "cadeia-producao.jks" : "cadeia-homologacao.jks";
        Path alvo = cadeiaDir.resolve(nome);
        if (Files.isRegularFile(alvo) && Files.size(alvo) > 0) {
            return alvo;
        }
        byte[] bytes = DFCadeiaCertificados.geraCadeiaCertificados(ambiente, cadeiaSenha);
        Files.write(alvo, bytes);
        return alvo;
    }

    private DFUnidadeFederativa ufEmpresa() {
        try {
            List<String> ufs = jdbc.query(
                    "SELECT uf FROM empresas WHERE ativo=1 OR id=1 ORDER BY id LIMIT 1",
                    (rs, i) -> rs.getString(1)
            );
            if (!ufs.isEmpty() && ufs.get(0) != null && !ufs.get(0).isBlank()) {
                return DFUnidadeFederativa.valueOfCodigo(ufs.get(0).trim().toUpperCase());
            }
        } catch (Exception ignored) {
            /* default RJ */
        }
        return DFUnidadeFederativa.RJ;
    }

    private static String trunc(String msg) {
        if (msg == null) {
            return "";
        }
        return msg.length() > 280 ? msg.substring(0, 280) : msg;
    }
}
