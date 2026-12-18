package com.temdetudo.erp.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Service
public class CaixaBloqueioService {

    private final JdbcTemplate jdbc;

    public CaixaBloqueioService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrar(Long caixaId, LocalDate dia, String descricao, String motivo) {
        jdbc.update(
                "INSERT INTO caixa_bloqueios (caixa_id, data_movimento, descricao, motivo, criado_em) VALUES (?,?,?,?,?)",
                caixaId,
                dia,
                descricao,
                motivo,
                LocalDateTime.now()
        );
    }
}
