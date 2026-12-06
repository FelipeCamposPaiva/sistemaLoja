import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    BarChart3,
    Bold,
    Building2,
    ChevronLeft,
    ChevronRight,
    ClipboardPlus,
    Copy,
    DollarSign,
    FileText,
    History,
    ImagePlus,
    Italic,
    Link2,
    List,
    Megaphone,
    MoreHorizontal,
    Package,
    Pencil,
    Percent,
    Plus,
    Printer,
    Receipt,
    Save,
    Send,
    ShoppingBag,
    SlidersHorizontal,
    Sparkles,
    Tags,
    Trash2,
    TrendingUp,
    Underline,
    Wallet,
    Warehouse,
    X
} from "lucide-react";

import { CATALOGO_INTEGRACOES } from "../../constants/integracoes";
import { ligacoesProduto } from "../../constants/produtoLigacoes";
import HistoricoAuditoria from "../../components/HistoricoAuditoria";
import ROTAS from "../../constants/rotas";
import { urlMidia } from "../../services/produtoMidia.service";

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

const SUGESTOES = ["Material", "Cor", "Indicação", "Tamanho", "Público"];

const TIPOS = [
    { id: "simples", label: "Simples" },
    { id: "kits", label: "Kit" },
    { id: "variacoes", label: "Com variações" },
    { id: "fabricado", label: "Fabricado" },
    { id: "materia-prima", label: "Matéria-prima" }
];

const ORIGENS = [
    { id: "0", curto: "Nacional", label: "Nacional, exceto as indicadas nos códigos 3, 4, 5 e 8" },
    { id: "1", curto: "Importação direta", label: "Estrangeira — importação direta, exceto a indicada no código 6" },
    { id: "2", curto: "Estrangeira, mercado interno", label: "Estrangeira — adquirida no mercado interno, exceto a indicada no código 7" },
    { id: "3", curto: "Nacional, importação 40–70%", label: "Nacional, com conteúdo de importação superior a 40% e inferior ou igual a 70%" },
    { id: "4", curto: "Nacional, PPB", label: "Nacional, produção em conformidade com os processos produtivos básicos" },
    { id: "5", curto: "Nacional, importação até 40%", label: "Nacional, com conteúdo de importação inferior ou igual a 40%" },
    { id: "6", curto: "Importação direta, CAMEX", label: "Estrangeira — importação direta, sem similar nacional, lista CAMEX" },
    { id: "7", curto: "Estrangeira interna, CAMEX", label: "Estrangeira — mercado interno, sem similar nacional, lista CAMEX" },
    { id: "8", curto: "Nacional, importação acima de 70%", label: "Nacional, com conteúdo de importação superior a 70%" }
];

function texto(valor) {
    return String(valor ?? "").trim();
}

