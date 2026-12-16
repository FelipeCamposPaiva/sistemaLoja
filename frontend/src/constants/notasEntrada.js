import { sementeBloqueada } from "./dadosApagados";
import notasEntradaOlist from "../data/notas-entrada-olist.json";

export const NOTAS_ENTRADA_KEY = "erp-notas-entrada-v2";
export const XML_TERCEIROS_KEY = "erp-nfe-terceiros-v1";
export const CONTINGENCIA_KEY = "erp-nfe-contingencia";

/** Espelho Olist `/notas_entrada#list` (scrape 2026-12-09). */
export const STATUS = [
    { id: "todas", nome: "todas" },
    { id: "pendente", nome: "pendentes", cor: "#eab308" },
    { id: "registrada", nome: "registradas", cor: "#a1a1a1" },
    { id: "emitida", nome: "emitidas", cor: "#22c55e" },
    { id: "cancelada", nome: "canceladas", cor: "#737373" }
];

export const PERIODOS = [
    { id: "7", nome: "Últimos 7 dias" },
    { id: "30", nome: "Últimos 30 dias" },
    { id: "90", nome: "Últimos 90 dias" },
    { id: "sem", nome: "sem filtro de data" }
];

export const CAMPOS_DATA = [
    { id: "emissao", nome: "data de emissão" },
    { id: "entrada", nome: "data de entrada" }
];

/** Colunas da listagem (config Olist footable). */
export const COLUNAS_NOTAS_ENTRADA = [
    { id: "numero", label: "Nº" },
    { id: "data", label: "Data emissão" },
    { id: "remetente", label: "Remetente" },
    { id: "uf", label: "UF" },
    { id: "valor", label: "Valor" },
    { id: "marcadores", label: "Marcadores" },
    { id: "integracoes", label: "Integrações" }
];

/** Badges Olist na coluna Integrações (scrape row HTML). */
export const INTEGRACOES = {
    E: { letra: "E", nome: "Estoque lançado pela Nota Fiscal", cor: "#16a34a" },
    C: { letra: "C", nome: "Contas lançadas pela Nota Fiscal", cor: "#ea580c" },
    P: { letra: "P", nome: "Preços atualizados", cor: "#0ea5e9" },
    M: { letra: "M", nome: "Manifestação do destinatário", cor: "#7c3aed" },
    CC: { letra: "CC", nome: "Conferência de compra lançada", cor: "#6d28d9" },
    D: { letra: "D", nome: "Devolução", cor: "#0ea5e9" },
    S: { letra: "S", nome: "Shopee", cor: "#f97316" }
};

/** Espelho completo Olist (368 NFs) — docs/tiny-fonte/NOTAS-ENTRADA-SEED.json */
export const NOTAS_INICIAIS = (notasEntradaOlist || []).map((item) => ({
    ...item,
    marcadores: [...(item.marcadores || [])],
    integracoes: [...(item.integracoes || [])]
}));

export const XML_TERCEIROS_INICIAIS = [
    {
        id: "xml-1",
        nome: "ESPUMAO PLASTICOS E DERIVADOS LTDA-ME",
        chave: "33260805490416000169550000000001251016664015",
        cnpj: "05.490.416/0001-59",
        dataEmissao: "2026-08-27",
        valor: 26.49,
        uf: "RJ"
    },
    {
        id: "xml-2",
        nome: "CW SP - VOLTA REDONDA",
        chave: "33260809427151002497550010000540581711104375",
        cnpj: "09.427.151/0024-97",
        dataEmissao: "2026-08-24",
        valor: 423,
        uf: "RJ"
    }
];

export function notaVazia() {
    const hoje = new Date().toISOString().slice(0, 10);
    return {
        numero: "",
        serie: "1",
        dataEmissao: hoje,
        dataEntrada: hoje,
        remetente: "",
        cnpj: "",
        uf: "RJ",
        valor: "",
        chave: "",
        natureza: "Compra de mercadorias",
        marcadores: [],
        observacao: "",
        status: "pendente",
        integracoes: [],
        xml: false
    };
}

