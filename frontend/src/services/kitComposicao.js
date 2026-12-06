import * as XLSX from "xlsx";

const META_RE = /\[\[ERP:([\s\S]*?)\]\]/;

export function skuChave(valor) {
    return String(valor || "").trim().toLowerCase();
}

export function skuBate(valor, termo) {
    const a = skuChave(valor);
    const b = skuChave(termo);
    if (!a || !b) {
        return false;
    }
    if (a === b) {
        return true;
    }
    return b.length >= 4 && a.includes(b);
}

function digitosId(valor) {
    if (typeof valor === "number" && Number.isFinite(valor)) {
        const inteiro = Math.trunc(valor);
        return inteiro > 0 ? String(inteiro) : "";
    }
    const texto = String(valor ?? "").trim();
    const limpo = texto.endsWith(".0") ? texto.slice(0, -2) : texto;
    return /^[1-9]\d*$/.test(limpo) ? limpo : "";
}

export function lerMetaKit(observacoes) {
    const bruto = String(observacoes || "");
    const m = bruto.match(META_RE);
    const texto = bruto.replace(META_RE, "").trim();
    if (!m) {
        return { tipo: "", componentes: [], tags: [], ficha: {}, texto };
    }
    try {
        const json = JSON.parse(m[1]);
        const componentes = Array.isArray(json.c)
            ? json.c.map((item) => ({
                sku: String(item.s || item.sku || "").trim(),
                quantidade: Number(item.q || item.quantidade || 1) || 1,
                nome: String(item.n || item.nome || "").trim(),
                origemId: digitosId(item.i || item.origemId)
            })).filter((item) => item.sku || item.origemId)
            : [];
        return {
            tipo: String(json.tipo || "").trim(),
            componentes,
            tags: Array.isArray(json.tags) ? json.tags.map((tag) => String(tag || "").trim()).filter(Boolean) : [],
            ficha: fichaDe(json.f),
            texto
        };
    } catch {
        return { tipo: "", componentes: [], tags: [], ficha: {}, texto };
    }
}

const CAMPOS_FICHA = [
    "origem", "garantia", "linha", "localFiscal", "volumes", "markup", "vender", "marca", "fornecedor", "codigoFornecedor",
    "pesoBruto", "tipoEmbalagem", "embalagem", "largura", "altura", "comprimento", "pesoEmbalagem",
    "controlarEstoque", "sobEncomenda", "diasPreparacao", "tabelaMedidas",
    "slug", "keywords", "tituloSeo", "descricaoSeo",
    "unidadesCaixa", "gtinTributavel", "unidadeTributavel", "fatorConversao",
    "enquadramentoIpi", "valorIpi", "codigoAnp", "enquadramentoLegalIpi",
    "notificarEstoque", "saldoAnterior", "impostos", "observacao", "depositoPadrao", "gerarOp"
];

const LISTAS_FICHA = {
    atributos: ["nome", "valor"],
    precos: ["lista", "preco", "promocional", "detalhe", "tipo", "desconto", "vigencia", "ativo"],
    fornecedores: ["nome", "codigo"],
    anunciosManuais: ["canal", "identificador", "descricao"],
    eixos: ["nome", "valores"],
    grade: ["chave", "variacao", "sku", "preco", "estoque", "custo"],
    historicoCustos: ["data", "tipo", "descricao", "custo", "medio", "venda"]
};

function listaFicha(bruto, campos) {
    if (!Array.isArray(bruto)) {
        return [];
    }
    return bruto.map((item) => {
        const saida = {};
        campos.forEach((chave) => {
            const valor = String(item?.[chave] ?? "").trim();
            if (valor) {
                saida[chave] = valor;
            }
        });
        return saida;
    }).filter((item) => Object.keys(item).length);
}

function fichaDe(bruto) {
    const origem = bruto && typeof bruto === "object" ? bruto : {};
    const saida = {};
    CAMPOS_FICHA.forEach((chave) => {
        const valor = String(origem[chave] || "").trim();
        if (valor) {
            saida[chave] = valor;
        }
    });
    Object.entries(LISTAS_FICHA).forEach(([chave, campos]) => {
        const lista = listaFicha(origem[chave], campos);
        if (lista.length) {
            saida[chave] = lista;
        }
    });
    return saida;
}

