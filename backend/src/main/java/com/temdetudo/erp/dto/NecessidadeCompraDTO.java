package com.temdetudo.erp.dto;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

public class NecessidadeCompraDTO {

    private List<Linha> produtos = new ArrayList<>();
    private List<String> tags = new ArrayList<>();
    private List<String> marcas = new ArrayList<>();
    private List<String> fornecedores = new ArrayList<>();
    private List<Opcao> depositos = new ArrayList<>();
    private List<Opcao> naturezas = new ArrayList<>();

    public List<Linha> getProdutos() { return produtos; }
    public void setProdutos(List<Linha> produtos) { this.produtos = produtos; }
    public List<String> getTags() { return tags; }
    public void setTags(List<String> tags) { this.tags = tags; }
    public List<String> getMarcas() { return marcas; }
    public void setMarcas(List<String> marcas) { this.marcas = marcas; }
    public List<String> getFornecedores() { return fornecedores; }
    public void setFornecedores(List<String> fornecedores) { this.fornecedores = fornecedores; }
    public List<Opcao> getDepositos() { return depositos; }
    public void setDepositos(List<Opcao> depositos) { this.depositos = depositos; }
    public List<Opcao> getNaturezas() { return naturezas; }
    public void setNaturezas(List<Opcao> naturezas) { this.naturezas = naturezas; }

    public static class Opcao {
        private String id;
        private String nome;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getNome() { return nome; }
        public void setNome(String nome) { this.nome = nome; }
    }

    public static class Linha {
        private Long id;
        private String nome;
        private String sku;
        private String gtin;
        private String fornecedor;
        private String unidade;
        private String marca;
        private String localizacao;
        private String ncm;
        private String tipo;
        private BigDecimal custoMedio = BigDecimal.ZERO;
        private BigDecimal entradasPrevistas = BigDecimal.ZERO;
        private BigDecimal saidasPrevistas = BigDecimal.ZERO;
        private BigDecimal estoqueFisico = BigDecimal.ZERO;
        private BigDecimal estoqueVirtual = BigDecimal.ZERO;
        private BigDecimal estoqueMinimo = BigDecimal.ZERO;
        private BigDecimal estoqueMaximo = BigDecimal.ZERO;
        private BigDecimal comprar = BigDecimal.ZERO;
        private Integer coberturaDias;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getNome() { return nome; }
        public void setNome(String nome) { this.nome = nome; }
        public String getSku() { return sku; }
        public void setSku(String sku) { this.sku = sku; }
        public String getGtin() { return gtin; }
        public void setGtin(String gtin) { this.gtin = gtin; }
        public String getFornecedor() { return fornecedor; }
        public void setFornecedor(String fornecedor) { this.fornecedor = fornecedor; }
        public String getUnidade() { return unidade; }
        public void setUnidade(String unidade) { this.unidade = unidade; }
        public String getMarca() { return marca; }
        public void setMarca(String marca) { this.marca = marca; }
        public String getLocalizacao() { return localizacao; }
        public void setLocalizacao(String localizacao) { this.localizacao = localizacao; }
        public String getNcm() { return ncm; }
        public void setNcm(String ncm) { this.ncm = ncm; }
        public String getTipo() { return tipo; }
        public void setTipo(String tipo) { this.tipo = tipo; }
        public BigDecimal getCustoMedio() { return custoMedio; }
        public void setCustoMedio(BigDecimal custoMedio) { this.custoMedio = custoMedio; }
        public BigDecimal getEntradasPrevistas() { return entradasPrevistas; }
        public void setEntradasPrevistas(BigDecimal entradasPrevistas) { this.entradasPrevistas = entradasPrevistas; }
        public BigDecimal getSaidasPrevistas() { return saidasPrevistas; }
        public void setSaidasPrevistas(BigDecimal saidasPrevistas) { this.saidasPrevistas = saidasPrevistas; }
        public BigDecimal getEstoqueFisico() { return estoqueFisico; }
        public void setEstoqueFisico(BigDecimal estoqueFisico) { this.estoqueFisico = estoqueFisico; }
        public BigDecimal getEstoqueVirtual() { return estoqueVirtual; }
        public void setEstoqueVirtual(BigDecimal estoqueVirtual) { this.estoqueVirtual = estoqueVirtual; }
        public BigDecimal getEstoqueMinimo() { return estoqueMinimo; }
        public void setEstoqueMinimo(BigDecimal estoqueMinimo) { this.estoqueMinimo = estoqueMinimo; }
        public BigDecimal getEstoqueMaximo() { return estoqueMaximo; }
        public void setEstoqueMaximo(BigDecimal estoqueMaximo) { this.estoqueMaximo = estoqueMaximo; }
        public BigDecimal getComprar() { return comprar; }
        public void setComprar(BigDecimal comprar) { this.comprar = comprar; }
        public Integer getCoberturaDias() { return coberturaDias; }
        public void setCoberturaDias(Integer coberturaDias) { this.coberturaDias = coberturaDias; }
    }
}
