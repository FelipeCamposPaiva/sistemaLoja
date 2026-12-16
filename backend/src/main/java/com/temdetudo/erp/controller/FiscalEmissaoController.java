package com.temdetudo.erp.controller;

import com.temdetudo.erp.service.FiscalEmissaoService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/fiscal/nfe")
@CrossOrigin("*")
public class FiscalEmissaoController {

    private final FiscalEmissaoService service;

    public FiscalEmissaoController(FiscalEmissaoService service) {
        this.service = service;
    }

    /** Emite NF-e mínima em homologação (sem valor fiscal). */
    @PostMapping("/homologacao/teste")
    public Map<String, Object> testeHomologacao() {
        return service.emitirHomologacaoTeste();
    }

    /** Emite NF-e em homologação a partir dos itens do pedido (PDV/venda). */
    @PostMapping("/homologacao/pedido/{pedidoId}")
    public Map<String, Object> homologacaoPedido(@PathVariable long pedidoId) {
        return service.emitirHomologacaoPedido(pedidoId);
    }

    /** Emite NFC-e (mod. 65) em homologação a partir do pedido — QR 3.0 sem CSC. */
    @PostMapping("/homologacao/nfce/pedido/{pedidoId}")
    public Map<String, Object> homologacaoNfcePedido(@PathVariable long pedidoId) {
        return service.emitirHomologacaoNfcePedido(pedidoId);
    }
}
