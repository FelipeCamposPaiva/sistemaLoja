import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    Ban,
    Briefcase,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleX,
    Download,
    Eye,
    Filter,
    MoreHorizontal,
    MoreVertical,
    PenLine,
    Plus,
    Printer,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Trash2,
    Wrench,
    X
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import {
    excluirServicoCadastro,
    gravarServicosCadastro,
    listarServicosCadastro,
    moedaServico,
    restaurarServicoCadastro,
    rotuloStatus,
    salvarServicoCadastro,
    UNIDADES_SERVICO
} from "../../constants/servicosCadastro";
import { listarProdutos } from "../../services/produto.service";
import ServicoForm from "./ServicoForm";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/servicos-cadastro.css";

const POR_PAGINA = 50;
const TAMANHOS = [10, 20, 50, 100, 200];

const ABAS = [
    { id: "todos", label: "Todos", icon: Briefcase, cor: "#ff2f92", fundo: "#ffe4f2" },
    { id: "ativos", label: "Ativos", icon: Check, cor: "#16a34a", fundo: "#e5f8ec" },
    { id: "inativos", label: "Inativos", icon: Ban, cor: "#e11d48", fundo: "#ffe4e6" },
    { id: "excluidos", label: "Excluídos", icon: Trash2, cor: "#9333ea", fundo: "#f4e8ff" }
];

const REFINOS = [
    { id: "", label: "Não refinar" },
    { id: "descricao", label: "Descrição" },
    { id: "codigo", label: "Código" },
    { id: "listaServico", label: "Lista de serviço" }
];

const PLACEHOLDERS = {
    "": "Pesquise por descrição, código ou lista de serviço",
    descricao: "Pesquise por descrição",
    codigo: "Pesquise por código",
    listaServico: "Pesquise pelo código da lista de serviço"
};

const ORDENS = [
    { id: "descricao", label: "Descrição" },
    { id: "codigo", label: "Código" },
    { id: "preco", label: "Preço" },
    { id: "unidade", label: "Unidade" }
];

function visivelNaAba(item, aba) {
    if (aba === "excluidos") {
        return Boolean(item.excluido) || item.status === "excluido";
    }
    if (item.excluido || item.status === "excluido") {
        return false;
    }
    if (aba === "ativos") {
        return item.status === "ativo";
    }
    if (aba === "inativos") {
        return item.status === "inativo";
    }
    return true;
}

function classeSituacao(status) {
    return status === "ativo" ? "is-on" : "is-off";
}

