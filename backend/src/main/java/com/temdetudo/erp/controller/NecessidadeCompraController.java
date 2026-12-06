package com.temdetudo.erp.controller;

import com.temdetudo.erp.dto.NecessidadeCompraDTO;
import com.temdetudo.erp.service.NecessidadeCompraService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/relatorio-necessidade-compra")
@CrossOrigin("*")
public class NecessidadeCompraController {

    private final NecessidadeCompraService service;

    public NecessidadeCompraController(NecessidadeCompraService service) {
        this.service = service;
    }

    @GetMapping
    public NecessidadeCompraDTO consultar(
            @RequestParam(defaultValue = "nao") String cobertura,
            @RequestParam(defaultValue = "todos") String exibir,
            @RequestParam(required = false) String tag,
            @RequestParam(required = false) String fornecedor,
            @RequestParam(required = false) String produto,
            @RequestParam(required = false) String natureza,
            @RequestParam(defaultValue = "12") int meses,
            @RequestParam(required = false) Integer deposito,
            @RequestParam(required = false) String marca,
            @RequestParam(required = false) String tipo,
            @RequestParam(defaultValue = "true") boolean transferencias,
            @RequestParam(defaultValue = "true") boolean saidasPrevistas,
            @RequestParam(defaultValue = "aprovado,faturado") String situacoes
    ) {
        return service.consultar(
                cobertura,
                exibir,
                tag,
                fornecedor,
                produto,
                natureza,
                meses,
                deposito,
                marca,
                tipo,
                transferencias,
                saidasPrevistas,
                situacoes
        );
    }
}
