package com.temdetudo.erp.controller;

import com.temdetudo.erp.service.DocumentoErpService;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/documentos")
@CrossOrigin("*")
public class DocumentoErpController {

    private final DocumentoErpService documentos;

    public DocumentoErpController(DocumentoErpService documentos) {
        this.documentos = documentos;
    }

    @GetMapping
    public List<Map<String, Object>> listar() {
        return documentos.listar();
    }

    @GetMapping("/registros")
    public List<Map<String, Object>> registros(@RequestParam(required = false) String modulo) {
        return documentos.registros(modulo);
    }

    @PutMapping(value = "/{chave}", consumes = MediaType.TEXT_PLAIN_VALUE)
    public Map<String, Object> salvar(@PathVariable String chave, @RequestBody String payload) {
        documentos.salvar(chave, payload);
        return Map.of("chave", chave, "ok", true);
    }
}
