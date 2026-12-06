package com.temdetudo.erp.controller;

import com.temdetudo.erp.dto.GiroEstoqueDTO;
import com.temdetudo.erp.service.GiroEstoqueService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/giro-estoque")
@CrossOrigin("*")
public class GiroEstoqueController {

    private final GiroEstoqueService service;

    public GiroEstoqueController(GiroEstoqueService service) {
        this.service = service;
    }

    @GetMapping
    public GiroEstoqueDTO consultar(
            @RequestParam(required = false) String de,
            @RequestParam(required = false) String ate,
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String tag,
            @RequestParam(required = false) String tipo,
            @RequestParam(defaultValue = "false") boolean saldoZerado
    ) {
        return service.consultar(de, ate, categoria, tag, tipo, saldoZerado);
    }
}
