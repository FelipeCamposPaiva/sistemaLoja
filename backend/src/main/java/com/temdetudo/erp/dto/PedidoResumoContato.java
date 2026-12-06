package com.temdetudo.erp.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PedidoResumoContato(
        Integer id,
        String numero,
        Integer clienteId,
        String clienteNome,
        LocalDateTime dataPedido,
        BigDecimal valorTotal,
        String status,
        String formaPagamento
) {
}
