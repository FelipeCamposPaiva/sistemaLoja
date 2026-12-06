package com.temdetudo.erp.dto;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

public class GiroEstoqueDTO {

    private String de;
    private String ate;
    private long dias;
    private List<String> categorias = new ArrayList<>();
    private List<String> tags = new ArrayList<>();
    private List<String> tipos = new ArrayList<>();
    private List<Linha> produtos = new ArrayList<>();

    public String getDe() { return de; }
    public void setDe(String de) { this.de = de; }
    public String getAte() { return ate; }
    public void setAte(String ate) { this.ate = ate; }
    public long getDias() { return dias; }
    public void setDias(long dias) { this.dias = dias; }
    public List<String> getCategorias() { return categorias; }
    public void setCategorias(List<String> categorias) { this.categorias = categorias; }
    public List<String> getTags() { return tags; }
    public void setTags(List<String> tags) { this.tags = tags; }
    public List<String> getTipos() { return tipos; }
    public void setTipos(List<String> tipos) { this.tipos = tipos; }
    public List<Linha> getProdutos() { return produtos; }
    public void setProdutos(List<Linha> produtos) { this.produtos = produtos; }

    public static class Linha {
        private Long id;
        private String nome;
        private String sku;
        private String dataCompra;
        private String notaFiscal;
        private Long notaEntradaId;
        private String categoria;
        private String tipo;
        private List<String> tags = new ArrayList<>();
        private BigDecimal estoqueAtual = BigDecimal.ZERO;
        private BigDecimal estoqueMedio = BigDecimal.ZERO;
        private BigDecimal vendas = BigDecimal.ZERO;
        private BigDecimal giro = BigDecimal.ZERO;
        private BigDecimal dsi = BigDecimal.ZERO;
        private BigDecimal saldoFinal = BigDecimal.ZERO;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getNome() { return nome; }
        public void setNome(String nome) { this.nome = nome; }
        public String getSku() { return sku; }
        public void setSku(String sku) { this.sku = sku; }
        public String getDataCompra() { return dataCompra; }
        public void setDataCompra(String dataCompra) { this.dataCompra = dataCompra; }
        public String getNotaFiscal() { return notaFiscal; }
        public void setNotaFiscal(String notaFiscal) { this.notaFiscal = notaFiscal; }
        public Long getNotaEntradaId() { return notaEntradaId; }
        public void setNotaEntradaId(Long notaEntradaId) { this.notaEntradaId = notaEntradaId; }
        public String getCategoria() { return categoria; }
        public void setCategoria(String categoria) { this.categoria = categoria; }
        public String getTipo() { return tipo; }
        public void setTipo(String tipo) { this.tipo = tipo; }
        public List<String> getTags() { return tags; }
        public void setTags(List<String> tags) { this.tags = tags; }
        public BigDecimal getEstoqueAtual() { return estoqueAtual; }
        public void setEstoqueAtual(BigDecimal estoqueAtual) { this.estoqueAtual = estoqueAtual; }
        public BigDecimal getEstoqueMedio() { return estoqueMedio; }
        public void setEstoqueMedio(BigDecimal estoqueMedio) { this.estoqueMedio = estoqueMedio; }
        public BigDecimal getVendas() { return vendas; }
        public void setVendas(BigDecimal vendas) { this.vendas = vendas; }
        public BigDecimal getGiro() { return giro; }
        public void setGiro(BigDecimal giro) { this.giro = giro; }
        public BigDecimal getDsi() { return dsi; }
        public void setDsi(BigDecimal dsi) { this.dsi = dsi; }
        public BigDecimal getSaldoFinal() { return saldoFinal; }
        public void setSaldoFinal(BigDecimal saldoFinal) { this.saldoFinal = saldoFinal; }
    }
}
