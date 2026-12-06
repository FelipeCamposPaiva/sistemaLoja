import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Boxes, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleX, Download, Filter, Info, LayoutGrid, Package, Printer, Search, SlidersHorizontal, Tag, X } from "lucide-react";

import { filhosDe, lerCategorias, produtoNaCategoria } from "../../constants/categoriasProdutos";
import ROTAS from "../../constants/rotas";
import { giroEstoque } from "../../services/dashboard.service";

import "../../styles/pages/clientes.css";
import "../../styles/pages/giro-estoque.css";

const CORES = {
    encalhe: "#ff2f92",
    baixo: "#f59e0b",
    normal: "#3b82f6"
};

const FUNDOS = {
    encalhe: "rgba(255, 47, 146, 0.1)",
    baixo: "rgba(245, 158, 11, 0.14)",
    normal: "rgba(59, 130, 246, 0.1)"
};

const NOMES = {
    encalhe: "Encalhe",
    baixo: "Baixo giro",
    normal: "Giro normal"
};

const ORDEM_FAIXA = ["encalhe", "baixo", "normal"];

const TITULOS = {
    encalhe: "Produtos com giro encalhado",
    baixo: "Produtos com baixo giro",
    normal: "Produtos com giro normal"
};

const TIPOS = [
    { id: "", label: "Todos" },
    { id: "simples", label: "Simples" },
    { id: "kits", label: "Kits" },
    { id: "fabricado", label: "Fabricado" },
    { id: "materia-prima", label: "Matéria-prima" },
    { id: "variacoes", label: "Com variações" }
];

const SLIDER_MAX = 10;

const MODOS_PERIODO = [
    ["sem", "sem filtro"],
    ["dia", "dia"],
    ["periodo", "período"],
    ["mes", "mês"],
    ["ano", "ano"]
];

function iso(data) {
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${data.getFullYear()}-${mes}-${dia}`;
}

function periodoPadrao() {
    const hoje = new Date();
    return {
        de: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
        ate: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0))
    };
}

function num(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function inteiro(valor) {
    return Number(valor || 0).toLocaleString("pt-BR");
}

function dataBr(valor) {
    const texto = String(valor || "").slice(0, 10);
    const partes = texto.split("-");
    if (partes.length !== 3 || partes[0].length !== 4) {
        return "—";
    }
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function faixaDe(giro, piso, teto) {
    const valor = Number(giro) || 0;
    if (valor <= piso + 0.0000001) {
        return "encalhe";
    }
    if (valor <= teto + 0.0000001) {
        return "baixo";
    }
    return "normal";
}

function rotuloAte(valor) {
    return `até ${num(valor)}`;
}

function rotuloEntre(piso, teto) {
    const inicio = piso <= 0 ? 0.01 : Math.min(teto, piso + 0.01);
    return `de ${num(inicio)} até ${num(teto)}`;
}

function rotuloAcima(valor) {
    return `maior que ${num(valor)}`;
}

function celulaCsv(valor) {
    return `"${String(valor ?? "").replaceAll("\"", "\"\"")}"`;
}

