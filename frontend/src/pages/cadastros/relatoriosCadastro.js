import MENU, { ehRelatorio } from "../../constants/menu";
import PERMISSOES from "../../constants/security/permissoes";
import { caminhoDa, lerCategorias, mapaContagem } from "../../constants/categoriasProdutos";
import { lerEmbalagens, rotuloStatus as rotuloEmbalagem } from "../../constants/embalagens";
import { rotuloStatus as rotuloMaquina } from "../../constants/maquinas";
import { lerMoveis, rotuloStatusMovel } from "../../constants/moveis";
import { listarTecnicos, SETORES_OS } from "../../constants/tecnicos";
import { listarVendedoresCadastro, rotuloStatus as rotuloVendedor } from "../../constants/vendedoresCadastro";
import { emPromocao } from "../../constants/precoPromocional";
import { listarClientes } from "../../services/clientes.service";
import { listarLocaisEstoque } from "../../services/estoqueLocais";
import { resumirLocalizacoes } from "../../services/localizacao";
import { listarMaquinas } from "../../services/maquina.service";
import { listarMarcas } from "../../services/marca.service";
import { listarProdutos } from "../../services/produto.service";

const PERSONALIZADOS_KEY = "erp-relatorios-cadastro-v1";
const EMPRESA_KEY = "erp-empresa-v1";

const EMPRESA_BASE = {
    razao: "TEM DE TUDO PAPELARIA, PRESENTES E PERSONALIZADOS LTDA",
    fantasia: "TEM DE TUDO",
    cnpj: "40.424.076/0001-69"
};

const NUMERICAS = new Set([
    "preco", "promo", "atacado", "estoque", "peso", "itens", "comissao",
    "custo", "custoMedio", "lucro", "margem", "produtos", "maquinas", "moveis"
]);

const GRUPOS = new Set([
    "tag", "categoria", "tipo", "local", "loja", "departamento", "setor", "equipe", "especialidade"
]);

const ROTULO_MANUTENCAO = {
    vencida: "Vencida",
    prevista: "Prevista",
    andamento: "Em manutenção"
};

export const PERMISSAO_ABA = {
    produtos: [PERMISSOES.PRODUTOS, PERMISSOES.ESTOQUE],
    contatos: [PERMISSOES.CLIENTES, PERMISSOES.FORNECEDORES],
    categorias: [PERMISSOES.CATEGORIAS, PERMISSOES.PRODUTOS],
    marcas: [PERMISSOES.MARCAS, PERMISSOES.PRODUTOS],
    vendedores: [PERMISSOES.VENDEDORES],
    tecnicos: [PERMISSOES.PRODUCAO, PERMISSOES.ORDEM_SERVICO],
    maquinas: [PERMISSOES.PRODUCAO, PERMISSOES.ESTOQUE],
    moveis: [PERMISSOES.ESTOQUE, PERMISSOES.PRODUTOS],
    embalagens: [PERMISSOES.EMBALAGENS, PERMISSOES.ESTOQUE],
    localizacoes: [PERMISSOES.ESTOQUE, PERMISSOES.PRODUTOS]
};

export function colunaNumerica(id) {
    return NUMERICAS.has(id);
}

function texto(valor) {
    const s = String(valor ?? "").trim();
    return s || "—";
}