export function lerNotas() {
    if (sementeBloqueada(NOTAS_ENTRADA_KEY)) {
        return [];
    }
    const semente = () =>
        NOTAS_INICIAIS.map((item) => ({
            ...item,
            marcadores: [...(item.marcadores || [])],
            integracoes: [...(item.integracoes || [])]
        }));
    try {
        const bruto = localStorage.getItem(NOTAS_ENTRADA_KEY);
        if (bruto) {
            const lista = JSON.parse(bruto);
            if (Array.isArray(lista) && lista.length >= NOTAS_INICIAIS.length) {
                return lista;
            }
        }
        // migra cache antigo (v1 / lista curta) para o espelho completo Olist
        const legado = localStorage.getItem("erp-notas-entrada-v1");
        if (legado) {
            const antiga = JSON.parse(legado);
            if (Array.isArray(antiga) && antiga.length >= NOTAS_INICIAIS.length) {
                localStorage.setItem(NOTAS_ENTRADA_KEY, legado);
                return antiga;
            }
        }
    } catch {
        /* ignore */
    }
    const completa = semente();
    try {
        localStorage.setItem(NOTAS_ENTRADA_KEY, JSON.stringify(completa));
    } catch {
        /* quota */
    }
    return completa;
}

export function gravarNotas(lista) {
    localStorage.setItem(NOTAS_ENTRADA_KEY, JSON.stringify(lista));
}

export function lerXmlTerceiros() {
    if (sementeBloqueada(XML_TERCEIROS_KEY)) {
        return [];
    }
    try {
        const bruto = localStorage.getItem(XML_TERCEIROS_KEY);
        if (bruto) {
            const lista = JSON.parse(bruto);
            if (Array.isArray(lista)) {
                return lista;
            }
        }
    } catch {
        /* ignore */
    }
    return XML_TERCEIROS_INICIAIS.map((item) => ({ ...item }));
}

export function gravarXmlTerceiros(lista) {
    localStorage.setItem(XML_TERCEIROS_KEY, JSON.stringify(lista));
}

export function proximoId(lista) {
    return lista.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
}

export function formatarMoeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatarData(iso) {
    if (!iso) {
        return "—";
    }
    const [ano, mes, dia] = String(iso).slice(0, 10).split("-");
    if (!dia) {
        return iso;
    }
    return `${dia}/${mes}/${ano}`;
}

export function lerContingencia() {
    try {
        return localStorage.getItem(CONTINGENCIA_KEY) === "1";
    } catch {
        return false;
    }
}

export function gravarContingencia(ativo) {
    localStorage.setItem(CONTINGENCIA_KEY, ativo ? "1" : "0");
}

function xmlSemPrefixo(texto) {
    return String(texto || "").replace(/<\/?([\w.-]+):/g, (m) => (m.startsWith("</") ? "</" : "<"));
}

