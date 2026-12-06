package com.temdetudo.erp.repository;

import com.temdetudo.erp.entity.ParametroSistema;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ParametroSistemaRepository extends JpaRepository<ParametroSistema, Long> {

    List<ParametroSistema> findByModuloOrderByChaveAsc(String modulo);

    List<ParametroSistema> findByEmpresaIdOrderByModuloAscChaveAsc(Integer empresaId);

    Optional<ParametroSistema> findByEmpresaIdAndModuloAndChave(Integer empresaId, String modulo, String chave);

    List<ParametroSistema> findAllByOrderByModuloAscChaveAsc();
}
