package com.temdetudo.erp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.temdetudo.erp.dto.GiroEstoqueDTO;
import com.temdetudo.erp.dto.GiroEstoqueDTO.Linha;
import com.temdetudo.erp.entity.EstoqueMovimentacao;
import com.temdetudo.erp.entity.NotaEntrada;
import com.temdetudo.erp.entity.NotaEntradaItem;
import com.temdetudo.erp.entity.PedidoVenda;
import com.temdetudo.erp.entity.Produto;
import com.temdetudo.erp.estoque.EstoqueOrigem;
import com.temdetudo.erp.repository.EstoqueMovimentacaoRepository;
import com.temdetudo.erp.repository.NotaEntradaItemRepository;
import com.temdetudo.erp.repository.NotaEntradaRepository;
import com.temdetudo.erp.repository.PedidoVendaRepository;
import com.temdetudo.erp.repository.ProdutoRepository;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class GiroEstoqueService {

    private static final Locale PT = Locale.forLanguageTag("pt-BR");
    private static final Pattern META = Pattern.compile("\\[\\[ERP:(.*?)\\]\\]", Pattern.DOTALL);
    private static final List<String> TIPOS_PADRAO = List.of(
            "simples", "kits", "fabricado", "materia-prima", "variacoes"
    );

    private final ProdutoRepository produtoRepository;
    private final PedidoVendaRepository pedidoVendaRepository;
    private final EstoqueMovimentacaoRepository movimentacaoRepository;
    private final NotaEntradaRepository notaEntradaRepository;
    private final NotaEntradaItemRepository notaEntradaItemRepository;
    private final ObjectMapper mapper;

    public GiroEstoqueService(
            ProdutoRepository produtoRepository,
            PedidoVendaRepository pedidoVendaRepository,
            EstoqueMovimentacaoRepository movimentacaoRepository,
            NotaEntradaRepository notaEntradaRepository,
            NotaEntradaItemRepository notaEntradaItemRepository,
            ObjectMapper mapper
    ) {
        this.produtoRepository = produtoRepository;
        this.pedidoVendaRepository = pedidoVendaRepository;
        this.movimentacaoRepository = movimentacaoRepository;
        this.notaEntradaRepository = notaEntradaRepository;
        this.notaEntradaItemRepository = notaEntradaItemRepository;
        this.mapper = mapper;
    }

    public GiroEstoqueDTO consultar(
            String deBruto,
            String ateBruto,
            String categoria,
            String tag,
            String tipo,
            boolean saldoZerado
    ) {
        LocalDate hoje = LocalDate.now();
        LocalDate de = dataOu(deBruto, hoje.withDayOfMonth(1));
        LocalDate ate = dataOu(ateBruto, hoje.withDayOfMonth(hoje.lengthOfMonth()));
        if (ate.isBefore(de)) {
            LocalDate troca = de;
            de = ate;
            ate = troca;
        }
        long dias = ChronoUnit.DAYS.between(de, ate);
        if (dias < 1) {
            dias = 1;
        }

        LocalDateTime inicio = de.atStartOfDay();
        LocalDateTime fimExclusivo = ate.plusDays(1).atStartOfDay();

        Map<Long, BigDecimal> vendas = vendasNoPeriodo(inicio, fimExclusivo);
        Map<Long, List<EstoqueMovimentacao>> movimentos = movimentosDesde(inicio);
        Map<Long, Compra> compras = datasCompra();

        String categoriaFiltro = normalizar(categoria);
        String tagFiltro = normalizar(tag);
        String tipoBruto = normalizar(tipo);
        String tipoFiltro = tipoBruto.isBlank() || "todos".equals(tipoBruto) ? "" : tipoDe(tipo);

        Set<String> categorias = new LinkedHashSet<>();
        Set<String> tags = new LinkedHashSet<>();
        Set<String> tipos = new LinkedHashSet<>(TIPOS_PADRAO);
        List<Linha> linhas = new ArrayList<>();

        for (Produto produto : produtoRepository.findAll()) {
            if (Boolean.FALSE.equals(produto.getAtivo()) || produto.getId() == null) {
                continue;
            }
            Meta meta = metaDe(produto.getObservacoes());
            String tipoProduto = tipoDe(meta.tipo);
            String nomeCategoria = texto(produto.getCategoria());
            if (!nomeCategoria.isBlank()) {
                categorias.add(nomeCategoria);
            }
            tags.addAll(meta.tags);
            tipos.add(tipoProduto);

            BigDecimal saldoAtual = n(produto.getEstoque());
            BigDecimal[] saldos = saldosNoPeriodo(
                    saldoAtual,
                    movimentos.getOrDefault(produto.getId(), List.of()),
                    inicio,
                    fimExclusivo
            );
            BigDecimal saldoInicial = saldos[0];
            BigDecimal saldoFinal = saldos[1];
            if (!saldoZerado && saldoFinal.compareTo(new BigDecimal("0.0001")) <= 0) {
                continue;
            }
            if (!categoriaFiltro.isBlank() && !contem(nomeCategoria, categoriaFiltro)) {
                continue;
            }
            if (!tagFiltro.isBlank() && meta.tags.stream().noneMatch(item -> contem(item, tagFiltro))) {
                continue;
            }
            if (!tipoFiltro.isBlank() && !tipoFiltro.equals(tipoProduto)) {
                continue;
            }

            BigDecimal vendido = vendas.getOrDefault(produto.getId(), BigDecimal.ZERO);
            BigDecimal estoqueMedio = saldoInicial.add(saldoFinal)
                    .divide(new BigDecimal("2"), 4, RoundingMode.HALF_UP);
            if (estoqueMedio.compareTo(BigDecimal.ZERO) < 0) {
                estoqueMedio = BigDecimal.ZERO;
            }
            BigDecimal giro = BigDecimal.ZERO;
            BigDecimal dsi = BigDecimal.ZERO;
            if (estoqueMedio.compareTo(BigDecimal.ZERO) > 0) {
                giro = vendido.divide(estoqueMedio, 4, RoundingMode.HALF_UP);
                if (vendido.compareTo(BigDecimal.ZERO) > 0) {
                    dsi = estoqueMedio
                            .divide(vendido, 6, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(dias));
                }
            }

            Linha linha = new Linha();
            linha.setId(produto.getId());
            linha.setNome(texto(produto.getNome()));
            linha.setSku(texto(produto.getSku()));
            Compra compra = compras.get(produto.getId());
            if (compra == null && produto.getOrigemId() != null) {
                compra = compras.get(produto.getOrigemId());
            }
            linha.setDataCompra(compra == null || compra.data == null ? null : compra.data.toString());
            linha.setNotaFiscal(compra == null ? null : compra.notaFiscal);
            linha.setNotaEntradaId(compra == null ? null : compra.notaId);
            linha.setCategoria(nomeCategoria);
            linha.setTipo(tipoProduto);
            linha.setTags(meta.tags);
            linha.setEstoqueAtual(escala(saldoAtual));
            linha.setEstoqueMedio(escala(estoqueMedio));
            linha.setVendas(escala(vendido));
            linha.setGiro(escala(giro));
            linha.setDsi(escala(dsi));
            linha.setSaldoFinal(escala(saldoFinal));
            linhas.add(linha);
        }

        linhas.sort(Comparator.comparing(Linha::getNome, Comparator.nullsLast(String::compareToIgnoreCase)));

        GiroEstoqueDTO dto = new GiroEstoqueDTO();
        dto.setDe(de.toString());
        dto.setAte(ate.toString());
        dto.setDias(dias);
        dto.setCategorias(categorias.stream().sorted(String::compareToIgnoreCase).toList());
        dto.setTags(tags.stream().sorted(String::compareToIgnoreCase).toList());
        dto.setTipos(new ArrayList<>(tipos));
        dto.setProdutos(linhas);
        return dto;
    }

    private Map<Long, Compra> datasCompra() {
        Map<Long, Compra> compras = new HashMap<>();
        Map<Long, Compra> notas = new HashMap<>();
        for (NotaEntrada nota : notaEntradaRepository.findAll()) {
            if (nota.getId() == null || cancelada(nota.getStatus())) {
                continue;
            }
            LocalDate data = dataEntradaNota(nota);
            if (data == null) {
                continue;
            }
            Compra compra = new Compra();
            compra.data = data;
            compra.notaFiscal = texto(nota.getNumeroNf());
            compra.notaId = nota.getId();
            notas.put(nota.getId(), compra);
        }
        for (NotaEntradaItem item : notaEntradaItemRepository.findAll()) {
            if (item.getProdutoId() == null) {
                continue;
            }
            Compra nota = notas.get(item.getNotaEntradaId());
            if (nota != null) {
                registrarCompra(compras, item.getProdutoId(), nota);
            }
        }
        for (EstoqueMovimentacao movimento : movimentacaoRepository.findByTipoIgnoreCase("ENTRADA")) {
            if (movimento.getProdutoId() == null || cancelada(movimento.getStatus())) {
                continue;
            }
            String origem = movimento.getOrigem() == null ? "" : movimento.getOrigem().toUpperCase(PT);
            if (!EstoqueOrigem.NF.equals(origem) || movimento.getOrigemId() == null) {
                continue;
            }
            Compra nota = notas.get(movimento.getOrigemId());
            if (nota != null) {
                registrarCompra(compras, movimento.getProdutoId(), nota);
            }
        }
        return compras;
    }

    private LocalDate dataEntradaNota(NotaEntrada nota) {
        if (nota.getDataEntrada() != null) {
            return nota.getDataEntrada().toLocalDate();
        }
        return nota.getDataEmissao() == null ? null : nota.getDataEmissao().toLocalDate();
    }

    private void registrarCompra(Map<Long, Compra> compras, Long produtoId, Compra compra) {
        if (produtoId == null || compra == null || compra.data == null) {
            return;
        }
        compras.merge(produtoId, compra, (atual, candidata) -> {
            if (candidata.data.isAfter(atual.data)) {
                return candidata;
            }
            if (candidata.data.isEqual(atual.data) && texto(atual.notaFiscal).isBlank() && !texto(candidata.notaFiscal).isBlank()) {
                return candidata;
            }
            return atual;
        });
    }

    private boolean cancelada(String status) {
        String texto = status == null ? "" : status.toUpperCase(PT);
        return texto.contains("CANCEL") || texto.contains("EXCLU") || texto.contains("ESTORN");
    }

    private Map<Long, BigDecimal> vendasNoPeriodo(LocalDateTime inicio, LocalDateTime fimExclusivo) {
        Map<Long, Produto> porId = new HashMap<>();
        Map<String, Long> porSku = new HashMap<>();
        for (Produto produto : produtoRepository.findAll()) {
            if (produto.getId() == null) {
                continue;
            }
            porId.put(produto.getId(), produto);
            if (produto.getSku() != null && !produto.getSku().isBlank()) {
                porSku.putIfAbsent(produto.getSku().trim().toLowerCase(PT), produto.getId());
            }
        }
        Map<Long, BigDecimal> vendas = new HashMap<>();
        for (PedidoVenda pedido : pedidoVendaRepository.findByDataPedidoGreaterThanEqual(inicio)) {
            if (!vendaValida(pedido) || pedido.getDataPedido() == null) {
                continue;
            }
            if (!pedido.getDataPedido().isBefore(fimExclusivo)) {
                continue;
            }
            for (JsonNode item : itensDe(pedido)) {
                BigDecimal qtd = n(item.path("quantidade").asText(null));
                if (qtd.compareTo(BigDecimal.ZERO) <= 0) {
                    qtd = n(item.path("qtd").asText(null));
                }
                if (qtd.compareTo(BigDecimal.ZERO) <= 0) {
                    continue;
                }
                Long produtoId = produtoDoItem(item, porId, porSku);
                if (produtoId == null) {
                    continue;
                }
                vendas.merge(produtoId, qtd, BigDecimal::add);
            }
        }
        return vendas;
    }

    private Map<Long, List<EstoqueMovimentacao>> movimentosDesde(LocalDateTime inicio) {
        Map<Long, List<EstoqueMovimentacao>> mapa = new HashMap<>();
        for (EstoqueMovimentacao movimento : movimentacaoRepository
                .findByDataMovimentoGreaterThanEqualOrderByDataMovimentoAscIdAsc(inicio)) {
            if (movimento.getProdutoId() == null || movimento.getDataMovimento() == null) {
                continue;
            }
            String status = movimento.getStatus() == null ? "" : movimento.getStatus().toUpperCase(PT);
            if (status.contains("ESTORN") || status.contains("CANCEL")) {
                continue;
            }
            mapa.computeIfAbsent(movimento.getProdutoId(), chave -> new ArrayList<>()).add(movimento);
        }
        return mapa;
    }

    private BigDecimal[] saldosNoPeriodo(
            BigDecimal saldoAtual,
            List<EstoqueMovimentacao> movimentos,
            LocalDateTime inicio,
            LocalDateTime fimExclusivo
    ) {
        BigDecimal depois = BigDecimal.ZERO;
        BigDecimal durante = BigDecimal.ZERO;
        for (EstoqueMovimentacao movimento : movimentos) {
            BigDecimal efeito = efeitoDe(movimento);
            if (!movimento.getDataMovimento().isBefore(fimExclusivo)) {
                depois = depois.add(efeito);
            } else if (!movimento.getDataMovimento().isBefore(inicio)) {
                durante = durante.add(efeito);
            }
        }
        BigDecimal saldoFinal = saldoAtual.subtract(depois);
        BigDecimal saldoInicial = saldoFinal.subtract(durante);
        return new BigDecimal[] { saldoInicial, saldoFinal };
    }

    private BigDecimal efeitoDe(EstoqueMovimentacao movimento) {
        if (movimento.getSaldoAnterior() != null && movimento.getSaldoPosterior() != null) {
            return movimento.getSaldoPosterior().subtract(movimento.getSaldoAnterior());
        }
        BigDecimal qtd = n(movimento.getQuantidade());
        String tipo = movimento.getTipo() == null ? "" : movimento.getTipo().toUpperCase(PT);
        return switch (tipo) {
            case "SAIDA", "PERDA" -> qtd.abs().negate();
            case "ESTORNO", "AJUSTE", "BALANCO" -> qtd;
            case "TRANSFERENCIA" -> BigDecimal.ZERO;
            default -> qtd.abs();
        };
    }

    private Long produtoDoItem(JsonNode item, Map<Long, Produto> porId, Map<String, Long> porSku) {
        long id = item.path("produtoId").asLong(item.path("produto_id").asLong(0));
        if (id > 0 && porId.containsKey(id)) {
            return id;
        }
        String sku = item.path("sku").asText("").trim().toLowerCase(PT);
        if (sku.isBlank()) {
            sku = item.path("codigo").asText("").trim().toLowerCase(PT);
        }
        return sku.isBlank() ? null : porSku.get(sku);
    }

    private List<JsonNode> itensDe(PedidoVenda pedido) {
        String bruto = pedido.getDetalhes();
        if (bruto == null || bruto.isBlank()) {
            return List.of();
        }
        try {
            JsonNode raiz = mapper.readTree(bruto);
            JsonNode itens = raiz.isArray() ? raiz : raiz.path("itens");
            if (!itens.isArray()) {
                return List.of();
            }
            List<JsonNode> lista = new ArrayList<>();
            itens.forEach(lista::add);
            return lista;
        } catch (Exception ex) {
            return List.of();
        }
    }

    private boolean vendaValida(PedidoVenda pedido) {
        String status = pedido.getStatus() == null ? "" : pedido.getStatus().toUpperCase(PT);
        if (status.contains("CANCEL") || status.contains("RECUS") || status.contains("RASCUNHO")) {
            return false;
        }
        return !status.contains("ORCAMENT") && !status.contains("ORÇAMENT");
    }

    private Meta metaDe(String observacoes) {
        Meta meta = new Meta();
        if (observacoes == null || observacoes.isBlank()) {
            return meta;
        }
        Matcher matcher = META.matcher(observacoes);
        if (!matcher.find()) {
            return meta;
        }
        try {
            JsonNode json = mapper.readTree(matcher.group(1));
            meta.tipo = json.path("tipo").asText("");
            JsonNode tags = json.path("tags");
            if (tags.isArray()) {
                tags.forEach(tag -> {
                    String nome = tag.asText("").trim();
                    if (!nome.isBlank()) {
                        meta.tags.add(nome);
                    }
                });
            }
        } catch (Exception ignored) {
            /* meta inválida */
        }
        return meta;
    }

    private String tipoDe(String bruto) {
        String tipo = normalizar(bruto);
        if (tipo.isBlank() || tipo.equals("s") || tipo.equals("simples")) {
            return "simples";
        }
        if (tipo.equals("k") || tipo.contains("kit")) {
            return "kits";
        }
        if (tipo.equals("f") || tipo.contains("fabric")) {
            return "fabricado";
        }
        if (tipo.equals("m") || tipo.equals("mp") || tipo.contains("materia")) {
            return "materia-prima";
        }
        if (tipo.equals("v") || tipo.contains("variac")) {
            return "variacoes";
        }
        return tipo;
    }

    private boolean contem(String valor, String filtro) {
        return normalizar(valor).contains(filtro);
    }

    private String normalizar(String valor) {
        if (valor == null) {
            return "";
        }
        return java.text.Normalizer.normalize(valor, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .trim()
                .toLowerCase(PT);
    }

    private String texto(String valor) {
        return valor == null ? "" : valor.trim();
    }

    private LocalDate dataOu(String bruto, LocalDate padrao) {
        if (bruto == null || bruto.isBlank()) {
            return padrao;
        }
        try {
            return LocalDate.parse(bruto.trim());
        } catch (Exception ex) {
            return padrao;
        }
    }

    private BigDecimal n(Object valor) {
        if (valor == null) {
            return BigDecimal.ZERO;
        }
        if (valor instanceof BigDecimal numero) {
            return numero;
        }
        if (valor instanceof Number numero) {
            return BigDecimal.valueOf(numero.doubleValue());
        }
        String texto = String.valueOf(valor).trim();
        if (texto.isBlank() || "null".equals(texto)) {
            return BigDecimal.ZERO;
        }
        try {
            return new BigDecimal(texto.replace(",", "."));
        } catch (Exception ex) {
            return BigDecimal.ZERO;
        }
    }

    private BigDecimal escala(BigDecimal valor) {
        return n(valor).setScale(2, RoundingMode.HALF_UP);
    }

    private static class Compra {
        private LocalDate data;
        private String notaFiscal;
        private Long notaId;
    }

    private static class Meta {
        private String tipo = "";
        private final List<String> tags = new ArrayList<>();
    }
}