function exportarPlanilha(itens) {
    const linhas = [["Código", "Descrição", "Unidade", "Preço", "Lista de serviço", "ISS", "CNAE", "NBS", "Situação"].join(";")];
    itens.forEach((item) => {
        linhas.push([
            item.codigo,
            item.descricao,
            item.unidade,
            item.preco,
            item.listaServico,
            item.iss,
            item.cnae,
            item.nbs,
            rotuloStatus(item.status)
        ].map((valor) => `"${String(valor ?? "").replaceAll("\"", "\"\"")}"`).join(";"));
    });
    const blob = new Blob([`\uFEFF${linhas.join("\n")}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "servicos.csv";
    link.click();
    URL.revokeObjectURL(url);
}

export default function Servicos() {
    const [lista, setLista] = useState(() => listarServicosCadastro());
    const [busca, setBusca] = useState("");
    const [refino, setRefino] = useState("");
    const [aba, setAba] = useState("todos");
    const [unidade, setUnidade] = useState("");
    const [rascunho, setRascunho] = useState({ unidade: "" });
    const [rascunhoOrdem, setRascunhoOrdem] = useState("descricao");
    const [aberto, setAberto] = useState(null);
    const [ordem, setOrdem] = useState({ campo: "descricao", dir: 1 });
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(POR_PAGINA);
    const [marcados, setMarcados] = useState([]);
    const [menuId, setMenuId] = useState("");
    const [modal, setModal] = useState(null);
    const [catalogo, setCatalogo] = useState([]);
    const [aviso, setAviso] = useState("");

    useEffect(() => {
        function fechar(evento) {
            const alvo = evento.target;
            if (alvo?.closest?.(".ctt-drop, .ctt-row-menu, .ctt-filtros-painel")) {
                return;
            }
            setAberto(null);
            setMenuId("");
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    useEffect(() => {
        let vivo = true;
        listarProdutos()
            .then((dados) => {
                if (vivo) {
                    setCatalogo(Array.isArray(dados) ? dados : []);
                }
            })
            .catch(() => {
                if (vivo) {
                    setCatalogo([]);
                }
            });
        return () => {
            vivo = false;
        };
    }, []);

    function recarregar() {
        setLista(listarServicosCadastro());
    }

    const totais = useMemo(() => ({
        todos: lista.filter((item) => !item.excluido && item.status !== "excluido").length,
        ativos: lista.filter((item) => !item.excluido && item.status === "ativo").length,
        inativos: lista.filter((item) => !item.excluido && item.status === "inativo").length,
        excluidos: lista.filter((item) => item.excluido || item.status === "excluido").length
    }), [lista]);

    const filtrados = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        const campos = {
            "": ["descricao", "codigo", "listaServico"],
            descricao: ["descricao"],
            codigo: ["codigo"],
            listaServico: ["listaServico"]
        }[refino] || ["descricao", "codigo", "listaServico"];
        const dados = lista.filter((item) => {
            if (!visivelNaAba(item, aba)) {
                return false;
            }
            if (unidade && item.unidade !== unidade) {
                return false;
            }
            if (!termo) {
                return true;
            }
            return campos.some((campo) => String(item[campo] || "").toLowerCase().includes(termo));
        });
        return [...dados].sort((a, b) => {
            if (ordem.campo === "preco") {
                return (Number(a.preco) - Number(b.preco)) * ordem.dir;
            }
            const va = String(a[ordem.campo] || "");
            const vb = String(b[ordem.campo] || "");
            return va.localeCompare(vb, "pt-BR", { numeric: true }) * ordem.dir;
        });
    }, [lista, busca, refino, aba, unidade, ordem]);

    const paginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
    const paginaAtual = Math.min(pagina, paginas);
    const inicio = (paginaAtual - 1) * porPagina;
    const visiveis = filtrados.slice(inicio, inicio + porPagina);
    const temFiltro = Boolean(busca || refino || unidade);
    const selecionados = lista.filter((item) => marcados.includes(item.id));
    const podeAtivar = selecionados.some((item) => !item.excluido && item.status !== "ativo");
    const podeInativar = selecionados.some((item) => !item.excluido && item.status === "ativo");
    const podeRestaurar = selecionados.some((item) => item.excluido || item.status === "excluido");
    const podeExcluir = selecionados.some((item) => !item.excluido && item.status !== "excluido");

    useEffect(() => {
        setPagina(1);
    }, [busca, refino, aba, unidade, porPagina]);

    function ordenar(campo) {
        setOrdem((atual) => ({ campo, dir: atual.campo === campo ? -atual.dir : 1 }));
    }

    function abrirNovo() {
        setModal({ modo: "editar" });
        setAberto(null);
    }

    function abrir(servico, modo) {
        setModal({ modo, servico });
        setMenuId("");
        setAberto(null);
    }

    function salvarFicha(dados) {
        const item = salvarServicoCadastro(dados);
        const proxima = listarServicosCadastro();
        setLista(proxima);
        setModal({ modo: "editar", servico: proxima.find((atual) => String(atual.id) === String(item.id)) || item });
        setAviso("Serviço salvo.");
    }

    function excluir(servico) {
        if (!window.confirm(`Excluir ${servico.descricao}? O registro vai para Excluídos.`)) {
            return;
        }
        excluirServicoCadastro(servico.id);
        recarregar();
        setMenuId("");
        setMarcados((ids) => ids.filter((id) => id !== servico.id));
        setAviso("Serviço movido para excluídos.");
    }

    function aplicarNos(ids, patch) {
        const alvo = new Set(ids.map(String));
        const proxima = listarServicosCadastro().map((item) => (
            alvo.has(String(item.id))
                ? { ...item, ...patch, atualizadoEm: new Date().toISOString() }
                : item
        ));
        gravarServicosCadastro(proxima);
        setLista(proxima);
        setMarcados([]);
        setAberto(null);
    }

    function excluirSelecionados() {
        const alvos = selecionados.filter((item) => !item.excluido && item.status !== "excluido");
        if (!alvos.length) {
            return;
        }
        if (!window.confirm(`Excluir ${alvos.length} serviço(s)? Os registros vão para Excluídos.`)) {
            return;
        }
        aplicarNos(alvos.map((item) => item.id), { excluido: true, status: "excluido" });
        setAviso("Serviços movidos para excluídos.");
    }

    function limparFiltros() {
        setBusca("");
        setRefino("");
        setUnidade("");
        setRascunho({ unidade: "" });
        setAberto(null);
    }

    function abrirFiltros() {
        const abrindo = aberto !== "filtros";
        setRascunho({ unidade });
        setRascunhoOrdem(ordem.campo);
        setAberto(abrindo ? "filtros" : null);
    }

    if (modal) {
        return (
            <ServicoForm
                key={modal.servico?.id || "novo"}
                servico={modal.servico || null}
                lista={lista}
                catalogo={catalogo}
                leitura={modal.modo === "ver"}
                onFechar={() => setModal(null)}
                onSalvar={salvarFicha}
                onAbrir={(item) => setModal({ modo: "editar", servico: item })}
            />
        );
    }

    return (
        <div className="ctt-page ctt-loja srv-page">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/contatos#/">Cadastros</Link>
                <span>›</span>
                <Link to={ROTAS.CADASTRO_SERVICOS} aria-current="page">Serviços</Link>
            </nav>

            <div className="ctt-hero">
                <div>
                    <h2>Serviços</h2>
                    <p className="ctt-sub">Cadastre os serviços vendidos pela loja, com preço, unidade e dados para a nota de serviço.</p>
                    {aviso ? <p className="ctt-sub ctt-ok">{aviso}</p> : null}
                </div>
                <div className="ctt-acoes">
                    <div className="ctt-drop">
                        <button type="button" className="ctt-btn-incluir" onClick={abrirNovo}>
                            <Plus size={16} />
                            Incluir serviço
                        </button>
                        <button
                            type="button"
                            className={`ctt-btn-incluir-mais${aberto === "mais" ? " is-on" : ""}`}
                            aria-label="Mais ações de cadastro"
                            onClick={() => setAberto(aberto === "mais" ? null : "mais")}
                        >
                            <ChevronDown size={16} />
                        </button>
                        {aberto === "mais" ? (
                            <div className="ctt-menu ctt-menu-mais">
                                <button type="button" onClick={() => { window.print(); setAberto(null); }}>
                                    <Printer size={15} />
                                    Imprimir
                                </button>
                                <button type="button" onClick={() => { exportarPlanilha(filtrados); setAberto(null); }}>
                                    <Download size={15} />
                                    Exportar serviços para planilha
                                </button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="ctt-toolbar">
                <div className="ctt-busca-linha">
                    <label className="fer-search ctt-busca">
                        <input
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Escape") {
                                    setBusca("");
                                }
                            }}
                            placeholder={PLACEHOLDERS[refino] || PLACEHOLDERS[""]}
                            aria-label="Pesquisar serviços"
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
                                <p>Refinar Busca</p>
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
                            <button type="button" className="ctt-filtros-btn" onClick={abrirFiltros}>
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
                                        <div className="ctt-filtros-corpo">
                                            <div className="ctt-filtros-card">
                                                <p className="ctt-filtros-titulo">Ordenar por</p>
                                                <div className="ctt-pills">
                                                    {ORDENS.map((item) => (
                                                        <button
                                                            key={item.id}
                                                            type="button"
                                                            className={rascunhoOrdem === item.id ? "is-on" : ""}
                                                            onClick={() => setRascunhoOrdem(item.id)}
                                                        >
                                                            {item.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="ctt-filtros-card">
                                                <div className="ctt-filtros-cabeca">
                                                    <span className="ctt-filtros-marca" aria-hidden="true"><Wrench size={18} /></span>
                                                    <div>
                                                        <strong>Filtros de pesquisa</strong>
                                                        <p>Refine a listagem pela unidade do serviço.</p>
                                                    </div>
                                                </div>
                                                <label>
                                                    Unidade
                                                    <span className="ctt-campo-ico">
                                                        <Wrench size={16} />
                                                        <select
                                                            value={rascunho.unidade}
                                                            onChange={(e) => setRascunho({ unidade: e.target.value })}
                                                        >
                                                            <option value="">Todas</option>
                                                            {UNIDADES_SERVICO.map((sigla) => (
                                                                <option key={sigla} value={sigla}>{sigla}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <div className="ctt-filtros-acoes">
                                                    <button
                                                        type="button"
                                                        className="ctt-aplicar"
                                                        onClick={() => {
                                                            setUnidade(rascunho.unidade);
                                                            setOrdem({ campo: rascunhoOrdem, dir: 1 });
                                                            setAberto(null);
                                                        }}
                                                    >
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
                        {ABAS.map((tab) => {
                            const Icone = tab.icon;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className={`ctt-card${aba === tab.id ? " is-active" : ""}`}
                                    style={{ "--card": tab.cor, "--card-bg": tab.fundo }}
                                    onClick={() => setAba(tab.id)}
                                >
                                    <span className="ctt-card-ico" aria-hidden="true">
                                        <Icone size={18} />
                                    </span>
                                    <span className="ctt-card-txt">
                                        <strong>{totais[tab.id]}</strong>
                                        <span>{tab.label}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="erp-table-scroll">
                {!visiveis.length && temFiltro ? (
                    <div className="ctt-vazio-filtros">
                        <h3>Nenhum serviço com esses filtros.</h3>
                        <p>Não encontramos serviços que atendam aos filtros selecionados.</p>
                        <button type="button" className="ctt-vazio-limpar" onClick={limparFiltros}>
                            <CircleX size={16} />
                            Limpar filtros
                        </button>
                    </div>
                ) : (
                    <table className="fer-table ctt-table">
                        <thead>
                            <tr>
                                <th className="ctt-check">
                                    <input
                                        type="checkbox"
                                        checked={visiveis.length > 0 && visiveis.every((item) => marcados.includes(item.id))}
                                        onChange={() => {
                                            const ids = visiveis.map((item) => item.id);
                                            const todos = ids.every((id) => marcados.includes(id));
                                            setMarcados(todos ? marcados.filter((id) => !ids.includes(id)) : [...new Set([...marcados, ...ids])]);
                                        }}
                                        aria-label="Selecionar página"
                                    />
                                </th>
                                {[
                                    ["descricao", "Descrição"],
                                    ["codigo", "Código"],
                                    ["unidade", "Unidade"],
                                    ["preco", "Preço"],
                                    ["status", "Situação"]
                                ].map(([id, label]) => (
                                    <th key={id}>
                                        <button type="button" className="ctt-th" onClick={() => ordenar(id)}>
                                            {label} ↕
                                        </button>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {visiveis.length ? visiveis.map((item) => (
                                <tr
                                    key={item.id}
                                    className={`ctt-linha${marcados.includes(item.id) ? " is-sel" : ""}`}
                                    onClick={() => abrir(item, "editar")}
                                >
                                    <td className="ctt-check" onClick={(e) => e.stopPropagation()}>
                                        <input
                                            type="checkbox"
                                            checked={marcados.includes(item.id)}
                                            onChange={() => setMarcados((ids) => ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id])}
                                            aria-label={`Selecionar ${item.descricao}`}
                                        />
                                    </td>
                                    <td className="ctt-nome-cell" onClick={(e) => e.stopPropagation()}>
                                        <div className="ctt-row-menu">
                                            <button
                                                type="button"
                                                onClick={() => setMenuId(menuId === String(item.id) ? "" : String(item.id))}
                                                aria-label={`Ações de ${item.descricao}`}
                                            >
                                                <MoreVertical size={16} />
                                            </button>
                                            {menuId === String(item.id) ? (
                                                <div className="ctt-menu is-row" role="menu">
                                                    <div className="ctt-menu-cab">
                                                        <span className="ctt-menu-pontos" aria-hidden="true">
                                                            <MoreHorizontal size={14} />
                                                        </span>
                                                        <strong title={item.descricao}>{item.descricao}</strong>
                                                    </div>
                                                    <div className="ctt-menu-grupo">
                                                        <button type="button" role="menuitem" onClick={() => abrir(item, "ver")}>
                                                            <Eye size={16} />
                                                            ver serviço
                                                        </button>
                                                        <button type="button" role="menuitem" onClick={() => abrir(item, "editar")}>
                                                            <PenLine size={16} />
                                                            editar serviço
                                                        </button>
                                                    </div>
                                                    <div className="ctt-menu-grupo">
                                                        <hr />
                                                        {aba === "excluidos" || item.excluido ? (
                                                            <button type="button" role="menuitem" onClick={() => { restaurarServicoCadastro(item.id); recarregar(); setMenuId(""); setAviso("Serviço restaurado."); }}>
                                                                <RotateCcw size={16} />
                                                                restaurar serviço
                                                            </button>
                                                        ) : (
                                                            <button type="button" role="menuitem" onClick={() => excluir(item)}>
                                                                <Trash2 size={16} />
                                                                excluir serviço
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ) : null}
                                        </div>
                                        <button type="button" className="ctt-nome" onClick={() => abrir(item, "editar")}>
                                            {item.descricao}
                                        </button>
                                    </td>
                                    <td>{item.codigo || "—"}</td>
                                    <td>{item.unidade || "—"}</td>
                                    <td className="srv-preco">{moedaServico(item.preco)}</td>
                                    <td>
                                        <span className={`ctt-sit ${classeSituacao(item.status)}`}>{rotuloStatus(item.status)}</span>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="ctt-vazio">
                                        <strong>Nenhum serviço encontrado.</strong>
                                        <button type="button" className="ctt-btn-incluir" onClick={abrirNovo}>
                                            <Plus size={16} />
                                            Incluir serviço
                                        </button>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {marcados.length ? (
                <div className="ctt-lote">
                    <div className="ctt-lote-esq">
                        <span className="ctt-lote-qtd">
                            <strong>{String(marcados.length).padStart(2, "0")}</strong>
                            <span>de {filtrados.length} Serviços</span>
                            <button
                                type="button"
                                className="ctt-lote-limpar"
                                aria-label="Limpar seleção"
                                onClick={() => { setMarcados([]); setAberto(null); }}
                            >
                                <X size={14} />
                            </button>
                        </span>
                        {podeAtivar ? (
                            <button
                                type="button"
                                className="ctt-lote-primario"
                                onClick={() => {
                                    aplicarNos(selecionados.filter((item) => !item.excluido && item.status !== "ativo").map((item) => item.id), { status: "ativo", excluido: false });
                                    setAviso("Serviços ativados.");
                                }}
                            >
                                <Check size={15} />
                                ativar serviços
                            </button>
                        ) : null}
                        {podeInativar ? (
                            <button
                                type="button"
                                className="ctt-lote-sec"
                                onClick={() => {
                                    aplicarNos(selecionados.filter((item) => !item.excluido && item.status === "ativo").map((item) => item.id), { status: "inativo", excluido: false });
                                    setAviso("Serviços inativados.");
                                }}
                            >
                                <Ban size={15} />
                                inativar serviços
                            </button>
                        ) : null}
                        {podeRestaurar ? (
                            <button
                                type="button"
                                className="ctt-lote-sec"
                                onClick={() => {
                                    aplicarNos(selecionados.filter((item) => item.excluido || item.status === "excluido").map((item) => item.id), { status: "inativo", excluido: false });
                                    setAviso("Serviços restaurados.");
                                }}
                            >
                                <RotateCcw size={15} />
                                restaurar cadastros
                            </button>
                        ) : null}
                        {podeExcluir ? (
                            <button type="button" className="ctt-lote-sec" onClick={excluirSelecionados}>
                                <Trash2 size={15} />
                                excluir serviço
                            </button>
                        ) : null}
                    </div>
                </div>
            ) : null}

            <div className="ctt-foot">
                <p>
                    Mostrando {filtrados.length ? inicio + 1 : 0} a {Math.min(inicio + visiveis.length, filtrados.length)} de {filtrados.length} serviços
                </p>
                <nav className="ctt-pag" aria-label="Páginas">
                    <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} aria-label="Anterior">
                        <ChevronLeft size={16} />
                    </button>
                    {Array.from({ length: paginas }, (_, indice) => indice + 1).map((numero) => (
                        <button
                            key={numero}
                            type="button"
                            className={numero === paginaAtual ? "is-active" : ""}
                            onClick={() => setPagina(numero)}
                        >
                            {String(numero).padStart(2, "0")}
                        </button>
                    ))}
                    <button type="button" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima">
                        <ChevronRight size={16} />
                    </button>
                </nav>
                <label className="erp-pager-size">
                    <select value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))} aria-label="Itens por página">
                        {TAMANHOS.map((n) => (
                            <option key={n} value={n}>{n} por página</option>
                        ))}
                    </select>
                </label>
            </div>
        </div>
    );
}