export function gravarMetaKit(texto, meta = {}) {
    const limpo = String(texto || "").replace(META_RE, "").trim();
    const componentes = (meta.componentes || [])
        .map((item) => {
            const qtd = numeroQtd(item.quantidade ?? item.q);
            const linha = {
                s: String(item.sku || item.s || "").trim(),
                q: qtd > 0 ? qtd : 1,
                n: String(item.nome || item.n || "").trim()
            };
            const origem = digitosId(item.origemId || item.i);
            if (origem) {
                linha.i = origem;
            }
            return linha;
        })
        .filter((item) => item.s || item.i);
    const tipo = String(meta.tipo || "").trim();
    const tags = Array.isArray(meta.tags) ? meta.tags.map((tag) => String(tag || "").trim()).filter(Boolean) : [];
    const ficha = fichaDe(meta.ficha);
    if (!tipo && !componentes.length && !tags.length && !Object.keys(ficha).length) {
        return limpo;
    }
    const payload = { tipo, c: componentes, tags };
    if (Object.keys(ficha).length) {
        payload.f = ficha;
    }
    const bloco = `[[ERP:${JSON.stringify(payload)}]]`;
    return limpo ? `${limpo}\n${bloco}` : bloco;
}

export function tipoTinyParaCadastro(tipoTiny) {
    const t = String(tipoTiny || "").trim().toUpperCase();
    if (t === "K" || t === "KIT" || t === "KITS") {
        return "kits";
    }
    if (t === "F" || t === "FABRICADO") {
        return "fabricado";
    }
    if (t === "M" || t === "MP" || t.includes("MATERIA")) {
        return "materia-prima";
    }
    if (t === "V" || t.includes("VARIAC")) {
        return "variacoes";
    }
    if (t === "S" || t === "SIMPLES") {
        return "simples";
    }
    return "";
}

function chaveColuna(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");
}

function numeroQtd(valor) {
    if (typeof valor === "number" && Number.isFinite(valor)) {
        return valor;
    }
    const s = String(valor || "").trim();
    if (!s) {
        return 1;
    }
    if (s.includes(",") && s.includes(".")) {
        return Number(s.replace(/\./g, "").replace(",", ".")) || 1;
    }
    if (s.includes(",")) {
        return Number(s.replace(",", ".")) || 1;
    }
    return Number(s) || 1;
}

export function produtoTemSku(produto, termo) {
    return skuBate(produto?.sku, termo)
        || skuBate(produto?.gtin, termo)
        || skuBate(produto?.codigoBarras, termo)
        || skuBate(produto?.codigoFornecedor, termo);
}

export function componentesDoProduto(produto) {
    if (Array.isArray(produto?.componentes) && produto.componentes.length) {
        return produto.componentes;
    }
    return lerMetaKit(produto?.observacoes).componentes;
}

function tipoComposto(produto) {
    const tipo = String(produto?.tipoCadastro || produto?.tipo || "").toLowerCase();
    if (tipo === "fabricado") {
        return "fabricado";
    }
    if (tipo === "kits" || tipo === "kit") {
        return "kits";
    }
    if (produto?.produtoProducao) {
        return "fabricado";
    }
    if (componentesDoProduto(produto).length) {
        return "kits";
    }
    return "";
}

export function termoDoProduto(alvo) {
    if (alvo == null) {
        return "";
    }
    if (typeof alvo === "string" || typeof alvo === "number") {
        return String(alvo).trim();
    }
    return String(alvo.sku || alvo.gtin || alvo.codigoBarras || alvo.codigoFornecedor || "").trim();
}

function componenteBate(comp, busca, alvos) {
    if (skuBate(comp.sku, busca) || skuBate(comp.nome, busca)) {
        return true;
    }
    const origemComp = digitosId(comp.origemId) || digitosId(comp.sku);
    if (origemComp && (origemComp === digitosId(busca) || alvos.some((alvo) => digitosId(alvo.origemId) === origemComp))) {
        return true;
    }
    return alvos.some((alvo) => skuBate(comp.sku, alvo.sku) || skuBate(comp.sku, alvo.gtin) || skuBate(comp.sku, alvo.codigoFornecedor));
}

