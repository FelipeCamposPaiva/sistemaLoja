package com.temdetudo.erp.repository;

import com.temdetudo.erp.entity.ApiToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApiTokenRepository extends JpaRepository<ApiToken, Long> {

    List<ApiToken> findByAtivoTrueAndRevogadoEmIsNullOrderByCriadoEmDesc();

    Optional<ApiToken> findByTokenHashAndAtivoTrueAndRevogadoEmIsNull(String tokenHash);

    List<ApiToken> findAllByOrderByCriadoEmDesc();
}
