package com.temdetudo.erp.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fincatto.documentofiscal.DFAmbiente;
import com.fincatto.documentofiscal.DFModelo;
import com.fincatto.documentofiscal.DFUnidadeFederativa;
import com.fincatto.documentofiscal.nfe.NFTipoEmissao;
import com.fincatto.documentofiscal.nfe400.classes.NFEndereco;
import com.fincatto.documentofiscal.nfe400.classes.NFFinalidade;
import com.fincatto.documentofiscal.nfe400.classes.NFModalidadeFrete;
import com.fincatto.documentofiscal.nfe400.classes.NFNotaInfoSituacaoTributariaCOFINS;
import com.fincatto.documentofiscal.nfe400.classes.NFNotaInfoSituacaoTributariaPIS;
import com.fincatto.documentofiscal.nfe400.classes.NFNotaSituacaoOperacionalSimplesNacional;
import com.fincatto.documentofiscal.nfe400.classes.NFOrigem;
import com.fincatto.documentofiscal.nfe400.classes.NFProcessoEmissor;
import com.fincatto.documentofiscal.nfe400.classes.NFProdutoCompoeValorNota;
import com.fincatto.documentofiscal.nfe400.classes.NFRegimeTributario;
import com.fincatto.documentofiscal.nfe400.classes.NFTipo;
import com.fincatto.documentofiscal.nfe400.classes.NFTipoImpressao;
import com.fincatto.documentofiscal.nfe400.classes.lote.envio.NFLoteEnvio;
import com.fincatto.documentofiscal.nfe400.classes.lote.envio.NFLoteEnvioRetorno;
import com.fincatto.documentofiscal.nfe400.classes.lote.envio.NFLoteEnvioRetornoDados;
import com.fincatto.documentofiscal.nfe400.classes.lote.envio.NFLoteIndicadorProcessamento;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFIdentificadorLocalDestinoOperacao;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFIndicadorIEDestinatario;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFIndicadorIntermediador;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFIndicadorPresencaComprador;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFMeioPagamento;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNota;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfo;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoDestinatario;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoEmitente;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoFormaPagamento;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoICMSTotal;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoIdentificacao;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItem;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemImposto;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemImpostoCOFINS;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemImpostoCOFINSNaoTributavel;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemImpostoICMS;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemImpostoICMSSN102;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemImpostoPIS;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemImpostoPISNaoTributado;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoItemProduto;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoPagamento;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoTotal;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoSuplementar;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFNotaInfoTransporte;
import com.fincatto.documentofiscal.nfe400.classes.nota.NFOperacaoConsumidorFinal;
import com.fincatto.documentofiscal.nfe400.utils.NFGeraChave;
import com.fincatto.documentofiscal.nfe400.utils.qrcode30.NFGeraQRCodeEmissaoNormal30;
import com.fincatto.documentofiscal.nfe400.webservices.WSFacade;
import com.fincatto.documentofiscal.utils.DFAssinaturaDigital;
import com.temdetudo.erp.fiscal.TemDeTudoNFeConfig;