export function usosDoComponente(produtos, alvo) {
    const busca = termoDoProduto(alvo);
    const nomeAlvo = typeof alvo === "object" && alvo
        ? String(alvo.nome || "").trim().toLowerCase()
        : "";
    if (!busca && nomeAlvo.length < 8) {
        return [];
    }
    const lista = Array.isArray(produtos) ? produtos : [];
    const alvos = busca
        ? lista.filter((p) => produtoTemSku(p, busca))
        : [];
    if (typeof alvo === "object" && alvo?.id && !alvos.some((p) => String(p.id) === String(alvo.id))) {
        alvos.push(alvo);
    }
    const nomesAlvo = [...new Set(
        [
            nomeAlvo,
            ...alvos.map((p) => String(p.nome || "").trim().toLowerCase())
        ].filter((nome) => nome.length >= 8)
    )];
    const idAlvo = typeof alvo === "object" ? String(alvo?.id || "") : "";

    const usos = [];
    lista.forEach((pai) => {
        if (idAlvo && String(pai.id) === idAlvo) {
            return;
        }
        if (busca && produtoTemSku(pai, busca) && !componentesDoProduto(pai).length && !tipoComposto(pai)) {
            return;
        }
        const comps = componentesDoProduto(pai);
        const achados = comps.filter((c) => componenteBate(c, busca, alvos));
        const composto = tipoComposto(pai);
        if (achados.length) {
            usos.push({
                produto: pai,
                tipo: composto || "kits",
                quantidade: achados.reduce((acc, c) => acc + (Number(c.quantidade) || 1), 0),
                componentes: achados
            });
            return;
        }
        if (!composto) {
            return;
        }
        if (busca && produtoTemSku(pai, busca) && !comps.length) {
            return;
        }
        const blob = `${pai.nome || ""} ${pai.observacoes || ""}`.toLowerCase();
        const porSku = busca && skuChave(busca).length >= 4 && blob.includes(skuChave(busca)) && !produtoTemSku(pai, busca);
        const porNome = nomesAlvo.some((nome) => blob.includes(nome));
        if (porSku || porNome) {
            usos.push({
                produto: pai,
                tipo: composto,
                quantidade: 0,
                componentes: []
            });
        }
    });
    return usos;
}

export function kitsQueContemSku(produtos, termo) {
    return usosDoComponente(produtos, termo).map((uso) => ({
        ...uso.produto,
        usoQuantidade: uso.quantidade,
        usoTipo: uso.tipo,
        usoComponentes: uso.componentes
    }));
}

export function resumoUsos(usos) {
    const kits = usos.filter((u) => u.tipo === "kits").length;
    const fabricados = usos.filter((u) => u.tipo === "fabricado").length;
    return { kits, fabricados, total: usos.length };
}

function chavePeca(item) {
    const sku = skuChave(item?.sku || item?.s);
    if (sku) {
        return `s:${sku}`;
    }
    const id = digitosId(item?.origemId || item?.i);
    return id ? `i:${id}` : "";
}

export function mesclarComponentes(atuais = [], novos = []) {
    const mapa = new Map();
    [...atuais, ...novos].forEach((item) => {
        const chave = chavePeca(item);
        if (!chave) {
            return;
        }
        const prev = mapa.get(chave);
        const bruto = Number(item.quantidade ?? item.q ?? prev?.quantidade ?? 1);
        mapa.set(chave, {
            sku: String(item.sku || item.s || prev?.sku || "").trim(),
            quantidade: Number.isFinite(bruto) && bruto > 0 ? bruto : (prev?.quantidade || 1),
            nome: String(item.nome || item.n || prev?.nome || "").trim(),
            origemId: digitosId(item.origemId || item.i) || prev?.origemId || ""
        });
    });
    return [...mapa.values()];
}

function celulaTexto(valor) {
    if (typeof valor === "number" && Number.isFinite(valor)) {
        return Number.isInteger(valor) ? String(valor) : String(Math.trunc(valor));
    }
    const texto = String(valor ?? "").trim();
    return /^\d+\.0$/.test(texto) ? texto.slice(0, -2) : texto;
}

