package com.temdetudo.erp.repository;

import com.temdetudo.erp.entity.WebhookEndpoint;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WebhookEndpointRepository extends JpaRepository<WebhookEndpoint, Long> {

    List<WebhookEndpoint> findAllByOrderByIdAsc();

    List<WebhookEndpoint> findByAtivoTrueOrderByIdAsc();
}
