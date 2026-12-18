package com.temdetudo.erp.repository;

import com.temdetudo.erp.entity.Caixa;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface CaixaRepository
        extends JpaRepository<Caixa, Long> {

    List<Caixa> findByOrigemAndReferenciaId(String origem, Long referenciaId);

    @Query("SELECT c FROM Caixa c WHERE c.dataMovimento >= :inicio AND c.dataMovimento < :fim ORDER BY c.dataMovimento DESC, c.id DESC")
    List<Caixa> findByPeriodo(
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim
    );

}