export async function lerPlanilhaKits(arquivo) {
    const buffer = await arquivo.arrayBuffer();
    const wb = XLSX.read(buffer, { type: "array" });
    const nomeFolha = (wb.SheetNames || []).find((n) => /componente/i.test(n))
        || (wb.SheetNames || []).find((n) => /kit/i.test(n))
        || wb.SheetNames[0];
    const linhas = XLSX.utils.sheet_to_json(wb.Sheets[nomeFolha], { defval: "" });
    if (!linhas.length) {
        return { itens: [], origem: "kits" };
    }
    const cols = Object.keys(linhas[0] || {});
    const coluna = (...nomes) => cols.find((c) => nomes.includes(chaveColuna(c)));
    const colKit = coluna("skukitfabricado", "skukit", "codigokit");
    const colIdKit = coluna("idkitfabricado", "idkit");
    const colNome = coluna("descricaokitfabricado", "descricaokit", "descricao", "nome", "produto");
    const colComp = coluna("skucomponente", "skufilho", "codigointerno");
    const colIdComp = coluna("idcomponente");
    const colNomeComp = coluna("descricaocomponente");
    const colQtd = coluna("quantidadecomponente", "quantidade", "qtd", "qtde");
    const agrupados = new Map();
    linhas.forEach((linha) => {
        const origemId = digitosId(celulaTexto(colIdKit ? linha[colIdKit] : ""));
        const sku = celulaTexto(colKit ? linha[colKit] : "");
        const kit = {
            sku,
            nome: colNome ? String(linha[colNome] || "").trim() : "",
            origemId,
            componentes: []
        };
        const chave = chaveKit(kit);
        if (!chave) {
            return;
        }
        const atual = agrupados.get(chave) || kit;
        if (kit.nome && !atual.nome) {
            atual.nome = kit.nome;
        }
        if (sku && !atual.sku) {
            atual.sku = sku;
        }
        const origemComp = digitosId(celulaTexto(colIdComp ? linha[colIdComp] : ""));
        const skuComp = celulaTexto(colComp ? linha[colComp] : "");
        const mesmoSku = skuComp && sku && skuBate(skuComp, sku);
        const mesmoId = origemComp && origemId && origemComp === origemId;
        if ((skuComp || origemComp) && !mesmoSku && !mesmoId) {
            atual.componentes.push({
                sku: skuComp,
                origemId: origemComp,
                quantidade: numeroQtd(colQtd ? linha[colQtd] : 1),
                nome: colNomeComp ? String(linha[colNomeComp] || "").trim() : ""
            });
        }
        agrupados.set(chave, atual);
    });
    const itens = [...agrupados.values()].map((kit) => ({
        ...kit,
        componentes: mesclarComponentes([], kit.componentes)
    }));
    return { itens, origem: "kits" };
}

function chaveKit(kit) {
    const id = digitosId(kit?.origemId);
    if (id) {
        return `i:${id}`;
    }
    const sku = skuChave(kit?.sku);
    return sku ? `s:${sku}` : "";
}

export function juntarPlanilhasKits(leituras) {
    const mapa = new Map();
    (leituras || []).forEach((leitura) => {
        const itens = Array.isArray(leitura) ? leitura : leitura?.itens;
        (itens || []).forEach((kit) => {
            const chave = chaveKit(kit);
            if (!chave) {
                return;
            }
            const prev = mapa.get(chave);
            if (!prev) {
                mapa.set(chave, {
                    sku: String(kit.sku || "").trim(),
                    nome: String(kit.nome || "").trim(),
                    origemId: digitosId(kit.origemId),
                    componentes: mesclarComponentes([], kit.componentes)
                });
                return;
            }
            mapa.set(chave, {
                sku: prev.sku || String(kit.sku || "").trim(),
                nome: prev.nome || String(kit.nome || "").trim(),
                origemId: prev.origemId || digitosId(kit.origemId),
                componentes: mesclarComponentes(prev.componentes, kit.componentes)
            });
        });
    });
    return [...mapa.values()];
}

export function acharProdutoCatalogo(catalogo, ref, ignorarId) {
    const lista = (catalogo || []).filter((item) => !ignorarId || String(item.id || "") !== String(ignorarId));
    const origem = digitosId(ref?.origemId);
    if (origem) {
        const porId = lista.find((item) => digitosId(item.origemId) === origem);
        if (porId) {
            return porId;
        }
    }
    const sku = skuChave(ref?.sku);
    if (sku) {
        const porSku = lista.find((item) => skuChave(item.sku) === sku
            || skuChave(item.gtin) === sku
            || skuChave(item.codigoBarras) === sku
            || skuChave(item.codigoFornecedor) === sku);
        if (porSku) {
            return porSku;
        }
    }
    const nome = String(ref?.nome || "").trim().toLowerCase();
    if (nome.length >= 4) {
        return lista.find((item) => String(item.nome || "").trim().toLowerCase() === nome) || null;
    }
    return null;
}

