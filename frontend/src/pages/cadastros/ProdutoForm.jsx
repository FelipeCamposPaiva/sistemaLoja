import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    BarChart3,
    Bold,
    Check,
    ChevronLeft,
    ChevronRight,
    DollarSign,
    Factory,
    FileText,
    History,
    ImagePlus,
    Info,
    Italic,
    Layers,
    Link2,
    List,
    ListOrdered,
    Megaphone,
    MoreHorizontal,
    Package,
    Pencil,
    Percent,
    Plus,
    Receipt,
    RemoveFormatting,
    Save,
    Search,
    SlidersHorizontal,
    Sparkles,
    Tags,
    Trash2,
    TrendingUp,
    Underline,
    Wallet,
    X
} from "lucide-react";

import { caminhoDa, lerCategorias } from "../../constants/categoriasProdutos";
import { capitalizarNome } from "../../constants/mascarasContato";
import { lerEmbalagens, TIPOS_EMBALAGEM } from "../../constants/embalagens";
import { CATALOGO_INTEGRACOES, catalogoPorId } from "../../constants/integracoes";
import { alinharPrecos, rotuloOff } from "../../constants/precoPromocional";
import ROTAS from "../../constants/rotas";
import HistoricoAuditoria from "../../components/HistoricoAuditoria";
import MidiaProduto from "../../components/MidiaProduto";
import { listarClientes } from "../../services/clientes.service";
import { DEPOSITOS } from "../../services/estoqueLocais";
import { excluirMidiaProduto, parseMidia, urlMidia } from "../../services/produtoMidia.service";
import {
    acharProdutoCatalogo,
    componenteRepetido,
    componentesDoProduto,
    resumoUsos,
    skuChave,
    usosDoComponente
} from "../../services/kitComposicao";

const ABAS = [
    { id: "gerais", nome: "Dados gerais", icone: FileText },
    { id: "comp", nome: "Dados complementares", icone: FileText },
    { id: "ficha", nome: "Ficha técnica", icone: FileText },
    { id: "estoque", nome: "Estoque", icone: Package },
    { id: "custos", nome: "Custos", icone: DollarSign },
    { id: "precos", nome: "Preços", icone: Tags },
    { id: "anuncios", nome: "Anúncios", icone: Megaphone },
    { id: "outros", nome: "Outros", icone: MoreHorizontal },
    { id: "historico", nome: "Histórico de alterações", icone: History }
];

const TIPOS = [
    { id: "simples", label: "Simples" },
    { id: "kits", label: "Kit" },
    { id: "variacoes", label: "Com variações" },
    { id: "fabricado", label: "Fabricado" },
    { id: "materia-prima", label: "Matéria-prima" }
];

const ORIGENS = [
    { id: "0", label: "0 - Nacional, exceto as indicadas nos códigos 3, 4, 5 e 8" },
    { id: "1", label: "1 - Estrangeira - Importação direta, exceto a indicada no código 6" },
    { id: "2", label: "2 - Estrangeira - Adquirida no mercado interno, exceto a indicada no código 7" },
    { id: "3", label: "3 - Nacional, mercadoria ou bem com Conteúdo de Importação superior a 40% e inferior ou igual a 70%" },
    { id: "4", label: "4 - Nacional, cuja produção tenha sido feita em conformidade com os processos produtivos básicos" },
    { id: "5", label: "5 - Nacional, mercadoria ou bem com Conteúdo de Importação inferior ou igual a 40%" },
    { id: "6", label: "6 - Estrangeira - Importação direta, sem similar nacional, constante em lista da CAMEX" },
    { id: "7", label: "7 - Estrangeira - Adquirida no mercado interno, sem similar nacional, constante em lista da CAMEX" },
    { id: "8", label: "8 - Nacional, mercadoria ou bem com Conteúdo de Importação superior a 70%" }
];

const UNIDADES = [
    { id: "UN", nome: "Unidade" },
    { id: "PC", nome: "Peça" },
    { id: "CX", nome: "Caixa" },
    { id: "PCT", nome: "Pacote" },
    { id: "PAR", nome: "Par" },
    { id: "KIT", nome: "Kit" },
    { id: "JG", nome: "Jogo" },
    { id: "CJ", nome: "Conjunto" },
    { id: "DZ", nome: "Dúzia" },
    { id: "CT", nome: "Cartela" },
    { id: "FD", nome: "Fardo" },
    { id: "RL", nome: "Rolo" },
    { id: "SC", nome: "Saco" },
    { id: "KG", nome: "Quilograma" },
    { id: "G", nome: "Grama" },
    { id: "LT", nome: "Litro" },
    { id: "ML", nome: "Mililitro" },
    { id: "MT", nome: "Metro" },
    { id: "CM", nome: "Centímetro" },
    { id: "M2", nome: "Metro quadrado" },
    { id: "M3", nome: "Metro cúbico" },
    { id: "TON", nome: "Tonelada" }
];
const LINHAS = ["Padrão", "Premium", "Econômica", "Infantil", "Escolar"];
const ATRIBUTOS_COMUNS = ["Cor", "Tamanho", "Material", "Público", "Voltagem", "Modelo", "Capacidade"];

const SUGESTAO_NCM = [
    { teste: /caneta|lapiseira|marca[- ]?texto/i, ncm: "96081000" },
    { teste: /caderno|agenda|bloco|papel/i, ncm: "48201000" },
    { teste: /adesivo|fita adesiva|durex/i, ncm: "39199000" },
    { teste: /brinquedo|bonec|jogo/i, ncm: "95030099" },
    { teste: /abafador|ruido|protetor auricular/i, ncm: "39269090" },
    { teste: /cabo|adaptador|carregador/i, ncm: "85444200" },
    { teste: /pilha|bateria/i, ncm: "85061019" },
    { teste: /sacola|embalagem|saco/i, ncm: "39232910" },
    { teste: /perfume|col[oô]nia/i, ncm: "33030010" },
    { teste: /sabonete|shampoo/i, ncm: "34011190" }
];

function texto(valor) {
    return String(valor ?? "").trim();
}

function numero(valor) {
    const bruto = texto(valor).replace(/[^\d,.-]/g, "");
    if (!bruto) {
        return 0;
    }
    if (bruto.includes(",") && bruto.includes(".")) {
        return Number(bruto.replace(/\./g, "").replace(",", ".")) || 0;
    }
    if (bruto.includes(",")) {
        return Number(bruto.replace(",", ".")) || 0;
    }
    return Number(bruto) || 0;
}

function mascara(valor, grupos) {
    const digitos = texto(valor).replace(/\D/g, "");
    const limite = grupos.reduce((soma, parte) => soma + parte, 0);
    const fonte = digitos.slice(0, limite);
    let indice = 0;
    const partes = [];
    grupos.forEach((parte) => {
        const trecho = fonte.slice(indice, indice + parte);
        if (trecho) {
            partes.push(trecho);
        }
        indice += parte;
    });
    return partes.join(".");
}

function formatarNcm(valor) {
    return mascara(valor, [4, 2, 2]);
}

function formatarCest(valor) {
    return mascara(valor, [2, 3, 2]);
}

function digitoGtin(corpo) {
    const soma = corpo.split("").reverse().reduce((total, digito, indice) => {
        return total + Number(digito) * (indice % 2 === 0 ? 3 : 1);
    }, 0);
    return String((10 - (soma % 10)) % 10);
}

function gerarGtin(usados) {
    const ocupados = new Set(usados);
    for (let tentativa = 0; tentativa < 12; tentativa += 1) {
        const corpo = `20${Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join("")}`;
        const codigo = `${corpo}${digitoGtin(corpo)}`;
        if (!ocupados.has(codigo)) {
            return codigo;
        }
    }
    return "";
}

function unidadesDo(atual) {
    const codigo = texto(atual).toUpperCase();
    if (codigo && !UNIDADES.some((item) => item.id === codigo)) {
        return [...UNIDADES, { id: codigo, nome: "Cadastro atual" }];
    }
    return UNIDADES;
}

