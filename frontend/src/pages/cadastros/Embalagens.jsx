import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
    ArrowUp,
    Ban,
    Box,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Cylinder,
    Download,
    Filter,
    Mail,
    MoreHorizontal,
    MoreVertical,
    Tag,
    PackageCheck,
    Plus,
    Printer,
    Scale,
    Link2,
    Search,
    Shapes,
    Trash2,
    Upload,
    X
} from "lucide-react";

import {
    dimensoesDe,
    FORMATOS_EMBALAGEM,
    definirEmbalagemPadrao,
    gravarEmbalagens,
    importarEmbalagensCorreios,
    lerEmbalagens,
    ORIGENS_EMBALAGEM,
    pesoBr,
    removerEmbalagem,
    rotuloStatus,
    rotuloTipoProduto,
    STATUS_EMBALAGEM,
    textoVinculo,
    TIPOS_EMBALAGEM,
    upsertEmbalagem
} from "../../constants/embalagens";
import ROTAS from "../../constants/rotas";
import { listarProdutos } from "../../services/produto.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/produtos.css";
import "../../styles/pages/maquinas.css";
import "../../styles/pages/embalagens.css";

const TAMANHOS = [10, 20, 50, 100, 200];

const CARDS = [
    { id: "todos", label: "Total de embalagens", icon: Box, cor: "#ff2f92", fundo: "#ffe4f2" },
    { id: "ativa", label: "Ativas", icon: PackageCheck, cor: "#16a34a", fundo: "#e5f8ec" },
    { id: "inativa", label: "Inativas", icon: Ban, cor: "#e11d48", fundo: "#ffe4e6" }
];

function exportarCsv(lista) {
    const linhas = [["Código", "Descrição", "Tipo", "Origem", "Produto vinculado", "Dimensões", "Peso", "Situação"].join(";")];
    lista.forEach((item) => {
        linhas.push([
            item.codigo,
            item.nome,
            item.tipo,
            item.origem,
            textoVinculo(item),
            dimensoesDe(item),
            pesoBr(item.peso),
            rotuloStatus(item.status)
        ].map((v) => `"${String(v ?? "").replaceAll("\"", "\"\"")}"`).join(";"));
    });
    const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "embalagens.csv";
    a.click();
    URL.revokeObjectURL(url);
}

