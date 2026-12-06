package com.temdetudo.erp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.temdetudo.erp.dto.NecessidadeCompraDTO;
import com.temdetudo.erp.dto.NecessidadeCompraDTO.Linha;
import com.temdetudo.erp.dto.NecessidadeCompraDTO.Opcao;
import com.temdetudo.erp.entity.Cliente;
import com.temdetudo.erp.entity.EstoqueMovimentacao;
import com.temdetudo.erp.entity.LocalEstoque;
import com.temdetudo.erp.entity.Marca;
import com.temdetudo.erp.entity.NaturezaOperacao;
import com.temdetudo.erp.entity.OrdemCompra;
import com.temdetudo.erp.entity.OrdemCompraItem;
import com.temdetudo.erp.entity.PedidoVenda;
import com.temdetudo.erp.entity.Produto;
import com.temdetudo.erp.entity.SaldoEstoque;
import com.temdetudo.erp.repository.ClienteRepository;
import com.temdetudo.erp.repository.EstoqueMovimentacaoRepository;
import com.temdetudo.erp.repository.LocalEstoqueRepository;
import com.temdetudo.erp.repository.MarcaRepository;
import com.temdetudo.erp.repository.NaturezaOperacaoRepository;
import com.temdetudo.erp.repository.OrdemCompraItemRepository;
import com.temdetudo.erp.repository.OrdemCompraRepository;
import com.temdetudo.erp.repository.PedidoVendaRepository;
import com.temdetudo.erp.repository.ProdutoRepository;
import com.temdetudo.erp.repository.SaldoEstoqueRepository;

import org.springframework.stereotype.Service;