function nomeTag(nome) {
    return String(nome || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tagXml(texto, nome) {
    const n = nomeTag(nome);
    const bloco = String(texto || "").match(new RegExp(`<(?:[\\w.-]+:)?${n}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${n}>`, "i"));
    if (!bloco) {
        return "";
    }
    return bloco[1]
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, "")
        .trim();
}

function blocoXml(texto, nome) {
    const n = nomeTag(nome);
    const bloco = String(texto || "").match(new RegExp(`<(?:[\\w.-]+:)?${n}(?:\\s[^>]*)?>[\\s\\S]*?</(?:[\\w.-]+:)?${n}>`, "i"));
    return bloco ? bloco[0] : "";
}

function numeroXml(valor) {
    return Number(String(valor || "0").replace(",", ".")) || 0;
}

export function formatarDocumento(valor) {
    const d = String(valor || "").replace(/\D/g, "");
    if (d.length === 14) {
        return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
    }
    if (d.length === 11) {
        return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
    }
    return valor || "";
}

export function formatarCep(valor) {
    const d = String(valor || "").replace(/\D/g, "");
    if (d.length === 8) {
        return `${d.slice(0, 5)}-${d.slice(5)}`;
    }
    return valor || "";
}

export function formatarHora(iso) {
    const t = String(iso || "");
    if (t.includes("T") && t.length >= 19) {
        return t.slice(11, 19);
    }
    if (/^\d{2}:\d{2}/.test(t)) {
        return t.length >= 8 ? t.slice(0, 8) : `${t}:00`;
    }
    return t || "00:00:00";
}

export function formatarQtd(valor, casas = 4) {
    return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function formatarPreco(valor, casas = 5) {
    return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

const MEIOS_PAG = {
    "01": "Dinheiro",
    "02": "Cheque",
    "03": "Cartão de Crédito",
    "04": "Cartão de Débito",
    "05": "Crédito Loja",
    "15": "Boleto Bancário",
    "17": "PIX",
    "90": "Sem pagamento"
};

const FRETES = {
    "0": "Contratação do Frete por conta do Remetente (CIF)",
    "1": "Contratação do Frete por conta do Destinatário (FOB)",
    "2": "Contratação do Frete por conta de Terceiros",
    "3": "Transporte Próprio por conta do Remetente",
    "4": "Transporte Próprio por conta do Destinatário",
    "9": "Sem Ocorrência de Transporte"
};

const FINALIDADES = { "1": "NF-e normal", "2": "NF-e complementar", "3": "NF-e de ajuste", "4": "Devolução de mercadoria" };
const REGIMES = { "1": "Simples Nacional", "2": "Simples Nacional — excesso de sublimite", "3": "Regime normal" };

export function grupoProdutoNfe(nome, ncm) {
    const n = String(nome || "").toUpperCase();
    const c = String(ncm || "");
    if (/REVISTA|REV ESP|GUIA |CARTA /.test(n)) {
        return "PAPELARIA";
    }
    if (/SACOLA|CAIXA DE PRESENTE/.test(n)) {
        return "PRESENTE";
    }
    if (/SAB |SABBAR/.test(n) || c.startsWith("3401")) {
        return "UTILIDADES";
    }
    return "MAQUIAGEM";
}

function linhasXmlNota(texto, emitente) {
    const marca = /natura/i.test(emitente) ? "Natura" : (emitente || "");
    return [...String(texto || "").matchAll(/<(?:[\w.-]+:)?det\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?det>/gi)].map((m, i) => {
        const bloco = m[0];
        const prod = blocoXml(bloco, "prod") || bloco;
        const icms = blocoXml(bloco, "ICMS") || bloco;
        const ipi = blocoXml(bloco, "IPI") || bloco;
        const cofins = blocoXml(bloco, "COFINS") || bloco;
        const pis = blocoXml(bloco, "PIS") || bloco;
        const nome = tagXml(prod, "xProd");
        const ncm = tagXml(prod, "NCM");
        const ean = tagXml(prod, "cEAN");
        const eanTrib = tagXml(prod, "cEANTrib");
        const cProd = (tagXml(prod, "cProd") || "").replace(/^0+/, "") || tagXml(prod, "cProd");
        const qtd = numeroXml(tagXml(prod, "qCom"));
        const qTrib = numeroXml(tagXml(prod, "qTrib"));
        const vUn = numeroXml(tagXml(prod, "vUnCom"));
        const vProd = numeroXml(tagXml(prod, "vProd"));
        const vItem = numeroXml(tagXml(bloco, "vItem")) || vProd;
        const grupo = grupoProdutoNfe(nome, ncm);
        return {
            nItem: Number(tagXml(bloco, "nItem") || i + 1),
            sku: cProd,
            gtin: ean && !/^SEM\s*GTIN$/i.test(ean) ? ean.replace(/\D/g, "") : "",
            gtinTributavel: eanTrib && !/^SEM\s*GTIN$/i.test(eanTrib) ? eanTrib.replace(/\D/g, "") : "",
            codigoFornecedor: cProd,
            nome,
            unidade: tagXml(prod, "uCom") || "UN",
            uTrib: tagXml(prod, "uTrib") || "",
            qTrib,
            ncm,
            cest: tagXml(prod, "CEST"),
            cfop: tagXml(prod, "CFOP"),
            grupo,
            categoria: grupo,
            marca,
            fornecedor: emitente,
            qtd,
            preco: vUn,
            total: vProd,
            custo: qtd ? Math.round((vItem / qtd) * 100) / 100 : 0,
            estoque: qtd,
            ativo: true,
            tipo: "simples",
            cst: tagXml(icms, "CST"),
            pIcms: numeroXml(tagXml(icms, "pICMS")),
            vIcms: numeroXml(tagXml(icms, "vICMS")),
            pIpi: numeroXml(tagXml(ipi, "pIPI")),
            vIpi: numeroXml(tagXml(ipi, "vIPI")),
            vCofins: numeroXml(tagXml(cofins, "vCOFINS")),
            vPis: numeroXml(tagXml(pis, "vPIS")),
            id: cProd ? `nfe-${cProd}-${i + 1}` : `nfe-item-${i + 1}`
        };
    });
}

export function agregarItensNfe(linhas) {
    const mapa = new Map();
    (linhas || []).forEach((item) => {
        const key = item.gtin || item.sku || item.nome;
        const atual = mapa.get(key);
        if (!atual) {
            mapa.set(key, { ...item, id: item.sku ? `nfe-${item.sku}` : item.id });
            return;
        }
        const total = atual.custo * atual.qtd + item.custo * item.qtd;
        atual.qtd += item.qtd;
        atual.qTrib = Number(atual.qTrib || 0) + Number(item.qTrib || 0);
        atual.estoque = atual.qtd;
        atual.total = Number(atual.total || 0) + Number(item.total || 0);
        atual.custo = atual.qtd ? Math.round((total / atual.qtd) * 100) / 100 : 0;
    });
    return [...mapa.values()];
}

const UNIDADES_VOLUME = new Set([
    "CX", "CXA", "FD", "PCT", "SC", "RL", "CJ", "DZ", "CT", "KIT",
    "BD", "GL", "TB", "FARDO", "PACOTE", "CAIXA", "PAR"
]);

function chaveNota(valor) {
    const texto = String(valor || "").trim();
    if (!texto || /^SEM\s*GTIN$/i.test(texto)) {
        return "";
    }
    const digitos = texto.replace(/\D/g, "");
    const soNumero = digitos && !/[a-z]/i.test(texto);
    if (soNumero && digitos.length >= 8) {
        return digitos;
    }
    if (soNumero) {
        return digitos.replace(/^0+/, "") || "0";
    }
    return texto.toLocaleLowerCase("pt-BR");
}

function numeroSolto(valor) {
    const bruto = String(valor ?? "").trim();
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

function textoFator(fator) {
    const n = Math.round(Number(fator) * 10000) / 10000;
    if (Number.isInteger(n)) {
        return String(n);
    }
    return String(n).replace(".", ",");
}

function nomeChave(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR")
        .replace(/\s+/g, " ")
        .trim();
}

function listaFornecedores(produto) {
    const ficha = produto?.ficha || {};
    if (Array.isArray(ficha.fornecedores) && ficha.fornecedores.length) {
        return ficha.fornecedores
            .map((item) => ({ nome: String(item?.nome || "").trim(), codigo: String(item?.codigo || "").trim() }))
            .filter((item) => item.nome);
    }
    const nome = String(ficha.fornecedor || "").trim();
    const codigo = String(ficha.codigoFornecedor || produto?.codigoFornecedor || "").trim();
    return nome ? [{ nome, codigo }] : [];
}

function fornecedoresDaNota(produto, item) {
    const nome = String(item?.fornecedor || "").trim();
    if (!nome) {
        return null;
    }
    const codigo = String(item.codigoFornecedor || "").trim();
    const lista = listaFornecedores(produto);
    const chave = nomeChave(nome);
    const indice = lista.findIndex((entrada) => nomeChave(entrada.nome) === chave);
    if (indice >= 0) {
        if (codigo && !lista[indice].codigo) {
            return lista.map((entrada, i) => (i === indice ? { ...entrada, codigo } : entrada));
        }
        return null;
    }
    return [...lista, { nome, codigo }];
}

function fichaDaNota(produto, item, extra) {
    const ficha = { ...(extra || {}) };
    const fornecedores = fornecedoresDaNota(produto, item);
    if (fornecedores) {
        ficha.fornecedores = fornecedores;
        if (!listaFornecedores(produto).length) {
            ficha.fornecedor = fornecedores[0].nome;
            ficha.codigoFornecedor = fornecedores[0].codigo || "";
        }
    }
    return Object.keys(ficha).length ? ficha : undefined;
}

function casaChaves(campos, chaves) {
    return campos.some((valor) => chaves.includes(chaveNota(valor)));
}

function fatorDaFicha(produto) {
    const caixa = numeroSolto(produto?.ficha?.unidadesCaixa);
    if (caixa > 1) {
        return caixa;
    }
    const conversao = numeroSolto(produto?.ficha?.fatorConversao);
    return conversao > 1 ? conversao : 0;
}

export function acharProdutoNota(item, produtos) {
    const lista = produtos || [];
    const gtins = [item.gtin, item.gtinTributavel].map(chaveNota).filter(Boolean);
    if (gtins.length) {
        const porGtin = lista.find((produto) => casaChaves([
            produto.gtin,
            produto.codigoBarras,
            produto.ficha?.gtinTributavel
        ], gtins));
        if (porGtin) {
            return porGtin;
        }
    }
    const codigo = chaveNota(item.codigoFornecedor);
    const fornecedor = nomeChave(item.fornecedor);
    if (fornecedor && codigo) {
        const peloPar = lista.find((produto) => listaFornecedores(produto).some((entrada) => (
            nomeChave(entrada.nome) === fornecedor && chaveNota(entrada.codigo) === codigo
        )));
        if (peloPar) {
            return peloPar;
        }
    }
    const chaves = [item.sku, item.codigoBarras, item.codigoFornecedor].map(chaveNota).filter(Boolean);
    if (!chaves.length) {
        return null;
    }
    const porSku = lista.find((produto) => casaChaves([produto.sku, produto.codigoBarras], chaves));
    if (porSku) {
        return porSku;
    }
    return lista.find((produto) => casaChaves([
        produto.codigoFornecedor,
        produto.ficha?.codigoFornecedor,
        ...(produto.ficha?.fornecedores || []).map((entrada) => entrada.codigo)
    ], chaves)) || null;
}

export function produtoDaNota(item) {
    return {
        origemNota: true,
        sku: item.sku || item.gtin || "",
        gtin: item.gtin || "",
        gtinTributavel: item.gtinTributavel || "",
        codigoBarras: item.gtin || "",
        codigoFornecedor: item.codigoFornecedor || item.sku || "",
        nome: item.nome,
        unidade: item.unidade || "UN",
        uTrib: item.uTrib || "",
        qTrib: Number(item.qTrib || 0),
        qtd: Number(item.qtd || 0),
        ncm: item.ncm || "",
        cest: item.cest || "",
        categoria: item.categoria || item.grupo || "",
        custo: Number(item.custo || item.preco || 0),
        estoque: Number(item.estoque ?? item.qtd ?? 0),
        preco: Number(item.preco || item.custo || 0),
        fornecedor: item.fornecedor || "",
        ativo: true
    };
}

export function tratarCompraNota(item, produto) {
    const qtdNota = Number(item.qtd ?? item.estoque ?? 0) || 0;
    const unidadeNota = String(item.unidade || "UN").trim().toUpperCase();
    const unidadeProduto = String(produto?.unidade || "").trim().toUpperCase();
    const unidadeDestino = unidadeProduto || String(item.uTrib || "UN").trim().toUpperCase() || "UN";
    let fator = fatorDaFicha(produto);
    const qTrib = Number(item.qTrib || 0);
    const fatorXml = qtdNota > 0 && qTrib > qtdNota ? qTrib / qtdNota : 0;
    const aprendeu = !(fator > 1) && fatorXml > 1;
    if (aprendeu) {
        fator = fatorXml;
    }
    const volume = UNIDADES_VOLUME.has(unidadeNota) || unidadeNota !== unidadeDestino;
    const convertido = fator > 1 && qtdNota > 0 && volume && unidadeNota !== unidadeDestino;
    const base = produto
        ? {
            ...item,
            sku: produto.sku || item.sku,
            gtin: produto.gtin || item.gtin || "",
            codigoBarras: produto.gtin || produto.codigoBarras || item.codigoBarras || item.gtin || ""
        }
        : { ...item };
    if (!convertido) {
        const ficha = fichaDaNota(produto, item);
        return ficha ? { ...base, ficha } : base;
    }
    const qtd = Math.round(qtdNota * fator * 10000) / 10000;
    const custoCaixa = Number(item.custo || item.preco || 0);
    const custo = Math.round((custoCaixa / fator) * 10000) / 10000;
    const precoNota = Number(item.preco || 0);
    return {
        ...base,
        nome: produto?.nome || item.nome,
        unidade: unidadeDestino,
        ncm: produto?.ncm || item.ncm,
        cest: produto?.cest || item.cest,
        categoria: produto?.categoria || item.categoria,
        custo,
        custoCompra: custo,
        estoque: qtd,
        qtd,
        preco: produto ? Number(produto.preco || 0) : Math.round((precoNota / fator) * 100) / 100,
        ficha: fichaDaNota(produto, item, aprendeu ? { unidadesCaixa: textoFator(fator) } : null),
        convertido: true,
        fator
    };
}

export function parseXmlNota(texto, nomeArquivo) {
    texto = xmlSemPrefixo(texto);
    const emit = blocoXml(texto, "emit");
    const dest = blocoXml(texto, "dest");
    const ide = blocoXml(texto, "ide");
    const total = blocoXml(texto, "ICMSTot") || blocoXml(texto, "total");
    const prot = blocoXml(texto, "infProt");
    const endereco = blocoXml(emit, "enderEmit") || emit;
    const destEnd = blocoXml(dest, "enderDest") || dest;
    const transp = blocoXml(texto, "transp");
    const transporta = blocoXml(transp, "transporta");
    const vol = blocoXml(transp, "vol");
    const cobr = blocoXml(texto, "cobr");
    const pag = blocoXml(texto, "pag");
    const infAdic = blocoXml(texto, "infAdic");
    const chave =
        (texto.match(/Id=["']NFe(\d{44})["']/i) || [])[1] ||
        tagXml(prot, "chNFe") ||
        tagXml(texto, "chNFe") ||
        "";
    const numero = tagXml(ide, "nNF") || tagXml(texto, "nCT") || String(nomeArquivo || "").replace(/\.[^.]+$/, "");
    const dataBruta = tagXml(ide, "dhEmi") || tagXml(texto, "dEmi");
    const dataEmissao = dataBruta ? dataBruta.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const horaEmissao = formatarHora(dataBruta);
    const remetente = tagXml(emit, "xNome") || nomeArquivo || "XML importado";
    const itens = linhasXmlNota(texto, remetente);
    const duplicatas = [...(cobr || "").matchAll(/<dup\b[^>]*>[\s\S]*?<\/dup>/gi)].map((m) => {
        const bloco = m[0];
        const venc = tagXml(bloco, "dVenc");
        const dias = dataEmissao && venc
            ? Math.round((new Date(`${venc}T12:00:00`) - new Date(`${dataEmissao}T12:00:00`)) / 86400000)
            : 0;
        return {
            numero: tagXml(bloco, "nDup"),
            vencimento: venc,
            valor: numeroXml(tagXml(bloco, "vDup")),
            dias: Number.isFinite(dias) ? dias : 0
        };
    });
    const tPag = tagXml(pag, "tPag");
    return {
        numero: numero || "s/n",
        serie: tagXml(ide, "serie") || "1",
        dataEmissao,
        dataEntrada: dataEmissao,
        horaEmissao,
        horaEntrada: horaEmissao,
        remetente,
        cnpj: formatarDocumento(tagXml(emit, "CNPJ") || tagXml(emit, "CPF")),
        uf: tagXml(endereco, "UF") || "",
        valor: numeroXml(tagXml(total, "vNF") || tagXml(texto, "vTPrest")),
        chave,
        natureza: tagXml(ide, "natOp") || "Importação XML",
        xml: true,
        status: "registrada",
        integracoes: ["E", "CC"],
        tipoEntrada: "XML de NFe",
        finalidade: FINALIDADES[tagXml(ide, "finNFe")] || "NF-e normal",
        regime: REGIMES[tagXml(emit, "CRT")] || "Regime normal",
        consumidorFinal: tagXml(ide, "indFinal") === "1" ? "Sim" : "Não",
        intermediador: tagXml(ide, "indIntermed") === "1" ? "Operação em site ou plataforma" : "Sem intermediador",
        emitente: {
            nome: remetente,
            fantasia: tagXml(emit, "xFant"),
            tipoPessoa: tagXml(emit, "CNPJ") ? "Jurídica" : "Física",
            contribuinte: tagXml(emit, "IE") ? "Contribuinte" : "Não informado",
            cnpj: formatarDocumento(tagXml(emit, "CNPJ") || tagXml(emit, "CPF")),
            ie: tagXml(emit, "IE"),
            cep: formatarCep(tagXml(endereco, "CEP")),
            cidade: tagXml(endereco, "xMun"),
            uf: tagXml(endereco, "UF"),
            endereco: tagXml(endereco, "xLgr"),
            bairro: tagXml(endereco, "xBairro"),
            numero: tagXml(endereco, "nro"),
            complemento: tagXml(endereco, "xCpl"),
            fone: tagXml(endereco, "fone")
        },
        destinatario: {
            nome: tagXml(dest, "xNome"),
            cnpj: formatarDocumento(tagXml(dest, "CNPJ") || tagXml(dest, "CPF")),
            cidade: tagXml(destEnd, "xMun"),
            uf: tagXml(destEnd, "UF")
        },
        itens,
        totais: {
            vProd: numeroXml(tagXml(total, "vProd")),
            vFrete: numeroXml(tagXml(total, "vFrete")),
            vSeg: numeroXml(tagXml(total, "vSeg")),
            vBC: numeroXml(tagXml(total, "vBC")),
            vICMS: numeroXml(tagXml(total, "vICMS")),
            vBCST: numeroXml(tagXml(total, "vBCST")),
            vST: numeroXml(tagXml(total, "vST")),
            vIPI: numeroXml(tagXml(total, "vIPI")),
            vDesc: numeroXml(tagXml(total, "vDesc")),
            vOutro: numeroXml(tagXml(total, "vOutro")),
            vFCP: numeroXml(tagXml(total, "vFCP")),
            vFCPST: numeroXml(tagXml(total, "vFCPST")),
            vFCPSTRet: numeroXml(tagXml(total, "vFCPSTRet")),
            vNF: numeroXml(tagXml(total, "vNF")),
            nItens: itens.length
        },
        transporte: {
            frete: FRETES[tagXml(transp, "modFrete")] || FRETES["9"],
            nome: tagXml(transporta, "xNome"),
            cnpj: formatarDocumento(tagXml(transporta, "CNPJ") || tagXml(transporta, "CPF")),
            ie: tagXml(transporta, "IE"),
            endereco: tagXml(transporta, "xEnder"),
            municipio: tagXml(transporta, "xMun"),
            uf: tagXml(transporta, "UF"),
            qVol: tagXml(vol, "qVol") || "0",
            especie: tagXml(vol, "esp") || "VOLUMES",
            nVol: tagXml(vol, "nVol") || "1/1",
            pesoB: numeroXml(tagXml(vol, "pesoB")),
            pesoL: numeroXml(tagXml(vol, "pesoL"))
        },
        pagamento: {
            condicao: duplicatas.map((d) => d.dias).filter((d) => d > 0).join(" ") || "À vista",
            categoria: "Compras",
            meio: MEIOS_PAG[tPag] || "Boleto Bancário",
            destino: "Contas a Pagar"
        },
        duplicatas,
        observacao: tagXml(infAdic, "infCpl").replace(/\s+/g, " ").trim(),
        infFisco: tagXml(infAdic, "infAdFisco")
    };
}

export function garantirNotaImportada(parsed, listaAtual) {
    const atual = Array.isArray(listaAtual) ? listaAtual : lerNotas();
    if (parsed.chave && atual.some((n) => n.chave === parsed.chave)) {
        return { lista: atual, nova: false };
    }
    const nova = {
        ...parsed,
        id: proximoId(atual),
        marcadores: parsed.marcadores?.length ? parsed.marcadores : (parsed.remetente ? [parsed.remetente.split(" ")[0]] : [])
    };
    const lista = [nova, ...atual];
    gravarNotas(lista);
    return { lista, nova: true };
}
