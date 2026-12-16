package com.temdetudo.erp.controller;

import com.temdetudo.erp.service.FiscalSefazService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/fiscal/sefaz")
@CrossOrigin("*")
public class FiscalSefazController {

    private final FiscalSefazService service;

    public FiscalSefazController(FiscalSefazService service) {
        this.service = service;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        return service.status();
    }
}
