package com.temdetudo.erp.repository;

import com.temdetudo.erp.entity.ContaReceber;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface ContaReceberRepository
        extends JpaRepository<ContaReceber, Long> {

    List<ContaReceber> findByClienteId(Long clienteId);

    @Query(value = """
            SELECT * FROM contas_receber
            WHERE (:clienteId > 0 AND cliente_id = :clienteId)
               OR (:nome <> '' AND LOWER(descricao) LIKE CONCAT(LOWER(:nome), ' —%'))
               OR (:nome <> '' AND LOWER(descricao) LIKE CONCAT(LOWER(:nome), ' - %'))
            ORDER BY COALESCE(data_recebimento, vencimento) DESC
            LIMIT 400
            """, nativeQuery = true)
    List<ContaReceber> buscarDoContato(@Param("clienteId") Long clienteId, @Param("nome") String nome);

    @Query(value = """
            SELECT * FROM contas_receber
            WHERE vencimento >= :inicio
              AND vencimento <= :fim
            ORDER BY vencimento DESC, id DESC
            LIMIT :limite
            """, nativeQuery = true)
    List<ContaReceber> listarPorVencimento(
            @Param("inicio") LocalDate inicio,
            @Param("fim") LocalDate fim,
            @Param("limite") int limite
    );

    @Query(value = """
            SELECT * FROM contas_receber
            WHERE UPPER(COALESCE(status, 'ABERTO')) IN ('ABERTO', 'PARCIAL', 'ATRASADO', 'VENCIDO')
            ORDER BY vencimento ASC, id ASC
            LIMIT :limite
            """, nativeQuery = true)
    List<ContaReceber> listarAbertas(@Param("limite") int limite);
}