function numero(valor) {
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

function moeda(valor) {
    return numero(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function pct(valor) {
    return `${numero(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function fornecedoresDoProduto(produto, ficha) {
    if (Array.isArray(ficha?.fornecedores) && ficha.fornecedores.length) {
        return ficha.fornecedores
            .map((item) => ({ nome: texto(item?.nome), codigo: texto(item?.codigo) }))
            .filter((item) => item.nome);
    }
    const nome = texto(ficha?.fornecedor);
    const codigo = texto(produto?.codigoFornecedor || ficha?.codigoFornecedor);
    return nome ? [{ nome, codigo }] : [];
}

function nomesFornecedores(produto, ficha) {
    return fornecedoresDoProduto(produto, ficha).map((item) => item.nome).join(", ");
}

function codigosFornecedores(produto, ficha) {
    return fornecedoresDoProduto(produto, ficha).map((item) => item.codigo).filter(Boolean).join(", ");
}

function markupDe(preco, custo) {
    const venda = numero(preco);
    const compra = numero(custo);
    if (venda <= 0 || compra <= 0) {
        return "";
    }
    return (venda / compra).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

function margem(venda, custo) {
    const v = numero(venda);
    const c = numero(custo);
    if (!v) {
        return 0;
    }
    return ((v - c) / v) * 100;
}

function dataHoje() {
    return new Date().toLocaleDateString("pt-BR");
}

function ordemData(valor) {
    const partes = texto(valor).split("/");
    if (partes.length !== 3) {
        return 0;
    }
    return Number(partes[2]) * 10000 + Number(partes[1]) * 100 + Number(partes[0]);
}

function mediaCustos(lista, extra) {
    const valores = [...lista.map((item) => numero(item.custo)), numero(extra)].filter((valor) => valor > 0);
    if (!valores.length) {
        return 0;
    }
    return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

function semHtml(valor) {
    return texto(valor).replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

function codigoFiscal(valor, grupos) {
    const digitos = texto(valor).replace(/\D/g, "");
    const limite = grupos.reduce((soma, parte) => soma + parte, 0);
    if (digitos.length !== limite) {
        return texto(valor);
    }
    let indice = 0;
    return grupos.map((parte) => {
        const trecho = digitos.slice(indice, indice + parte);
        indice += parte;
        return trecho;
    }).join(".");
}

function medida(valor, unidade) {
    const n = numero(valor);
    if (!n) {
        return "";
    }
    return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} ${unidade}`;
}

function qtdRotulo(valor, unidade = "") {
    const n = numero(valor);
    if (!n) {
        return "—";
    }
    const textoQtd = n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
    return unidade ? `${textoQtd} ${unidade}` : textoQtd;
}

function situacaoEstoque(atual, minimo) {
    if (numero(atual) <= 0) {
        return "zero";
    }
    if (numero(minimo) > 0 && numero(atual) <= numero(minimo)) {
        return "baixo";
    }
    return "ok";
}

function slugDe(nome) {
    return texto(nome).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function listaExtra(ficha, nome) {
    return (ficha?.precos || []).find((item) => texto(item.lista).toLowerCase() === nome.toLowerCase()) || {};
}

function listasDe(produto) {
    const ficha = produto?.ficha || {};
    const promo = numero(produto?.precoPromocional);
    const atacado = numero(produto?.precoAtacado);
    const market = listaExtra(ficha, "Marketplace");
    const revenda = listaExtra(ficha, "Revenda");
    const fixas = [
        {
            id: "padrao",
            nome: "Padrão (Varejo)",
            detalhe: "Preço para loja física e e-commerce",
            tipo: "Venda",
            preco: produto?.preco || 0,
            desconto: "",
            vigencia: "",
            ativo: "sim",
            cor: "rosa"
        },
        {
            id: "promo",
            nome: "Promoção",
            detalhe: "Campanhas e datas especiais",
            tipo: "Venda",
            preco: promo || produto?.preco || 0,
            desconto: produto?.descontoPercentual || "",
            vigencia: "",
            ativo: promo > 0 ? "sim" : "nao",
            cor: "rosa"
        },
        {
            id: "atacado",
            nome: "Atacado",
            detalhe: "Compras acima de 10 unidades",
            tipo: "Venda",
            preco: atacado,
            desconto: "",
            vigencia: "",
            ativo: atacado > 0 ? "sim" : "nao",
            cor: "roxo"
        },
        {
            id: "marketplace",
            nome: "Marketplace",
            detalhe: "Venda em marketplaces",
            tipo: "Venda",
            preco: market.preco || 0,
            desconto: market.desconto || "",
            vigencia: market.vigencia || "",
            ativo: market.ativo || (numero(market.preco) > 0 ? "sim" : "nao"),
            cor: "lilas"
        },
        {
            id: "revenda",
            nome: "Revenda",
            detalhe: "Lojistas e parceiros",
            tipo: "Venda",
            preco: revenda.preco || 0,
            desconto: revenda.desconto || "",
            vigencia: revenda.vigencia || "",
            ativo: revenda.ativo || "nao",
            cor: "ambar"
        },
        {
            id: "custo",
            nome: "Custo de referência",
            detalhe: "Preço de custo (para cálculo de margem)",
            tipo: "Custo",
            preco: produto?.custo || 0,
            desconto: "",
            vigencia: "",
            ativo: "nao",
            cor: "verde"
        }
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
            cor: "rosa",
            extra: true
        }));
    return [...fixas.slice(0, 5), ...extras, fixas[5]];
}

function historicoDe(produto) {
    const salvo = produto?.ficha?.historicoCustos;
    if (Array.isArray(salvo) && salvo.length) {
        return salvo;
    }
    if (numero(produto?.custo) > 0) {
        const data = produto?.criadoEm ? new Date(produto.criadoEm).toLocaleDateString("pt-BR") : dataHoje();
        return [{
            data: data === "Invalid Date" ? dataHoje() : data,
            tipo: "Ajuste",
            descricao: "Custo atual do cadastro",
            custo: String(produto.custo || 0),
            medio: String(produto.custoMedio || produto.custo || 0),
            venda: String(produto.preco || 0)
        }];
    }
    return [];
}

function precoFinal(item) {
    const base = numero(item.preco);
    const desc = numero(item.desconto);
    if (!desc) {
        return base;
    }
    return Math.round(base * (1 - desc / 100) * 100) / 100;
}

export default function ProdutoView({
    produto,
    catalogo = [],
    marcas = [],
    grupos = [],
    onFechar,
    onEditar,
    onClonar,
    onPublicar,
    onSalvar,
    onEnviarFoto,
    onAbrir
}) {
    const fichaInicial = produto?.ficha || {};
    const [aba, setAba] = useState("gerais");
    const [menu, setMenu] = useState(false);
    const [aviso, setAviso] = useState("");
    const [salvando, setSalvando] = useState(false);
    const [categoria, setCategoria] = useState(produto?.categoria || produto?.grupo || "");
    const [marca, setMarca] = useState(produto?.marca || fichaInicial.marca || "");
    const [tabelaMedidas, setTabelaMedidas] = useState(fichaInicial.tabelaMedidas || "");
    const [descricao, setDescricao] = useState(produto?.observacoes || "");
    const [slug, setSlug] = useState(fichaInicial.slug || slugDe(produto?.nome));
    const [keywords, setKeywords] = useState(fichaInicial.keywords || "");
    const [tituloSeo, setTituloSeo] = useState(fichaInicial.tituloSeo || produto?.nome || "");
    const [descricaoSeo, setDescricaoSeo] = useState(fichaInicial.descricaoSeo || "");
    const [video, setVideo] = useState(produto?.videos?.[0]?.url || "");
    const [tags, setTags] = useState(produto?.tags || []);
    const [tagNova, setTagNova] = useState("");
    const [atributos, setAtributos] = useState(fichaInicial.atributos || []);
    const [attrNome, setAttrNome] = useState("");
    const [attrValor, setAttrValor] = useState("");
    const [historico, setHistorico] = useState(() => historicoDe(produto));
    const [paginaCusto, setPaginaCusto] = useState(1);
    const [novoCusto, setNovoCusto] = useState(false);
    const [graficoCusto, setGraficoCusto] = useState(false);
    const [custoForm, setCustoForm] = useState({ data: dataHoje(), tipo: "Compra", descricao: "", custo: "", medio: "", venda: String(produto?.preco || "") });
    const [editandoCusto, setEditandoCusto] = useState(-1);
    const [listas, setListas] = useState(() => listasDe(produto));
    const [editandoPreco, setEditandoPreco] = useState(-1);
    const [anuncios, setAnuncios] = useState(fichaInicial.anunciosManuais || []);
    const [anuncio, setAnuncio] = useState({ canal: "", identificador: "", descricao: "" });
    const [notificar, setNotificar] = useState(fichaInicial.notificarEstoque || "sim");
    const menuRef = useRef(null);
    const editorRef = useRef(null);
    const fotoRef = useRef(null);
    const links = ligacoesProduto(produto);
    const link = (id) => links.find((item) => item.id === id)?.to || ROTAS.PRODUTOS;
    const fotos = produto?.fotos?.length ? produto.fotos : (produto?.imagem ? [{ url: produto.imagem }] : []);
    const capa = fotos[0]?.url || "";
    const ordem = useMemo(
        () => [...catalogo].filter((item) => item?.id).sort((a, b) => texto(a.nome).localeCompare(texto(b.nome), "pt-BR")),
        [catalogo]
    );
    const indice = ordem.findIndex((item) => String(item.id) === String(produto?.id));
    const anterior = indice > 0 ? ordem[indice - 1] : null;
    const proximo = indice >= 0 && indice < ordem.length - 1 ? ordem[indice + 1] : null;
    const custoBase = numero(produto?.custoMedio) || numero(produto?.custo);
    const fichaView = produto?.ficha || {};
    const tipoId = texto(produto?.tipoCadastro || produto?.tipo || "simples").toLowerCase();
    const tipoLabel = TIPOS.find((item) => item.id === tipoId)?.label || "Simples";
    const origemInfo = ORIGENS.find((item) => item.id === texto(fichaView.origem));
    const unidade = produto?.unidade || "UN";
    const estoqueAtual = numero(produto?.estoque);
    const estoqueMin = numero(produto?.estoqueMinimo);
    const estoqueMax = numero(produto?.estoqueMaximo);
    const sitEstoque = situacaoEstoque(estoqueAtual, estoqueMin);
    const sitEstoqueLabel = sitEstoque === "zero" ? "Sem estoque" : sitEstoque === "baixo" ? "Abaixo do mínimo" : "Disponível";
    const marcaNome = texto(produto?.marca || fichaView.marca);
    const categoriaNome = texto(produto?.categoria || produto?.grupo);
    const ncmFmt = codigoFiscal(produto?.ncm, [4, 2, 2]);
    const cestFmt = codigoFiscal(produto?.cest || fichaView.cest, [2, 3, 2]);
    const descricaoTexto = semHtml(descricao || produto?.observacoes);
    const dimensoes = [
        ["Peso líquido", medida(produto?.peso, "kg")],
        ["Peso bruto", medida(fichaView.pesoBruto, "kg")],
        ["Largura", medida(fichaView.largura, "cm")],
        ["Altura", medida(fichaView.altura, "cm")],
        ["Comprimento", medida(fichaView.comprimento, "cm")],
        ["Volumes", numero(fichaView.volumes) ? qtdRotulo(fichaView.volumes) : ""],
        ["Embalagem", texto(fichaView.embalagem || (numero(fichaView.largura) || numero(fichaView.altura) ? fichaView.tipoEmbalagem : ""))],
        ["Peso da embalagem", medida(fichaView.pesoEmbalagem, "kg")]
    ].filter(([, valor]) => valor);
    const atributosPreenchidos = (atributos || []).filter((item) => texto(item.nome) || texto(item.valor));
    const tetoEstoque = Math.max(estoqueMax, estoqueMin, estoqueAtual, 1);
    const barraEstoque = Math.min(100, (estoqueAtual / (estoqueMax > 0 ? estoqueMax : tetoEstoque)) * 100);
    const marcaMinimo = estoqueMin > 0 ? Math.min(100, (estoqueMin / (estoqueMax > 0 ? estoqueMax : tetoEstoque)) * 100) : 0;
    const ativos = listas.filter((item) => item.ativo === "sim" && item.tipo === "Venda" && numero(item.preco) > 0);
    const menor = ativos.length ? Math.min(...ativos.map((item) => precoFinal(item))) : numero(produto?.preco);
    const maior = ativos.length ? Math.max(...ativos.map((item) => precoFinal(item))) : numero(produto?.preco);
    const variacao = menor > 0 ? ((maior - menor) / menor) * 100 : 0;
    const custosPagina = historico.slice((paginaCusto - 1) * 5, paginaCusto * 5);
    const paginasCusto = Math.max(1, Math.ceil(historico.length / 5));

    useEffect(() => {
        function fechar(ev) {
            if (menuRef.current && !menuRef.current.contains(ev.target)) {
                setMenu(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    useEffect(() => {
        if (editorRef.current && editorRef.current.innerHTML !== (produto?.observacoes || "")) {
            editorRef.current.innerHTML = produto?.observacoes || "";
        }
    }, [produto?.id]);

    function fichaAtual(extra = {}) {
        const mercado = listas.find((item) => item.id === "marketplace");
        const revenda = listas.find((item) => item.id === "revenda");
        const personalizadas = listas.filter((item) => item.extra);
        return {
            ...(produto?.ficha || {}),
            marca,
            tabelaMedidas,
            slug,
            keywords,
            tituloSeo,
            descricaoSeo,
            notificarEstoque: notificar,
            atributos,
            historicoCustos: historico,
            anunciosManuais: anuncios,
            precos: [
                mercado && numero(mercado.preco) ? { lista: "Marketplace", preco: String(mercado.preco), desconto: String(mercado.desconto || ""), vigencia: mercado.vigencia || "", ativo: mercado.ativo, tipo: "Venda", detalhe: mercado.detalhe } : null,
                revenda && (numero(revenda.preco) || revenda.ativo === "sim") ? { lista: "Revenda", preco: String(revenda.preco || ""), desconto: String(revenda.desconto || ""), vigencia: revenda.vigencia || "", ativo: revenda.ativo, tipo: "Venda", detalhe: revenda.detalhe } : null,
                ...personalizadas.map((item) => ({ lista: item.nome, preco: String(item.preco || ""), desconto: String(item.desconto || ""), vigencia: item.vigencia || "", ativo: item.ativo, tipo: item.tipo || "Venda", detalhe: item.detalhe || "" }))
            ].filter(Boolean),
            ...extra
        };
    }

    function pacote(extra = {}) {
        const padrao = listas.find((item) => item.id === "padrao");
        const promo = listas.find((item) => item.id === "promo");
        const atacado = listas.find((item) => item.id === "atacado");
        const promoAtiva = promo?.ativo === "sim";
        return {
            preco: numero(padrao?.preco ?? produto?.preco),
            precoPromocional: promoAtiva ? precoFinal(promo) : 0,
            descontoPercentual: promoAtiva ? numero(promo?.desconto) : 0,
            precoAtacado: atacado?.ativo === "sim" ? numero(atacado?.preco) : 0,
            custo: numero(produto?.custo),
            custoMedio: numero(produto?.custoMedio) || numero(produto?.custo),
            categoria,
            grupo: categoria,
            marca,
            observacoes: descricao,
            tags,
            ficha: fichaAtual(),
            ...extra
        };
    }

    async function gravar(extra) {
        setSalvando(true);
        setAviso("");
        try {
            await onSalvar?.(pacote(extra));
            setAviso("Alterações salvas.");
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || erro?.message || "Não foi possível salvar.");
        } finally {
            setSalvando(false);
        }
    }

    function incluirTag(valor) {
        const tag = texto(valor);
        if (!tag || tags.some((item) => item.toLowerCase() === tag.toLowerCase())) {
            setTagNova("");
            return;
        }
        setTags([...tags, tag]);
        setTagNova("");
    }

    function incluirAtributo() {
        if (!texto(attrNome)) {
            return;
        }
        setAtributos([...atributos, { nome: texto(attrNome), valor: texto(attrValor) }]);
        setAttrNome("");
        setAttrValor("");
    }

    async function guardarCusto() {
        if (!numero(custoForm.custo)) {
            setAviso("Informe o preço de custo.");
            return;
        }
        const linha = {
            data: custoForm.data || dataHoje(),
            tipo: custoForm.tipo || "Ajuste",
            descricao: texto(custoForm.descricao) || "Atualização de custo",
            custo: String(numero(custoForm.custo)),
            medio: String(numero(custoForm.medio) || numero(custoForm.custo)),
            venda: String(numero(custoForm.venda) || numero(produto?.preco))
        };
        const next = editandoCusto >= 0
            ? historico.map((item, i) => (i === editandoCusto ? linha : item))
            : [linha, ...historico];
        setHistorico(next);
        setNovoCusto(false);
        setEditandoCusto(-1);
        const ultimo = next[0];
        await gravar({
            custo: numero(ultimo.custo),
            custoMedio: numero(ultimo.medio),
            preco: numero(ultimo.venda) || numero(produto?.preco),
            ficha: fichaAtual({ historicoCustos: next })
        });
    }

    async function removerCusto(indice) {
        const next = historico.filter((_, i) => i !== indice);
        setHistorico(next);
        const ultimo = next[0];
        await gravar({
            custo: ultimo ? numero(ultimo.custo) : 0,
            custoMedio: ultimo ? numero(ultimo.medio) : 0,
            ficha: fichaAtual({ historicoCustos: next })
        });
    }

    async function alternarLista(indice) {
        const next = listas.map((item, i) => (i === indice ? { ...item, ativo: item.ativo === "sim" ? "nao" : "sim" } : item));
        setListas(next);
        const padrao = next.find((item) => item.id === "padrao");
        const promo = next.find((item) => item.id === "promo");
        const atacado = next.find((item) => item.id === "atacado");
        await onSalvar?.(pacote({
            preco: numero(padrao?.preco),
            precoPromocional: promo?.ativo === "sim" ? precoFinal(promo) : 0,
            precoAtacado: atacado?.ativo === "sim" ? numero(atacado.preco) : 0,
            ficha: {
                ...fichaAtual(),
                precos: precosDe(next)
            }
        }));
    }

    function precosDe(fonte) {
        return fonte
            .filter((item) => item.id === "marketplace" || item.id === "revenda" || item.extra)
            .filter((item) => numero(item.preco) || item.ativo === "sim")
            .map((item) => ({
                lista: item.nome.replace(" (Varejo)", ""),
                preco: String(item.preco || ""),
                desconto: String(item.desconto || ""),
                vigencia: item.vigencia || "",
                ativo: item.ativo,
                tipo: item.tipo,
                detalhe: item.detalhe || ""
            }));
    }

    return (
        <section className="psheet">
            <nav className="psheet-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <ChevronRight size={14} />
                <span>Cadastros</span>
                <ChevronRight size={14} />
                <button type="button" onClick={onFechar}>Produtos</button>
                <ChevronRight size={14} />
                <strong>{produto?.nome}</strong>
            </nav>

            <header className="psheet-hero">
                <div className="psheet-fotos">
                    <span className="psheet-capa">
                        {capa ? <img src={urlMidia(capa)} alt="" /> : <ImagePlus size={28} />}
                    </span>
                    <div className="psheet-thumbs">
                        {fotos.slice(0, 3).map((foto, i) => (
                            <span key={foto.url || i}><img src={urlMidia(foto.url)} alt="" /></span>
                        ))}
                        {fotos.length > 3 ? <span className="psheet-mais-fotos">+{fotos.length - 3}</span> : null}
                    </div>
                </div>
                <div className="psheet-ident">
                    <span className={`psheet-status${produto?.ativo === false ? " is-off" : ""}`}>{produto?.ativo === false ? "Inativo" : "Ativo"}</span>
                    <h2>{produto?.nome}</h2>
                    <ul className="psheet-chips">
                        <li><span>Código (SKU)</span><strong>{produto?.sku || "—"}</strong></li>
                        <li><span>GTIN/EAN</span><strong>{produto?.gtin || produto?.codigoBarras || "—"}</strong></li>
                        {marcaNome ? <li><span>Marca</span><strong>{marcaNome}</strong></li> : null}
                        {categoriaNome ? <li><span>Categoria</span><strong>{categoriaNome}</strong></li> : null}
                    </ul>
                </div>
                <div className="psheet-nav">
                    <button type="button" className="psheet-editar" onClick={onEditar}>
                        <Pencil size={15} /> Editar
                    </button>
                    <button type="button" disabled={!anterior} onClick={() => anterior && onAbrir?.(anterior)}>
                        <ChevronLeft size={16} /> Anterior
                    </button>
                    <button type="button" disabled={!proximo} onClick={() => proximo && onAbrir?.(proximo)}>
                        Próximo <ChevronRight size={16} />
                    </button>
                    <div className="pview-mais" ref={menuRef}>
                        <button type="button" className="psheet-pontos" aria-label="Mais ações" onClick={() => setMenu((v) => !v)}>
                            <MoreHorizontal size={18} />
                        </button>
                        {menu ? (
                            <div className="pview-menu" role="menu">
                                <button type="button" onClick={onEditar}><Pencil size={15} /> Editar cadastro</button>
                                <Link to={link("estoque")}><Warehouse size={15} /> Gerenciar estoque</Link>
                                <button type="button" onClick={() => onPublicar?.(produto)}><Send size={15} /> Enviar para o e-commerce</button>
                                <Link to={ROTAS.ETIQUETAS}><Printer size={15} /> Imprimir etiquetas</Link>
                                <Link to={link("nfe")}><Receipt size={15} /> Histórico de compras</Link>
                                <Link to={link("pedidos")}><ShoppingBag size={15} /> Histórico de vendas</Link>
                                <Link to={link("pdv")}><ClipboardPlus size={15} /> Criar um pedido</Link>
                                <button type="button" onClick={() => onClonar?.(produto)}><Copy size={15} /> Clonar produto</button>
                                <Link to={ROTAS.MULTI_EMPRESAS}><Building2 size={15} /> Enviar para empresas</Link>
                            </div>
                        ) : null}
                    </div>
                </div>
            </header>

            {aviso ? <p className="psheet-aviso">{aviso}</p> : null}

            <div className="psheet-tabs" role="tablist">
                {ABAS.map((item) => {
                    const Icone = item.icone;
                    return (
                        <button key={item.id} type="button" className={aba === item.id ? "is-active" : ""} onClick={() => setAba(item.id)}>
                            <Icone size={15} />
                            {item.nome}
                        </button>
                    );
                })}
            </div>

            {aba === "gerais" ? (
                <div className="psheet-stack">
                    <div className="psheet-custo-kpis">
                        <article className="psheet-custo-card is-rosa">
                            <span className="psheet-custo-ico"><Tags size={18} /></span>
                            <div>
                                <span>Preço de venda</span>
                                <strong>{moeda(produto?.preco)}</strong>
                                <small>{numero(produto?.precoPromocional) > 0 ? `Promo ${moeda(produto.precoPromocional)}` : "por unidade"}</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-verde">
                            <span className="psheet-custo-ico"><Wallet size={18} /></span>
                            <div>
                                <span>Custo</span>
                                <strong>{custoBase ? moeda(custoBase) : "—"}</strong>
                                <small>{custoBase ? "custo médio" : "não informado"}</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-ambar">
                            <span className="psheet-custo-ico"><Percent size={18} /></span>
                            <div>
                                <span>Margem</span>
                                <strong>{custoBase ? pct(margem(produto?.preco, custoBase)) : "—"}</strong>
                                <small>{custoBase ? "sobre o custo" : "depende do custo"}</small>
                            </div>
                        </article>
                        <article className={`psheet-custo-card ${sitEstoque === "ok" ? "is-roxo" : sitEstoque === "baixo" ? "is-ambar" : "is-rosa"}`}>
                            <span className="psheet-custo-ico"><Package size={18} /></span>
                            <div>
                                <span>Estoque</span>
                                <strong>{estoqueAtual.toLocaleString("pt-BR")} {unidade}</strong>
                                <small>{sitEstoqueLabel}</small>
                            </div>
                        </article>
                    </div>

                    <div className="psheet-split">
                        <section className="psheet-card">
                            <h3><FileText size={16} /> Identificação</h3>
                            <p>Dados usados na venda e na nota fiscal.</p>
                            <Linhas itens={[
                                { rotulo: "Tipo", valor: tipoLabel },
                                { rotulo: "Unidade", valor: unidade },
                                { rotulo: "NCM", valor: ncmFmt || "—" },
                                { rotulo: "CEST", valor: cestFmt },
                                { rotulo: "SKU", valor: produto?.sku || "—" },
                                { rotulo: "GTIN/EAN", valor: produto?.gtin || produto?.codigoBarras || "—" },
                                { rotulo: "Marca", valor: marcaNome },
                                { rotulo: "Categoria", valor: categoriaNome },
                                {
                                    rotulo: "Origem",
                                    valor: origemInfo ? `${origemInfo.id} · ${origemInfo.curto}` : (texto(fichaView.origem) || "—"),
                                    nota: origemInfo?.label,
                                    largo: true
                                }
                            ]} />
                        </section>
                        <section className="psheet-card">
                            <div className="psheet-card-topo">
                                <div>
                                    <h3><Package size={16} /> Estoque</h3>
                                    <p>{estoqueMax > 0 || estoqueMin > 0 ? "Saldo em relação ao mínimo e ao máximo." : "Sem mínimo ou máximo definido."}</p>
                                </div>
                                <span className={`psheet-pill ${sitEstoque === "ok" ? "is-verde" : sitEstoque === "zero" ? "is-rosa" : "is-ambar"}`}>{sitEstoqueLabel}</span>
                            </div>
                            {estoqueMax > 0 || estoqueMin > 0 ? (
                                <div className={`psheet-trilho is-${sitEstoque}`} aria-hidden="true">
                                    <i style={{ width: `${Math.max(estoqueAtual > 0 ? 4 : 0, barraEstoque)}%` }} />
                                    {marcaMinimo > 0 ? <em style={{ left: `${marcaMinimo}%` }} title="Estoque mínimo" /> : null}
                                </div>
                            ) : null}
                            <Linhas itens={[
                                { rotulo: "Atual", valor: `${estoqueAtual.toLocaleString("pt-BR")} ${unidade}` },
                                { rotulo: "Mínimo", valor: qtdRotulo(estoqueMin, unidade) },
                                { rotulo: "Máximo", valor: qtdRotulo(estoqueMax, unidade) },
                                { rotulo: "Localização", valor: texto(produto?.localizacao || fichaView.localFiscal) || "—" },
                                { rotulo: "Preço de atacado", valor: numero(produto?.precoAtacado) ? moeda(produto.precoAtacado) : "" },
                                { rotulo: "Desconto", valor: numero(produto?.descontoPercentual) ? pct(produto.descontoPercentual) : "" }
                            ]} />
                            <Link className="psheet-salvar" to={link("estoque")}><Warehouse size={15} /> Gerenciar estoque</Link>
                        </section>
                    </div>

                    {dimensoes.length || descricaoTexto || atributosPreenchidos.length || tags.length ? (
                        <div className="psheet-extra">
                            {dimensoes.length ? (
                                <section className="psheet-card">
                                    <h3>Dimensões e peso</h3>
                                    <Linhas itens={dimensoes.map(([rotulo, valor]) => ({ rotulo, valor }))} />
                                </section>
                            ) : null}
                            {descricaoTexto || tags.length ? (
                                <section className="psheet-card">
                                    <h3>Descrição</h3>
                                    {descricaoTexto ? <p className="psheet-texto">{descricaoTexto}</p> : <p>Sem descrição complementar.</p>}
                                    {tags.length ? (
                                        <div className="psheet-tags">
                                            {tags.map((tag) => <span key={tag}>{tag}</span>)}
                                        </div>
                                    ) : null}
                                </section>
                            ) : null}
                            {atributosPreenchidos.length ? (
                                <section className="psheet-card">
                                    <h3>Ficha técnica</h3>
                                    <Linhas itens={atributosPreenchidos.map((item) => ({ rotulo: item.nome || "Atributo", valor: item.valor || "—" }))} />
                                </section>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            ) : null}

            {aba === "comp" ? (
                <div className="psheet-stack">
                    <section className="psheet-card">
                        <h3>Categorização</h3>
                        <p>Defina a categoria, marca e tabela de medidas do produto.</p>
                        <div className="psheet-form">
                            <label className="is-largo">Categoria
                                <input list="psheet-grupos" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Pesquise e selecione a categoria" />
                            </label>
                            <label>Marca
                                <input list="psheet-marcas" value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Pesquise pelo nome da marca" />
                            </label>
                            <label>Tabela de medidas
                                <input value={tabelaMedidas} onChange={(e) => setTabelaMedidas(e.target.value)} placeholder="Pesquise pelo nome da tabela" />
                            </label>
                        </div>
                    </section>
                    <section className="psheet-card">
                        <h3>Descrição complementar</h3>
                        <p>Campo exibido em propostas comerciais, pedidos de venda e descrição do produto no e-commerce.</p>
                        <div className="psheet-editor">
                            <div className="psheet-tools">
                                <button type="button" onClick={() => document.execCommand("bold")}><Bold size={14} /></button>
                                <button type="button" onClick={() => document.execCommand("italic")}><Italic size={14} /></button>
                                <button type="button" onClick={() => document.execCommand("underline")}><Underline size={14} /></button>
                                <button type="button" onClick={() => document.execCommand("insertUnorderedList")}><List size={14} /></button>
                                <button type="button" onClick={() => {
                                    const url = window.prompt("Endereço do link");
                                    if (url) {
                                        document.execCommand("createLink", false, url);
                                    }
                                }}><Link2 size={14} /></button>
                            </div>
                            <div
                                ref={editorRef}
                                className="psheet-area"
                                contentEditable
                                role="textbox"
                                aria-label="Descrição complementar"
                                data-placeholder="Escreva uma descrição complementar..."
                                onInput={(e) => setDescricao(e.currentTarget.innerHTML)}
                            />
                        </div>
                    </section>
                    <div className="psheet-split">
                        <section className="psheet-card">
                            <h3>Imagens e anexos</h3>
                            <p>Adicione, ordene ou remova as imagens do produto. A primeira é a principal.</p>
                            <div className="psheet-galeria">
                                {fotos.slice(0, 4).map((foto, i) => (
                                    <span key={foto.url || i}><img src={urlMidia(foto.url)} alt="" /></span>
                                ))}
                                <button type="button" onClick={() => fotoRef.current?.click()}>
                                    <ImagePlus size={18} />
                                    Gerenciar imagens
                                </button>
                                <input ref={fotoRef} type="file" accept="image/*" hidden onChange={(e) => {
                                    const arquivo = e.target.files?.[0];
                                    if (arquivo) {
                                        onEnviarFoto?.(arquivo);
                                    }
                                    e.target.value = "";
                                }} />
                            </div>
                        </section>
                        <section className="psheet-card">
                            <h3>SEO e e-commerce</h3>
                            <p>Informações utilizadas para exibição nos resultados de busca e nas plataformas online.</p>
                            <div className="psheet-form">
                                <label>Link do vídeo<input value={video} onChange={(e) => setVideo(e.target.value)} placeholder="https://" /></label>
                                <label>Slug<input value={slug} onChange={(e) => setSlug(e.target.value)} /></label>
                                <label>Título para SEO<input value={tituloSeo} onChange={(e) => setTituloSeo(e.target.value)} /></label>
                                <label className="is-largo">Keywords<input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="Ex.: infantil, abafador, ruído" /></label>
                                <label className="is-largo">Descrição para SEO<textarea value={descricaoSeo} onChange={(e) => setDescricaoSeo(e.target.value)} rows={3} /></label>
                            </div>
                        </section>
                    </div>
                    <section className="psheet-card">
                        <h3>Tags</h3>
                        <div className="psheet-tags">
                            {tags.map((tag) => (
                                <button type="button" key={tag} onClick={() => setTags(tags.filter((item) => item !== tag))}>{tag} <X size={12} /></button>
                            ))}
                            <input
                                value={tagNova}
                                placeholder="Digite uma tag e pressione Enter..."
                                onChange={(e) => setTagNova(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        incluirTag(tagNova);
                                    }
                                }}
                            />
                        </div>
                    </section>
                    <Rodape salvando={salvando} onSalvar={() => gravar()} onCancelar={onFechar} />
                    <datalist id="psheet-grupos">{grupos.map((item) => <option key={item} value={item} />)}</datalist>
                    <datalist id="psheet-marcas">{marcas.map((item) => <option key={item.id || item.nome} value={item.nome} />)}</datalist>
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
                            <button type="button" className="psheet-suave" onClick={() => {
                                const nomes = new Set(atributos.map((item) => item.nome.toLowerCase()));
                                const novos = SUGESTOES.filter((nome) => !nomes.has(nome.toLowerCase())).map((nome) => ({ nome, valor: "" }));
                                setAtributos([...atributos, ...novos]);
                            }}><Sparkles size={14} /> Sugerir atributos</button>
                        </div>
                        <h4>Atributos técnicos</h4>
                        {!atributos.length ? (
                            <div className="psheet-vazio">
                                <FileText size={28} />
                                <strong>Nenhum atributo cadastrado</strong>
                                <span>Adicione informações como material, cor, dimensões e compatibilidade.</span>
                            </div>
                        ) : null}
                        <div className="psheet-add">
                            <label>Atributo<input value={attrNome} onChange={(e) => setAttrNome(e.target.value)} placeholder="Ex.: Material, Cor, Dimensões" /></label>
                            <label>Valor<input value={attrValor} onChange={(e) => setAttrValor(e.target.value)} placeholder="Informe o valor" /></label>
                            <button type="button" onClick={incluirAtributo}><Plus size={16} /> Adicionar atributo</button>
                        </div>
                        {atributos.length ? (
                            <table className="psheet-tabela">
                                <thead><tr><th>#</th><th>Atributo</th><th>Valor</th><th>Ações</th></tr></thead>
                                <tbody>
                                    {atributos.map((item, indice) => (
                                        <tr key={`${item.nome}-${indice}`}>
                                            <td>{indice + 1}</td>
                                            <td>{item.nome}</td>
                                            <td>
                                                <input value={item.valor} onChange={(e) => {
                                                    const next = atributos.map((atual, i) => (i === indice ? { ...atual, valor: e.target.value } : atual));
                                                    setAtributos(next);
                                                }} />
                                            </td>
                                            <td>
                                                <button type="button" aria-label="Remover" onClick={() => setAtributos(atributos.filter((_, i) => i !== indice))}><Trash2 size={14} /></button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : null}
                    </section>
                    <Rodape salvando={salvando} onSalvar={() => gravar()} onCancelar={onFechar} />
                </div>
            ) : null}

            {aba === "estoque" ? (
                <div className="psheet-stack">
                    <div className="psheet-grade psheet-grade-4">
                        <article className="psheet-kpi"><span>Estoque atual</span><strong>{estoqueAtual.toLocaleString("pt-BR")} {unidade}</strong><small>{sitEstoqueLabel}</small></article>
                        <article className="psheet-kpi"><span>Estoque mínimo</span><strong>{qtdRotulo(estoqueMin, unidade)}</strong></article>
                        <article className="psheet-kpi"><span>Estoque máximo</span><strong>{qtdRotulo(estoqueMax, unidade)}</strong></article>
                        <article className="psheet-kpi"><span>Localização</span><strong>{texto(produto?.localizacao) || "—"}</strong></article>
                    </div>
                    <section className="psheet-card">
                        <div className="psheet-card-topo">
                            <div>
                                <h3>Posição de estoque</h3>
                                <p>{fichaView.controlarEstoque === "nao" || produto?.consomeEstoque === false ? "Este produto não controla estoque." : (estoqueMax > 0 ? "A barra compara o saldo com o máximo. O traço marca o mínimo." : "Defina o estoque máximo para acompanhar a posição na barra.")}</p>
                            </div>
                            <Link className="psheet-salvar" to={link("estoque")}><Warehouse size={15} /> Gerenciar estoque</Link>
                        </div>
                        {estoqueMax > 0 || estoqueMin > 0 ? (
                            <div className={`psheet-trilho is-${sitEstoque}`} aria-hidden="true">
                                <i style={{ width: `${Math.max(estoqueAtual > 0 ? 4 : 0, barraEstoque)}%` }} />
                                {marcaMinimo > 0 ? <em style={{ left: `${marcaMinimo}%` }} title="Estoque mínimo" /> : null}
                            </div>
                        ) : null}
                        <Linhas itens={[
                            { rotulo: "Controlar estoque", valor: fichaView.controlarEstoque === "nao" || produto?.consomeEstoque === false ? "Não" : "Sim" },
                            { rotulo: "Sob encomenda", valor: fichaView.sobEncomenda === "sim" ? "Sim" : "Não" },
                            { rotulo: "Dias para preparação", valor: numero(fichaView.diasPreparacao) ? qtdRotulo(fichaView.diasPreparacao) : "—" },
                            { rotulo: "Localização física", valor: texto(fichaView.localFiscal) || "—" }
                        ]} />
                    </section>
                </div>
            ) : null}

            {aba === "custos" ? (
                <div className="psheet-stack">
                    <div className="psheet-custo-kpis">
                        <article className="psheet-custo-card is-rosa">
                            <span className="psheet-custo-ico"><Wallet size={18} /></span>
                            <div>
                                <span>Preço de custo atual</span>
                                <strong>{moeda(produto?.custo)}</strong>
                                <small>por unidade</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-verde">
                            <span className="psheet-custo-ico"><TrendingUp size={18} /></span>
                            <div>
                                <span>Custo médio</span>
                                <strong>{moeda(produto?.custoMedio || produto?.custo)}</strong>
                                <small>por unidade</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-roxo">
                            <span className="psheet-custo-ico"><Tags size={18} /></span>
                            <div>
                                <span>Preço de venda</span>
                                <strong>{moeda(produto?.preco)}</strong>
                                <small>por unidade</small>
                            </div>
                        </article>
                        <article className="psheet-custo-card is-ambar">
                            <span className="psheet-custo-ico"><Percent size={18} /></span>
                            <div>
                                <span>Margem de lucro</span>
                                <strong>{pct(margem(produto?.preco, custoBase))}</strong>
                                <small>sobre o custo médio</small>
                            </div>
                        </article>
                    </div>
                    <section className="psheet-card psheet-custo-hist">
                        <div className="psheet-card-topo">
                            <h3><Receipt size={16} /> Histórico de custos</h3>
                            <div className="psheet-custo-acoes">
                                <button type="button" className="psheet-salvar" onClick={() => {
                                    const medio = mediaCustos(historico);
                                    setCustoForm({
                                        data: dataHoje(),
                                        tipo: "Compra",
                                        descricao: "",
                                        custo: "",
                                        medio: medio ? String(medio).replace(".", ",") : "",
                                        venda: String(produto?.preco || "").replace(".", ",")
                                    });
                                    setEditandoCusto(-1);
                                    setNovoCusto(true);
                                }}><Plus size={16} /> Informar novo custo</button>
                                <button type="button" className={`psheet-suave psheet-custo-graf${graficoCusto ? " is-on" : ""}`} aria-pressed={graficoCusto} title="Evolução do custo" onClick={() => setGraficoCusto((atual) => !atual)}>
                                    <BarChart3 size={16} />
                                </button>
                            </div>
                        </div>
                        {graficoCusto && historico.length ? (
                            <div className="psheet-custo-barras" aria-label="Evolução do custo">
                                {[...historico].sort((a, b) => ordemData(a.data) - ordemData(b.data)).slice(-8).map((item, indice) => {
                                    const maiorCusto = Math.max(...historico.map((linha) => numero(linha.custo)), 1);
                                    return (
                                        <span key={`${item.data}-${indice}`} title={`${item.data}: ${moeda(item.custo)}`}>
                                            <i style={{ height: `${Math.max(8, (numero(item.custo) / maiorCusto) * 100)}%` }} />
                                            <small>{item.data.slice(0, 5)}</small>
                                        </span>
                                    );
                                })}
                            </div>
                        ) : null}
                        {novoCusto || editandoCusto >= 0 ? (
                            <div className="psheet-custo-form">
                                <label>Data<input value={custoForm.data} onChange={(e) => setCustoForm({ ...custoForm, data: e.target.value })} placeholder="dd/mm/aaaa" /></label>
                                <label>Tipo
                                    <select value={custoForm.tipo} onChange={(e) => setCustoForm({ ...custoForm, tipo: e.target.value })}>
                                        <option>Compra</option>
                                        <option>Ajuste</option>
                                    </select>
                                </label>
                                <label className="is-largo">Descrição / Fornecedor<input value={custoForm.descricao} onChange={(e) => setCustoForm({ ...custoForm, descricao: e.target.value })} placeholder="Ex.: Fornecedor ou motivo do ajuste" /></label>
                                <label>Preço de custo<input value={custoForm.custo} onChange={(e) => {
                                    const custo = e.target.value;
                                    const medio = mediaCustos(historico.filter((_, i) => i !== editandoCusto), custo);
                                    setCustoForm({ ...custoForm, custo, medio: medio ? medio.toFixed(2).replace(".", ",") : custoForm.medio });
                                }} inputMode="decimal" /></label>
                                <label>Custo médio<input value={custoForm.medio} onChange={(e) => setCustoForm({ ...custoForm, medio: e.target.value })} inputMode="decimal" /></label>
                                <label>Preço de venda<input value={custoForm.venda} onChange={(e) => setCustoForm({ ...custoForm, venda: e.target.value })} inputMode="decimal" /></label>
                                <div className="psheet-custo-form-acoes">
                                    <button type="button" className="psheet-salvar" onClick={guardarCusto}>salvar</button>
                                    <button type="button" className="psheet-cancelar" onClick={() => { setNovoCusto(false); setEditandoCusto(-1); }}>cancelar</button>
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
                                            <tr key={`${item.data}-${real}`} className={editandoCusto === real ? "is-edit" : ""}>
                                                <td>{item.data}</td>
                                                <td><span className={item.tipo === "Compra" ? "psheet-pill is-verde" : "psheet-pill is-ambar"}>{item.tipo}</span></td>
                                                <td>{item.descricao || "—"}</td>
                                                <td>{moeda(item.custo)}</td>
                                                <td>{moeda(item.medio)}</td>
                                                <td>{moeda(item.venda)}</td>
                                                <td className="is-margem">{pct(margem(item.venda, item.medio || item.custo))}</td>
                                                <td className="psheet-custo-row-acoes">
                                                    <button type="button" aria-label="Editar" onClick={() => { setEditandoCusto(real); setNovoCusto(false); setCustoForm(item); }}><Pencil size={14} /></button>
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
                            <span>Mostrando {historico.length ? (paginaCusto - 1) * 5 + 1 : 0} a {Math.min(paginaCusto * 5, historico.length)} de {historico.length} registros</span>
                            <div>
                                <button type="button" disabled={paginaCusto <= 1} onClick={() => setPaginaCusto((p) => p - 1)}><ChevronLeft size={14} /></button>
                                <strong>{paginaCusto}</strong>
                                <button type="button" disabled={paginaCusto >= paginasCusto} onClick={() => setPaginaCusto((p) => p + 1)}><ChevronRight size={14} /></button>
                            </div>
                        </footer>
                    </section>
                </div>
            ) : null}

            {aba === "precos" ? (
                <div className="psheet-stack">
                    <section className="psheet-card">
                        <div className="psheet-card-topo">
                            <div>
                                <h3>Preços do produto</h3>
                                <p>Cadastre e gerencie os preços de venda deste produto.</p>
                            </div>
                            <button type="button" className="psheet-salvar" onClick={() => {
                                const nome = window.prompt("Nome da nova lista de preço");
                                if (!texto(nome)) {
                                    return;
                                }
                                setListas([...listas.slice(0, -1), { id: `extra-${Date.now()}`, nome: texto(nome), detalhe: "Lista personalizada", tipo: "Venda", preco: 0, desconto: "", vigencia: "", ativo: "sim", cor: "rosa", extra: true }, listas[listas.length - 1]]);
                            }}><Plus size={16} /> Novo preço</button>
                        </div>
                    </section>
                    <div className="psheet-grade psheet-grade-4">
                        <article className="psheet-kpi is-rosa"><Tags size={18} /><span>Preço atual (padrão)</span><strong>{moeda(produto?.preco)}</strong><small className="psheet-mini">Ativo</small></article>
                        <article className="psheet-kpi"><span>Menor preço</span><strong>{moeda(menor)}</strong><small>{ativos.find((item) => precoFinal(item) === menor)?.nome || "Promoção"}</small></article>
                        <article className="psheet-kpi is-roxo"><span>Maior preço</span><strong>{moeda(maior)}</strong><small>{ativos.find((item) => precoFinal(item) === maior)?.nome || "Marketplace"}</small></article>
                        <article className="psheet-kpi is-ambar"><Percent size={18} /><span>Variação de preços</span><strong>{pct(variacao)}</strong><small>Entre menor e maior preço</small></article>
                    </div>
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
                                    <td><span className="psheet-pill is-verde">{item.tipo}</span></td>
                                    <td>{editandoPreco === indice ? <input value={item.preco} onChange={(e) => setListas(listas.map((atual, i) => (i === indice ? { ...atual, preco: e.target.value } : atual)))} /> : (numero(item.preco) ? moeda(item.preco).replace("R$", "").trim() : "—")}</td>
                                    <td>{numero(item.desconto) ? pct(item.desconto) : "—"}</td>
                                    <td>{numero(item.preco) ? moeda(precoFinal(item)).replace("R$", "").trim() : "—"}</td>
                                    <td>{item.tipo === "Custo" || !numero(precoFinal(item)) ? "—" : pct(margem(precoFinal(item), custoBase))}</td>
                                    <td>{item.vigencia || "—"}</td>
                                    <td>
                                        <button type="button" className={`psheet-switch${item.ativo === "sim" ? " is-on" : ""}`} onClick={() => alternarLista(indice)} aria-pressed={item.ativo === "sim"}>
                                            {item.ativo === "sim" ? "Ativo" : "Inativo"}
                                        </button>
                                    </td>
                                    <td>
                                        <button type="button" aria-label="Editar" onClick={() => setEditandoPreco(editandoPreco === indice ? -1 : indice)}><Pencil size={14} /></button>
                                        {item.extra ? <button type="button" aria-label="Excluir" onClick={() => setListas(listas.filter((_, i) => i !== indice))}><Trash2 size={14} /></button> : null}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <Rodape salvando={salvando} onSalvar={() => gravar()} onCancelar={onFechar} />
                </div>
            ) : null}

            {aba === "anuncios" ? (
                <div className="psheet-stack">
                    <section className="psheet-card">
                        <h3><Megaphone size={16} /> Anúncios vinculados</h3>
                        <p>Veja abaixo os anúncios deste produto nos seus canais de venda. Você também pode vincular novos anúncios manualmente.</p>
                        {(produto?.anuncios || []).length || anuncios.length ? (
                            <ul className="psheet-anuncios">
                                {(produto?.anuncios || []).map((item) => (
                                    <li key={`${item.canal}-${item.codigo || item.id}`}><strong>{item.canal}</strong><span>{item.codigo || item.status}</span></li>
                                ))}
                                {anuncios.map((item, indice) => (
                                    <li key={`${item.canal}-${item.identificador}-${indice}`}>
                                        <strong>{item.canal}</strong>
                                        <span>{item.identificador} {item.descricao}</span>
                                        <button type="button" onClick={() => setAnuncios(anuncios.filter((_, i) => i !== indice))}><Trash2 size={14} /></button>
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
                                <select value={anuncio.canal} onChange={(e) => setAnuncio({ ...anuncio, canal: e.target.value })}>
                                    <option value="">Selecione</option>
                                    {CATALOGO_INTEGRACOES.filter((item) => item.grupo === "marketplaces" || item.grupo === "ecommerce").map((item) => (
                                        <option key={item.id} value={item.nome}>{item.nome}</option>
                                    ))}
                                </select>
                            </label>
                            <label>Identificador<input value={anuncio.identificador} onChange={(e) => setAnuncio({ ...anuncio, identificador: e.target.value })} placeholder="Ex.: ML123456789" /></label>
                            <label>Descrição<input value={anuncio.descricao} onChange={(e) => setAnuncio({ ...anuncio, descricao: e.target.value })} placeholder="Ex.: Abafador de ruídos infantil" /></label>
                            <button type="button" onClick={() => {
                                if (!anuncio.canal) {
                                    return;
                                }
                                setAnuncios([...anuncios, anuncio]);
                                setAnuncio({ canal: "", identificador: "", descricao: "" });
                            }}><Plus size={16} /> Adicionar anúncio</button>
                        </div>
                    </section>
                    <section className="psheet-card">
                        <h3>Configurações avançadas</h3>
                        <label>Notificação de estoque
                            <select value={notificar} onChange={(e) => setNotificar(e.target.value)}>
                                <option value="sim">Sim</option>
                                <option value="nao">Não</option>
                            </select>
                        </label>
                        <p>Inclui o produto na lista de atualizações de estoque dos anúncios.</p>
                    </section>
                    <Rodape salvando={salvando} onSalvar={() => gravar()} onCancelar={onFechar} />
                </div>
            ) : null}

            {aba === "outros" ? (
                <section className="psheet-card">
                    <div className="psheet-card-topo">
                        <div>
                            <h3>Outras informações</h3>
                            <p>Garantia, linha, fornecedor e anotações que não entram na nota.</p>
                        </div>
                        <button type="button" className="psheet-suave" onClick={onEditar}><Pencil size={14} /> Editar cadastro</button>
                    </div>
                    <Linhas itens={[
                        { rotulo: "Garantia", valor: texto(fichaView.garantia) || "—" },
                        { rotulo: "Linha", valor: texto(fichaView.linha) || "—" },
                        { rotulo: "Fornecedor", valor: nomesFornecedores(produto, fichaView) || "—" },
                        { rotulo: "Código do fornecedor", valor: codigosFornecedores(produto, fichaView) },
                        { rotulo: "Markup", valor: markupDe(produto?.preco, produto?.custo) || "—" },
                        { rotulo: "Observações internas", valor: texto(fichaView.observacao) || "—", largo: true }
                    ]} />
                </section>
            ) : null}

            {aba === "historico" ? (
                <section className="psheet-card">
                    <div className="psheet-card-topo">
                        <div>
                            <h3>Histórico de alterações</h3>
                            <p>Quem alterou este produto e o que mudou em cada gravação.</p>
                        </div>
                    </div>
                    <HistoricoAuditoria entidade="PRODUTO" registroId={produto?.id} />
                </section>
            ) : null}
        </section>
    );
}

function Linhas({ itens }) {
    const visiveis = itens.filter((item) => item && (item.valor || item.nota));
    if (!visiveis.length) {
        return null;
    }
    return (
        <dl className="psheet-dl">
            {visiveis.map((item, indice) => (
                <div key={`${item.rotulo}-${indice}`} className={item.largo ? "is-largo" : ""}>
                    <dt>{item.rotulo}</dt>
                    <dd>
                        {item.valor || "—"}
                        {item.nota ? <small>{item.nota}</small> : null}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function Rodape({ onSalvar, onCancelar, salvando }) {
    return (
        <div className="psheet-rodape">
            <button type="button" className="psheet-salvar" onClick={onSalvar} disabled={salvando}><Save size={16} /> {salvando ? "Salvando..." : "Salvar alterações"}</button>
            <Link className="psheet-regras" to="/preferencias_cadastros"><SlidersHorizontal size={14} /> Alterar regras</Link>
            <button type="button" className="psheet-cancelar" onClick={onCancelar}><X size={14} /> Cancelar</button>
        </div>
    );
}