function moeda(valor) {
    return numero(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function kitNum(valor, casas = 5) {
    return numero(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

function roundKit(valor) {
    return Math.round((Number(valor) || 0) * 100000) / 100000;
}

function acharNoCatalogo(catalogo, termo, proprioId) {
    const busca = texto(termo);
    if (!busca) {
        return null;
    }
    const lista = (catalogo || []).filter((item) => String(item.id || "") !== String(proprioId || ""));
    const chave = skuChave(busca.split("—")[0]);
    return lista.find((item) => skuChave(item.sku) === chave || skuChave(item.gtin) === chave || skuChave(item.codigoFornecedor) === chave)
        || lista.find((item) => texto(item.nome).toLowerCase() === busca.toLowerCase())
        || lista.find((item) => texto(item.nome).toLowerCase().includes(busca.toLowerCase()));
}

function qtd(valor) {
    return numero(valor).toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function dataCurta(valor) {
    if (!valor) {
        return "";
    }
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) {
        return texto(valor);
    }
    return data.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function slugDe(nome) {
    return texto(nome)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

const PALAVRAS_CURTAS = new Set(["de", "da", "do", "das", "dos", "e", "em", "para", "com", "a", "o", "as", "os", "um", "uma", "no", "na", "nos", "nas", "por", "ao", "aos", "ou"]);

function semHtml(valor) {
    return texto(valor).replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

function escaparHtml(valor) {
    return texto(valor).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function limitarTexto(valor, maximo) {
    const base = texto(valor);
    if (base.length <= maximo) {
        return base;
    }
    const corte = base.slice(0, maximo - 1);
    const espaco = corte.lastIndexOf(" ");
    return `${(espaco > 40 ? corte.slice(0, espaco) : corte).trim()}.`;
}

function termosDe(...fontes) {
    const vistos = new Set();
    const termos = [];
    fontes.filter(Boolean).forEach((fonte) => {
        texto(fonte).split(/[^0-9A-Za-zÀ-ÿ]+/).forEach((parte) => {
            const palavra = capitalizarNome(parte);
            const chave = palavra.toLocaleLowerCase("pt-BR");
            if (chave.length < 3 || PALAVRAS_CURTAS.has(chave) || vistos.has(chave)) {
                return;
            }
            vistos.add(chave);
            termos.push(palavra);
        });
    });
    return termos;
}

function conteudoLoja(dados) {
    const nome = texto(dados?.nome);
    const marca = texto(dados?.marca);
    const categoria = texto(dados?.categoria).split(/[>/|]/).map((parte) => parte.trim()).filter(Boolean).pop() || "";
    if (!nome) {
        return { slug: "", keywords: "", tituloSeo: "", descricaoSeo: "", descricao: "", tags: [] };
    }
    const termos = termosDe(nome, marca, categoria).slice(0, 8);
    const marcaNoNome = marca && nome.toLocaleLowerCase("pt-BR").includes(marca.toLocaleLowerCase("pt-BR"));
    const tituloSeo = limitarTexto(marca && !marcaNoNome ? `${nome} | ${marca}` : nome, 70);
    const detalhes = [marca ? `da marca ${marca}` : "", categoria ? `da categoria ${categoria}` : ""].filter(Boolean);
    const precoNumero = numero(dados?.preco);
    const preco = precoNumero > 0 && /,\d{2}$/.test(texto(dados?.preco))
        ? ` por ${precoNumero.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
        : "";
    const frase = detalhes.length ? `${nome}, ${detalhes.join(" e ")}` : nome;
    const descricaoSeo = limitarTexto(`${frase}${preco}. Compre na loja e no e-commerce.`, 160);
    const descricao = `<p><strong>${escaparHtml(nome)}</strong></p><p>${escaparHtml(frase)}. Produto disponível para venda na loja e no e-commerce${escaparHtml(preco)}.</p>`;
    return {
        slug: slugDe(nome),
        keywords: termos.map((termo) => termo.toLocaleLowerCase("pt-BR")).join(", "),
        tituloSeo,
        descricaoSeo,
        descricao,
        tags: termos
    };
}

function aplicarConteudoLoja(atual, next) {
    const antes = conteudoLoja(atual);
    const depois = conteudoLoja(next);
    const pode = (campo) => {
        if (campo === "tags") {
            const lista = atual.tags || [];
            return !lista.length || JSON.stringify(lista) === JSON.stringify(antes.tags);
        }
        if (campo === "descricao") {
            return !semHtml(atual.descricao) || semHtml(atual.descricao) === semHtml(antes.descricao);
        }
        return !texto(atual[campo]) || atual[campo] === antes[campo];
    };
    if (pode("slug")) {
        next.slug = depois.slug;
    }
    if (pode("keywords")) {
        next.keywords = depois.keywords;
    }
    if (pode("tituloSeo")) {
        next.tituloSeo = depois.tituloSeo;
    }
    if (pode("descricaoSeo")) {
        next.descricaoSeo = depois.descricaoSeo;
    }
    if (pode("descricao")) {
        next.descricao = depois.descricao;
    }
    if (pode("tags")) {
        next.tags = depois.tags;
    }
    return { anterior: antes.descricao, proxima: next.descricao };
}

function markupDe(preco, custo) {
    const venda = numero(preco);
    const compra = numero(custo);
    if (venda <= 0 || compra <= 0) {
        return "";
    }
    return (venda / compra).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

function pct(valor) {
    return `${numero(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function margemDe(venda, custo) {
    const preco = numero(venda);
    const base = numero(custo);
    if (!preco) {
        return 0;
    }
    return ((preco - base) / preco) * 100;
}

function dataHoje() {
    return new Date().toLocaleDateString("pt-BR");
}

function dataDia(valor) {
    const atual = texto(valor);
    if (/^\d{2}\/\d{2}\/\d{4}/.test(atual)) {
        return atual.slice(0, 10);
    }
    if (!atual) {
        return "";
    }
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) {
        return atual;
    }
    return data.toLocaleDateString("pt-BR");
}

function ordemData(valor) {
    const partes = texto(valor).slice(0, 10).split("/");
    if (partes.length !== 3) {
        return 0;
    }
    return Number(partes[2]) * 10000 + Number(partes[1]) * 100 + Number(partes[0]);
}

function mediaCustos(lista, extra) {
    const valores = [...(lista || []).map((item) => numero(item.custo)), numero(extra)].filter((valor) => valor > 0);
    if (!valores.length) {
        return 0;
    }
    return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

function campoMoeda(valor) {
    const atual = numero(valor);
    return atual ? atual.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
}

function precoFinal(item) {
    const base = numero(item?.preco);
    const desconto = numero(item?.desconto);
    if (!desconto) {
        return base;
    }
    return Math.round(base * (1 - desconto / 100) * 100) / 100;
}

function listaExtra(ficha, nome) {
    return (ficha?.precos || []).find((item) => texto(item.lista).toLowerCase() === nome.toLowerCase()) || {};
}

function listasDoProduto(produto) {
    const ficha = produto?.ficha || {};
    const promo = numero(produto?.precoPromocional);
    const atacado = numero(produto?.precoAtacado);
    const market = listaExtra(ficha, "Marketplace");
    const revenda = listaExtra(ficha, "Revenda");
    const fixas = [
        { id: "padrao", nome: "Padrão (Varejo)", detalhe: "Preço para loja física e e-commerce", tipo: "Venda", preco: produto?.preco || 0, desconto: "", vigencia: "", ativo: "sim" },
        { id: "promo", nome: "Promoção", detalhe: "Campanhas e datas especiais", tipo: "Venda", preco: promo || produto?.preco || 0, desconto: produto?.descontoPercentual || "", vigencia: "", ativo: promo > 0 ? "sim" : "nao" },
        { id: "atacado", nome: "Atacado", detalhe: "Compras acima de 10 unidades", tipo: "Venda", preco: atacado, desconto: "", vigencia: "", ativo: atacado > 0 ? "sim" : "nao" },
        { id: "marketplace", nome: "Marketplace", detalhe: "Venda em marketplaces", tipo: "Venda", preco: market.preco || 0, desconto: market.desconto || "", vigencia: market.vigencia || "", ativo: market.ativo || (numero(market.preco) > 0 ? "sim" : "nao") },
        { id: "revenda", nome: "Revenda", detalhe: "Lojistas e parceiros", tipo: "Venda", preco: revenda.preco || 0, desconto: revenda.desconto || "", vigencia: revenda.vigencia || "", ativo: revenda.ativo || "nao" },
        { id: "custo", nome: "Custo de referência", detalhe: "Preço de custo (para cálculo de margem)", tipo: "Custo", preco: produto?.custo || 0, desconto: "", vigencia: "", ativo: "nao" }
    ];
    const extras = (ficha.precos || [])
        .filter((item) => !["marketplace", "revenda", "padrão", "promocional", "promoção", "atacado"].includes(texto(item.lista).toLowerCase()))
        .map((item, indice) => ({
            id: `extra-${indice}`,
            nome: item.lista,
            detalhe: item.detalhe || "Lista personalizada",
            tipo: item.tipo || "Venda",
            preco: item.preco || 0,
            desconto: item.desconto || "",
            vigencia: item.vigencia || "",
            ativo: item.ativo || "sim",
            extra: true
        }));
    return [...fixas.slice(0, 5), ...extras, fixas[5]];
}

function precosDaLista(fonte) {
    return (fonte || [])
        .filter((item) => item.id === "marketplace" || item.id === "revenda" || item.extra)
        .filter((item) => numero(item.preco) || item.ativo === "sim")
        .map((item) => ({
            lista: item.id === "marketplace" ? "Marketplace" : item.id === "revenda" ? "Revenda" : item.nome,
            preco: String(item.preco || ""),
            desconto: String(item.desconto || ""),
            vigencia: item.vigencia || "",
            ativo: item.ativo,
            tipo: item.tipo || "Venda",
            detalhe: item.detalhe || ""
        }));
}

function historicoInicial(produto, ficha) {
    const lista = Array.isArray(ficha?.historicoCustos) ? ficha.historicoCustos : [];
    const linhas = lista.map((item) => ({
        data: item.data || "",
        tipo: item.tipo === "Compra" ? "Compra" : "Ajuste",
        descricao: item.descricao || "",
        custo: item.custo || "",
        medio: item.medio || "",
        venda: item.venda || ""
    })).filter((item) => numero(item.custo) || numero(item.venda) || texto(item.descricao));
    if (linhas.length || (!numero(produto?.custo) && !numero(produto?.preco))) {
        return linhas;
    }
    return [{
        data: dataDia(produto?.criadoEm) || "ao salvar",
        tipo: "Ajuste",
        descricao: "Custo atual do cadastro",
        custo: produto?.custo ? String(produto.custo) : "",
        medio: String(produto?.custoMedio || produto?.custo || ""),
        venda: produto?.preco ? String(produto.preco) : ""
    }];
}

function sugerirNcm(nome, categoria) {
    const base = `${nome || ""} ${categoria || ""}`;
    return SUGESTAO_NCM.find((item) => item.teste.test(base))?.ncm || "";
}

function opcoesCategoria(grupos) {
    const lista = lerCategorias();
    const vistas = new Set();
    const saida = lista.filter((item) => item.ativo !== false).map((item) => {
        const rotulo = caminhoDa(lista, item.id).join(" › ") || item.nome;
        vistas.add(rotulo.toLowerCase());
        return { rotulo, grupo: item.grupo || item.nome, nome: item.nome };
    });
    (grupos || []).forEach((grupo) => {
        const nome = texto(grupo);
        if (nome && !vistas.has(nome.toLowerCase())) {
            saida.push({ rotulo: nome, grupo: nome, nome });
        }
    });
    return saida.sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}

function rotuloCategoria(valor, opcoes) {
    const atual = texto(valor);
    const achada = opcoes.find((item) => item.rotulo === atual || item.grupo === atual || item.nome === atual);
    return achada?.rotulo || atual;
}

function categoriaGravada(valor, opcoes) {
    const atual = texto(valor);
    const achada = opcoes.find((item) => item.rotulo === atual || item.grupo === atual || item.nome === atual);
    return achada?.grupo || atual;
}

function nomeCanal(id) {
    return catalogoPorId(id)?.nome || id || "E-commerce";
}

function montar(produto) {
    const ficha = produto?.ficha || {};
    const precosExtras = Array.isArray(ficha.precos) ? ficha.precos : [];
    const precos = [{
        lista: "Padrão",
        preco: produto?.preco ? String(produto.preco) : "",
        promocional: produto?.precoPromocional ? String(produto.precoPromocional) : ""
    }];
    if (Number(produto?.precoAtacado) > 0 || precosExtras.some((item) => item.lista === "Atacado")) {
        const atacado = precosExtras.find((item) => item.lista === "Atacado");
        precos.push({
            lista: "Atacado",
            preco: atacado?.preco || (produto?.precoAtacado ? String(produto.precoAtacado) : ""),
            promocional: atacado?.promocional || ""
        });
    }
    precosExtras.forEach((item) => {
        if (item.lista && !precos.some((preco) => preco.lista === item.lista)) {
            precos.push({ lista: item.lista, preco: item.preco || "", promocional: item.promocional || "" });
        }
    });
    const fornecedores = Array.isArray(ficha.fornecedores) && ficha.fornecedores.length
        ? ficha.fornecedores.map((item) => ({ nome: item.nome || "", codigo: item.codigo || "" }))
        : (ficha.fornecedor || produto?.codigoFornecedor
            ? [{ nome: ficha.fornecedor || "", codigo: ficha.codigoFornecedor || produto?.codigoFornecedor || "" }]
            : []);
    return {
        nome: capitalizarNome(produto?.nome || ""),
        sku: produto?.sku || "",
        gtin: produto?.gtin || produto?.codigoBarras || "",
        unidade: texto(produto?.unidade || "UN").toUpperCase(),
        ncm: formatarNcm(produto?.ncm),
        cest: formatarCest(produto?.cest),
        categoria: produto?.categoria || produto?.grupo || "",
        marca: produto?.marca || ficha.marca || "",
        preco: campoMoeda(produto?.preco),
        precoPromocional: numero(produto?.precoPromocional) ? campoMoeda(produto.precoPromocional) : "",
        descontoPercentual: produto?.descontoPercentual ? String(produto.descontoPercentual) : "",
        custo: produto?.custo ? String(produto.custo) : "",
        custoMedio: produto?.custoMedio ? String(produto.custoMedio) : "",
        estoque: produto?.estoque != null ? String(produto.estoque) : "0",
        estoqueMinimo: produto?.estoqueMinimo != null ? String(produto.estoqueMinimo) : "0",
        estoqueMaximo: produto?.estoqueMaximo != null ? String(produto.estoqueMaximo) : "0",
        localizacao: produto?.localizacao || "",
        tipo: produto?.tipo && produto.tipo !== "todos" && produto.tipo !== "contem" ? produto.tipo : "simples",
        componentes: componentesDoProduto(produto || {}),
        descricao: produto?.observacoes || "",
        observacao: ficha.observacao || "",
        tags: Array.isArray(produto?.tags) ? produto.tags : [],
        precos,
        atributos: Array.isArray(ficha.atributos) ? ficha.atributos.map((item) => ({ nome: item.nome || "", valor: item.valor || "" })) : [],
        fornecedores,
        anunciosManuais: Array.isArray(ficha.anunciosManuais) ? ficha.anunciosManuais : [],
        origem: ficha.origem || "0",
        pesoLiquido: produto?.peso ? String(produto.peso) : "0",
        pesoBruto: ficha.pesoBruto || "0",
        volumes: ficha.volumes || "0",
        tipoEmbalagem: ficha.tipoEmbalagem || "Pacote / Caixa",
        embalagem: ficha.embalagem || "",
        largura: ficha.largura || "0",
        altura: ficha.altura || "0",
        comprimento: ficha.comprimento || "0",
        pesoEmbalagem: ficha.pesoEmbalagem || "0",
        controlarEstoque: ficha.controlarEstoque || (produto?.consomeEstoque === false ? "nao" : "sim"),
        sobEncomenda: ficha.sobEncomenda || "nao",
        diasPreparacao: ficha.diasPreparacao || "0",
        localFiscal: ficha.localFiscal || "",
        tabelaMedidas: ficha.tabelaMedidas || "",
        slug: ficha.slug || "",
        keywords: ficha.keywords || "",
        tituloSeo: ficha.tituloSeo || "",
        descricaoSeo: ficha.descricaoSeo || "",
        garantia: ficha.garantia || "",
        linha: ficha.linha || "",
        markup: ficha.markup || "",
        vender: ficha.vender || (produto?.ativo === false ? "nao" : "sim"),
        unidadesCaixa: ficha.unidadesCaixa || "1",
        gtinTributavel: ficha.gtinTributavel || "",
        unidadeTributavel: ficha.unidadeTributavel || "",
        fatorConversao: ficha.fatorConversao || "0",
        enquadramentoIpi: ficha.enquadramentoIpi || "",
        valorIpi: ficha.valorIpi || "",
        codigoAnp: ficha.codigoAnp || "",
        enquadramentoLegalIpi: ficha.enquadramentoLegalIpi || "",
        notificarEstoque: ficha.notificarEstoque || "sim",
        saldoAnterior: ficha.saldoAnterior || "0",
        impostos: ficha.impostos || "0",
        historicoCustos: historicoInicial(produto, ficha),
        depositoPadrao: ficha.depositoPadrao || "",
        gerarOp: ficha.gerarOp || "nao",
        eixos: eixosDe(ficha),
        grade: gradeDe(ficha)
    };
}

function eixosDe(ficha) {
    const lista = Array.isArray(ficha?.eixos) ? ficha.eixos : [];
    return lista.map((item) => ({
        nome: item.nome || "Variação",
        valores: texto(item.valores).split("|").map((valor) => valor.trim()).filter(Boolean)
    }));
}

function gradeDe(ficha) {
    const lista = Array.isArray(ficha?.grade) ? ficha.grade : [];
    return lista.map((item) => ({
        chave: item.chave || item.variacao || "",
        variacao: item.variacao || item.chave || "",
        sku: item.sku || "",
        preco: item.preco || "",
        estoque: item.estoque || "0",
        custo: item.custo || ""
    })).filter((item) => item.chave);
}

function combinacoes(eixos) {
    const ativos = (eixos || []).filter((eixo) => eixo.valores?.length);
    if (!ativos.length) {
        return [];
    }
    return ativos.reduce((acc, eixo) => {
        if (!acc.length) {
            return eixo.valores.map((valor) => [valor]);
        }
        const saida = [];
        acc.forEach((combo) => {
            eixo.valores.forEach((valor) => saida.push([...combo, valor]));
        });
        return saida;
    }, []);
}

function skuVariacao(skuPai, valor) {
    const digitos = String(valor || "").replace(/\D/g, "");
    const base = String(skuPai || "").replace(/[-_ ]?\d+$/, "").replace(/-$/, "");
    if (base && digitos) {
        return `${base}-${digitos.padStart(3, "0")}`;
    }
    const complemento = slugDe(valor).slice(0, 16);
    return base && complemento ? `${base}-${complemento}` : complemento;
}

function montarGrade(eixos, grade, skuPai, precoPai) {
    const porChave = new Map((grade || []).map((item) => [item.chave || item.variacao, item]));
    return combinacoes(eixos).map((combo) => {
        const chave = combo.join(" / ");
        const existe = porChave.get(chave);
        if (existe) {
            return { ...existe, chave, variacao: chave };
        }
        return {
            chave,
            variacao: chave,
            sku: skuVariacao(skuPai, combo.length === 1 ? combo[0] : chave),
            preco: precoPai || "",
            estoque: "0",
            custo: ""
        };
    });
}

function Campo({ label, dica, info, children, largo }) {
    return (
        <label className={largo ? "pcad-campo is-largo" : "pcad-campo"}>
            <span>
                {label}
                {info ? <Info size={13} title={info} /> : null}
            </span>
            {children}
            {dica ? <small>{dica}</small> : null}
        </label>
    );
}

function Sufixo({ valor, onChange, unidade, passo = "0.001" }) {
    return (
        <div className="pcad-sufixo">
            <input value={valor} onChange={(e) => onChange(e.target.value)} inputMode="decimal" step={passo} />
            <b>{unidade}</b>
        </div>
    );
}

function Moeda({ valor, onChange }) {
    return (
        <div className="pcad-moeda">
            <b>R$</b>
            <input
                value={valor}
                placeholder="0,00"
                inputMode="decimal"
                onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
                onBlur={() => onChange(campoMoeda(valor))}
            />
        </div>
    );
}

function SeletorUnidade({ valor, onChange, permitirVazio }) {
    return (
        <select value={valor || ""} onChange={(e) => onChange(e.target.value)}>
            {permitirVazio ? <option value="">Igual à unidade do produto</option> : null}
            {unidadesDo(valor).map((item) => (
                <option key={item.id} value={item.id}>{item.id} — {item.nome}</option>
            ))}
        </select>
    );
}

export default function ProdutoForm({ produto, catalogo = [], marcas = [], grupos = [], onAbrir, onFechar, onSalvar }) {
    const [aba, setAba] = useState("gerais");
    const [form, setForm] = useState(() => montar(produto));
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [principalNova, setPrincipalNova] = useState(false);
    const [tagsTexto, setTagsTexto] = useState("");
    const [paginaCusto, setPaginaCusto] = useState(1);
    const [novoCusto, setNovoCusto] = useState(false);
    const [graficoCusto, setGraficoCusto] = useState(false);
    const [indiceCusto, setIndiceCusto] = useState(-1);
    const [custoForm, setCustoForm] = useState({ data: dataHoje(), tipo: "Compra", descricao: "", custo: "", medio: "", venda: "" });
    const [fornecedoresLista, setFornecedoresLista] = useState([]);
    const [pendentesFoto, setPendentesFoto] = useState([]);
    const [pendentesVideo, setPendentesVideo] = useState([]);
    const [urlVideo, setUrlVideo] = useState("");
    const [canais, setCanais] = useState(["mercado-livre", "shopee"]);
    const [fotos, setFotos] = useState(() => produto?.fotos || parseMidia(produto || {}).fotos);
    const [videos, setVideos] = useState(() => produto?.videos || parseMidia(produto || {}).videos);
    const [anuncios] = useState(() => produto?.anuncios || parseMidia(produto || {}).anuncios);
    const [rascunhoAtributo, setRascunhoAtributo] = useState({ nome: "", valor: "" });
    const [listas, setListas] = useState(() => listasDoProduto(produto));
    const [editandoPreco, setEditandoPreco] = useState(-1);
    const [rascunhoFornecedor, setRascunhoFornecedor] = useState({ nome: "", codigo: "" });
    const [rascunhoAnuncio, setRascunhoAnuncio] = useState({ canal: "", identificador: "", descricao: "" });
    const [incluindoKit, setIncluindoKit] = useState(false);
    const [buscaKit, setBuscaKit] = useState("");
    const [qtdKit, setQtdKit] = useState("1");
    const [editandoKit, setEditandoKit] = useState(-1);
    const [avisoKit, setAvisoKit] = useState("");
    const [rascunhoEixo, setRascunhoEixo] = useState({});
    const [editandoVar, setEditandoVar] = useState(-1);
    const [custoVarAberto, setCustoVarAberto] = useState(false);
    const [custoVarTexto, setCustoVarTexto] = useState("");
    const [incluindoEst, setIncluindoEst] = useState(false);
    const [buscaEst, setBuscaEst] = useState("");
    const [qtdEst, setQtdEst] = useState("1");
    const [editandoEst, setEditandoEst] = useState(-1);
    const editorRef = useRef(null);
    const categorias = useMemo(() => opcoesCategoria(grupos), [grupos]);
    const embalagens = useMemo(() => lerEmbalagens(), []);
    const usos = useMemo(
        () => (produto?.id || produto?.sku ? usosDoComponente(catalogo, produto) : []),
        [catalogo, produto]
    );
    const linhasKit = useMemo(() => (form.componentes || []).map((item) => {
        const achado = acharProdutoCatalogo(catalogo, item, produto?.id) || (item.sku ? acharNoCatalogo(catalogo, item.sku, produto?.id) : null);
        const quantidade = numero(item.quantidade) || 1;
        const preco = Number(achado?.preco) || 0;
        const custo = Number(achado?.custo) || 0;
        const promo = Number(achado?.precoPromocional) || 0;
        const peso = Number(achado?.peso) || 0;
        const pesoBruto = numero(achado?.ficha?.pesoBruto) || peso;
        return {
            sku: item.sku || "",
            origemId: item.origemId || achado?.origemId || "",
            nome: achado?.nome || item.nome || "",
            quantidade,
            unidade: achado?.unidade || "UN",
            preco,
            custo,
            promo,
            peso,
            pesoBruto,
            achado
        };
    }), [catalogo, form.componentes, produto?.id]);
    const resumo = resumoUsos(usos);
    const capaSalva = fotos[0]?.url ? urlMidia(fotos[0].url) : "";
    const capaNova = useMemo(
        () => (pendentesFoto[0] ? URL.createObjectURL(pendentesFoto[0]) : ""),
        [pendentesFoto]
    );
    useEffect(() => () => {
        if (capaNova) {
            URL.revokeObjectURL(capaNova);
        }
    }, [capaNova]);

    useEffect(() => {
        let ativo = true;
        listarClientes()
            .then((lista) => {
                if (!ativo) {
                    return;
                }
                setFornecedoresLista((Array.isArray(lista) ? lista : [])
                    .filter((contato) => (contato.tipos || []).includes("fornecedor") || contato.tipo === "fornecedor")
                    .map((contato) => ({ id: contato.id, nome: contato.nome || contato.fantasia || "" }))
                    .filter((contato) => contato.nome));
            })
            .catch(() => {
                if (ativo) {
                    setFornecedoresLista([]);
                }
            });
        return () => {
            ativo = false;
        };
    }, []);

    useEffect(() => {
        if (!produto?.fornecedorId || (form.fornecedores || []).some((item) => texto(item.nome))) {
            return;
        }
        const achado = fornecedoresLista.find((item) => String(item.id) === String(produto.fornecedorId));
        if (!achado) {
            return;
        }
        setForm((atual) => ({
            ...atual,
            fornecedores: [{ nome: achado.nome, codigo: produto.codigoFornecedor || "" }]
        }));
    }, [fornecedoresLista, produto, form.fornecedores]);

    useEffect(() => {
        if (aba === "comp" && editorRef.current && editorRef.current.dataset.pronto !== "1") {
            editorRef.current.innerHTML = form.descricao || "";
            editorRef.current.dataset.pronto = "1";
        }
    }, [aba, form.descricao]);

    useEffect(() => {
        if (!form.categoria) {
            return;
        }
        const rotulo = rotuloCategoria(form.categoria, categorias);
        if (rotulo !== form.categoria) {
            setForm((atual) => ({ ...atual, categoria: rotulo }));
        }
    }, [categorias, form.categoria]);

    useEffect(() => {
        if (form.tipo === "variacoes" && !(form.eixos || []).length) {
            setForm((atual) => (
                atual.tipo === "variacoes" && !(atual.eixos || []).length
                    ? { ...atual, eixos: [{ nome: "Quantidade", valores: [] }] }
                    : atual
            ));
        }
    }, [form.tipo, form.eixos]);

    function alterar(campo, valor) {
        setForm((atual) => {
            const next = { ...atual, [campo]: valor };
            if (campo === "preco" || campo === "precoPromocional" || campo === "descontoPercentual") {
                const origem = campo === "descontoPercentual" ? "desconto" : campo === "preco" ? "preco" : "promocional";
                const alinhado = alinharPrecos({
                    preco: numero(campo === "preco" ? valor : next.preco),
                    precoPromocional: numero(campo === "precoPromocional" ? valor : next.precoPromocional),
                    descontoPercentual: numero(campo === "descontoPercentual" ? valor : next.descontoPercentual)
                }, origem);
                if (campo !== "precoPromocional") {
                    next.precoPromocional = alinhado.precoPromocional ? campoMoeda(alinhado.precoPromocional) : "";
                }
                next.descontoPercentual = alinhado.descontoPercentual ? String(alinhado.descontoPercentual) : "";
                next.precos = (next.precos || []).map((item) => (
                    item.lista === "Padrão"
                        ? { ...item, preco: next.preco, promocional: next.precoPromocional }
                        : item
                ));
            }
            if (["nome", "marca", "categoria", "preco"].includes(campo)) {
                const loja = aplicarConteudoLoja(atual, next);
                queueMicrotask(() => sincronizarEditor(loja.anterior, loja.proxima));
            }
            return next;
        });
        if (campo === "preco" || campo === "custo" || campo === "precoPromocional" || campo === "descontoPercentual" || campo === "precoAtacado") {
            setListas((lista) => lista.map((item) => {
                if (campo === "preco" && item.id === "padrao") {
                    return { ...item, preco: valor };
                }
                if (campo === "preco" && item.id === "promo" && item.ativo !== "sim" && numero(item.preco) === numero(form.preco)) {
                    return { ...item, preco: valor };
                }
                if (campo === "custo" && item.id === "custo") {
                    return { ...item, preco: valor };
                }
                if (campo === "precoPromocional" && item.id === "promo") {
                    return { ...item, preco: numero(valor) || item.preco, ativo: numero(valor) > 0 ? "sim" : item.ativo };
                }
                if (campo === "descontoPercentual" && item.id === "promo") {
                    return { ...item, desconto: valor };
                }
                if (campo === "precoAtacado" && item.id === "atacado") {
                    return { ...item, preco: valor, ativo: numero(valor) > 0 ? "sim" : "nao" };
                }
                return item;
            }));
        }
    }

    function sincronizarEditor(anterior, proxima) {
        const editor = editorRef.current;
        if (!editor || anterior === proxima) {
            return;
        }
        const html = editor.innerHTML;
        const vazio = !semHtml(html);
        if (vazio || semHtml(html) === semHtml(anterior)) {
            editor.innerHTML = proxima || "";
            editor.dataset.pronto = "1";
        }
    }

    function aoNome(evento) {
        const campo = evento.target;
        const posicao = campo.selectionStart;
        const formatado = capitalizarNome(campo.value);
        alterar("nome", formatado);
        requestAnimationFrame(() => {
            const ponto = Math.min(formatado.length, posicao ?? formatado.length);
            try {
                campo.setSelectionRange(ponto, ponto);
            } catch {
                /* o campo pode ter sido recriado */
            }
        });
    }

    function gerarCodigoGtin() {
        const usados = (catalogo || []).map((item) => String(item.gtin || item.codigoBarras || "").replace(/\D/g, ""));
        const codigo = gerarGtin(usados);
        if (!codigo) {
            setErro("Não foi possível gerar um GTIN agora.");
            return;
        }
        setErro("");
        alterar("gtin", codigo);
    }

    function aplicarListas(next) {
        const padrao = next.find((item) => item.id === "padrao");
        const promo = next.find((item) => item.id === "promo");
        const atacado = next.find((item) => item.id === "atacado");
        const custoLista = next.find((item) => item.id === "custo");
        const promoAtiva = promo?.ativo === "sim";
        setListas(next);
        setForm((atual) => ({
            ...atual,
            preco: padrao ? campoMoeda(padrao.preco) || "0" : atual.preco,
            precoPromocional: promoAtiva ? campoMoeda(precoFinal(promo)) : "",
            descontoPercentual: promoAtiva && numero(promo?.desconto) ? String(promo.desconto) : "",
            precoAtacado: atacado?.ativo === "sim" ? campoMoeda(atacado.preco) : "",
            custo: custoLista ? campoMoeda(custoLista.preco) : atual.custo,
            precos: precosDaLista(next)
        }));
    }

    function aplicarEmbalagem(nome) {
        const achada = embalagens.find((item) => `${item.codigo} — ${item.nome}` === nome);
        setForm((atual) => ({
            ...atual,
            embalagem: nome,
            tipoEmbalagem: achada?.tipo || atual.tipoEmbalagem,
            largura: achada?.largura ? String(achada.largura) : atual.largura,
            altura: achada?.altura ? String(achada.altura) : atual.altura,
            comprimento: achada?.comprimento ? String(achada.comprimento) : atual.comprimento,
            pesoEmbalagem: achada?.peso ? String(achada.peso) : atual.pesoEmbalagem
        }));
    }

    function novaListaPreco() {
        const nome = window.prompt("Nome da nova lista de preço");
        if (!texto(nome)) {
            return;
        }
        const extra = {
            id: `extra-${Date.now()}`,
            nome: texto(nome),
            detalhe: "Lista personalizada",
            tipo: "Venda",
            preco: 0,
            desconto: "",
            vigencia: "",
            ativo: "sim",
            extra: true
        };
        const indiceCusto = listas.findIndex((item) => item.id === "custo");
        const next = [...listas];
        next.splice(indiceCusto >= 0 ? indiceCusto : next.length, 0, extra);
        aplicarListas(next);
    }

    function incluirNoKit() {
        const achado = acharNoCatalogo(catalogo, buscaKit, produto?.id);
        if (!achado) {
            setErro("Não encontrei esse produto no cadastro.");
            return;
        }
        if (componenteRepetido(form.componentes, achado)) {
            setErro("Esse produto já está no kit.");
            return;
        }
        const quantidade = numero(qtdKit) || 1;
        alterar("componentes", [...(form.componentes || []), {
            sku: achado.sku || achado.gtin || "",
            nome: achado.nome || "",
            quantidade,
            origemId: achado.origemId || ""
        }]);
        setBuscaKit("");
        setQtdKit("1");
        setIncluindoKit(false);
        setErro("");
        setAvisoKit("");
    }

    function incluirNaEstrutura() {
        const achado = acharNoCatalogo(catalogo, buscaEst, produto?.id);
        if (!achado) {
            setErro("Não encontrei esse produto no cadastro.");
            return;
        }
        if (componenteRepetido(form.componentes, achado)) {
            setErro("Esse item já está na estrutura.");
            return;
        }
        alterar("componentes", [...(form.componentes || []), {
            sku: achado.sku || achado.gtin || "",
            nome: achado.nome || "",
            quantidade: numero(qtdEst) || 1,
            origemId: achado.origemId || ""
        }]);
        setBuscaEst("");
        setQtdEst("1");
        setIncluindoEst(false);
        setErro("");
        setAvisoKit("");
    }

    function atualizarCustoFabricado() {
        if (!linhasKit.length) {
            setErro("Inclua ao menos um item na estrutura.");
            return;
        }
        const total = linhasKit.reduce((soma, linha) => soma + linha.custo * linha.quantidade, 0);
        setForm((atual) => ({ ...atual, custo: String(roundKit(total)) }));
        setErro("");
        setAvisoKit("Custo do produto atualizado pela estrutura.");
    }

    function atualizarPrecoKit() {
        if (!linhasKit.length) {
            setErro("Inclua ao menos um produto no kit.");
            return;
        }
        const totalPreco = linhasKit.reduce((soma, linha) => soma + linha.preco * linha.quantidade, 0);
        const totalCusto = linhasKit.reduce((soma, linha) => soma + linha.custo * linha.quantidade, 0);
        const totalPromo = linhasKit.reduce((soma, linha) => soma + (linha.promo > 0 && linha.promo < linha.preco ? linha.promo * linha.quantidade : 0), 0);
        const alinhado = alinharPrecos({ preco: totalPreco, precoPromocional: totalPromo, descontoPercentual: 0 }, "promocional");
        setForm((atual) => ({
            ...atual,
            preco: String(roundKit(totalPreco)),
            precoPromocional: alinhado.precoPromocional ? String(alinhado.precoPromocional) : "",
            descontoPercentual: alinhado.descontoPercentual ? String(alinhado.descontoPercentual) : "",
            custo: String(roundKit(totalCusto)),
            precos: (atual.precos || []).map((item) => (
                item.lista === "Padrão"
                    ? { ...item, preco: String(roundKit(totalPreco)), promocional: alinhado.precoPromocional ? String(alinhado.precoPromocional) : "" }
                    : item
            ))
        }));
        setListas((lista) => lista.map((item) => {
            if (item.id === "padrao") {
                return { ...item, preco: String(roundKit(totalPreco)) };
            }
            if (item.id === "custo") {
                return { ...item, preco: String(roundKit(totalCusto)) };
            }
            if (item.id === "promo" && alinhado.precoPromocional) {
                return { ...item, preco: String(alinhado.precoPromocional), ativo: "sim" };
            }
            return item;
        }));
        setErro("");
        setAvisoKit("Preço e custo do kit atualizados pela soma dos componentes.");
    }

    function atualizarPesoKit() {
        if (!linhasKit.length) {
            setErro("Inclua ao menos um produto no kit.");
            return;
        }
        const liquido = linhasKit.reduce((soma, linha) => soma + linha.peso * linha.quantidade, 0);
        const bruto = linhasKit.reduce((soma, linha) => soma + linha.pesoBruto * linha.quantidade, 0);
        setForm((atual) => ({
            ...atual,
            pesoLiquido: String(roundKit(liquido)),
            pesoBruto: String(roundKit(bruto))
        }));
        setErro("");
        setAvisoKit("Peso do kit atualizado pela soma dos componentes.");
    }

    function aplicarEixos(eixos) {
        setForm((atual) => ({
            ...atual,
            eixos,
            grade: montarGrade(eixos, atual.grade, atual.sku, atual.preco)
        }));
    }

    function incluirValores(indice, bruto) {
        const partes = String(bruto || "").split(/[,;\t\n]+/).map((valor) => valor.trim()).filter(Boolean);
        if (!partes.length) {
            return;
        }
        const eixos = (form.eixos || []).map((eixo, i) => {
            if (i !== indice) {
                return eixo;
            }
            const valores = [...eixo.valores];
            partes.forEach((valor) => {
                if (!valores.some((item) => item.toLowerCase() === valor.toLowerCase())) {
                    valores.push(valor);
                }
            });
            return { ...eixo, valores };
        });
        aplicarEixos(eixos);
        setRascunhoEixo((atual) => ({ ...atual, [indice]: "" }));
    }

    function alterarGrade(indice, campo, valor) {
        setForm((atual) => {
            const grade = [...(atual.grade || [])];
            grade[indice] = { ...grade[indice], [campo]: valor };
            return { ...atual, grade };
        });
    }

    function aplicarCustoVariacoes() {
        if (!texto(custoVarTexto)) {
            setErro("Informe o custo das variações.");
            return;
        }
        setForm((atual) => ({
            ...atual,
            custo: custoVarTexto,
            grade: (atual.grade || []).map((item) => ({ ...item, custo: custoVarTexto }))
        }));
        setErro("");
        setCustoVarAberto(false);
        setAvisoKit("Custo aplicado em todas as variações.");
    }

    function sugerirAtributos() {
        const base = `${form.nome} ${form.categoria} ${form.marca}`;
        const ideias = [];
        if (/cor\b|color/i.test(base)) {
            ideias.push({ nome: "Cor", valor: "" });
        }
        if (/infantil/i.test(base)) {
            ideias.push({ nome: "Público", valor: "Infantil" });
        }
        if (/plast|metal|madeira|tecido|algod/i.test(base)) {
            ideias.push({ nome: "Material", valor: "" });
        }
        if (!ideias.length) {
            ideias.push({ nome: "Cor", valor: "" }, { nome: "Material", valor: "" });
        }
        setForm((atual) => {
            const nomes = new Set((atual.atributos || []).map((item) => item.nome.toLowerCase()));
            const novos = ideias.filter((item) => !nomes.has(item.nome.toLowerCase()));
            return { ...atual, atributos: [...(atual.atributos || []), ...novos] };
        });
    }

    function comandoEditor(comando, valor) {
        editorRef.current?.focus();
        document.execCommand(comando, false, valor);
        alterar("descricao", editorRef.current?.innerHTML || "");
    }

    async function enviar(e) {
        e.preventDefault();
        if (!texto(form.nome)) {
            setAba("gerais");
            setErro("Informe o nome do produto.");
            return;
        }
        const doEditor = editorRef.current?.innerHTML;
        const descricao = semHtml(doEditor) ? doEditor : form.descricao;
        const categoria = categoriaGravada(form.categoria, categorias);
        const marca = marcas.find((item) => item.nome.toLocaleLowerCase("pt-BR") === texto(form.marca).toLocaleLowerCase("pt-BR"));
        const principal = (form.fornecedores || []).find((item) => texto(item.nome));
        const fornecedor = fornecedoresLista.find((item) => item.nome.toLocaleLowerCase("pt-BR") === texto(principal?.nome).toLocaleLowerCase("pt-BR"));
        const padraoLista = listas.find((item) => item.id === "padrao");
        const promoLista = listas.find((item) => item.id === "promo");
        const atacadoLista = listas.find((item) => item.id === "atacado");
        const promoAtiva = promoLista?.ativo === "sim";
        const alinhado = alinharPrecos({
            preco: numero(padraoLista?.preco ?? form.preco),
            precoPromocional: promoAtiva ? precoFinal(promoLista) : 0,
            descontoPercentual: promoAtiva ? numero(promoLista?.desconto) : 0
        }, promoAtiva && numero(promoLista?.desconto) > 0 ? "desconto" : "promocional");
        const ficha = {
            origem: form.origem,
            garantia: form.garantia,
            linha: form.linha,
            localFiscal: form.localFiscal,
            volumes: form.volumes,
            markup: markupDe(form.preco, form.custo),
            vender: form.vender,
            marca: form.marca,
            fornecedor: principal?.nome || "",
            codigoFornecedor: principal?.codigo || "",
            pesoBruto: form.pesoBruto,
            tipoEmbalagem: form.tipoEmbalagem,
            embalagem: form.embalagem,
            largura: form.largura,
            altura: form.altura,
            comprimento: form.comprimento,
            pesoEmbalagem: form.pesoEmbalagem,
            controlarEstoque: form.controlarEstoque,
            sobEncomenda: form.sobEncomenda,
            diasPreparacao: form.diasPreparacao,
            tabelaMedidas: form.tabelaMedidas,
            slug: texto(form.slug) || slugDe(form.nome),
            keywords: form.keywords,
            tituloSeo: form.tituloSeo,
            descricaoSeo: form.descricaoSeo,
            unidadesCaixa: form.unidadesCaixa,
            gtinTributavel: form.gtinTributavel,
            unidadeTributavel: form.unidadeTributavel,
            fatorConversao: form.fatorConversao,
            enquadramentoIpi: form.enquadramentoIpi,
            valorIpi: form.valorIpi,
            codigoAnp: form.codigoAnp,
            enquadramentoLegalIpi: form.enquadramentoLegalIpi,
            notificarEstoque: form.notificarEstoque,
            saldoAnterior: form.saldoAnterior,
            impostos: form.impostos,
            historicoCustos: (form.historicoCustos || []).filter((item) => numero(item.custo) || numero(item.venda)),
            observacao: form.observacao,
            depositoPadrao: form.tipo === "variacoes" ? (form.depositoPadrao || "Água Limpa") : form.depositoPadrao,
            gerarOp: form.gerarOp,
            atributos: form.atributos,
            precos: precosDaLista(listas),
            fornecedores: form.fornecedores,
            anunciosManuais: form.anunciosManuais,
            eixos: (form.eixos || [])
                .map((eixo) => ({ nome: texto(eixo.nome), valores: (eixo.valores || []).join("|") }))
                .filter((eixo) => eixo.nome && eixo.valores),
            grade: form.tipo === "variacoes" ? (form.grade || []) : []
        };
        try {
            setSalvando(true);
            setErro("");
            await onSalvar({
                nome: capitalizarNome(form.nome),
                sku: texto(form.sku),
                gtin: texto(form.gtin).replace(/\D/g, ""),
                codigoBarras: texto(form.gtin).replace(/\D/g, ""),
                unidade: texto(form.unidade) || "UN",
                ncm: texto(form.ncm).replace(/\D/g, ""),
                cest: texto(form.cest).replace(/\D/g, ""),
                categoria,
                grupo: categoria,
                marca: texto(form.marca),
                marcaId: marca?.id || produto?.marcaId || "",
                codigoFornecedor: principal?.codigo || "",
                fornecedorId: fornecedor?.id || produto?.fornecedorId || "",
                preco: alinhado.preco,
                precoPromocional: alinhado.precoPromocional,
                descontoPercentual: alinhado.descontoPercentual,
                precoAtacado: atacadoLista?.ativo === "sim" ? numero(atacadoLista.preco) : 0,
                custo: numero(form.custo),
                custoMedio: numero(form.custoMedio) || numero(form.custo),
                custoCompra: numero(form.custo),
                estoque: form.tipo === "variacoes" && (form.grade || []).length
                    ? (form.grade || []).reduce((soma, item) => soma + numero(item.estoque), 0)
                    : numero(form.estoque),
                estoqueMinimo: numero(form.estoqueMinimo),
                estoqueMaximo: numero(form.estoqueMaximo),
                peso: numero(form.pesoLiquido),
                localizacao: texto(form.localizacao),
                tipo: form.tipo,
                tipoCadastro: form.tipo,
                produtoProducao: form.tipo === "fabricado",
                consomeEstoque: form.controlarEstoque !== "nao",
                ativo: form.vender !== "nao",
                componentes: (form.componentes || []).filter((item) => texto(item.sku)),
                observacoes: descricao === "<br>" ? "" : descricao,
                tags: form.tags,
                ficha,
                arquivosFoto: pendentesFoto,
                arquivosVideo: pendentesVideo,
                urlVideo,
                canaisPublicar: canais
            });
        } catch (falha) {
            setErro(falha?.response?.data?.mensagem || falha?.message || "Não foi possível salvar o produto.");
        } finally {
            setSalvando(false);
        }
    }

    const capa = (principalNova && capaNova) ? capaNova : (capaSalva || capaNova);
    const ordemNav = useMemo(
        () => [...catalogo].filter((item) => item?.id).sort((a, b) => texto(a.nome).localeCompare(texto(b.nome), "pt-BR")),
        [catalogo]
    );
    const indiceNav = ordemNav.findIndex((item) => String(item.id) === String(produto?.id));
    const anteriorNav = indiceNav > 0 ? ordemNav[indiceNav - 1] : null;
    const proximoNav = indiceNav >= 0 && indiceNav < ordemNav.length - 1 ? ordemNav[indiceNav + 1] : null;
    const abasForm = [
        ...ABAS.slice(0, 3),
        ...(form.tipo === "kits" ? [{ id: "kits", nome: "Kits", icone: Layers }] : []),
        ...(form.tipo === "variacoes" ? [{ id: "variacoes", nome: "Variações", icone: SlidersHorizontal }] : []),
        ...(form.tipo === "fabricado" ? [{ id: "producao", nome: "Produção", icone: Factory }] : []),
        ...ABAS.slice(3)
    ];
    const historicoCustos = form.historicoCustos || [];
    const custosPagina = historicoCustos.slice((paginaCusto - 1) * 5, paginaCusto * 5);
    const paginasCusto = Math.max(1, Math.ceil(historicoCustos.length / 5));
    const custoBase = numero(form.custoMedio) || numero(form.custo);
    const ativosPreco = listas.filter((item) => item.ativo === "sim" && item.tipo === "Venda" && numero(precoFinal(item)) > 0);
    const menorPreco = ativosPreco.length ? Math.min(...ativosPreco.map((item) => precoFinal(item))) : numero(form.preco);
    const maiorPreco = ativosPreco.length ? Math.max(...ativosPreco.map((item) => precoFinal(item))) : numero(form.preco);
    const variacaoPreco = menorPreco > 0 ? ((maiorPreco - menorPreco) / menorPreco) * 100 : 0;
    const nomeMenor = ativosPreco.find((item) => precoFinal(item) === menorPreco)?.nome || "Padrão (Varejo)";
    const nomeMaior = ativosPreco.find((item) => precoFinal(item) === maiorPreco)?.nome || "Padrão (Varejo)";

    function abrirNovoCusto() {
        const medio = mediaCustos(historicoCustos);
        setCustoForm({
            data: dataHoje(),
            tipo: "Compra",
            descricao: "",
            custo: "",
            medio: medio ? campoMoeda(medio) : "",
            venda: campoMoeda(form.preco)
        });
        setIndiceCusto(-1);
        setNovoCusto(true);
    }

    function guardarCustoLancado() {
        if (!numero(custoForm.custo)) {
            return;
        }
        const linha = {
            data: texto(custoForm.data) || dataHoje(),
            tipo: custoForm.tipo === "Compra" ? "Compra" : "Ajuste",
            descricao: texto(custoForm.descricao),
            custo: campoMoeda(custoForm.custo),
            medio: campoMoeda(custoForm.medio || custoForm.custo),
            venda: campoMoeda(custoForm.venda || form.preco)
        };
        const lista = [...historicoCustos];
        if (indiceCusto >= 0) {
            lista[indiceCusto] = linha;
        } else {
            lista.unshift(linha);
        }
        const recente = [...lista].sort((a, b) => ordemData(b.data) - ordemData(a.data))[0] || linha;
        const venda = numero(recente.venda);
        setForm((atual) => ({
            ...atual,
            historicoCustos: lista,
            custo: recente.custo,
            custoMedio: recente.medio || recente.custo,
            preco: venda ? recente.venda : atual.preco,
            precos: venda
                ? (atual.precos || []).map((item) => (item.lista === "Padrão" ? { ...item, preco: recente.venda } : item))
                : atual.precos
        }));
        setListas((atual) => atual.map((item) => {
            if (item.id === "custo") {
                return { ...item, preco: recente.custo };
            }
            if (venda && item.id === "padrao") {
                return { ...item, preco: recente.venda };
            }
            if (venda && item.id === "promo" && item.ativo !== "sim") {
                return { ...item, preco: recente.venda };
            }
            return item;
        }));
        setNovoCusto(false);
        setIndiceCusto(-1);
        setPaginaCusto(1);
    }

    function removerCusto(indice) {
        const lista = historicoCustos.filter((_, i) => i !== indice);
        const recente = [...lista].sort((a, b) => ordemData(b.data) - ordemData(a.data))[0];
        setForm((atual) => ({
            ...atual,
            historicoCustos: lista,
            custo: recente ? recente.custo : atual.custo,
            custoMedio: recente ? (recente.medio || recente.custo) : atual.custoMedio
        }));
        if (recente) {
            setListas((atual) => atual.map((item) => (item.id === "custo" ? { ...item, preco: recente.custo } : item)));
        }
        setIndiceCusto(-1);
        setNovoCusto(false);
    }

    return (
        <form className="pcad psheet" onSubmit={enviar}>
            <nav className="psheet-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <ChevronRight size={14} />
                <span>Cadastros</span>
                <ChevronRight size={14} />
                <button type="button" onClick={onFechar}>Produtos</button>
                <ChevronRight size={14} />
                <strong>{texto(form.nome) || "Novo produto"}</strong>
            </nav>

            <header className="psheet-hero">
                <div className="psheet-fotos">
                    <span className="psheet-capa">
                        {capa ? <img src={capa} alt="" /> : <ImagePlus size={28} />}
                    </span>
                    <div className="psheet-thumbs">
                        {fotos.slice(0, 3).map((foto, i) => (
                            <span key={foto.url || foto.id || i}><img src={urlMidia(foto.url)} alt="" /></span>
                        ))}
                        {fotos.length > 3 ? <span className="psheet-mais-fotos">+{fotos.length - 3}</span> : null}
                    </div>
                </div>
                <div className="psheet-ident">
                    <span className={`psheet-status${form.vender === "nao" ? " is-off" : ""}`}>{form.vender === "nao" ? "Inativo" : "Ativo"}</span>
                    <h2>{texto(form.nome) || (produto ? "Produto" : "Novo produto")}</h2>
                    <p>
                        <span>Código (SKU)</span> {form.sku || "—"}
                        <span>GTIN/EAN</span> {form.gtin || "—"}
                        <span>Marca</span> {form.marca || "—"}
                        <span>Categoria</span> {form.categoria || "—"}
                    </p>
                </div>
                <div className="psheet-nav">
                    <button type="button" disabled={!anteriorNav} onClick={() => anteriorNav && onAbrir?.(anteriorNav)}>
                        <ChevronLeft size={16} /> Anterior
                    </button>
                    <button type="button" disabled={!proximoNav} onClick={() => proximoNav && onAbrir?.(proximoNav)}>
                        Próximo <ChevronRight size={16} />
                    </button>
                </div>
            </header>

            {erro ? <p className="pcad-erro" role="alert">{erro}</p> : null}

            <div className="psheet-tabs" role="tablist">
                {abasForm.map((item) => {
                    const Icone = item.icone;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={aba === item.id}
                            className={aba === item.id ? "is-active" : ""}
                            onClick={() => setAba(item.id)}
                        >
                            <Icone size={15} />
                            {item.nome}
                        </button>
                    );
                })}
            </div>

            {aba === "gerais" ? (
                <div className="psheet-stack">
                    <section className="psheet-card pcad-corpo">
                    <h3>Identificação</h3>
                    <Campo label="Tipo do Produto">
                        <select value={form.tipo} onChange={(e) => {
                            const tipo = e.target.value;
                            alterar("tipo", tipo);
                            if ((tipo !== "kits" && aba === "kits") || (tipo !== "variacoes" && aba === "variacoes") || (tipo !== "fabricado" && aba === "producao")) {
                                setAba("gerais");
                            }
                            if (tipo === "variacoes" && !(form.eixos || []).length) {
                                setForm((atual) => ({
                                    ...atual,
                                    tipo,
                                    eixos: [{ nome: "Quantidade", valores: [] }]
                                }));
                            }
                        }}>
                            {TIPOS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                        </select>
                    </Campo>
                    <div className="pcad-linha">
                        <Campo label="Nome do produto" dica="Necessário para emissão da Nota Fiscal" largo>
                            <input autoFocus value={form.nome} onChange={aoNome} />
                        </Campo>
                        <Campo label="Código de barras (GTIN)" dica="Se o produto não possuir GTIN, deixe o campo em branco.">
                            <div className="pcad-com-acao">
                                <input value={form.gtin} onChange={(e) => alterar("gtin", e.target.value.replace(/\D/g, "").slice(0, 14))} inputMode="numeric" placeholder="0000000000000" />
                                <button type="button" className="pcad-sugerir" onClick={gerarCodigoGtin}>gerar</button>
                            </div>
                        </Campo>
                    </div>
                    <div className="pcad-linha pcad-3">
                        <Campo label="Origem do produto conforme ICMS" dica="Necessário para emissão de Nota Fiscal" largo>
                            <select value={form.origem} onChange={(e) => alterar("origem", e.target.value)}>
                                {ORIGENS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                            </select>
                        </Campo>
                        <Campo label="Unidade de medida" dica="Necessário para emissão de Nota Fiscal">
                            <SeletorUnidade valor={form.unidade || "UN"} onChange={(valor) => alterar("unidade", valor)} />
                        </Campo>
                        <Campo label="NCM - Nomenclatura comum do Mercosul" dica="Padrão 0000.00.00. Necessário para a nota fiscal.">
                            <div className="pcad-com-acao">
                                <input value={formatarNcm(form.ncm)} onChange={(e) => alterar("ncm", formatarNcm(e.target.value))} placeholder="0000.00.00" inputMode="numeric" />
                                <button
                                    type="button"
                                    className="pcad-sugerir"
                                    onClick={() => {
                                        const ncm = sugerirNcm(form.nome, form.categoria);
                                        if (!ncm) {
                                            setErro("Não há sugestão de NCM para este nome. Informe o código manualmente.");
                                            return;
                                        }
                                        setErro("");
                                        alterar("ncm", formatarNcm(ncm));
                                    }}
                                >
                                    sugerir
                                </button>
                            </div>
                        </Campo>
                    </div>
                    <div className="pcad-linha">
                        <Campo label="Código (SKU)" dica="Opcional">
                            <input value={form.sku} onChange={(e) => alterar("sku", e.target.value)} />
                        </Campo>
                        <Campo label="Código CEST" dica="Padrão 00.000.00. Código Especificador da Substituição Tributária." info="Exemplo: 01.003.00">
                            <input value={formatarCest(form.cest)} onChange={(e) => alterar("cest", formatarCest(e.target.value))} placeholder="00.000.00" inputMode="numeric" />
                        </Campo>
                    </div>
                    <div className="pcad-linha">
                        <Campo label="Preço de venda">
                            <Moeda valor={form.preco} onChange={(valor) => alterar("preco", valor)} />
                        </Campo>
                        <Campo label="Preço promocional">
                            <Moeda valor={form.precoPromocional} onChange={(valor) => alterar("precoPromocional", valor)} />
                        </Campo>
                    </div>
                    {rotuloOff({ preco: numero(form.preco), precoPromocional: numero(form.precoPromocional), descontoPercentual: numero(form.descontoPercentual) }) ? (
                        <p className="pcad-off">{rotuloOff({ preco: numero(form.preco), precoPromocional: numero(form.precoPromocional), descontoPercentual: numero(form.descontoPercentual) })}</p>
                    ) : null}

                    <h3>Dimensões e peso</h3>
                    <div className="pcad-linha pcad-3">
                        <Campo label="Peso líquido">
                            <Sufixo valor={form.pesoLiquido} unidade="kg" onChange={(valor) => alterar("pesoLiquido", valor)} />
                        </Campo>
                        <Campo label="Peso bruto">
                            <Sufixo valor={form.pesoBruto} unidade="kg" onChange={(valor) => alterar("pesoBruto", valor)} />
                        </Campo>
                        <Campo label="Nº de volumes">
                            <input value={form.volumes} onChange={(e) => alterar("volumes", e.target.value)} inputMode="decimal" />
                        </Campo>
                    </div>
                    <div className="pcad-linha pcad-emb">
                        <Campo label="Tipo da embalagem">
                            <select value={form.tipoEmbalagem} onChange={(e) => alterar("tipoEmbalagem", e.target.value)}>
                                {TIPOS_EMBALAGEM.map((item) => <option key={item} value={item}>{item}</option>)}
                            </select>
                        </Campo>
                        <Campo label="Embalagem">
                            <select value={form.embalagem} onChange={(e) => aplicarEmbalagem(e.target.value)}>
                                <option value="">Embalagem customizada</option>
                                {embalagens.map((item) => {
                                    const rotulo = `${item.codigo} — ${item.nome}`;
                                    return <option key={item.id || rotulo} value={rotulo}>{rotulo}</option>;
                                })}
                            </select>
                        </Campo>
                        <CaixaMedidas />
                    </div>
                    <div className="pcad-linha pcad-4">
                        <Campo label="Largura"><Sufixo valor={form.largura} unidade="cm" onChange={(valor) => alterar("largura", valor)} /></Campo>
                        <Campo label="Altura"><Sufixo valor={form.altura} unidade="cm" onChange={(valor) => alterar("altura", valor)} /></Campo>
                        <Campo label="Comprimento"><Sufixo valor={form.comprimento} unidade="cm" onChange={(valor) => alterar("comprimento", valor)} /></Campo>
                        <Campo label="Peso da embalagem"><Sufixo valor={form.pesoEmbalagem} unidade="kg" onChange={(valor) => alterar("pesoEmbalagem", valor)} /></Campo>
                    </div>
                    </section>
                </div>
            ) : null}

            {aba === "estoque" ? (
                <div className="psheet-stack">
                    <section className="psheet-card pcad-corpo">
                        <h3>Controle de estoque</h3>
                        <div className="pcad-linha pcad-5">
                            <Campo label="Controlar estoque">
                                <select value={form.controlarEstoque} onChange={(e) => alterar("controlarEstoque", e.target.value)}>
                                    <option value="sim">Sim</option>
                                    <option value="nao">Não</option>
                                </select>
                            </Campo>
                            {form.tipo === "variacoes" ? (
                                <Campo label="Depósito padrão" dica="Depósito utilizado para as variações">
                                    <select value={form.depositoPadrao || "Água Limpa"} onChange={(e) => alterar("depositoPadrao", e.target.value)}>
                                        {DEPOSITOS.map((item) => <option key={item.codigo} value={item.nome}>{item.nome}</option>)}
                                    </select>
                                </Campo>
                            ) : (
                                <Campo label="Estoque atual">
                                    <Sufixo valor={form.estoque} unidade={form.unidade || "UN"} passo="0.0001" onChange={(valor) => alterar("estoque", valor)} />
                                </Campo>
                            )}
                            <Campo label="Estoque mínimo" dica="Quantidade mínima do produto no estoque">
                                <Sufixo valor={form.estoqueMinimo} unidade={form.unidade || "UN"} passo="0.0001" onChange={(valor) => alterar("estoqueMinimo", valor)} />
                            </Campo>
                            <Campo label="Estoque máximo" dica="Quantidade máxima do produto no estoque">
                                <Sufixo valor={form.estoqueMaximo} unidade={form.unidade || "UN"} passo="0.0001" onChange={(valor) => alterar("estoqueMaximo", valor)} />
                            </Campo>
                            <Campo label="Sob encomenda">
                                <select value={form.sobEncomenda} onChange={(e) => alterar("sobEncomenda", e.target.value)}>
                                    <option value="nao">Não</option>
                                    <option value="sim">Sim</option>
                                </select>
                            </Campo>
                        </div>
                        <div className="pcad-linha">
                            <Campo label="Localização" dica="Ex: corredor A">
                                <input value={form.localizacao} onChange={(e) => alterar("localizacao", e.target.value)} placeholder="Ex: corredor A" />
                            </Campo>
                            <Campo label="Dias para preparação" dica="Quantos dias corridos você demora para disponibilizar o produto">
                                <input value={form.diasPreparacao} onChange={(e) => alterar("diasPreparacao", e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" />
                            </Campo>
                        </div>
                        <Campo label="Localização física no estoque" dica="Várias localizações: separe por vírgula.">
                            <input value={form.localFiscal} onChange={(e) => alterar("localFiscal", e.target.value)} placeholder="Localização física no estoque" />
                        </Campo>
                    </section>
                </div>
            ) : null}

            {aba === "comp" ? (
                <div className="psheet-card pcad-corpo">
                    <h3>Categorização</h3>
                    <Campo label="Categoria" dica="Categorização conforme a árvore de categorias dos produtos">
                        <div className="pcad-busca">
                            <input value={form.categoria} onChange={(e) => alterar("categoria", e.target.value)} list="pcad-categorias" placeholder="Pesquise a categoria" />
                            <Search size={16} />
                            {form.categoria ? (
                                <button type="button" className="pcad-limpar" onClick={() => alterar("categoria", "")}>remover</button>
                            ) : null}
                        </div>
                    </Campo>
                    <div className="pcad-linha">
                        <Campo label="Marca">
                            <input value={form.marca} onChange={(e) => alterar("marca", e.target.value)} list="pcad-marcas" placeholder="Pesquise pelo nome da marca" />
                        </Campo>
                        <Campo label="Tabela de medidas">
                            <input value={form.tabelaMedidas} onChange={(e) => alterar("tabelaMedidas", e.target.value)} placeholder="Pesquise pelo nome da tabela" />
                        </Campo>
                    </div>

                    <h3>Descrição complementar</h3>
                    <div className="pcad-editor">
                        <div className="pcad-editor-barra">
                            <select defaultValue="p" aria-label="Estilo" onChange={(e) => comandoEditor("formatBlock", e.target.value)}>
                                <option value="p">Simples</option>
                                <option value="h3">Título</option>
                                <option value="h4">Subtítulo</option>
                            </select>
                            <button type="button" aria-label="Negrito" onClick={() => comandoEditor("bold")}><Bold size={14} /></button>
                            <button type="button" aria-label="Itálico" onClick={() => comandoEditor("italic")}><Italic size={14} /></button>
                            <button type="button" aria-label="Sublinhado" onClick={() => comandoEditor("underline")}><Underline size={14} /></button>
                            <select defaultValue="3" aria-label="Tamanho" onChange={(e) => comandoEditor("fontSize", e.target.value)}>
                                <option value="2">12</option>
                                <option value="3">14</option>
                                <option value="4">18</option>
                                <option value="5">24</option>
                            </select>
                            <button type="button" aria-label="Lista" onClick={() => comandoEditor("insertUnorderedList")}><List size={14} /></button>
                            <button type="button" aria-label="Lista numerada" onClick={() => comandoEditor("insertOrderedList")}><ListOrdered size={14} /></button>
                            <button type="button" aria-label="Link" onClick={() => {
                                const url = window.prompt("Endereço do link");
                                if (url) {
                                    comandoEditor("createLink", url);
                                }
                            }}><Link2 size={14} /></button>
                            <button type="button" aria-label="Limpar formatação" onClick={() => comandoEditor("removeFormat")}><RemoveFormatting size={14} /></button>
                        </div>
                        <div
                            ref={editorRef}
                            className="pcad-editor-area"
                            contentEditable
                            role="textbox"
                            aria-multiline="true"
                            aria-label="Descrição complementar"
                            suppressContentEditableWarning
                            onInput={(e) => alterar("descricao", e.currentTarget.innerHTML)}
                        />
                    </div>
                    <p className="pcad-nota">Campo exibido em propostas comerciais, pedidos de venda e descrição do produto no e-commerce.</p>

                    <MidiaProduto
                        fotos={fotos}
                        videos={videos}
                        anuncios={anuncios}
                        pendentesFoto={pendentesFoto}
                        pendentesVideo={pendentesVideo}
                        canais={canais}
                        urlVideo={urlVideo}
                        onUrlVideo={setUrlVideo}
                        onFotos={setPendentesFoto}
                        onVideos={setPendentesVideo}
                        onCanais={setCanais}
                        onOrdenarSalvas={setFotos}
                        onPrincipalNova={setPrincipalNova}
                        onRemoverSalvo={async (item) => {
                            if (!produto?.id || !item.id) {
                                return;
                            }
                            await excluirMidiaProduto(produto.id, item.id);
                            setFotos((atual) => atual.filter((foto) => foto.id !== item.id));
                            setVideos((atual) => atual.filter((video) => video.id !== item.id));
                        }}
                    />

                    <h3>Campos adicionais</h3>
                    <p className="pcad-nota">Slug, keywords, SEO, descrição complementar e tags acompanham o nome, a marca e a categoria até você editar cada campo.</p>
                    <Campo label="Link do vídeo">
                        <input value={urlVideo} onChange={(e) => setUrlVideo(e.target.value)} placeholder="https://" />
                    </Campo>
                    <Campo label="Slug" dica="Utilizado para identificação legível no link do produto no e-commerce">
                        <input value={form.slug} onChange={(e) => alterar("slug", e.target.value)} />
                    </Campo>
                    <Campo label="Keywords" dica="Utilizado para SEO ou metadados que ajudam a descrever um produto. Informe os valores separados por vírgula.">
                        <div className="pcad-com-acao">
                            <input value={form.keywords} onChange={(e) => alterar("keywords", e.target.value)} />
                            <button type="button" className="pcad-icone" aria-label="Limpar keywords" onClick={() => alterar("keywords", "")}>
                                <Trash2 size={15} />
                            </button>
                        </div>
                    </Campo>
                    <Campo label="Título para SEO" dica="Título do produto que será exibido nos resultados da busca no Google">
                        <input value={form.tituloSeo} onChange={(e) => alterar("tituloSeo", e.target.value)} />
                    </Campo>
                    <Campo label="Descrição para SEO" dica="Descrição exibida abaixo do título nos resultados da busca no Google">
                        <textarea rows={3} value={form.descricaoSeo} onChange={(e) => alterar("descricaoSeo", e.target.value)} />
                    </Campo>

                    <h3>Tags</h3>
                    <p className="pcad-nota">As tags servem para classificar os produtos. Exemplo: grupo, cor, coleção.</p>
                    <div className="psheet-tags">
                        {form.tags.map((tag) => (
                            <button type="button" key={tag} onClick={() => alterar("tags", form.tags.filter((item) => item !== tag))}>{tag} <X size={12} /></button>
                        ))}
                        <input
                            value={tagsTexto}
                            placeholder="Digite uma tag e pressione Enter..."
                            onChange={(e) => setTagsTexto(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    const tag = texto(tagsTexto);
                                    if (tag && !form.tags.some((item) => item.toLowerCase() === tag.toLowerCase())) {
                                        alterar("tags", [...form.tags, tag]);
                                    }
                                    setTagsTexto("");
                                }
                            }}
                        />
                    </div>
                </div>
            ) : null}

            {aba === "ficha" ? (
                <div className="psheet-stack">
                    <section className="psheet-card">
                        <div className="psheet-card-topo">
                            <div>
                                <h3>Ficha técnica</h3>
                                <p>Cadastre atributos e especificações do produto.</p>
                            </div>
                            <button type="button" className="psheet-suave" onClick={sugerirAtributos}><Sparkles size={14} /> Sugerir atributos</button>
                        </div>
                        <h4>Atributos técnicos</h4>
                        {!form.atributos.length ? (
                            <div className="psheet-vazio">
                                <FileText size={28} />
                                <strong>Nenhum atributo cadastrado</strong>
                                <span>Adicione informações como material, cor, dimensões e compatibilidade.</span>
                            </div>
                        ) : null}
                        <div className="psheet-add">
                            <label>Atributo<input value={rascunhoAtributo.nome} onChange={(e) => setRascunhoAtributo((atual) => ({ ...atual, nome: e.target.value }))} list="pcad-atributos" placeholder="Ex.: Material, Cor, Dimensões" /></label>
                            <label>Valor<input value={rascunhoAtributo.valor} onChange={(e) => setRascunhoAtributo((atual) => ({ ...atual, valor: e.target.value }))} placeholder="Informe o valor" /></label>
                            <button type="button" onClick={() => {
                                if (!texto(rascunhoAtributo.nome)) {
                                    return;
                                }
                                alterar("atributos", [...form.atributos, { nome: texto(rascunhoAtributo.nome), valor: texto(rascunhoAtributo.valor) }]);
                                setRascunhoAtributo({ nome: "", valor: "" });
                            }}><Plus size={16} /> Adicionar atributo</button>
                        </div>
                        {form.atributos.length ? (
                            <table className="psheet-tabela">
                                <thead><tr><th>#</th><th>Atributo</th><th>Valor</th><th>Ações</th></tr></thead>
                                <tbody>
                                    {form.atributos.map((item, indice) => (
                                        <tr key={`${item.nome}-${indice}`}>
                                            <td>{indice + 1}</td>
                                            <td>{item.nome}</td>
                                            <td>
                                                <input value={item.valor} onChange={(e) => {
                                                    const next = form.atributos.map((atual, i) => (i === indice ? { ...atual, valor: e.target.value } : atual));
                                                    alterar("atributos", next);
                                                }} />
                                            </td>
                                            <td>
                                                <button type="button" aria-label="Remover" onClick={() => alterar("atributos", form.atributos.filter((_, i) => i !== indice))}><Trash2 size={14} /></button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : null}
                    </section>
                    {resumo.total ? (
                        <section className="psheet-card">
                            <h3>Onde este produto é utilizado</h3>
                            <ul className="psheet-anuncios">
                                {usos.map((uso) => (
                                    <li key={uso.produto.id || uso.produto.sku}>
                                        <button type="button" onClick={() => onAbrir?.(uso.produto)}>
                                            <strong>{uso.produto.nome || uso.produto.sku}</strong>
                                            <span>{uso.produto.sku || "sem SKU"}{uso.quantidade ? ` · qtd ${uso.quantidade}` : ""}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : null}
                </div>
            ) : null}

            {aba === "anuncios" ? (
                <div className="psheet-stack">
                    <section className="psheet-card">
                        <h3><Megaphone size={16} /> Anúncios vinculados</h3>
                        <p>Veja abaixo os anúncios deste produto nos seus canais de venda. Você também pode vincular novos anúncios manualmente.</p>
                        {(anuncios || []).length || form.anunciosManuais.length ? (
                            <ul className="psheet-anuncios">
                                {(anuncios || []).map((item) => (
                                    <li key={`pub-${item.id || item.codigo}`}><strong>{nomeCanal(item.canal)}</strong><span>{item.codigo || item.status || "publicado"}</span></li>
                                ))}
                                {form.anunciosManuais.map((item, indice) => (
                                    <li key={`man-${indice}`}>
                                        <strong>{nomeCanal(item.canal)}</strong>
                                        <span>{item.identificador || "—"} {item.descricao || ""}</span>
                                        <button type="button" aria-label="Remover" onClick={() => alterar("anunciosManuais", form.anunciosManuais.filter((_, i) => i !== indice))}><Trash2 size={14} /></button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="psheet-vazio">
                                <Megaphone size={32} />
                                <strong>Nenhum anúncio vinculado</strong>
                                <span>Vincule este produto a um canal de venda para acompanhar seus anúncios.</span>
                            </div>
                        )}
                    </section>
                    <section className="psheet-card">
                        <h3><Plus size={16} /> Vincular novo anúncio</h3>
                        <p>Selecione o e-commerce e informe os dados do anúncio para vincular este produto.</p>
                        <div className="psheet-add">
                            <label>E-commerce
                                <select value={rascunhoAnuncio.canal} onChange={(e) => setRascunhoAnuncio((atual) => ({ ...atual, canal: e.target.value }))}>
                                    <option value="">Selecione</option>
                                    <option value="loja">Loja</option>
                                    {CATALOGO_INTEGRACOES.filter((item) => item.grupo === "marketplaces" || item.grupo === "ecommerce").map((item) => (
                                        <option key={item.id} value={item.id}>{item.nome}</option>
                                    ))}
                                </select>
                            </label>
                            <label>Identificador<input value={rascunhoAnuncio.identificador} onChange={(e) => setRascunhoAnuncio((atual) => ({ ...atual, identificador: e.target.value }))} placeholder="Ex.: ML123456789" /></label>
                            <label>Descrição<input value={rascunhoAnuncio.descricao} onChange={(e) => setRascunhoAnuncio((atual) => ({ ...atual, descricao: e.target.value }))} placeholder="Ex.: Abafador de ruídos infantil" /></label>
                            <button type="button" onClick={() => {
                                if (!rascunhoAnuncio.canal) {
                                    return;
                                }
                                alterar("anunciosManuais", [...form.anunciosManuais, { ...rascunhoAnuncio }]);
                                setRascunhoAnuncio({ canal: "", identificador: "", descricao: "" });
                            }}><Plus size={16} /> Adicionar anúncio</button>
                        </div>
                    </section>
                    <section className="psheet-card">
                        <h3>Configurações avançadas</h3>
                        <label>Notificação de estoque
                            <select value={form.notificarEstoque} onChange={(e) => alterar("notificarEstoque", e.target.value)}>
                                <option value="sim">Sim</option>
                                <option value="nao">Não</option>
                            </select>
                        </label>
                        <p>Inclui o produto na lista de atualizações de estoque dos anúncios.</p>
                    </section>
                </div>
            ) : null}

            {aba === "kits" && form.tipo === "kits" ? (
                <div className="pcad-corpo">
                    <table className="pcad-tabela pcad-kit">
                        <thead>
                            <tr>
                                <th>Produto / Código (SKU)</th>
                                <th>Quantidade / Unidade</th>
                                <th>Preço Un / Custo</th>
                                <th>Preço Promocional</th>
                                <th>Preço total</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {linhasKit.map((linha, indice) => (
                                <tr key={`${linha.sku}-${indice}`}>
                                    <td>
                                        <strong>{linha.nome || "Produto não encontrado"}</strong>
                                        <small>{linha.sku || (linha.origemId ? `ID ${linha.origemId}` : "sem SKU")}</small>
                                    </td>
                                    <td>
                                        {editandoKit === indice ? (
                                            <input
                                                className="pcad-kit-qtd"
                                                value={form.componentes[indice]?.quantidade ?? ""}
                                                autoFocus
                                                inputMode="decimal"
                                                onChange={(e) => {
                                                    const next = [...form.componentes];
                                                    next[indice] = { ...next[indice], quantidade: e.target.value };
                                                    alterar("componentes", next);
                                                }}
                                                onBlur={() => setEditandoKit(-1)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        e.preventDefault();
                                                        setEditandoKit(-1);
                                                    }
                                                }}
                                            />
                                        ) : (
                                            <span>{kitNum(linha.quantidade, 4)} {linha.unidade}</span>
                                        )}
                                    </td>
                                    <td>
                                        <span>{kitNum(linha.preco)}</span>
                                        <small>{kitNum(linha.custo)}</small>
                                    </td>
                                    <td>{kitNum(linha.promo)}</td>
                                    <td>
                                        <span>{kitNum(linha.preco * linha.quantidade)}</span>
                                        <small>{kitNum(linha.custo * linha.quantidade)}</small>
                                    </td>
                                    <td className="pcad-kit-acoes">
                                        <button type="button" onClick={() => setEditandoKit(indice)}>editar</button>
                                        <button
                                            type="button"
                                            className={linha.achado ? "is-ok" : ""}
                                            title={linha.achado ? "Abrir o cadastro deste componente" : "Componente sem cadastro"}
                                            onClick={() => linha.achado && onAbrir?.(linha.achado)}
                                            disabled={!linha.achado}
                                        >
                                            <Check size={14} />
                                        </button>
                                        <button type="button" onClick={() => alterar("componentes", form.componentes.filter((_, i) => i !== indice))}>remover</button>
                                    </td>
                                </tr>
                            ))}
                            <tr className="is-total">
                                <td>Total</td>
                                <td>{kitNum(linhasKit.reduce((soma, linha) => soma + linha.quantidade, 0), 4)}</td>
                                <td>
                                    <span>{kitNum(linhasKit.reduce((soma, linha) => soma + linha.preco * linha.quantidade, 0))}</span>
                                    <small>Custo total</small>
                                    <small>{kitNum(linhasKit.reduce((soma, linha) => soma + linha.custo * linha.quantidade, 0))}</small>
                                </td>
                                <td>{kitNum(linhasKit.reduce((soma, linha) => soma + linha.promo * linha.quantidade, 0))}</td>
                                <td>{kitNum(linhasKit.reduce((soma, linha) => soma + linha.preco * linha.quantidade, 0))}</td>
                                <td />
                            </tr>
                        </tbody>
                    </table>
                    {incluindoKit ? (
                        <div className="pcad-linha pcad-kit-add">
                            <Campo label="Produto">
                                <input
                                    value={buscaKit}
                                    onChange={(e) => setBuscaKit(e.target.value)}
                                    list="pcad-kit-produtos"
                                    placeholder="Pesquise por nome, SKU ou GTIN"
                                    autoFocus
                                />
                            </Campo>
                            <Campo label="Quantidade">
                                <input value={qtdKit} onChange={(e) => setQtdKit(e.target.value)} inputMode="decimal" />
                            </Campo>
                            <button type="button" className="pcad-mini" onClick={incluirNoKit}>incluir</button>
                        </div>
                    ) : null}
                    <div className="pcad-kit-links">
                        <button type="button" className="pcad-link" onClick={() => setIncluindoKit(true)}>+ adicionar produto no kit</button>
                        <button type="button" className="pcad-link" onClick={atualizarPrecoKit}>atualizar preço do produto</button>
                        <button type="button" className="pcad-link" onClick={atualizarPesoKit}>atualizar peso do produto</button>
                    </div>
                    {avisoKit ? <p className="pcad-nota">{avisoKit}</p> : null}
                </div>
            ) : null}

            {aba === "producao" && form.tipo === "fabricado" ? (
                <div className="pcad-corpo">
                    <Campo label="Gerar ordem de produção">
                        <select value={form.gerarOp || "nao"} onChange={(e) => alterar("gerarOp", e.target.value)}>
                            <option value="sim">Sim</option>
                            <option value="nao">Não</option>
                        </select>
                    </Campo>
                    <p className="pcad-nota">Gera nova ordem de produção vinculada para componentes de estrutura com fabricação própria.</p>

                    <h3>Estrutura</h3>
                    <table className="pcad-tabela pcad-kit">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>Unidade</th>
                                <th>Quantidade</th>
                                <th>Custo</th>
                                <th>Total</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {linhasKit.map((linha, indice) => (
                                <tr key={`${linha.sku}-${indice}`}>
                                    <td>
                                        <button
                                            type="button"
                                            className="pcad-link"
                                            disabled={!linha.achado}
                                            onClick={() => linha.achado && onAbrir?.(linha.achado)}
                                        >
                                            {linha.nome || linha.sku || "Produto não encontrado"}
                                        </button>
                                        <small>{linha.sku || (linha.origemId ? `ID ${linha.origemId}` : "sem SKU")}</small>
                                    </td>
                                    <td>{linha.unidade}</td>
                                    <td>
                                        {editandoEst === indice ? (
                                            <input
                                                className="pcad-kit-qtd"
                                                value={form.componentes[indice]?.quantidade ?? ""}
                                                autoFocus
                                                inputMode="decimal"
                                                onChange={(e) => {
                                                    const next = [...form.componentes];
                                                    next[indice] = { ...next[indice], quantidade: e.target.value };
                                                    alterar("componentes", next);
                                                }}
                                                onBlur={() => setEditandoEst(-1)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        e.preventDefault();
                                                        setEditandoEst(-1);
                                                    }
                                                }}
                                            />
                                        ) : (
                                            <span>{kitNum(linha.quantidade, 4)}</span>
                                        )}
                                    </td>
                                    <td>{kitNum(linha.custo)}</td>
                                    <td>{kitNum(linha.custo * linha.quantidade)}</td>
                                    <td className="pcad-kit-acoes">
                                        <button type="button" onClick={() => setEditandoEst(indice)}>editar</button>
                                        <button
                                            type="button"
                                            title="Remover da estrutura"
                                            onClick={() => alterar("componentes", form.componentes.filter((_, i) => i !== indice))}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            <tr className="is-total">
                                <td>Totais</td>
                                <td />
                                <td>{kitNum(linhasKit.reduce((soma, linha) => soma + linha.quantidade, 0), 4)}</td>
                                <td />
                                <td>{kitNum(linhasKit.reduce((soma, linha) => soma + linha.custo * linha.quantidade, 0))}</td>
                                <td />
                            </tr>
                        </tbody>
                    </table>
                    {incluindoEst ? (
                        <div className="pcad-linha pcad-kit-add">
                            <Campo label="Produto">
                                <input
                                    value={buscaEst}
                                    onChange={(e) => setBuscaEst(e.target.value)}
                                    list="pcad-kit-produtos"
                                    placeholder="Pesquise por nome, SKU ou GTIN"
                                    autoFocus
                                />
                            </Campo>
                            <Campo label="Quantidade">
                                <input value={qtdEst} onChange={(e) => setQtdEst(e.target.value)} inputMode="decimal" />
                            </Campo>
                            <button type="button" className="pcad-mini" onClick={incluirNaEstrutura}>incluir</button>
                        </div>
                    ) : null}
                    <div className="pcad-kit-links">
                        <button type="button" className="pcad-link" onClick={() => setIncluindoEst(true)}>+ adicionar item</button>
                        <button type="button" className="pcad-link" onClick={atualizarCustoFabricado}>atualizar custo do produto</button>
                    </div>
                    {avisoKit ? <p className="pcad-nota">{avisoKit}</p> : null}
                </div>
            ) : null}

            {aba === "variacoes" && form.tipo === "variacoes" ? (
                <div className="pcad-corpo">
                    <h3>Variações do produto</h3>
                    {(form.eixos || []).map((eixo, indice) => (
                        <div key={`${eixo.nome}-${indice}`} className="pcad-eixo">
                            <div className="pcad-eixo-nome">
                                <input
                                    value={eixo.nome}
                                    aria-label="Nome da variação"
                                    onChange={(e) => {
                                        const eixos = form.eixos.map((item, i) => (i === indice ? { ...item, nome: e.target.value } : item));
                                        alterar("eixos", eixos);
                                    }}
                                />
                            </div>
                            <div className="pcad-chips">
                                {eixo.valores.map((valor) => (
                                    <span key={valor}>
                                        {valor}
                                        <button
                                            type="button"
                                            aria-label={`Remover ${valor}`}
                                            onClick={() => aplicarEixos(form.eixos.map((item, i) => (
                                                i === indice ? { ...item, valores: item.valores.filter((atual) => atual !== valor) } : item
                                            )))}
                                        >
                                            <X size={12} />
                                        </button>
                                    </span>
                                ))}
                                <input
                                    value={rascunhoEixo[indice] || ""}
                                    placeholder={eixo.valores.length ? "" : "Ex.: 10 Unid., 20 Unid."}
                                    onChange={(e) => setRascunhoEixo((atual) => ({ ...atual, [indice]: e.target.value }))}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === "Tab" || e.key === ",") {
                                            if (texto(rascunhoEixo[indice]) || e.key === ",") {
                                                e.preventDefault();
                                                incluirValores(indice, e.key === "," ? `${rascunhoEixo[indice] || ""},` : rascunhoEixo[indice]);
                                            }
                                        }
                                    }}
                                    onBlur={() => incluirValores(indice, rascunhoEixo[indice])}
                                />
                                <button
                                    type="button"
                                    className="pcad-icone"
                                    aria-label="Remover variação"
                                    onClick={() => aplicarEixos(form.eixos.filter((_, i) => i !== indice))}
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                            <p className="pcad-nota">Informe os valores separados por vírgula ou tab. Exemplo: P, M, G</p>
                        </div>
                    ))}
                    <button
                        type="button"
                        className="pcad-link"
                        onClick={() => alterar("eixos", [...(form.eixos || []), { nome: "Variação", valores: [] }])}
                    >
                        + adicionar outra variação
                    </button>

                    <h3>Grade das variações</h3>
                    <p className="pcad-nota">Atribua imagens ou edite informações específicas para as suas variações.</p>
                    <p className="pcad-nota">No caso de variações sem imagens vinculadas, as enviadas para o e-commerce são as imagens do produto pai.</p>
                    {(form.eixos || []).length ? (
                        <label className="pcad-campo pcad-eixo-filtro">
                            <span>Filtrar</span>
                            <select defaultValue={(form.eixos || [])[0]?.nome || ""}>
                                {(form.eixos || []).map((eixo) => <option key={eixo.nome} value={eixo.nome}>{eixo.nome || "Variação"}</option>)}
                            </select>
                        </label>
                    ) : null}
                    <table className="pcad-tabela pcad-grade">
                        <thead>
                            <tr>
                                <th />
                                <th>Variação</th>
                                <th>Código (SKU)</th>
                                <th>Preço</th>
                                <th>Estoque</th>
                                <th>Imagens</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(form.grade || []).length ? (form.grade || []).map((item, indice) => (
                                <tr key={item.chave || indice}>
                                    <td><input type="checkbox" aria-label={`Selecionar ${item.variacao}`} /></td>
                                    <td>{item.variacao}</td>
                                    <td>
                                        {editandoVar === indice ? (
                                            <input value={item.sku} onChange={(e) => alterarGrade(indice, "sku", e.target.value)} />
                                        ) : item.sku || "—"}
                                    </td>
                                    <td>
                                        {editandoVar === indice ? (
                                            <input value={item.preco} inputMode="decimal" onChange={(e) => alterarGrade(indice, "preco", e.target.value)} />
                                        ) : kitNum(item.preco)}
                                    </td>
                                    <td>
                                        {editandoVar === indice ? (
                                            <input value={item.estoque} inputMode="decimal" onChange={(e) => alterarGrade(indice, "estoque", e.target.value)} />
                                        ) : kitNum(item.estoque, 4)}
                                    </td>
                                    <td className="pcad-var-img">
                                        {capa ? <img src={capa} alt="" /> : null}
                                        <span>{String((fotos.length || 0) + pendentesFoto.length).padStart(2, "0")}</span>
                                    </td>
                                    <td>
                                        <button type="button" onClick={() => setEditandoVar(editandoVar === indice ? -1 : indice)}>
                                            {editandoVar === indice ? "ok" : "editar"}
                                        </button>
                                    </td>
                                </tr>
                            )) : (
                                <tr><td colSpan={7}>Informe os valores da variação para montar a grade.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            ) : null}

            {aba === "precos" ? (
                <div className="pcad-corpo psheet psheet-stack">
                    <section className="psheet-card">
                        <div className="psheet-card-topo">
                            <div>
                                <h3>Preços do produto</h3>
                                <p>Cadastre e gerencie os preços de venda deste produto.</p>
                            </div>
                            <button type="button" className="psheet-salvar" onClick={novaListaPreco}><Plus size={16} /> Novo preço</button>
                        </div>
                    </section>
                    <div className="psheet-grade psheet-grade-4">
                        <article className="psheet-kpi is-rosa"><Tags size={18} /><span>Preço atual (padrão)</span><strong>R$ {moeda(listas.find((item) => item.id === "padrao")?.preco)}</strong><small>{listas.find((item) => item.id === "padrao")?.ativo === "sim" ? "Ativo" : "Inativo"}</small></article>
                        <article className="psheet-kpi"><span>Menor preço</span><strong>R$ {moeda(menorPreco)}</strong><small>{nomeMenor}</small></article>
                        <article className="psheet-kpi is-roxo"><span>Maior preço</span><strong>R$ {moeda(maiorPreco)}</strong><small>{nomeMaior}</small></article>
                        <article className="psheet-kpi is-ambar"><Percent size={18} /><span>Variação de preços</span><strong>{pct(variacaoPreco)}</strong><small>Entre menor e maior preço</small></article>
                    </div>
                    <div className="psheet-custo-tabela">
                        <table className="psheet-tabela">
                            <thead>
                                <tr>
                                    <th>Nome da lista</th><th>Tipo</th><th>Preço (R$)</th><th>Desconto</th><th>Preço final (R$)</th><th>Margem</th><th>Vigência</th><th>Status</th><th>Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {listas.map((item, indice) => (
                                    <tr key={item.id}>
                                        <td><strong>{item.nome}</strong><small>{item.detalhe}</small></td>
                                        <td><span className={item.tipo === "Custo" ? "psheet-pill is-ambar" : "psheet-pill is-verde"}>{item.tipo}</span></td>
                                        <td>{editandoPreco === indice ? <input value={item.preco} onChange={(e) => aplicarListas(listas.map((atual, i) => (i === indice ? { ...atual, preco: e.target.value } : atual)))} inputMode="decimal" /> : (numero(item.preco) ? moeda(item.preco) : "—")}</td>
                                        <td>{editandoPreco === indice && item.tipo !== "Custo" ? <input value={item.desconto} onChange={(e) => aplicarListas(listas.map((atual, i) => (i === indice ? { ...atual, desconto: e.target.value } : atual)))} inputMode="decimal" placeholder="%" /> : (numero(item.desconto) ? pct(item.desconto) : "—")}</td>
                                        <td>{numero(item.preco) ? moeda(precoFinal(item)) : "—"}</td>
                                        <td>{item.tipo === "Custo" || !numero(precoFinal(item)) ? "—" : pct(margemDe(precoFinal(item), custoBase))}</td>
                                        <td>{editandoPreco === indice && item.tipo !== "Custo" ? <input value={item.vigencia} onChange={(e) => aplicarListas(listas.map((atual, i) => (i === indice ? { ...atual, vigencia: e.target.value } : atual)))} placeholder="dd/mm/aaaa" /> : (item.vigencia || "—")}</td>
                                        <td>
                                            {item.tipo === "Custo" ? "—" : (
                                                <button type="button" className={`psheet-switch${item.ativo === "sim" ? " is-on" : ""}`} onClick={() => aplicarListas(listas.map((atual, i) => (i === indice ? { ...atual, ativo: atual.ativo === "sim" ? "nao" : "sim" } : atual)))} aria-pressed={item.ativo === "sim"}>
                                                    {item.ativo === "sim" ? "Ativo" : "Inativo"}
                                                </button>
                                            )}
                                        </td>
                                        <td className="psheet-custo-row-acoes">
                                            <button type="button" aria-label="Editar" onClick={() => setEditandoPreco(editandoPreco === indice ? -1 : indice)}><Pencil size={14} /></button>
                                            {item.extra ? <button type="button" aria-label="Excluir" onClick={() => aplicarListas(listas.filter((_, i) => i !== indice))}><Trash2 size={14} /></button> : null}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : null}

            {aba === "custos" ? (
                <div className="pcad-corpo psheet psheet-stack">
                    {form.tipo === "variacoes" ? (
                        <>
                            <div className="pcad-alerta">
                                <Info size={16} />
                                <p>
                                    Para definir um novo custo para todas as variações deste produto, utilize a opção
                                    {" "}
                                    <button type="button" onClick={() => { setCustoVarAberto(true); setCustoVarTexto(form.custo || ""); }}>Atualizar custo das variações</button>.
                                </p>
                            </div>
                            {custoVarAberto ? (
                                <div className="pcad-linha pcad-kit-add">
                                    <Campo label="Custo das variações">
                                        <Moeda valor={custoVarTexto} onChange={setCustoVarTexto} />
                                    </Campo>
                                    <button type="button" className="pcad-mini" onClick={aplicarCustoVariacoes}>aplicar</button>
                                </div>
                            ) : null}
                            {avisoKit ? <p className="pcad-nota">{avisoKit}</p> : null}
                        </>
                    ) : null}
                    <div className="psheet-custo-kpis">
                        <article className="psheet-custo-card is-rosa">
                            <span className="psheet-custo-ico"><Wallet size={18} /></span>
                            <div>
                                <span>Preço de custo atual</span>
                                <strong>R$ {moeda(form.custo)}</strong>
                                <small>por unidade</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-verde">
                            <span className="psheet-custo-ico"><TrendingUp size={18} /></span>
                            <div>
                                <span>Custo médio</span>
                                <strong>R$ {moeda(form.custoMedio || form.custo)}</strong>
                                <small>por unidade</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-roxo">
                            <span className="psheet-custo-ico"><Tags size={18} /></span>
                            <div>
                                <span>Preço de venda</span>
                                <strong>R$ {moeda(form.preco)}</strong>
                                <small>por unidade</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-ambar">
                            <span className="psheet-custo-ico"><Percent size={18} /></span>
                            <div>
                                <span>Margem de lucro</span>
                                <strong>{pct(margemDe(form.preco, custoBase))}</strong>
                                <small>sobre o custo médio</small>
                            </div>
                        </article>
                    </div>
                    <section className="psheet-card psheet-custo-hist">
                        <div className="psheet-card-topo">
                            <h3><Receipt size={16} /> Histórico de custos</h3>
                            <div className="psheet-custo-acoes">
                                <button type="button" className="psheet-salvar" onClick={abrirNovoCusto}><Plus size={16} /> Informar novo custo</button>
                                <button type="button" className={`psheet-suave psheet-custo-graf${graficoCusto ? " is-on" : ""}`} aria-pressed={graficoCusto} title="Evolução do custo" onClick={() => setGraficoCusto((atual) => !atual)}>
                                    <BarChart3 size={16} />
                                </button>
                            </div>
                        </div>
                        {graficoCusto && historicoCustos.length ? (
                            <div className="psheet-custo-barras" aria-label="Evolução do custo">
                                {[...historicoCustos].sort((a, b) => ordemData(a.data) - ordemData(b.data)).slice(-8).map((item, indice) => {
                                    const maiorCusto = Math.max(...historicoCustos.map((linha) => numero(linha.custo)), 1);
                                    return (
                                        <span key={`${item.data}-${indice}`} title={`${item.data}: R$ ${moeda(item.custo)}`}>
                                            <i style={{ height: `${Math.max(8, (numero(item.custo) / maiorCusto) * 100)}%` }} />
                                            <small>{texto(item.data).slice(0, 5)}</small>
                                        </span>
                                    );
                                })}
                            </div>
                        ) : null}
                        {novoCusto || indiceCusto >= 0 ? (
                            <div className="psheet-custo-form">
                                <label>Data<input value={custoForm.data} onChange={(e) => setCustoForm({ ...custoForm, data: e.target.value })} placeholder="dd/mm/aaaa" /></label>
                                <label>Tipo
                                    <select value={custoForm.tipo} onChange={(e) => setCustoForm({ ...custoForm, tipo: e.target.value })}>
                                        <option>Compra</option>
                                        <option>Ajuste</option>
                                    </select>
                                </label>
                                <label className="is-largo">Descrição / Fornecedor<input value={custoForm.descricao} onChange={(e) => setCustoForm({ ...custoForm, descricao: e.target.value })} placeholder="Ex.: fornecedor ou motivo do ajuste" /></label>
                                <label>Preço de custo<input value={custoForm.custo} onChange={(e) => {
                                    const custo = e.target.value;
                                    const medio = mediaCustos(historicoCustos.filter((_, i) => i !== indiceCusto), custo);
                                    setCustoForm({ ...custoForm, custo, medio: medio ? campoMoeda(medio) : custoForm.medio });
                                }} inputMode="decimal" /></label>
                                <label>Custo médio<input value={custoForm.medio} onChange={(e) => setCustoForm({ ...custoForm, medio: e.target.value })} inputMode="decimal" /></label>
                                <label>Preço de venda<input value={custoForm.venda} onChange={(e) => setCustoForm({ ...custoForm, venda: e.target.value })} inputMode="decimal" /></label>
                                <div className="psheet-custo-form-acoes">
                                    <button type="button" className="psheet-salvar" onClick={guardarCustoLancado}>salvar</button>
                                    <button type="button" className="psheet-cancelar" onClick={() => { setNovoCusto(false); setIndiceCusto(-1); }}>cancelar</button>
                                </div>
                            </div>
                        ) : null}
                        <div className="psheet-custo-tabela">
                            <table className="psheet-tabela">
                                <thead>
                                    <tr>
                                        <th>Data</th><th>Tipo</th><th>Descrição / Fornecedor</th><th>Preço de custo</th><th>Custo médio</th><th>Preço de venda</th><th>Margem</th><th>Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {custosPagina.length ? custosPagina.map((item, indice) => {
                                        const real = (paginaCusto - 1) * 5 + indice;
                                        return (
                                            <tr key={`${item.data}-${real}`} className={indiceCusto === real ? "is-edit" : ""}>
                                                <td>{item.data}</td>
                                                <td><span className={item.tipo === "Compra" ? "psheet-pill is-verde" : "psheet-pill is-ambar"}>{item.tipo}</span></td>
                                                <td>{item.descricao || "—"}</td>
                                                <td>R$ {moeda(item.custo)}</td>
                                                <td>R$ {moeda(item.medio || item.custo)}</td>
                                                <td>R$ {moeda(item.venda)}</td>
                                                <td className="is-margem">{pct(margemDe(item.venda, item.medio || item.custo))}</td>
                                                <td className="psheet-custo-row-acoes">
                                                    <button type="button" aria-label="Editar" onClick={() => { setIndiceCusto(real); setNovoCusto(false); setCustoForm(item); }}><Pencil size={14} /></button>
                                                    <button type="button" aria-label="Excluir" onClick={() => removerCusto(real)}><Trash2 size={14} /></button>
                                                </td>
                                            </tr>
                                        );
                                    }) : (
                                        <tr>
                                            <td colSpan={8} className="psheet-custo-vazio">Nenhum custo lançado. Informe o primeiro custo deste produto.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <footer className="psheet-pager">
                            <span>Mostrando {historicoCustos.length ? (paginaCusto - 1) * 5 + 1 : 0} a {Math.min(paginaCusto * 5, historicoCustos.length)} de {historicoCustos.length} registros</span>
                            <div>
                                <button type="button" disabled={paginaCusto <= 1} onClick={() => setPaginaCusto((p) => p - 1)}><ChevronLeft size={14} /></button>
                                <strong>{paginaCusto}</strong>
                                <button type="button" disabled={paginaCusto >= paginasCusto} onClick={() => setPaginaCusto((p) => p + 1)}><ChevronRight size={14} /></button>
                            </div>
                        </footer>
                    </section>
                    <div className="pcad-linha pcad-3">
                        <Campo label="Saldo atual"><input value={qtd(form.estoque)} readOnly /></Campo>
                        <Campo label="Saldo anterior"><input value={form.saldoAnterior} onChange={(e) => alterar("saldoAnterior", e.target.value)} inputMode="decimal" /></Campo>
                        <Campo label="Impostos recuperáveis"><Moeda valor={form.impostos} onChange={(valor) => alterar("impostos", valor)} /></Campo>
                    </div>
                </div>
            ) : null}

            {aba === "outros" ? (
                <div className="psheet-stack">
                    <section className="psheet-card pcad-corpo">
                    <div className="pcad-linha pcad-4">
                        <Campo label="Unidades por caixa" dica="Na importação da nota, caixa, fardo ou pacote vira a unidade do produto: a quantidade é multiplicada por este número e o custo unitário é dividido.">
                            <input value={form.unidadesCaixa} onChange={(e) => alterar("unidadesCaixa", e.target.value)} inputMode="decimal" />
                        </Campo>
                        <Campo label="Linha do produto">
                            <input value={form.linha} onChange={(e) => alterar("linha", e.target.value)} list="pcad-linhas" placeholder="Selecione" />
                        </Campo>
                        <Campo label="Garantia" info="Prazo informado ao cliente. Exemplo: 3 meses">
                            <input value={form.garantia} onChange={(e) => alterar("garantia", e.target.value)} placeholder="Exemplo: 3 meses" />
                        </Campo>
                        <Campo label="Markup" dica="Preço de venda dividido pelo custo. Atualiza sozinho quando o preço ou o custo muda.">
                            <input value={markupDe(form.preco, form.custo)} readOnly placeholder="—" />
                        </Campo>
                    </div>
                    <div className="pcad-linha">
                        <Campo label="Data de criação">
                            <input value={dataCurta(produto?.criadoEm) || "Será registrada ao salvar"} readOnly />
                        </Campo>
                        <Campo label="Permitir inclusão nas vendas" info="Sim libera o produto em pedidos e no PDV. Não bloqueia novas vendas.">
                            <select value={form.vender} onChange={(e) => alterar("vender", e.target.value)}>
                                <option value="sim">Sim</option>
                                <option value="nao">Não</option>
                            </select>
                        </Campo>
                    </div>

                    <h3>Informações tributárias adicionais</h3>
                    <div className="pcad-linha pcad-3">
                        <Campo label="GTIN/EAN tributável" dica="Código de barras de compra. Usado apenas para Caixa, Fardo, Lote, etc.">
                            <input value={form.gtinTributavel} onChange={(e) => alterar("gtinTributavel", e.target.value.replace(/[^\d]/g, "").slice(0, 14))} inputMode="numeric" />
                        </Campo>
                        <Campo label="Unidade tributável">
                            <SeletorUnidade valor={form.unidadeTributavel} onChange={(valor) => alterar("unidadeTributavel", valor)} permitirVazio />
                        </Campo>
                        <Campo label="Fator de conversão">
                            <input value={form.fatorConversao} onChange={(e) => alterar("fatorConversao", e.target.value)} inputMode="decimal" />
                        </Campo>
                    </div>
                    <div className="pcad-linha pcad-3">
                        <Campo label="Código de Enquadramento IPI" dica="Código de Enquadramento legal do IPI">
                            <input value={form.enquadramentoIpi} onChange={(e) => alterar("enquadramentoIpi", e.target.value)} />
                        </Campo>
                        <Campo label="Valor do IPI fixo" dica="Somente para produtos com tributação específica">
                            <Moeda valor={form.valorIpi} onChange={(valor) => alterar("valorIpi", valor)} />
                        </Campo>
                        <Campo label="Código do produto na ANP">
                            <div className="pcad-busca">
                                <input value={form.codigoAnp} onChange={(e) => alterar("codigoAnp", e.target.value)} />
                                <Search size={16} />
                            </div>
                        </Campo>
                    </div>
                    <Campo label="Código de Enquadramento legal do IPI">
                        <input value={form.enquadramentoLegalIpi} onChange={(e) => alterar("enquadramentoLegalIpi", e.target.value)} />
                    </Campo>

                    <h3>Fornecedores</h3>
                    <p className="pcad-nota">Cada nota fiscal inclui aqui o fornecedor que ainda não está na lista, com o código do produto na nota.</p>
                    <table className="pcad-tabela">
                        <thead>
                            <tr><th>Nome</th><th>Código no fornecedor</th><th /></tr>
                        </thead>
                        <tbody>
                            {(form.fornecedores || []).map((item, indice) => (
                                <tr key={`${item.nome}-${indice}`}>
                                    <td>{item.nome}</td>
                                    <td>{item.codigo || "—"}</td>
                                    <td><button type="button" onClick={() => alterar("fornecedores", form.fornecedores.filter((_, i) => i !== indice))}>remover</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="pcad-linha pcad-preco">
                        <Campo label="Nome">
                            <input value={rascunhoFornecedor.nome} onChange={(e) => setRascunhoFornecedor((atual) => ({ ...atual, nome: e.target.value }))} list="pcad-fornecedores" placeholder="Fornecedor deste produto" />
                        </Campo>
                        <Campo label="Código no fornecedor">
                            <input value={rascunhoFornecedor.codigo} onChange={(e) => setRascunhoFornecedor((atual) => ({ ...atual, codigo: e.target.value }))} />
                        </Campo>
                        <button type="button" className="pcad-mini" onClick={() => {
                            if (!texto(rascunhoFornecedor.nome)) {
                                return;
                            }
                            alterar("fornecedores", [...(form.fornecedores || []), { nome: texto(rascunhoFornecedor.nome), codigo: texto(rascunhoFornecedor.codigo) }]);
                            setRascunhoFornecedor({ nome: "", codigo: "" });
                        }}>salvar</button>
                    </div>
                    <button type="button" className="pcad-link" onClick={() => setRascunhoFornecedor({ nome: "", codigo: "" })}>+ adicionar fornecedor</button>

                    <h3>Observações gerais sobre o produto</h3>
                    <textarea
                        className="pcad-obs"
                        rows={6}
                        value={form.observacao}
                        onChange={(e) => alterar("observacao", e.target.value)}
                    />
                    <p className="pcad-nota">Informações de uso interno. Não é exibido para o cliente.</p>
                    </section>
                </div>
            ) : null}

            {aba === "historico" ? (
                <div className="psheet-stack">
                    <section className="psheet-card pcad-corpo">
                        <h3>Histórico de alterações</h3>
                        <HistoricoAuditoria entidade="PRODUTO" registroId={produto?.id} />
                    </section>
                </div>
            ) : null}

            <datalist id="pcad-categorias">{categorias.map((item) => <option key={item.rotulo} value={item.rotulo} />)}</datalist>
            <datalist id="pcad-marcas">{marcas.map((item) => <option key={item.id} value={item.nome} />)}</datalist>
            <datalist id="pcad-atributos">{ATRIBUTOS_COMUNS.map((item) => <option key={item} value={item} />)}</datalist>
            <datalist id="pcad-linhas">{LINHAS.map((item) => <option key={item} value={item} />)}</datalist>
            <datalist id="pcad-fornecedores">{fornecedoresLista.map((item) => <option key={item.id} value={item.nome} />)}</datalist>
            <datalist id="pcad-kit-produtos">
                {catalogo
                    .filter((item) => {
                        const termo = incluindoEst ? buscaEst : buscaKit;
                        return String(item.id || "") !== String(produto?.id || "") && texto(termo).length >= 2 && (
                            texto(item.nome).toLowerCase().includes(termo.toLowerCase())
                            || skuChave(item.sku).includes(skuChave(termo))
                            || skuChave(item.gtin).includes(skuChave(termo))
                        );
                    })
                    .slice(0, 40)
                    .map((item) => (
                        <option key={item.id || item.sku} value={`${item.sku || item.gtin || ""} — ${item.nome || ""}`} />
                    ))}
            </datalist>

            <footer className="pcad-footer">
                <button type="submit" className="psheet-salvar" disabled={salvando}><Save size={16} /> {salvando ? "Salvando..." : "Salvar alterações"}</button>
                <Link className="psheet-regras" to="/preferencias_cadastros">
                    <SlidersHorizontal size={14} />
                    Alterar regras
                </Link>
                <button type="button" className="psheet-cancelar" onClick={onFechar} disabled={salvando}>Cancelar</button>
            </footer>
        </form>
    );
}

function CaixaMedidas() {
    return (
        <svg className="pcad-caixa" viewBox="0 0 120 78" aria-hidden="true">
            <path d="M18 28 L60 12 L102 28 L60 44 Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M18 28 L18 56 L60 72 L60 44" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M102 28 L102 56 L60 72" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M60 12 L60 44" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <text x="8" y="46" fontSize="11">A</text>
            <text x="104" y="46" fontSize="11">L</text>
            <text x="70" y="76" fontSize="11">C</text>
        </svg>
    );
}
