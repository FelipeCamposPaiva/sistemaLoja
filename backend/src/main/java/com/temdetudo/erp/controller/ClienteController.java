package com.temdetudo.erp.controller;

import com.temdetudo.erp.entity.Cliente;
import com.temdetudo.erp.repository.ClienteRepository;
import com.temdetudo.erp.service.AuditoriaService;
import com.temdetudo.erp.service.NaturezaOperacaoService;
import com.temdetudo.erp.dto.NaturezaSugeridaDTO;

import jakarta.annotation.PostConstruct;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/clientes")
@CrossOrigin("*")
public class ClienteController {

    private final ClienteRepository repository;
    private final DataSource dataSource;
    private final AuditoriaService auditoria;
    private final NaturezaOperacaoService naturezaService;

    public ClienteController(
            ClienteRepository repository,
            DataSource dataSource,
            AuditoriaService auditoria,
            NaturezaOperacaoService naturezaService
    ) {
        this.repository = repository;
        this.dataSource = dataSource;
        this.auditoria = auditoria;
        this.naturezaService = naturezaService;
    }

    @PostConstruct
    void ajustarColunaTipo() {
        try (var conexao = dataSource.getConnection(); var stmt = conexao.createStatement()) {
            stmt.execute("ALTER TABLE clientes MODIFY COLUMN tipo VARCHAR(80) NULL");
        } catch (Exception ignored) {
            /* coluna já pode ser VARCHAR */
        }
    }

    @GetMapping
    public List<Cliente> listar() {
        return repository.findAll();
    }

    @PostMapping("/importar")
    public Map<String, Object> importar(@RequestBody List<Cliente> itens) {
        int novos = 0;
        int atualizados = 0;
        int erros = 0;
        List<Map<String, String>> falhas = new ArrayList<>();

        if (itens == null) {
            return resumo(0, 0, 0, falhas);
        }

        for (Cliente recebido : itens) {
            if (recebido == null || recebido.getNome() == null || recebido.getNome().isBlank()) {
                continue;
            }
            if (recebido.getAtivo() == null) {
                recebido.setAtivo(true);
            }
            preparar(recebido);
            try {
                Cliente existente = localizar(recebido);
                if (existente == null) {
                    recebido.setId(null);
                    Cliente salvo = repository.save(recebido);
                    auditoria.registrarResumo("CLIENTE", salvo.getId(), salvo.getNome(), "CRIAR", "importação em lote");
                    novos++;
                    continue;
                }
                copiar(existente, recebido);
                repository.save(existente);
                auditoria.registrarResumo("CLIENTE", existente.getId(), existente.getNome(), "ALTERAR", "atualizado na importação em lote");
                atualizados++;
            } catch (Exception ex) {
                erros++;
                if (falhas.size() < 40) {
                    falhas.add(falhaImportacao(recebido, ex));
                }
            }
        }

        return resumo(novos, atualizados, erros, falhas);
    }

