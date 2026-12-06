package com.temdetudo.erp.controller;

import com.temdetudo.erp.service.ApagarDadosService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/sistema")
@CrossOrigin("*")
public class ApagarDadosController {

    private final ApagarDadosService service;

    public ApagarDadosController(ApagarDadosService service) {
        this.service = service;
    }

    @GetMapping("/estado")
    public Map<String, Object> estado() {
        return service.estado();
    }

    @PostMapping("/apagar-dados")
    public Map<String, Object> apagar(@RequestBody Map<String, String> corpo) {
        String confirmacao = corpo == null ? "" : corpo.get("confirmacao");
        return service.apagar(confirmacao);
    }
}