export default function Embalagens() {
    const raiz = useRef(null);
    const [lista, setLista] = useState(lerEmbalagens);
    const [busca, setBusca] = useState("");
    const [card, setCard] = useState("todos");
    const [tipo, setTipo] = useState("");
    const [status, setStatus] = useState("");
    const [origem, setOrigem] = useState("");
    const [rascunho, setRascunho] = useState({ tipo: "", status: "", origem: "" });
    const [ordem, setOrdem] = useState("id");
    const [dir, setDir] = useState("asc");
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(50);
    const [aberto, setAberto] = useState(null);
    const [menuLinha, setMenuLinha] = useState(null);
    const [menuPos, setMenuPos] = useState(null);
    const [marcados, setMarcados] = useState([]);
    const [modal, setModal] = useState(null);
    const [aviso, setAviso] = useState("");
    const [produtos, setProdutos] = useState([]);

    useEffect(() => {
        function fechar(ev) {
            const alvo = ev.target;
            if (!(alvo instanceof Element)) {
                return;
            }
            if (alvo.closest(".emb-modal, .emb-overlay")) {
                return;
            }
            if (!alvo.closest(".ctt-drop")) {
                setAberto(null);
            }
            if (!alvo.closest(".ctt-row-menu, .emb-menu-linha")) {
                setMenuLinha(null);
                setMenuPos(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    useEffect(() => {
        let vivo = true;
        listarProdutos()
            .then((dados) => {
                if (vivo) {
                    setProdutos(Array.isArray(dados) ? dados : []);
                }
            })
            .catch(() => {
                if (vivo) {
                    setProdutos([]);
                }
            });
        return () => {
            vivo = false;
        };
    }, []);

    const visiveis = useMemo(() => {
        const termo = busca.toLowerCase().trim();
        let itens = lista.filter((item) => {
            if (card === "ativa" && item.status !== "ativa") {
                return false;
            }
            if (card === "inativa" && item.status !== "inativa") {
                return false;
            }
            if (tipo && item.tipo !== tipo) {
                return false;
            }
            if (status && item.status !== status) {
                return false;
            }
            if (origem && item.origem !== origem) {
                return false;
            }
            if (termo && ![item.codigo, item.nome, item.tipo, item.origem, dimensoesDe(item), textoVinculo(item)].join(" ").toLowerCase().includes(termo)) {
                return false;
            }
            return true;
        });
        itens = [...itens].sort((a, b) => {
            const numerico = ordem === "peso" || ordem === "comprimento" || ordem === "id";
            const va = numerico ? Number(a[ordem] || 0) : String(a[ordem] ?? "").toLowerCase();
            const vb = numerico ? Number(b[ordem] || 0) : String(b[ordem] ?? "").toLowerCase();
            if (va < vb) {
                return dir === "asc" ? -1 : 1;
            }
            if (va > vb) {
                return dir === "asc" ? 1 : -1;
            }
            return 0;
        });
        return itens;
    }, [lista, busca, card, tipo, status, origem, ordem, dir]);

    const tiposUnicos = useMemo(
        () => [...new Set(lista.map((item) => item.tipo).filter(Boolean))],
        [lista]
    );
    const pesoMedio = useMemo(() => {
        if (!lista.length) {
            return 0;
        }
        return lista.reduce((soma, item) => soma + Number(item.peso || 0), 0) / lista.length;
    }, [lista]);
    const contagens = useMemo(() => ({
        todos: lista.length,
        ativa: lista.filter((item) => item.status === "ativa").length,
        inativa: lista.filter((item) => item.status === "inativa").length
    }), [lista]);

    const totalPaginas = Math.max(1, Math.ceil(visiveis.length / porPagina));
    const paginaAtual = Math.min(pagina, totalPaginas);
    const inicio = (paginaAtual - 1) * porPagina;
    const fatia = visiveis.slice(inicio, inicio + porPagina);
    const temFiltro = Boolean(busca || tipo || status || origem || card !== "todos");

    useEffect(() => {
        setPagina(1);
    }, [busca, card, tipo, status, origem, ordem, dir, porPagina]);

    function limparFiltros() {
        setBusca("");
        setTipo("");
        setStatus("");
        setOrigem("");
        setCard("todos");
        setAberto(null);
    }

    function ordenar(campo) {
        if (ordem === campo) {
            setDir((atual) => (atual === "asc" ? "desc" : "asc"));
            return;
        }
        setOrdem(campo);
        setDir("asc");
    }

    function salvar(dados, atual) {
        const { lista: nova } = upsertEmbalagem(lista, { ...atual, ...dados });
        setLista(nova);
        setModal(null);
    }

    function excluir(item) {
        if (!window.confirm(`Excluir ${item.nome}?`)) {
            return;
        }
        setLista(removerEmbalagem(lista, item.id));
        setMarcados((atual) => atual.filter((id) => id !== item.id));
    }

    const selecionadas = visiveis.filter((item) => marcados.includes(item.id));
    const podeAtivar = selecionadas.some((item) => item.status !== "ativa");
    const podeInativar = selecionadas.some((item) => item.status === "ativa");

    function excluirLote() {
        if (!selecionadas.length) {
            return;
        }
        if (!window.confirm(`Excluir ${selecionadas.length} embalagem(ns)?`)) {
            return;
        }
        const ids = new Set(selecionadas.map((item) => item.id));
        setLista(gravarEmbalagens(lista.filter((item) => !ids.has(item.id))));
        setMarcados((atual) => atual.filter((id) => !ids.has(id)));
        setAberto(null);
    }

    function aplicarSituacao(status) {
        const ids = new Set(selecionadas.map((item) => item.id));
        setLista(gravarEmbalagens(lista.map((item) => (
            ids.has(item.id) ? { ...item, status } : item
        ))));
        setAviso(status === "ativa" ? "Embalagens ativadas." : "Embalagens inativadas.");
    }

    function fecharMenuLinha() {
        setMenuLinha(null);
        setMenuPos(null);
    }

    function abrirMenuLinha(evento, id) {
        evento.stopPropagation();
        if (menuLinha === id) {
            fecharMenuLinha();
            return;
        }
        const rect = evento.currentTarget.getBoundingClientRect();
        const largura = 320;
        const margem = 12;
        let left = rect.left;
        if (left + largura > window.innerWidth - margem) {
            left = Math.max(margem, window.innerWidth - largura - margem);
        }
        const abaixo = window.innerHeight - rect.bottom - margem;
        const acima = rect.top - margem;
        if (abaixo < 280 && acima > abaixo) {
            setMenuPos({
                left,
                bottom: window.innerHeight - rect.top + 6,
                maxHeight: Math.max(180, Math.min(420, acima - 6))
            });
        } else {
            setMenuPos({
                left,
                top: rect.bottom + 6,
                maxHeight: Math.max(180, Math.min(420, abaixo - 6))
            });
        }
        setMenuLinha(id);
    }

    function marcarPadrao(item) {
        setLista(definirEmbalagemPadrao(lista, item.id));
        fecharMenuLinha();
        setAviso(`${item.nome} marcada como embalagem padrão.`);
    }

    useEffect(() => {
        if (!menuLinha) {
            return undefined;
        }
        const quadro = document.querySelector(".emb-page .erp-table-scroll");
        function fechar() {
            setMenuLinha(null);
            setMenuPos(null);
        }
        quadro?.addEventListener("scroll", fechar, { passive: true });
        window.addEventListener("resize", fechar);
        return () => {
            quadro?.removeEventListener("scroll", fechar);
            window.removeEventListener("resize", fechar);
        };
    }, [menuLinha]);

    const itemMenu = lista.find((item) => item.id === menuLinha) || null;

    function criarCorreios() {
        const { lista: nova, incluidas } = importarEmbalagensCorreios(lista);
        setLista(nova);
        setAberto(null);
        setAviso(incluidas
            ? `${incluidas} embalagem(ns) dos Correios incluídas.`
            : "As embalagens dos Correios já estavam cadastradas.");
    }

    return (
        <div className="ctt-page ctt-loja mq-page emb-page" ref={raiz}>
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/contatos#/">Cadastros</Link>
                <span>›</span>
                <Link to={ROTAS.EMBALAGENS} aria-current="page">Embalagens</Link>
            </nav>

            <div className="ctt-hero">
                <div>
                    <h2>Embalagens</h2>
                    <p className="ctt-sub">Cadastre e gerencie os tipos de embalagens que você utiliza nos seus produtos.</p>
                    {aviso ? <p className="ctt-sub ctt-ok">{aviso}</p> : null}
                </div>
                <div className="ctt-acoes">
                    <div className="ctt-drop">
                        <button type="button" className="ctt-btn-incluir" onClick={() => setModal({})}>
                            <Plus size={16} />
                            Incluir embalagem
                        </button>
                        <button
                            type="button"
                            className={`ctt-btn-incluir-mais${aberto === "mais" ? " is-on" : ""}`}
                            aria-label="Mais ações"
                            onClick={() => setAberto(aberto === "mais" ? null : "mais")}
                        >
                            <ChevronDown size={16} />
                        </button>
                        {aberto === "mais" ? (
                            <div className="ctt-menu ctt-menu-mais">
                                <button type="button" onClick={criarCorreios}>
                                    <Upload size={15} />
                                    Importar embalagens dos Correios
                                </button>
                                <button type="button" onClick={() => { exportarCsv(visiveis); setAberto(null); }}>
                                    <Download size={15} />
                                    Exportar embalagens para planilha
                                </button>
                                <button type="button" onClick={() => { window.print(); setAberto(null); }}>
                                    <Printer size={15} />
                                    Imprimir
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
                            placeholder="Pesquise por nome, código ou descrição..."
                            aria-label="Pesquisar embalagens"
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
                            className="ctt-filtros-btn"
                            onClick={() => {
                                if (aberto === "filtros") {
                                    setAberto(null);
                                    return;
                                }
                                setRascunho({ tipo, status, origem });
                                setAberto("filtros");
                            }}
                        >
                            <Filter size={16} />
                            Filtros
                        </button>
                        {aberto === "filtros" ? (
                            <div className="ctt-filtros-bg" onClick={() => setAberto(null)}>
                                <div className="ctt-menu ctt-menu-form ctt-filtros-painel emb-filtros" onClick={(evento) => evento.stopPropagation()}>
                                    <header className="ctt-filtros-topo">
                                        <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                        <h3>Filtros</h3>
                                        <button type="button" className="ctt-filtros-fechar" onClick={() => setAberto(null)}>
                                            fechar
                                            <X size={14} />
                                        </button>
                                    </header>
                                    <div className="ctt-filtros-card">
                                        <p className="ctt-filtros-titulo">Tipo</p>
                                        <div className="ctt-pills">
                                            <button type="button" className={!rascunho.tipo ? "is-on" : ""} onClick={() => setRascunho((atual) => ({ ...atual, tipo: "" }))}>
                                                Todos
                                            </button>
                                            {TIPOS_EMBALAGEM.map((item) => (
                                                <button
                                                    key={item}
                                                    type="button"
                                                    className={rascunho.tipo === item ? "is-on" : ""}
                                                    onClick={() => setRascunho((atual) => ({ ...atual, tipo: item }))}
                                                >
                                                    {item}
                                                </button>
                                            ))}
                                        </div>
                                        <p className="ctt-filtros-titulo">Situação</p>
                                        <div className="ctt-pills">
                                            <button type="button" className={!rascunho.status ? "is-on" : ""} onClick={() => setRascunho((atual) => ({ ...atual, status: "" }))}>
                                                Todas
                                            </button>
                                            {STATUS_EMBALAGEM.map((item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    className={rascunho.status === item.id ? "is-on" : ""}
                                                    onClick={() => setRascunho((atual) => ({ ...atual, status: item.id }))}
                                                >
                                                    {item.label}
                                                </button>
                                            ))}
                                        </div>
                                        <p className="ctt-filtros-titulo">Origem</p>
                                        <div className="ctt-pills">
                                            <button type="button" className={!rascunho.origem ? "is-on" : ""} onClick={() => setRascunho((atual) => ({ ...atual, origem: "" }))}>
                                                Todas
                                            </button>
                                            {ORIGENS_EMBALAGEM.map((item) => (
                                                <button
                                                    key={item}
                                                    type="button"
                                                    className={rascunho.origem === item ? "is-on" : ""}
                                                    onClick={() => setRascunho((atual) => ({ ...atual, origem: item }))}
                                                >
                                                    {item}
                                                </button>
                                            ))}
                                        </div>
                                        <div className="ctt-filtros-acoes">
                                            <button
                                                type="button"
                                                className="ctt-aplicar"
                                                onClick={() => {
                                                    setTipo(rascunho.tipo);
                                                    setStatus(rascunho.status);
                                                    setOrigem(rascunho.origem);
                                                    setAberto(null);
                                                }}
                                            >
                                                <Filter size={14} />
                                                Aplicar filtros
                                            </button>
                                            <button
                                                type="button"
                                                className="ctt-filtros-limpar"
                                                onClick={() => {
                                                    setRascunho({ tipo: "", status: "", origem: "" });
                                                    setTipo("");
                                                    setStatus("");
                                                    setOrigem("");
                                                }}
                                            >
                                                <Ban size={14} />
                                                Limpar filtros
                                            </button>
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
                    {CARDS.map((c) => {
                        const Icone = c.icon;
                        return (
                            <button
                                key={c.id}
                                type="button"
                                className={`ctt-card${card === c.id ? " is-active" : ""}`}
                                style={{ "--card": c.cor, "--card-bg": c.fundo }}
                                onClick={() => setCard(c.id)}
                            >
                                <span className="ctt-card-ico" aria-hidden>
                                    <Icone size={18} />
                                </span>
                                <span className="ctt-card-txt">
                                    <strong>{contagens[c.id]}</strong>
                                    <span>{c.label}</span>
                                </span>
                            </button>
                        );
                    })}
                    <div className="ctt-card" style={{ "--card": "#d97706", "--card-bg": "#fff3d6" }}>
                        <span className="ctt-card-ico" aria-hidden>
                            <Scale size={18} />
                        </span>
                        <span className="ctt-card-txt">
                            <strong>{pesoBr(pesoMedio)}</strong>
                            <span>Peso médio</span>
                        </span>
                    </div>
                    <div className="ctt-card" style={{ "--card": "#7c3aed", "--card-bg": "#f3e8ff" }}>
                        <span className="ctt-card-ico" aria-hidden>
                            <Shapes size={18} />
                        </span>
                        <span className="ctt-card-txt">
                            <strong>{tiposUnicos.length}</strong>
                            <span>Tipos</span>
                            <small>{tiposUnicos.join(" e ") || "—"}</small>
                        </span>
                    </div>
                </div>
            </div>

            <div className="erp-table-scroll">
                <table className="fer-table ctt-table">
                    <thead>
                        <tr>
                            <th className="ctt-check">
                                <input
                                    type="checkbox"
                                    checked={fatia.length > 0 && fatia.every((item) => marcados.includes(item.id))}
                                    onChange={() => {
                                        const ids = fatia.map((item) => item.id);
                                        const todos = ids.every((id) => marcados.includes(id));
                                        setMarcados(todos
                                            ? marcados.filter((id) => !ids.includes(id))
                                            : [...new Set([...marcados, ...ids])]);
                                    }}
                                    aria-label="Selecionar página"
                                />
                            </th>
                            {[
                                ["nome", "Descrição"],
                                ["tipo", "Tipo"],
                                ["comprimento", "Dimensões (C x L x A)"],
                                ["peso", "Peso"],
                                ["status", "Situação"]
                            ].map(([id, label]) => (
                                <th key={id}>
                                    <button type="button" className="ctt-th" onClick={() => ordenar(id)}>
                                        {label}
                                        <span className={ordem === id ? "is-on" : ""}>{ordem === id && dir === "desc" ? "▾" : "▴"}</span>
                                    </button>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {fatia.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="ctt-vazio">
                                    {temFiltro
                                        ? "Nenhuma embalagem encontrada com esses filtros."
                                        : "Nenhuma embalagem cadastrada. Inclua um tipo ou importe as caixas dos Correios."}
                                </td>
                            </tr>
                        ) : fatia.map((item) => (
                            <tr key={item.id} className={`ctt-linha${marcados.includes(item.id) ? " is-sel" : ""}`}>
                                <td className="ctt-check">
                                    <input
                                        type="checkbox"
                                        checked={marcados.includes(item.id)}
                                        onChange={() => setMarcados((atual) => (
                                            atual.includes(item.id) ? atual.filter((id) => id !== item.id) : [...atual, item.id]
                                        ))}
                                    />
                                </td>
                                <td className="ctt-nome-cell">
                                    <div className="ctt-row-menu">
                                        <button
                                            type="button"
                                            title="Mais"
                                            aria-label={`Ações de ${item.nome}`}
                                            aria-expanded={menuLinha === item.id}
                                            onClick={(evento) => abrirMenuLinha(evento, item.id)}
                                        >
                                            <MoreVertical size={16} />
                                        </button>
                                    </div>
                                    <button type="button" className="ctt-nome" onClick={() => setModal(item)}>
                                        <span className={`mq-foto${classeTipo(item.tipo)}`} aria-hidden>
                                            {iconeTipo(item.tipo)}
                                        </span>
                                        <span>
                                            <strong>{item.nome}</strong>
                                            {item.padrao ? <small className="emb-padrao">Padrão</small> : null}
                                            {textoVinculo(item) ? (
                                                <small className="emb-vinculo-linha">{textoVinculo(item)}</small>
                                            ) : null}
                                        </span>
                                    </button>
                                </td>
                                <td>
                                    <span className={`emb-tipo${classeTipo(item.tipo)}`}>{item.tipo}</span>
                                </td>
                                <td>{dimensoesDe(item)}</td>
                                <td>{pesoBr(item.peso)}</td>
                                <td>
                                    <span className={`emb-sit is-${item.status}`}>
                                        <i />
                                        {rotuloStatus(item.status)}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="ctt-foot">
                <p>
                    Mostrando {visiveis.length ? inicio + 1 : 0} a {Math.min(inicio + porPagina, visiveis.length)} de {visiveis.length} embalagens
                </p>
                <nav className="ctt-pag" aria-label="Páginas">
                    <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} aria-label="Anterior">
                        <ChevronLeft size={16} />
                    </button>
                    <button type="button" className="is-active">{String(paginaAtual).padStart(2, "0")}</button>
                    <button type="button" disabled={paginaAtual >= totalPaginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima">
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

            {selecionadas.length > 0 ? (
                <div className="ctt-lote">
                    <div className="ctt-lote-esq">
                        <span className="ctt-lote-qtd">
                            <ArrowUp size={16} />
                            <strong>{String(selecionadas.length).padStart(2, "0")}</strong>
                            <span>de {visiveis.length} Embalagens</span>
                            <button
                                type="button"
                                className="ctt-lote-limpar"
                                aria-label="Limpar seleção"
                                onClick={() => setMarcados([])}
                            >
                                <X size={14} />
                            </button>
                        </span>
                        {podeAtivar ? (
                            <button type="button" className="ctt-lote-primario" onClick={() => aplicarSituacao("ativa")}>
                                <Check size={15} />
                                ativar embalagens
                            </button>
                        ) : null}
                        {podeInativar ? (
                            <button type="button" className="ctt-lote-sec" onClick={() => aplicarSituacao("inativa")}>
                                <X size={15} />
                                inativar embalagens
                            </button>
                        ) : null}
                        <button type="button" className="ctt-lote-sec" onClick={() => exportarCsv(selecionadas)}>
                            <Download size={15} />
                            exportar planilha
                        </button>
                        <button type="button" className="ctt-lote-sec" onClick={excluirLote}>
                            <Trash2 size={15} />
                            excluir embalagem
                        </button>
                    </div>
                </div>
            ) : null}

            {itemMenu && menuPos ? createPortal(
                <div
                    className="ctt-menu is-row is-fixo emb-menu-linha"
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
                        <strong>{itemMenu.nome}</strong>
                    </div>
                    <button
                        type="button"
                        className="emb-menu-padrao"
                        role="menuitem"
                        disabled={itemMenu.padrao}
                        onClick={() => marcarPadrao(itemMenu)}
                    >
                        <Tag size={15} />
                        {itemMenu.padrao ? "embalagem padrão" : "marcar como padrão"}
                    </button>
                    <hr />
                    <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); excluir(itemMenu); }}>
                        <Trash2 size={15} />
                        excluir
                    </button>
                </div>,
                document.body
            ) : null}

            {modal ? (
                <ModalEmbalagem
                    embalagem={modal.id ? modal : null}
                    produtos={produtos}
                    fechar={() => setModal(null)}
                    salvar={(dados) => salvar(dados, modal.id ? modal : null)}
                />
            ) : null}
        </div>
    );
}

function classeTipo(tipo) {
    const t = String(tipo || "").toLowerCase();
    if (t.includes("envelope")) {
        return " is-env";
    }
    if (t.includes("rolo") || t.includes("cilindro")) {
        return " is-rolo";
    }
    return "";
}

function iconeTipo(tipo) {
    const t = String(tipo || "").toLowerCase();
    if (t.includes("envelope")) {
        return <Mail size={18} />;
    }
    if (t.includes("rolo") || t.includes("cilindro")) {
        return <Cylinder size={18} />;
    }
    return <Box size={18} />;
}

function parseMedida(valor) {
    const n = Number(String(valor ?? "").replace(",", ".").trim());
    return Number.isFinite(n) ? n : NaN;
}

function formatarMedida(valor) {
    if (valor === "" || valor == null) {
        return "";
    }
    const n = parseMedida(valor);
    if (!Number.isFinite(n)) {
        return valor;
    }
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function medidaPt(valor) {
    return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function volumeLegivel(cm3) {
    if (!(cm3 > 0)) {
        return "";
    }
    if (cm3 >= 1000) {
        return `${(cm3 / 1000).toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })} L`;
    }
    return `${cm3.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} cm³`;
}

function resumoEmbalagem(form) {
    const c = parseMedida(form.comprimento);
    const l = parseMedida(form.largura);
    const a = parseMedida(form.altura);
    if (form.tipo === "Rolo / Cilindro") {
        if (!(c > 0) || !(l > 0)) {
            return null;
        }
        return {
            medidas: `Ø ${medidaPt(l)} × ${medidaPt(c)} cm`,
            conta: volumeLegivel(Math.PI * (l / 2) ** 2 * c),
            rotulo: "Volume"
        };
    }
    if (form.tipo === "Envelope") {
        if (!(c > 0) || !(l > 0)) {
            return null;
        }
        return {
            medidas: `${medidaPt(c)} × ${medidaPt(l)} cm`,
            conta: `${(c * l).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} cm²`,
            rotulo: "Área"
        };
    }
    if (!(c > 0) || !(l > 0) || !(a > 0)) {
        return null;
    }
    return {
        medidas: `${medidaPt(c)} × ${medidaPt(l)} × ${medidaPt(a)} cm`,
        conta: volumeLegivel(c * l * a),
        rotulo: "Volume"
    };
}

function tipoCadastroDe(produto) {
    const informado = String(produto?.tipoCadastro || produto?.tipo || "").toLowerCase();
    if (["simples", "materia-prima", "kits", "variacoes", "fabricado"].includes(informado)) {
        return informado;
    }
    const grupo = String(produto?.grupo || produto?.categoria || "").toUpperCase();
    const nome = String(produto?.nome || "").toUpperCase();
    if (grupo === "ARTESANATO" || /MAT[EÉ]RIA/.test(grupo) || grupo === "INSUMO" || grupo === "INSUMOS") {
        return "materia-prima";
    }
    if (/\bKITS?\b/.test(nome) || grupo === "KIT" || grupo === "KITS") {
        return "kits";
    }
    if (produto?.produtoProducao || (Array.isArray(produto?.componentes) && produto.componentes.length)) {
        return "fabricado";
    }
    if (produto?.variacaoPaiId) {
        return "variacoes";
    }
    return "simples";
}

function produtosVinculaveis(lista) {
    return (lista || []).filter((item) => {
        const tipo = tipoCadastroDe(item);
        return tipo === "simples" || tipo === "materia-prima";
    });
}

function ModalEmbalagem({ embalagem, produtos = [], fechar, salvar }) {
    const [erro, setErro] = useState("");
    const [form, setForm] = useState({
        nome: embalagem?.nome || "",
        codigo: embalagem?.codigo || "",
        tipo: embalagem?.tipo || "Pacote / Caixa",
        origem: embalagem?.origem || "Própria",
        status: embalagem?.status || "ativa",
        comprimento: embalagem?.comprimento ? formatarMedida(embalagem.comprimento) : "",
        largura: embalagem?.largura ? formatarMedida(embalagem.largura) : "",
        altura: embalagem?.altura ? formatarMedida(embalagem.altura) : "",
        peso: embalagem != null && embalagem.peso !== "" && embalagem.peso != null
            ? formatarMedida(embalagem.peso)
            : "",
        produtoId: embalagem?.produtoId || "",
        produtoSku: embalagem?.produtoSku || "",
        produtoNome: embalagem?.produtoNome || "",
        produtoTipo: embalagem?.produtoTipo || ""
    });
    const [vincular, setVincular] = useState(Boolean(embalagem?.produtoId || embalagem?.produtoSku));

    const ehEnvelope = form.tipo === "Envelope";
    const ehRolo = form.tipo === "Rolo / Cilindro";
    const resumo = resumoEmbalagem(form);
    const dicaFormato = ehRolo
        ? "C é o comprimento do rolo e D é o diâmetro."
        : ehEnvelope
            ? "C é o comprimento e L é a largura."
            : "C é o comprimento, L a largura e A a altura.";

    useEffect(() => {
        function onKey(ev) {
            if (ev.key === "Escape") {
                fechar();
            }
        }
        document.addEventListener("keydown", onKey);
        const anterior = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = anterior;
        };
    }, [fechar]);

    function alterar(campo, valor) {
        setErro("");
        setForm((atual) => ({ ...atual, [campo]: valor }));
    }

    function escolherFormato(tipo) {
        setErro("");
        setForm((atual) => ({ ...atual, tipo }));
    }

    function enviar(e) {
        e.preventDefault();
        const codigo = String(form.codigo || "").trim();
        const nome = String(form.nome || "").trim();
        const comprimento = parseMedida(form.comprimento);
        const largura = parseMedida(form.largura);
        const altura = parseMedida(form.altura);
        const peso = parseMedida(form.peso);

        if (!codigo) {
            setErro("Informe o código da embalagem.");
            return;
        }
        if (!nome) {
            setErro("Informe a descrição da embalagem.");
            return;
        }
        if (!Number.isFinite(comprimento) || comprimento <= 0) {
            setErro("Informe o comprimento em centímetros.");
            return;
        }
        if (!Number.isFinite(largura) || largura <= 0) {
            setErro(ehRolo ? "Informe o diâmetro em centímetros." : "Informe a largura em centímetros.");
            return;
        }
        if (!ehEnvelope && !ehRolo && (!Number.isFinite(altura) || altura <= 0)) {
            setErro("Informe a altura em centímetros.");
            return;
        }
        if (form.peso === "" || !Number.isFinite(peso) || peso < 0) {
            setErro("Informe o peso máximo em quilos.");
            return;
        }
        if (vincular && !form.produtoId && !form.produtoSku) {
            setErro("Selecione um produto simples ou matéria-prima para vincular.");
            return;
        }

        salvar({
            ...form,
            codigo,
            nome,
            comprimento,
            largura,
            altura: ehEnvelope || ehRolo ? 0 : altura,
            peso,
            produtoId: vincular ? form.produtoId : "",
            produtoSku: vincular ? form.produtoSku : "",
            produtoNome: vincular ? form.produtoNome : "",
            produtoTipo: vincular ? form.produtoTipo : ""
        });
    }

    return (
        <div
            className="produto-modal-overlay emb-overlay"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                    fechar();
                }
            }}
        >
            <form className="emb-modal" onSubmit={enviar} role="dialog" aria-modal="true" aria-labelledby="emb-modal-titulo">
                <div className="emb-modal-head">
                    <span className="emb-modal-ico" aria-hidden>
                        <Box size={18} />
                    </span>
                    <div>
                        <h2 id="emb-modal-titulo">{embalagem ? "Editar embalagem" : "Nova embalagem"}</h2>
                        <p>Informe as medidas em centímetros e o peso máximo em quilos.</p>
                    </div>
                    <button type="button" className="emb-modal-x" onClick={fechar} aria-label="Fechar">
                        <X size={16} />
                    </button>
                </div>

                <div className="emb-modal-body">
                    {erro ? <p className="emb-modal-erro" role="alert">{erro}</p> : null}

                    <label className="emb-campo">
                        <span>Código <i>*</i></span>
                        <input
                            autoFocus
                            value={form.codigo}
                            onChange={(e) => alterar("codigo", e.target.value)}
                            placeholder="CX-001"
                        />
                    </label>

                    <label className="emb-campo">
                        <span>Descrição <i>*</i></span>
                        <input
                            value={form.nome}
                            onChange={(e) => alterar("nome", e.target.value)}
                            placeholder="Caixa de Encomenda CE - 01"
                        />
                    </label>

                    <div className="emb-modal-grid">
                        <CampoSelect
                            rotulo="Tipo"
                            obrigatorio
                            valor={form.tipo}
                            onChange={escolherFormato}
                            opcoes={TIPOS_EMBALAGEM}
                        />
                        <CampoSelect
                            rotulo="Origem"
                            valor={form.origem}
                            onChange={(valor) => alterar("origem", valor)}
                            opcoes={ORIGENS_EMBALAGEM}
                        />
                    </div>

                    <fieldset className="emb-formatos">
                        <legend>Formato da embalagem</legend>
                        <div className="emb-formatos-grid">
                            {FORMATOS_EMBALAGEM.map((fmt) => (
                                <button
                                    key={fmt.id}
                                    type="button"
                                    className={`emb-fmt${form.tipo === fmt.id ? " is-on" : ""}`}
                                    onClick={() => escolherFormato(fmt.id)}
                                    aria-pressed={form.tipo === fmt.id}
                                >
                                    <span className="emb-fmt-radio" aria-hidden />
                                    <span className="emb-fmt-fig" aria-hidden>
                                        {fmt.id === "Envelope" ? <IlustraEnvelope /> : null}
                                        {fmt.id === "Pacote / Caixa" ? <IlustraCaixa /> : null}
                                        {fmt.id === "Rolo / Cilindro" ? <IlustraRolo /> : null}
                                    </span>
                                    <strong>{fmt.nome}</strong>
                                </button>
                            ))}
                        </div>
                        <p className="emb-formato-dica">{dicaFormato}</p>
                    </fieldset>

                    <div className={`emb-modal-grid emb-medidas${ehRolo ? " is-rolo" : ""}${ehEnvelope ? " is-env" : ""}`}>
                        <CampoMedida
                            rotulo="Comprimento"
                            letra="C"
                            valor={form.comprimento}
                            onChange={(v) => alterar("comprimento", v)}
                            placeholder="18,00"
                            unidade="cm"
                        />
                        {ehRolo ? (
                            <CampoMedida
                                rotulo="Diâmetro"
                                letra="D"
                                valor={form.largura}
                                onChange={(v) => alterar("largura", v)}
                                placeholder="8,00"
                                unidade="cm"
                            />
                        ) : (
                            <CampoMedida
                                rotulo="Largura"
                                letra="L"
                                valor={form.largura}
                                onChange={(v) => alterar("largura", v)}
                                placeholder="13,50"
                                unidade="cm"
                            />
                        )}
                        {!ehEnvelope && !ehRolo ? (
                            <CampoMedida
                                rotulo="Altura"
                                letra="A"
                                valor={form.altura}
                                onChange={(v) => alterar("altura", v)}
                                placeholder="9,00"
                                unidade="cm"
                            />
                        ) : null}
                    </div>

                    {resumo ? (
                        <p className="emb-resumo">
                            <span>{resumo.medidas}</span>
                            <strong>{resumo.rotulo} {resumo.conta}</strong>
                        </p>
                    ) : null}

                    <div className="emb-modal-grid">
                        <CampoMedida
                            rotulo="Peso máximo"
                            valor={form.peso}
                            onChange={(v) => alterar("peso", v)}
                            placeholder="0,36"
                            unidade="Kg"
                        />
                        <CampoSelect
                            rotulo="Situação"
                            valor={form.status}
                            onChange={(valor) => alterar("status", valor)}
                            opcoes={STATUS_EMBALAGEM}
                            situacao
                        />
                    </div>

                    <VinculoProduto
                        produtos={produtos}
                        vincular={vincular}
                        form={form}
                        onVincular={(ligado) => {
                            setErro("");
                            setVincular(ligado);
                            if (!ligado) {
                                setForm((atual) => ({
                                    ...atual,
                                    produtoId: "",
                                    produtoSku: "",
                                    produtoNome: "",
                                    produtoTipo: ""
                                }));
                            }
                        }}
                        onEscolher={(produto) => {
                            setErro("");
                            if (!produto?.id && !produto?.sku) {
                                setForm((atual) => ({
                                    ...atual,
                                    produtoId: "",
                                    produtoSku: "",
                                    produtoNome: "",
                                    produtoTipo: ""
                                }));
                                return;
                            }
                            const tipo = tipoCadastroDe(produto);
                            setForm((atual) => ({
                                ...atual,
                                produtoId: produto.id || "",
                                produtoSku: produto.sku || "",
                                produtoNome: produto.nome || "",
                                produtoTipo: tipo,
                                codigo: atual.codigo || produto.sku || "",
                                nome: atual.nome || produto.nome || ""
                            }));
                        }}
                    />
                </div>

                <div className="emb-modal-foot">
                    <button type="button" className="emb-btn-ghost" onClick={fechar}>Cancelar</button>
                    <button type="submit" className="emb-btn-pri">Salvar embalagem</button>
                </div>
            </form>
        </div>
    );
}

function destacar(texto, termo) {
    const valor = String(texto || "");
    const agulha = termo.trim();
    if (!valor || !agulha) {
        return valor;
    }
    const baixo = valor.toLowerCase();
    const alvo = agulha.toLowerCase();
    const partes = [];
    let inicio = 0;
    let chave = 0;
    while (inicio < valor.length) {
        const achou = baixo.indexOf(alvo, inicio);
        if (achou < 0) {
            partes.push(valor.slice(inicio));
            break;
        }
        if (achou > inicio) {
            partes.push(valor.slice(inicio, achou));
        }
        partes.push(
            <mark key={chave} className="emb-prod-marca">{valor.slice(achou, achou + alvo.length)}</mark>
        );
        chave += 1;
        inicio = achou + alvo.length;
    }
    return partes;
}

function VinculoProduto({ produtos, vincular, form, onVincular, onEscolher }) {
    const [busca, setBusca] = useState("");
    const [aberto, setAberto] = useState(false);
    const [cursor, setCursor] = useState(0);
    const caixa = useRef(null);
    const itensRef = useRef([]);
    const candidatas = useMemo(() => produtosVinculaveis(produtos), [produtos]);
    const termo = busca.trim();
    const encontradas = useMemo(() => {
        const agulha = termo.toLowerCase();
        if (!agulha) {
            return candidatas;
        }
        return candidatas.filter((item) => [item.sku, item.nome, item.gtin, item.codigoBarras, item.grupo]
            .join(" ")
            .toLowerCase()
            .includes(agulha));
    }, [candidatas, termo]);
    const filtradas = encontradas.slice(0, 8);

    useEffect(() => {
        setCursor(0);
    }, [termo]);

    useEffect(() => {
        if (aberto) {
            itensRef.current[cursor]?.scrollIntoView({ block: "nearest" });
        }
    }, [cursor, aberto, filtradas.length]);

    useEffect(() => {
        if (aberto) {
            caixa.current?.querySelector(".emb-prod-lista")?.scrollIntoView({ block: "nearest" });
        }
    }, [aberto, termo]);

    useEffect(() => {
        function fechar(ev) {
            if (caixa.current && !caixa.current.contains(ev.target)) {
                setAberto(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    function escolher(produto) {
        onEscolher(produto);
        setBusca("");
        setAberto(false);
    }

    function teclaBusca(evento) {
        if (evento.key === "ArrowDown") {
            evento.preventDefault();
            setAberto(true);
            setCursor((atual) => Math.min(atual + 1, Math.max(filtradas.length - 1, 0)));
            return;
        }
        if (evento.key === "ArrowUp") {
            evento.preventDefault();
            setCursor((atual) => Math.max(atual - 1, 0));
            return;
        }
        if (evento.key === "Escape") {
            setAberto(false);
            return;
        }
        if (evento.key === "Enter") {
            evento.preventDefault();
            if (filtradas[cursor]) {
                escolher(filtradas[cursor]);
            }
        }
    }

    const selecionado = form.produtoId || form.produtoSku;

    return (
        <div className="emb-vinculo">
            <label className="emb-check">
                <input
                    type="checkbox"
                    checked={vincular}
                    onChange={(e) => {
                        onVincular(e.target.checked);
                        if (e.target.checked) {
                            setAberto(true);
                        } else {
                            setBusca("");
                            setAberto(false);
                        }
                    }}
                />
                Vincular a um produto simples ou matéria-prima
            </label>
            <p className="emb-vinculo-ajuda">
                Use o estoque desse produto (caixa, envelope ou bobina) nesta embalagem.
            </p>
            {vincular ? (
                selecionado ? (
                    <div className="emb-prod-sel">
                        <span className="emb-prod-sel-ico" aria-hidden>
                            <Link2 size={15} />
                        </span>
                        <span>
                            <strong>{form.produtoSku || "Sem SKU"}</strong>
                            <small className="emb-prod-nome">{form.produtoNome || "Produto vinculado"}</small>
                            {form.produtoTipo ? (
                                <em className={`emb-prod-tipo is-${form.produtoTipo}`}>
                                    {rotuloTipoProduto(form.produtoTipo)}
                                </em>
                            ) : null}
                        </span>
                        <button
                            type="button"
                            aria-label="Trocar produto"
                            onClick={() => {
                                onVincular(true);
                                onEscolher({ id: "", sku: "", nome: "", tipoCadastro: "" });
                                setBusca("");
                                setAberto(true);
                            }}
                        >
                            <X size={14} />
                        </button>
                    </div>
                ) : (
                    <div className="emb-prod-busca" ref={caixa}>
                        <label className="emb-campo">
                            <span>
                                Produto <i>*</i>
                                <em className="emb-prod-conta">
                                    {termo
                                        ? `${encontradas.length} encontrado${encontradas.length === 1 ? "" : "s"}`
                                        : `${candidatas.length} disponíve${candidatas.length === 1 ? "l" : "is"}`}
                                </em>
                            </span>
                            <span className={`emb-prod-input${busca ? " tem-limpar" : ""}`}>
                                <Search size={14} />
                                <input
                                    value={busca}
                                    onChange={(e) => {
                                        setBusca(e.target.value);
                                        setAberto(true);
                                    }}
                                    onFocus={() => setAberto(true)}
                                    onClick={() => setAberto(true)}
                                    placeholder="Buscar por SKU ou nome"
                                    autoComplete="off"
                                    role="combobox"
                                    aria-expanded={aberto}
                                    aria-controls="emb-prod-lista"
                                    aria-activedescendant={filtradas[cursor] ? `emb-prod-${cursor}` : undefined}
                                    onKeyDown={teclaBusca}
                                />
                                {busca ? (
                                    <button
                                        type="button"
                                        className="emb-prod-limpar"
                                        aria-label="Limpar busca"
                                        onClick={() => setBusca("")}
                                    >
                                        <X size={14} />
                                    </button>
                                ) : null}
                            </span>
                        </label>
                        {aberto ? (
                            <ul className="emb-prod-lista" id="emb-prod-lista" role="listbox">
                                {filtradas.length === 0 ? (
                                    <li className="is-vazio">
                                        {candidatas.length === 0
                                            ? "Nenhum produto simples ou matéria-prima cadastrado."
                                            : `Nenhum produto com “${termo}”.`}
                                    </li>
                                ) : filtradas.map((item, indice) => {
                                    const tipo = tipoCadastroDe(item);
                                    return (
                                        <li key={item.id || item.sku}>
                                            <button
                                                id={`emb-prod-${indice}`}
                                                type="button"
                                                role="option"
                                                aria-selected={indice === cursor}
                                                className={indice === cursor ? "is-ativo" : ""}
                                                ref={(el) => { itensRef.current[indice] = el; }}
                                                title={item.nome}
                                                onMouseEnter={() => setCursor(indice)}
                                                onClick={() => escolher(item)}
                                            >
                                                <span className="emb-prod-sku">{destacar(item.sku || "—", termo)}</span>
                                                <em className={`emb-prod-tipo is-${tipo}`}>{rotuloTipoProduto(tipo)}</em>
                                                <span className="emb-prod-nome">{destacar(item.nome, termo)}</span>
                                            </button>
                                        </li>
                                    );
                                })}
                                {encontradas.length > filtradas.length ? (
                                    <li className="emb-prod-mais">
                                        Mostrando {filtradas.length} de {encontradas.length}. Continue digitando para afunilar.
                                    </li>
                                ) : null}
                            </ul>
                        ) : null}
                    </div>
                )
            ) : null}
        </div>
    );
}

function CampoSelect({ rotulo, obrigatorio, valor, onChange, opcoes, situacao }) {
    return (
        <label className="emb-campo">
            <span>{rotulo}{obrigatorio ? <> <i>*</i></> : null}</span>
            <span className={`emb-select${situacao ? ` is-sit is-${valor}` : ""}`}>
                {situacao ? <i /> : null}
                <select value={valor} onChange={(e) => onChange(e.target.value)}>
                    {opcoes.map((opcao) => {
                        const id = opcao.id || opcao;
                        const label = opcao.label || opcao;
                        return <option key={id} value={id}>{label}</option>;
                    })}
                </select>
                <ChevronDown size={16} aria-hidden />
            </span>
        </label>
    );
}

function CampoMedida({ rotulo, letra, valor, onChange, placeholder, unidade }) {
    return (
        <label className="emb-campo">
            <span>
                {rotulo}
                {letra ? <b className="emb-letra">{letra}</b> : null}
                {" "}<i>*</i>
            </span>
            <span className="emb-medida">
                <input
                    value={valor}
                    onChange={(e) => onChange(e.target.value)}
                    onBlur={() => onChange(formatarMedida(valor))}
                    inputMode="decimal"
                    placeholder={placeholder}
                />
                <em>{unidade}</em>
            </span>
        </label>
    );
}

function IlustraEnvelope() {
    return (
        <svg viewBox="0 0 168 124" fill="none" aria-hidden>
            <path d="M22 36v58" stroke="#c4a484" strokeWidth="1.4" />
            <path d="M18 36h8M18 94h8" stroke="#c4a484" strokeWidth="1.4" />
            <text x="7" y="70" fill="#9a7b5c" fontSize="12" fontWeight="700">L</text>
            <rect x="42" y="32" width="108" height="62" rx="4" fill="#f6ddc0" stroke="#d7b48c" strokeWidth="1.3" />
            <path d="M42 34.4 96 62 150 34.4" fill="#edd0aa" stroke="#d7b48c" strokeWidth="1.15" />
            <path d="M42 94 74 68M150 94 118 68" stroke="#e4c7a4" strokeWidth="1.1" />
            <path d="M42 108h108" stroke="#c4a484" strokeWidth="1.4" />
            <path d="M42 104v8M150 104v8" stroke="#c4a484" strokeWidth="1.4" />
            <text x="96" y="122" textAnchor="middle" fill="#9a7b5c" fontSize="12" fontWeight="700">C</text>
        </svg>
    );
}

function IlustraCaixa() {
    return (
        <svg viewBox="0 0 200 148" fill="none" aria-hidden>
            <defs>
                <linearGradient id="emb-caixa-frente" x1="62" y1="58" x2="62" y2="98" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#f4d2a0" />
                    <stop offset="1" stopColor="#e3aa62" />
                </linearGradient>
                <linearGradient id="emb-caixa-lado" x1="116" y1="46" x2="146" y2="96" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#d49252" />
                    <stop offset="1" stopColor="#b56d34" />
                </linearGradient>
                <linearGradient id="emb-caixa-topo" x1="62" y1="62" x2="146" y2="40" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#fbe7c8" />
                    <stop offset="1" stopColor="#f1cb90" />
                </linearGradient>
            </defs>
            <path d="M42 58v40" stroke="#c6a07c" strokeWidth="1.35" />
            <path d="M38 58h8M38 98h8" stroke="#c6a07c" strokeWidth="1.35" />
            <text x="24" y="82" fill="#8f6b48" fontSize="14" fontWeight="600" fontFamily="ui-sans-serif, system-ui, sans-serif">A</text>
            <path d="M62 98h54V58H62v40Z" fill="url(#emb-caixa-frente)" />
            <path d="M116 58l24-13v40l-24 13V58Z" fill="url(#emb-caixa-lado)" />
            <path d="M62 58h54l24-13H86L62 58Z" fill="url(#emb-caixa-topo)" />
            <path d="M62 58h54v40H62V58Z" stroke="#c49258" strokeWidth="1.05" />
            <path d="M116 58l24-13v40" stroke="#a87440" strokeWidth="1.05" />
            <path d="M62 58l24-13h54" stroke="#e7c6a0" strokeWidth="1.05" />
            <path d="M62 112h54" stroke="#c6a07c" strokeWidth="1.35" />
            <path d="M62 108v8M116 108v8" stroke="#c6a07c" strokeWidth="1.35" />
            <text x="89" y="132" textAnchor="middle" fill="#8f6b48" fontSize="14" fontWeight="600" fontFamily="ui-sans-serif, system-ui, sans-serif">L</text>
            <path d="M120 42l28-15" stroke="#c6a07c" strokeWidth="1.35" />
            <path d="M117.6 39.4l4.6 4.8M145.4 24.6l4.6 4.8" stroke="#c6a07c" strokeWidth="1.35" />
            <text x="158" y="30" fill="#8f6b48" fontSize="14" fontWeight="600" fontFamily="ui-sans-serif, system-ui, sans-serif">C</text>
        </svg>
    );
}

function IlustraRolo() {
    return (
        <svg viewBox="0 0 168 124" fill="none" aria-hidden>
            <path d="M22 38v52" stroke="#c4a484" strokeWidth="1.4" />
            <path d="M18 38h8M18 90h8" stroke="#c4a484" strokeWidth="1.4" />
            <text x="6" y="68" fill="#9a7b5c" fontSize="12" fontWeight="700">D</text>
            <ellipse cx="96" cy="36" rx="30" ry="12" fill="#f6d2a4" stroke="#d4a574" strokeWidth="1.3" />
            <path d="M66 36v40c0 6.6 13.4 12 30 12s30-5.4 30-12V36" fill="#e7b67a" />
            <path d="M66 36v40c0 6.6 13.4 12 30 12s30-5.4 30-12V36" stroke="#d4a574" strokeWidth="1.2" />
            <ellipse cx="96" cy="76" rx="30" ry="12" fill="#c4894e" stroke="#b8885a" strokeWidth="1.2" />
            <ellipse cx="96" cy="36" rx="12" ry="4.6" fill="#fbe8d0" stroke="#d4a574" strokeWidth="1.1" />
            <path d="M66 104h60" stroke="#c4a484" strokeWidth="1.4" />
            <path d="M66 100v8M126 100v8" stroke="#c4a484" strokeWidth="1.4" />
            <text x="96" y="120" textAnchor="middle" fill="#9a7b5c" fontSize="12" fontWeight="700">C</text>
        </svg>
    );
}
