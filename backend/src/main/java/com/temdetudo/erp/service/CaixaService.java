package com.temdetudo.erp.service;

import com.temdetudo.erp.entity.Caixa;
import com.temdetudo.erp.repository.CaixaRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class CaixaService {

    private final CaixaRepository caixas;
    private final JdbcTemplate jdbc;
    private final AuditoriaService auditoria;
    private final CaixaBloqueioService bloqueios;

    public CaixaService(CaixaRepository caixas, JdbcTemplate jdbc, AuditoriaService auditoria, CaixaBloqueioService bloqueios) {
        this.caixas = caixas;
        this.jdbc = jdbc;
        this.auditoria = auditoria;
        this.bloqueios = bloqueios;
    }

    public List<Caixa> listar(String data, String de, String ate, String conta, String busca, String refinar, String tipoData) {
        LocalDate inicio = parseData(de);
        LocalDate fim = parseData(ate);
        if (data != null && !data.isBlank()) {
            inicio = parseData(data);
            fim = inicio;
        }
        if (inicio == null && fim == null && texto(data).isBlank() && texto(de).isBlank() && texto(ate).isBlank()
                && texto(conta).isBlank() && texto(busca).isBlank()) {
            return caixas.findAll();
        }
        boolean competencia = "competencia".equalsIgnoreCase(texto(tipoData));
        String campoData = competencia ? "COALESCE(competencia, DATE(data_movimento))" : "DATE(data_movimento)";
        StringBuilder sql = new StringBuilder("SELECT id FROM caixa WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (!contaTodas(conta)) {
            sql.append(" AND REGEXP_REPLACE(TRIM(COALESCE(NULLIF(conta,''),'Caixa')), '[[:space:]]+', ' ') = ?");
            args.add(normalizarConta(conta));
        }
        if (inicio != null) {
            sql.append(" AND ").append(campoData).append(" >= ?");
            args.add(inicio);
        }
        if (fim != null) {
            sql.append(" AND ").append(campoData).append(" <= ?");
            args.add(fim);
        }
        sql.append(" ORDER BY data_movimento DESC, id DESC");
        List<Long> ids = jdbc.query(sql.toString(), (rs, i) -> rs.getLong(1), args.toArray());
        String termo = texto(busca).toLowerCase(Locale.ROOT);
        String modo = texto(refinar).toLowerCase(Locale.ROOT);
        List<Caixa> saida = new ArrayList<>();
        for (Caixa item : caixas.findAllById(ids)) {
            if (!termo.isBlank() && !combina(item, termo, modo)) {
                continue;
            }
            saida.add(item);
        }
        saida.sort(Comparator
                .comparing((Caixa item) -> item.getDataMovimento() == null ? LocalDateTime.MIN : item.getDataMovimento())
                .reversed()
                .thenComparing(item -> item.getId() == null ? 0L : item.getId(), Comparator.reverseOrder()));
        return saida;
    }

    public Map<String, Object> resumo(String de, String ate, String conta, String tipoData) {
        LocalDate inicio = parseData(de);
        LocalDate fim = parseData(ate);
        boolean competencia = "competencia".equalsIgnoreCase(texto(tipoData));
        String contaFiltro = contaTodas(conta) ? "" : texto(conta);
        String campoData = competencia ? "COALESCE(competencia, DATE(data_movimento))" : "DATE(data_movimento)";
        long saldoInicial = inicio == null ? 0 : somaAte(contaFiltro, campoData, inicio.minusDays(1));
        long entradas = somaPeriodo(contaFiltro, campoData, inicio, fim, "ENTRADA");
        long saidas = somaPeriodo(contaFiltro, campoData, inicio, fim, "SAIDA");
        long saldoHoje = somaAte(contaFiltro, "DATE(data_movimento)", LocalDate.now());
        int lancamentos = contarPeriodo(contaFiltro, campoData, inicio, fim);
        Map<String, Object> saida = new LinkedHashMap<>();
        saida.put("saldoInicial", reais(saldoInicial));
        saida.put("entradas", reais(entradas));
        saida.put("saidas", reais(saidas));
        saida.put("saldoFinal", reais(saldoInicial + entradas - saidas));
        saida.put("saldoHoje", reais(saldoHoje));
        saida.put("lancamentos", lancamentos);
        saida.put("conta", contaFiltro);
        saida.put("fechamento", dataFechamento() == null ? null : dataFechamento().toString());
        return saida;
    }

    @Transactional
    public Caixa registrar(Caixa recebido) {
        preparar(recebido);
        garantirAberto(recebido, "inclusão");
        Caixa repetido = movimentoRepetido(recebido);
        if (repetido != null) {
            return repetido;
        }
        if ("SALDO".equalsIgnoreCase(texto(recebido.getTipo()))) {
            aplicarSaldo(recebido);
        }
        Caixa salvo = caixas.save(recebido);
        garantirConta(contaDe(salvo));
        auditoria.registrarCriacao("CAIXA", salvo.getId(), salvo.getDescricao(), salvo);
        return salvo;
    }

    @Transactional
    public Caixa buscar(Long id) {
        return caixas.findById(id).orElseGet(() -> {
            List<Caixa> porBling = caixas.findByOrigemAndReferenciaId("BLING", id);
            if (!porBling.isEmpty()) {
                return porBling.get(0);
            }
            throw new java.util.NoSuchElementException("Lançamento não encontrado: " + id);
        });
    }

    public Caixa atualizar(Long id, Caixa recebido) {
        Caixa atual = buscar(id);
        garantirAberto(atual, "alteração");
        preparar(recebido);
        recebido.setId(id);
        garantirAberto(recebido, "alteração");
        if ("SALDO".equalsIgnoreCase(texto(recebido.getTipo()))) {
            aplicarSaldo(recebido);
        }
        Caixa salvo = caixas.save(recebido);
        garantirConta(contaDe(salvo));
        auditoria.registrarAlteracao("CAIXA", id, salvo.getDescricao(), atual, salvo);
        return salvo;
    }

    @Transactional
    public void excluir(Long id) {
        Caixa atual = buscar(id);
        garantirAberto(atual, "exclusão");
        caixas.deleteById(id);
        auditoria.registrarExclusao("CAIXA", id, atual.getDescricao(), atual);
    }

    @Transactional
    public Map<String, Object> transferir(Map<String, Object> corpo) {
        String origem = texto(corpo.get("origem")).isBlank() ? "Caixa" : texto(corpo.get("origem"));
        String destino = texto(corpo.get("destino"));
        if (destino.isBlank() || destino.equalsIgnoreCase(origem)) {
            throw new IllegalArgumentException("Informe uma conta de destino diferente da origem.");
        }
        BigDecimal valor = dinheiro(corpo.get("valor"));
        if (valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Informe um valor maior que zero.");
        }
        LocalDate data = parseData(texto(corpo.get("data")));
        if (data == null) {
            data = LocalDate.now();
        }
        String historico = texto(corpo.get("historico"));
        if (historico.isBlank()) {
            historico = "Transferência entre contas";
        }
        garantirConta(origem);
        garantirConta(destino);
        Caixa saida = new Caixa();
        saida.setTipo("SAIDA");
        saida.setValor(valor);
        saida.setDescricao(historico);
        saida.setConta(origem);
        saida.setCategoria("Transferência");
        saida.setOrigem("TRANSFERENCIA");
        saida.setDataMovimento(data.atTime(LocalTime.now()));
        saida.setCompetencia(data.withDayOfMonth(1));
        Caixa entrada = new Caixa();
        entrada.setTipo("ENTRADA");
        entrada.setValor(valor);
        entrada.setDescricao(historico);
        entrada.setConta(destino);
        entrada.setCategoria("Transferência");
        entrada.setOrigem("TRANSFERENCIA");
        entrada.setDataMovimento(data.atTime(LocalTime.now()));
        entrada.setCompetencia(data.withDayOfMonth(1));
        Caixa salvaSaida = registrar(saida);
        entrada.setReferenciaId(salvaSaida.getId());
        Caixa salvaEntrada = registrar(entrada);
        salvaSaida.setReferenciaId(salvaEntrada.getId());
        caixas.save(salvaSaida);
        Map<String, Object> resposta = new LinkedHashMap<>();
        resposta.put("saida", salvaSaida);
        resposta.put("entrada", salvaEntrada);
        return resposta;
    }

    public List<String> contas() {
        List<String> cadastradas = jdbc.query(
                "SELECT nome FROM caixa_contas WHERE ativo=1 ORDER BY nome",
                (rs, i) -> rs.getString(1)
        );
        List<String> usadas = jdbc.query(
                "SELECT DISTINCT TRIM(conta) AS nome FROM caixa WHERE conta IS NOT NULL AND TRIM(conta) <> '' ORDER BY nome",
                (rs, i) -> rs.getString(1)
        );
        Map<String, String> unicas = new LinkedHashMap<>();
        for (String nome : cadastradas) {
            String limpo = normalizarConta(nome);
            if (!limpo.isBlank()) {
                unicas.putIfAbsent(limpo.toLowerCase(Locale.ROOT), limpo);
            }
        }
        for (String nome : usadas) {
            String limpo = normalizarConta(nome);
            if (!limpo.isBlank()) {
                unicas.putIfAbsent(limpo.toLowerCase(Locale.ROOT), limpo);
            }
        }
        List<String> nomes = new ArrayList<>(unicas.values());
        nomes.sort(Comparator
                .comparing((String nome) -> "Caixa".equalsIgnoreCase(nome) ? 0 : 1)
                .thenComparing(nome -> nome, String.CASE_INSENSITIVE_ORDER));
        if (nomes.isEmpty()) {
            return List.of("Caixa");
        }
        return nomes;
    }

    public List<Map<String, Object>> saldosContas() {
        List<Map<String, Object>> saida = new ArrayList<>();
        LocalDate hoje = LocalDate.now();
        List<String> nomes = contas();
        for (String nome : nomes) {
            Map<String, Object> linha = new LinkedHashMap<>();
            linha.put("nome", nome);
            linha.put("saldoHoje", reais(somaAte(nome, "DATE(data_movimento)", hoje)));
            saida.add(linha);
        }
        return saida;
    }

    public Map<String, Object> fechamento() {
        Map<String, Object> saida = new LinkedHashMap<>();
        LocalDate data = dataFechamento();
        saida.put("data", data == null ? null : data.toString());
        return saida;
    }

    @Transactional
    public Map<String, Object> salvarFechamento(String data) {
        if (data != null && data.isBlank()) {
            jdbc.update("UPDATE caixa_fechamento SET data_fechamento=NULL, atualizado_em=? WHERE id=1", LocalDateTime.now());
            auditoria.registrarResumo("CAIXA", 1L, "Fechamento financeiro", "FECHAMENTO", "reaberto");
            return fechamento();
        }
        LocalDate fechamento = parseData(data);
        if (fechamento == null) {
            throw new IllegalArgumentException("Informe a data de fechamento.");
        }
        jdbc.update("UPDATE caixa_fechamento SET data_fechamento=?, atualizado_em=? WHERE id=1", fechamento, LocalDateTime.now());
        auditoria.registrarResumo("CAIXA", 1L, "Fechamento financeiro", "FECHAMENTO", fechamento.toString());
        return fechamento();
    }

    public List<Map<String, Object>> bloqueios() {
        return jdbc.query(
                "SELECT id, caixa_id, data_movimento, descricao, motivo, criado_em FROM caixa_bloqueios ORDER BY id DESC",
                (rs, i) -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", rs.getLong("id"));
                    item.put("caixaId", rs.getObject("caixa_id"));
                    item.put("data", rs.getDate("data_movimento") == null ? null : rs.getDate("data_movimento").toLocalDate().toString());
                    item.put("descricao", rs.getString("descricao"));
                    item.put("motivo", rs.getString("motivo"));
                    item.put("criadoEm", rs.getTimestamp("criado_em") == null ? null : rs.getTimestamp("criado_em").toLocalDateTime().toString());
                    return item;
                }
        );
    }

    @Transactional
    public Map<String, Object> importarLinhas(List<Map<String, Object>> linhas) {
        int novos = 0;
        int erros = 0;
        if (linhas != null) {
            for (Map<String, Object> linha : linhas) {
                try {
                    Caixa item = new Caixa();
                    item.setDataMovimento(dataHora(texto(linha.get("data"))));
                    item.setCategoria(texto(linha.get("categoria")));
                    item.setDescricao(texto(linha.get("historico")));
                    item.setTipo(tipoImportado(texto(linha.get("tipo"))));
                    item.setValor(dinheiro(linha.get("valor")));
                    item.setClienteNome(texto(linha.get("contato")));
                    item.setMarcadores(texto(linha.get("marcadores")));
                    item.setConta(texto(linha.get("conta")).isBlank() ? "Caixa" : texto(linha.get("conta")));
                    item.setOrigem("IMPORTACAO");
                    registrar(item);
                    novos++;
                } catch (Exception ex) {
                    erros++;
                }
            }
        }
        Map<String, Object> saida = new LinkedHashMap<>();
        saida.put("novos", novos);
        saida.put("erros", erros);
        return saida;
    }

    @Transactional
    public Map<String, Object> sincronizar(List<Map<String, Object>> linhas) {
        int novos = 0;
        int atualizados = 0;
        int erros = 0;
        if (linhas != null) {
            for (Map<String, Object> linha : linhas) {
                try {
                    Long referencia = referenciaDe(linha.get("id"));
                    if (referencia == null) {
                        erros++;
                        continue;
                    }
                    List<Caixa> existentes = caixas.findByOrigemAndReferenciaId("BLING", referencia);
                    Caixa item = existentes.isEmpty() ? new Caixa() : existentes.get(0);
                    boolean novo = item.getId() == null;
                    item.setOrigem("BLING");
                    item.setReferenciaId(referencia);
                    item.setDataMovimento(dataHora(texto(linha.get("data"))));
                    item.setCategoria(texto(linha.get("categoria")));
                    item.setDescricao(texto(linha.get("historico")));
                    item.setTipo(tipoImportado(texto(linha.get("tipo"))));
                    item.setValor(dinheiro(linha.get("valor")).abs());
                    item.setClienteNome(texto(linha.get("contato")));
                    item.setMarcadores(texto(linha.get("marcadores")));
                    item.setConta(texto(linha.get("conta")).isBlank() ? "Caixa" : texto(linha.get("conta")));
                    if (item.getCompetencia() == null && item.getDataMovimento() != null) {
                        item.setCompetencia(item.getDataMovimento().toLocalDate().withDayOfMonth(1));
                    }
                    if (novo) {
                        registrar(item);
                        novos++;
                    } else {
                        garantirConta(contaDe(item));
                        caixas.save(item);
                        atualizados++;
                    }
                } catch (Exception ex) {
                    erros++;
                }
            }
        }
        Map<String, Object> saida = new LinkedHashMap<>();
        saida.put("novos", novos);
        saida.put("atualizados", atualizados);
        saida.put("erros", erros);
        return saida;
    }

    private static Long referenciaDe(Object valor) {
        String texto = texto(valor);
        if (texto.endsWith(".0")) {
            texto = texto.substring(0, texto.length() - 2);
        }
        if (!texto.matches("\\d+")) {
            return null;
        }
        return Long.parseLong(texto);
    }

    private static boolean contaTodas(String conta) {
        String texto = texto(conta);
        return texto.isBlank() || "sem filtro".equalsIgnoreCase(texto);
    }

    private void preparar(Caixa item) {
        if (item.getDataMovimento() == null) {
            item.setDataMovimento(LocalDateTime.now());
        }
        if (item.getCompetencia() == null) {
            item.setCompetencia(item.getDataMovimento().toLocalDate().withDayOfMonth(1));
        }
        if (texto(item.getConta()).isBlank()) {
            item.setConta("Caixa");
        }
        if (texto(item.getTipo()).isBlank()) {
            item.setTipo("ENTRADA");
        }
        item.setTipo(item.getTipo().trim().toUpperCase(Locale.ROOT));
        if (!List.of("ENTRADA", "SAIDA", "SALDO").contains(item.getTipo())) {
            throw new IllegalArgumentException("Tipo de lançamento inválido.");
        }
        if (!"SALDO".equals(item.getTipo())) {
            BigDecimal valor = dinheiro(item.getValor());
            if (valor.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Informe um valor válido.");
            }
            boolean informativoPdv = valor.compareTo(BigDecimal.ZERO) == 0 && "PDV".equalsIgnoreCase(texto(item.getOrigem()));
            if (valor.compareTo(BigDecimal.ZERO) == 0 && !informativoPdv) {
                throw new IllegalArgumentException("Informe um valor maior que zero.");
            }
            item.setValor(valor);
        } else if (item.getSaldoInformado() == null && item.getValor() != null) {
            item.setSaldoInformado(dinheiro(item.getValor()));
        }
        if (texto(item.getDescricao()).isBlank()) {
            throw new IllegalArgumentException("Informe o histórico.");
        }
    }

    private void aplicarSaldo(Caixa item) {
        long alvo = centavos(item.getSaldoInformado() != null ? item.getSaldoInformado() : item.getValor());
        long atual = saldoAte(item);
        long delta = alvo - atual;
        item.setSaldoInformado(reais(alvo));
        item.setValor(reais(Math.abs(delta)));
        item.setTipo(delta >= 0 ? "ENTRADA" : "SAIDA");
        if (!texto(item.getDescricao()).toLowerCase(Locale.ROOT).contains("saldo informado")) {
            item.setDescricao(texto(item.getDescricao()) + " · saldo informado " + reais(alvo));
        }
    }

    private long saldoAte(Caixa referencia) {
        long saldo = 0;
        List<Caixa> ordenados = new ArrayList<>(caixas.findAll());
        ordenados.sort(Comparator
                .comparing((Caixa item) -> item.getDataMovimento() == null ? LocalDateTime.MIN : item.getDataMovimento())
                .thenComparing(item -> item.getId() == null ? 0L : item.getId()));
        for (Caixa item : ordenados) {
            if (referencia.getId() != null && referencia.getId().equals(item.getId())) {
                continue;
            }
            if (!contaDe(referencia).equalsIgnoreCase(contaDe(item))) {
                continue;
            }
            if (item.getDataMovimento() != null && referencia.getDataMovimento() != null
                    && item.getDataMovimento().isAfter(referencia.getDataMovimento())) {
                continue;
            }
            saldo = aplicar(saldo, item, efeitoCentavos(item, saldo));
        }
        return saldo;
    }

    private Caixa movimentoRepetido(Caixa recebido) {
        if (recebido.getOrigem() == null && !texto(recebido.getDescricao()).contains("RC:")) {
            return null;
        }
        List<Caixa> existentes = recebido.getOrigem() == null || recebido.getReferenciaId() == null
                ? List.of()
                : caixas.findByOrigemAndReferenciaId(recebido.getOrigem(), recebido.getReferenciaId());
        String descricao = texto(recebido.getDescricao());
        int marca = descricao.indexOf("RC:");
        if (marca >= 0) {
            String chave = descricao.substring(marca);
            for (Caixa atual : existentes) {
                if (texto(atual.getDescricao()).contains(chave)) {
                    return atual;
                }
            }
            List<Long> ids = jdbc.query(
                    "SELECT id FROM caixa WHERE descricao LIKE ? ORDER BY id DESC LIMIT 1",
                    (rs, i) -> rs.getLong(1),
                    "%" + chave + "%"
            );
            if (!ids.isEmpty()) {
                return caixas.findById(ids.get(0)).orElse(null);
            }
            return null;
        }
        if (existentes.isEmpty()) {
            return null;
        }
        String origem = texto(recebido.getOrigem()).toUpperCase(Locale.ROOT);
        if ("OS".equals(origem) || "PDV".equals(origem)) {
            for (Caixa atual : existentes) {
                if (texto(atual.getTipo()).equalsIgnoreCase(texto(recebido.getTipo()))) {
                    return atual;
                }
            }
            return null;
        }
        LocalDateTime agora = recebido.getDataMovimento() == null ? LocalDateTime.now() : recebido.getDataMovimento();
        for (Caixa atual : existentes) {
            if (!texto(atual.getTipo()).equalsIgnoreCase(texto(recebido.getTipo()))) {
                continue;
            }
            if (!texto(atual.getDescricao()).equals(descricao) || centavos(atual.getValor()) != centavos(recebido.getValor())) {
                continue;
            }
            if (atual.getDataMovimento() != null && Math.abs(java.time.Duration.between(atual.getDataMovimento(), agora).getSeconds()) <= 8) {
                return atual;
            }
        }
        return null;
    }

    private void garantirAberto(Caixa item, String acao) {
        LocalDate fechamento = dataFechamento();
        LocalDate dia = item.getDataMovimento() == null ? LocalDate.now() : item.getDataMovimento().toLocalDate();
        if (fechamento != null && !dia.isAfter(fechamento)) {
            bloqueios.registrar(
                    item.getId(),
                    dia,
                    texto(item.getDescricao()),
                    "Período fechado até " + fechamento + " — " + acao
            );
            throw new IllegalArgumentException("O período financeiro está fechado até " + fechamento + ". O lançamento foi bloqueado.");
        }
    }

    private LocalDate dataFechamento() {
        List<LocalDate> datas = jdbc.query(
                "SELECT data_fechamento FROM caixa_fechamento WHERE id=1",
                (rs, i) -> rs.getDate(1) == null ? null : rs.getDate(1).toLocalDate()
        );
        return datas.isEmpty() ? null : datas.get(0);
    }

    private long somaAte(String conta, String campoData, LocalDate ate) {
        StringBuilder sql = new StringBuilder("SELECT COALESCE(SUM(CASE WHEN UPPER(tipo)='SAIDA' THEN -ROUND(valor*100) ELSE ROUND(valor*100) END),0) FROM caixa WHERE ");
        sql.append(campoData).append(" <= ?");
        List<Object> args = new ArrayList<>();
        args.add(ate);
        if (!texto(conta).isBlank()) {
            sql.append(" AND REGEXP_REPLACE(TRIM(COALESCE(NULLIF(conta,''),'Caixa')), '[[:space:]]+', ' ')=?");
            args.add(normalizarConta(conta));
        }
        Long centavos = jdbc.queryForObject(sql.toString(), Long.class, args.toArray());
        return centavos == null ? 0 : centavos;
    }

    private long somaPeriodo(String conta, String campoData, LocalDate inicio, LocalDate fim, String tipo) {
        StringBuilder sql = new StringBuilder("SELECT COALESCE(SUM(ROUND(valor*100)),0) FROM caixa WHERE UPPER(tipo)=?");
        List<Object> args = new ArrayList<>();
        args.add(tipo);
        if (!texto(conta).isBlank()) {
            sql.append(" AND REGEXP_REPLACE(TRIM(COALESCE(NULLIF(conta,''),'Caixa')), '[[:space:]]+', ' ')=?");
            args.add(normalizarConta(conta));
        }
        if (inicio != null) {
            sql.append(" AND ").append(campoData).append(" >= ?");
            args.add(inicio);
        }
        if (fim != null) {
            sql.append(" AND ").append(campoData).append(" <= ?");
            args.add(fim);
        }
        Long valor = jdbc.queryForObject(sql.toString(), Long.class, args.toArray());
        return valor == null ? 0 : valor;
    }

    private int contarPeriodo(String conta, String campoData, LocalDate inicio, LocalDate fim) {
        StringBuilder sql = new StringBuilder("SELECT COUNT(*) FROM caixa WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (!texto(conta).isBlank()) {
            sql.append(" AND REGEXP_REPLACE(TRIM(COALESCE(NULLIF(conta,''),'Caixa')), '[[:space:]]+', ' ')=?");
            args.add(normalizarConta(conta));
        }
        if (inicio != null) {
            sql.append(" AND ").append(campoData).append(" >= ?");
            args.add(inicio);
        }
        if (fim != null) {
            sql.append(" AND ").append(campoData).append(" <= ?");
            args.add(fim);
        }
        Integer total = jdbc.queryForObject(sql.toString(), Integer.class, args.toArray());
        return total == null ? 0 : total;
    }

    private void garantirConta(String nome) {
        jdbc.update("INSERT IGNORE INTO caixa_contas (nome, ativo) VALUES (?, 1)", nome);
    }

    private boolean combina(Caixa item, String termo, String modo) {
        String historico = texto(item.getDescricao()).toLowerCase(Locale.ROOT);
        String cliente = texto(item.getClienteNome()).toLowerCase(Locale.ROOT);
        String origem = texto(item.getOrigem()).toLowerCase(Locale.ROOT);
        if ("historico".equals(modo)) {
            return historico.contains(termo);
        }
        if ("pedido".equals(modo)) {
            return historico.contains(termo) && (historico.contains("pedido") || origem.contains("pedido"));
        }
        if ("nf".equals(modo)) {
            return historico.contains(termo) && (historico.contains("nota") || origem.contains("nf"));
        }
        if ("entrada".equals(modo)) {
            return historico.contains(termo) && (historico.contains("entrada") || origem.contains("entrada"));
        }
        if ("compra".equals(modo)) {
            return historico.contains(termo) && (historico.contains("compra") || origem.contains("compra"));
        }
        return historico.contains(termo) || cliente.contains(termo) || origem.contains(termo)
                || texto(item.getCategoria()).toLowerCase(Locale.ROOT).contains(termo);
    }

    private long saldoHojeContaAntes(List<Caixa> ordenados, Caixa atual, String conta, boolean competencia) {
        long saldo = 0;
        for (Caixa item : ordenados) {
            if (item == atual || (atual.getId() != null && atual.getId().equals(item.getId()))) {
                break;
            }
            if (!conta.equalsIgnoreCase(contaDe(item))) {
                continue;
            }
            LocalDate dia = diaDe(item, competencia);
            if (dia != null && dia.isAfter(LocalDate.now())) {
                continue;
            }
            saldo = aplicar(saldo, item, efeitoCentavos(item, saldo));
        }
        return saldo;
    }

    private static long aplicar(long saldo, Caixa item, long efeito) {
        if ("SALDO".equalsIgnoreCase(texto(item.getTipo())) && item.getSaldoInformado() != null) {
            return centavos(item.getSaldoInformado());
        }
        return saldo + efeito;
    }

    private static long efeitoCentavos(Caixa item, long saldoAtual) {
        if ("SALDO".equalsIgnoreCase(texto(item.getTipo())) && item.getSaldoInformado() != null) {
            return centavos(item.getSaldoInformado()) - saldoAtual;
        }
        long valor = centavos(item.getValor());
        return "SAIDA".equalsIgnoreCase(texto(item.getTipo())) ? -valor : valor;
    }

    private static LocalDate diaDe(Caixa item, boolean competencia) {
        if (competencia && item.getCompetencia() != null) {
            return item.getCompetencia();
        }
        return item.getDataMovimento() == null ? null : item.getDataMovimento().toLocalDate();
    }

    private static String contaDe(Caixa item) {
        return texto(item.getConta()).isBlank() ? "Caixa" : texto(item.getConta());
    }

    private static String tipoImportado(String tipo) {
        String t = tipo.trim().toUpperCase(Locale.ROOT);
        if (t.startsWith("C") || t.contains("ENTRADA") || t.equals("E")) {
            return "ENTRADA";
        }
        if (t.startsWith("D") || t.contains("SAIDA") || t.contains("SAÍDA")) {
            return "SAIDA";
        }
        return t.isBlank() ? "ENTRADA" : t;
    }

    private static LocalDateTime dataHora(String valor) {
        LocalDate data = parseData(valor);
        return (data == null ? LocalDate.now() : data).atTime(12, 0);
    }

    private static LocalDate parseData(String valor) {
        String texto = texto(valor);
        if (texto.isBlank()) {
            return null;
        }
        if (texto.matches("\\d{2}/\\d{2}/\\d{4}")) {
            String[] p = texto.split("/");
            return LocalDate.of(Integer.parseInt(p[2]), Integer.parseInt(p[1]), Integer.parseInt(p[0]));
        }
        return LocalDate.parse(texto.substring(0, Math.min(10, texto.length())));
    }

    private static BigDecimal dinheiro(Object valor) {
        return reais(centavos(valor));
    }

    private static long centavos(Object valor) {
        if (valor == null) {
            return 0;
        }
        if (valor instanceof BigDecimal decimal) {
            return decimal.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValue();
        }
        String texto = String.valueOf(valor).trim().replace("R$", "").replace(" ", "");
        if (texto.contains(",")) {
            texto = texto.replace(".", "").replace(",", ".");
        }
        if (texto.isBlank()) {
            return 0;
        }
        return new BigDecimal(texto).movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValue();
    }

    private static BigDecimal reais(long centavos) {
        return BigDecimal.valueOf(centavos, 2);
    }

    private static String texto(Object valor) {
        return valor == null ? "" : String.valueOf(valor).trim();
    }

    private static String normalizarConta(Object valor) {
        return texto(valor).replaceAll("\\s+", " ").trim();
    }
}
