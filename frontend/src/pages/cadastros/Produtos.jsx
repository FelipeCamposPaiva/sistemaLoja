import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as XLSX from "xlsx";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
    ArrowDownUp,
    Ban,
    Boxes,
    Building2,
    CalendarDays,
    Camera,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Copy,
    DollarSign,
    Download,
    Eye,
    Factory,
    FileSpreadsheet,
    FileText,
    Filter,
    FlaskConical,
    History,
    Home,
    Image as ImageIcon,
    Info,
    Layers,
    Mail,
    LayoutGrid,
    Link2,
    List,
    MapPin,
    MoreHorizontal,
    MoreVertical,
    Package,
    Paperclip,
    PenLine,
    Pencil,
    Plus,
    Printer,
    RotateCcw,
    ScanLine,
    Search,
    Send,
    Settings,
    Shield,
    ShoppingCart,
    SlidersHorizontal,
    Sparkles,
    Tag,
    Trash2,
    Truck,
    Upload,
    Wrench,
    X
} from "lucide-react";

import logoPadrao from "../../assets/logo/logo.svg";
import { agregarItensNfe, parseXmlNota, produtoDaNota } from "../../constants/notasEntrada";
import { emPromocao, ouvirPrecos } from "../../constants/precoPromocional";
import { definirProdutosLoja, produtosLoja, upsertProdutoLoja } from "../../constants/catalogoLoja";
import { catalogoPorId, lerMinhasIntegracoes } from "../../constants/integracoes";
import ROTAS from "../../constants/rotas";
import {
    atualizarProduto,
    buscarProduto,
    excluirProduto,
    idRotaProduto,
    importarProdutosLote,
    listarProdutos,
    salvarProduto
} from "../../services/produto.service";
import {
    canaisAutoPublicar,
    enviarMidiaProduto,
    enviarUrlVideo,
    excluirMidiaProduto,
    parseMidia,
    publicarAnunciosProduto,
    urlMidia
} from "../../services/produtoMidia.service";
import { listarAuditoria } from "../../services/auditoria.service";
import { listarClientes } from "../../services/clientes.service";
import { juntarPlanilhasProdutos, lerPlanilhaProdutos } from "../../services/produtoImport.service";
import { fecharAvisos } from "../../components/avisoErro";
import { listarMarcas } from "../../services/marca.service";
import { acharPorCodigo } from "../../services/reconhecerProduto";
import { imprimirProdutosLocalizacao, passaFiltroEstoque, produtoNaLocalizacao } from "../../services/localizacao";
import { imprimirEtiquetasGondola } from "../../services/etiquetaGondola";
import LeitorProduto from "../../components/LeitorProduto";
import ProdutoForm from "./ProdutoForm";
import ProdutoView from "./ProdutoView";
import "../../styles/pages/auditoria.css";
import "../../styles/pages/localizacao.css";
import {
    componentesDoProduto,
    juntarPlanilhasKits,
    kitsQueContemSku,
    lerPlanilhaKits,
    linhasPlanilhaComposicao,
    montarImportacaoKit,
    produtoTemSku,
    skuChave,
    usosDoComponente
} from "../../services/kitComposicao";
import ImportadorMassa from "./ImportadorMassa";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/produtos.css";
import "../../styles/pages/promocoes.css";

const TAMANHOS = [10, 20, 50, 100, 200];
const COLUNAS_KEY = "erp-produtos-colunas-v4";

const TIPOS = [
    { id: "todos", label: "Todos", icon: Package, cor: "#ff2f92", fundo: "#ffe4f2" },
    { id: "simples", label: "Simples", icon: Tag, cor: "#7c3aed", fundo: "#efe6ff" },
    { id: "kits", label: "Kits", icon: Boxes, cor: "#2563eb", fundo: "#e7f0ff" },
    { id: "variacoes", label: "Variações", icon: Layers, cor: "#f59e0b", fundo: "#fff3d6" },
    { id: "fabricado", label: "Fabricado", icon: Factory, cor: "#16a34a", fundo: "#e5f8ec" },
    { id: "materia-prima", label: "Matéria-prima", icon: FlaskConical, cor: "#9333ea", fundo: "#f4e8ff" },
    { id: "contem", label: "Contém", icon: Search, cor: "#ca8a04", fundo: "#fef9c3" }
];

const REFINOS = [
    { id: "", label: "Não refinar" },
    { id: "nome", label: "Nome" },
    { id: "sku", label: "Código (SKU)" },
    { id: "gtin", label: "GTIN/EAN" },
    { id: "localizacao", label: "Localização" }
];

const PLACEHOLDERS = {
    "": "Pesquise por nome, SKU, GTIN ou localização (ex.: PT-150)",
    nome: "Pesquise por nome",
    sku: "Pesquise por código (SKU)",
    gtin: "Pesquise por GTIN/EAN",
    localizacao: "Pesquise por localização"
};

const TIPOS_CADASTRO = TIPOS.filter((t) => t.id !== "todos" && t.id !== "contem");

const COLUNAS = [
    { id: "imagem", label: "Imagem", icone: ImageIcon },
    { id: "descricao", label: "Descrição", fixa: true, icone: Package },
    { id: "sku", label: "Código (SKU)", icone: ScanLine },
    { id: "gtin", label: "GTIN/EAN", icone: ScanLine },
    { id: "unidade", label: "Unidade", icone: LayoutGrid },
    { id: "ncm", label: "NCM", icone: FileText },
    { id: "preco", label: "Preço", icone: DollarSign },
    { id: "custo", label: "Custo", icone: DollarSign },
    { id: "marca", label: "Marca", icone: Tag },
    { id: "codigoFornecedor", label: "Cód. Fornecedor", icone: Truck },
    { id: "estoqueFisico", label: "Estoque físico", icone: Boxes },
    { id: "estoqueDisponivel", label: "Estoque disponível", icone: Package },
    { id: "localizacao", label: "Localização", icone: MapPin },
    { id: "integracoes", label: "Integrações", icone: Link2 }
];

const ORDENS_PRODUTO = [
    { id: "nome", label: "nome" },
    { id: "recentes", label: "mais recentes" },
    { id: "atualizacao", label: "data de atualização" },
    { id: "sku", label: "código (sku)" },
    { id: "preco", label: "preço" },
    { id: "estoque", label: "estoque" }
];

const FILTRO_PRODUTO_VAZIO = {
    marca: "",
    grupo: "",
    localizacao: "",
    noEcommerce: "",
    foraEcommerce: "",
    fornecedor: "",
    ncm: "",
    semNcm: false,
    tag: "",
    atualizadoDe: ""
};

const SITUACOES_PRODUTO = [
    { id: "sem", label: "sem filtro" },
    { id: "ativos", label: "ativos" },
    { id: "inativos", label: "inativos" },
    { id: "excluidos", label: "excluídos" }
];

const COLUNAS_NUMERICAS = new Set(["preco", "precoPromocional", "desconto", "custo", "estoqueFisico", "estoqueDisponivel"]);

function eanProvavel(valor) {
    const d = String(valor || "").replace(/\D/g, "");
    return /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(d);
}

function skuGtin(produto) {
    const skuBruto = String(produto.sku || "").trim();
    const gtinBruto = String(produto.gtin || produto.codigoBarras || "").trim();
    if (skuBruto && eanProvavel(skuBruto) && (!gtinBruto || skuBruto === gtinBruto)) {
        return { sku: "", gtin: skuBruto.replace(/\D/g, "") };
    }
    return { sku: skuBruto, gtin: gtinBruto.replace(/\D/g, "") || gtinBruto };
}

function classificarTipo(produto) {
    const tipoInformado = produto.tipoCadastro || produto.tipo;
    if (tipoInformado === "servicos" || tipoInformado === "servico") {
        return "servicos";
    }
    if (tipoInformado && TIPOS_CADASTRO.some((t) => t.id === tipoInformado)) {
        return tipoInformado;
    }
    if (componentesDoProduto(produto).length) {
        return produto.produtoProducao ? "fabricado" : "kits";
    }
    const nome = String(produto.nome || "").toUpperCase();
    const grupo = String(produto.grupo || produto.categoria || "").toUpperCase();
    if (grupo === "ARTESANATO" || /MAT[EÉ]RIA/.test(grupo) || grupo === "INSUMO" || grupo === "INSUMOS") {
        return "materia-prima";
    }
    if (/\bKITS?\b/.test(nome) || grupo === "KIT" || grupo === "KITS") {
        return "kits";
    }
    if (produto.produtoProducao || /^PERSONALIZ/.test(grupo)) {
        return "fabricado";
    }
    if (produto.variacaoPaiId || /VARIAC|VARIAÇ/.test(nome)) {
        return "variacoes";
    }
    return "simples";
}

function codigoFornecedorDe(produto, sku) {
    if (produto.codigoFornecedor) {
        return produto.codigoFornecedor;
    }
    if (sku && /^\d+$/.test(sku)) {
        return sku;
    }
    return "";
}

function normalizar(produto, origem) {
    const { sku, gtin } = skuGtin(produto);
    const estoque = Number(produto.estoque || 0);
    return {
        ...produto,
        origem,
        sku,
        gtin,
        codigoBarras: gtin,
        unidade: produto.unidade || "UN",
        ncm: produto.ncm || "",
        preco: Number(produto.preco || 0),
        precoPromocional: Number(produto.precoPromocional || 0),
        descontoPercentual: Number(produto.descontoPercentual || 0),
        custo: Number(produto.custo || 0),
        marca: produto.marca || "",
        codigoFornecedor: codigoFornecedorDe(produto, sku),
        estoque,
        estoqueDisponivel: Number(produto.estoqueDisponivel ?? estoque),
        localizacao: produto.localizacao || "",
        grupo: produto.grupo || produto.categoria || "",
        categoria: produto.categoria || produto.grupo || "",
        ativo: produto.ativo !== false,
        observacoes: produto.observacoes || "",
        tipoCadastro: produto.tipoCadastro || "",
        componentes: componentesDoProduto(produto),
        tipo: classificarTipo({ ...produto, sku }),
        imagem: produto.imagem || produto.fotos?.[0]?.url || "",
        fotos: produto.fotos || parseMidia(produto).fotos,
        videos: produto.videos || [],
        anuncios: produto.anuncios || []
    };
}

function mesclarProdutos(api, loja) {
    const mapa = new Map();
    loja.forEach((p) => {
        const n = normalizar(p, "loja");
        mapa.set(`loja:${n.id}`, n);
    });
    api.forEach((p) => {
        const n = normalizar(p, "api");
        const irmao = [...mapa.values()].find((x) =>
            (n.sku && x.sku && n.sku === x.sku)
            || (n.gtin && x.gtin && n.gtin === x.gtin)
        );
        if (irmao) {
            mapa.set(`loja:${irmao.id}`, { ...irmao, ...n, origem: "api", id: irmao.id });
        } else {
            mapa.set(`api:${n.id}`, n);
        }
    });
    return [...mapa.values()];
}

function precoFolha(valor) {
    const n = Number(valor);
    return (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 5,
        maximumFractionDigits: 5
    });
}

function logoEmpresa() {
    try {
        const bruto = JSON.parse(localStorage.getItem("erp-empresa-v1") || "null");
        if (bruto?.logo && bruto.logo !== "removida") {
            return bruto.logo;
        }
    } catch {
        /* cadastro da empresa ainda sem logo */
    }
    return logoPadrao;
}

