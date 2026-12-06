package com.temdetudo.erp.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "webhooks")
public class WebhookEndpoint {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id")
    private Integer empresaId;

    @Column(length = 120)
    private String nome;

    @Column(nullable = false, length = 500)
    private String url;

    @Column(length = 120)
    private String secret;

    private Boolean ativo = true;

    @Column(name = "evento_vendas")
    private Boolean eventoVendas = false;

    @Column(name = "evento_pedidos_enviados")
    private Boolean eventoPedidosEnviados = false;

    @Column(name = "evento_estoque")
    private Boolean eventoEstoque = false;

    @Column(name = "evento_notas_autorizadas")
    private Boolean eventoNotasAutorizadas = false;

    @Column(name = "ultimo_status_http")
    private Integer ultimoStatusHttp;

    @Column(name = "ultimo_envio_em")
    private LocalDateTime ultimoEnvioEm;

    @Column(name = "falhas_consecutivas")
    private Integer falhasConsecutivas = 0;

    @Column(name = "criado_em")
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Integer getEmpresaId() { return empresaId; }
    public void setEmpresaId(Integer empresaId) { this.empresaId = empresaId; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public String getSecret() { return secret; }
    public void setSecret(String secret) { this.secret = secret; }
    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }
    public Boolean getEventoVendas() { return eventoVendas; }
    public void setEventoVendas(Boolean eventoVendas) { this.eventoVendas = eventoVendas; }
    public Boolean getEventoPedidosEnviados() { return eventoPedidosEnviados; }
    public void setEventoPedidosEnviados(Boolean eventoPedidosEnviados) { this.eventoPedidosEnviados = eventoPedidosEnviados; }
    public Boolean getEventoEstoque() { return eventoEstoque; }
    public void setEventoEstoque(Boolean eventoEstoque) { this.eventoEstoque = eventoEstoque; }
    public Boolean getEventoNotasAutorizadas() { return eventoNotasAutorizadas; }
    public void setEventoNotasAutorizadas(Boolean eventoNotasAutorizadas) { this.eventoNotasAutorizadas = eventoNotasAutorizadas; }
    public Integer getUltimoStatusHttp() { return ultimoStatusHttp; }
    public void setUltimoStatusHttp(Integer ultimoStatusHttp) { this.ultimoStatusHttp = ultimoStatusHttp; }
    public LocalDateTime getUltimoEnvioEm() { return ultimoEnvioEm; }
    public void setUltimoEnvioEm(LocalDateTime ultimoEnvioEm) { this.ultimoEnvioEm = ultimoEnvioEm; }
    public Integer getFalhasConsecutivas() { return falhasConsecutivas; }
    public void setFalhasConsecutivas(Integer falhasConsecutivas) { this.falhasConsecutivas = falhasConsecutivas; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime criadoEm) { this.criadoEm = criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(LocalDateTime atualizadoEm) { this.atualizadoEm = atualizadoEm; }
}