function brl(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function qtd(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

function pct(valor) {
    return `${Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

function situacao(ativo) {
    return ativo === false ? "Inativo" : "Ativo";
}

function buscaDe(partes) {
    return partes.map((item) => String(item || "").toLowerCase()).join(" ");
}

function dataIso(valor) {
    if (!valor) {
        return "";
    }
    if (Array.isArray(valor) && valor.length >= 3) {
        const [ano, mes, dia] = valor;
        return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    }
    const encontrado = String(valor).match(/(\d{4})-(\d{2})-(\d{2})/);
    return encontrado ? `${encontrado[1]}-${encontrado[2]}-${encontrado[3]}` : "";
}

function dataBr(iso) {
    const data = dataIso(iso);
    if (!data) {
        return "—";
    }
    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano}`;
}

function base(id, extra = {}) {
    return {
        _id: String(id),
        _tags: [],
        _promo: false,
        _canal: "",
        _tipo: [],
        _data: "",
        _num: {},
        _qtd: 0,
        _maquinas: 0,
        _moveis: 0,
        _incompleto: false,
        _semCodigo: false,
        _duplicado: false,
        _semPatrimonio: false,
        _semSpec: false,
        _manutencao: "",
        ...extra
    };
}

function moedaOuTraco(valor) {
    return valor == null || Number.isNaN(Number(valor)) ? "—" : brl(valor);
}

function setorTecnico(id) {
    return SETORES_OS.find((item) => item.id === id)?.label || texto(id);
}

function norm(valor) {
    return String(valor || "").trim().toLowerCase();
}

function anunciosDe(produto) {
    const oficiais = Array.isArray(produto.anuncios) ? produto.anuncios : [];
    const manuais = Array.isArray(produto.ficha?.anunciosManuais) ? produto.ficha.anunciosManuais : [];
    return [
        ...oficiais.map((item) => ({
            canal: texto(item.canal || item.nome || "E-commerce"),
            identificador: texto(item.codigo || item.identificador || item.id),
            evento: texto(item.status || item.descricao || "Anúncio vinculado")
        })),
        ...manuais.map((item) => ({
            canal: texto(item.canal || "E-commerce"),
            identificador: texto(item.identificador),
            evento: texto(item.descricao || "Vínculo manual")
        }))
    ].filter((item) => item.canal !== "—");
}

function pendenciasProduto(produto) {
    const faltas = [];
    if (!String(produto.sku || "").trim()) {
        faltas.push("SKU");
    }
    if (!String(produto.codigoBarras || produto.gtin || "").trim()) {
        faltas.push("código de barras");
    }
    if (!String(produto.categoria || "").trim()) {
        faltas.push("categoria");
    }
    if (!String(produto.marca || produto.ficha?.marca || "").trim()) {
        faltas.push("marca");
    }
    const descricao = String(produto.observacoes || produto.ficha?.descricao || produto.ficha?.descricaoLonga || "").trim();
    if (!descricao) {
        faltas.push("descrição");
    }
    const fotos = Array.isArray(produto.fotos) ? produto.fotos.length : 0;
    if (!String(produto.imagem || "").trim() && !fotos) {
        faltas.push("imagens");
    }
    return faltas;
}

function linhaProduto(produto) {
    const tags = Array.isArray(produto.tags) ? produto.tags.map((tag) => String(tag || "").trim()).filter(Boolean) : [];
    const marca = produto.marca || produto.ficha?.marca || "";
    const nome = produto.nome || "";
    const custo = Number(produto.custo || produto.custoCompra || 0);
    const medio = Number(produto.custoMedio || 0);
    const venda = Number(produto.preco || 0);
    const baseCusto = medio > 0 ? medio : custo;
    const temCusto = baseCusto > 0;
    const lucro = temCusto ? venda - baseCusto : null;
    const margem = temCusto && venda > 0 ? (lucro / venda) * 100 : null;
    const faltas = pendenciasProduto(produto);
    const descricao = String(produto.observacoes || produto.ficha?.descricao || "").trim();
    const fotos = Array.isArray(produto.fotos) ? produto.fotos.length : 0;
    return base(produto.id || produto.sku || nome, {
        _tags: tags,
        _promo: emPromocao(produto),
        _data: dataIso(produto.criadoEm),
        _num: {
            custo,
            custoMedio: medio,
            preco: venda,
            lucro: lucro ?? 0,
            margem: margem ?? 0,
            estoque: Number(produto.estoque || 0),
            promo: Number(produto.precoPromocional || 0),
            atacado: Number(produto.precoAtacado || 0)
        },
        _incompleto: faltas.length > 0,
        _semCodigo: faltas.includes("SKU") || faltas.includes("código de barras"),
        codigo: texto(produto.origemId || produto.id),
        sku: texto(produto.sku),
        nome: texto(nome),
        barras: texto(produto.codigoBarras || produto.gtin),
        categoria: texto(produto.categoria),
        marca: texto(marca),
        unidade: texto(produto.unidade || "UN"),
        custo: brl(custo),
        custoMedio: brl(medio),
        preco: brl(venda),
        promo: emPromocao(produto) ? brl(produto.precoPromocional) : "—",
        atacado: Number(produto.precoAtacado) > 0 ? brl(produto.precoAtacado) : "—",
        lucro: moedaOuTraco(lucro),
        margem: margem == null ? "—" : pct(margem),
        estoque: qtd(produto.estoque),
        tags: tags.length ? tags.join(", ") : "—",
        descricao: descricao ? texto(descricao.slice(0, 140)) : "—",
        imagens: String(produto.imagem || "").trim() || fotos ? "Sim" : "Não",
        pendencias: faltas.length ? faltas.join(", ") : "—",
        situacao: situacao(produto.ativo),
        _busca: buscaDe([produto.origemId, produto.id, produto.sku, produto.codigoBarras, nome, produto.categoria, marca, tags.join(" "), faltas.join(" ")])
    });
}

async function carregarProdutos() {
    const lista = await listarProdutos();
    return lista.map(linhaProduto);
}

async function carregarSync() {
    const produtos = await listarProdutos().catch(() => []);
    const linhas = [];
    produtos.forEach((produto) => {
        anunciosDe(produto).forEach((anuncio) => {
            linhas.push(base(`${produto.id}-${anuncio.canal}-${anuncio.identificador}`, {
                _canal: anuncio.canal,
                _num: { estoque: Number(produto.estoque || 0) },
                produto: texto(produto.nome),
                sku: texto(produto.sku),
                canal: anuncio.canal,
                identificador: anuncio.identificador,
                estoque: qtd(produto.estoque),
                evento: anuncio.evento,
                situacao: situacao(produto.ativo),
                _busca: buscaDe([produto.nome, produto.sku, anuncio.canal, anuncio.identificador, anuncio.evento])
            }));
        });
    });
    return linhas;
}

function pendenciasContato(contato) {
    const faltas = [];
    if (!String(contato.cpfCnpj || "").trim()) {
        faltas.push("documento");
    }
    if (!String(contato.telefone || contato.celular || "").trim()) {
        faltas.push("telefone");
    }
    if (!String(contato.email || "").trim()) {
        faltas.push("e-mail");
    }
    if (!String(contato.municipio || "").trim()) {
        faltas.push("cidade");
    }
    return faltas;
}

function chaveDocumento(valor) {
    const digitos = String(valor || "").replace(/\D/g, "");
    return digitos.length >= 11 ? digitos : "";
}

function chaveNome(valor) {
    return String(valor || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function linhaContato(contato, duplicado) {
    const tipos = Array.isArray(contato.tipos) ? contato.tipos : [];
    const tipo = tipos.join(", ") || "cliente";
    const faltas = pendenciasContato(contato);
    const motivos = [];
    if (duplicado.documento) {
        motivos.push("documento repetido");
    }
    if (duplicado.nome) {
        motivos.push("nome repetido");
    }
    return base(contato.id || contato.nome, {
        _tags: tipos,
        _tipo: tipos,
        _data: dataIso(contato.dataCadastro),
        _incompleto: faltas.length > 0,
        _duplicado: motivos.length > 0,
        nome: texto(contato.nome),
        fantasia: texto(contato.fantasia),
        documento: texto(contato.cpfCnpj),
        tipo: texto(tipo),
        telefone: texto(contato.telefone || contato.celular),
        email: texto(contato.email),
        cidade: texto([contato.municipio, contato.uf].filter(Boolean).join(" / ")),
        pendencias: faltas.length ? faltas.join(", ") : "—",
        motivo: motivos.length ? motivos.join(", ") : "—",
        situacao: situacao(contato.ativo),
        _busca: buscaDe([contato.nome, contato.fantasia, contato.cpfCnpj, contato.email, contato.municipio, tipo, faltas.join(" "), motivos.join(" ")])
    });
}

async function carregarContatos() {
    const lista = await listarClientes();
    const docs = new Map();
    const nomes = new Map();
    lista.forEach((contato) => {
        const doc = chaveDocumento(contato.cpfCnpj);
        const nome = chaveNome(contato.nome);
        if (doc) {
            docs.set(doc, (docs.get(doc) || 0) + 1);
        }
        if (nome) {
            nomes.set(nome, (nomes.get(nome) || 0) + 1);
        }
    });
    return lista.map((contato) => linhaContato(contato, {
        documento: (docs.get(chaveDocumento(contato.cpfCnpj)) || 0) > 1,
        nome: (nomes.get(chaveNome(contato.nome)) || 0) > 1
    }));
}

async function carregarCategorias() {
    const lista = lerCategorias();
    const produtos = await listarProdutos().catch(() => []);
    const counts = mapaContagem(lista, produtos);
    return lista
        .map((item) => {
            const caminho = caminhoDa(lista, item.id);
            const produtosQtd = Number(counts[item.id] || 0);
            return base(item.id, {
                _qtd: produtosQtd,
                _num: { produtos: produtosQtd },
                nome: texto(item.nome),
                caminho: texto(caminho.join(" › ")),
                departamento: texto(caminho[0] || item.nome),
                produtos: qtd(produtosQtd),
                situacao: item.ativo === false ? "Inativa" : "Ativa",
                _busca: buscaDe([item.nome, caminho.join(" ")])
            });
        })
        .sort((a, b) => a.caminho.localeCompare(b.caminho, "pt-BR"));
}

async function carregarMarcas() {
    const [lista, produtos] = await Promise.all([
        listarMarcas(),
        listarProdutos().catch(() => [])
    ]);
    const counts = new Map();
    produtos.forEach((produto) => {
        const marca = norm(produto.marca || produto.ficha?.marca);
        if (!marca) {
            return;
        }
        counts.set(marca, (counts.get(marca) || 0) + 1);
    });
    return lista.map((marca) => {
        const produtosQtd = counts.get(norm(marca.nome)) || 0;
        return base(marca.id || marca.nome, {
            _qtd: produtosQtd,
            _num: { produtos: produtosQtd },
            nome: texto(marca.nome),
            fabricante: texto(marca.fabricante || marca.nome),
            produtos: qtd(produtosQtd),
            situacao: marca.ativo === false || marca.ativo === 0 ? "Inativa" : "Ativa",
            _busca: buscaDe([marca.nome, marca.fabricante, marca.descricao])
        });
    });
}

function carregarVendedores() {
    return listarVendedoresCadastro()
        .filter((item) => !item.excluido)
        .map((item) => base(item.id, {
            _num: { comissao: Number(item.comissao || 0) },
            codigo: texto(item.codigo),
            nome: texto(item.nome),
            telefone: texto(item.telefone),
            cidade: texto([item.cidade, item.uf].filter(Boolean).join(" / ")),
            unidade: texto(item.deposito),
            cargo: texto(item.cargo),
            comissao: `${Number(item.comissao || 0).toLocaleString("pt-BR")}%`,
            situacao: rotuloVendedor(item.status),
            _busca: buscaDe([item.codigo, item.nome, item.telefone, item.cidade, item.cargo, item.deposito])
        }));
}

function carregarTecnicos() {
    return listarTecnicos().map((item) => {
        const especialidade = texto(item.cargo);
        const setor = setorTecnico(item.setor);
        return base(item.id, {
            nome: texto(item.nome),
            cargo: especialidade,
            especialidade,
            setor,
            local: setor,
            telefone: texto(item.celular),
            situacao: item.ativo === false ? "Inativo" : "Ativo",
            _busca: buscaDe([item.nome, item.cargo, item.setor, item.celular])
        });
    });
}

function situacaoManutencao(item) {
    const hoje = new Date().toISOString().slice(0, 10);
    const data = dataIso(item.proxManutencao);
    if (item.status === "manutencao") {
        return data && data < hoje ? "vencida" : "andamento";
    }
    if (!data) {
        return "";
    }
    return data < hoje ? "vencida" : "prevista";
}

async function carregarMaquinas() {
    const lista = await listarMaquinas();
    return lista.map((item) => {
        const manutencao = situacaoManutencao(item);
        const proxima = dataIso(item.proxManutencao);
        return base(item.id, {
            _data: proxima || dataIso(item.dataCompra),
            _manutencao: manutencao,
            nome: texto(item.nome),
            tipo: texto(item.tipo),
            marca: texto(item.marca),
            modelo: texto(item.modelo),
            serie: texto(item.numeroSerie),
            local: texto(item.localizacao),
            manutencao: ROTULO_MANUTENCAO[manutencao] || "—",
            proxima: dataBr(proxima),
            situacao: rotuloMaquina(item.status),
            _busca: buscaDe([item.nome, item.tipo, item.marca, item.modelo, item.localizacao, item.numeroSerie, ROTULO_MANUTENCAO[manutencao]])
        });
    });
}

function carregarMoveis() {
    return lerMoveis().map((item) => {
        const patrimonio = String(item.patrimonio || item.codigo || item.plaqueta || "").trim();
        return base(item.id, {
            _semPatrimonio: !patrimonio,
            nome: texto(item.nome),
            tipo: texto(item.tipo),
            setor: texto(item.setor),
            loja: texto(item.loja),
            local: texto(item.loja),
            patrimonio: texto(patrimonio),
            situacao: rotuloStatusMovel(item.status),
            _busca: buscaDe([item.nome, item.tipo, item.setor, item.loja, patrimonio])
        });
    });
}

function medidasDe(emb) {
    const c = Number(emb.comprimento || 0);
    const l = Number(emb.largura || 0);
    const a = Number(emb.altura || 0);
    if (!c && !l && !a) {
        return "—";
    }
    return `${c} × ${l} × ${a} cm`;
}

function capacidadeDe(emb) {
    if (emb.capacidade) {
        return texto(emb.capacidade);
    }
    const c = Number(emb.comprimento || 0);
    const l = Number(emb.largura || 0);
    const a = Number(emb.altura || 0);
    if (!c || !l || !a) {
        return "—";
    }
    const litros = (c * l * a) / 1000;
    return `${litros.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L`;
}

function carregarEmbalagens() {
    return lerEmbalagens().map((item) => {
        const medidas = medidasDe(item);
        const peso = Number(item.peso || 0);
        const semSpec = medidas === "—" && peso <= 0;
        return base(item.id, {
            _semSpec: semSpec,
            _num: { peso },
            codigo: texto(item.codigo),
            nome: texto(item.nome),
            tipo: texto(item.tipo),
            medidas,
            capacidade: capacidadeDe(item),
            peso: peso > 0 ? `${peso.toLocaleString("pt-BR")} kg` : "—",
            situacao: rotuloEmbalagem(item.status),
            _busca: buscaDe([item.codigo, item.nome, item.tipo, item.origem, medidas])
        });
    });
}

async function carregarLocalizacoes() {
    const [produtos, maquinas, locais] = await Promise.all([
        listarProdutos().catch(() => []),
        listarMaquinas().catch(() => []),
        listarLocaisEstoque().catch(() => [])
    ]);
    const mapa = new Map();
    function garantir(nome) {
        const rotulo = String(nome || "").trim() || "Sem localização";
        const chave = rotulo.toLowerCase();
        if (!mapa.has(chave)) {
            mapa.set(chave, {
                local: rotulo,
                itens: 0,
                estoque: 0,
                maquinas: 0,
                moveis: 0,
                situacaoEstoque: ""
            });
        }
        return mapa.get(chave);
    }
    resumirLocalizacoes(produtos).forEach((grupo) => {
        const item = garantir(grupo.localizacao);
        item.itens += Number(grupo.qtd || 0);
        item.estoque += Number(grupo.estoque || 0);
        item.situacaoEstoque = grupo.status?.nome || item.situacaoEstoque;
    });
    (locais || []).forEach((local) => garantir(local.nome));
    maquinas.forEach((item) => {
        garantir(item.localizacao || "Sem localização").maquinas += 1;
    });
    lerMoveis().forEach((item) => {
        garantir(item.loja || "Sem localização").moveis += 1;
    });
    return [...mapa.values()]
        .map((item) => {
            let situacaoLocal = "Sem itens";
            if (item.itens > 0) {
                situacaoLocal = item.situacaoEstoque || "Com produtos";
            } else if (item.maquinas || item.moveis) {
                situacaoLocal = "Com bens";
            }
            return base(item.local, {
                _qtd: item.itens,
                _maquinas: item.maquinas,
                _moveis: item.moveis,
                _num: {
                    itens: item.itens,
                    estoque: item.estoque,
                    maquinas: item.maquinas,
                    moveis: item.moveis
                },
                local: texto(item.local),
                itens: qtd(item.itens),
                estoque: qtd(item.estoque),
                maquinas: qtd(item.maquinas),
                moveis: qtd(item.moveis),
                situacao: situacaoLocal,
                _busca: buscaDe([item.local, situacaoLocal])
            });
        })
        .sort((a, b) => a.local.localeCompare(b.local, "pt-BR"));
}

const LOADERS = {
    produtos: carregarProdutos,
    sync: carregarSync,
    contatos: carregarContatos,
    categorias: carregarCategorias,
    marcas: carregarMarcas,
    vendedores: () => Promise.resolve(carregarVendedores()),
    tecnicos: () => Promise.resolve(carregarTecnicos()),
    maquinas: carregarMaquinas,
    moveis: () => Promise.resolve(carregarMoveis()),
    embalagens: () => Promise.resolve(carregarEmbalagens()),
    localizacoes: carregarLocalizacoes
};

const FILTRO = {
    situacao: { id: "situacao", rotulo: "Situação", campo: "situacao" },
    categoria: { id: "categoria", rotulo: "Categoria", campo: "categoria" },
    marca: { id: "marca", rotulo: "Marca", campo: "marca" },
    tipo: { id: "tipo", rotulo: "Tipo", campo: "tipo" },
    tipoContato: { id: "tipo", rotulo: "Tipo", campo: "_tipo" },
    setor: { id: "setor", rotulo: "Setor", campo: "setor" },
    local: { id: "local", rotulo: "Local", campo: "local" },
    loja: { id: "loja", rotulo: "Loja", campo: "loja" },
    unidade: { id: "unidade", rotulo: "Unidade", campo: "unidade" },
    canal: { id: "canal", rotulo: "Canal", campo: "canal" },
    departamento: { id: "departamento", rotulo: "Departamento", campo: "departamento" },
    periodo: { id: "periodo", rotulo: "Período", campo: "_data" }
};

export const FONTES = [
    {
        id: "produtos",
        aba: "produtos",
        nome: "Produtos",
        promocao: true,
        filtros: [FILTRO.situacao, FILTRO.categoria, FILTRO.marca, FILTRO.periodo],
        colunas: [
            ["codigo", "Código"],
            ["nome", "Nome"],
            ["sku", "SKU"],
            ["barras", "Código de barras"],
            ["categoria", "Categoria"],
            ["marca", "Marca"],
            ["unidade", "Unidade"],
            ["custo", "Preço de custo"],
            ["custoMedio", "Custo médio"],
            ["preco", "Preço de venda"],
            ["lucro", "Lucro bruto"],
            ["margem", "Margem"],
            ["promo", "Preço promocional"],
            ["atacado", "Preço de atacado"],
            ["estoque", "Estoque"],
            ["tags", "Tags"],
            ["descricao", "Descrição"],
            ["imagens", "Imagens"],
            ["pendencias", "Pendências"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "sync",
        aba: "produtos",
        nome: "E-commerce",
        filtros: [FILTRO.canal, FILTRO.situacao],
        colunas: [
            ["produto", "Produto"],
            ["sku", "SKU"],
            ["canal", "Canal"],
            ["identificador", "Identificador"],
            ["evento", "Sincronização"],
            ["estoque", "Estoque"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "contatos",
        aba: "contatos",
        nome: "Contatos",
        filtros: [FILTRO.situacao, FILTRO.tipoContato, FILTRO.periodo],
        colunas: [
            ["nome", "Nome"],
            ["fantasia", "Fantasia"],
            ["documento", "CPF / CNPJ"],
            ["tipo", "Tipo"],
            ["telefone", "Telefone"],
            ["email", "E-mail"],
            ["cidade", "Cidade"],
            ["pendencias", "Pendências"],
            ["motivo", "Duplicidade"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "categorias",
        aba: "categorias",
        nome: "Categorias",
        filtros: [FILTRO.situacao, FILTRO.departamento],
        colunas: [
            ["nome", "Categoria"],
            ["caminho", "Caminho"],
            ["departamento", "Departamento"],
            ["produtos", "Produtos"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "marcas",
        aba: "marcas",
        nome: "Marcas",
        filtros: [FILTRO.situacao],
        colunas: [
            ["nome", "Marca"],
            ["fabricante", "Fabricante"],
            ["produtos", "Produtos"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "vendedores",
        aba: "vendedores",
        nome: "Vendedores",
        filtros: [FILTRO.situacao, FILTRO.unidade],
        colunas: [
            ["codigo", "Código"],
            ["nome", "Nome"],
            ["telefone", "Telefone"],
            ["cidade", "Cidade"],
            ["unidade", "Unidade"],
            ["cargo", "Cargo"],
            ["comissao", "Comissão"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "tecnicos",
        aba: "tecnicos",
        nome: "Técnicos",
        filtros: [FILTRO.situacao, FILTRO.setor],
        colunas: [
            ["nome", "Nome"],
            ["especialidade", "Especialidade"],
            ["setor", "Setor"],
            ["telefone", "Telefone"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "maquinas",
        aba: "maquinas",
        nome: "Máquinas",
        filtros: [FILTRO.situacao, FILTRO.tipo, FILTRO.marca, FILTRO.local, FILTRO.periodo],
        colunas: [
            ["nome", "Máquina"],
            ["tipo", "Tipo"],
            ["marca", "Marca"],
            ["modelo", "Modelo"],
            ["serie", "Nº de série"],
            ["local", "Local"],
            ["manutencao", "Manutenção"],
            ["proxima", "Próxima manutenção"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "moveis",
        aba: "moveis",
        nome: "Móveis",
        filtros: [FILTRO.situacao, FILTRO.tipo, FILTRO.loja],
        colunas: [
            ["nome", "Móvel"],
            ["tipo", "Categoria"],
            ["setor", "Setor"],
            ["loja", "Localização"],
            ["patrimonio", "Patrimônio"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "embalagens",
        aba: "embalagens",
        nome: "Embalagens",
        filtros: [FILTRO.situacao, FILTRO.tipo],
        colunas: [
            ["codigo", "Código"],
            ["nome", "Embalagem"],
            ["tipo", "Tipo"],
            ["medidas", "Dimensões"],
            ["capacidade", "Capacidade"],
            ["peso", "Peso"],
            ["situacao", "Status"]
        ]
    },
    {
        id: "localizacoes",
        aba: "localizacoes",
        nome: "Localizações",
        filtros: [FILTRO.situacao],
        colunas: [
            ["local", "Localização"],
            ["itens", "Produtos"],
            ["estoque", "Estoque"],
            ["maquinas", "Máquinas"],
            ["moveis", "Móveis"],
            ["situacao", "Status"]
        ]
    }
];

export function rotuloColuna(id, fonteId) {
    if (id === "_grupo") {
        return "Grupo";
    }
    const fonte = FONTES.find((item) => item.id === fonteId);
    const coluna = fonte?.colunas.find((item) => item[0] === id);
    return coluna ? coluna[1] : id;
}

export function fontePorId(id) {
    return FONTES.find((fonte) => fonte.id === id) || FONTES[0];
}

export function filtrosVisiveis(def) {
    if (!def) {
        return [];
    }
    const fonte = fontePorId(def.fonte);
    return (fonte.filtros || []).filter((filtro) => {
        if (filtro.id === "situacao" && (def.criterio === "ativo" || def.criterio === "inativo")) {
            return false;
        }
        if (filtro.id === "tipo" && def.tipoContato) {
            return false;
        }
        return true;
    });
}

export const ABAS = [
    { id: "produtos", nome: "Produtos" },
    { id: "contatos", nome: "Contatos" },
    { id: "categorias", nome: "Categorias" },
    { id: "marcas", nome: "Marcas" },
    { id: "vendedores", nome: "Vendedores" },
    { id: "tecnicos", nome: "Técnicos" },
    { id: "maquinas", nome: "Máquinas" },
    { id: "moveis", nome: "Móveis" },
    { id: "embalagens", nome: "Embalagens" },
    { id: "localizacoes", nome: "Localizações" }
];

const FIXOS = [
    {
        codigo: "produtos",
        aba: "produtos",
        prioridade: true,
        nome: "Relatório geral de produtos",
        texto: "Código, nome, SKU, código de barras, categoria, marca, preços e status.",
        fonte: "produtos",
        colunas: ["codigo", "nome", "sku", "barras", "categoria", "marca", "custo", "preco", "situacao"]
    },
    {
        codigo: "produtos-categoria",
        aba: "produtos",
        nome: "Produtos por categoria",
        texto: "Agrupa os produtos por Papelaria, Presentes, Artesanato, Aviamentos e demais categorias.",
        fonte: "produtos",
        colunas: ["codigo", "nome", "sku", "marca", "preco", "estoque", "situacao"],
        agrupar: "categoria"
    },
    {
        codigo: "produtos-sem-codigo",
        aba: "produtos",
        nome: "Produtos sem código de barras ou SKU",
        texto: "Identifica produtos com código de barras ou SKU ausente.",
        fonte: "produtos",
        colunas: ["codigo", "nome", "sku", "barras", "categoria", "pendencias", "situacao"],
        criterio: "semCodigo"
    },
    {
        codigo: "precos",
        aba: "produtos",
        prioridade: true,
        nome: "Relatório de preços e margens",
        texto: "Preço de custo, custo médio, preço de venda, lucro bruto estimado e margem percentual.",
        fonte: "produtos",
        colunas: ["codigo", "nome", "sku", "custo", "custoMedio", "preco", "lucro", "margem"]
    },
    {
        codigo: "sync",
        aba: "produtos",
        nome: "Produtos vinculados ao e-commerce",
        texto: "Anúncios, canal de venda, identificador externo e situação da sincronização.",
        fonte: "sync",
        colunas: ["produto", "sku", "canal", "identificador", "evento", "estoque", "situacao"]
    },
    {
        codigo: "incompletos-produtos",
        aba: "produtos",
        prioridade: true,
        nome: "Produtos com cadastro incompleto",
        texto: "Produtos sem categoria, marca, descrição, imagens ou identificação.",
        fonte: "produtos",
        colunas: ["codigo", "nome", "sku", "categoria", "marca", "imagens", "pendencias", "situacao"],
        criterio: "incompleto"
    },
    {
        codigo: "contatos",
        aba: "contatos",
        prioridade: true,
        nome: "Clientes e fornecedores",
        texto: "Lista geral de contatos com documento, telefone, cidade e tipo.",
        fonte: "contatos",
        colunas: ["nome", "documento", "tipo", "telefone", "email", "cidade", "situacao"]
    },
    {
        codigo: "clientes",
        aba: "contatos",
        nome: "Contatos por tipo — clientes",
        texto: "Somente contatos marcados como cliente.",
        fonte: "contatos",
        colunas: ["nome", "fantasia", "documento", "telefone", "email", "cidade", "situacao"],
        tipoContato: "cliente"
    },
    {
        codigo: "fornecedores",
        aba: "contatos",
        nome: "Contatos por tipo — fornecedores",
        texto: "Somente contatos marcados como fornecedor.",
        fonte: "contatos",
        colunas: ["nome", "fantasia", "documento", "telefone", "email", "cidade", "situacao"],
        tipoContato: "fornecedor"
    },
    {
        codigo: "incompletos-contatos",
        aba: "contatos",
        prioridade: true,
        nome: "Cadastros incompletos",
        texto: "Contatos sem documento, telefone, e-mail ou cidade.",
        fonte: "contatos",
        colunas: ["nome", "documento", "tipo", "telefone", "email", "cidade", "pendencias", "situacao"],
        criterio: "incompleto"
    },
    {
        codigo: "duplicados-contatos",
        aba: "contatos",
        nome: "Contatos duplicados",
        texto: "Contatos com o mesmo documento ou o mesmo nome.",
        fonte: "contatos",
        colunas: ["nome", "documento", "tipo", "telefone", "email", "cidade", "motivo"],
        criterio: "duplicado"
    },
    {
        codigo: "categorias",
        aba: "categorias",
        nome: "Lista de categorias",
        texto: "Categorias cadastradas, caminho e quantidade de produtos.",
        fonte: "categorias",
        colunas: ["nome", "departamento", "produtos", "situacao"]
    },
    {
        codigo: "categorias-departamento",
        aba: "categorias",
        nome: "Categorias por departamento",
        texto: "Agrupa as categorias pela raiz da árvore, como Papelaria e Presentes.",
        fonte: "categorias",
        colunas: ["nome", "caminho", "produtos", "situacao"],
        agrupar: "departamento"
    },
    {
        codigo: "categorias-vazias",
        aba: "categorias",
        nome: "Categorias sem produtos",
        texto: "Categorias que não têm produtos vinculados, nem nas subcategorias.",
        fonte: "categorias",
        colunas: ["nome", "caminho", "departamento", "situacao"],
        criterio: "semProdutos"
    },
    {
        codigo: "categorias-arvore",
        aba: "categorias",
        nome: "Árvore de categorias",
        texto: "Hierarquia completa, do departamento até a subcategoria.",
        fonte: "categorias",
        colunas: ["caminho", "nome", "produtos", "situacao"]
    },
    {
        codigo: "marcas",
        aba: "marcas",
        nome: "Lista de marcas",
        texto: "Marcas cadastradas e a situação de cada uma.",
        fonte: "marcas",
        colunas: ["nome", "fabricante", "situacao"]
    },
    {
        codigo: "marcas-produtos",
        aba: "marcas",
        nome: "Produtos por marca",
        texto: "Quantidade de produtos vinculados a cada marca.",
        fonte: "marcas",
        colunas: ["nome", "fabricante", "produtos", "situacao"]
    },
    {
        codigo: "marcas-vazias",
        aba: "marcas",
        nome: "Marcas sem produtos",
        texto: "Marcas cadastradas que ainda não têm produto vinculado.",
        fonte: "marcas",
        colunas: ["nome", "fabricante", "situacao"],
        criterio: "semProdutos"
    },
    {
        codigo: "vendedores",
        aba: "vendedores",
        nome: "Lista de vendedores",
        texto: "Equipe de vendas, contato, unidade e comissão.",
        fonte: "vendedores",
        colunas: ["codigo", "nome", "telefone", "cidade", "unidade", "cargo", "comissao", "situacao"]
    },
    {
        codigo: "vendedores-ativos",
        aba: "vendedores",
        nome: "Vendedores ativos",
        texto: "Somente vendedores com situação ativa.",
        fonte: "vendedores",
        colunas: ["codigo", "nome", "telefone", "unidade", "cargo", "comissao"],
        criterio: "ativo"
    },
    {
        codigo: "vendedores-inativos",
        aba: "vendedores",
        nome: "Vendedores inativos",
        texto: "Somente vendedores com situação inativa.",
        fonte: "vendedores",
        colunas: ["codigo", "nome", "telefone", "unidade", "cargo", "situacao"],
        criterio: "inativo"
    },
    {
        codigo: "vendedores-equipe",
        aba: "vendedores",
        nome: "Vendedores por unidade",
        texto: "Agrupa a equipe pela unidade da loja.",
        fonte: "vendedores",
        colunas: ["codigo", "nome", "cargo", "telefone", "cidade", "situacao"],
        agrupar: "equipe"
    },
    {
        codigo: "tecnicos",
        aba: "tecnicos",
        nome: "Lista de técnicos",
        texto: "Técnicos, especialidade e setor de atuação.",
        fonte: "tecnicos",
        colunas: ["nome", "especialidade", "setor", "telefone", "situacao"]
    },
    {
        codigo: "tecnicos-especialidade",
        aba: "tecnicos",
        nome: "Técnicos por especialidade",
        texto: "Agrupa os técnicos pela especialidade do cargo.",
        fonte: "tecnicos",
        colunas: ["nome", "setor", "telefone", "situacao"],
        agrupar: "especialidade"
    },
    {
        codigo: "tecnicos-ativos",
        aba: "tecnicos",
        nome: "Técnicos ativos",
        texto: "Somente técnicos ativos.",
        fonte: "tecnicos",
        colunas: ["nome", "especialidade", "setor", "telefone"],
        criterio: "ativo"
    },
    {
        codigo: "tecnicos-inativos",
        aba: "tecnicos",
        nome: "Técnicos inativos",
        texto: "Somente técnicos inativos.",
        fonte: "tecnicos",
        colunas: ["nome", "especialidade", "setor", "telefone", "situacao"],
        criterio: "inativo"
    },
    {
        codigo: "tecnicos-local",
        aba: "tecnicos",
        nome: "Técnicos por setor",
        texto: "Agrupa os técnicos pelo setor em que atuam.",
        fonte: "tecnicos",
        colunas: ["nome", "especialidade", "telefone", "situacao"],
        agrupar: "setor"
    },
    {
        codigo: "maquinas",
        aba: "maquinas",
        prioridade: true,
        nome: "Inventário de máquinas",
        texto: "Equipamentos, tipo, modelo, número de série, local e situação.",
        fonte: "maquinas",
        colunas: ["nome", "tipo", "marca", "modelo", "serie", "local", "situacao"]
    },
    {
        codigo: "maquinas-tipo",
        aba: "maquinas",
        nome: "Máquinas por tipo e localização",
        texto: "Agrupa o inventário pelo tipo e mostra o local de cada equipamento.",
        fonte: "maquinas",
        colunas: ["nome", "marca", "modelo", "local", "situacao"],
        agrupar: "tipo"
    },
    {
        codigo: "maquinas-inativas",
        aba: "maquinas",
        nome: "Máquinas inativas",
        texto: "Equipamentos com situação inativa.",
        fonte: "maquinas",
        colunas: ["nome", "tipo", "marca", "modelo", "local", "situacao"],
        criterio: "inativo"
    },
    {
        codigo: "maquinas-manutencao",
        aba: "maquinas",
        nome: "Manutenção prevista ou vencida",
        texto: "Máquinas em manutenção, com previsão ou com a data já vencida.",
        fonte: "maquinas",
        colunas: ["nome", "tipo", "local", "manutencao", "proxima", "situacao"],
        criterio: "manutencao"
    },
    {
        codigo: "moveis",
        aba: "moveis",
        nome: "Inventário de móveis",
        texto: "Móveis da loja, categoria, setor e situação.",
        fonte: "moveis",
        colunas: ["nome", "tipo", "setor", "loja", "patrimonio", "situacao"]
    },
    {
        codigo: "moveis-local",
        aba: "moveis",
        nome: "Móveis por localização",
        texto: "Agrupa os móveis pela loja.",
        fonte: "moveis",
        colunas: ["nome", "tipo", "setor", "patrimonio", "situacao"],
        agrupar: "loja"
    },
    {
        codigo: "moveis-tipo",
        aba: "moveis",
        nome: "Móveis por categoria",
        texto: "Agrupa os móveis por prateleira, nicho, balcão e demais tipos.",
        fonte: "moveis",
        colunas: ["nome", "setor", "loja", "patrimonio", "situacao"],
        agrupar: "tipo"
    },
    {
        codigo: "moveis-sem-patrimonio",
        aba: "moveis",
        nome: "Móveis sem identificação patrimonial",
        texto: "Itens sem código, plaqueta ou número de patrimônio.",
        fonte: "moveis",
        colunas: ["nome", "tipo", "setor", "loja", "patrimonio", "situacao"],
        criterio: "semPatrimonio"
    },
    {
        codigo: "embalagens",
        aba: "embalagens",
        nome: "Lista de embalagens",
        texto: "Embalagens cadastradas, tipo e situação.",
        fonte: "embalagens",
        colunas: ["codigo", "nome", "tipo", "situacao"]
    },
    {
        codigo: "embalagens-medidas",
        aba: "embalagens",
        nome: "Dimensões e capacidades",
        texto: "Medidas, volume estimado e peso de cada embalagem.",
        fonte: "embalagens",
        colunas: ["codigo", "nome", "tipo", "medidas", "capacidade", "peso"]
    },
    {
        codigo: "embalagens-tipo",
        aba: "embalagens",
        nome: "Embalagens por tipo",
        texto: "Agrupa caixas, envelopes e demais tipos.",
        fonte: "embalagens",
        colunas: ["codigo", "nome", "medidas", "peso", "situacao"],
        agrupar: "tipo"
    },
    {
        codigo: "embalagens-sem-spec",
        aba: "embalagens",
        nome: "Embalagens sem especificações",
        texto: "Cadastros sem dimensões e sem peso informado.",
        fonte: "embalagens",
        colunas: ["codigo", "nome", "tipo", "medidas", "peso", "situacao"],
        criterio: "semEspecificacao"
    },
    {
        codigo: "localizacoes",
        aba: "localizacoes",
        nome: "Lista de localizações",
        texto: "Locais de estoque, loja e produção com o que está vinculado.",
        fonte: "localizacoes",
        colunas: ["local", "itens", "estoque", "maquinas", "moveis", "situacao"]
    },
    {
        codigo: "localizacoes-produtos",
        aba: "localizacoes",
        nome: "Produtos por localização",
        texto: "Quantidade de produtos e estoque em cada local.",
        fonte: "localizacoes",
        colunas: ["local", "itens", "estoque", "situacao"]
    },
    {
        codigo: "localizacoes-bens",
        aba: "localizacoes",
        nome: "Máquinas e móveis por local",
        texto: "Quantidade de máquinas e móveis vinculados a cada local.",
        fonte: "localizacoes",
        colunas: ["local", "maquinas", "moveis", "itens", "situacao"]
    },
    {
        codigo: "localizacoes-vazias",
        aba: "localizacoes",
        nome: "Localizações sem itens",
        texto: "Locais cadastrados sem produto, máquina ou móvel vinculado.",
        fonte: "localizacoes",
        colunas: ["local", "itens", "maquinas", "moveis", "situacao"],
        criterio: "semItens"
    }
];

export function lerPersonalizados() {
    try {
        const bruto = JSON.parse(localStorage.getItem(PERSONALIZADOS_KEY) || "[]");
        return Array.isArray(bruto) ? bruto.filter((item) => item && item.id && item.nome) : [];
    } catch {
        return [];
    }
}

function gravarPersonalizados(lista) {
    localStorage.setItem(PERSONALIZADOS_KEY, JSON.stringify(lista));
    return lista;
}

export function salvarPersonalizado(dados) {
    const lista = lerPersonalizados();
    const fonte = fontePorId(dados.fonte);
    const colunas = (dados.colunas || []).filter((id) => fonte.colunas.some((coluna) => coluna[0] === id));
    let agrupar = GRUPOS.has(dados.agrupar) ? dados.agrupar : "";
    if (agrupar === "tag" && fonte.id !== "produtos") {
        agrupar = "";
    }
    const anterior = lista.find((item) => item.id === dados.id);
    const item = {
        id: dados.id || `p${Date.now()}`,
        nome: String(dados.nome || "").trim(),
        fonte: fonte.id,
        colunas: colunas.length ? colunas : [fonte.colunas[0][0]],
        agrupar,
        criterio: dados.criterio || "",
        tipoContato: dados.tipoContato || "",
        filtros: dados.filtros || {},
        ordenar: dados.ordenar?.coluna ? { coluna: dados.ordenar.coluna, dir: dados.ordenar.dir === "desc" ? "desc" : "asc" } : null,
        criadoEm: anterior?.criadoEm || new Date().toISOString()
    };
    gravarPersonalizados([item, ...lista.filter((atual) => atual.id !== item.id)]);
    return item;
}

export function excluirPersonalizado(id) {
    gravarPersonalizados(lerPersonalizados().filter((item) => item.id !== id));
}

function personalizadoParaRelatorio(item) {
    const fonte = fontePorId(item.fonte);
    return {
        codigo: item.id,
        aba: fonte.aba,
        nome: item.nome,
        texto: "Relatório personalizado, com as colunas e filtros salvos.",
        fonte: fonte.id,
        colunas: item.colunas,
        agrupar: item.agrupar || "",
        criterio: item.criterio || "",
        tipoContato: item.tipoContato || "",
        filtros: item.filtros || {},
        ordenar: item.ordenar || null,
        personalizado: true
    };
}

export function relatoriosDaAba(aba) {
    const salvos = lerPersonalizados().map(personalizadoParaRelatorio).filter((item) => item.aba === aba);
    const fixos = FIXOS.filter((item) => item.aba === aba);
    const prioridade = fixos.filter((item) => item.prioridade);
    const resto = fixos.filter((item) => !item.prioridade);
    return [...prioridade, ...resto, ...salvos];
}

export function relatorioPorCodigo(codigo) {
    if (!codigo) {
        return null;
    }
    const fixo = FIXOS.find((item) => item.codigo === codigo);
    if (fixo) {
        return fixo;
    }
    const salvo = lerPersonalizados().find((item) => item.id === codigo);
    return salvo ? personalizadoParaRelatorio(salvo) : null;
}

export function outrosRelatorios() {
    return MENU.flatMap((grupo) =>
        (grupo.itens || [])
            .filter((item) => ehRelatorio(item) && !String(item.rota || "").startsWith("/relatorio/cadastros"))
            .map((item) => ({
                nome: grupo.titulo,
                rota: item.rota
            }))
    );
}

export async function carregarLinhas(fonte) {
    const loader = LOADERS[fonte];
    if (!loader) {
        return [];
    }
    const linhas = await loader();
    return Array.isArray(linhas) ? linhas : [];
}

function passaCriterio(linha, def) {
    if (def?.tipoContato && !(linha._tipo || []).includes(def.tipoContato)) {
        return false;
    }
    switch (def?.criterio) {
        case "incompleto":
            return Boolean(linha._incompleto);
        case "semCodigo":
            return Boolean(linha._semCodigo);
        case "semProdutos":
            return Number(linha._qtd || 0) === 0;
        case "duplicado":
            return Boolean(linha._duplicado);
        case "semPatrimonio":
            return Boolean(linha._semPatrimonio);
        case "semEspecificacao":
            return Boolean(linha._semSpec);
        case "manutencao":
            return linha._manutencao === "vencida" || linha._manutencao === "prevista" || linha._manutencao === "andamento";
        case "semItens":
            return Number(linha._qtd || 0) === 0 && Number(linha._maquinas || 0) === 0 && Number(linha._moveis || 0) === 0;
        case "ativo":
            return /^ativ/i.test(String(linha.situacao || ""));
        case "inativo":
            return /inativ/i.test(String(linha.situacao || ""));
        default:
            return true;
    }
}

function passaCampo(linha, campo, valor) {
    if (!valor || valor === "todos" || valor === "todas") {
        return true;
    }
    const atual = linha[campo];
    if (Array.isArray(atual)) {
        return atual.includes(valor);
    }
    return atual === valor;
}

function comparar(a, b, coluna, dir) {
    const sinal = dir === "desc" ? -1 : 1;
    const na = a._num?.[coluna];
    const nb = b._num?.[coluna];
    if (na != null || nb != null) {
        return ((Number(na) || 0) - (Number(nb) || 0)) * sinal;
    }
    return String(a[coluna] || "").localeCompare(String(b[coluna] || ""), "pt-BR", { numeric: true }) * sinal;
}

function chavesGrupo(linha, agrupar) {
    if (agrupar === "tag") {
        return linha._tags?.length ? linha._tags : ["Sem tag"];
    }
    const campo = {
        categoria: "categoria",
        tipo: "tipo",
        local: "local",
        loja: "loja",
        departamento: "departamento",
        setor: "setor",
        equipe: "unidade",
        especialidade: "especialidade"
    }[agrupar];
    if (!campo) {
        return null;
    }
    const valor = linha[campo];
    return [valor && valor !== "—" ? valor : "Sem informação"];
}

export function aplicarRelatorio(linhas, def, filtros = {}) {
    const fonte = fontePorId(def?.fonte);
    let lista = (Array.isArray(linhas) ? linhas : []).filter((linha) => passaCriterio(linha, def));
    if (filtros.soPromocao && fonte.promocao) {
        lista = lista.filter((linha) => linha._promo);
    }
    const temPeriodo = (fonte.filtros || []).some((filtro) => filtro.id === "periodo");
    if (temPeriodo && (filtros.de || filtros.ate)) {
        lista = lista.filter((linha) => {
            const data = String(linha._data || "");
            if (!data) {
                return false;
            }
            if (filtros.de && data < filtros.de) {
                return false;
            }
            if (filtros.ate && data > filtros.ate) {
                return false;
            }
            return true;
        });
    }
    (fonte.filtros || []).forEach((filtro) => {
        if (filtro.id === "periodo") {
            return;
        }
        const valor = filtros.campos?.[filtro.id];
        if (valor) {
            lista = lista.filter((linha) => passaCampo(linha, filtro.campo, valor));
        }
    });
    const termo = String(filtros.busca || "").trim().toLowerCase();
    if (termo) {
        lista = lista.filter((linha) => String(linha._busca || "").includes(termo));
    }
    if (filtros.ordenar?.coluna) {
        const { coluna, dir } = filtros.ordenar;
        lista = [...lista].sort((a, b) => comparar(a, b, coluna, dir));
    }
    const agrupar = def?.agrupar || "";
    if (!agrupar) {
        return [{ titulo: "", linhas: lista }];
    }
    const mapa = new Map();
    lista.forEach((linha) => {
        (chavesGrupo(linha, agrupar) || [""]).forEach((chave) => {
            if (!mapa.has(chave)) {
                mapa.set(chave, []);
            }
            mapa.get(chave).push(linha);
        });
    });
    return [...mapa.entries()]
        .sort((a, b) => {
            const semA = a[0] === "Sem tag" || a[0] === "Sem informação";
            const semB = b[0] === "Sem tag" || b[0] === "Sem informação";
            if (semA !== semB) {
                return semA ? 1 : -1;
            }
            return a[0].localeCompare(b[0], "pt-BR");
        })
        .map(([titulo, rows]) => ({ titulo, linhas: rows }));
}

export function opcoesDe(linhas, campo) {
    const nomes = new Set();
    (linhas || []).forEach((linha) => {
        const valor = linha[campo];
        const lista = Array.isArray(valor) ? valor : [valor];
        lista.forEach((item) => {
            const rotulo = String(item || "").trim();
            if (rotulo && rotulo !== "—") {
                nomes.add(rotulo);
            }
        });
    });
    return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function canaisDe(linhas) {
    return opcoesDe(linhas, "_canal");
}

export function dadosEmpresa() {
    try {
        const bruto = JSON.parse(localStorage.getItem(EMPRESA_KEY) || "null") || {};
        return {
            fantasia: bruto.fantasia || EMPRESA_BASE.fantasia,
            razao: bruto.razao || EMPRESA_BASE.razao,
            cnpj: bruto.cnpj || EMPRESA_BASE.cnpj
        };
    } catch {
        return { ...EMPRESA_BASE };
    }
}

export function nomeArquivo(nome) {
    const slug = String(nome || "relatorio")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    return slug || "relatorio";
}

export function linhasExportacao(grupos) {
    const lista = Array.isArray(grupos) ? grupos : [];
    const temGrupo = lista.some((grupo) => grupo.titulo);
    return lista.flatMap((grupo) => grupo.linhas.map((linha) => (
        temGrupo ? { ...linha, _grupo: grupo.titulo } : linha
    )));
}

function colunasExportacao(fonte, colunas, temGrupo) {
    const ids = temGrupo ? ["_grupo", ...colunas] : colunas;
    return ids.map((id) => ({ id, rotulo: rotuloColuna(id, fonte) }));
}

function csvCelula(valor) {
    const s = String(valor ?? "");
    if (/[;"\n]/.test(s)) {
        return `"${s.replace(/"/g, "\"\"")}"`;
    }
    return s;
}

export function baixarCsv(nome, fonte, colunas, grupos) {
    const linhas = linhasExportacao(grupos);
    const defs = colunasExportacao(fonte, colunas, grupos.some((grupo) => grupo.titulo));
    const cabecalho = defs.map((coluna) => csvCelula(coluna.rotulo)).join(";");
    const corpo = linhas.map((linha) => defs.map((coluna) => csvCelula(linha[coluna.id] || "—")).join(";")).join("\n");
    const blob = new Blob([`\uFEFF${cabecalho}\n${corpo}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${nome}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}

export async function baixarExcel(nome, fonte, colunas, grupos) {
    const { exportArray } = await import("../../framework/todos/utils/exportExcel");
    const linhas = linhasExportacao(grupos);
    const defs = colunasExportacao(fonte, colunas, grupos.some((grupo) => grupo.titulo));
    exportArray(
        linhas,
        nome,
        defs.map((coluna) => ({ header: coluna.rotulo, key: coluna.id }))
    );
}

export async function baixarPdf(nome, titulo, fonte, colunas, grupos) {
    const { exportPDF } = await import("../../framework/todos/utils/exportPDF");
    const empresa = dadosEmpresa();
    const linhas = linhasExportacao(grupos);
    const defs = colunasExportacao(fonte, colunas, grupos.some((grupo) => grupo.titulo));
    const emitido = new Date().toLocaleString("pt-BR");
    exportPDF({
        fileName: nome,
        title: titulo,
        subtitle: `${empresa.fantasia} · CNPJ ${empresa.cnpj} · Emitido em ${emitido}`,
        author: empresa.fantasia,
        subject: titulo,
        orientation: defs.length > 7 ? "landscape" : "portrait",
        columns: defs.map((coluna) => ({ header: coluna.rotulo, dataKey: coluna.id })),
        data: linhas
    });
}

export function mensagemVazia(def) {
    if (!def) {
        return "Nenhum registro neste relatório.";
    }
    if (def.criterio === "incompleto") {
        return "Nenhum cadastro incompleto com os filtros atuais.";
    }
    if (def.criterio === "semCodigo") {
        return "Nenhum produto sem SKU ou código de barras.";
    }
    if (def.criterio === "duplicado") {
        return "Nenhum contato duplicado com os filtros atuais.";
    }
    if (def.criterio === "manutencao") {
        return "Nenhuma máquina com manutenção prevista, vencida ou em andamento.";
    }
    if (def.criterio === "semItens") {
        return "Nenhuma localização sem itens vinculados.";
    }
    if (def.fonte === "sync") {
        return "Nenhum produto vinculado a anúncio de e-commerce.";
    }
    return "Nenhum registro neste relatório.";
}
