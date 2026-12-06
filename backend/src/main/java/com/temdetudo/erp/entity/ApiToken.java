package com.temdetudo.erp.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

import java.time.LocalDateTime;

@Entity
@Table(name = "api_tokens")
public class ApiToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id")
    private Integer empresaId;

    @Column(name = "usuario_id")
    private Integer usuarioId;

    @Column(length = 120)
    private String nome = "Token principal";

    @Column(name = "token_prefixo", length = 16)
    private String tokenPrefixo;

    @JsonIgnore
    @Column(name = "token_hash", nullable = false, length = 64)
    private String tokenHash;

    @Column(length = 500)
    private String escopos = "leitura,escrita";

    private Boolean ativo = true;

    @Column(name = "ultimo_uso_em")
    private LocalDateTime ultimoUsoEm;

    @Column(name = "expira_em")
    private LocalDateTime expiraEm;

    @Column(name = "criado_em")
    private LocalDateTime criadoEm;

    @Column(name = "revogado_em")
    private LocalDateTime revogadoEm;

    /** Só preenchido na criação — nunca persistido. */
    @Transient
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String tokenPlain;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Integer getEmpresaId() { return empresaId; }
    public void setEmpresaId(Integer empresaId) { this.empresaId = empresaId; }
    public Integer getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Integer usuarioId) { this.usuarioId = usuarioId; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getTokenPrefixo() { return tokenPrefixo; }
    public void setTokenPrefixo(String tokenPrefixo) { this.tokenPrefixo = tokenPrefixo; }
    public String getTokenHash() { return tokenHash; }
    public void setTokenHash(String tokenHash) { this.tokenHash = tokenHash; }
    public String getEscopos() { return escopos; }
    public void setEscopos(String escopos) { this.escopos = escopos; }
    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }
    public LocalDateTime getUltimoUsoEm() { return ultimoUsoEm; }
    public void setUltimoUsoEm(LocalDateTime ultimoUsoEm) { this.ultimoUsoEm = ultimoUsoEm; }
    public LocalDateTime getExpiraEm() { return expiraEm; }
    public void setExpiraEm(LocalDateTime expiraEm) { this.expiraEm = expiraEm; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime criadoEm) { this.criadoEm = criadoEm; }
    public LocalDateTime getRevogadoEm() { return revogadoEm; }
    public void setRevogadoEm(LocalDateTime revogadoEm) { this.revogadoEm = revogadoEm; }
    public String getTokenPlain() { return tokenPlain; }
    public void setTokenPlain(String tokenPlain) { this.tokenPlain = tokenPlain; }
}