import org.apache.commons.lang3.StringUtils;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class FiscalEmissaoService {

    private static final String DEST_HOMOLOG = "NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL";
    private static final String ITEM_HOMOLOG = "NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL";

    private final JdbcTemplate jdbc;
    private final FiscalCertificadoService certificadoService;
    private final ObjectMapper mapper;
    private final Path certPath;
    private final String certPassword;
    private final String ambienteCfg;
    private final Path cadeiaDir;
    private final String cadeiaSenha;

    public FiscalEmissaoService(
            JdbcTemplate jdbc,
            FiscalCertificadoService certificadoService,
            ObjectMapper mapper,
            @Value("${nfe.cert.path:}") String certPath,
            @Value("${nfe.cert.password:}") String certPassword,
            @Value("${nfe.ambiente:homologacao}") String ambiente,
            @Value("${nfe.cadeia.dir:}") String cadeiaDir,
            @Value("${nfe.cadeia.password:changeit}") String cadeiaSenha
    ) {
        this.jdbc = jdbc;
        this.certificadoService = certificadoService;
        this.mapper = mapper;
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

    @Transactional
    public Map<String, Object> emitirHomologacaoTeste() {
        List<Linha> linhas = List.of(new Linha("TESTE-HOM", ITEM_HOMOLOG, "48201000", "5102",
                BigDecimal.ONE, new BigDecimal("1.00")));
        return emitirHomologacaoInterno(linhas, null);
    }

    @Transactional
    public Map<String, Object> emitirHomologacaoPedido(long pedidoId) {
        Map<String, Object> out = new LinkedHashMap<>();
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT id, numero, cliente_id, cliente_nome, valor_total, detalhes, cfop, natureza_operacao, nota_fiscal_id
                FROM pedidos_venda WHERE id=?
                """,
                pedidoId
        );
        if (rows.isEmpty()) {
            out.put("ok", false);
            out.put("mensagem", "Pedido " + pedidoId + " não encontrado");
            return out;
        }
        Map<String, Object> pedido = rows.get(0);
        Object notaLigada = pedido.get("nota_fiscal_id");
        if (notaLigada != null && !String.valueOf(notaLigada).isBlank() && !"0".equals(String.valueOf(notaLigada))) {
            out.put("ok", false);
            out.put("mensagem", "Pedido já possui nota_fiscal_id=" + notaLigada);
            out.put("notaFiscalId", notaLigada);
            return out;
        }
        List<Linha> linhas = linhasDoPedido(pedido);
        if (linhas.isEmpty()) {
            out.put("ok", false);
            out.put("mensagem", "Nenhum item válido (qtd/valor) no pedido");
            return out;
        }
        // 1º item: descrição de homologação exigida em vários UF/validadores
        Linha primeiro = linhas.get(0);
        linhas.set(0, new Linha(primeiro.codigo(), ITEM_HOMOLOG, primeiro.ncm(), primeiro.cfop(),
                primeiro.quantidade(), primeiro.valorUnitario()));

        Map<String, Object> ret = emitirHomologacaoInterno(linhas, pedidoId);
        ret.put("pedidoId", pedidoId);
        ret.put("pedidoNumero", pedido.get("numero"));
        return ret;
    }

    /**
     * NFC-e (mod. 65) em homologação a partir do pedido.
     * Usa QR Code 3.0 (NT 2025.001) — sem CSC — pois a lib 4.0.113 amarra QR 2.0 ao CSC no {@code enviaLote}.
     */
    @Transactional
    public Map<String, Object> emitirHomologacaoNfcePedido(long pedidoId) {
        Map<String, Object> out = new LinkedHashMap<>();
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT id, numero, cliente_id, cliente_nome, valor_total, detalhes, cfop, natureza_operacao, nota_fiscal_id
                FROM pedidos_venda WHERE id=?
                """,
                pedidoId
        );
        if (rows.isEmpty()) {
            out.put("ok", false);
            out.put("mensagem", "Pedido " + pedidoId + " não encontrado");
            return out;
        }
        Map<String, Object> pedido = rows.get(0);
        Object notaLigada = pedido.get("nota_fiscal_id");
        if (notaLigada != null && !String.valueOf(notaLigada).isBlank() && !"0".equals(String.valueOf(notaLigada))) {
            out.put("ok", false);
            out.put("mensagem", "Pedido já possui nota_fiscal_id=" + notaLigada);
            out.put("notaFiscalId", notaLigada);
            return out;
        }
        List<Linha> linhas = linhasDoPedido(pedido);
        if (linhas.isEmpty()) {
            out.put("ok", false);
            out.put("mensagem", "Nenhum item válido (qtd/valor) no pedido");
            return out;
        }
        Linha primeiro = linhas.get(0);
        linhas.set(0, new Linha(primeiro.codigo(), ITEM_HOMOLOG, primeiro.ncm(), primeiro.cfop(),
                primeiro.quantidade(), primeiro.valorUnitario()));

        Map<String, Object> ret = emitirHomologacaoNfceInterno(linhas, pedidoId);
        ret.put("pedidoId", pedidoId);
        ret.put("pedidoNumero", pedido.get("numero"));
        return ret;
    }

    private List<Linha> linhasDoPedido(Map<String, Object> pedido) {
        List<Map<String, Object>> itensBrutos = itensDeDetalhes(str(pedido.get("detalhes"), ""));
        String cfopPedido = str(pedido.get("cfop"), "5102");
        List<Linha> linhas = new ArrayList<>();
        for (Map<String, Object> item : itensBrutos) {
            BigDecimal qtd = decimal(item.get("quantidade"), BigDecimal.ZERO);
            BigDecimal unit = decimal(item.get("valorUnitario"), BigDecimal.ZERO);
            if (qtd.compareTo(BigDecimal.ZERO) <= 0 || unit.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            String sku = str(item.get("sku"), "");
            if (sku.isBlank()) {
                sku = str(item.get("produtoId"), "ITEM");
            }
            String desc = str(item.get("descricao"), "Item");
            if (desc.length() > 120) {
                desc = desc.substring(0, 120);
            }
            String ncm = str(item.get("ncm"), "");
            Long produtoId = asLong(item.get("produtoId"));
            if ((ncm.isBlank() || !ncm.matches("\\d{8}")) && produtoId != null) {
                ncm = ncmDoProduto(produtoId);
            }
            if (ncm.isBlank() || !ncm.matches("\\d{8}")) {
                ncm = "00000000";
            }
            String cfop = str(item.get("cfop"), cfopPedido);
            if (cfop.isBlank() || !cfop.matches("\\d{4}")) {
                cfop = "5102";
            }
            linhas.add(new Linha(sku.length() > 60 ? sku.substring(0, 60) : sku, desc, ncm, cfop, qtd, unit));
        }
        return linhas;
    }

    private Map<String, Object> emitirHomologacaoNfceInterno(List<Linha> linhas, Long pedidoId) {
        Map<String, Object> out = new LinkedHashMap<>();
        if (!"homologacao".equals(ambienteCfg)) {
            out.put("ok", false);
            out.put("mensagem", "Emissão de teste só é permitida com nfe.ambiente=homologacao");
            return out;
        }
        Map<String, Object> cert = certificadoService.status();
        if (!Boolean.TRUE.equals(cert.get("ok"))) {
            out.put("ok", false);
            out.put("mensagem", "Certificado indisponível: " + cert.get("mensagem"));
            return out;
        }
        Map<String, Object> empresa = carregarEmpresa();
        if (empresa.get("ie") == null || String.valueOf(empresa.get("ie")).isBlank()) {
            out.put("ok", false);
            out.put("mensagem", "Empresa sem IE — rode fase4_empresa_emitente_from_xml.py");
            return out;
        }

        BigDecimal valorTotal = BigDecimal.ZERO;
        for (Linha l : linhas) {
            valorTotal = valorTotal.add(l.valorTotal());
        }
        valorTotal = valorTotal.setScale(2, RoundingMode.HALF_UP);

        int numero = proximoNumero("65");
        String serie = param("nfce_serie_65", "1");
        String cMun = param("nfe_codigo_municipio", "3306305");

        try {
            NFNota nota = montarNotaHomologNfce(empresa, cMun, serie, numero, linhas, valorTotal);
            Path cadeia = cadeiaDir.resolve("cadeia-homologacao.jks");
            if (!Files.isRegularFile(cadeia)) {
                out.put("ok", false);
                out.put("mensagem", "Cadeia ausente: " + cadeia);
                return out;
            }
            TemDeTudoNFeConfig config = new TemDeTudoNFeConfig(
                    certPath, certPassword, cadeia, cadeiaSenha, DFUnidadeFederativa.RJ, DFAmbiente.HOMOLOGACAO
            );
            WSFacade ws = new WSFacade(config);

            NFLoteEnvio lote = new NFLoteEnvio();
            lote.setIdLote(String.valueOf(System.currentTimeMillis() % 1_000_000_000L));
            lote.setVersao("4.00");
            lote.setIndicadorProcessamento(NFLoteIndicadorProcessamento.PROCESSAMENTO_SINCRONO);
            lote.setNotas(Collections.singletonList(nota));

            for (NFNota n : lote.getNotas()) {
                NFGeraChave geraChave = new NFGeraChave(n);
                n.getInfo().getIdentificacao().setCodigoRandomico(StringUtils.defaultIfBlank(
                        n.getInfo().getIdentificacao().getCodigoRandomico(), geraChave.geraCodigoRandomico()));
                n.getInfo().getIdentificacao().setDigitoVerificador(geraChave.getDV());
                n.getInfo().setIdentificador(geraChave.getChaveAcesso());
            }

            String assinado = new DFAssinaturaDigital(config).assinarDocumento(lote.toString());
            NFLoteEnvio loteAssinado = config.getPersister().read(NFLoteEnvio.class, assinado);
            for (NFNota n : loteAssinado.getNotas()) {
                NFGeraQRCodeEmissaoNormal30 qr = new NFGeraQRCodeEmissaoNormal30(n, config);
                NFNotaInfoSuplementar supl = new NFNotaInfoSuplementar();
                supl.setQrCode(qr.getQRCode());
                supl.setUrlConsultaChaveAcesso(qr.urlConsultaChaveAcesso());
                n.setInfoSuplementar(supl);
            }

            String xmlEnvio = loteAssinado.toString();
            NFLoteEnvioRetorno retorno = ws.enviaLoteAssinado(xmlEnvio, DFModelo.NFCE);
            String cStat = retorno.getStatus();
            String xMotivo = retorno.getMotivo();
            String protocolo = null;
            String chave = null;
            if (retorno.getProtocoloInfo() != null) {
                cStat = retorno.getProtocoloInfo().getStatus();
                xMotivo = retorno.getProtocoloInfo().getMotivo();
                protocolo = retorno.getProtocoloInfo().getNumeroProtocolo();
                chave = retorno.getProtocoloInfo().getChave();
            }
            if (chave == null && !loteAssinado.getNotas().isEmpty()) {
                chave = loteAssinado.getNotas().get(0).getInfo().getChaveAcesso();
            }

            Path xmlDir = Path.of("Olist/_extract/nfces_emitidas");
            Files.createDirectories(xmlDir);
            String xmlRel = null;
            if (chave != null) {
                Path xmlPath = xmlDir.resolve(chave + "-lote.xml");
                Files.writeString(xmlPath, xmlEnvio);
                xmlRel = xmlPath.toString().replace('\\', '/');
            }

            String statusDb = "100".equals(cStat) ? "AUTORIZADA" : "REJEITADA";
            Long id = gravarNota("65", numero, serie, chave, statusDb, valorTotal, protocolo, xMotivo, xmlRel, pedidoId);
            gravarParam("nfce_proximo_numero_65", String.valueOf(numero + 1));
            if ("100".equals(cStat) && pedidoId != null && id != null) {
                jdbc.update("UPDATE pedidos_venda SET nota_fiscal_id=? WHERE id=?", id, pedidoId);
            }

            out.put("ok", "100".equals(cStat));
            out.put("modelo", "65");
            out.put("qr", "3.0");
            out.put("id", id);
            out.put("numero", numero);
            out.put("serie", serie);
            out.put("chave", chave);
            out.put("cStat", cStat);
            out.put("xMotivo", xMotivo);
            out.put("protocolo", protocolo);
            out.put("valorTotal", valorTotal);
            out.put("itens", linhas.size());
            out.put("mensagem", cStat + " — " + xMotivo);
            return out;
        } catch (Exception e) {
            out.put("ok", false);
            out.put("mensagem", e.getClass().getSimpleName() + ": " + trunc(e.getMessage()));
            return out;
        }
    }

    private Map<String, Object> emitirHomologacaoInterno(List<Linha> linhas, Long pedidoId) {
        Map<String, Object> out = new LinkedHashMap<>();
        if (!"homologacao".equals(ambienteCfg)) {
            out.put("ok", false);
            out.put("mensagem", "Emissão de teste só é permitida com nfe.ambiente=homologacao");
            return out;
        }
        Map<String, Object> cert = certificadoService.status();
        if (!Boolean.TRUE.equals(cert.get("ok"))) {
            out.put("ok", false);
            out.put("mensagem", "Certificado indisponível: " + cert.get("mensagem"));
            return out;
        }
        Map<String, Object> empresa = carregarEmpresa();
        if (empresa.get("ie") == null || String.valueOf(empresa.get("ie")).isBlank()) {
            out.put("ok", false);
            out.put("mensagem", "Empresa sem IE — rode fase4_empresa_emitente_from_xml.py");
            return out;
        }

        BigDecimal valorTotal = BigDecimal.ZERO;
        for (Linha l : linhas) {
            valorTotal = valorTotal.add(l.valorTotal());
        }
        valorTotal = valorTotal.setScale(2, RoundingMode.HALF_UP);

        int numero = proximoNumero("55");
        String serie = param("nfe_serie_55", "1");
        String cMun = param("nfe_codigo_municipio", "3306305");

        try {
            NFNota nota = montarNotaHomolog(empresa, cMun, serie, numero, linhas, valorTotal);
            Path cadeia = cadeiaDir.resolve("cadeia-homologacao.jks");
            if (!Files.isRegularFile(cadeia)) {
                out.put("ok", false);
                out.put("mensagem", "Cadeia ausente: " + cadeia);
                return out;
            }
            TemDeTudoNFeConfig config = new TemDeTudoNFeConfig(
                    certPath, certPassword, cadeia, cadeiaSenha, DFUnidadeFederativa.RJ, DFAmbiente.HOMOLOGACAO
            );
            WSFacade ws = new WSFacade(config);
            NFLoteEnvio lote = new NFLoteEnvio();
            lote.setIdLote(String.valueOf(System.currentTimeMillis() % 1_000_000_000L));
            lote.setVersao("4.00");
            lote.setIndicadorProcessamento(NFLoteIndicadorProcessamento.PROCESSAMENTO_SINCRONO);
            lote.setNotas(Collections.singletonList(nota));

            NFLoteEnvioRetornoDados resultado = ws.enviaLote(lote);
            NFLoteEnvioRetorno retorno = resultado.getRetorno();
            String cStat = retorno.getStatus();
            String xMotivo = retorno.getMotivo();
            String protocolo = null;
            String chave = null;
            if (retorno.getProtocoloInfo() != null) {
                cStat = retorno.getProtocoloInfo().getStatus();
                xMotivo = retorno.getProtocoloInfo().getMotivo();
                protocolo = retorno.getProtocoloInfo().getNumeroProtocolo();
                chave = retorno.getProtocoloInfo().getChave();
            }
            if (chave == null && nota.getInfo() != null) {
                chave = nota.getInfo().getChaveAcesso();
            }

            Path xmlDir = Path.of("Olist/_extract/nfes_emitidas");
            Files.createDirectories(xmlDir);
            String xmlRel = null;
            if (resultado.getLoteAssinado() != null && chave != null) {
                Path xmlPath = xmlDir.resolve(chave + "-lote.xml");
                Files.writeString(xmlPath, resultado.getLoteAssinado().toString());
                xmlRel = xmlPath.toString().replace('\\', '/');
            }

            String statusDb = "100".equals(cStat) ? "AUTORIZADA" : "REJEITADA";
            Long id = gravarNota("55", numero, serie, chave, statusDb, valorTotal, protocolo, xMotivo, xmlRel, pedidoId);
            gravarParam("nfe_proximo_numero_55", String.valueOf(numero + 1));
            if ("100".equals(cStat) && pedidoId != null && id != null) {
                jdbc.update("UPDATE pedidos_venda SET nota_fiscal_id=? WHERE id=?", id, pedidoId);
            }

            out.put("ok", "100".equals(cStat));
            out.put("modelo", "55");
            out.put("id", id);
            out.put("numero", numero);
            out.put("serie", serie);
            out.put("chave", chave);
            out.put("cStat", cStat);
            out.put("xMotivo", xMotivo);
            out.put("protocolo", protocolo);
            out.put("valorTotal", valorTotal);
            out.put("itens", linhas.size());
            out.put("mensagem", cStat + " — " + xMotivo);
            return out;
        } catch (Exception e) {
            out.put("ok", false);
            out.put("mensagem", e.getClass().getSimpleName() + ": " + trunc(e.getMessage()));
            return out;
        }
    }

    private NFNota montarNotaHomologNfce(
            Map<String, Object> empresa,
            String cMun,
            String serie,
            int numero,
            List<Linha> linhas,
            BigDecimal valorTotal
    ) {
        NFNota nota = montarNotaHomolog(empresa, cMun, serie, numero, linhas, valorTotal);
        NFNotaInfoIdentificacao ide = nota.getInfo().getIdentificacao();
        ide.setModelo(DFModelo.NFCE);
        ide.setTipoImpressao(NFTipoImpressao.DANFE_NFCE);
        // NFC-e PDV: consumidor não identificado (sem destinatário)
        nota.getInfo().setDestinatario(null);
        return nota;
    }

    private NFNota montarNotaHomolog(
            Map<String, Object> empresa,
            String cMun,
            String serie,
            int numero,
            List<Linha> linhas,
            BigDecimal valorTotal
    ) {
        NFEndereco endEmit = new NFEndereco();
        endEmit.setLogradouro(str(empresa.get("logradouro"), "Avenida Visconde do Rio Branco"));
        endEmit.setNumero(str(empresa.get("numero"), "394"));
        endEmit.setBairro(str(empresa.get("bairro"), "Agua Limpa"));
        endEmit.setCodigoMunicipio(cMun);
        endEmit.setDescricaoMunicipio(str(empresa.get("cidade"), "Volta Redonda"));
        endEmit.setUf(DFUnidadeFederativa.RJ);
        endEmit.setCep(str(empresa.get("cep"), "27250250"));

        NFNotaInfoEmitente emitente = new NFNotaInfoEmitente();
        emitente.setCnpj(str(empresa.get("cnpj"), "40424076000169"));
        emitente.setRazaoSocial(str(empresa.get("razao"), "TEM DE TUDO"));
        emitente.setEndereco(endEmit);
        emitente.setInscricaoEstadual(str(empresa.get("ie"), "14373667"));
        emitente.setRegimeTributario(NFRegimeTributario.SIMPLES_NACIONAL);

        NFEndereco endDest = new NFEndereco();
        endDest.setLogradouro("Rua Teste Homologacao");
        endDest.setNumero("100");
        endDest.setBairro("Centro");
        endDest.setCodigoMunicipio(cMun);
        endDest.setDescricaoMunicipio(str(empresa.get("cidade"), "Volta Redonda"));
        endDest.setUf(DFUnidadeFederativa.RJ);
        endDest.setCep("27200000");

        NFNotaInfoDestinatario dest = new NFNotaInfoDestinatario();
        dest.setCpf("39053344705");
        dest.setRazaoSocial(DEST_HOMOLOG);
        dest.setEndereco(endDest);
        dest.setIndicadorIEDestinatario(NFIndicadorIEDestinatario.NAO_CONTRIBUINTE);

        NFNotaInfoItemImpostoICMSSN102 icmsSn = new NFNotaInfoItemImpostoICMSSN102();
        icmsSn.setOrigem(NFOrigem.NACIONAL);
        icmsSn.setSituacaoOperacaoSN(NFNotaSituacaoOperacionalSimplesNacional.CSOSN_102);
        NFNotaInfoItemImpostoICMS icms = new NFNotaInfoItemImpostoICMS();
        icms.setIcmssn102(icmsSn);

        NFNotaInfoItemImpostoPISNaoTributado pisNt = new NFNotaInfoItemImpostoPISNaoTributado();
        pisNt.setSituacaoTributaria(NFNotaInfoSituacaoTributariaPIS.OPERACAO_ISENTA_CONTRIBUICAO);
        NFNotaInfoItemImpostoPIS pis = new NFNotaInfoItemImpostoPIS();
        pis.setNaoTributado(pisNt);

        NFNotaInfoItemImpostoCOFINSNaoTributavel cofinsNt = new NFNotaInfoItemImpostoCOFINSNaoTributavel();
        cofinsNt.setSituacaoTributaria(NFNotaInfoSituacaoTributariaCOFINS.OPERACAO_ISENTA_CONTRIBUICAO);
        NFNotaInfoItemImpostoCOFINS cofins = new NFNotaInfoItemImpostoCOFINS();
        cofins.setNaoTributavel(cofinsNt);

        NFNotaInfoItemImposto imposto = new NFNotaInfoItemImposto();
        imposto.setIcms(icms);
        imposto.setPis(pis);
        imposto.setCofins(cofins);

        List<NFNotaInfoItem> itens = new ArrayList<>();
        int n = 1;
        for (Linha linha : linhas) {
            BigDecimal qtd = linha.quantidade().setScale(4, RoundingMode.HALF_UP);
            BigDecimal unit = linha.valorUnitario().setScale(10, RoundingMode.HALF_UP);
            BigDecimal bruto = linha.valorTotal();

            NFNotaInfoItemProduto produto = new NFNotaInfoItemProduto();
            produto.setCodigo(linha.codigo());
            produto.setCodigoDeBarrasGtin("SEM GTIN");
            produto.setCodigoDeBarrasGtinTributavel("SEM GTIN");
            produto.setDescricao(linha.descricao());
            produto.setNcm(linha.ncm());
            produto.setCfop(linha.cfop());
            produto.setUnidadeComercial("UN");
            produto.setQuantidadeComercial(qtd);
            produto.setValorUnitario(unit);
            produto.setValorTotalBruto(bruto);
            produto.setUnidadeTributavel("UN");
            produto.setQuantidadeTributavel(qtd);
            produto.setValorUnitarioTributavel(unit);
            produto.setCompoeValorNota(NFProdutoCompoeValorNota.SIM);

            NFNotaInfoItem item = new NFNotaInfoItem();
            item.setNumeroItem(n++);
            item.setProduto(produto);
            item.setImposto(imposto);
            itens.add(item);
        }

        NFNotaInfoICMSTotal icmsTotal = new NFNotaInfoICMSTotal();
        icmsTotal.setBaseCalculoICMS(BigDecimal.ZERO);
        icmsTotal.setValorTotalICMS(BigDecimal.ZERO);
        icmsTotal.setValorICMSDesonerado(BigDecimal.ZERO);
        icmsTotal.setBaseCalculoICMSST(BigDecimal.ZERO);
        icmsTotal.setValorTotalICMSST(BigDecimal.ZERO);
        icmsTotal.setValorTotalDosProdutosServicos(valorTotal);
        icmsTotal.setValorTotalFrete(BigDecimal.ZERO);
        icmsTotal.setValorTotalSeguro(BigDecimal.ZERO);
        icmsTotal.setValorTotalDesconto(BigDecimal.ZERO);
        icmsTotal.setValorTotalII(BigDecimal.ZERO);
        icmsTotal.setValorTotalIPI(BigDecimal.ZERO);
        icmsTotal.setValorPIS(BigDecimal.ZERO);
        icmsTotal.setValorCOFINS(BigDecimal.ZERO);
        icmsTotal.setOutrasDespesasAcessorias(BigDecimal.ZERO);
        icmsTotal.setValorTotalFundoCombatePobreza(BigDecimal.ZERO);
        icmsTotal.setValorTotalFundoCombatePobrezaST(BigDecimal.ZERO);
        icmsTotal.setValorTotalFundoCombatePobrezaSTRetido(BigDecimal.ZERO);
        icmsTotal.setValorTotalIPIDevolvido(BigDecimal.ZERO);
        icmsTotal.setValorTotalNFe(valorTotal);
        NFNotaInfoTotal total = new NFNotaInfoTotal();
        total.setIcmsTotal(icmsTotal);

        NFNotaInfoTransporte transporte = new NFNotaInfoTransporte();
        transporte.setModalidadeFrete(NFModalidadeFrete.SEM_OCORRENCIA_TRANSPORTE);

        NFNotaInfoFormaPagamento forma = new NFNotaInfoFormaPagamento();
        forma.setMeioPagamento(NFMeioPagamento.DINHEIRO);
        forma.setValorPagamento(valorTotal);
        NFNotaInfoPagamento pagamento = new NFNotaInfoPagamento();
        pagamento.setDetalhamentoFormasPagamento(Collections.singletonList(forma));

        NFNotaInfoIdentificacao ide = new NFNotaInfoIdentificacao();
        ide.setCodigoRandomico(String.format("%08d", ThreadLocalRandom.current().nextInt(100_000_000)));
        ide.setUf(DFUnidadeFederativa.RJ);
        ide.setNaturezaOperacao("Venda de mercadoria");
        ide.setModelo(DFModelo.NFE);
        ide.setSerie(serie);
        ide.setNumeroNota(String.valueOf(numero));
        ide.setDataHoraEmissao(ZonedDateTime.now());
        ide.setTipo(NFTipo.SAIDA);
        ide.setIdentificadorLocalDestinoOperacao(NFIdentificadorLocalDestinoOperacao.OPERACAO_INTERNA);
        ide.setCodigoMunicipio(cMun);
        ide.setTipoImpressao(NFTipoImpressao.DANFE_NORMAL_RETRATO);
        ide.setTipoEmissao(NFTipoEmissao.EMISSAO_NORMAL);
        ide.setAmbiente(DFAmbiente.HOMOLOGACAO);
        ide.setFinalidade(NFFinalidade.NORMAL);
        ide.setOperacaoConsumidorFinal(NFOperacaoConsumidorFinal.SIM);
        ide.setIndicadorPresencaComprador(NFIndicadorPresencaComprador.OPERACAO_PRESENCIAL);
        ide.setIndIntermed(NFIndicadorIntermediador.OPERACAO_SEM_INTERMEDIADOR);
        ide.setProgramaEmissor(NFProcessoEmissor.CONTRIBUINTE);
        ide.setVersaoEmissor("1.0");

        NFNotaInfo info = new NFNotaInfo();
        info.setVersao(new BigDecimal("4.00"));
        info.setIdentificacao(ide);
        info.setEmitente(emitente);
        info.setDestinatario(dest);
        info.setItens(itens);
        info.setTotal(total);
        info.setTransporte(transporte);
        info.setPagamento(pagamento);

        NFNota nota = new NFNota();
        nota.setInfo(info);
        return nota;
    }

    private List<Map<String, Object>> itensDeDetalhes(String bruto) {
        if (bruto == null || bruto.isBlank()) {
            return List.of();
        }
        try {
            String texto = bruto.trim();
            if (texto.startsWith("[")) {
                return mapper.readValue(texto, new TypeReference<List<Map<String, Object>>>() {});
            }
            Map<String, Object> obj = mapper.readValue(texto, new TypeReference<Map<String, Object>>() {});
            Object itens = obj.get("itens");
            if (itens instanceof List<?>) {
                return mapper.convertValue(itens, new TypeReference<List<Map<String, Object>>>() {});
            }
        } catch (Exception ignored) {
            /* detalhes inválido */
        }
        return List.of();
    }

    private String ncmDoProduto(long produtoId) {
        List<String> vals = jdbc.query(
                "SELECT ncm FROM produtos WHERE id=? LIMIT 1",
                (rs, i) -> rs.getString(1),
                produtoId
        );
        if (vals.isEmpty() || vals.get(0) == null) {
            return "";
        }
        return vals.get(0).replaceAll("\\D", "");
    }

    private Map<String, Object> carregarEmpresa() {
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT razao_social razao, nome_fantasia fantasia, cnpj, inscricao_estadual ie,
                       endereco, cidade, uf, cep, crt, telefone
                FROM empresas WHERE id=1
                """
        );
        Map<String, Object> emp = rows.isEmpty() ? new LinkedHashMap<>() : new LinkedHashMap<>(rows.get(0));
        String endereco = str(emp.get("endereco"), "");
        String[] partes = endereco.split("\\s+");
        String numero = "394";
        String logradouro = endereco;
        String bairro = str(emp.get("cidade"), "Agua Limpa");
        if (partes.length >= 3) {
            for (int i = 0; i < partes.length; i++) {
                if (partes[i].matches("\\d+[A-Za-z,]?")) {
                    numero = partes[i].replaceAll("\\D", "");
                    logradouro = String.join(" ", java.util.Arrays.copyOfRange(partes, 0, i)).trim();
                    if (i + 1 < partes.length) {
                        bairro = String.join(" ", java.util.Arrays.copyOfRange(partes, i + 1, partes.length)).trim();
                    }
                    break;
                }
            }
        }
        emp.put("logradouro", logradouro.isBlank() ? "Avenida Visconde do Rio Branco" : logradouro);
        emp.put("numero", numero.isBlank() ? "394" : numero);
        emp.put("bairro", bairro.isBlank() ? "Agua Limpa" : bairro);
        return emp;
    }

    private int proximoNumero(String modelo) {
        String chave = "55".equals(modelo) ? "nfe_proximo_numero_55" : "nfce_proximo_numero_65";
        String atual = param(chave, null);
        if (atual != null && atual.matches("\\d+")) {
            return Integer.parseInt(atual);
        }
        Integer max = jdbc.queryForObject(
                "SELECT COALESCE(MAX(numero),0)+1 FROM notas_fiscais WHERE modelo=?",
                Integer.class,
                modelo
        );
        return max == null ? 1 : max;
    }

    private Long gravarNota(
            String modelo,
            int numero,
            String serie,
            String chave,
            String status,
            BigDecimal valor,
            String protocolo,
            String msg,
            String xmlPath,
            Long pedidoId
    ) {
        jdbc.update(
                """
                INSERT INTO notas_fiscais
                  (modelo, numero, serie, chave, status, ambiente, natureza_operacao, cfop,
                   valor_produtos, valor_total, data_emissao, protocolo, xml_path, mensagem_sefaz, empresa_id,
                   pedido_id)
                VALUES (?,?,?,?,?, 'homologacao', 'Venda de mercadoria', '5102',
                        ?,?, NOW(), ?, ?, ?, 1, ?)
                """,
                modelo, numero, serie, chave, status, valor, valor, protocolo, xmlPath, trunc(msg),
                pedidoId
        );
        Long id = jdbc.query(
                "SELECT id FROM notas_fiscais WHERE chave=? ORDER BY id DESC LIMIT 1",
                rs -> rs.next() ? rs.getLong(1) : null,
                chave
        );
        if (id != null) {
            return id;
        }
        return jdbc.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
    }

    private String param(String chave, String def) {
        List<String> vals = jdbc.query(
                "SELECT valor FROM parametros_sistema WHERE empresa_id=1 AND modulo='fiscal' AND chave=? LIMIT 1",
                (rs, i) -> rs.getString(1),
                chave
        );
        if (vals.isEmpty() || vals.get(0) == null || vals.get(0).isBlank()) {
            return def;
        }
        return vals.get(0);
    }

    private void gravarParam(String chave, String valor) {
        jdbc.update(
                """
                INSERT INTO parametros_sistema (empresa_id, modulo, chave, valor, atualizado_em)
                VALUES (1,'fiscal',?,?,NOW())
                ON DUPLICATE KEY UPDATE valor=VALUES(valor), atualizado_em=NOW()
                """,
                chave, valor
        );
    }

    private static BigDecimal decimal(Object v, BigDecimal def) {
        if (v == null) {
            return def;
        }
        if (v instanceof BigDecimal bd) {
            return bd;
        }
        if (v instanceof Number n) {
            return BigDecimal.valueOf(n.doubleValue());
        }
        try {
            return new BigDecimal(String.valueOf(v).trim().replace(",", "."));
        } catch (Exception e) {
            return def;
        }
    }

    private static Long asLong(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof Number n) {
            return n.longValue();
        }
        try {
            String s = String.valueOf(v).trim();
            if (s.isEmpty()) {
                return null;
            }
            return Long.parseLong(s.replaceAll("\\.0$", ""));
        } catch (Exception e) {
            return null;
        }
    }

    private static String str(Object v, String def) {
        if (v == null) {
            return def;
        }
        String s = String.valueOf(v).trim();
        return s.isEmpty() ? def : s;
    }

    private static String trunc(String msg) {
        if (msg == null) {
            return null;
        }
        return msg.length() > 480 ? msg.substring(0, 480) : msg;
    }

    private record Linha(
            String codigo,
            String descricao,
            String ncm,
            String cfop,
            BigDecimal quantidade,
            BigDecimal valorUnitario
    ) {
        BigDecimal valorTotal() {
            return quantidade.multiply(valorUnitario).setScale(2, RoundingMode.HALF_UP);
        }
    }
}
