package com.temdetudo.erp.repository;

import com.temdetudo.erp.entity.PedidoVenda;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PedidoVendaRepository extends JpaRepository<PedidoVenda, Integer> {

    Optional<PedidoVenda> findFirstByNumero(String numero);

    List<PedidoVenda> findByNumeroIn(Collection<String> numeros);

    @Query(value = """
            SELECT *
            FROM pedidos_venda
            WHERE JSON_UNQUOTE(JSON_EXTRACT(detalhes, '$.olistId')) IN (:chaves)
            """, nativeQuery = true)
    List<PedidoVenda> findByOlistIdIn(@Param("chaves") Collection<String> chaves);

    List<PedidoVenda> findByDataPedidoGreaterThanEqual(LocalDateTime inicio);

    List<PedidoVenda> findByDataPedidoBetweenOrderByDataPedidoDesc(LocalDateTime inicio, LocalDateTime fim);

    @Query(value = """
            SELECT *
            FROM pedidos_venda
            WHERE data_pedido >= :inicio
              AND data_pedido < :fim
            ORDER BY data_pedido DESC, id DESC
            LIMIT :limite OFFSET :offset
            """, nativeQuery = true)
    List<PedidoVenda> listarFiltrado(
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim,
            @Param("limite") int limite,
            @Param("offset") int offset
    );

    @Query(value = """
            SELECT p.id,
                   p.numero,
                   p.cliente_id,
                   p.cliente_nome,
                   p.data_pedido,
                   p.valor_total,
                   p.status,
                   JSON_UNQUOTE(JSON_EXTRACT(p.detalhes, '$.formaPagamento'))
            FROM pedidos_venda p
            WHERE p.cliente_id = :clienteId
               OR (:nome <> '' AND LOWER(p.cliente_nome) = LOWER(:nome))
            """, nativeQuery = true)
    List<Object[]> resumirDoCliente(@Param("clienteId") Integer clienteId, @Param("nome") String nome);
}