function tipoEfetivo(produto) {
    const tipo = String(produto?.tipoCadastro || "").toLowerCase();
    if (tipo === "kit") {
        return "kits";
    }
    if (["kits", "fabricado", "materia-prima", "variacoes", "simples", "servicos"].includes(tipo)) {
        return tipo;
    }
    if (produto?.produtoProducao) {
        return "fabricado";
    }
    return "";
}

function tipoImportado(atual, tipoForcado) {
    if (tipoForcado === "fabricado") {
        return "fabricado";
    }
    const tipo = tipoEfetivo(atual);
    if (tipo === "fabricado") {
        return "fabricado";
    }
    if (tipo === "materia-prima" || tipo === "variacoes" || tipo === "servicos") {
        return tipo;
    }
    return "kits";
}

export function resolverComponentes(componentes, catalogo) {
    return mesclarComponentes([], (componentes || []).map((item) => {
        const achado = acharProdutoCatalogo(catalogo, item);
        return {
            sku: String(item.sku || achado?.sku || achado?.gtin || "").trim(),
            nome: String(item.nome || achado?.nome || "").trim(),
            quantidade: numeroQtd(item.quantidade),
            origemId: digitosId(item.origemId) || digitosId(achado?.origemId)
        };
    }));
}

export function montarImportacaoKit(kit, catalogo, tipoForcado = "kits") {
    const atual = acharProdutoCatalogo(catalogo, kit);
    const tipo = tipoImportado(atual, tipoForcado);
    const nome = String(atual?.nome || kit.nome || kit.sku || "").trim()
        || (kit.origemId ? `${tipo === "fabricado" ? "Fabricado" : "Kit"} ${kit.origemId}` : "");
    return {
        ...(atual || {}),
        origemId: digitosId(atual?.origemId) || digitosId(kit.origemId),
        sku: String(atual?.sku || kit.sku || "").trim(),
        nome,
        tipoCadastro: tipo,
        tipo,
        produtoProducao: tipo === "fabricado",
        componentes: resolverComponentes(kit.componentes, catalogo),
        observacoes: atual?.observacoes || "",
        ativo: atual?.ativo !== false
    };
}

export function componenteRepetido(componentes, candidato) {
    const sku = skuChave(candidato?.sku || candidato?.gtin);
    const origem = digitosId(candidato?.origemId);
    return (componentes || []).some((item) => {
        if (sku && skuChave(item.sku) === sku) {
            return true;
        }
        return Boolean(origem) && digitosId(item.origemId) === origem;
    });
}

export const COLUNAS_COMPOSICAO = [
    "ID kit/fabricado",
    "SKU kit/fabricado",
    "Descrição kit/fabricado",
    "ID componente",
    "SKU componente",
    "Descrição componente",
    "Quantidade componente"
];

function quantidadeExportada(valor) {
    const numero = typeof valor === "number" ? valor : Number(String(valor ?? "").trim().replace(",", "."));
    return Number.isFinite(numero) && numero > 0 ? numero : 1;
}

function ehAlvoComposicao(produto, tipo) {
    const cadastro = String(produto.tipoCadastro || produto.tipo || "").toLowerCase();
    if (tipo === "fabricado") {
        return cadastro === "fabricado" || (Boolean(produto.produtoProducao) && cadastro !== "kits" && cadastro !== "kit");
    }
    if (cadastro === "fabricado" || (produto.produtoProducao && cadastro !== "kits" && cadastro !== "kit")) {
        return false;
    }
    return cadastro === "kits" || cadastro === "kit" || tipoComposto(produto) === "kits";
}

export function linhasPlanilhaComposicao(lista, tipo, catalogo = lista) {
    const alvos = (lista || []).filter((produto) => ehAlvoComposicao(produto, tipo) && componentesDoProduto(produto).length);
    const linhas = [COLUNAS_COMPOSICAO.slice()];
    alvos.forEach((produto) => {
        componentesDoProduto(produto).forEach((comp) => {
            const achado = acharProdutoCatalogo(catalogo, comp, produto.id);
            linhas.push([
                digitosId(produto.origemId),
                produto.sku || "",
                produto.nome || "",
                digitosId(comp.origemId) || digitosId(achado?.origemId),
                comp.sku || achado?.sku || "",
                comp.nome || achado?.nome || "",
                quantidadeExportada(comp.quantidade)
            ]);
        });
    });
    return { quantidade: alvos.length, linhas };
}