import javax.sql.DataSource;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class NecessidadeCompraService {

    private static final Locale PT = Locale.forLanguageTag("pt-BR");
    private static final Pattern META = Pattern.compile("\\[\\[ERP:(.*?)\\]\\]", Pattern.DOTALL);
    private static final BigDecimal ZERO = BigDecimal.ZERO;

    private final ProdutoRepository produtoRepository;
    private final PedidoVendaRepository pedidoVendaRepository;
    private final OrdemCompraRepository ordemCompraRepository;
    private final OrdemCompraItemRepository ordemCompraItemRepository;
    private final EstoqueMovimentacaoRepository movimentacaoRepository;
    private final SaldoEstoqueRepository saldoEstoqueRepository;
    private final LocalEstoqueRepository localEstoqueRepository;
    private final MarcaRepository marcaRepository;
    private final NaturezaOperacaoRepository naturezaOperacaoRepository;
    private final ClienteRepository clienteRepository;
    private final DataSource dataSource;
    private final ObjectMapper mapper;

    public NecessidadeCompraService(
            ProdutoRepository produtoRepository,
            PedidoVendaRepository pedidoVendaRepository,
            OrdemCompraRepository ordemCompraRepository,
            OrdemCompraItemRepository ordemCompraItemRepository,
            EstoqueMovimentacaoRepository movimentacaoRepository,
            SaldoEstoqueRepository saldoEstoqueRepository,
            LocalEstoqueRepository localEstoqueRepository,
            MarcaRepository marcaRepository,
            NaturezaOperacaoRepository naturezaOperacaoRepository,
            ClienteRepository clienteRepository,
            DataSource dataSource,
            ObjectMapper mapper
    ) {
        this.produtoRepository = produtoRepository;
        this.pedidoVendaRepository = pedidoVendaRepository;
        this.ordemCompraRepository = ordemCompraRepository;
        this.ordemCompraItemRepository = ordemCompraItemRepository;
        this.movimentacaoRepository = movimentacaoRepository;
        this.saldoEstoqueRepository = saldoEstoqueRepository;
        this.localEstoqueRepository = localEstoqueRepository;
        this.marcaRepository = marcaRepository;
        this.naturezaOperacaoRepository = naturezaOperacaoRepository;
        this.clienteRepository = clienteRepository;
        this.dataSource = dataSource;
        this.mapper = mapper;
    }

    public NecessidadeCompraDTO consultar(
            String coberturaParam,
            String exibirParam,
            String tag,
            String fornecedor,
            String produtoFiltro,
            String natureza,
            int meses,
            Integer deposito,
            String marcaFiltro,
            String tipo,
            boolean transferencias,
            boolean saidasPrevistas,
            String situacoesParam
    ) {
        int periodo = Math.min(60, Math.max(1, meses));
        boolean cobertura = "sim".equals(normalizar(coberturaParam));
        String exibir = normalizar(exibirParam);
        if (exibir.isBlank()) {
            exibir = "todos";
        }
        String tagFiltro = normalizar(tag);
        String fornecedorFiltro = normalizar(fornecedor);
        String nomeFiltro = normalizar(produtoFiltro);
        String marcaTexto = normalizar(marcaFiltro);
        String tipoBruto = normalizar(tipo);
        String tipoFiltro = tipoBruto.isBlank() || "todos".equals(tipoBruto) ? "" : tipoDe(tipo);
        Set<String> situacoes = situacoesDe(situacoesParam);

        Map<Integer, String> marcas = nomesMarcas();
        Map<Long, String> fornecedores = nomesFornecedores();
        Map<Long, String> naturezas = nomesNaturezas();
        Map<Long, BigDecimal> entradas = entradasPrevistas();
        Map<Long, BigDecimal> saidas = new HashMap<>();
        Map<Long, BigDecimal> vendas = new HashMap<>();
        acumularPedidos(periodo, deposito, natureza, naturezas, situacoes, saidas, vendas);
        if (transferencias && deposito != null) {
            acumularTransferencias(deposito, entradas, saidas);
        }
        Map<Long, BigDecimal> saldoDeposito = deposito == null ? null : saldoDoDeposito(deposito);

        List<Produto> produtos = produtoRepository.findAll();
        Set<String> tags = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        Set<String> marcasLista = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        Set<String> fornecedoresLista = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        List<Linha> linhas = new ArrayList<>();

        for (Produto produto : produtos) {
            if (Boolean.FALSE.equals(produto.getAtivo()) || produto.getId() == null) {
                continue;
            }
            Meta meta = metaDe(produto.getObservacoes());
            tags.addAll(meta.tags);
            String nomeMarca = produto.getMarcaId() == null ? "" : marcas.getOrDefault(produto.getMarcaId(), "");
            String nomeFornecedor = produto.getFornecedorId() == null
                    ? ""
                    : fornecedores.getOrDefault(produto.getFornecedorId(), "");
            if (!nomeMarca.isBlank()) {
                marcasLista.add(nomeMarca);
            }
            if (!nomeFornecedor.isBlank()) {
                fornecedoresLista.add(nomeFornecedor);
            }
            String tipoProduto = tipoDe(meta.tipo);
            if (!tagFiltro.isBlank() && meta.tags.stream().noneMatch(item -> normalizar(item).equals(tagFiltro))) {
                continue;
            }
            if (!fornecedorFiltro.isBlank() && !contem(nomeFornecedor, fornecedorFiltro)) {
                continue;
            }
            if (!marcaTexto.isBlank() && !contem(nomeMarca, marcaTexto)) {
                continue;
            }
            if (!tipoFiltro.isBlank() && !tipoFiltro.equals(tipoProduto)) {
                continue;
            }
            String gtin = texto(produto.getCodigoBarras());
            if (!nomeFiltro.isBlank()
                    && !contem(produto.getNome(), nomeFiltro)
                    && !contem(produto.getSku(), nomeFiltro)
                    && !contem(gtin, nomeFiltro)) {
                continue;
            }

            BigDecimal fisico = saldoDeposito == null
                    ? n(produto.getEstoque())
                    : saldoDeposito.getOrDefault(produto.getId(), ZERO);
            BigDecimal entrada = entradas.getOrDefault(produto.getId(), ZERO);
            BigDecimal saida = saidas.getOrDefault(produto.getId(), ZERO);
            BigDecimal virtual = fisico.add(entrada).subtract(saida);
            BigDecimal minimo = n(produto.getEstoqueMinimo());
            BigDecimal maximo = n(produto.getEstoqueMaximo());
            BigDecimal base = saidasPrevistas ? virtual : fisico.add(entrada);
            BigDecimal vendido = vendas.getOrDefault(produto.getId(), ZERO);
            BigDecimal comprar = quantidadeComprar(cobertura, base, minimo, maximo, vendido, periodo);
            if (!passaExibir(exibir, base, minimo, fisico)) {
                continue;
            }

            Linha linha = new Linha();
            linha.setId(produto.getId());
            linha.setNome(texto(produto.getNome()));
            linha.setSku(texto(produto.getSku()));
            linha.setGtin(gtin);
            linha.setFornecedor(nomeFornecedor);
            linha.setUnidade(texto(produto.getUnidade()).isBlank() ? "UN" : texto(produto.getUnidade()));
            linha.setMarca(nomeMarca);
            linha.setLocalizacao(texto(produto.getLocalizacao()));
            linha.setNcm(texto(produto.getNcm()));
            linha.setTipo(tipoProduto);
            linha.setCustoMedio(escala(custoMedioDe(produto), 5));
            linha.setEntradasPrevistas(escala(entrada, 4));
            linha.setSaidasPrevistas(escala(saida, 4));
            linha.setEstoqueFisico(escala(fisico, 4));
            linha.setEstoqueVirtual(escala(virtual, 4));
            linha.setEstoqueMinimo(escala(minimo, 4));
            linha.setEstoqueMaximo(escala(maximo, 4));
            linha.setComprar(escala(comprar, 4));
            linha.setCoberturaDias(coberturaDias(base, vendido, periodo));
            linhas.add(linha);
        }

        linhas.sort(Comparator.comparing(Linha::getNome, Comparator.nullsLast(String::compareToIgnoreCase)));

        NecessidadeCompraDTO dto = new NecessidadeCompraDTO();
        dto.setProdutos(linhas);
        dto.setTags(new ArrayList<>(tags));
        dto.setMarcas(new ArrayList<>(marcasLista));
        dto.setFornecedores(new ArrayList<>(fornecedoresLista));
        dto.setDepositos(depositos());
        dto.setNaturezas(opcoesNatureza(naturezas));
        return dto;
    }

    private void acumularPedidos(
            int meses,
            Integer deposito,
            String natureza,
            Map<Long, String> naturezas,
            Set<String> situacoes,
            Map<Long, BigDecimal> saidas,
            Map<Long, BigDecimal> vendas
    ) {
        LocalDateTime inicio = LocalDate.now().minusMonths(meses).atStartOfDay();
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
        for (PedidoVenda pedido : pedidoVendaRepository.findByDataPedidoGreaterThanEqual(inicio)) {
            if (pedido.getDataPedido() == null || !naturezaOk(pedido, natureza, naturezas) || !depositoOk(pedido, deposito)) {
                continue;
            }
            boolean pendente = !Boolean.TRUE.equals(pedido.getEstoqueLancado());
            boolean prevista = pendente && situacaoOk(pedido.getStatus(), situacoes);
            boolean historica = !pendente && vendaHistorica(pedido);
            if (!prevista && !historica) {
                continue;
            }
            for (JsonNode item : itensDe(pedido)) {
                BigDecimal qtd = qtdItem(item);
                if (qtd.signum() <= 0) {
                    continue;
                }
                Long produtoId = produtoDoItem(item, porId, porSku);
                if (produtoId == null) {
                    continue;
                }
                if (prevista) {
                    saidas.merge(produtoId, qtd, BigDecimal::add);
                }
                if (historica) {
                    vendas.merge(produtoId, qtd, BigDecimal::add);
                }
            }
        }
    }

    private Map<Long, BigDecimal> entradasPrevistas() {
        Set<Long> abertas = new HashSet<>();
        for (OrdemCompra ordem : ordemCompraRepository.findAll()) {
            if (ordem.getId() == null) {
                continue;
            }
            String status = normalizar(ordem.getStatus());
            if (status.contains("receb") || status.contains("cancel") || status.contains("final") || status.contains("conclu")) {
                continue;
            }
            abertas.add(ordem.getId());
        }
        Map<Long, BigDecimal> entradas = new HashMap<>();
        for (OrdemCompraItem item : ordemCompraItemRepository.findAll()) {
            if (item.getProdutoId() == null || item.getOrdemId() == null || !abertas.contains(item.getOrdemId())) {
                continue;
            }
            entradas.merge(item.getProdutoId(), n(item.getQuantidade()).abs(), BigDecimal::add);
        }
        return entradas;
    }

    private void acumularTransferencias(Integer deposito, Map<Long, BigDecimal> entradas, Map<Long, BigDecimal> saidas) {
        for (EstoqueMovimentacao movimento : movimentacaoRepository.findByTipoIgnoreCase("TRANSFERENCIA")) {
            if (movimento.getProdutoId() == null) {
                continue;
            }
            String status = normalizar(movimento.getStatus());
            if (!(status.contains("pend") || status.contains("abert") || status.contains("previst"))) {
                continue;
            }
            BigDecimal qtd = n(movimento.getQuantidade()).abs();
            if (qtd.signum() <= 0) {
                continue;
            }
            if (deposito.equals(movimento.getLocalDestino())) {
                entradas.merge(movimento.getProdutoId(), qtd, BigDecimal::add);
            }
            if (deposito.equals(movimento.getLocalOrigem())) {
                saidas.merge(movimento.getProdutoId(), qtd, BigDecimal::add);
            }
        }
    }

    private Map<Long, BigDecimal> saldoDoDeposito(Integer deposito) {
        Map<Long, BigDecimal> saldos = new HashMap<>();
        for (SaldoEstoque saldo : saldoEstoqueRepository.findAll()) {
            if (saldo.getProdutoId() == null || !deposito.equals(saldo.getLocalId())) {
                continue;
            }
            saldos.merge(saldo.getProdutoId(), n(saldo.getQuantidade()), BigDecimal::add);
        }
        return saldos;
    }

    private boolean passaExibir(String exibir, BigDecimal base, BigDecimal minimo, BigDecimal fisico) {
        return switch (exibir) {
            case "abaixo-minimo", "abaixo" -> minimo.signum() > 0 && base.compareTo(minimo) < 0;
            case "com-minimo" -> minimo.signum() > 0;
            case "sem-estoque" -> fisico.signum() <= 0;
            case "com-estoque" -> fisico.signum() > 0;
            default -> true;
        };
    }

    private BigDecimal quantidadeComprar(
            boolean cobertura,
            BigDecimal base,
            BigDecimal minimo,
            BigDecimal maximo,
            BigDecimal vendido,
            int meses
    ) {
        if (cobertura && vendido.signum() > 0) {
            BigDecimal media = vendido.divide(BigDecimal.valueOf(meses), 4, RoundingMode.HALF_UP);
            BigDecimal falta = media.subtract(base);
            return falta.signum() > 0 ? falta : ZERO;
        }
        if (minimo.signum() <= 0 || base.compareTo(minimo) >= 0) {
            return ZERO;
        }
        BigDecimal alvo = maximo.compareTo(minimo) > 0 ? maximo : minimo;
        BigDecimal falta = alvo.subtract(base);
        return falta.signum() > 0 ? falta : ZERO;
    }

    private Integer coberturaDias(BigDecimal base, BigDecimal vendido, int meses) {
        if (vendido.signum() <= 0) {
            return null;
        }
        BigDecimal dias = base.max(ZERO)
                .multiply(BigDecimal.valueOf(meses * 30L))
                .divide(vendido, 0, RoundingMode.HALF_UP);
        if (dias.compareTo(BigDecimal.valueOf(9999)) > 0) {
            return 9999;
        }
        return dias.intValue();
    }

    private boolean depositoOk(PedidoVenda pedido, Integer deposito) {
        return deposito == null || deposito.equals(pedido.getLocalId());
    }

    private boolean naturezaOk(PedidoVenda pedido, String filtro, Map<Long, String> naturezas) {
        String texto = normalizar(filtro);
        if (texto.isBlank()) {
            return true;
        }
        if (pedido.getNaturezaOperacaoId() != null && texto.equals(String.valueOf(pedido.getNaturezaOperacaoId()))) {
            return true;
        }
        String nome = pedido.getNaturezaOperacao();
        if ((nome == null || nome.isBlank()) && pedido.getNaturezaOperacaoId() != null) {
            nome = naturezas.get(pedido.getNaturezaOperacaoId());
        }
        return contem(nome, texto);
    }

    private boolean situacaoOk(String status, Set<String> situacoes) {
        String texto = normalizar(status).replace('_', ' ');
        if (texto.contains("cancel") || texto.contains("recus") || texto.contains("rascunho") || texto.contains("orcament")) {
            return false;
        }
        if (situacoes.isEmpty()) {
            return true;
        }
        for (String situacao : situacoes) {
            if (texto.contains(situacao.replace('_', ' '))) {
                return true;
            }
        }
        return false;
    }

    private boolean vendaHistorica(PedidoVenda pedido) {
        String texto = normalizar(pedido.getStatus()).replace('_', ' ');
        return !texto.contains("cancel")
                && !texto.contains("recus")
                && !texto.contains("rascunho")
                && !texto.contains("orcament");
    }

    private Set<String> situacoesDe(String bruto) {
        Set<String> situacoes = new HashSet<>();
        if (bruto == null || bruto.isBlank()) {
            return situacoes;
        }
        for (String parte : bruto.split(",")) {
            String item = normalizar(parte);
            if (!item.isBlank()) {
                situacoes.add(item);
            }
        }
        return situacoes;
    }

    private List<Opcao> depositos() {
        List<Opcao> lista = new ArrayList<>();
        for (LocalEstoque local : localEstoqueRepository.findAll()) {
            if (local.getId() == null || Boolean.FALSE.equals(local.getAtivo())) {
                continue;
            }
            Opcao opcao = new Opcao();
            opcao.setId(String.valueOf(local.getId()));
            opcao.setNome(texto(local.getNome()).isBlank() ? "Depósito " + local.getId() : texto(local.getNome()));
            lista.add(opcao);
        }
        lista.sort(Comparator.comparing(Opcao::getNome, String.CASE_INSENSITIVE_ORDER));
        return lista;
    }

    private List<Opcao> opcoesNatureza(Map<Long, String> naturezas) {
        List<Opcao> lista = new ArrayList<>();
        naturezas.entrySet().stream()
                .sorted(Map.Entry.comparingByValue(String.CASE_INSENSITIVE_ORDER))
                .forEach((entrada) -> {
                    Opcao opcao = new Opcao();
                    opcao.setId(String.valueOf(entrada.getKey()));
                    opcao.setNome(entrada.getValue());
                    lista.add(opcao);
                });
        return lista;
    }

    private Map<Integer, String> nomesMarcas() {
        Map<Integer, String> nomes = new HashMap<>();
        for (Marca marca : marcaRepository.findAll()) {
            if (marca.getId() != null && marca.getNome() != null && !marca.getNome().isBlank()) {
                nomes.put(marca.getId().intValue(), marca.getNome().trim());
            }
        }
        return nomes;
    }

    private Map<Long, String> nomesNaturezas() {
        Map<Long, String> nomes = new HashMap<>();
        for (NaturezaOperacao natureza : naturezaOperacaoRepository.findAll()) {
            if (natureza.getId() == null || Boolean.FALSE.equals(natureza.getAtivo())) {
                continue;
            }
            if (natureza.getNome() != null && !natureza.getNome().isBlank()) {
                nomes.put(natureza.getId(), natureza.getNome().trim());
            }
        }
        return nomes;
    }

    private Map<Long, String> nomesFornecedores() {
        Map<Long, String> nomes = new HashMap<>();
        for (Cliente cliente : clienteRepository.findAll()) {
            if (cliente.getId() == null) {
                continue;
            }
            String tipo = cliente.getTipo() == null ? "" : cliente.getTipo().toUpperCase(PT);
            if (!tipo.contains("FORNEC")) {
                continue;
            }
            String nome = primeiro(cliente.getNomeFantasia(), cliente.getNome());
            if (!nome.isBlank()) {
                nomes.put(cliente.getId(), nome);
            }
        }
        try (var conexao = dataSource.getConnection();
             var stmt = conexao.createStatement();
             var rs = stmt.executeQuery("SELECT id, razao_social, nome_fantasia FROM fornecedores")) {
            while (rs.next()) {
                String nome = primeiro(rs.getString("nome_fantasia"), rs.getString("razao_social"));
                if (!nome.isBlank()) {
                    nomes.put(rs.getLong("id"), nome);
                }
            }
        } catch (Exception ignored) {
            /* tabela opcional */
        }
        return nomes;
    }

    private BigDecimal custoMedioDe(Produto produto) {
        if (n(produto.getCustoMedio()).signum() > 0) {
            return produto.getCustoMedio();
        }
        if (n(produto.getCusto()).signum() > 0) {
            return produto.getCusto();
        }
        return n(produto.getCustoCompra());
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

    private BigDecimal qtdItem(JsonNode item) {
        BigDecimal qtd = numero(item.get("quantidade"));
        if (qtd.signum() <= 0) {
            qtd = numero(item.get("qtd"));
        }
        return qtd;
    }

    private BigDecimal numero(JsonNode node) {
        if (node == null || node.isNull()) {
            return ZERO;
        }
        if (node.isNumber()) {
            return node.decimalValue();
        }
        try {
            String texto = node.asText("").trim();
            if (texto.contains(",") && texto.contains(".")) {
                texto = texto.replace(".", "").replace(",", ".");
            } else {
                texto = texto.replace(",", ".");
            }
            if (texto.isBlank()) {
                return ZERO;
            }
            return new BigDecimal(texto);
        } catch (Exception ex) {
            return ZERO;
        }
    }

    private Long produtoDoItem(JsonNode item, Map<Long, Produto> porId, Map<String, Long> porSku) {
        JsonNode idNode = item.get("produtoId");
        if (idNode == null || idNode.isNull()) {
            idNode = item.get("produto_id");
        }
        long id = 0;
        if (idNode != null && !idNode.isNull()) {
            if (idNode.isNumber()) {
                id = idNode.asLong();
            } else {
                try {
                    id = Long.parseLong(idNode.asText("0").replaceAll("\\.0$", ""));
                } catch (Exception ignored) {
                    id = 0;
                }
            }
        }
        if (id > 0 && porId.containsKey(id)) {
            return id;
        }
        String sku = item.path("sku").asText("").trim().toLowerCase(PT);
        if (sku.isBlank()) {
            sku = item.path("codigo").asText("").trim().toLowerCase(PT);
        }
        return sku.isBlank() ? null : porSku.get(sku);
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
                tags.forEach((tag) -> {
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

    private String primeiro(String preferido, String reserva) {
        String nome = texto(preferido);
        return nome.isBlank() ? texto(reserva) : nome;
    }

    private BigDecimal n(BigDecimal valor) {
        return valor == null ? ZERO : valor;
    }

    private BigDecimal escala(BigDecimal valor, int casas) {
        return n(valor).setScale(casas, RoundingMode.HALF_UP);
    }

    private static final class Meta {
        private String tipo = "";
        private final List<String> tags = new ArrayList<>();
    }
}