    @GetMapping("/por-tiny/{tinyId}")
    public Cliente porTiny(@PathVariable Integer tinyId) {
        return repository.findFirstByTinyId(tinyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cadastro não encontrado."));
    }

    @GetMapping("/{id}")
    public Cliente buscar(@PathVariable Long id) {
        var porCodigo = repository.findById(id);
        if (porCodigo.isPresent()) {
            return porCodigo.get();
        }
        if (id != null && id > 0 && id <= Integer.MAX_VALUE) {
            var porPlanilha = repository.findFirstByTinyId(id.intValue());
            if (porPlanilha.isPresent()) {
                return porPlanilha.get();
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cadastro não encontrado.");
    }

    @GetMapping("/{id}/natureza-operacao")
    public NaturezaSugeridaDTO natureza(@PathVariable Long id) {
        return naturezaService.sugerir(repository.findById(id).orElseThrow());
    }

    @PostMapping
    public Cliente salvar(@RequestBody Cliente cliente) {
        if (cliente.getAtivo() == null) {
            cliente.setAtivo(true);
        }
        preparar(cliente);
        garantirDocumentoLivre(cliente);
        Cliente salvo = repository.save(cliente);
        auditoria.registrarCriacao("CLIENTE", salvo.getId(), salvo.getNome(), salvo);
        return salvo;
    }

    @PutMapping("/{id}")
    public Cliente atualizar(@PathVariable Long id, @RequestBody Cliente cliente) {
        Cliente anterior = repository.findById(id).orElseThrow();
        var antes = auditoria.snapshot(anterior);
        cliente.setId(id);
        preparar(cliente);
        garantirDocumentoLivre(cliente);
        Cliente salvo = repository.save(cliente);
        auditoria.registrarAlteracao("CLIENTE", id, salvo.getNome(), antes, auditoria.snapshot(salvo));
        return salvo;
    }

    @PostMapping("/unificar")
    public Map<String, Integer> unificar(@RequestBody Map<String, Object> corpo) {
        long principal = numero(corpo.get("principalId"));
        List<Long> ids = listaIds(corpo.get("ids"));
        ids.removeIf(id -> id == principal);
        if (ids.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecione ao menos dois cadastros.");
        }
        Cliente fica = repository.findById(principal)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cadastro não encontrado."));
        try (Connection conexao = dataSource.getConnection()) {
            boolean automatico = conexao.getAutoCommit();
            conexao.setAutoCommit(false);
            try {
                for (Long id : ids) {
                    moverVinculos(conexao, id, principal, fica.getNome());
                    try (PreparedStatement apagar = conexao.prepareStatement("DELETE FROM clientes WHERE id = ?")) {
                        apagar.setLong(1, id);
                        apagar.executeUpdate();
                    }
                }
                conexao.commit();
                for (Long id : ids) {
                    try {
                        auditoria.registrarExclusao("CLIENTE", id, "Unificado em " + fica.getNome(), null);
                    } catch (RuntimeException ignorado) {
                        // o cadastro já foi unificado; a auditoria não desfaz a operação
                    }
                }
            } catch (ResponseStatusException ex) {
                conexao.rollback();
                throw ex;
            } catch (Exception ex) {
                conexao.rollback();
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Não foi possível unificar porque ainda há vínculos que não puderam ser transferidos."
                );
            } finally {
                conexao.setAutoCommit(automatico);
            }
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (SQLException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não foi possível unificar os cadastros.");
        }
        Map<String, Integer> saida = new HashMap<>();
        saida.put("unificados", ids.size());
        return saida;
    }

    @DeleteMapping("/{id}")
    public void excluir(@PathVariable Long id) {
        Cliente anterior = repository.findById(id).orElse(null);
        repository.deleteById(id);
        if (anterior != null) {
            auditoria.registrarExclusao("CLIENTE", id, anterior.getNome(), anterior);
        }
    }

    private Map<String, Object> resumo(int novos, int atualizados, int erros, List<Map<String, String>> falhas) {
        Map<String, Object> saida = new LinkedHashMap<>();
        saida.put("novos", novos);
        saida.put("atualizados", atualizados);
        saida.put("total", novos + atualizados);
        saida.put("erros", erros);
        saida.put("falhas", falhas);
        return saida;
    }

    private Map<String, String> falhaImportacao(Cliente recebido, Exception ex) {
        Map<String, String> falha = new LinkedHashMap<>();
        falha.put("nome", recebido.getNome() == null ? "" : recebido.getNome());
        falha.put("documento", recebido.getCpfCnpj() == null ? "" : recebido.getCpfCnpj());
        falha.put("tinyId", recebido.getTinyId() == null ? "" : String.valueOf(recebido.getTinyId()));
        falha.put("motivo", motivoImportacao(recebido, ex));
        return falha;
    }

    private String motivoImportacao(Cliente recebido, Exception ex) {
        if (ex instanceof IllegalArgumentException && ex.getMessage() != null && !ex.getMessage().isBlank()) {
            return ex.getMessage();
        }
        String bruto = textoExcecao(ex).toLowerCase();
        String doc = recebido.getCpfCnpj() == null ? "" : recebido.getCpfCnpj().trim();
        if (bruto.contains("cpf_cnpj") || bruto.contains("uk_clientes_cpf")) {
            String outro = nomeDoDocumento(doc);
            if (!doc.isEmpty() && !outro.isEmpty()) {
                return "CPF/CNPJ " + doc + " já está cadastrado para " + outro + ".";
            }
            if (!doc.isEmpty()) {
                return "CPF/CNPJ " + doc + " já está cadastrado em outro contato.";
            }
            return "CPF/CNPJ já está cadastrado em outro contato.";
        }
        if (bruto.contains("data too long") || bruto.contains("too long")) {
            return "Algum campo passou do tamanho aceito pelo cadastro.";
        }
        return "Não foi possível gravar este contato.";
    }

    private String nomeDoDocumento(String documento) {
        if (documento == null || documento.isBlank()) {
            return "";
        }
        try {
            Cliente outro = repository.findFirstByCpfCnpj(documento).orElse(null);
            if (outro == null) {
                String digitos = documento.replaceAll("\\D", "");
                if (digitos.length() >= 11) {
                    outro = repository.findByDocumentoDigitos(digitos).orElse(null);
                }
            }
            if (outro == null || outro.getNome() == null || outro.getNome().isBlank()) {
                return "";
            }
            return outro.getNome().trim();
        } catch (Exception ex) {
            return "";
        }
    }

    private String textoExcecao(Throwable ex) {
        StringBuilder texto = new StringBuilder();
        Throwable atual = ex;
        int limite = 0;
        while (atual != null && limite < 6) {
            if (atual.getMessage() != null) {
                texto.append(' ').append(atual.getMessage());
            }
            atual = atual.getCause() == atual ? null : atual.getCause();
            limite++;
        }
        return texto.toString();
    }

    private void moverVinculos(Connection conexao, long de, long para, String nome) throws SQLException {
        String consulta = """
                SELECT TABLE_NAME, COLUMN_NAME
                FROM information_schema.KEY_COLUMN_USAGE
                WHERE TABLE_SCHEMA = DATABASE()
                  AND REFERENCED_TABLE_NAME = 'clientes'
                  AND REFERENCED_COLUMN_NAME = 'id'
                """;
        try (PreparedStatement ps = conexao.prepareStatement(consulta); ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                String tabela = rs.getString("TABLE_NAME");
                String coluna = rs.getString("COLUMN_NAME");
                if (!identificador(tabela) || !identificador(coluna)) {
                    continue;
                }
                if (temColuna(conexao, tabela, "cliente_nome")) {
                    try (PreparedStatement upd = conexao.prepareStatement(
                            "UPDATE " + tabela + " SET " + coluna + " = ?, cliente_nome = ? WHERE " + coluna + " = ?"
                    )) {
                        upd.setLong(1, para);
                        upd.setString(2, nome);
                        upd.setLong(3, de);
                        upd.executeUpdate();
                    }
                } else {
                    try (PreparedStatement upd = conexao.prepareStatement(
                            "UPDATE " + tabela + " SET " + coluna + " = ? WHERE " + coluna + " = ?"
                    )) {
                        upd.setLong(1, para);
                        upd.setLong(2, de);
                        upd.executeUpdate();
                    }
                }
            }
        }
    }

    private boolean temColuna(Connection conexao, String tabela, String coluna) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(
                "SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?"
        )) {
            ps.setString(1, tabela);
            ps.setString(2, coluna);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    private boolean identificador(String nome) {
        return nome != null && nome.matches("[A-Za-z0-9_]+");
    }

    private long numero(Object valor) {
        if (valor instanceof Number n) {
            return n.longValue();
        }
        return Long.parseLong(String.valueOf(valor));
    }

    private List<Long> listaIds(Object valor) {
        List<Long> ids = new ArrayList<>();
        if (valor instanceof List<?> lista) {
            for (Object item : lista) {
                ids.add(numero(item));
            }
        }
        return ids;
    }

    private String emBranco(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor;
    }

    private String limpar(String valor, int max) {
        if (valor == null) {
            return null;
        }
        String t = valor.trim();
        if (t.isEmpty()) {
            return null;
        }
        return t.length() > max ? t.substring(0, max) : t;
    }

    private void preparar(Cliente cliente) {
        cliente.setNome(limpar(cliente.getNome(), 150));
        cliente.setCpfCnpj(limpar(cliente.getCpfCnpj(), 20));
        cliente.setTelefone(limpar(cliente.getTelefone(), 20));
        cliente.setEmail(limpar(cliente.getEmail(), 150));
        cliente.setTipo(limpar(cliente.getTipo(), 80));
        cliente.setNomeFantasia(limpar(cliente.getNomeFantasia(), 255));
        cliente.setCidade(limpar(cliente.getCidade(), 100));
        String uf = limpar(cliente.getEstado(), 2);
        cliente.setEstado(uf == null ? null : uf.toUpperCase());
        cliente.setCep(limpar(cliente.getCep(), 10));
        cliente.setTipoPessoa(limpar(cliente.getTipoPessoa(), 20));
        cliente.setContribuinte(limpar(cliente.getContribuinte(), 2));
        cliente.setIe(limpar(cliente.getIe(), 30));
        cliente.setInscricaoMunicipal(limpar(cliente.getInscricaoMunicipal(), 30));
        cliente.setInscricaoSuframa(limpar(cliente.getInscricaoSuframa(), 20));
        cliente.setVendedor(limpar(cliente.getVendedor(), 150));
        cliente.setCondicaoPagamento(limpar(cliente.getCondicaoPagamento(), 80));
        cliente.setListaPreco(limpar(cliente.getListaPreco(), 80));
        cliente.setFundacao(limpar(cliente.getFundacao(), 10));
        cliente.setFoto(emBranco(cliente.getFoto()));
        cliente.setAnexos(emBranco(cliente.getAnexos()));
        cliente.setDadosPessoais(emBranco(cliente.getDadosPessoais()));
        Integer dia = cliente.getDiaPagamento();
        if (dia == null || dia < 1 || dia > 31) {
            cliente.setDiaPagamento(null);
        }
        cliente.setFinalidade(limpar(cliente.getFinalidade(), 20));
        cliente.setRegimeTributario(limpar(cliente.getRegimeTributario(), 30));
        if (cliente.getConsumidorFinal() == null) {
            cliente.setConsumidorFinal(!"1".equals(cliente.getContribuinte()));
        }
        if (cliente.getLimiteCredito() == null) {
            cliente.setLimiteCredito(BigDecimal.ZERO);
        }
    }

    private void garantirDocumentoLivre(Cliente cliente) {
        String doc = cliente.getCpfCnpj();
        if (doc == null || doc.isBlank()) {
            return;
        }
        String digitos = doc.replaceAll("\\D", "");
        if (digitos.length() < 11) {
            return;
        }
        Cliente outro = repository.findByDocumentoDigitos(digitos).orElse(null);
        if (outro == null || (cliente.getId() != null && outro.getId().equals(cliente.getId()))) {
            return;
        }
        String rotulo = digitos.length() > 11 ? "CNPJ" : "CPF";
        String nome = outro.getNome() == null || outro.getNome().isBlank() ? "outro contato" : outro.getNome();
        throw new IllegalArgumentException("Este " + rotulo + " já está cadastrado para " + nome + ".");
    }

    private Cliente localizar(Cliente recebido) {
        if (recebido.getTinyId() != null) {
            var porTiny = repository.findFirstByTinyId(recebido.getTinyId());
            if (porTiny.isPresent()) {
                return porTiny.get();
            }
        }
        if (recebido.getCpfCnpj() != null && !recebido.getCpfCnpj().isBlank()) {
            return repository.findFirstByCpfCnpj(recebido.getCpfCnpj().trim()).orElse(null);
        }
        return null;
    }

    private void copiar(Cliente destino, Cliente origem) {
        destino.setNome(origem.getNome());
        if (origem.getCpfCnpj() != null) {
            destino.setCpfCnpj(origem.getCpfCnpj());
        }
        destino.setTelefone(origem.getTelefone());
        destino.setEmail(origem.getEmail());
        destino.setEndereco(origem.getEndereco());
        destino.setTipo(origem.getTipo());
        destino.setNomeFantasia(origem.getNomeFantasia());
        destino.setCidade(origem.getCidade());
        destino.setEstado(origem.getEstado());
        destino.setCep(origem.getCep());
        destino.setLimiteCredito(origem.getLimiteCredito());
        destino.setObservacoes(origem.getObservacoes());
        destino.setAtivo(origem.getAtivo());
        destino.setTipoPessoa(origem.getTipoPessoa());
        destino.setContribuinte(origem.getContribuinte());
        destino.setIe(origem.getIe());
        destino.setInscricaoMunicipal(origem.getInscricaoMunicipal());
        destino.setInscricaoSuframa(origem.getInscricaoSuframa());
        destino.setVendedor(origem.getVendedor());
        destino.setVendedorId(origem.getVendedorId());
        destino.setCondicaoPagamento(origem.getCondicaoPagamento());
        destino.setDiaPagamento(origem.getDiaPagamento());
        destino.setListaPreco(origem.getListaPreco());
        destino.setFundacao(origem.getFundacao());
        destino.setFoto(origem.getFoto());
        destino.setAnexos(origem.getAnexos());
        destino.setDadosPessoais(origem.getDadosPessoais());
        destino.setConsumidorFinal(origem.getConsumidorFinal());
        destino.setFinalidade(origem.getFinalidade());
        destino.setRegimeTributario(origem.getRegimeTributario());
        destino.setNaturezaOperacaoId(origem.getNaturezaOperacaoId());
        if (origem.getTinyId() != null) {
            destino.setTinyId(origem.getTinyId());
        }
    }

}
