package com.temdetudo.erp.controller;

import com.temdetudo.erp.entity.Caixa;
import com.temdetudo.erp.repository.CaixaRepository;
import com.temdetudo.erp.service.CaixaService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/caixa")
@CrossOrigin("*")
public class CaixaController {

    private final CaixaRepository repository;
    private final CaixaService caixa;

    public CaixaController(CaixaRepository repository, CaixaService caixa) {
        this.repository = repository;
        this.caixa = caixa;
    }

    @GetMapping
    public List<Caixa> listar(
            @RequestParam(required = false) String data,
            @RequestParam(required = false) String de,
            @RequestParam(required = false) String ate,
            @RequestParam(required = false) String conta,
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) String refinar,
            @RequestParam(required = false) String tipoData
    ) {
        return caixa.listar(data, de, ate, conta, busca, refinar, tipoData);
    }

    @GetMapping("/resumo")
    public Map<String, Object> resumo(
            @RequestParam(required = false) String de,
            @RequestParam(required = false) String ate,
            @RequestParam(required = false) String conta,
            @RequestParam(required = false) String tipoData
    ) {
        return caixa.resumo(de, ate, conta, tipoData);
    }

    @GetMapping("/contas")
    public List<String> contas() {
        return caixa.contas();
    }

    @GetMapping("/fechamento")
    public Map<String, Object> fechamento() {
        return caixa.fechamento();
    }

    @GetMapping("/saldos")
    public List<Map<String, Object>> saldosContas() {
        return caixa.saldosContas();
    }

    @PutMapping("/fechamento")
    public Map<String, Object> salvarFechamento(@RequestBody Map<String, Object> corpo) {
        return caixa.salvarFechamento(corpo == null ? null : String.valueOf(corpo.get("data")));
    }

    @GetMapping("/bloqueios")
    public List<Map<String, Object>> bloqueios() {
        return caixa.bloqueios();
    }

    @PostMapping("/transferir")
    public Map<String, Object> transferir(@RequestBody Map<String, Object> corpo) {
        return caixa.transferir(corpo);
    }

    @PostMapping("/importar")
    public Map<String, Object> importar(@RequestBody List<Map<String, Object>> linhas) {
        return caixa.importarLinhas(linhas);
    }

    @PostMapping("/sincronizar")
    public Map<String, Object> sincronizar(@RequestBody List<Map<String, Object>> linhas) {
        return caixa.sincronizar(linhas);
    }

    @GetMapping("/{id:\\d+}")
    public Caixa buscar(@PathVariable Long id) {
        return caixa.buscar(id);
    }

    @PostMapping
    public Caixa salvar(@RequestBody Caixa movimento) {
        return caixa.registrar(movimento);
    }

    @PutMapping("/{id}")
    public Caixa atualizar(@PathVariable Long id, @RequestBody Caixa movimento) {
        return caixa.atualizar(id, movimento);
    }

    @DeleteMapping("/{id}")
    public void excluir(@PathVariable Long id) {
        caixa.excluir(id);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> regra(IllegalArgumentException erro) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("mensagem", erro.getMessage()));
    }
}