function html(valor) {
    return String(valor ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function exportarGiro(lista) {
    const linhas = [["Produto", "SKU", "Data de entrada", "NF de entrada", "Estoque atual", "Estoque médio", "Total de vendas", "Giro de estoque", "DSI"].join(";")];
    lista.forEach((item) => {
        linhas.push([
            item.nome,
            item.sku,
            dataBr(item.dataCompra) === "—" ? "" : dataBr(item.dataCompra),
            item.notaFiscal || "",
            num(item.estoqueAtual),
            num(item.estoqueMedio),
            num(item.vendas),
            num(item.giro),
            num(item.dsi)
        ].map(celulaCsv).join(";"));
    });
    const blob = new Blob([`\uFEFF${linhas.join("\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "giro-de-estoque.csv";
    link.click();
    URL.revokeObjectURL(url);
}

function imprimirGiro(lista) {
    const janela = window.open("", "_blank");
    if (!janela) {
        return;
    }
    const corpo = lista.map((item) => `
        <tr>
            <td>${html(item.nome)}</td>
            <td>${html(item.sku)}</td>
            <td>${html(dataBr(item.dataCompra))}</td>
            <td>${html(item.notaFiscal || "—")}</td>
            <td>${html(num(item.estoqueAtual))}</td>
            <td>${html(num(item.estoqueMedio))}</td>
            <td>${html(num(item.vendas))}</td>
            <td>${html(num(item.giro))}</td>
            <td>${html(num(item.dsi))}</td>
        </tr>
    `).join("");
    janela.document.write(`
        <html><head><title>Giro de Estoque</title>
        <style>body{font:14px sans-serif;padding:24px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left}td:nth-child(n+5),th:nth-child(n+5){text-align:right}</style>
        </head><body><h1>Giro de Estoque</h1>
        <table><thead><tr><th>Produto</th><th>SKU</th><th>Data de entrada</th><th>NF de entrada</th><th>Estoque atual</th><th>Estoque médio</th><th>Total de vendas</th><th>Giro de estoque</th><th>DSI</th></tr></thead><tbody>${corpo}</tbody></table>
        </body></html>
    `);
    janela.document.close();
    janela.print();
}

function passaCompra(item, filtro) {
    if (!filtro) {
        return true;
    }
    if (filtro === "com") {
        return Boolean(item.dataCompra);
    }
    if (filtro === "sem") {
        return !item.dataCompra;
    }
    if (!item.dataCompra) {
        return false;
    }
    const data = new Date(`${item.dataCompra}T00:00:00`);
    const limite = new Date();
    limite.setHours(0, 0, 0, 0);
    limite.setDate(limite.getDate() - Number(filtro));
    return data >= limite;
}

function passaStatus(item, filtro) {
    if (filtro === "venda") {
        return Number(item.vendas) > 0;
    }
    if (filtro === "sem-venda") {
        return Number(item.vendas) <= 0;
    }
    return true;
}

function paginasVisiveis(atual, total) {
    if (total <= 7) {
        return Array.from({ length: total }, (_, indice) => indice + 1);
    }
    const itens = [1];
    const inicio = Math.max(2, atual - 1);
    const fim = Math.min(total - 1, atual + 1);
    if (inicio > 2) {
        itens.push("…");
    }
    for (let pagina = inicio; pagina <= fim; pagina += 1) {
        itens.push(pagina);
    }
    if (fim < total - 1) {
        itens.push("…");
    }
    itens.push(total);
    return itens;
}

function rotuloVer(id, aberto) {
    if (aberto) {
        return "Ocultar produtos";
    }
    if (id === "baixo") {
        return "Ver produtos (Baixo giro)";
    }
    if (id === "normal") {
        return "Ver produtos (Giro normal)";
    }
    return "Ver produtos";
}

function media(lista, campo) {
    if (!lista.length) {
        return 0;
    }
    const soma = lista.reduce((acc, item) => acc + Number(item[campo] || 0), 0);
    return soma / lista.length;
}

function semAcento(valor) {
    return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function ramoCasa(lista, categoria, termo) {
    if (!termo) {
        return true;
    }
    if (semAcento(categoria.nome).includes(termo)) {
        return true;
    }
    return filhosDe(lista, categoria.id).some((filho) => ramoCasa(lista, filho, termo));
}

function PainelCategorias({ atualId, onFechar, onAtribuir }) {
    const lista = useMemo(() => lerCategorias().filter((item) => item.ativo !== false), []);
    const [busca, setBusca] = useState("");
    const [abertos, setAbertos] = useState(() => new Set());
    const [escolha, setEscolha] = useState(atualId || "");
    const termo = semAcento(busca.trim());
    const raizes = useMemo(
        () => filhosDe(lista, null).filter((item) => ramoCasa(lista, item, termo)),
        [lista, termo]
    );

    function alternar(id) {
        setAbertos((atual) => {
            const proximo = new Set(atual);
            if (proximo.has(id)) {
                proximo.delete(id);
            } else {
                proximo.add(id);
            }
            return proximo;
        });
    }

    function No({ categoria, nivel }) {
        const filhos = filhosDe(lista, categoria.id).filter((item) => ramoCasa(lista, item, termo) || semAcento(categoria.nome).includes(termo));
        const aberto = abertos.has(String(categoria.id)) || (Boolean(termo) && filhosDe(lista, categoria.id).some((item) => ramoCasa(lista, item, termo)));
        return (
            <li>
                <div className={`giro-cat-linha${escolha === String(categoria.id) ? " is-on" : ""}`} style={{ paddingLeft: 12 + nivel * 16 }}>
                    {filhosDe(lista, categoria.id).length ? (
                        <button type="button" className="giro-cat-mais" aria-label={aberto ? "Recolher" : "Expandir"} onClick={() => alternar(String(categoria.id))}>
                            {aberto ? "−" : "+"}
                        </button>
                    ) : <span className="giro-cat-mais is-vazio" />}
                    <button type="button" className="giro-cat-nome" onClick={() => setEscolha(String(categoria.id))}>
                        {categoria.nome}
                    </button>
                </div>
                {aberto && filhos.length ? (
                    <ul>
                        {filhos.map((filho) => <No key={filho.id} categoria={filho} nivel={nivel + 1} />)}
                    </ul>
                ) : null}
            </li>
        );
    }

    function atribuir() {
        const categoria = lista.find((item) => String(item.id) === String(escolha));
        if (categoria) {
            onAtribuir(categoria);
        }
    }

    return (
        <div className="giro-cat-mascara" onClick={onFechar}>
            <aside className="giro-cat-painel" aria-label="Categorias" onClick={(evento) => evento.stopPropagation()}>
                <header>
                    <h2>Categorias</h2>
                    <button type="button" onClick={onFechar}>fechar <X size={14} /></button>
                </header>
                <label className="giro-cat-busca">
                    <input
                        value={busca}
                        placeholder="Pesquise pela categoria..."
                        onChange={(evento) => setBusca(evento.target.value)}
                    />
                    <Search size={16} />
                </label>
                <ul className="giro-cat-arvore">
                    {raizes.length ? raizes.map((item) => <No key={item.id} categoria={item} nivel={0} />) : (
                        <li className="giro-cat-vazio">Nenhuma categoria encontrada.</li>
                    )}
                </ul>
                <footer>
                    <button type="button" className="giro-gerar" disabled={!escolha} onClick={atribuir}>atribuir categoria</button>
                    <button type="button" className="giro-cat-cancelar" onClick={onFechar}>cancelar</button>
                </footer>
            </aside>
        </div>
    );
}

function Donut({ fatias }) {
    const total = fatias.reduce((acc, fatia) => acc + fatia.qtd, 0);
    const raio = 78;
    const circunferencia = 2 * Math.PI * raio;
    let percorrido = 0;
    const arcos = fatias.filter((fatia) => fatia.qtd > 0).map((fatia) => {
        const tamanho = total ? (fatia.qtd / total) * circunferencia : 0;
        const arco = { ...fatia, tamanho, inicio: percorrido, percentual: total ? (fatia.qtd / total) * 100 : 0 };
        percorrido += tamanho;
        return arco;
    });

    return (
        <svg className="giro-donut" viewBox="0 0 240 240" role="img" aria-label="Distribuição do giro de estoque">
            <g transform="rotate(-90 120 120)">
                <circle cx="120" cy="120" r={raio} fill="none" stroke="var(--border, #ead7e0)" strokeWidth="28" />
                {arcos.map((arco) => (
                    <circle
                        key={arco.id}
                        cx="120"
                        cy="120"
                        r={raio}
                        fill="none"
                        stroke={arco.cor}
                        strokeWidth="28"
                        strokeDasharray={`${Math.max(arco.tamanho - 1.5, 0)} ${circunferencia}`}
                        strokeDashoffset={-arco.inicio}
                    />
                ))}
            </g>
        </svg>
    );
}

export default function GiroEstoque() {
    const inicial = periodoPadrao();
    const [de, setDe] = useState(inicial.de);
    const [ate, setAte] = useState(inicial.ate);
    const [categoria, setCategoria] = useState("");
    const [categoriaId, setCategoriaId] = useState("");
    const [painelCat, setPainelCat] = useState(false);
    const [tag, setTag] = useState("");
    const [tipo, setTipo] = useState("");
    const [saldoZerado, setSaldoZerado] = useState(false);
    const [filtrosAbertos, setFiltrosAbertos] = useState(false);
    const [menuMais, setMenuMais] = useState(false);
    const menuRef = useRef(null);
    const [subFiltro, setSubFiltro] = useState("periodo");
    const [modoPeriodo, setModoPeriodo] = useState("mes");
    const aplicarRef = useRef(null);
    const [piso, setPiso] = useState(0);
    const [teto, setTeto] = useState(1);
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [aviso, setAviso] = useState("");
    const [aberta, setAberta] = useState("encalhe");
    const [ordem, setOrdem] = useState({ campo: "nome", dir: "asc" });
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(100);
    const [buscaLista, setBuscaLista] = useState("");
    const [filtroData, setFiltroData] = useState("");
    const [filtroStatus, setFiltroStatus] = useState("");
    const [rascunhoLista, setRascunhoLista] = useState({ busca: "", data: "", status: "" });

    async function carregar(params) {
        setCarregando(true);
        try {
            const painel = await giroEstoque(params);
            setDados(painel);
            setAviso("");
        } catch (error) {
            setAviso(error?.response?.data?.mensagem || "Não foi possível calcular o giro de estoque.");
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregar({
            de: inicial.de,
            ate: inicial.ate,
            saldoZerado: false
        });
    }, []);

    function intervaloAtual(modo = modoPeriodo, inicio = de, fim = ate) {
        const hoje = new Date();
        if (modo === "sem") {
            return periodoPadrao();
        }
        if (modo === "dia") {
            const dia = inicio || iso(hoje);
            return { de: dia, ate: dia };
        }
        if (modo === "mes") {
            const base = inicio || iso(hoje);
            const [ano, mes] = base.split("-").map(Number);
            if (!ano || !mes) {
                return periodoPadrao();
            }
            return {
                de: iso(new Date(ano, mes - 1, 1)),
                ate: iso(new Date(ano, mes, 0))
            };
        }
        if (modo === "ano") {
            const ano = Number(String(inicio || iso(hoje)).slice(0, 4)) || hoje.getFullYear();
            return { de: `${ano}-01-01`, ate: `${ano}-12-31` };
        }
        const padrao = periodoPadrao();
        return { de: inicio || padrao.de, ate: fim || padrao.ate };
    }

    function gerar(evento) {
        evento?.preventDefault();
        const periodo = intervaloAtual();
        setDe(periodo.de);
        setAte(periodo.ate);
        setAberta("");
        setPagina(1);
        setFiltrosAbertos(false);
        carregar({
            de: periodo.de,
            ate: periodo.ate,
            tag,
            tipo,
            saldoZerado
        });
    }
    aplicarRef.current = gerar;

    function limparFiltros() {
        const padrao = periodoPadrao();
        setDe(padrao.de);
        setAte(padrao.ate);
        setModoPeriodo("mes");
        setCategoria("");
        setCategoriaId("");
        setTag("");
        setTipo("");
        setSaldoZerado(false);
        setSubFiltro("periodo");
        setAberta("");
        setPagina(1);
        setFiltrosAbertos(false);
        carregar({ de: padrao.de, ate: padrao.ate, saldoZerado: false });
    }

    function escolherModo(modo) {
        const periodo = intervaloAtual(modo);
        setModoPeriodo(modo);
        setDe(periodo.de);
        setAte(periodo.ate);
    }

    useEffect(() => {
        if (!menuMais) {
            return undefined;
        }
        function fechar(evento) {
            if (!menuRef.current?.contains(evento.target)) {
                setMenuMais(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [menuMais]);

    useEffect(() => {
        if (!filtrosAbertos) {
            return undefined;
        }
        function tecla(ev) {
            if (painelCat) {
                return;
            }
            if (ev.key === "Escape") {
                ev.preventDefault();
                setFiltrosAbertos(false);
            }
            if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
                ev.preventDefault();
                aplicarRef.current?.();
            }
        }
        document.addEventListener("keydown", tecla);
        return () => document.removeEventListener("keydown", tecla);
    }, [filtrosAbertos, painelCat]);

    const arvoreCategorias = useMemo(() => lerCategorias(), [painelCat]);
    const produtosBase = dados?.produtos || [];
    const produtos = useMemo(() => {
        if (!categoriaId) {
            return produtosBase;
        }
        const ids = new Set();
        function visitar(id) {
            ids.add(String(id));
            filhosDe(arvoreCategorias, id).forEach((filho) => visitar(filho.id));
        }
        visitar(categoriaId);
        const alvos = arvoreCategorias.filter((item) => ids.has(String(item.id)));
        return produtosBase.filter((item) => alvos.some((cat) => produtoNaCategoria({
            nome: item.nome,
            categoria: item.categoria,
            grupo: item.categoria
        }, cat)));
    }, [produtosBase, categoriaId, arvoreCategorias]);
    const grupos = useMemo(() => {
        const mapa = { encalhe: [], baixo: [], normal: [] };
        produtos.forEach((item) => {
            mapa[faixaDe(item.giro, piso, teto)].push(item);
        });
        return mapa;
    }, [produtos, piso, teto]);

    const fatias = ORDEM_FAIXA.map((id) => ({
        id,
        nome: id === "encalhe" ? "Encalhe" : id === "baixo" ? "Baixo giro" : "Giro normal",
        cor: CORES[id],
        qtd: grupos[id].length
    }));

    const lista = useMemo(() => {
        const termo = semAcento(buscaLista.trim());
        const base = (aberta ? [...(grupos[aberta] || [])] : []).filter((item) => {
            if (termo && !semAcento(`${item.nome} ${item.sku}`).includes(termo)) {
                return false;
            }
            return passaCompra(item, filtroData) && passaStatus(item, filtroStatus);
        });
        const fator = ordem.dir === "asc" ? 1 : -1;
        base.sort((a, b) => {
            if (ordem.campo === "nome" || ordem.campo === "sku" || ordem.campo === "notaFiscal") {
                return String(a[ordem.campo] || "").localeCompare(String(b[ordem.campo] || ""), "pt-BR", { numeric: true, sensitivity: "base" }) * fator;
            }
            if (ordem.campo === "dataCompra") {
                const va = String(a.dataCompra || "");
                const vb = String(b.dataCompra || "");
                if (!va && !vb) {
                    return 0;
                }
                if (!va) {
                    return 1;
                }
                if (!vb) {
                    return -1;
                }
                return va.localeCompare(vb) * fator;
            }
            return (Number(a[ordem.campo] || 0) - Number(b[ordem.campo] || 0)) * fator;
        });
        return base;
    }, [aberta, grupos, ordem, buscaLista, filtroData, filtroStatus]);

    const paginas = Math.max(1, Math.ceil(lista.length / porPagina));
    const paginaAtual = Math.min(pagina, paginas);
    const visiveis = lista.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);
    const todos = ORDEM_FAIXA.flatMap((id) => grupos[id]);
    const numeros = paginasVisiveis(paginaAtual, paginas);

    function alternarLista(id) {
        setAberta((atual) => (atual === id ? "" : id));
        setPagina(1);
        setOrdem({ campo: "nome", dir: "asc" });
    }

    function ordenar(campo) {
        setOrdem((atual) => (
            atual.campo === campo
                ? { campo, dir: atual.dir === "asc" ? "desc" : "asc" }
                : { campo, dir: campo === "nome" || campo === "sku" ? "asc" : "desc" }
        ));
        setPagina(1);
    }

    function mudarPiso(valor) {
        const proximo = Math.min(Number(valor), teto);
        setPiso(proximo);
    }

    function mudarTeto(valor) {
        const proximo = Math.max(Number(valor), piso);
        setTeto(proximo);
    }

    const tags = dados?.tags || [];

    return (
        <div className="giro-page">
            <nav className="giro-crumb">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to={ROTAS.DASHBOARD_SUPRIMENTOS}>Suprimentos</Link>
                <span>›</span>
                <Link to={ROTAS.ESTOQUE}>Controle de Estoques</Link>
                <span>›</span>
                <strong>Giro de Estoque</strong>
            </nav>

            <header className="giro-head">
                <div className="giro-titulo">
                    <span className="giro-titulo-ico"><Boxes size={22} /></span>
                    <div>
                        <h1>Giro de Estoque</h1>
                        <p>Analise a rotatividade do seu estoque, identifique itens com encalhe e melhore o giro de produtos.</p>
                    </div>
                </div>
                <div className="giro-split" ref={menuRef}>
                    <button
                        type="button"
                        className="giro-cta"
                        onClick={() => {
                            setMenuMais(false);
                            setSubFiltro("periodo");
                            setFiltrosAbertos((aberto) => !aberto);
                        }}
                    >
                        <SlidersHorizontal size={16} />
                        Exibir filtros
                    </button>
                    <button
                        type="button"
                        className={`giro-cta-mais${menuMais ? " is-on" : ""}`}
                        aria-label="Mais ações do giro"
                        aria-expanded={menuMais}
                        onClick={() => setMenuMais((aberto) => !aberto)}
                    >
                        <ChevronDown size={16} />
                    </button>
                    {menuMais ? (
                        <div className="giro-mais">
                            <button type="button" disabled={!produtos.length} onClick={() => { imprimirGiro(produtos); setMenuMais(false); }}>
                                <Printer size={15} />
                                Imprimir
                            </button>
                            <button type="button" disabled={!produtos.length} onClick={() => { exportarGiro(produtos); setMenuMais(false); }}>
                                <Download size={15} />
                                Exportar para planilha
                            </button>
                        </div>
                    ) : null}
                </div>
            </header>

            {filtrosAbertos ? (
                <div className="ctt-filtros-bg" onClick={() => setFiltrosAbertos(false)}>
                    <form className="ctt-menu ctt-menu-form ctt-filtros-painel giro-modal" onSubmit={gerar} onClick={(evento) => evento.stopPropagation()}>
                        <header className="ctt-filtros-topo">
                            <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                            <div className="ctt-filtros-titulo-bloco">
                                <h3>Filtros</h3>
                                <p>Refine o período e os produtos usados no cálculo do giro de estoque.</p>
                            </div>
                            <button type="button" className="ctt-filtros-fechar" onClick={() => setFiltrosAbertos(false)}>
                                <X size={14} />
                                fechar
                                <kbd>ESC</kbd>
                            </button>
                        </header>
                        <div className="ctt-chips">
                            <button type="button" className={`ctt-chip${subFiltro === "periodo" ? " is-on" : ""}`} onClick={() => setSubFiltro("periodo")}>
                                <CalendarDays size={14} />
                                por período
                            </button>
                            <button type="button" className={`ctt-chip${subFiltro === "categoria" ? " is-on" : ""}`} onClick={() => setSubFiltro("categoria")}>
                                <Search size={14} />
                                por categoria
                            </button>
                            <button type="button" className={`ctt-chip${subFiltro === "tags" ? " is-on" : ""}`} onClick={() => setSubFiltro("tags")}>
                                <Tag size={14} />
                                por tags
                            </button>
                            <button type="button" className={`ctt-chip${subFiltro === "tipo" ? " is-on" : ""}`} onClick={() => setSubFiltro("tipo")}>
                                <LayoutGrid size={14} />
                                por tipo
                            </button>
                            <button type="button" className={`ctt-chip${subFiltro === "saldo" ? " is-on" : ""}`} onClick={() => setSubFiltro("saldo")}>
                                <Package size={14} />
                                saldo zerado
                            </button>
                            <button type="button" className="ctt-chip ctt-chip-limpar" onClick={limparFiltros}>
                                <CircleX size={14} />
                                Limpar filtros
                            </button>
                        </div>
                        <div className="ctt-filtros-corpo">
                            <div className="ctt-filtros-card">
                                {subFiltro === "periodo" ? (
                                    <>
                                        <div className="ctt-filtros-linha">
                                            <p className="ctt-filtros-titulo">Período de análise</p>
                                            <span className="ctt-filtros-dica">Selecionar período</span>
                                        </div>
                                        <div className="ctt-pills">
                                            {MODOS_PERIODO.map(([id, nome]) => (
                                                <button key={id} type="button" className={modoPeriodo === id ? "is-on" : ""} onClick={() => escolherModo(id)}>
                                                    {nome}
                                                </button>
                                            ))}
                                        </div>
                                        {modoPeriodo === "dia" ? (
                                            <label>
                                                Data
                                                <span className="ctt-campo-ico">
                                                    <CalendarDays size={16} />
                                                    <input type="date" value={de} onChange={(evento) => { setDe(evento.target.value); setAte(evento.target.value); }} />
                                                </span>
                                            </label>
                                        ) : null}
                                        {modoPeriodo === "periodo" ? (
                                            <>
                                                <label>
                                                    Data inicial
                                                    <span className="ctt-campo-ico">
                                                        <CalendarDays size={16} />
                                                        <input type="date" value={de} onChange={(evento) => setDe(evento.target.value)} />
                                                    </span>
                                                </label>
                                                <label>
                                                    Data final
                                                    <span className="ctt-campo-ico">
                                                        <CalendarDays size={16} />
                                                        <input type="date" value={ate} onChange={(evento) => setAte(evento.target.value)} />
                                                    </span>
                                                </label>
                                            </>
                                        ) : null}
                                        {modoPeriodo === "mes" ? (
                                            <label>
                                                Mês
                                                <span className="ctt-campo-ico">
                                                    <CalendarDays size={16} />
                                                    <input type="month" value={de.slice(0, 7)} onChange={(evento) => {
                                                        const periodo = intervaloAtual("mes", `${evento.target.value}-01`, ate);
                                                        setDe(periodo.de);
                                                        setAte(periodo.ate);
                                                    }} />
                                                </span>
                                            </label>
                                        ) : null}
                                        {modoPeriodo === "ano" ? (
                                            <label>
                                                Ano
                                                <span className="ctt-campo-ico">
                                                    <CalendarDays size={16} />
                                                    <input type="number" min="2000" max="2100" value={de.slice(0, 4)} onChange={(evento) => {
                                                        const periodo = intervaloAtual("ano", `${evento.target.value}-01-01`, ate);
                                                        setDe(periodo.de);
                                                        setAte(periodo.ate);
                                                    }} />
                                                </span>
                                            </label>
                                        ) : null}
                                    </>
                                ) : null}
                                {subFiltro === "categoria" ? (
                                    <>
                                        <p className="ctt-filtros-titulo">Categoria</p>
                                        <div className="ctt-pills">
                                            <button type="button" className={categoriaId ? "" : "is-on"} onClick={() => { setCategoria(""); setCategoriaId(""); }}>sem filtro</button>
                                            <button type="button" className={categoriaId ? "is-on" : ""} onClick={() => setPainelCat(true)}>{categoria || "escolher categoria"}</button>
                                        </div>
                                    </>
                                ) : null}
                                {subFiltro === "tags" ? (
                                    <>
                                        <p className="ctt-filtros-titulo">Tags dos produtos</p>
                                        <div className="ctt-pills">
                                            <button type="button" className={tag ? "" : "is-on"} onClick={() => setTag("")}>sem filtro</button>
                                            {tags.map((item) => (
                                                <button key={item} type="button" className={tag === item ? "is-on" : ""} onClick={() => setTag(item)}>{item}</button>
                                            ))}
                                        </div>
                                    </>
                                ) : null}
                                {subFiltro === "tipo" ? (
                                    <>
                                        <p className="ctt-filtros-titulo">Tipo</p>
                                        <div className="ctt-pills">
                                            {TIPOS.map((item) => (
                                                <button key={item.id || "todos"} type="button" className={tipo === item.id ? "is-on" : ""} onClick={() => setTipo(item.id)}>{item.label}</button>
                                            ))}
                                        </div>
                                    </>
                                ) : null}
                                {subFiltro === "saldo" ? (
                                    <>
                                        <p className="ctt-filtros-titulo">Saldo final</p>
                                        <label className="giro-modal-check">
                                            <input type="checkbox" checked={saldoZerado} onChange={(evento) => setSaldoZerado(evento.target.checked)} />
                                            <span>Considerar produtos cujo saldo final é zerado</span>
                                        </label>
                                        <p>Inclui no cálculo os produtos que fecharam o período com saldo zero.</p>
                                    </>
                                ) : null}
                            </div>
                            <div className="ctt-filtros-card">
                                <div className="ctt-filtros-cabeca">
                                    <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                    <div>
                                        <strong>Filtros de pesquisa</strong>
                                        <p>Utilize os filtros ao lado para refinar o cálculo do giro de estoque.</p>
                                    </div>
                                </div>
                                <div className="ctt-filtros-grade">
                                    <label>
                                        Categoria
                                        <span className="ctt-campo-ico">
                                            <Search size={16} />
                                            <input readOnly value={categoria} placeholder="Selecione a categoria" onClick={() => setPainelCat(true)} />
                                            {categoria ? (
                                                <button type="button" aria-label="Limpar categoria" onClick={() => { setCategoria(""); setCategoriaId(""); }}>
                                                    <X size={14} />
                                                </button>
                                            ) : null}
                                        </span>
                                    </label>
                                    <label>
                                        Tags dos produtos
                                        <span className="ctt-campo-ico">
                                            <Tag size={16} />
                                            <select value={tag} onChange={(evento) => setTag(evento.target.value)}>
                                                <option value="">Selecione as tags</option>
                                                {tags.map((item) => <option key={item} value={item}>{item}</option>)}
                                            </select>
                                        </span>
                                    </label>
                                    <label>
                                        Tipo
                                        <span className="ctt-campo-ico">
                                            <LayoutGrid size={16} />
                                            <select value={tipo} onChange={(evento) => setTipo(evento.target.value)}>
                                                {TIPOS.map((item) => <option key={item.id || "todos"} value={item.id}>{item.id ? item.label : "Selecione o tipo"}</option>)}
                                            </select>
                                        </span>
                                    </label>
                                    <label className="giro-modal-check">
                                        <input type="checkbox" checked={saldoZerado} onChange={(evento) => setSaldoZerado(evento.target.checked)} />
                                        <span>Considerar saldo final zerado</span>
                                        <em className="giro-info" title="Inclui no cálculo os produtos que fecharam o período com saldo zero.">
                                            <Info size={14} />
                                        </em>
                                    </label>
                                </div>
                                <div className="ctt-filtros-acoes">
                                    <button type="submit" className="ctt-aplicar" disabled={carregando}>
                                        <Filter size={14} />
                                        {carregando ? "Gerando…" : "Aplicar filtros"}
                                        <kbd>CTRL + ENTER</kbd>
                                    </button>
                                    <button type="button" className="ctt-filtros-limpar" onClick={limparFiltros}>
                                        Limpar filtros
                                    </button>
                                </div>
                            </div>
                        </div>
                    </form>
                </div>
            ) : null}

            {aviso ? <p className="giro-aviso">{aviso}</p> : null}
            {carregando && !dados ? <p className="giro-vazio">Calculando o giro de estoque…</p> : null}

            {dados ? <section className="giro-painel">
                <article className="giro-card giro-resumo">
                    <div className="giro-donut-box">
                        <Donut fatias={fatias} />
                        <div className="giro-donut-centro">
                            <strong>{produtos.length ? "100,00%" : "0,00%"}</strong>
                            <span>do estoque analisado</span>
                        </div>
                    </div>
                    <ul className="giro-fatias">
                        {fatias.map((fatia) => (
                            <li key={fatia.id}>
                                <i style={{ background: fatia.cor }} />
                                <span>{fatia.nome}</span>
                                <b>{num(produtos.length ? (fatia.qtd / produtos.length) * 100 : 0)}%</b>
                            </li>
                        ))}
                    </ul>
                    <div className="giro-total">
                        <Package size={16} />
                        <span>Total de produtos<strong>{inteiro(produtos.length)}</strong></span>
                    </div>
                </article>
                <article className="giro-card giro-intervalos">
                    <h2>Intervalos de classificação do giro de estoque</h2>
                    <div className="giro-slider">
                        <div
                            className="giro-trilho"
                            style={{
                                background: `linear-gradient(90deg, ${CORES.encalhe} 0%, ${CORES.encalhe} ${(piso / SLIDER_MAX) * 100}%, ${CORES.baixo} ${(piso / SLIDER_MAX) * 100}%, ${CORES.baixo} ${(teto / SLIDER_MAX) * 100}%, ${CORES.normal} ${(teto / SLIDER_MAX) * 100}%, ${CORES.normal} 100%)`
                            }}
                        />
                        <input
                            type="range"
                            min="0"
                            max={SLIDER_MAX}
                            step="0.01"
                            value={piso}
                            aria-label="Limite do encalhe"
                            onChange={(evento) => mudarPiso(evento.target.value)}
                        />
                        <input
                            type="range"
                            min="0"
                            max={SLIDER_MAX}
                            step="0.01"
                            value={teto}
                            aria-label="Limite do baixo giro"
                            onChange={(evento) => mudarTeto(evento.target.value)}
                        />
                    </div>
                    <div className="giro-legenda">
                        {ORDEM_FAIXA.map((id) => (
                            <span key={id}>
                                <i style={{ background: CORES[id] }} />
                                <b>{NOMES[id]}</b>
                                {id === "encalhe" ? rotuloAte(piso) : id === "baixo" ? rotuloEntre(piso, teto) : rotuloAcima(teto)}
                            </span>
                        ))}
                    </div>
                    <table className="giro-metricas">
                        <thead>
                            <tr>
                                <th>Indicador</th>
                                {ORDEM_FAIXA.map((id) => (
                                    <th key={id} style={{ background: FUNDOS[id], color: CORES[id] }}>
                                        {NOMES[id]}
                                        <small>{id === "encalhe" ? rotuloAte(piso) : id === "baixo" ? rotuloEntre(piso, teto) : rotuloAcima(teto)}</small>
                                    </th>
                                ))}
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <th>Giro Médio</th>
                                {ORDEM_FAIXA.map((id) => <td key={id}>{num(media(grupos[id], "giro"))}</td>)}
                                <td>{num(media(todos, "giro"))}</td>
                            </tr>
                            <tr>
                                <th>
                                    DSI Médio
                                    <span className="giro-tip">
                                        <Info size={13} />
                                        <span>Dias para venda do estoque</span>
                                    </span>
                                </th>
                                {ORDEM_FAIXA.map((id) => <td key={id}>{num(media(grupos[id], "dsi"))}</td>)}
                                <td>{num(media(todos, "dsi"))}</td>
                            </tr>
                            <tr>
                                <th>Qtd. Produtos</th>
                                {ORDEM_FAIXA.map((id) => <td key={id}>{inteiro(grupos[id].length)}</td>)}
                                <td>{inteiro(todos.length)}</td>
                            </tr>
                            <tr className="giro-ver">
                                <th />
                                {ORDEM_FAIXA.map((id) => (
                                    <td key={id}>
                                        <button type="button" onClick={() => alternarLista(id)} disabled={!grupos[id].length && aberta !== id}>
                                            {rotuloVer(id, aberta === id)}
                                        </button>
                                    </td>
                                ))}
                                <td />
                            </tr>
                        </tbody>
                    </table>
                </article>
            </section> : null}

            {dados && aberta ? (
                <section className="giro-card giro-lista">
                    <header className="giro-lista-topo">
                        <h2><Package size={18} /> {TITULOS[aberta]}</h2>
                        <form className="giro-lista-filtros" onSubmit={(evento) => {
                            evento.preventDefault();
                            setBuscaLista(rascunhoLista.busca);
                            setFiltroData(rascunhoLista.data);
                            setFiltroStatus(rascunhoLista.status);
                            setPagina(1);
                        }}>
                            <label className="giro-busca">
                                <Search size={15} />
                                <input
                                    value={rascunhoLista.busca}
                                    placeholder="Pesquisar produto, SKU ou descrição..."
                                    onChange={(evento) => setRascunhoLista((atual) => ({ ...atual, busca: evento.target.value }))}
                                />
                            </label>
                            <select value={rascunhoLista.data} onChange={(evento) => setRascunhoLista((atual) => ({ ...atual, data: evento.target.value }))}>
                                <option value="">Data de entrada</option>
                                <option value="com">Com data</option>
                                <option value="sem">Sem data</option>
                                <option value="30">Últimos 30 dias</option>
                                <option value="90">Últimos 90 dias</option>
                                <option value="365">Últimos 12 meses</option>
                            </select>
                            <select value={rascunhoLista.status} onChange={(evento) => setRascunhoLista((atual) => ({ ...atual, status: evento.target.value }))}>
                                <option value="">Status</option>
                                <option value="venda">Com venda</option>
                                <option value="sem-venda">Sem venda</option>
                            </select>
                            <button type="submit" className="giro-cta">Aplicar</button>
                        </form>
                    </header>
                    {lista.length ? (
                        <>
                            <div className="giro-tabela-wrap">
                                <table className="giro-tabela">
                                    <thead>
                                        <tr>
                                            <th><button type="button" onClick={() => ordenar("nome")}>Produto</button></th>
                                            <th><button type="button" onClick={() => ordenar("sku")}>SKU</button></th>
                                            <th><button type="button" onClick={() => ordenar("dataCompra")}>Data de entrada</button></th>
                                            <th><button type="button" onClick={() => ordenar("notaFiscal")}>NF de entrada</button></th>
                                            <th><button type="button" onClick={() => ordenar("estoqueAtual")}>Estoque atual</button></th>
                                            <th><button type="button" onClick={() => ordenar("estoqueMedio")}>Estoque médio</button></th>
                                            <th><button type="button" onClick={() => ordenar("vendas")}>Total de vendas</button></th>
                                            <th><button type="button" onClick={() => ordenar("giro")}>Giro de estoque</button></th>
                                            <th>
                                                <span className="giro-th-dsi">
                                                    <button type="button" onClick={() => ordenar("dsi")}>DSI</button>
                                                    <span className="giro-tip">
                                                        <Info size={13} />
                                                        <span>Dias para venda do estoque</span>
                                                    </span>
                                                </span>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visiveis.map((item) => (
                                            <tr key={item.id}>
                                                <td>
                                                    <Link className="giro-prod" to={{ pathname: "/produtos", hash: `view/${item.id}` }} title="Abrir produto">
                                                        <Package size={14} />
                                                        {item.nome || "—"}
                                                    </Link>
                                                </td>
                                                <td>{item.sku || "—"}</td>
                                                <td>{dataBr(item.dataCompra)}</td>
                                                <td>
                                                    {item.notaEntradaId ? (
                                                        <Link className="giro-nf" to={`/notas_entrada/${item.notaEntradaId}`} title="Abrir nota de entrada">
                                                            {item.notaFiscal || "NF"}
                                                        </Link>
                                                    ) : (item.notaFiscal || "—")}
                                                </td>
                                                <td>{num(item.estoqueAtual)}</td>
                                                <td>{num(item.estoqueMedio)}</td>
                                                <td>{num(item.vendas)}</td>
                                                <td>{num(item.giro)}</td>
                                                <td>{num(item.dsi)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <footer className="giro-pager">
                                <span>
                                    Mostrando {inteiro((paginaAtual - 1) * porPagina + 1)} a {inteiro(Math.min(lista.length, paginaAtual * porPagina))} de {inteiro(lista.length)} produtos
                                </span>
                                <div className="giro-pager-nums">
                                    <button type="button" onClick={() => setPagina((atual) => Math.max(1, atual - 1))} disabled={paginaAtual <= 1} aria-label="Página anterior">
                                        <ChevronLeft size={16} />
                                    </button>
                                    {numeros.map((item, indice) => (
                                        item === "…"
                                            ? <span key={`r${indice}`}>…</span>
                                            : (
                                                <button
                                                    key={item}
                                                    type="button"
                                                    className={item === paginaAtual ? "is-on" : ""}
                                                    onClick={() => setPagina(item)}
                                                >
                                                    {item}
                                                </button>
                                            )
                                    ))}
                                    <button type="button" onClick={() => setPagina((atual) => Math.min(paginas, atual + 1))} disabled={paginaAtual >= paginas} aria-label="Próxima página">
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                                <select value={porPagina} onChange={(evento) => { setPorPagina(Number(evento.target.value)); setPagina(1); }}>
                                    <option value={10}>10 por página</option>
                                    <option value={25}>25 por página</option>
                                    <option value={50}>50 por página</option>
                                    <option value={100}>100 por página</option>
                                    <option value={200}>200 por página</option>
                                    <option value={500}>500 por página</option>
                                </select>
                            </footer>
                        </>
                    ) : (
                        <p className="giro-vazio">Nenhum produto nesta faixa.</p>
                    )}
                </section>
            ) : null}
            {painelCat ? (
                <PainelCategorias
                    atualId={categoriaId}
                    onFechar={() => setPainelCat(false)}
                    onAtribuir={(cat) => {
                        setCategoria(cat.nome);
                        setCategoriaId(String(cat.id));
                        setPagina(1);
                        setPainelCat(false);
                    }}
                />
            ) : null}
        </div>
    );
}
