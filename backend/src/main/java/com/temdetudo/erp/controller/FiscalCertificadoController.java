package com.temdetudo.erp.controller;

import com.temdetudo.erp.service.FiscalCertificadoService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/fiscal/certificado")
@CrossOrigin("*")
public class FiscalCertificadoController {

    private final FiscalCertificadoService service;

    public FiscalCertificadoController(FiscalCertificadoService service) {
        this.service = service;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        return service.status();
    }
}