function moeda(valor) {
    const n = Number(valor);
    if (!Number.isFinite(n)) {
        return "-";
    }
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function qtd(valor) {
    const n = Number(valor);
    if (!Number.isFinite(n)) {
        return "-";
    }
    if (Math.abs(n - Math.round(n)) < 1e-6) {
        return String(Math.round(n));
    }
    return n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

function urlFotoProduto(produto) {
    const capa = produto?.imagem || produto?.fotos?.[0]?.url;
    return capa ? urlMidia(capa) : "";
}

function situacaoEstoque(produto) {
    const estoque = Number(produto?.estoque || 0);
    const minimo = Number(produto?.estoqueMinimo || 0);
    if (estoque <= 0) {
        return "zero";
    }
    if (minimo > 0 && estoque <= minimo) {
        return "baixo";
    }
    return "ok";
}

function visualProduto(produto) {
    const capa = produto.imagem || produto.fotos?.[0]?.url || produto.logoMarca;
    if (capa) {
        return { bg: "#e2e8f0", img: urlMidia(capa), emoji: "" };
    }
    const t = `${produto.nome || ""} ${produto.grupo || ""}`.toUpperCase();
    if (/NATURA|PERFUM|DES COL|DEO PARFUM|SABONETE|SAB BAR|MAQUIAGEM|COSM[EÉ]T/.test(t)) {
        return { bg: "#fce7f3", emoji: "🧴" };
    }
    if (/CANECA|COPO|XICARA/.test(t)) {
        return { bg: "#f4c7b8", emoji: "☕" };
    }
    if (/BLUSA|CAMISA|LUVAS|ENCHARPE|ROUPA|INVERNO|MEIA/.test(t)) {
        return { bg: "#f5c0d4", emoji: "👕" };
    }
    if (/CADERN|CANETA|LAPI|PAPELARIA|BORRACHA/.test(t)) {
        return { bg: "#e8ddd0", emoji: "📒" };
    }
    if (/GARRAFA|SQUEEZE|TERMICA/.test(t)) {
        return { bg: "#cfe0d4", emoji: "🥤" };
    }
    if (/BRINQUEDO|BLOCO|BONECA/.test(t)) {
        return { bg: "#fde68a", emoji: "🧸" };
    }
    if (/MOUSE|USB|ELETRON|CABO|PENDRIVE/.test(t)) {
        return { bg: "#d5dce6", emoji: "🖱️" };
    }
    if (/ETIQUETA|ADESIVO|GRAFICA/.test(t)) {
        return { bg: "#e7e5e4", emoji: "🏷️" };
    }
    if (/PERSONALIZ|CANECA/.test(t)) {
        return { bg: "#fce7f3", emoji: "✨" };
    }
    if (/CHAVEIRO/.test(t)) {
        return { bg: "#fef3c7", emoji: "🔑" };
    }
    if (/BIJUTER|PIERCING/.test(t)) {
        return { bg: "#ede9fe", emoji: "💍" };
    }
    return {
        bg: ["#dbeafe", "#fce7f3", "#dcfce7", "#fef3c7", "#e0e7ff"][Math.abs(Number(produto.id) || 0) % 5],
        emoji: String(produto.nome || "P").charAt(0)
    };
}

function ncmFmt(valor) {
    const d = String(valor || "").replace(/\D/g, "");
    if (d.length !== 8) {
        return valor || "-";
    }
    return `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
}

function dash(valor) {
    const t = String(valor || "").trim();
    return t || "-";
}

function rotuloTipoUso(tipo) {
    return tipo === "fabricado" ? "Fabricado" : "Kit";
}

function rotuloContem(kit, termo) {
    const tipo = rotuloTipoUso(kit.usoTipo || kit.tipo);
    const comps = (kit.usoComponentes || componentesDoProduto(kit)).filter((c) => skuChave(c.sku).includes(String(termo || "").trim().toLowerCase()) || produtoTemSku({ sku: c.sku, gtin: c.sku }, termo));
    if (comps.length) {
        return `${tipo} · contém ${comps.map((c) => `${c.sku} × ${c.quantidade}`).join(" · ")}`;
    }
    if (kit.usoQuantidade) {
        return `${tipo} · contém ${String(termo || "").trim()} × ${kit.usoQuantidade}`;
    }
    return `${tipo} que contém ${String(termo || "").trim()}`;
}

function instanteDe(valor) {
    if (Array.isArray(valor) && valor.length >= 3) {
        const [ano, mes, dia, hora = 0, minuto = 0, segundo = 0] = valor;
        return new Date(ano, Number(mes) - 1, dia, hora, minuto, segundo).getTime();
    }
    const numero = new Date(valor).getTime();
    return Number.isFinite(numero) ? numero : NaN;
}

function instanteProduto(produto, modo) {
    const marcos = [];
    const incluir = (valor) => {
        const numero = instanteDe(valor);
        if (Number.isFinite(numero)) {
            marcos.push(numero);
        }
    };
    if (modo === "atualizacao") {
        (produto?.anuncios || []).forEach((anuncio) => incluir(anuncio?.atualizadoEm));
    }
    incluir(produto?.criadoEm);
    return marcos.length ? Math.max(...marcos) : 0;
}

function noCanal(produto, canal) {
    return (produto?.anuncios || []).some((anuncio) => String(anuncio?.canal || "") === String(canal || ""));
}

function semIntegracao(produto) {
    return !(produto?.anuncios || []).some((anuncio) => String(anuncio?.canal || "").trim());
}

function gruposDeCanal(canais) {
    const plataformas = [];
    const marketplaces = [];
    const atendimento = [];
    const outras = [];
    (canais || []).forEach((canal) => {
        const grupo = canal.grupo || catalogoPorId(canal.id)?.grupo;
        if (grupo === "ecommerce") {
            plataformas.push(canal);
        } else if (grupo === "marketplaces") {
            marketplaces.push(canal);
        } else if (grupo === "atendimento") {
            atendimento.push(canal);
        } else {
            outras.push(canal);
        }
    });
    return [
        ["Plataforma de e-commerce", plataformas],
        ["Marketplace", marketplaces],
        ["Canais de atendimento", atendimento],
        ["Outras integrações", outras]
    ].filter(([, lista]) => lista.length);
}

function passaFornecedor(produto, nome) {
    const alvo = String(nome || "").trim().toLowerCase();
    if (!alvo) {
        return true;
    }
    const ficha = String(produto?.ficha?.fornecedor || "").trim().toLowerCase();
    const id = String(produto?.fornecedor || produto?.fornecedorId || "").trim().toLowerCase();
    return ficha === alvo || id === alvo;
}

function canaisProduto(produto) {
    const vistos = new Set();
    const saida = [];
    (produto?.anuncios || []).forEach((anuncio) => {
        const id = String(anuncio?.canal || "").trim();
        if (!id || vistos.has(id)) {
            return;
        }
        vistos.add(id);
        const catalogo = catalogoPorId(id);
        saida.push(catalogo || {
            id,
            nome: id,
            sigla: id.slice(0, 2).toUpperCase(),
            cor: "#e5e7eb",
            tinta: "#334155"
        });
    });
    return saida;
}

function colunasSalvas() {
    const padrao = COLUNAS.map((c) => c.id);
    try {
        const bruto = JSON.parse(localStorage.getItem(COLUNAS_KEY) || "null");
        if (Array.isArray(bruto) && bruto.length) {
            return [...bruto, ...padrao.filter((id) => !bruto.includes(id))];
        }
    } catch {
        /* ignore */
    }
    return padrao;
}

function paginasVisiveis(atual, total) {
    const limite = 15;
    if (total <= limite) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }
    const raio = 5;
    const tamanho = raio * 2 + 1;
    let de = Math.max(2, atual - raio);
    let ate = Math.min(total - 1, atual + raio);
    if (ate - de + 1 < tamanho) {
        if (de === 2) {
            ate = Math.min(total - 1, de + tamanho - 1);
        } else if (ate === total - 1) {
            de = Math.max(2, ate - tamanho + 1);
        }
    }
    const itens = [1];
    if (de > 2) {
        itens.push("…");
    }
    for (let n = de; n <= ate; n += 1) {
        itens.push(n);
    }
    if (ate < total - 1) {
        itens.push("…");
    }
    itens.push(total);
    return itens;
}

function casaBusca(produto, termo, refino) {
    if (!termo) {
        return true;
    }
    if (refino === "nome") {
        return String(produto.nome || "").toLowerCase().includes(termo);
    }
    if (refino === "sku") {
        return String(produto.sku || produto.codigoFornecedor || "").toLowerCase().includes(termo);
    }
    if (refino === "gtin") {
        return String(produto.gtin || produto.codigoBarras || "").toLowerCase().includes(termo);
    }
    if (refino === "localizacao") {
        return produtoNaLocalizacao(produto, termo);
    }
    return textoDe(produto).includes(termo) || produtoNaLocalizacao(produto, termo);
}

function textoDe(produto) {
    return [
        produto.nome,
        produto.sku,
        produto.gtin,
        produto.marca,
        produto.codigoFornecedor,
        produto.ncm,
        produto.grupo,
        produto.localizacao
    ].join(" ").toLowerCase();
}

const COLUNAS_PLANILHA = [
    "ID", "Código (SKU)", "Descrição", "Unidade", "Classificação fiscal", "Origem", "Preço", "Valor IPI fixo",
    "Observações", "Situação", "Estoque", "Preço de custo", "Cód do Fornecedor", "Fornecedor", "Localização",
    "Estoque máximo", "Estoque mínimo", "Peso líquido (Kg)", "Peso bruto (Kg)", "GTIN/EAN", "GTIN/EAN tributável",
    "Descrição complementar", "CEST", "Código de Enquadramento IPI", "Formato embalagem", "Largura embalagem",
    "Altura embalagem", "Comprimento embalagem", "Diâmetro embalagem", "Tipo do produto", "URL imagem 1",
    "URL imagem 2", "URL imagem 3", "URL imagem 4", "URL imagem 5", "URL imagem 6", "Categoria", "Código do pai",
    "Variações", "Marca", "Garantia", "Sob encomenda", "Preço promocional", "URL imagem externa 1",
    "URL imagem externa 2", "URL imagem externa 3", "URL imagem externa 4", "URL imagem externa 5",
    "URL imagem externa 6", "Link do vídeo", "Título SEO", "Descrição SEO", "Palavras chave SEO", "Slug",
    "Dias para preparação", "Controlar lotes", "Unidade por caixa", "URL imagem externa 7", "URL imagem externa 8",
    "URL imagem externa 9", "URL imagem externa 10", "Markup", "Permitir inclusão nas vendas", "EX TIPI"
];

function mascaraFiscal(valor, grupos) {
    const digitos = String(valor || "").replace(/\D/g, "");
    const tamanho = grupos.reduce((soma, parte) => soma + parte, 0);
    if (digitos.length !== tamanho) {
        return String(valor || "").trim();
    }
    let indice = 0;
    return grupos.map((parte) => {
        const trecho = digitos.slice(indice, indice + parte);
        indice += parte;
        return trecho;
    }).join(".");
}

function origemPlanilha(valor) {
    const texto = String(valor || "").trim();
    if (!texto) {
        return "";
    }
    return ORIGENS_PRODUTO.find((item) => item.id === texto || item.label === texto)?.label || texto;
}

function tipoPlanilha(produto) {
    const tipo = String(produto.tipoCadastro || produto.tipo || "").toLowerCase();
    if (tipo === "kits" || tipo === "kit") {
        return "K";
    }
    if (tipo === "fabricado" || produto.produtoProducao) {
        return "F";
    }
    if (tipo === "materia-prima" || tipo === "materia prima") {
        return "M";
    }
    if (tipo === "variacoes" || tipo === "variações") {
        return "V";
    }
    return "S";
}

function simNao(valor, padrao) {
    const texto = String(valor ?? "").trim().toLowerCase();
    if (!texto) {
        return padrao;
    }
    if (["sim", "s", "true", "1", "yes"].includes(texto)) {
        return "Sim";
    }
    if (["nao", "não", "n", "false", "0", "no"].includes(texto)) {
        return "Não";
    }
    return String(valor);
}

function numeroPlanilha(valor) {
    const numero = Number(String(valor ?? "").replace(",", "."));
    return Number.isFinite(numero) ? numero : 0;
}

function urlsProduto(produto) {
    const fotos = [];
    const incluir = (url) => {
        const endereco = String(url || "").trim();
        if (endereco && !fotos.includes(endereco)) {
            fotos.push(endereco);
        }
    };
    incluir(produto.imagem);
    (produto.fotos || []).forEach((foto) => incluir(typeof foto === "string" ? foto : foto?.url));
    const video = (produto.videos || []).map((item) => (typeof item === "string" ? item : item?.url)).find(Boolean) || "";
    return { fotos, video };
}

function linhaPlanilha(produto) {
    const ficha = produto.ficha || {};
    const { fotos, video } = urlsProduto(produto);
    const imagens = fotos.slice(0, 6);
    const externas = fotos.slice(6, 16);
    while (imagens.length < 6) {
        imagens.push("");
    }
    while (externas.length < 10) {
        externas.push("");
    }
    const venda = Number(produto.preco || 0);
    const compra = Number(produto.custo || 0);
    const markup = venda > 0 && compra > 0 ? Math.round((venda / compra) * 10000) / 10000 : "";
    return [
        produto.origemId || produto.id || "",
        produto.sku || "",
        produto.nome || "",
        produto.unidade || "UN",
        mascaraFiscal(produto.ncm, [4, 2, 2]),
        origemPlanilha(ficha.origem),
        numeroPlanilha(produto.preco),
        0,
        produto.observacoes || "",
        produto.ativo === false ? "Inativo" : "Ativo",
        numeroPlanilha(produto.estoque),
        numeroPlanilha(produto.custo),
        produto.codigoFornecedor || "",
        ficha.fornecedor || "",
        produto.localizacao || "",
        numeroPlanilha(produto.estoqueMaximo),
        numeroPlanilha(produto.estoqueMinimo),
        numeroPlanilha(produto.peso),
        0,
        produto.gtin || produto.codigoBarras || "",
        "",
        "",
        mascaraFiscal(produto.cest, [2, 3, 2]),
        "",
        "",
        0,
        0,
        0,
        0,
        tipoPlanilha(produto),
        ...imagens,
        produto.categoria || produto.grupo || "",
        "",
        "",
        produto.marca || ficha.marca || "",
        ficha.garantia || "",
        "Não",
        numeroPlanilha(produto.precoPromocional),
        ...externas.slice(0, 6),
        video,
        "",
        "",
        "",
        "",
        0,
        "Não",
        "",
        ...externas.slice(6),
        markup === "" ? "" : numeroPlanilha(markup),
        simNao(ficha.vender, "Sim"),
        ""
    ];
}

function nomePlanilhaProdutos() {
    const agora = new Date();
    const parte = (valor) => String(valor).padStart(2, "0");
    return `produtos_${agora.getFullYear()}-${parte(agora.getMonth() + 1)}-${parte(agora.getDate())}-${parte(agora.getHours())}-${parte(agora.getMinutes())}-${parte(agora.getSeconds())}.xls`;
}

function exportarCsv(lista) {
    const planilha = XLSX.utils.aoa_to_sheet([COLUNAS_PLANILHA, ...lista.map(linhaPlanilha)]);
    const livro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(livro, planilha, "Produtos");
    XLSX.writeFile(livro, nomePlanilhaProdutos(), { bookType: "biff8" });
}

function exportarComposicao(lista, tipo, catalogo = lista) {
    return linhasPlanilhaComposicao(lista, tipo, catalogo);
}

const SUGESTAO_NCM = [
    { teste: /caneta|lapiseira|marca[- ]?texto/i, ncm: "96081000" },
    { teste: /caderno|agenda|bloco|papel/i, ncm: "48201000" },
    { teste: /adesivo|fita adesiva|durex/i, ncm: "39199000" },
    { teste: /brinquedo|bonec|jogo/i, ncm: "95030099" },
    { teste: /cabo|adaptador|carregador/i, ncm: "85444200" },
    { teste: /pilha|bateria/i, ncm: "85061019" },
    { teste: /sacola|embalagem|saco/i, ncm: "39232910" },
    { teste: /perfume|col[oô]nia/i, ncm: "33030010" },
    { teste: /sabonete|shampoo/i, ncm: "34011190" },
    { teste: /chocolate|bombom|bala|doce/i, ncm: "18069000" }
];

function sugerirNcmDe(produto) {
    const base = `${produto.nome || ""} ${produto.categoria || ""} ${produto.grupo || ""}`;
    return SUGESTAO_NCM.find((item) => item.teste.test(base))?.ncm || "";
}

const NCM_LOTE_KEY = "erp-ncm-sugestao-v1";

function lerLoteNcm() {
    try {
        const bruto = JSON.parse(localStorage.getItem(NCM_LOTE_KEY) || "null");
        if (bruto && Number.isFinite(Number(bruto.preenchidos))) {
            return { preenchidos: Number(bruto.preenchidos), em: bruto.em || "" };
        }
    } catch {
        /* ainda não houve lote */
    }
    return null;
}

function gravarLoteNcm(lote) {
    localStorage.setItem(NCM_LOTE_KEY, JSON.stringify(lote));
}

function dataLoteNcm(iso) {
    const data = new Date(iso);
    if (!Number.isFinite(data.getTime())) {
        return "";
    }
    const dia = data.toLocaleDateString("pt-BR");
    const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    return `${dia} ${hora}`;
}

function escaparHtml(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    }[caractere]));
}

const ORIGENS_PRODUTO = [
    { id: "0", label: "0 - Nacional, exceto as indicadas nos códigos 3 a 5" },
    { id: "1", label: "1 - Estrangeira - Importação direta, exceto a indicada no código 6" },
    { id: "2", label: "2 - Estrangeira - Adquirida no mercado interno, exceto a indicada no código 7" },
    { id: "3", label: "3 - Nacional, mercadoria ou bem com Conteúdo de Importação superior a 40% e inferior ou igual a 70%" },
    { id: "4", label: "4 - Nacional, cuja produção tenha sido feita em conformidade com os processos produtivos básicos de que tratam as legislações citadas nos Ajustes" },
    { id: "5", label: "5 - Nacional, mercadoria ou bem com Conteúdo de Importação inferior ou igual a 40%" },
    { id: "6", label: "6 - Estrangeira - Importação direta, sem similar nacional, constante em lista da CAMEX" },
    { id: "7", label: "7 - Estrangeira - Adquirida no mercado interno, sem similar nacional, constante em lista da CAMEX" },
    { id: "8", label: "8 - Nacional, mercadoria ou bem com Conteúdo de Importação superior a 70%" }
];

function mascaraParcial(valor, grupos) {
    const digitos = String(valor || "").replace(/\D/g, "").slice(0, grupos.reduce((soma, parte) => soma + parte, 0));
    const partes = [];
    let indice = 0;
    grupos.forEach((parte) => {
        if (indice >= digitos.length) {
            return;
        }
        partes.push(digitos.slice(indice, indice + parte));
        indice += parte;
    });
    return partes.join(".");
}

function EditarCestLote({ ocupado, onFechar, onAplicar }) {
    const [ncm, setNcm] = useState("");
    const [cest, setCest] = useState("");
    const [soVazio, setSoVazio] = useState(false);

    return (
        <div className="prd-cest" role="dialog" aria-modal="true" aria-labelledby="prd-cest-titulo">
            <header className="prd-cest-topo">
                <h2 id="prd-cest-titulo">Edição do campo CEST em lote</h2>
                <button type="button" className="prd-cest-x" onClick={onFechar}>
                    fechar
                    <X size={16} />
                </button>
            </header>
            <form
                onSubmit={(evento) => {
                    evento.preventDefault();
                    onAplicar({
                        ncm: ncm.replace(/\D/g, ""),
                        cest: cest.replace(/\D/g, ""),
                        soVazio
                    });
                }}
            >
                <div className="prd-cest-grade">
                    <label>
                        Para os produto com NCM
                        <input
                            value={ncm}
                            onChange={(evento) => setNcm(mascaraParcial(evento.target.value, [4, 2, 2]))}
                            placeholder="Exemplo: 1001.10.10"
                            inputMode="numeric"
                        />
                    </label>
                    <label>
                        Aplicar o CEST
                        <input
                            value={cest}
                            onChange={(evento) => setCest(mascaraParcial(evento.target.value, [2, 3, 2]))}
                            placeholder="Exemplo: 01.003.00"
                            inputMode="numeric"
                        />
                        <small>Código Especificador da Substituição Tributária</small>
                    </label>
                </div>
                <label className="prd-cest-check">
                    <input type="checkbox" checked={soVazio} onChange={(evento) => setSoVazio(evento.target.checked)} />
                    Atualizar apenas os produtos que possuem o campo CEST vazio
                </label>
                <div className="prd-cest-acoes">
                    <button type="submit" className="prd-cest-go" disabled={ocupado}>
                        {ocupado ? "Atualizando…" : "atualizar CEST"}
                    </button>
                    <button type="button" className="prd-cest-fechar" onClick={onFechar}>fechar</button>
                </div>
            </form>
        </div>
    );
}

const MASSA_VAZIA = {
    alcance: "selecao",
    unidade: "",
    ncm: "",
    cest: "",
    origem: "",
    categoria: "",
    fornecedor: "",
    marca: "",
    garantia: "",
    linha: "",
    localizacao: "",
    localFiscal: "",
    volumes: "",
    markup: "",
    vender: ""
};

function EditarMassa({ quantidade, total, ocupado, marcas = [], categorias = [], onFechar, onAplicar }) {
    const [form, setForm] = useState(MASSA_VAZIA);
    const [fornecedores, setFornecedores] = useState([]);
    const editando = form.alcance === "pesquisa" ? total : quantidade;

    useEffect(() => {
        let ativo = true;
        listarClientes()
            .then((lista) => {
                if (!ativo) {
                    return;
                }
                setFornecedores((Array.isArray(lista) ? lista : [])
                    .filter((contato) => (contato.tipos || []).includes("fornecedor") || contato.tipo === "fornecedor")
                    .map((contato) => ({ id: contato.id, nome: contato.nome || contato.fantasia || "" }))
                    .filter((contato) => contato.nome));
            })
            .catch(() => {
                if (ativo) {
                    setFornecedores([]);
                }
            });
        return () => {
            ativo = false;
        };
    }, []);

    function alterar(campo, valor) {
        setForm((atual) => ({ ...atual, [campo]: valor }));
    }

    return (
        <div className="prd-massa-bg" onClick={onFechar}>
            <form
                className="prd-massa prd-massa-gaveta"
                onClick={(e) => e.stopPropagation()}
                onSubmit={(e) => {
                    e.preventDefault();
                    onAplicar({ ...form, marcas, fornecedores });
                }}
            >
                <header className="prd-massa-topo">
                    <div className="prd-massa-titulo">
                        <span className="prd-massa-icone" aria-hidden="true">
                            <Package size={22} />
                            <Settings size={12} />
                        </span>
                        <div>
                            <h3>Editar produtos em massa</h3>
                            <p>
                                {editando.toLocaleString("pt-BR")} {editando === 1 ? "produto será editado" : "produtos serão editados"}.
                                {total > quantidade ? (
                                    <button type="button" onClick={() => alterar("alcance", form.alcance === "pesquisa" ? "selecao" : "pesquisa")}>
                                        {form.alcance === "pesquisa"
                                            ? `Editar só os ${quantidade.toLocaleString("pt-BR")} selecionados`
                                            : `Editar todos os ${total.toLocaleString("pt-BR")} produtos que correspondem à pesquisa`}
                                    </button>
                                ) : null}
                            </p>
                        </div>
                    </div>
                    <button type="button" className="prd-massa-fechar" onClick={onFechar}>
                        fechar
                        <X size={16} />
                    </button>
                    <svg className="prd-massa-arte" viewBox="0 0 220 96" aria-hidden="true">
                        <rect x="18" y="34" width="58" height="46" rx="6" fill="#ff8ec4" />
                        <rect x="28" y="22" width="40" height="16" rx="3" fill="#ff5aa8" />
                        <rect x="78" y="18" width="72" height="62" rx="7" fill="#ffd0e6" />
                        <rect x="90" y="8" width="48" height="16" rx="3" fill="#ff8ec4" />
                        <path d="M96 40h36M96 50h28M96 60h22" stroke="#ff4f9a" strokeWidth="3" strokeLinecap="round" />
                        <rect x="148" y="28" width="58" height="52" rx="6" fill="#ffb3d6" />
                        <rect x="158" y="16" width="38" height="16" rx="3" fill="#ff7eb8" />
                    </svg>
                </header>
                <div className="prd-massa-corpo">
                    <label>
                        <span><Pencil size={15} /> Unidade</span>
                        <input value={form.unidade} onChange={(e) => alterar("unidade", e.target.value)} placeholder="Exemplo: Pc, Kg" list="prd-massa-unidades" />
                    </label>
                    <label>
                        <span><ScanLine size={15} /> NCM</span>
                        <input value={form.ncm} onChange={(e) => alterar("ncm", e.target.value)} placeholder="Exemplo: 1001.11" />
                    </label>
                    <label>
                        <span><FileText size={15} /> CEST</span>
                        <input value={form.cest} onChange={(e) => alterar("cest", e.target.value)} placeholder="Exemplo: 0100100" />
                    </label>
                    <label className="span-3">
                        <span><Truck size={15} /> Origem</span>
                        <select
                            value={form.origem}
                            title={ORIGENS_PRODUTO.find((item) => item.id === form.origem)?.label || "Selecione a origem da mercadoria"}
                            onChange={(e) => alterar("origem", e.target.value)}
                        >
                            <option value="">Selecione</option>
                            {ORIGENS_PRODUTO.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                        </select>
                    </label>
                    <label className="span-3 prd-massa-busca">
                        <span><LayoutGrid size={15} /> Categoria</span>
                        <input value={form.categoria} onChange={(e) => alterar("categoria", e.target.value)} placeholder="Pesquise a categoria" list="prd-massa-categorias" />
                        <Search size={16} />
                        {form.categoria ? (
                            <button type="button" aria-label="Limpar categoria" onClick={() => alterar("categoria", "")}>
                                <X size={14} />
                            </button>
                        ) : null}
                    </label>
                    <label className="span-3">
                        <span><Building2 size={15} /> Fornecedor</span>
                        <input value={form.fornecedor} onChange={(e) => alterar("fornecedor", e.target.value)} placeholder="Fornecedor deste produto" list="prd-massa-fornecedores" />
                    </label>
                    <label className="span-2">
                        <span><Tag size={15} /> Marca</span>
                        <input value={form.marca} onChange={(e) => alterar("marca", e.target.value)} placeholder="Pesquise pelo nome da marca" list="prd-massa-marcas" />
                    </label>
                    <label>
                        <span><Shield size={15} /> Garantia <Info size={13} title="Prazo informado no cadastro. Em branco, a garantia atual permanece." /></span>
                        <input value={form.garantia} onChange={(e) => alterar("garantia", e.target.value)} placeholder="Exemplo: 3 meses" />
                    </label>
                    <label className="span-2 prd-massa-select">
                        <span><List size={15} /> Linha de produto</span>
                        <input value={form.linha} onChange={(e) => alterar("linha", e.target.value)} placeholder="Selecione" list="prd-massa-linhas" />
                        <ChevronDown size={16} />
                    </label>
                    <label>
                        <span><MapPin size={15} /> Localização</span>
                        <input value={form.localizacao} onChange={(e) => alterar("localizacao", e.target.value)} placeholder="Ex: corredor A" />
                    </label>
                    <label className="span-3">
                        <span><Home size={15} /> Localização física no estoque</span>
                        <input value={form.localFiscal} onChange={(e) => alterar("localFiscal", e.target.value)} placeholder="Localização fiscal no estoque" />
                    </label>
                    <label>
                        <span><Package size={15} /> Nº de volumes</span>
                        <input value={form.volumes} onChange={(e) => alterar("volumes", e.target.value)} inputMode="decimal" />
                    </label>
                    <label className="span-3">
                        <span><ShoppingCart size={15} /> Permitir inclusão nas vendas <Info size={13} title="Sim libera o produto em pedidos e no PDV. Não bloqueia novas vendas." /></span>
                        <select value={form.vender} onChange={(e) => alterar("vender", e.target.value)}>
                            <option value="">Selecione</option>
                            <option value="sim">Sim</option>
                            <option value="nao">Não</option>
                        </select>
                    </label>
                    <datalist id="prd-massa-unidades">
                        {["UN", "PC", "KG", "CX", "MT", "PAR"].map((item) => <option key={item} value={item} />)}
                    </datalist>
                    <datalist id="prd-massa-categorias">
                        {categorias.map((item) => <option key={item} value={item} />)}
                    </datalist>
                    <datalist id="prd-massa-marcas">
                        {marcas.map((item) => <option key={item.id} value={item.nome} />)}
                    </datalist>
                    <datalist id="prd-massa-linhas">
                        {["Padrão", "Premium", "Econômica", "Infantil", "Escolar"].map((item) => <option key={item} value={item} />)}
                    </datalist>
                    <datalist id="prd-massa-fornecedores">
                        {fornecedores.map((item) => <option key={item.id} value={item.nome} />)}
                    </datalist>
                </div>
                <footer className="prd-massa-rodape">
                    <p><Info size={16} /> Campos em branco não serão atualizados.</p>
                    <div className="prd-massa-acoes">
                        <button type="submit" className="ctt-aplicar" disabled={ocupado}>{ocupado ? "Salvando…" : <><Check size={16} /> aplicar</>}</button>
                        <button type="button" className="ctt-cancelar" onClick={onFechar}>cancelar</button>
                    </div>
                </footer>
            </form>
        </div>
    );
}

function passaFiltroMarca(produto, marca, marcaId) {
    if (!marca && !marcaId) {
        return true;
    }
    if (marcaId && String(produto.marcaId) === String(marcaId)) {
        return true;
    }
    return Boolean(marca && String(produto.marca || "").toLowerCase().includes(marca.toLowerCase()));
}

export default function Produtos() {
    const navigate = useNavigate();
    const { hash, search } = useLocation();
    const [params] = useSearchParams();
    const raiz = useRef(null);
    const [produtos, setProdutos] = useState([]);
    const [marcasLista, setMarcasLista] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busca, setBusca] = useState(params.get("q") || "");
    const [refino, setRefino] = useState("");
    const [tipo, setTipo] = useState("todos");
    const [situacao, setSituacao] = useState("ativos");
    const [excluidos, setExcluidos] = useState([]);
    const [listaFornecedores, setListaFornecedores] = useState([]);
    const [ordem, setOrdem] = useState("nome");
    const [dir, setDir] = useState("asc");
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(100);
    const [aberto, setAberto] = useState(null);
    const [marcados, setMarcados] = useState([]);
    const [colunas, setColunas] = useState(colunasSalvas);
    const [rascunhoColunas, setRascunhoColunas] = useState(colunasSalvas);
    const [subFiltro, setSubFiltro] = useState(null);
    const [modal, setModal] = useState(null);
    const [modo, setModo] = useState("form");
    const [filtros, setFiltros] = useState({
        ...FILTRO_PRODUTO_VAZIO,
        marca: params.get("marca") || "",
        localizacao: params.get("localizacao") || ""
    });
    const [rascunho, setRascunho] = useState({
        ...FILTRO_PRODUTO_VAZIO,
        marca: params.get("marca") || "",
        localizacao: params.get("localizacao") || ""
    });
    const [receberAberto, setReceberAberto] = useState(false);
    const [canalReceber, setCanalReceber] = useState("loja-integrada");
    const [pickerCategoria, setPickerCategoria] = useState(false);
    const [buscaCategoria, setBuscaCategoria] = useState("");
    const [categoriaMarcada, setCategoriaMarcada] = useState("");
    const [filtroEstoque, setFiltroEstoque] = useState(
        params.get("estoque") || (params.get("comEstoque") === "1" ? "disponivel" : "todos")
    );
    const abertoPorUrl = useRef("");
    const [soPromocao, setSoPromocao] = useState(false);
    const [soFiscal, setSoFiscal] = useState(false);
    const [ultimoNcm, setUltimoNcm] = useState(lerLoteNcm);
    const [sugestorAberto, setSugestorAberto] = useState(false);
    const [historicoCustos, setHistoricoCustos] = useState(null);
    const [historicoProgresso, setHistoricoProgresso] = useState(null);
    const historicoCancelado = useRef(false);
    const [aviso, setAviso] = useState("");
    const [massaAberta, setMassaAberta] = useState(false);
    const [cestLoteAberto, setCestLoteAberto] = useState(false);
    const [tagsAbertas, setTagsAbertas] = useState(false);
    const [tagsTexto, setTagsTexto] = useState("");
    const [ocupadoLote, setOcupadoLote] = useState(false);
    const xmlRef = useRef(null);
    const xlsRef = useRef(null);
    const kitsRef = useRef(null);
    const fabRef = useRef(null);
    const [importando, setImportando] = useState(false);
    const [importadorMassa, setImportadorMassa] = useState(false);
    const [leitor, setLeitor] = useState(null);
    const [destaqueId, setDestaqueId] = useState(null);
    const [candidatos, setCandidatos] = useState([]);
    const [impressao, setImpressao] = useState(null);
    const [menuLinha, setMenuLinha] = useState(null);
    const [menuPos, setMenuPos] = useState(null);
    const [menuImpressao, setMenuImpressao] = useState(false);

    useEffect(() => {
        if (!impressao) {
            return undefined;
        }
        function tecla(evento) {
            if (evento.key === "Escape") {
                evento.preventDefault();
                setMenuImpressao(false);
                setImpressao(null);
                return;
            }
            if (evento.key === "Enter" && (evento.ctrlKey || evento.metaKey)) {
                evento.preventDefault();
                setMenuImpressao(false);
                window.print();
            }
        }
        window.addEventListener("keydown", tecla);
        return () => window.removeEventListener("keydown", tecla);
    }, [impressao]);

    useEffect(() => {
        if (!historicoCustos) {
            return undefined;
        }
        function tecla(evento) {
            if (evento.key !== "Escape") {
                return;
            }
            evento.preventDefault();
            historicoCancelado.current = true;
            setOcupadoLote(false);
            setHistoricoCustos(null);
        }
        window.addEventListener("keydown", tecla);
        return () => window.removeEventListener("keydown", tecla);
    }, [historicoCustos]);

    useEffect(() => {
        if (menuLinha == null) {
            return undefined;
        }
        function fechar(evento) {
            if (evento?.target?.closest?.(".prd-menu-linha, .ctt-row-menu")) {
                return;
            }
            setMenuLinha(null);
            setMenuPos(null);
        }
        function tecla(evento) {
            if (evento.key === "Escape") {
                setMenuLinha(null);
                setMenuPos(null);
            }
        }
        const quadro = document.querySelector(".prd-page .prd-scroll");
        quadro?.addEventListener("scroll", fechar, { passive: true });
        window.addEventListener("resize", fechar);
        window.addEventListener("keydown", tecla);
        document.addEventListener("mousedown", fechar);
        return () => {
            quadro?.removeEventListener("scroll", fechar);
            window.removeEventListener("resize", fechar);
            window.removeEventListener("keydown", tecla);
            document.removeEventListener("mousedown", fechar);
        };
    }, [menuLinha]);

    useEffect(() => {
        const q = params.get("q");
        if (q) {
            setBusca(q);
        }
    }, [params]);

    async function carregarProdutos() {
        setLoading(true);
        try {
            const [api, marcas] = await Promise.all([
                listarProdutos(),
                listarMarcas().catch(() => [])
            ]);
            const nomes = new Map();
            const logos = new Map();
            (Array.isArray(marcas) ? marcas : []).forEach((marca) => {
                if (marca?.id != null) {
                    nomes.set(String(marca.id), marca.nome || "");
                }
                if (!marca?.logo) {
                    return;
                }
                logos.set(`id:${marca.id}`, marca.logo);
                logos.set(String(marca.nome || "").trim().toLowerCase(), marca.logo);
            });
            setMarcasLista((Array.isArray(marcas) ? marcas : [])
                .map((marca) => ({ id: marca.id, nome: String(marca.nome || "").trim() }))
                .filter((marca) => marca.nome)
                .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
            const listaMarcas = (Array.isArray(marcas) ? marcas : [])
                .filter((m) => m?.logo && String(m.nome || "").trim().length >= 3)
                .sort((a, b) => String(b.nome).length - String(a.nome).length);
            setProdutos((Array.isArray(api) ? api : []).map((p) => {
                const n = normalizar(p, "api");
                let logoMarca = logos.get(`id:${p.marcaId}`) || logos.get(String(n.marca || "").trim().toLowerCase());
                if (!logoMarca) {
                    const nome = String(n.nome || "").toLowerCase();
                    const achada = listaMarcas.find((m) => nome.includes(String(m.nome).trim().toLowerCase()));
                    logoMarca = achada?.logo;
                }
                return { ...n, marca: n.marca || nomes.get(String(p.marcaId || n.marcaId || "")) || n.ficha?.marca || "", logoMarca };
            }));
        } catch (erro) {
            console.error("Erro ao carregar produtos:", erro);
            setProdutos([]);
            setAviso("Não foi possível ler os produtos do banco.");
        } finally {
            setLoading(false);
        }
    }

    function mensagemErro(erro) {
        return erro?.response?.data?.mensagem
            || erro?.response?.data?.message
            || erro?.message
            || "Falha na API.";
    }

    async function importarXml(arquivo) {
        if (!arquivo) {
            return;
        }
        setImportando(true);
        try {
            const parsed = parseXmlNota(await arquivo.text(), arquivo.name);
            const itens = agregarItensNfe(parsed.itens || []).map(produtoDaNota).filter((p) => p.nome);
            if (!itens.length) {
                setAviso(`O XML ${arquivo.name} não tem itens de produto (det/prod).`);
                return;
            }
            const resumo = await importarProdutosLote(itens);
            setSituacao("sem");
            await carregarProdutos();
            const falhas = resumo.erros ? `, ${resumo.erros} com erro` : "";
            const caixas = resumo.convertidos ? `, ${resumo.convertidos} convertidos pelas unidades por caixa` : "";
            setAviso(`NF-e ${parsed.numero}: ${resumo.novos} novos, ${resumo.atualizados} atualizados${caixas}${falhas}.`);
        } catch (erro) {
            console.error(erro);
            setAviso(`Não foi possível importar o XML: ${mensagemErro(erro)}`);
        } finally {
            setImportando(false);
            setAberto(null);
            if (xmlRef.current) {
                xmlRef.current.value = "";
            }
        }
    }

    async function importarExcel(arquivos) {
        const lista = [...(arquivos || [])].filter(Boolean);
        if (!lista.length) {
            return;
        }
        setImportando(true);
        try {
            const leituras = [];
            for (const arquivo of lista) {
                leituras.push(await lerPlanilhaProdutos(arquivo));
            }
            const origem = leituras.every((lido) => lido.origem === "pedidos") ? "pedidos" : "produtos";
            const itens = origem === "pedidos" && lista.length === 1
                ? (leituras[0].itens || [])
                : juntarPlanilhasProdutos(leituras);
            if (!itens.length) {
                setAviso("A planilha não tem produtos com descrição.");
                return;
            }
            const resumo = await importarProdutosLote(itens);
            setSituacao("sem");
            await carregarProdutos();
            const falhas = resumo.erros ? `, ${resumo.erros} com erro` : "";
            const tipo = origem === "pedidos"
                ? `${itens.length} produtos únicos extraídos dos pedidos`
                : `${resumo.total} produtos`;
            const nome = lista.length === 1 ? lista[0].name : `${lista.length} planilhas`;
            setAviso(`${nome}: ${tipo} gravados (${resumo.novos} novos, ${resumo.atualizados} atualizados${falhas}).`);
        } catch (erro) {
            console.error(erro);
            setAviso(`Não foi possível importar o Excel: ${mensagemErro(erro)}`);
        } finally {
            setImportando(false);
            setAberto(null);
            if (xlsRef.current) {
                xlsRef.current.value = "";
            }
        }
    }

    async function importarKits(arquivos, tipoForcado = "kits") {
        const lista = [...(arquivos || [])].filter(Boolean);
        if (!lista.length) {
            return;
        }
        setImportando(true);
        try {
            const leituras = [];
            for (const arquivo of lista) {
                leituras.push(await lerPlanilhaKits(arquivo));
            }
            const itens = juntarPlanilhasKits(leituras);
            if (!itens.length) {
                setAviso("A planilha não tem kit ou componente com SKU ou ID.");
                return;
            }
            const payload = itens.map((kit) => montarImportacaoKit(kit, produtos, tipoForcado));
            const resumo = await importarProdutosLote(payload);
            setSituacao("sem");
            setTipo(tipoForcado);
            await carregarProdutos();
            const falhas = resumo.erros ? `, ${resumo.erros} com erro` : "";
            const rotulo = tipoForcado === "fabricado" ? "estrutura(s) de fabricado" : "composição(ões) de kit";
            const nome = lista.length === 1 ? lista[0].name : `${lista.length} planilhas`;
            setAviso(`${nome}: ${itens.length} ${rotulo} (${resumo.novos} novos, ${resumo.atualizados} atualizados${falhas}).`);
        } catch (erro) {
            console.error(erro);
            setAviso(`Não foi possível importar a planilha: ${mensagemErro(erro)}`);
        } finally {
            setImportando(false);
            setAberto(null);
            if (kitsRef.current) {
                kitsRef.current.value = "";
            }
            if (fabRef.current) {
                fabRef.current.value = "";
            }
        }
    }

    async function carregarExcluidos() {
        try {
            const logs = await listarAuditoria({ entidade: "PRODUTO" });
            const vistos = new Set();
            const itens = [];
            (Array.isArray(logs) ? logs : []).filter((log) => String(log.acao || "").toUpperCase() === "EXCLUIR").forEach((log) => {
                const chave = String(log.registroId || log.id);
                if (vistos.has(chave)) {
                    return;
                }
                vistos.add(chave);
                itens.push(normalizar({
                    id: `exc-${log.id}`,
                    nome: log.registroNome || "Produto excluído",
                    sku: "",
                    ativo: false,
                    excluido: true,
                    criadoEm: log.criadoEm,
                    anuncios: [],
                    ficha: {}
                }, "api"));
            });
            setExcluidos(itens);
        } catch {
            setExcluidos([]);
        }
    }

    useEffect(() => {
        carregarProdutos();
        listarClientes()
            .then((lista) => {
                const nomes = (Array.isArray(lista) ? lista : [])
                    .filter((contato) => (contato.tipos || []).includes("fornecedor") || contato.tipo === "fornecedor")
                    .map((contato) => String(contato.nomeFantasia || contato.razaoSocial || contato.nome || "").trim())
                    .filter(Boolean);
                setListaFornecedores([...new Set(nomes)].sort((a, b) => a.localeCompare(b, "pt-BR")));
            })
            .catch(() => setListaFornecedores([]));
        return ouvirPrecos(() => {
            carregarProdutos();
        });
    }, []);

    useEffect(() => {
        const bruto = String(hash || "");
        if (bruto === "#edit/novo" || bruto === "#/add") {
            navigate({ pathname: ROTAS.PRODUTOS, search, hash: "add" }, { replace: true });
            return;
        }
        if (bruto === "#add") {
            if (abertoPorUrl.current === "novo") {
                return;
            }
            abertoPorUrl.current = "novo";
            setModo("form");
            setModal({});
            return;
        }
        const viewId = bruto.match(/^#view\/([^/?#]+)/)?.[1];
        const editId = bruto.match(/^#edit\/([^/?#]+)/)?.[1];
        const id = viewId || params.get("edit") || params.get("id") || editId;
        const modoUrl = viewId ? "view" : "form";
        if (!id || id === "novo") {
            if (abertoPorUrl.current) {
                abertoPorUrl.current = "";
                setModal(null);
                setModo("form");
            }
            return;
        }
        const marca = `${modoUrl}:${id}`;
        if (!produtos.length || abertoPorUrl.current === marca) {
            return;
        }
        const porOrigem = produtos.find((p) => String(p.origemId || "") === String(id));
        if (porOrigem) {
            abertoPorUrl.current = marca;
            setModo(modoUrl);
            setModal(porOrigem);
            return;
        }
        const achado = produtos.find((p) => String(p.id) === String(id));
        if (achado?.origemId && String(achado.origemId) !== String(id)) {
            abertoPorUrl.current = "";
            navigate({ pathname: ROTAS.PRODUTOS, search, hash: `${modoUrl === "view" ? "view" : "edit"}/${achado.origemId}` }, { replace: true });
            return;
        }
        if (achado) {
            abertoPorUrl.current = marca;
            setModo(modoUrl);
            setModal(achado);
        }
    }, [produtos, params, hash, search, navigate]);

    function fecharMenuLinha() {
        setMenuLinha(null);
        setMenuPos(null);
    }

    function abrirMenuLinha(evento, id) {
        evento.stopPropagation();
        if (String(menuLinha) === String(id)) {
            fecharMenuLinha();
            return;
        }
        const rect = evento.currentTarget.getBoundingClientRect();
        const largura = 360;
        const margem = 12;
        let left = rect.left;
        if (left + largura > window.innerWidth - margem) {
            left = Math.max(margem, window.innerWidth - largura - margem);
        }
        const abaixo = window.innerHeight - rect.bottom - margem;
        const acima = rect.top - margem;
        if (abaixo < 520 && acima > abaixo) {
            setMenuPos({
                left,
                bottom: window.innerHeight - rect.top + 6,
                maxHeight: Math.max(180, Math.min(520, acima - 6))
            });
        } else {
            setMenuPos({
                left,
                top: rect.bottom + 6,
                maxHeight: Math.max(180, Math.min(520, abaixo - 6))
            });
        }
        setMenuLinha(id);
    }

    function consultaProduto(produto) {
        return encodeURIComponent(String(produto?.sku || produto?.gtin || produto?.nome || "").trim());
    }

    function abrirTagsProduto(produto) {
        fecharMenuLinha();
        setMarcados([produto.id]);
        setTagsTexto((produto.tags || []).join(", "));
        setTagsAbertas(true);
    }

    async function excluirUm(produto) {
        fecharMenuLinha();
        if (!produto?.id || !window.confirm(`Excluir ${produto.nome || "este produto"}?`)) {
            return;
        }
        await excluirProduto(produto.id).catch(() => null);
        setProdutos((atual) => atual.filter((item) => String(item.id) !== String(produto.id)));
        setMarcados((atual) => atual.filter((id) => String(id) !== String(produto.id)));
    }

    function abrirCadastro(produto) {
        if (!produto?.id) {
            abertoPorUrl.current = "novo";
            setModo("form");
            setModal({});
            navigate({ pathname: ROTAS.PRODUTOS, search, hash: "add" });
            return;
        }
        navigate({ pathname: ROTAS.PRODUTOS, search, hash: `edit/${idRotaProduto(produto)}` });
    }

    function abrirVisao(produto) {
        const id = idRotaProduto(produto);
        if (!produto?.id || !id) {
            fecharCadastro();
            return;
        }
        abertoPorUrl.current = `view:${id}`;
        setModo("view");
        setModal(produto);
        navigate({ pathname: ROTAS.PRODUTOS, search, hash: `view/${id}` });
    }

    function clonarProduto(produto) {
        abertoPorUrl.current = "novo";
        setModo("form");
        setModal({
            ...produto,
            id: null,
            origemId: "",
            sku: "",
            gtin: "",
            codigoBarras: "",
            nome: produto?.nome ? `${produto.nome} (cópia)` : ""
        });
        navigate({ pathname: ROTAS.PRODUTOS, search, hash: "add" });
    }

    function fecharCadastro() {
        abertoPorUrl.current = "";
        setModal(null);
        setModo("form");
        navigate({ pathname: ROTAS.PRODUTOS, search, hash: "list" });
    }

    async function salvarVisao(dados) {
        const item = await persistir({
            ...modal,
            ...dados,
            ficha: { ...(modal?.ficha || {}), ...(dados?.ficha || {}) }
        }, modal);
        if (item) {
            abertoPorUrl.current = `view:${idRotaProduto(item)}`;
            setModo("view");
            setModal(item);
        }
        return item;
    }

    async function enviarFotoVisao(arquivo) {
        if (!modal?.id || !arquivo) {
            return;
        }
        await enviarMidiaProduto(modal.id, "FOTO", arquivo);
        const item = normalizar(await buscarProduto(modal.id), "api");
        setProdutos((atual) => atual.map((p) => (String(p.id) === String(item.id) ? item : p)));
        setModal(item);
    }

    async function publicarProduto(produto) {
        await publicarAnunciosProduto(produto.id, canaisAutoPublicar());
    }

    async function salvarTagsProduto(produto, tags) {
        const salvo = await atualizarProduto(produto.id, { ...produto, tags });
        const item = normalizar({ ...produto, ...salvo, tags }, "api");
        setProdutos((atual) => atual.map((p) => (String(p.id) === String(item.id) ? item : p)));
        setModal(item);
    }

    useEffect(() => {
        function fechar(ev) {
            if (raiz.current && !raiz.current.contains(ev.target)) {
                setAberto(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    const canaisFiltro = useMemo(() => {
        const ids = new Set(lerMinhasIntegracoes().filter((item) => item.ativa !== false).map((item) => item.id));
        produtos.forEach((produto) => {
            (produto.anuncios || []).forEach((anuncio) => {
                if (anuncio?.canal) {
                    ids.add(String(anuncio.canal));
                }
            });
        });
        return [...ids]
            .map((id) => catalogoPorId(id) || { id, nome: id })
            .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    }, [produtos]);

    const canaisReceber = useMemo(() => {
        const ativos = lerMinhasIntegracoes()
            .filter((item) => item.ativa !== false)
            .map((item) => catalogoPorId(item.id))
            .filter((item) => item && (item.grupo === "ecommerce" || item.grupo === "marketplaces"));
        if (ativos.length) {
            return ativos;
        }
        return ["loja-integrada", "shopee", "mercado-livre"].map((id) => catalogoPorId(id)).filter(Boolean);
    }, []);
    const canalReceberInfo = catalogoPorId(canalReceber) || canaisReceber[0] || null;
    const receberMarketplace = canalReceberInfo?.grupo === "marketplaces";

    function seguirReceber() {
        const id = canalReceberInfo?.id || canalReceber;
        setReceberAberto(false);
        if (receberMarketplace) {
            navigate(ROTAS.PRECOS_ANUNCIO);
            return;
        }
        if (id) {
            navigate(`/integracoes/${id}`);
        }
    }

    function aceitaLista(p) {
        if (situacao === "ativos" && p.ativo === false) {
            return false;
        }
        if (situacao === "inativos" && p.ativo !== false) {
            return false;
        }
        if (situacao === "excluidos" && !p.excluido) {
            return false;
        }
        if (situacao !== "excluidos" && p.excluido) {
            return false;
        }
        if (!passaFiltroEstoque(p, filtroEstoque)) {
            return false;
        }
        if (soPromocao && !emPromocao(p)) {
            return false;
        }
        if (soFiscal && String(p.ncm || "").trim() && String(p.cest || "").trim()) {
            return false;
        }
        if (!passaFiltroMarca(p, filtros.marca, params.get("marcaId"))) {
            return false;
        }
        if (filtros.grupo && !(p.grupo || "").toLowerCase().includes(filtros.grupo.toLowerCase())) {
            return false;
        }
        if (filtros.localizacao && !produtoNaLocalizacao(p, filtros.localizacao)) {
            return false;
        }
        if (filtros.noEcommerce === "__sem__" && !semIntegracao(p)) {
            return false;
        }
        if (filtros.noEcommerce && filtros.noEcommerce !== "__sem__" && !noCanal(p, filtros.noEcommerce)) {
            return false;
        }
        if (filtros.foraEcommerce && noCanal(p, filtros.foraEcommerce)) {
            return false;
        }
        if (filtros.semNcm && String(p.ncm || "").replace(/\D/g, "")) {
            return false;
        }
        if (!filtros.semNcm && filtros.ncm) {
            const digitos = String(filtros.ncm).replace(/\D/g, "");
            if (digitos && !String(p.ncm || "").replace(/\D/g, "").includes(digitos)) {
                return false;
            }
        }
        if (filtros.tag === "__nenhuma__" && (p.tags || []).length) {
            return false;
        }
        if (filtros.tag && filtros.tag !== "__nenhuma__" && !(p.tags || []).some((tag) => String(tag).toLowerCase() === filtros.tag.toLowerCase())) {
            return false;
        }
        if (filtros.atualizadoDe) {
            const limite = new Date(`${filtros.atualizadoDe}T00:00:00`).getTime();
            if (Number.isFinite(limite) && instanteProduto(p, "atualizacao") < limite) {
                return false;
            }
        }
        if (!passaFornecedor(p, filtros.fornecedor)) {
            return false;
        }
        return true;
    }

    const visiveis = useMemo(() => {
        const termo = busca.toLowerCase().trim();
        const origem = situacao === "excluidos" ? excluidos : produtos;
        const universo = origem.filter(aceitaLista);
        let itens = tipo === "contem"
            ? kitsQueContemSku(universo, busca)
            : universo.filter((p) => {
                if (tipo !== "todos" && p.tipo !== tipo) {
                    return false;
                }
                if (!casaBusca(p, termo, refino)) {
                    return false;
                }
                return true;
            });
        itens = [...itens].sort((a, b) => {
            if (ordem === "recentes" || ordem === "atualizacao") {
                const cmpData = instanteProduto(a, ordem) - instanteProduto(b, ordem);
                return dir === "desc" ? -cmpData : cmpData;
            }
            const campo = ordem === "nome" ? "nome" : ordem;
            const va = campo === "integracoes"
                ? canaisProduto(a).map((canal) => canal.nome).join(", ")
                : (a[campo] ?? a.nome ?? "");
            const vb = campo === "integracoes"
                ? canaisProduto(b).map((canal) => canal.nome).join(", ")
                : (b[campo] ?? b.nome ?? "");
            const na = Number(va);
            const nb = Number(vb);
            let cmp;
            if (Number.isFinite(na) && Number.isFinite(nb) && String(va) !== "" && COLUNAS_NUMERICAS.has(campo)) {
                cmp = na - nb;
            } else {
                cmp = String(va).localeCompare(String(vb), "pt-BR", { numeric: true, sensitivity: "base" });
            }
            return dir === "desc" ? -cmp : cmp;
        });
        return itens;
    }, [produtos, excluidos, busca, refino, tipo, situacao, filtroEstoque, soPromocao, soFiscal, ordem, dir, filtros, params]);

    const contagens = useMemo(() => {
        const termo = busca.toLowerCase().trim();
        const origem = situacao === "excluidos" ? excluidos : produtos;
        const universo = origem.filter(aceitaLista);
        const pesquisados = termo ? universo.filter((p) => casaBusca(p, termo, refino)) : universo;
        const c = { todos: pesquisados.length };
        TIPOS_CADASTRO.forEach((t) => {
            c[t.id] = pesquisados.filter((p) => p.tipo === t.id).length;
        });
        c.contem = kitsQueContemSku(universo, busca).length;
        return c;
    }, [produtos, excluidos, situacao, filtroEstoque, soPromocao, soFiscal, busca, refino, filtros, params]);

    const tagsFiltro = useMemo(() => {
        const nomes = new Set();
        produtos.forEach((produto) => {
            (produto.tags || []).forEach((tag) => {
                const texto = String(tag || "").trim();
                if (texto) {
                    nomes.add(texto);
                }
            });
        });
        return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"));
    }, [produtos]);

    const grupos = useMemo(
        () => [...new Set(produtos.map((p) => p.grupo).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, "pt-BR")),
        [produtos]
    );

    const totalPaginas = Math.max(1, Math.ceil(visiveis.length / porPagina));
    const paginaAtual = Math.min(pagina, totalPaginas);
    const inicio = (paginaAtual - 1) * porPagina;
    const fatia = visiveis.slice(inicio, inicio + porPagina);

    useEffect(() => {
        setPagina(1);
    }, [busca, refino, tipo, situacao, filtroEstoque, soPromocao, ordem, dir, filtros, porPagina]);

    function visivel(id) {
        return colunas.includes(id);
    }

    function ordenar(campo) {
        if (ordem === campo) {
            setDir((d) => (d === "asc" ? "desc" : "asc"));
            return;
        }
        setOrdem(campo);
        setDir("asc");
    }

    function toggleMarca(id) {
        setMarcados((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));
    }

    function marcarPagina(ev) {
        const ids = fatia.map((p) => p.id);
        if (ev.target.checked) {
            setMarcados((atual) => [...new Set([...atual, ...ids])]);
        } else {
            setMarcados((atual) => atual.filter((id) => !ids.includes(id)));
        }
    }

    const rotuloOrdem = ORDENS_PRODUTO.find((item) => item.id === ordem)?.label || "ordenar por";
    const temFiltro = busca || refino || situacao !== "ativos" || (filtroEstoque && filtroEstoque !== "todos") || soPromocao || tipo !== "todos"
        || filtros.marca || params.get("marcaId") || filtros.grupo || filtros.localizacao
        || filtros.noEcommerce || filtros.foraEcommerce || filtros.fornecedor
        || filtros.ncm || filtros.semNcm || filtros.tag || filtros.atualizadoDe;
    const termoBusca = busca.trim();
    const localizacaoBusca = filtros.localizacao.trim()
        || ((!refino || refino === "localizacao") && termoBusca && produtos.some((p) => produtoNaLocalizacao(p, termoBusca))
            ? termoBusca
            : "");

    function limparFiltros() {
        setBusca("");
        setRefino("");
        setSituacao("ativos");
        setFiltroEstoque("todos");
        setSoPromocao(false);
        setTipo("todos");
        setFiltros({ ...FILTRO_PRODUTO_VAZIO });
        setRascunho({ ...FILTRO_PRODUTO_VAZIO });
        setPickerCategoria(false);
        setBuscaCategoria("");
        setCategoriaMarcada("");
        setOrdem("nome");
        setDir("asc");
        setDestaqueId(null);
        setCandidatos([]);
        setSubFiltro(null);
        setAberto(null);
    }

    function focarProdutos(lista, texto) {
        setLeitor(null);
        setCandidatos(lista.map((produto) => ({ produto, score: 1 })));
        if (lista.length === 1) {
            const item = lista[0];
            setBusca(item.sku || item.gtin || item.nome || texto);
            setDestaqueId(item.id);
            setAviso("");
            return;
        }
        setBusca(texto);
        setDestaqueId(null);
        setAviso(`${lista.length} produtos usam o código ${texto}. Escolha o cadastro.`);
    }

    function aplicarCodigo(codigo) {
        const texto = String(codigo || "").trim();
        if (!texto) {
            return;
        }
        const achados = acharPorCodigo(produtos, texto);
        if (!achados.length) {
            setLeitor(null);
            setCandidatos([]);
            setDestaqueId(null);
            setBusca(texto);
            setAviso(`Nenhum produto com o código ${texto}. A busca ficou com esse valor para incluir o cadastro.`);
            return;
        }
        focarProdutos(achados, texto);
    }

    function aplicarFoto({ ranking, totalFotos }) {
        setLeitor(null);
        if (!ranking?.length) {
            setCandidatos([]);
            setAviso(totalFotos
                ? "Não reconheci o produto entre as fotos do cadastro. Tente o código de barras ou uma foto mais parecida com a cadastrada."
                : "Nenhum produto tem foto no cadastro. O reconhecimento visual compara com essas imagens. Cadastre uma foto ou leia o código de barras.");
            return;
        }
        const [primeiro, segundo] = ranking;
        setCandidatos(ranking);
        if (primeiro.score >= 0.84 && (!segundo || primeiro.score - segundo.score >= 0.06)) {
            setBusca(primeiro.produto.sku || primeiro.produto.nome || "");
            setDestaqueId(primeiro.produto.id);
            setAviso(`Parece ${primeiro.produto.nome} (${Math.round(primeiro.score * 100)}% de semelhança). Confira na lista.`);
            return;
        }
        setDestaqueId(null);
        setAviso("Encontrei produtos parecidos com a foto. Escolha o cadastro certo.");
    }

    async function persistir(dados, editando) {
        const payload = {
            ...editando,
            ...dados,
            preco: Number(dados.preco || 0),
            precoPromocional: Number(dados.precoPromocional || 0),
            descontoPercentual: Number(dados.descontoPercentual || 0),
            custo: Number(dados.custo || 0),
            estoque: Number(dados.estoque || 0),
            tipoCadastro: dados.tipo && dados.tipo !== "contem" ? dados.tipo : (editando?.tipoCadastro || ""),
            componentes: dados.componentes || editando?.componentes || []
        };
        const salvo = editando?.id
            ? await atualizarProduto(editando.id, payload)
            : await salvarProduto(payload);
        let item = normalizar({ ...payload, ...salvo }, "api");
        try {
            for (const arquivo of dados.arquivosFoto || []) {
                await enviarMidiaProduto(item.id, "FOTO", arquivo);
            }
            for (const arquivo of dados.arquivosVideo || []) {
                await enviarMidiaProduto(item.id, "VIDEO", arquivo);
            }
            if (String(dados.urlVideo || "").trim()) {
                await enviarUrlVideo(item.id, dados.urlVideo.trim());
            }
            const canais = dados.canaisPublicar || [];
            const temMidia = (dados.arquivosFoto || []).length
                || (dados.arquivosVideo || []).length
                || String(dados.urlVideo || "").trim()
                || (item.fotos || []).length
                || (item.videos || []).length;
            if (canais.length && temMidia) {
                await publicarAnunciosProduto(item.id, canais);
            }
            if (item.id) {
                item = normalizar(await buscarProduto(item.id), "api");
            }
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || erro.message || "Não foi possível enviar a mídia aos marketplaces.");
        }
        setProdutos((atual) => {
            const idx = atual.findIndex((p) => String(p.id) === String(item.id));
            if (idx >= 0) {
                return atual.map((p, i) => (i === idx ? item : p));
            }
            return [item, ...atual];
        });
        return item;
    }

    async function excluirLote() {
        if (!marcados.length) {
            return;
        }
        if (!window.confirm(`Excluir ${marcados.length} produto(s)?`)) {
            return;
        }
        const alvos = produtos.filter((p) => marcados.includes(p.id));
        await Promise.all(alvos.map((p) => excluirProduto(p.id).catch(() => null)));
        setProdutos((atual) => atual.filter((p) => !marcados.includes(p.id)));
        setMarcados([]);
        setAberto(null);
    }

    function selecionados() {
        return produtos.filter((p) => marcados.includes(p.id));
    }

    function abrirHistoricoCustos() {
        historicoCancelado.current = false;
        setHistoricoProgresso(null);
        setAberto(null);
        setHistoricoCustos("confirma");
    }

    function fecharHistoricoCustos() {
        historicoCancelado.current = true;
        setOcupadoLote(false);
        setHistoricoCustos(null);
    }

    async function confirmarHistoricoCustos() {
        const alvos = visiveis.filter((produto) => Number(produto.custo) > 0 && !Number(produto.custoMedio));
        historicoCancelado.current = false;
        setOcupadoLote(true);
        setHistoricoProgresso({ feito: 0, total: alvos.length, ok: 0, falhas: 0 });
        fecharAvisos();
        const silencio = { aviso: false, timeout: 20000, headers: { "X-Silencioso": "1" } };
        let feitos = 0;
        let gravados = 0;
        let falhas = 0;
        try {
            for (let inicio = 0; inicio < alvos.length; inicio += 4) {
                if (historicoCancelado.current) {
                    return;
                }
                const fatia = alvos.slice(inicio, inicio + 4);
                const salvos = await Promise.all(fatia.map(async (produto) => {
                    try {
                        const salvo = await atualizarProduto(produto.id, { ...produto, custoMedio: produto.custo }, silencio);
                        return normalizar({ ...produto, ...salvo, custoMedio: produto.custo }, "api");
                    } catch {
                        return null;
                    }
                }));
                const mapa = new Map();
                salvos.forEach((item) => {
                    if (item) {
                        mapa.set(String(item.id), item);
                        gravados += 1;
                    } else {
                        falhas += 1;
                    }
                });
                if (mapa.size) {
                    setProdutos((atual) => atual.map((produto) => mapa.get(String(produto.id)) || produto));
                }
                feitos += fatia.length;
                setHistoricoProgresso({ feito: feitos, total: alvos.length, ok: gravados, falhas });
            }
            if (!historicoCancelado.current) {
                setHistoricoProgresso({ feito: alvos.length, total: alvos.length, ok: gravados, falhas });
                setHistoricoCustos("ok");
            }
        } finally {
            setOcupadoLote(false);
            fecharAvisos();
        }
    }

    function consultarSugestaoNcm() {
        setAberto(null);
        setSugestorAberto(true);
    }

    function registrarLoteNcm(preenchidos) {
        const lote = { preenchidos, em: new Date().toISOString() };
        setUltimoNcm(lote);
        gravarLoteNcm(lote);
        setSugestorAberto(true);
    }

    function atualizarLojaParcial(produto, modo) {
        const lista = produtosLoja();
        const idx = lista.findIndex((item) => String(item.id) === String(produto.id) || (produto.sku && item.sku === produto.sku));
        if (idx < 0) {
            upsertProdutoLoja(produto);
            return;
        }
        const patch = {};
        if (modo === "precos") {
            patch.preco = Number(produto.preco) || 0;
            patch.precoPromocional = Number(produto.precoPromocional) || 0;
            patch.descontoPercentual = Number(produto.descontoPercentual) || 0;
            patch.custo = Number(produto.custo) || 0;
        }
        if (modo === "estoque") {
            patch.estoque = Number(produto.estoque) || 0;
        }
        if (modo === "fiscal") {
            patch.ncm = produto.ncm || "";
            patch.cest = produto.cest || "";
        }
        definirProdutosLoja(lista.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
    }

    async function enviarEcommerce(modo = "tudo", lista) {
        const alvos = Array.isArray(lista) ? lista : selecionados();
        if (!alvos.length || ocupadoLote) {
            return;
        }
        setOcupadoLote(true);
        try {
            if (modo === "tudo") {
                alvos.forEach((produto) => upsertProdutoLoja(produto));
                const canais = canaisAutoPublicar();
                if (canais.length) {
                    await Promise.all(alvos.map((produto) => publicarAnunciosProduto(produto.id, canais).catch(() => null)));
                }
            } else {
                alvos.forEach((produto) => atualizarLojaParcial(produto, modo));
            }
            const destino = {
                tudo: "o e-commerce",
                precos: "os preços ao e-commerce",
                estoque: "o estoque ao e-commerce",
                fiscal: "os dados fiscais ao e-commerce"
            }[modo];
            setAviso(`${alvos.length} ${alvos.length === 1 ? "produto enviado" : "produtos enviados"} para ${destino}.`);
            setAberto(null);
        } finally {
            setOcupadoLote(false);
        }
    }

    async function aplicarLote(montar) {
        const alvos = selecionados();
        if (!alvos.length || ocupadoLote) {
            return [];
        }
        setOcupadoLote(true);
        try {
            const salvos = await Promise.all(alvos.map(async (produto) => {
                const proximo = montar(produto);
                if (!proximo) {
                    return produto;
                }
                try {
                    const salvo = await atualizarProduto(produto.id, proximo);
                    return normalizar({ ...proximo, ...salvo }, "api");
                } catch {
                    return null;
                }
            }));
            const ok = salvos.filter(Boolean);
            setProdutos((atual) => atual.map((produto) => {
                const novo = ok.find((item) => String(item.id) === String(produto.id));
                return novo || produto;
            }));
            setAberto(null);
            return ok;
        } finally {
            setOcupadoLote(false);
        }
    }

    async function transformar(tipo, rotulo) {
        const ok = await aplicarLote((produto) => ({
            ...produto,
            tipoCadastro: tipo,
            tipo,
            produtoProducao: tipo === "fabricado"
        }));
        if (ok.length) {
            setAviso(`${ok.length} ${ok.length === 1 ? "produto transformado" : "produtos transformados"} em ${rotulo}.`);
        }
    }

    async function definirSituacao(ativo) {
        const ok = await aplicarLote((produto) => ({ ...produto, ativo }));
        if (ok.length) {
            setAviso(`${ok.length} ${ok.length === 1 ? "produto" : "produtos"} ${ativo ? "ativado" : "inativado"}${ok.length === 1 ? "" : "s"}.`);
        }
    }

    async function salvarTags(texto) {
        const tags = texto.split(/[,;]+/).map((tag) => tag.trim()).filter(Boolean);
        const ok = await aplicarLote((produto) => ({ ...produto, tags }));
        setTagsAbertas(false);
        if (ok.length) {
            setAviso(tags.length
                ? `Tags atualizadas em ${ok.length} ${ok.length === 1 ? "produto" : "produtos"}.`
                : `Tags removidas de ${ok.length} ${ok.length === 1 ? "produto" : "produtos"}.`);
        }
    }

    async function sugerirNcm() {
        let sugeridos = 0;
        let preenchidos = 0;
        let sem = 0;
        const ok = await aplicarLote((produto) => {
            if (String(produto.ncm || "").trim()) {
                preenchidos += 1;
                return null;
            }
            const ncm = sugerirNcmDe(produto);
            if (!ncm) {
                sem += 1;
                return null;
            }
            sugeridos += 1;
            return { ...produto, ncm };
        });
        if (!ok.length && !preenchidos && !sem) {
            return;
        }
        registrarLoteNcm(sugeridos);
    }

    async function unificarProdutos() {
        const grupo = selecionados();
        if (grupo.length < 2) {
            setAviso("Selecione ao menos dois produtos para unificar.");
            setAberto(null);
            return;
        }
        const principal = grupo[0];
        const resto = grupo.slice(1);
        if (!window.confirm(`Unificar ${grupo.length} produtos em "${principal.nome}"? O estoque será somado e os demais cadastros serão excluídos.`)) {
            return;
        }
        const estoque = grupo.reduce((soma, produto) => soma + Number(produto.estoque || 0), 0);
        setOcupadoLote(true);
        try {
            const salvo = await atualizarProduto(principal.id, { ...principal, estoque });
            await Promise.all(resto.map((produto) => excluirProduto(produto.id).catch(() => null)));
            const ids = new Set(resto.map((produto) => String(produto.id)));
            setProdutos((atual) => atual
                .filter((produto) => !ids.has(String(produto.id)))
                .map((produto) => (String(produto.id) === String(principal.id) ? normalizar({ ...principal, ...salvo, estoque }, "api") : produto)));
            setMarcados([principal.id]);
            setAberto(null);
            setAviso(`Cadastros unificados em ${principal.nome}.`);
        } finally {
            setOcupadoLote(false);
        }
    }

    function abrirImpressao(lista) {
        const alvos = Array.isArray(lista) ? lista : selecionados();
        setAberto(null);
        if (!alvos.length) {
            setAviso("Nenhum produto para imprimir.");
            return;
        }
        setMenuImpressao(false);
        setImpressao({ itens: alvos, comImagem: true });
    }

    function imprimirRelatorio() {
        if (!impressao?.itens?.length) {
            return;
        }
        setMenuImpressao(false);
        window.print();
    }

    function baixarComposicao(tipo, lista) {
        const { linhas } = exportarComposicao(Array.isArray(lista) ? lista : selecionados(), tipo, produtos);
        if (linhas.length < 2) {
            setAviso(tipo === "kits" ? "Nenhum kit com componentes na lista." : "Nenhum fabricado com estrutura na lista.");
            setAberto(null);
            return;
        }
        const planilha = XLSX.utils.aoa_to_sheet(linhas);
        const livro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(livro, planilha, "Componentes");
        const agora = new Date();
        const parte = (valor) => String(valor).padStart(2, "0");
        const carimbo = `${agora.getFullYear()}-${parte(agora.getMonth() + 1)}-${parte(agora.getDate())}-${parte(agora.getHours())}-${parte(agora.getMinutes())}-${parte(agora.getSeconds())}`;
        const nome = `composicao_fabricados_kits_${carimbo}.xls`;
        XLSX.writeFile(livro, nome, { bookType: "biff8" });
        setAberto(null);
    }

    function enviarEmpresas(enviados) {
        let lista = [];
        try {
            const bruto = JSON.parse(localStorage.getItem("erp-multi-empresas-v1") || "[]");
            lista = Array.isArray(bruto) ? bruto : [];
        } catch {
            lista = [];
        }
        const principal = lista.find((empresa) => empresa.principal) || lista[0];
        const destinos = principal
            ? lista.filter((empresa) => (principal.config?.enviarPara || []).includes(empresa.id))
            : [];
        if (!destinos.length) {
            setAviso("A empresa principal ainda não tem destino de envio. Ajuste em Multi empresas.");
            setAberto(null);
            navigate(ROTAS.MULTI_EMPRESAS);
            return;
        }
        const pacote = {
            em: new Date().toISOString(),
            destinos: destinos.map((empresa) => ({ id: empresa.id, nome: empresa.nome })),
            produtos: (Array.isArray(enviados) ? enviados : selecionados()).map((produto) => ({
                id: produto.id,
                sku: produto.sku,
                gtin: produto.gtin,
                nome: produto.nome,
                preco: produto.preco,
                estoque: produto.estoque,
                ncm: produto.ncm
            }))
        };
        localStorage.setItem("erp-envio-produtos-v1", JSON.stringify(pacote));
        setAviso(`${pacote.produtos.length} produtos preparados para ${destinos.map((empresa) => empresa.nome).join(", ")}.`);
        setAberto(null);
    }

    async function excluirAnexos() {
        const alvos = selecionados();
        if (!alvos.length) {
            return;
        }
        if (!window.confirm(`Excluir fotos e vídeos de ${alvos.length} produto(s)?`)) {
            return;
        }
        setOcupadoLote(true);
        try {
            await Promise.all(alvos.map(async (produto) => {
                const ids = [...(produto.fotos || []), ...(produto.videos || [])].map((item) => item.id).filter(Boolean);
                await Promise.all(ids.map((id) => excluirMidiaProduto(produto.id, id).catch(() => null)));
            }));
            setProdutos((atual) => atual.map((produto) => (
                marcados.includes(produto.id) ? { ...produto, fotos: [], videos: [], imagem: "" } : produto
            )));
            setAviso(`Anexos excluídos de ${alvos.length} ${alvos.length === 1 ? "produto" : "produtos"}.`);
            setAberto(null);
        } finally {
            setOcupadoLote(false);
        }
    }

    async function aplicarMassa(dados) {
        const alvos = dados.alcance === "pesquisa" ? visiveis : selecionados();
        const texto = (valor) => String(valor || "").trim();
        const patch = {};
        const ficha = {};
        if (texto(dados.unidade)) {
            patch.unidade = texto(dados.unidade);
        }
        if (texto(dados.ncm)) {
            patch.ncm = texto(dados.ncm);
        }
        if (texto(dados.cest)) {
            patch.cest = texto(dados.cest);
        }
        if (texto(dados.categoria)) {
            patch.categoria = texto(dados.categoria);
            patch.grupo = texto(dados.categoria);
        }
        if (texto(dados.localizacao)) {
            patch.localizacao = texto(dados.localizacao);
        }
        if (texto(dados.marca)) {
            patch.marca = texto(dados.marca);
            ficha.marca = texto(dados.marca);
            const achada = (dados.marcas || []).find((item) => item.nome.toLocaleLowerCase("pt-BR") === texto(dados.marca).toLocaleLowerCase("pt-BR"));
            if (achada?.id) {
                patch.marcaId = achada.id;
            }
        }
        if (texto(dados.fornecedor)) {
            ficha.fornecedor = texto(dados.fornecedor);
            const achado = (dados.fornecedores || []).find((item) => item.nome.toLocaleLowerCase("pt-BR") === texto(dados.fornecedor).toLocaleLowerCase("pt-BR"));
            if (achado?.id) {
                patch.fornecedorId = achado.id;
            }
        }
        ["origem", "garantia", "linha", "localFiscal", "volumes", "markup", "vender"].forEach((campo) => {
            if (texto(dados[campo])) {
                ficha[campo] = texto(dados[campo]);
            }
        });
        if (!Object.keys(patch).length && !Object.keys(ficha).length) {
            setAviso("Preencha ao menos um campo para alterar os produtos selecionados.");
            return;
        }
        setOcupadoLote(true);
        try {
            const salvos = await Promise.all(alvos.map(async (produto) => {
                const proximo = {
                    ...produto,
                    ...patch,
                    ficha: { ...(produto.ficha || {}), ...ficha }
                };
                try {
                    const salvo = await atualizarProduto(produto.id, proximo);
                    return normalizar({ ...proximo, ...salvo, ficha: proximo.ficha, marca: proximo.marca || produto.marca }, "api");
                } catch {
                    return null;
                }
            }));
            const ok = salvos.filter(Boolean);
            setProdutos((atual) => atual.map((produto) => {
                const novo = ok.find((item) => String(item.id) === String(produto.id));
                return novo || produto;
            }));
            setMassaAberta(false);
            setAberto(null);
            setAviso(`${ok.length} de ${alvos.length} ${alvos.length === 1 ? "produto atualizado" : "produtos atualizados"}.`);
        } finally {
            setOcupadoLote(false);
        }
    }

    async function aplicarCestLote({ ncm, cest, soVazio }) {
        if (cest.length !== 7) {
            setAviso("Informe o CEST com 7 dígitos. Exemplo: 01.003.00.");
            return;
        }
        if (ncm.length !== 8) {
            setAviso("Informe o NCM com 8 dígitos. Exemplo: 1001.10.10.");
            return;
        }
        let alvos = produtos.filter((produto) => String(produto.ncm || "").replace(/\D/g, "") === ncm);
        if (soVazio) {
            alvos = alvos.filter((produto) => !String(produto.cest || "").replace(/\D/g, ""));
        }
        if (!alvos.length) {
            setAviso(soVazio
                ? "Nenhum produto com esse NCM está com o CEST vazio."
                : "Nenhum produto encontrado com esse NCM.");
            return;
        }
        setOcupadoLote(true);
        try {
            const salvos = await Promise.all(alvos.map(async (produto) => {
                const proximo = { ...produto, cest };
                try {
                    const salvo = await atualizarProduto(produto.id, proximo);
                    return normalizar({ ...proximo, ...salvo, cest }, "api");
                } catch {
                    return null;
                }
            }));
            const ok = salvos.filter(Boolean);
            setProdutos((atual) => atual.map((produto) => {
                const novo = ok.find((item) => String(item.id) === String(produto.id));
                return novo || produto;
            }));
            setCestLoteAberto(false);
            setAviso(`CEST atualizado em ${ok.length} de ${alvos.length} ${alvos.length === 1 ? "produto" : "produtos"}.`);
        } finally {
            setOcupadoLote(false);
        }
    }

    if (loading) {
        return (
            <div className="produtos-loading">
                <div className="produtos-spinner" />
                <span>Carregando produtos...</span>
            </div>
        );
    }

    if (modal && modo === "view" && modal.id) {
        return (
            <ProdutoView
                key={`view-${modal.id}`}
                produto={modal}
                catalogo={produtos}
                marcas={marcasLista}
                grupos={grupos}
                onFechar={fecharCadastro}
                onEditar={() => abrirCadastro(modal)}
                onClonar={clonarProduto}
                onAbrir={abrirVisao}
                onPublicar={publicarProduto}
                onSalvar={salvarVisao}
                onEnviarFoto={enviarFotoVisao}
                onAbrir={abrirVisao}
            />
        );
    }

    if (modal) {
        return (
            <ProdutoForm
                key={modal.id || "novo"}
                produto={modal?.id || modal?.nome ? modal : null}
                catalogo={produtos}
                marcas={marcasLista}
                grupos={grupos}
                onAbrir={(item) => abrirCadastro(item)}
                onFechar={fecharCadastro}
                onSalvar={async (dados) => {
                    const item = await persistir(dados, modal.id ? modal : null);
                    if (item) {
                        abrirVisao(item);
                    }
                }}
            />
        );
    }

    function campoColuna(id) {
        if (id === "descricao") {
            return "nome";
        }
        if (id === "estoqueFisico" || id === "estoqueDisponivel") {
            return "estoque";
        }
        if (id === "situacao") {
            return "ativo";
        }
        if (id === "desconto") {
            return "descontoPercentual";
        }
        return id;
    }

    const produtoMenu = menuLinha == null
        ? null
        : produtos.find((item) => String(item.id) === String(menuLinha)) || null;

    function miniatura(produto, foto) {
        return (
            <button type="button" className="prd-foto-abrir" onClick={() => abrirCadastro(produto)} aria-label={produto.nome || "Abrir produto"}>
                <span className="prd-foto" style={{ background: foto.bg }}>
                    {foto.img ? <img src={foto.img} alt="" /> : foto.emoji}
                </span>
            </button>
        );
    }

    function menuLinhaBotao(produto) {
        const aberto = String(menuLinha) === String(produto.id);
        return (
            <div className="ctt-row-menu">
                <button
                    type="button"
                    className={aberto ? "is-on" : ""}
                    onClick={(evento) => abrirMenuLinha(evento, produto.id)}
                    aria-label={`Ações de ${produto.nome || "produto"}`}
                    aria-expanded={aberto}
                >
                    <MoreVertical size={16} />
                </button>
            </div>
        );
    }

    return (
        <div className="prd-page ctt-page ctt-loja" ref={raiz}>
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/contatos#/">Cadastros</Link>
                <span>›</span>
                <Link to="/produtos#list" aria-current="page">Produtos</Link>
            </nav>

            <div className="ctt-hero">
                <div>
                    <h2>Produtos</h2>
                    <p className="ctt-sub">Cadastre e gerencie o catálogo, estoques e informações comerciais da sua loja.</p>
                    {aviso ? <p className="ctt-sub ctt-ok">{aviso}</p> : null}
                </div>
                <div className="ctt-acoes">
                    <div className="ctt-drop">
                        <button type="button" className="ctt-btn-incluir" onClick={() => abrirCadastro(null)}>
                            <Plus size={16} />
                            Incluir produto
                        </button>
                        <button
                            type="button"
                            className={`ctt-btn-incluir-mais${aberto === "mais" ? " is-on" : ""}`}
                            aria-label="Mais ações de produto"
                            onClick={() => setAberto(aberto === "mais" ? null : "mais")}
                        >
                            <ChevronDown size={16} />
                        </button>
                        {aberto === "mais" ? (
                            <div className="ctt-menu ctt-menu-mais prd-menu-catalogo">
                                <button type="button" onClick={() => { setReceberAberto(true); setAberto(null); }}>
                                    <Download size={15} />
                                    receber produtos do e-commerce
                                </button>
                                <hr />
                                <button type="button" onClick={() => abrirImpressao(visiveis)}>
                                    <Printer size={15} />
                                    imprimir relatório
                                </button>
                                <button type="button" onClick={abrirHistoricoCustos}>
                                    <History size={15} />
                                    iniciar histórico de custos
                                </button>
                                <button type="button" onClick={() => { navigate(ROTAS.REAJUSTE_PRECOS); setAberto(null); }}>
                                    <DollarSign size={15} />
                                    reajustar preço dos produtos
                                </button>
                                <button type="button" onClick={() => { setCestLoteAberto(true); setAberto(null); }}>
                                    <PenLine size={15} />
                                    editar CEST dos produtos em lote
                                </button>
                                <button type="button" onClick={() => { navigate(ROTAS.PROBLEMAS_FISCAIS); setAberto(null); }}>
                                    <FileText size={15} />
                                    produtos com problemas fiscais
                                </button>
                                <button type="button" onClick={() => { navigate(ROTAS.PRECOS_ANUNCIO); setAberto(null); }}>
                                    <DollarSign size={15} />
                                    gerenciar preços dos anúncios
                                </button>
                                <button type="button" onClick={consultarSugestaoNcm}>
                                    <Sparkles size={15} />
                                    consultar último lote de sugestão de ncm
                                </button>
                                <hr />
                                <button type="button" onClick={() => { exportarCsv(visiveis); setAberto(null); }}>
                                    <Download size={15} />
                                    exportar produtos para planilha
                                </button>
                                <button type="button" disabled={importando} onClick={() => { xlsRef.current?.click(); setAberto(null); }}>
                                    <Upload size={15} />
                                    {importando ? "Importando planilha…" : "importar produtos de uma planilha"}
                                </button>
                                <button type="button" onClick={() => baixarComposicao("kits", produtos)}>
                                    <Boxes size={15} />
                                    exportar composição de kits para planilha
                                </button>
                                <button type="button" disabled={importando} onClick={() => { kitsRef.current?.click(); setAberto(null); }}>
                                    <Upload size={15} />
                                    importar composição de kits de uma planilha
                                </button>
                                <button type="button" onClick={() => baixarComposicao("fabricado", produtos)}>
                                    <Factory size={15} />
                                    exportar estrutura de fabricados para planilha
                                </button>
                                <button type="button" disabled={importando} onClick={() => { fabRef.current?.click(); setAberto(null); }}>
                                    <Upload size={15} />
                                    importar estrutura de fabricados de uma planilha
                                </button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
            <input
                ref={xmlRef}
                type="file"
                accept=".xml,text/xml,application/xml"
                hidden
                onChange={(e) => importarXml(e.target.files?.[0])}
            />
            <input
                ref={xlsRef}
                type="file"
                accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                multiple
                hidden
                title="Pode selecionar várias planilhas. O Olist exporta de 500 em 500."
                onChange={(e) => importarExcel(e.target.files)}
            />
            <input
                ref={kitsRef}
                type="file"
                accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                multiple
                hidden
                title="Pode selecionar várias planilhas. O Olist exporta a composição em lotes."
                onChange={(e) => importarKits(e.target.files, "kits")}
            />
            <input
                ref={fabRef}
                type="file"
                accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                multiple
                hidden
                title="Pode selecionar várias planilhas. O Olist exporta a composição em lotes."
                onChange={(e) => importarKits(e.target.files, "fabricado")}
            />

            <div className="ctt-toolbar">
                <div className="ctt-busca-linha">
                    <label className="fer-search ctt-busca">
                        <input
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Escape") {
                                    setBusca("");
                                    return;
                                }
                                if (e.key !== "Enter") {
                                    return;
                                }
                                const texto = busca.trim();
                                const achados = acharPorCodigo(produtos, texto);
                                const digitos = texto.replace(/\D/g, "");
                                if (achados.length || digitos.length >= 8) {
                                    e.preventDefault();
                                    aplicarCodigo(texto);
                                }
                            }}
                            placeholder={PLACEHOLDERS[refino] || PLACEHOLDERS[""]}
                            aria-label="Pesquisar produtos"
                            autoComplete="off"
                            spellCheck={false}
                        />
                        {busca ? (
                            <button type="button" className="ctt-busca-limpar" onClick={() => setBusca("")} aria-label="Limpar busca">
                                <X size={14} />
                            </button>
                        ) : null}
                        <Search size={16} />
                    </label>
                    <div className="prd-scan-acoes">
                        <button type="button" className="prd-btn" onClick={() => setLeitor("codigo")}>
                            <ScanLine size={16} />
                            Ler código
                        </button>
                        <button type="button" className="prd-btn" onClick={() => setLeitor("foto")}>
                            <Camera size={16} />
                            Reconhecer foto
                        </button>
                    </div>
                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`ctt-refinar${refino || aberto === "refino" ? " is-on" : ""}`}
                            aria-label="Refinar busca"
                            onClick={() => setAberto(aberto === "refino" ? null : "refino")}
                        >
                            <SlidersHorizontal size={16} />
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "refino" ? (
                            <div className="ctt-menu ctt-menu-refino">
                                <p>Refinar busca</p>
                                {REFINOS.map((opcao) => (
                                    <button
                                        key={opcao.id || "nao"}
                                        type="button"
                                        className={refino === opcao.id ? "is-sel" : ""}
                                        onClick={() => { setRefino(opcao.id); setAberto(null); }}
                                    >
                                        {opcao.label}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                    <div className="ctt-chips">
                        <div className="ctt-drop">
                            <button
                                type="button"
                                className="ctt-filtros-btn"
                                onClick={() => {
                                    const abrindo = aberto !== "filtros";
                                    setRascunho(filtros);
                                    setRascunhoColunas(colunas);
                                    setSubFiltro(abrindo ? "ordem" : null);
                                    setAberto(abrindo ? "filtros" : null);
                                }}
                            >
                                <Filter size={16} />
                                Filtros
                            </button>
                            {aberto === "filtros" ? (
                                <div className="ctt-filtros-bg" onClick={() => setAberto(null)}>
                                    <div className="ctt-menu ctt-menu-form ctt-filtros-painel" onClick={(evento) => evento.stopPropagation()}>
                                        <header className="ctt-filtros-topo">
                                            <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                            <h3>Filtros</h3>
                                            <button type="button" className="ctt-filtros-fechar" onClick={() => setAberto(null)}>
                                                fechar
                                                <X size={14} />
                                            </button>
                                        </header>
                                        <div className="ctt-chips">
                                            <button type="button" className={`ctt-chip${subFiltro === "ordem" ? " is-on" : ""}`} onClick={() => setSubFiltro("ordem")}>
                                                <ArrowDownUp size={14} />
                                                {rotuloOrdem}
                                            </button>
                                            <button type="button" className={`ctt-chip${subFiltro === "situacao" ? " is-on" : ""}`} onClick={() => setSubFiltro("situacao")}>
                                                <Tag size={14} />
                                                por situação
                                            </button>
                                            <button type="button" className={`ctt-chip${subFiltro === "colunas" ? " is-on" : ""}`} onClick={() => setSubFiltro("colunas")}>
                                                <List size={14} />
                                                informações visíveis
                                            </button>
                                        </div>
                                        <div className="ctt-filtros-corpo">
                                            <div className="ctt-filtros-card">
                                                {subFiltro === "ordem" ? (
                                                    <>
                                                        <p className="ctt-filtros-titulo">Ordenar por</p>
                                                        <div className="ctt-pills">
                                                            {ORDENS_PRODUTO.map((item) => (
                                                                <button
                                                                    key={item.id}
                                                                    type="button"
                                                                    className={ordem === item.id ? "is-on" : ""}
                                                                    onClick={() => {
                                                                        setOrdem(item.id);
                                                                        setDir(item.id === "recentes" || item.id === "atualizacao" ? "desc" : "asc");
                                                                    }}
                                                                >
                                                                    {item.label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </>
                                                ) : null}
                                                {subFiltro === "situacao" ? (
                                                    <>
                                                        <p className="ctt-filtros-titulo">Situação</p>
                                                        <div className="ctt-pills">
                                                            {SITUACOES_PRODUTO.map((item) => (
                                                                <button
                                                                    key={item.id}
                                                                    type="button"
                                                                    className={situacao === item.id ? "is-on" : ""}
                                                                    onClick={() => {
                                                                        setSituacao(item.id);
                                                                        if (item.id === "excluidos") {
                                                                            carregarExcluidos();
                                                                        }
                                                                    }}
                                                                >
                                                                    {item.label}
                                                                </button>
                                                            ))}
                                                            <button type="button" className={soPromocao ? "is-on" : ""} onClick={() => setSoPromocao((atual) => !atual)}>em promoção</button>
                                                        </div>
                                                        <p className="ctt-filtros-titulo">Estoque</p>
                                                        <div className="ctt-pills">
                                                            {[["todos", "todos"], ["disponivel", "com estoque"], ["sem", "sem estoque"], ["negativo", "estoque negativo"]].map(([id, nome]) => (
                                                                <button
                                                                    key={id}
                                                                    type="button"
                                                                    className={filtroEstoque === id ? "is-on" : ""}
                                                                    onClick={() => setFiltroEstoque(id)}
                                                                >
                                                                    {nome}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </>
                                                ) : null}
                                                {subFiltro === "colunas" ? (
                                                    <div className="ctt-cols-painel is-no-filtro">
                                                        <div className="ctt-filtros-cabeca">
                                                            <span className="ctt-filtros-marca" aria-hidden="true"><Eye size={18} /></span>
                                                            <div>
                                                                <strong>Informações visíveis</strong>
                                                                <p>Selecione abaixo quais informações deseja que estejam visíveis.</p>
                                                            </div>
                                                        </div>
                                                        <div className="ctt-cols-grade">
                                                            <span>
                                                                <input
                                                                    type="checkbox"
                                                                    aria-label="Marcar todas as colunas"
                                                                    checked={COLUNAS.filter((c) => !c.fixa).every((c) => rascunhoColunas.includes(c.id))}
                                                                    onChange={(e) => setRascunhoColunas(e.target.checked ? COLUNAS.map((c) => c.id) : COLUNAS.filter((c) => c.fixa).map((c) => c.id))}
                                                                />
                                                                Colunas
                                                            </span>
                                                            <span>Mostrar</span>
                                                        </div>
                                                        <ul>
                                                            {COLUNAS.map((c) => {
                                                                const ligada = c.fixa || rascunhoColunas.includes(c.id);
                                                                const Icone = c.icone;
                                                                return (
                                                                    <li key={c.id}>
                                                                        <span className="ctt-col-nome">
                                                                            <span className="ctt-col-ico" aria-hidden="true"><Icone size={15} /></span>
                                                                            {c.label}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            className={`ctt-switch${ligada ? " is-on" : ""}`}
                                                                            role="switch"
                                                                            aria-checked={ligada}
                                                                            aria-label={c.label}
                                                                            disabled={c.fixa}
                                                                            onClick={() => {
                                                                                if (c.fixa) {
                                                                                    return;
                                                                                }
                                                                                setRascunhoColunas((atual) => (
                                                                                    ligada ? atual.filter((id) => id !== c.id) : [...atual, c.id]
                                                                                ));
                                                                            }}
                                                                        >
                                                                            <i />
                                                                        </button>
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                        <div className="ctt-filtros-acoes">
                                                            <button
                                                                type="button"
                                                                className="ctt-aplicar"
                                                                onClick={() => {
                                                                    const next = COLUNAS.map((c) => c.id).filter((id) => id === "descricao" || rascunhoColunas.includes(id));
                                                                    setColunas(next);
                                                                    localStorage.setItem(COLUNAS_KEY, JSON.stringify(next));
                                                                }}
                                                            >
                                                                <Check size={15} />
                                                                aplicar
                                                            </button>
                                                            <button type="button" className="ctt-filtros-cancelar" onClick={() => setRascunhoColunas(colunas)}>
                                                                cancelar
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </div>
                                            <div className="ctt-filtros-card">
                                                <div className="ctt-filtros-cabeca">
                                                    <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                                    <div>
                                                        <strong>Filtros de pesquisa</strong>
                                                        <p>Utilize os filtros ao lado para refinar a listagem de produtos.</p>
                                                    </div>
                                                </div>
                                                <label>
                                                    Que estão no e-commerce
                                                    <span className="ctt-campo-ico">
                                                        <ShoppingCart size={16} />
                                                        <select
                                                            value={rascunho.noEcommerce}
                                                            onChange={(e) => setRascunho((a) => ({ ...a, noEcommerce: e.target.value }))}
                                                        >
                                                            <option value="">Selecione</option>
                                                            {gruposDeCanal(canaisFiltro).map(([titulo, lista]) => (
                                                                <optgroup key={titulo} label={titulo}>
                                                                    {lista.map((canal) => (
                                                                        <option key={canal.id} value={canal.id}>{canal.nome}</option>
                                                                    ))}
                                                                </optgroup>
                                                            ))}
                                                            <option value="__sem__">Sem integração</option>
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Que não estão no e-commerce
                                                    <span className="ctt-campo-ico">
                                                        <ShoppingCart size={16} />
                                                        <select
                                                            value={rascunho.foraEcommerce}
                                                            onChange={(e) => setRascunho((a) => ({ ...a, foraEcommerce: e.target.value }))}
                                                        >
                                                            <option value="">Selecione</option>
                                                            {gruposDeCanal(canaisFiltro).map(([titulo, lista]) => (
                                                                <optgroup key={`fora-${titulo}`} label={titulo}>
                                                                    {lista.map((canal) => (
                                                                        <option key={canal.id} value={canal.id}>{canal.nome}</option>
                                                                    ))}
                                                                </optgroup>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Categoria
                                                    <span className="ctt-campo-ico">
                                                        <LayoutGrid size={16} />
                                                        <button
                                                            type="button"
                                                            className="prd-cat-abrir"
                                                            onClick={() => {
                                                                setCategoriaMarcada(rascunho.grupo || "");
                                                                setBuscaCategoria("");
                                                                setPickerCategoria(true);
                                                            }}
                                                        >
                                                            {rascunho.grupo || "escolher categoria"}
                                                        </button>
                                                    </span>
                                                </label>
                                                <label>
                                                    Fornecedor
                                                    <span className="ctt-campo-ico">
                                                        <Building2 size={16} />
                                                        <select
                                                            value={rascunho.fornecedor}
                                                            onChange={(e) => setRascunho((a) => ({ ...a, fornecedor: e.target.value }))}
                                                        >
                                                            <option value="">Razão social ou nome fantasia</option>
                                                            {[...new Set([
                                                                ...listaFornecedores,
                                                                ...produtos.map((produto) => String(produto.ficha?.fornecedor || "").trim()).filter(Boolean)
                                                            ])].sort((a, b) => a.localeCompare(b, "pt-BR")).map((nome) => (
                                                                <option key={nome} value={nome}>{nome}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Marca
                                                    <span className="ctt-campo-ico">
                                                        <Tag size={16} />
                                                        <select
                                                            value={rascunho.marca}
                                                            onChange={(e) => setRascunho((a) => ({ ...a, marca: e.target.value }))}
                                                        >
                                                            <option value="">Qualquer marca</option>
                                                            {marcasLista.map((marca) => (
                                                                <option key={marca.id || marca.nome} value={marca.nome}>{marca.nome}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Localização
                                                    <span className="ctt-campo-ico">
                                                        <MapPin size={16} />
                                                        <input
                                                            value={rascunho.localizacao}
                                                            placeholder="Qualquer localização"
                                                            onChange={(e) => setRascunho((a) => ({ ...a, localizacao: e.target.value }))}
                                                        />
                                                    </span>
                                                </label>
                                                <label>
                                                    Buscar por NCM
                                                    <span className="ctt-campo-ico">
                                                        <FileText size={16} />
                                                        <input
                                                            value={rascunho.ncm}
                                                            placeholder="Pesquise pelo NCM"
                                                            inputMode="numeric"
                                                            disabled={rascunho.semNcm}
                                                            onChange={(e) => setRascunho((a) => ({ ...a, ncm: e.target.value }))}
                                                        />
                                                    </span>
                                                </label>
                                                <label className="os-check">
                                                    <input
                                                        type="checkbox"
                                                        checked={rascunho.semNcm}
                                                        onChange={(e) => setRascunho((a) => ({ ...a, semNcm: e.target.checked, ncm: e.target.checked ? "" : a.ncm }))}
                                                    />
                                                    Buscar por produtos sem NCM
                                                </label>
                                                <label>
                                                    Tags de produtos
                                                    <span className="ctt-campo-ico">
                                                        <Tag size={16} />
                                                        <select
                                                            value={rascunho.tag}
                                                            onChange={(e) => setRascunho((a) => ({ ...a, tag: e.target.value }))}
                                                        >
                                                            <option value="">Todas</option>
                                                            <option value="__nenhuma__">Nenhuma</option>
                                                            {tagsFiltro.map((tag) => (
                                                                <option key={tag} value={tag}>{tag}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Produtos atualizados a partir de
                                                    <span className="ctt-campo-ico">
                                                        <CalendarDays size={16} />
                                                        <input
                                                            type="date"
                                                            value={rascunho.atualizadoDe}
                                                            onChange={(e) => setRascunho((a) => ({ ...a, atualizadoDe: e.target.value }))}
                                                        />
                                                    </span>
                                                </label>
                                                <div className="ctt-filtros-acoes">
                                                    <button type="button" className="ctt-aplicar" onClick={() => { setFiltros(rascunho); setSubFiltro(null); setAberto(null); }}>
                                                        <Filter size={14} />
                                                        Aplicar filtros
                                                    </button>
                                                    <button type="button" className="ctt-filtros-limpar" onClick={limparFiltros}>
                                                        <RotateCcw size={15} />
                                                        Limpar filtros
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        {pickerCategoria ? (
                                            <div className="prd-cat-painel">
                                                <header>
                                                    <h3>Categorias</h3>
                                                    <button type="button" onClick={() => setPickerCategoria(false)}>
                                                        fechar
                                                        <X size={14} />
                                                    </button>
                                                </header>
                                                <span className="ctt-campo-ico prd-cat-busca">
                                                    <input
                                                        value={buscaCategoria}
                                                        placeholder="Pesquise pela categoria..."
                                                        onChange={(e) => setBuscaCategoria(e.target.value)}
                                                    />
                                                    <Search size={16} />
                                                </span>
                                                <ul>
                                                    {grupos.filter((nome) => nome.toLowerCase().includes(buscaCategoria.trim().toLowerCase())).map((nome) => (
                                                        <li key={nome}>
                                                            <button
                                                                type="button"
                                                                className={categoriaMarcada === nome ? "is-on" : ""}
                                                                onClick={() => setCategoriaMarcada(nome)}
                                                            >
                                                                <Plus size={14} />
                                                                {nome}
                                                            </button>
                                                        </li>
                                                    ))}
                                                </ul>
                                                <div className="prd-cat-acoes">
                                                    <button
                                                        type="button"
                                                        className="ctt-aplicar"
                                                        disabled={!categoriaMarcada}
                                                        onClick={() => {
                                                            setRascunho((atual) => ({ ...atual, grupo: categoriaMarcada }));
                                                            setPickerCategoria(false);
                                                        }}
                                                    >
                                                        atribuir categoria
                                                    </button>
                                                    <button type="button" className="ctt-filtros-cancelar" onClick={() => setPickerCategoria(false)}>
                                                        cancelar
                                                    </button>
                                                </div>
                                            </div>
                                        ) : null}
                                    </div>
                                </div>
                            ) : null}
                        </div>
                        {temFiltro ? (
                            <button type="button" className="ctt-limpar" onClick={limparFiltros}>
                                <Ban size={14} />
                                limpar filtros
                            </button>
                        ) : null}
                    </div>
                </div>
                <div className="ctt-tabs-linha">
                    <div className="ctt-tabs">
                        {TIPOS.map((t) => {
                            const Icone = t.icon;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    className={`ctt-card${tipo === t.id ? " is-active" : ""}`}
                                    style={{ "--card": t.cor, "--card-bg": t.fundo }}
                                    onClick={() => setTipo(t.id)}
                                >
                                    <span className="ctt-card-ico" aria-hidden="true">
                                        <Icone size={18} />
                                    </span>
                                    <span className="ctt-card-txt">
                                        <strong>{(contagens[t.id] || 0).toLocaleString("pt-BR")}</strong>
                                        <span>{t.label}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {candidatos.length ? (
                <div className="prd-candidatos">
                    <div>
                        <strong>Produtos reconhecidos</strong>
                        <button type="button" onClick={() => setCandidatos([])} aria-label="Fechar sugestões">
                            <X size={14} />
                        </button>
                    </div>
                    <ul>
                        {candidatos.map(({ produto, score }) => {
                            const foto = visualProduto(produto);
                            return (
                                <li key={produto.id}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            abrirCadastro(produto);
                                            setDestaqueId(produto.id);
                                            setBusca(produto.sku || produto.gtin || produto.nome || "");
                                        }}
                                    >
                                        <span className="prd-foto" style={{ background: foto.bg }}>
                                            {foto.img ? <img src={foto.img} alt="" /> : foto.emoji}
                                        </span>
                                        <span>
                                            <strong>{produto.nome || "Sem nome"}</strong>
                                            <small>
                                                {[produto.sku, produto.gtin].filter(Boolean).join(" · ") || "sem código"}
                                                {score < 1 ? ` · ${Math.round(score * 100)}%` : ""}
                                            </small>
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ) : null}

            {localizacaoBusca ? (
                <div className="loc-acoes">
                    <button
                        type="button"
                        className="prd-btn"
                        onClick={() => imprimirProdutosLocalizacao(visiveis, localizacaoBusca)}
                    >
                        <Printer size={15} />
                        imprimir produtos desta localização
                    </button>
                    <button
                        type="button"
                        className="prd-btn"
                        onClick={() => imprimirEtiquetasGondola(visiveis)}
                    >
                        <Printer size={15} />
                        etiquetas de gôndola desta localização
                    </button>
                    <Link className="prd-btn" to={`${ROTAS.INVENTARIO}?localizacao=${encodeURIComponent(localizacaoBusca)}`}>
                        contar no inventário
                    </Link>
                    <Link className="prd-btn" to={`${ROTAS.LOCALIZACOES}?localizacao=${encodeURIComponent(localizacaoBusca)}`}>
                        ver no mapa de prateleiras
                    </Link>
                </div>
            ) : null}

            <div className="prd-scroll">
                <table className="fer-table prd-table">
                    <thead>
                        <tr>
                            <th className="ctt-check">
                                <input
                                    type="checkbox"
                                    checked={fatia.length > 0 && fatia.every((p) => marcados.includes(p.id))}
                                    onChange={marcarPagina}
                                    aria-label="Selecionar página"
                                />
                            </th>
                            {COLUNAS.filter((c) => visivel(c.id)).map((c) => {
                                const campo = campoColuna(c.id);
                                const ativa = ordem === campo;
                                return (
                                    <th key={c.id} className={COLUNAS_NUMERICAS.has(c.id) || c.id === "preco" || c.id === "custo" ? "is-num" : ""}>
                                        <button type="button" onClick={() => ordenar(campo)}>
                                            {c.label}
                                            <span className={ativa ? "is-on" : ""}>{ativa && dir === "desc" ? "▾" : "▴"}</span>
                                        </button>
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {fatia.length === 0 ? (
                            <tr>
                                <td colSpan={1 + colunas.length} className="ctt-vazio">
                                    {tipo === "contem" && !busca.trim()
                                        ? "Digite um SKU ou nome na busca para listar kits e produtos fabricados que o utilizam."
                                        : tipo === "contem"
                                            ? "Nenhum kit ou fabricado contém esse item. Importe a composição em mais ações ou informe os componentes no cadastro."
                                            : "Nenhum produto encontrado. Tente limpar os filtros ou incluir um novo produto."}
                                </td>
                            </tr>
                        ) : fatia.map((produto) => {
                            const foto = visualProduto(produto);
                            return (
                                <tr key={produto.id} className={`${marcados.includes(produto.id) ? "is-sel" : ""} ${String(destaqueId) === String(produto.id) ? "is-hit" : ""}`.trim()}>
                                    <td className="ctt-check">
                                        <input
                                            type="checkbox"
                                            checked={marcados.includes(produto.id)}
                                            onChange={() => toggleMarca(produto.id)}
                                        />
                                    </td>
                                    {visivel("imagem") ? (
                                        <td className={visivel("descricao") ? "" : "ctt-nome-cell"}>
                                            {visivel("descricao") ? null : menuLinhaBotao(produto)}
                                            {miniatura(produto, foto)}
                                        </td>
                                    ) : null}
                                    {visivel("descricao") ? (
                                        <td className="ctt-nome-cell">
                                            {menuLinhaBotao(produto)}
                                            <span className="prd-nome">
                                                {visivel("imagem") ? null : miniatura(produto, foto)}
                                                <button type="button" className="prd-nome-txt" onClick={() => abrirCadastro(produto)}>
                                                <span>
                                                    <strong className="prd-desc">{produto.nome || "Sem nome"}</strong>
                                                    <small className="prd-cat">{produto.grupo || produto.categoria || "Sem categoria"}</small>
                                                    {(produto.videos || []).length ? <small className="prd-video-dot">vídeo no anúncio</small> : null}
                                                    {tipo === "contem" ? (
                                                        <small className="prd-contem">
                                                            {rotuloContem(produto, busca)}
                                                        </small>
                                                    ) : null}
                                                </span>
                                                </button>
                                            </span>
                                        </td>
                                    ) : null}
                                    {visivel("sku") ? <td>{dash(produto.sku)}</td> : null}
                                    {visivel("gtin") ? <td className="prd-mono">{dash(produto.gtin)}</td> : null}
                                    {visivel("unidade") ? <td>{dash(produto.unidade)}</td> : null}
                                    {visivel("ncm") ? <td>{ncmFmt(produto.ncm)}</td> : null}
                                    {visivel("preco") ? (
                                        <td className="is-num">
                                            {emPromocao(produto) ? <span className="prd-preco-de">{moeda(produto.preco)}</span> : null}
                                            {moeda(emPromocao(produto) ? produto.precoPromocional : produto.preco)}
                                            {emPromocao(produto) ? <span className="prd-off">{produto.descontoPercentual}% OFF</span> : null}
                                        </td>
                                    ) : null}
                                    {visivel("custo") ? <td className="is-num">{moeda(produto.custo)}</td> : null}
                                    {visivel("marca") ? (
                                        <td>
                                            {produto.marca ? (
                                                <Link className="prd-link" to={`/marcas?q=${encodeURIComponent(produto.marca)}#list`}>{produto.marca}</Link>
                                            ) : "-"}
                                        </td>
                                    ) : null}
                                    {visivel("codigoFornecedor") ? <td className="prd-mono">{dash(produto.codigoFornecedor)}</td> : null}
                                    {visivel("estoqueFisico") ? (
                                        <td className="is-num">
                                            <Link className={`prd-est is-${situacaoEstoque(produto)}`} to={`${ROTAS.ESTOQUE}?q=${encodeURIComponent(produto.sku || produto.gtin || produto.nome || "")}`}>
                                                {qtd(produto.estoque)}
                                            </Link>
                                        </td>
                                    ) : null}
                                    {visivel("estoqueDisponivel") ? (
                                        <td className="is-num">
                                            <Link className={`prd-est is-${situacaoEstoque(produto)}`} to={`${ROTAS.ESTOQUE}?q=${encodeURIComponent(produto.sku || produto.gtin || produto.nome || "")}`}>
                                                {qtd(produto.estoqueDisponivel)}
                                            </Link>
                                        </td>
                                    ) : null}
                                    {visivel("localizacao") ? (
                                        <td>
                                            {produto.localizacao ? (
                                                <Link className="prd-link" to={`${ROTAS.LOCALIZACOES}?localizacao=${encodeURIComponent(String(produto.localizacao).split(",")[0].trim())}`}>
                                                    {produto.localizacao}
                                                </Link>
                                            ) : "-"}
                                        </td>
                                    ) : null}
                                    {visivel("integracoes") ? (
                                        <td className="prd-int">
                                            {canaisProduto(produto).length ? (
                                                <span className="prd-int-lista">
                                                    {canaisProduto(produto).map((canal) => (
                                                        <em
                                                            key={canal.id}
                                                            title={canal.nome}
                                                            style={{ background: canal.cor, color: canal.tinta, borderColor: canal.cor }}
                                                        >
                                                            {canal.sigla}
                                                        </em>
                                                    ))}
                                                </span>
                                            ) : "—"}
                                        </td>
                                    ) : null}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {produtoMenu && menuPos ? createPortal(
                <div
                    className="ctt-menu is-row is-fixo is-escuro prd-menu-linha"
                    role="menu"
                    style={{
                        top: menuPos.top,
                        bottom: menuPos.bottom,
                        left: menuPos.left,
                        maxHeight: menuPos.maxHeight
                    }}
                >
                    <div className="ctt-menu-cab">
                        <span className="ctt-menu-pontos" aria-hidden="true">
                            <MoreHorizontal size={14} />
                        </span>
                        <strong title={produtoMenu.nome}>{produtoMenu.nome || "Produto"}</strong>
                    </div>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); enviarEcommerce("tudo", [produtoMenu]); }}>
                        <Send size={16} />
                        enviar para o e-commerce
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); enviarEcommerce("precos", [produtoMenu]); }}>
                        <DollarSign size={16} />
                        enviar preços para o e-commerce
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); enviarEcommerce("estoque", [produtoMenu]); }}>
                        <Package size={16} />
                        enviar estoque ao e-commerce
                    </button>
                    <hr />
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); enviarEcommerce("fiscal", [produtoMenu]); }}>
                        <FileText size={16} />
                        enviar dados fiscais para o e-commerce
                    </button>
                    <hr />
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.ESTOQUE}?q=${consultaProduto(produtoMenu)}`); }}>
                        <Boxes size={16} />
                        gerenciar estoque
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.ESTOQUE}?q=${consultaProduto(produtoMenu)}&multi=1`); }}>
                        <Search size={16} />
                        consultar estoque multiempresa
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); imprimirEtiquetasGondola([produtoMenu]); }}>
                        <Tag size={16} />
                        imprimir etiquetas
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.NOTAS_ENTRADA}?q=${consultaProduto(produtoMenu)}#list`); }}>
                        <Mail size={16} />
                        visualizar histórico de compras
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.PEDIDO_VENDA}?q=${consultaProduto(produtoMenu)}#list`); }}>
                        <Mail size={16} />
                        visualizar histórico de vendas
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.AUDITORIA}?entidade=PRODUTO&q=${consultaProduto(produtoMenu)}`); }}>
                        <Eye size={16} />
                        visualizar logs de alteração
                        <em className="prd-menu-novo">Novo</em>
                    </button>
                    <hr />
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.PEDIDO_VENDA}?sku=${consultaProduto(produtoMenu)}#add`); }}>
                        <Mail size={16} />
                        criar um pedido
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); clonarProduto(produtoMenu); }}>
                        <Copy size={16} />
                        clonar produto
                    </button>
                    <button type="button" role="menuitem" onClick={() => abrirTagsProduto(produtoMenu)}>
                        <Tag size={16} />
                        editar tags
                    </button>
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); enviarEmpresas([produtoMenu]); }}>
                        <Building2 size={16} />
                        enviar produto para empresas
                    </button>
                </div>,
                raiz.current || document.body
            ) : null}

            {marcados.length && visiveis.length ? (
                <div className="ctt-lote">
                    <div className="ctt-lote-esq">
                        <span className="ctt-lote-qtd">
                            <strong>{marcados.length.toLocaleString("pt-BR")}</strong>
                            <span>de {visiveis.length.toLocaleString("pt-BR")} itens</span>
                            <button
                                type="button"
                                className="ctt-lote-limpar"
                                aria-label="Limpar seleção"
                                onClick={() => { setMarcados([]); setAberto(null); setMassaAberta(false); }}
                            >
                                <X size={14} />
                            </button>
                        </span>
                        <button type="button" className="ctt-lote-primario" disabled={ocupadoLote} onClick={() => enviarEcommerce("tudo")}>
                            <Send size={15} />
                            enviar para o e-commerce
                        </button>
                        <button type="button" className="ctt-lote-sec" disabled={ocupadoLote} onClick={() => { setMassaAberta(true); setAberto(null); }}>
                            <PenLine size={15} />
                            editar dados em massa
                        </button>
                    </div>
                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`ctt-lote-mais${aberto === "lote" ? " is-on" : ""}`}
                            onClick={() => setAberto(aberto === "lote" ? null : "lote")}
                        >
                            mais ações
                            <ChevronDown size={16} />
                        </button>
                        {aberto === "lote" ? (
                            <div className="ctt-menu ctt-menu-up ctt-menu-lote">
                                <button type="button" onClick={() => enviarEcommerce("tudo")}><Send size={15} /> enviar para o e-commerce</button>
                                <button type="button" onClick={() => enviarEcommerce("precos")}><DollarSign size={15} /> enviar preços para o e-commerce</button>
                                <button type="button" onClick={() => enviarEcommerce("estoque")}><Package size={15} /> enviar estoque ao e-commerce</button>
                                <button type="button" onClick={() => enviarEcommerce("fiscal")}><FileText size={15} /> enviar dados fiscais para o e-commerce</button>
                                <hr />
                                <button type="button" onClick={() => abrirImpressao()}><Printer size={15} /> imprimir relatório</button>
                                <button type="button" onClick={() => { exportarCsv(selecionados()); setAberto(null); }}><FileSpreadsheet size={15} /> exportar produtos para planilha</button>
                                <button type="button" onClick={() => baixarComposicao("kits")}><Boxes size={15} /> exportar composição de kits para planilha</button>
                                <button type="button" onClick={() => baixarComposicao("fabricado")}><Factory size={15} /> exportar estrutura de fabricados para planilha</button>
                                <hr />
                                <button type="button" onClick={() => { setMassaAberta(true); setAberto(null); }}><PenLine size={15} /> editar dados em massa</button>
                                <button type="button" onClick={() => { imprimirEtiquetasGondola(selecionados()); setAberto(null); }}><Tag size={15} /> imprimir etiquetas</button>
                                <button type="button" onClick={() => { setTagsTexto(""); setTagsAbertas(true); setAberto(null); }}><Tag size={15} /> alterar tags</button>
                                <button type="button" onClick={unificarProdutos}><Link2 size={15} /> unificar cadastros</button>
                                <hr />
                                <button type="button" onClick={() => transformar("variacoes", "variações")}><Layers size={15} /> transformar em variações</button>
                                <button type="button" onClick={() => transformar("servicos", "serviços")}><Wrench size={15} /> transformar em serviços</button>
                                <button type="button" onClick={() => transformar("kits", "kits")}><Boxes size={15} /> transformar em kits</button>
                                <hr />
                                <button type="button" onClick={enviarEmpresas}><Building2 size={15} /> enviar produtos para outras empresas</button>
                                <button type="button" onClick={sugerirNcm}><Sparkles size={15} /> sugerir ncm</button>
                                <hr />
                                <button type="button" onClick={() => definirSituacao(true)}><Check size={15} /> ativar produtos</button>
                                <button type="button" onClick={() => definirSituacao(false)}><X size={15} /> inativar produtos</button>
                                <button type="button" onClick={excluirAnexos}><Paperclip size={15} /> excluir anexos dos produtos</button>
                                <button type="button" onClick={excluirLote}><Trash2 size={15} /> excluir produto</button>
                            </div>
                        ) : null}
                    </div>
                </div>
            ) : null}

            {visiveis.length > 0 ? (
                <div className="prd-foot">
                    <span>
                        Mostrando {inicio + 1} a {Math.min(inicio + porPagina, visiveis.length)} de {visiveis.length.toLocaleString("pt-BR")} {tipo === "contem" ? "kits/fabricados" : "produtos"}
                    </span>
                    <div className="prd-foot-nav">
                        <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))} aria-label="Página anterior">
                            <ChevronLeft size={16} />
                        </button>
                        {paginasVisiveis(paginaAtual, totalPaginas).map((p, i) => (
                            p === "…" ? (
                                <span key={`e${i}`}>–</span>
                            ) : (
                                <button
                                    key={p}
                                    type="button"
                                    className={p === paginaAtual ? "is-active" : ""}
                                    onClick={() => setPagina(p)}
                                >
                                    {p}
                                </button>
                            )
                        ))}
                        <button type="button" disabled={paginaAtual >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} aria-label="Próxima página">
                            <ChevronRight size={16} />
                        </button>
                    </div>
                    <label className="erp-pager-size">
                        <select value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))} aria-label="Itens por página">
                            {TAMANHOS.map((n) => (
                                <option key={n} value={n}>{n} por página</option>
                            ))}
                        </select>
                    </label>
                </div>
            ) : null}

            {tagsAbertas ? (
                <div className="ctt-envio-bg" onClick={() => setTagsAbertas(false)}>
                    <form
                        className="prd-massa"
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => {
                            e.preventDefault();
                            salvarTags(tagsTexto);
                        }}
                    >
                        <button type="button" className="ctt-vend-x" aria-label="Fechar" onClick={() => setTagsAbertas(false)}>
                            <X size={16} />
                        </button>
                        <h3>Alterar tags</h3>
                        <p>As tags abaixo substituem as atuais dos {marcados.length} produtos selecionados. Deixe em branco para remover.</p>
                        <label>
                            <span>Tags</span>
                            <input value={tagsTexto} onChange={(e) => setTagsTexto(e.target.value)} placeholder="Separadas por vírgula" />
                        </label>
                        <div className="prd-massa-acoes">
                            <button type="button" className="ctt-cancelar" onClick={() => setTagsAbertas(false)}>Cancelar</button>
                            <button type="submit" className="ctt-aplicar" disabled={ocupadoLote}>{ocupadoLote ? "Salvando…" : "Aplicar"}</button>
                        </div>
                    </form>
                </div>
            ) : null}

            {sugestorAberto ? (
                <div className="prd-ncm" role="dialog" aria-modal="true" aria-labelledby="prd-ncm-titulo">
                    <header className="prd-ncm-topo">
                        <h2 id="prd-ncm-titulo">
                            <Sparkles size={18} />
                            Preenchimento inteligente com Sugestor de NCM
                        </h2>
                        <button type="button" className="prd-ncm-x" onClick={() => setSugestorAberto(false)}>
                            fechar
                            <X size={16} />
                        </button>
                    </header>
                    <p>
                        O Sugestor de NCM é um agente de IA da Olist que usa o nome e o GTIN dos seus produtos para identificar e preencher automaticamente os NCMs ideais.
                    </p>
                    <div className="prd-ncm-card">
                        <span className="prd-ncm-ico" aria-hidden="true"><Sparkles size={18} /></span>
                        <div>
                            <strong>O agente de IA preencheu o NCM de {ultimoNcm?.preenchidos || 0} produtos</strong>
                            <small>
                                {ultimoNcm?.em
                                    ? `Finalizado em ${dataLoteNcm(ultimoNcm.em)}`
                                    : "Nenhum lote finalizado ainda."}
                            </small>
                        </div>
                    </div>
                    <button type="button" className="prd-ncm-voltar" onClick={() => setSugestorAberto(false)}>
                        Voltar para a tela de cadastro de produtos
                    </button>
                </div>
            ) : null}

            {cestLoteAberto ? (
                <EditarCestLote
                    ocupado={ocupadoLote}
                    onFechar={() => setCestLoteAberto(false)}
                    onAplicar={aplicarCestLote}
                />
            ) : null}

            {massaAberta ? (
                <EditarMassa
                    quantidade={marcados.length}
                    total={visiveis.length}
                    ocupado={ocupadoLote}
                    marcas={marcasLista}
                    categorias={grupos}
                    onFechar={() => setMassaAberta(false)}
                    onAplicar={aplicarMassa}
                />
            ) : null}

            <ImportadorMassa
                aberto={importadorMassa}
                ocupado={importando}
                onFechar={() => setImportadorMassa(false)}
                onConcluido={async (mensagem) => {
                    setSituacao("sem");
                    setAviso(mensagem);
                    await carregarProdutos();
                }}
            />

            {leitor ? (
                <LeitorProduto
                    modoInicial={leitor}
                    produtos={produtos}
                    urlFoto={urlFotoProduto}
                    onFechar={() => setLeitor(null)}
                    onCodigo={aplicarCodigo}
                    onFoto={aplicarFoto}
                />
            ) : null}

            {impressao ? (
                <div className="prd-print" role="dialog" aria-modal="true" aria-label="Impressão dos produtos">
                    <div className="prd-print-barra">
                        <div className="prd-print-esq">
                            <button type="button" className="prd-print-go" onClick={imprimirRelatorio}>
                                <Printer size={16} />
                                imprimir
                                <kbd>CTRL+ENTER</kbd>
                            </button>
                            <div className="prd-print-mais">
                                <button
                                    type="button"
                                    className="prd-print-pontos"
                                    aria-label="Opções de impressão"
                                    aria-expanded={menuImpressao}
                                    onClick={() => setMenuImpressao((atual) => !atual)}
                                >
                                    <MoreHorizontal size={18} />
                                </button>
                                {menuImpressao ? (
                                    <div className="prd-print-menu">
                                        <button
                                            type="button"
                                            onClick={() => setImpressao((atual) => ({ ...atual, comImagem: !atual.comImagem }))}
                                        >
                                            <span className={`ctt-switch${impressao.comImagem ? " is-on" : ""}`} aria-hidden="true"><i /></span>
                                            Imprimir imagem dos produtos
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                        <button type="button" className="prd-print-fechar" onClick={() => { setMenuImpressao(false); setImpressao(null); }}>
                            fechar
                            <kbd>ESC</kbd>
                        </button>
                    </div>
                    <div className="prd-print-scroll" onClick={() => setMenuImpressao(false)}>
                        <article className="prd-print-folha">
                            <img className="prd-print-logo" src={logoEmpresa()} alt="" />
                            <h2>Produtos</h2>
                            <table>
                                <thead>
                                    <tr>
                                        {impressao.comImagem ? <th className="is-foto" /> : null}
                                        <th>Código (SKU)</th>
                                        <th>Descrição</th>
                                        <th>Unidade</th>
                                        <th className="is-num">Preço de venda</th>
                                        <th className="is-num">Preço de custo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {impressao.itens.map((produto) => {
                                        const foto = visualProduto(produto);
                                        return (
                                            <tr key={produto.id}>
                                                {impressao.comImagem ? (
                                                    <td className="is-foto">
                                                        <span className="prd-print-foto">
                                                            {foto.img ? <img src={foto.img} alt="" /> : foto.emoji}
                                                        </span>
                                                    </td>
                                                ) : null}
                                                <td className="is-sku">{produto.sku || ""}</td>
                                                <td>{produto.nome || ""}</td>
                                                <td>{String(produto.unidade || "UN").toUpperCase()}</td>
                                                <td className="is-num">{precoFolha(produto.preco)}</td>
                                                <td className="is-num">{precoFolha(produto.custo)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </article>
                    </div>
                </div>
            ) : null}

            {historicoCustos ? (
                <div className="prd-custo" role="dialog" aria-modal="true" aria-labelledby="prd-custo-titulo">
                    <h2 id="prd-custo-titulo">Histórico de custos</h2>
                    {historicoCustos === "confirma" ? (
                        <>
                            {ocupadoLote && historicoProgresso ? (
                                <p>Gravando {historicoProgresso.feito.toLocaleString("pt-BR")} de {historicoProgresso.total.toLocaleString("pt-BR")}. Não feche esta tela.</p>
                            ) : (
                                <>
                                    <p>Esta ação irá adicionar um registro no histórico de custos dos produtos que ainda não possuem registros informados.</p>
                                    <p>Este processo pode demorar alguns minutos.</p>
                                </>
                            )}
                            <div className="prd-custo-acoes">
                                <button type="button" className="prd-custo-go" onClick={confirmarHistoricoCustos} disabled={ocupadoLote}>
                                    {ocupadoLote ? "continuando…" : "continuar"}
                                </button>
                                <button type="button" className="prd-custo-esc" onClick={fecharHistoricoCustos}>
                                    cancelar
                                    <kbd>ESC</kbd>
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <p>
                                {historicoProgresso?.falhas
                                    ? `O histórico foi iniciado em ${historicoProgresso.ok.toLocaleString("pt-BR")} produtos. ${historicoProgresso.falhas.toLocaleString("pt-BR")} não puderam ser gravados.`
                                    : "O histórico de custos dos produtos foi iniciado com sucesso."}
                            </p>
                            <div className="prd-custo-acoes">
                                <button type="button" className="prd-custo-fechar" onClick={fecharHistoricoCustos}>
                                    fechar
                                    <kbd>ESC</kbd>
                                </button>
                            </div>
                        </>
                    )}
                </div>
            ) : null}

            {receberAberto ? (
                <div className="prd-receber" role="dialog" aria-modal="true" aria-labelledby="prd-receber-titulo">
                    <header className="prd-receber-topo">
                        <h2 id="prd-receber-titulo">Receber produtos do e-commerce</h2>
                        <button type="button" className="prd-receber-x" onClick={() => setReceberAberto(false)}>
                            fechar
                            <X size={16} />
                        </button>
                    </header>
                    <label>
                        Integração
                        <select
                            value={canalReceberInfo?.id || ""}
                            onChange={(evento) => setCanalReceber(evento.target.value)}
                        >
                            {gruposDeCanal(canaisReceber).map(([titulo, lista]) => (
                                <optgroup key={titulo} label={titulo}>
                                    {lista.map((canal) => (
                                        <option key={canal.id} value={canal.id}>{canal.nome}</option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                    </label>
                    {receberMarketplace ? (
                        <div className="prd-receber-anuncio">
                            <div className="prd-receber-cena" aria-hidden="true">
                                <svg viewBox="0 0 460 160">
                                    <rect x="78" y="36" width="128" height="84" rx="8" fill="#3a3a40" />
                                    <rect x="92" y="50" width="72" height="6" rx="3" fill="#6a6a72" />
                                    <rect x="92" y="64" width="54" height="6" rx="3" fill="#6a6a72" />
                                    <rect x="92" y="78" width="64" height="6" rx="3" fill="#6a6a72" />
                                    <rect x="156" y="18" width="168" height="112" rx="12" fill="#2e2e33" stroke="#5c5c64" />
                                    <rect x="174" y="36" width="132" height="72" rx="8" fill="#1c1c1e" />
                                    <circle cx="132" cy="112" r="18" fill="#1d6fe8" />
                                    <path d="M132 103v14M125 112l7 7 7-7" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                                    <circle cx="360" cy="62" r="16" fill="#3a3a40" />
                                    <path d="M328 132c6-28 22-40 32-40s26 12 32 40" fill="#1d6fe8" />
                                    <path d="M372 78h28" stroke="#d6c4b0" strokeWidth="7" strokeLinecap="round" />
                                </svg>
                                <span
                                    className="prd-receber-tela"
                                    style={{ background: canalReceberInfo?.cor || "#3b82f6", color: canalReceberInfo?.tinta || "#fff" }}
                                >
                                    {canalReceberInfo?.sigla || "?"}
                                </span>
                            </div>
                            <h3>Nova tela de importação de anúncios</h3>
                            <p>Ao continuar, você será direcionado automaticamente para a nova tela de anúncios</p>
                        </div>
                    ) : (
                        <div className="prd-receber-fluxo">
                            <span
                                className="prd-receber-selo"
                                style={{ background: canalReceberInfo?.cor || "#14b8a6", color: canalReceberInfo?.tinta || "#fff" }}
                            >
                                {canalReceberInfo?.sigla || "?"}
                            </span>
                            <span className="prd-receber-seta" aria-hidden="true">→</span>
                            <span className="prd-receber-destino">
                                <img src={logoEmpresa()} alt="" />
                                <strong>Tem de Tudo</strong>
                            </span>
                        </div>
                    )}
                    <div className="prd-receber-acoes">
                        <button type="button" className="prd-receber-go" onClick={seguirReceber}>
                            {receberMarketplace ? "continuar importação de anúncios" : "avançar"}
                        </button>
                        <button type="button" className="prd-receber-fechar" onClick={() => setReceberAberto(false)}>fechar</button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
