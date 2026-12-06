import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Ban, CalendarDays, ChevronDown, ChevronLeft, Filter, Layers, Plus, Search, SlidersHorizontal, X } from "lucide-react";

import ROTAS from "../../constants/rotas";
import { buscarProdutos } from "../../services/produto.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/fci.css";

const CHAVE_LISTA = "erp-fci";
const PERIODOS = [
    { id: "sem", nome: "por período" },
    { id: "7", nome: "últimos 7 dias" },
    { id: "30", nome: "últimos 30 dias" },
    { id: "90", nome: "últimos 90 dias" },
    { id: "mes", nome: "mês atual" }
];
const CAMPOS_DATA = [
    { id: "ficha", nome: "data da ficha" }
];
const FILTROS_EXTRA = [
    { id: "", nome: "todas" },
    { id: "protocolo", nome: "com protocolo" },
    { id: "sem-protocolo", nome: "sem protocolo" }
];

const RASCUNHO_VAZIO = {
    nome: "",
    codigo: "",
    ncm: "",
    valor: "",
    produtoId: null
};

function lerLista() {
    try {
        const bruto = JSON.parse(localStorage.getItem(CHAVE_LISTA) || "[]");
        return Array.isArray(bruto) ? bruto : [];
    } catch {
        return [];
    }
}

function gravarLista(lista) {
    localStorage.setItem(CHAVE_LISTA, JSON.stringify(lista));
}

function noPeriodo(iso, periodo) {
    if (!periodo || periodo === "sem") {
        return true;
    }
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) {
        return false;
    }
    if (periodo === "mes") {
        const hoje = new Date();
        return data.getMonth() === hoje.getMonth() && data.getFullYear() === hoje.getFullYear();
    }
    const limite = new Date();
    limite.setHours(0, 0, 0, 0);
    limite.setDate(limite.getDate() - Number(periodo));
    return data >= limite;
}

function textoBusca(ficha) {
    return [
        ficha.protocolo,
        ...(ficha.itens || []).flatMap((item) => [item.nome, item.codigo, item.ncm])
    ].filter(Boolean).join(" ").toLowerCase();
}

function moeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function parseMoeda(texto) {
    const bruto = String(texto || "").trim();
    if (!bruto) {
        return 0;
    }
    if (bruto.includes(",")) {
        return Number(bruto.replace(/\./g, "").replace(",", ".")) || 0;
    }
    return Number(bruto) || 0;
}

function dataBr(iso) {
    const texto = String(iso || "");
    const data = new Date(texto);
    if (Number.isNaN(data.getTime())) {
        return "—";
    }
    return data.toLocaleDateString("pt-BR");
}

function ehInclusao(hash) {
    return hash === "#add" || hash === "#/add";
}

function idDoHash(hash) {
    const encontrado = String(hash || "").match(/^#(?:edit|\/edit)\/([^/?#]+)$/);
    return encontrado ? decodeURIComponent(encontrado[1]) : "";
}

function Trilha() {
    return (
        <nav className="dash-crumb" aria-label="Trilha">
            <Link to={ROTAS.INDICE}>Início</Link>
            <span>›</span>
            <Link to={ROTAS.ESTOQUE}>Suprimentos</Link>
            <span>›</span>
            <Link to={ROTAS.FCI} aria-current="page">FCI</Link>
        </nav>
    );
}

function GatoBusca() {
    return (
        <svg className="fci-gato" viewBox="0 0 220 160" aria-hidden>
            <ellipse cx="108" cy="132" rx="54" ry="10" fill="#f3cfe0" />
            <ellipse cx="78" cy="118" rx="28" ry="16" fill="#fff" />
            <ellipse cx="132" cy="116" rx="22" ry="14" fill="#fff" />
            <path d="M62 78 l8-28 16 18" fill="#fff" />
            <path d="M70 58 l6-16 10 14" fill="#ff8ab8" />
            <path d="M148 76 l-6-28 -16 18" fill="#fff" />
            <path d="M140 56 l-4-16 -10 14" fill="#ff8ab8" />
            <ellipse cx="108" cy="86" rx="42" ry="36" fill="#fff" />
            <path d="M90 82 q6 6 12 0" fill="none" stroke="#3d2a34" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M114 82 q6 6 12 0" fill="none" stroke="#3d2a34" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="86" cy="92" rx="6" ry="3.5" fill="#ffb3cf" opacity="0.85" />
            <ellipse cx="130" cy="92" rx="6" ry="3.5" fill="#ffb3cf" opacity="0.85" />
            <path d="M104 94 q4 5 8 0" fill="none" stroke="#ff2f92" strokeWidth="2" strokeLinecap="round" />
            <path d="M100 102 q8 6 16 0" fill="none" stroke="#3d2a34" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M78 112 q30 10 58 0" fill="none" stroke="#ff8ab8" strokeWidth="5" strokeLinecap="round" />
            <circle cx="108" cy="114" r="5" fill="#ff2f92" />
            <circle cx="108" cy="114" r="2" fill="#ffe08a" />
            <g transform="translate(132 78)">
                <circle cx="18" cy="18" r="16" fill="#fff" stroke="#ff2f92" strokeWidth="4" />
                <circle cx="18" cy="18" r="8" fill="#ffe4f0" />
                <path d="M30 30 l14 16" stroke="#ff2f92" strokeWidth="5" strokeLinecap="round" />
                <path d="M12 12 l4 2 M24 10 l2 4" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            </g>
            <path d="M168 42 l6 8 M178 36 l2 10 M186 48 l8 4" stroke="#ff2f92" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
    );
}

export default function FCI() {
    const navigate = useNavigate();
    const { hash } = useLocation();
    const incluindo = ehInclusao(hash);
    const editId = idDoHash(hash);
    const formulario = incluindo || Boolean(editId);

    const [lista, setLista] = useState(lerLista);
    const [busca, setBusca] = useState("");
    const [periodo, setPeriodo] = useState("sem");
    const [campoData, setCampoData] = useState("ficha");
    const [filtroExtra, setFiltroExtra] = useState("");
    const [menu, setMenu] = useState(null);
    const filtrosRef = useRef(null);
    const [protocolo, setProtocolo] = useState("");
    const [itens, setItens] = useState([]);
    const [rascunho, setRascunho] = useState(RASCUNHO_VAZIO);
    const [buscandoNome, setBuscandoNome] = useState(false);
    const [sugestoes, setSugestoes] = useState([]);
    const nomeRef = useRef(null);

    useEffect(() => {
        if (!formulario) {
            return;
        }
        if (incluindo) {
            setProtocolo("");
            setItens([]);
            setRascunho(RASCUNHO_VAZIO);
            setBuscandoNome(false);
            setSugestoes([]);
            return;
        }
        const ficha = lerLista().find((item) => String(item.id) === editId);
        if (!ficha) {
            navigate("/fci#list", { replace: true });
            return;
        }
        setProtocolo(ficha.protocolo || "");
        setItens(Array.isArray(ficha.itens) ? ficha.itens : []);
        setRascunho(RASCUNHO_VAZIO);
        setBuscandoNome(false);
        setSugestoes([]);
    }, [formulario, incluindo, editId, navigate]);

    useEffect(() => {
        if (!buscandoNome) {
            return undefined;
        }
        const termo = rascunho.nome.trim();
        if (termo.length < 2) {
            setSugestoes([]);
            return undefined;
        }
        let vivo = true;
        const timer = setTimeout(() => {
            buscarProdutos(termo)
                .then((achados) => {
                    if (vivo) {
                        setSugestoes((achados || []).slice(0, 8));
                    }
                })
                .catch(() => {
                    if (vivo) {
                        setSugestoes([]);
                    }
                });
        }, 250);
        return () => {
            vivo = false;
            clearTimeout(timer);
        };
    }, [buscandoNome, rascunho.nome]);

    useEffect(() => {
        if (!menu) {
            return undefined;
        }
        function fechar(evento) {
            if (!filtrosRef.current?.contains(evento.target)) {
                setMenu(null);
            }
        }
        function tecla(evento) {
            if (evento.key === "Escape") {
                setMenu(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        document.addEventListener("keydown", tecla);
        return () => {
            document.removeEventListener("mousedown", fechar);
            document.removeEventListener("keydown", tecla);
        };
    }, [menu]);

    const termo = busca.trim().toLowerCase();
    const visiveis = useMemo(
        () => lista.filter((ficha) => {
            if (termo && !textoBusca(ficha).includes(termo)) {
                return false;
            }
            if (!noPeriodo(ficha.criadoEm, periodo)) {
                return false;
            }
            const temProtocolo = Boolean(String(ficha.protocolo || "").trim());
            if (filtroExtra === "protocolo" && !temProtocolo) {
                return false;
            }
            if (filtroExtra === "sem-protocolo" && temProtocolo) {
                return false;
            }
            return true;
        }),
        [lista, termo, periodo, filtroExtra]
    );
    const temFiltro = Boolean(termo) || periodo !== "sem" || Boolean(filtroExtra);
    const rotuloPeriodo = PERIODOS.find((item) => item.id === periodo)?.nome || "por período";
    const rotuloData = CAMPOS_DATA.find((item) => item.id === campoData)?.nome || "data da ficha";

    function abrirMenu(id) {
        setMenu((atual) => (atual === id ? null : id));
    }

    function limparFiltros() {
        setBusca("");
        setPeriodo("sem");
        setCampoData("ficha");
        setFiltroExtra("");
        setMenu(null);
    }

    function abrirNome() {
        setBuscandoNome(true);
        setTimeout(() => nomeRef.current?.focus(), 0);
    }

    function escolherProduto(produto) {
        setRascunho({
            nome: produto.nome || "",
            codigo: produto.sku || produto.codigoBarras || "",
            ncm: produto.ncm || "",
            valor: produto.preco ? moeda(produto.preco) : "",
            produtoId: produto.id ?? null
        });
        setBuscandoNome(false);
        setSugestoes([]);
    }

    function confirmarItem() {
        const nome = rascunho.nome.trim();
        if (!nome) {
            abrirNome();
            return;
        }
        setItens((atual) => [...atual, {
            id: Date.now(),
            produtoId: rascunho.produtoId,
            nome,
            codigo: rascunho.codigo.trim(),
            ncm: rascunho.ncm.trim(),
            valorSaida: parseMoeda(rascunho.valor)
        }]);
        setRascunho(RASCUNHO_VAZIO);
        setBuscandoNome(false);
        setSugestoes([]);
    }

    function salvarFicha() {
        const pendente = rascunho.nome.trim();
        const mercadorias = pendente
            ? [...itens, {
                id: Date.now(),
                produtoId: rascunho.produtoId,
                nome: pendente,
                codigo: rascunho.codigo.trim(),
                ncm: rascunho.ncm.trim(),
                valorSaida: parseMoeda(rascunho.valor)
            }]
            : itens;
        const anterior = editId ? lerLista().find((item) => String(item.id) === editId) : null;
        const ficha = {
            id: anterior?.id || Date.now(),
            protocolo: protocolo.trim(),
            criadoEm: anterior?.criadoEm || new Date().toISOString(),
            itens: mercadorias
        };
        const proxima = anterior
            ? lerLista().map((item) => (String(item.id) === editId ? ficha : item))
            : [ficha, ...lerLista()];
        gravarLista(proxima);
        setLista(proxima);
        navigate("/fci#list");
    }

    function excluirFicha() {
        const proxima = lerLista().filter((item) => String(item.id) !== editId);
        gravarLista(proxima);
        setLista(proxima);
        navigate("/fci#list");
    }

    function linhaTecla(evento) {
        if (evento.key === "Enter") {
            evento.preventDefault();
            confirmarItem();
        }
    }

    if (formulario) {
        const linhaPronta = Boolean(rascunho.nome.trim());
        return (
            <div className="fci-page">
                <div className="fci-form">
                <div className="fci-voltar-linha">
                    <button type="button" className="fci-voltar" onClick={() => navigate("/fci#list")}>
                        <span className="fci-voltar-ico" aria-hidden><ChevronLeft size={16} /></span>
                        voltar
                    </button>
                    <Trilha />
                </div>
                <h1>FCI</h1>
                <label className="fci-campo">
                    Protocolo de recepção
                    <input
                        value={protocolo}
                        onChange={(evento) => setProtocolo(evento.target.value)}
                        autoFocus
                    />
                </label>
                <p className="fci-ajuda">O protocolo de recepção é obtido após o envio da FCI. Seu preenchimento não é obrigatório</p>

                <h2>Mercadorias</h2>
                <table className="fci-grade">
                    <thead>
                        <tr>
                            <th>Nome</th>
                            <th>Código</th>
                            <th>NCM</th>
                            <th>Valor saída</th>
                            <th>Ação</th>
                        </tr>
                    </thead>
                    <tbody>
                        {itens.map((item) => (
                            <tr key={item.id}>
                                <td>{item.nome}</td>
                                <td>{item.codigo || "—"}</td>
                                <td>{item.ncm || "—"}</td>
                                <td>{moeda(item.valorSaida)}</td>
                                <td>
                                    <button
                                        type="button"
                                        className="fci-remover"
                                        onClick={() => setItens((atual) => atual.filter((linha) => linha.id !== item.id))}
                                    >
                                        remover
                                    </button>
                                </td>
                            </tr>
                        ))}
                        <tr className="fci-nova">
                            <td>
                                {buscandoNome || rascunho.nome ? (
                                    <div className="fci-nome">
                                        <input
                                            ref={nomeRef}
                                            value={rascunho.nome}
                                            aria-label="Nome da mercadoria"
                                            placeholder="Pesquisar produto"
                                            onChange={(evento) => {
                                                setBuscandoNome(true);
                                                setRascunho((atual) => ({ ...atual, nome: evento.target.value, produtoId: null }));
                                            }}
                                            onKeyDown={linhaTecla}
                                            onFocus={() => setBuscandoNome(true)}
                                        />
                                        {buscandoNome && sugestoes.length ? (
                                            <ul className="fci-sugestoes">
                                                {sugestoes.map((produto) => (
                                                    <li key={produto.id || produto.sku || produto.nome}>
                                                        <button type="button" onClick={() => escolherProduto(produto)}>
                                                            <strong>{produto.nome}</strong>
                                                            <span>{produto.sku || produto.ncm || "sem código"}</span>
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : null}
                                    </div>
                                ) : (
                                    <button type="button" className="fci-add" onClick={abrirNome}>+ adicionar item</button>
                                )}
                            </td>
                            <td>
                                <input
                                    aria-label="Código"
                                    value={rascunho.codigo}
                                    onChange={(evento) => setRascunho((atual) => ({ ...atual, codigo: evento.target.value }))}
                                    onKeyDown={linhaTecla}
                                />
                            </td>
                            <td>
                                <input
                                    aria-label="NCM"
                                    value={rascunho.ncm}
                                    onChange={(evento) => setRascunho((atual) => ({ ...atual, ncm: evento.target.value }))}
                                    onKeyDown={linhaTecla}
                                />
                            </td>
                            <td>
                                <input
                                    aria-label="Valor saída"
                                    value={rascunho.valor}
                                    inputMode="decimal"
                                    onChange={(evento) => setRascunho((atual) => ({ ...atual, valor: evento.target.value }))}
                                    onKeyDown={linhaTecla}
                                />
                            </td>
                            <td>
                                <button
                                    type="button"
                                    className="fci-linha-salvar"
                                    disabled={!linhaPronta}
                                    onClick={confirmarItem}
                                >
                                    salvar
                                    {!linhaPronta ? <Ban size={14} /> : null}
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>

                <div className="fci-footer">
                    <button type="button" className="idx-pill" onClick={salvarFicha}>salvar</button>
                    <button type="button" className="idx-text" onClick={() => navigate("/fci#list")}>cancelar</button>
                    {editId ? (
                        <button type="button" className="fci-excluir" onClick={excluirFicha}>excluir</button>
                    ) : null}
                </div>
                </div>
            </div>
        );
    }

    return (
        <div className="fci-page">
            <div className="fci-main">
                <Trilha />
                <div className="fci-head">
                    <div className="fci-titulo">
                        <span className="fci-marca" aria-hidden><Layers size={22} /></span>
                        <div>
                            <h1>Fichas de controle de importação</h1>
                            <p>Gerencie as Fichas de Controle de Importação (FCI) e acompanhe os processos de importação.</p>
                        </div>
                    </div>
                    <div className="fci-acoes">
                        <button type="button" className="fci-incluir" onClick={() => navigate("/fci#add")}>
                            <Plus size={16} />
                            Incluir FCI
                        </button>
                    </div>
                </div>
                <div className="fci-filtros ctt-busca-linha" ref={filtrosRef}>
                    <label className="fer-search ctt-busca">
                        <input
                            value={busca}
                            onChange={(evento) => setBusca(evento.target.value)}
                            placeholder="Pesquise por protocolo ou número"
                        />
                        {busca ? (
                            <button type="button" className="ctt-busca-limpar" aria-label="Limpar pesquisa" onClick={() => setBusca("")}>
                                <X size={14} />
                            </button>
                        ) : null}
                        <Search size={16} />
                    </label>

                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`ctt-chip${periodo !== "sem" ? " is-on" : ""}`}
                            aria-expanded={menu === "periodo"}
                            onClick={() => abrirMenu("periodo")}
                        >
                            <CalendarDays size={14} />
                            {rotuloPeriodo}
                            <ChevronDown size={14} />
                        </button>
                        {menu === "periodo" ? (
                            <div className="ctt-menu">
                                {PERIODOS.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={periodo === item.id ? "is-sel" : ""}
                                        onClick={() => { setPeriodo(item.id); setMenu(null); }}
                                    >
                                        {item.nome}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <div className="ctt-drop">
                        <button
                            type="button"
                            className="ctt-chip"
                            aria-expanded={menu === "data"}
                            onClick={() => abrirMenu("data")}
                        >
                            <SlidersHorizontal size={14} />
                            {rotuloData}
                            <ChevronDown size={14} />
                        </button>
                        {menu === "data" ? (
                            <div className="ctt-menu">
                                {CAMPOS_DATA.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={campoData === item.id ? "is-sel" : ""}
                                        onClick={() => { setCampoData(item.id); setMenu(null); }}
                                    >
                                        {item.nome}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`ctt-chip${filtroExtra ? " is-on" : ""}`}
                            aria-expanded={menu === "filtros"}
                            onClick={() => abrirMenu("filtros")}
                        >
                            <Filter size={14} />
                            filtros
                        </button>
                        {menu === "filtros" ? (
                            <div className="ctt-menu">
                                {FILTROS_EXTRA.map((item) => (
                                    <button
                                        key={item.id || "todas"}
                                        type="button"
                                        className={filtroExtra === item.id ? "is-sel" : ""}
                                        onClick={() => { setFiltroExtra(item.id); setMenu(null); }}
                                    >
                                        {item.nome}
                                    </button>
                                ))}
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

                {visiveis.length ? (
                    <table className="fer-table fci-tabela">
                        <thead>
                            <tr>
                                <th>Protocolo</th>
                                <th>Data</th>
                                <th>Mercadorias</th>
                                <th>Valor saída</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visiveis.map((ficha) => {
                                const total = (ficha.itens || []).reduce((soma, item) => soma + Number(item.valorSaida || 0), 0);
                                return (
                                    <tr key={ficha.id} onClick={() => navigate(`/fci#edit/${ficha.id}`)}>
                                        <td>{ficha.protocolo || "Sem protocolo"}</td>
                                        <td>{dataBr(ficha.criadoEm)}</td>
                                        <td>{(ficha.itens || []).length}</td>
                                        <td>{moeda(total)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                ) : (
                    <div className="fci-vazio">
                        <GatoBusca />
                        <strong>Sua pesquisa não retornou resultados.</strong>
                        <p>
                            {temFiltro
                                ? "Tente outras opções de períodos ou remova os filtros."
                                : "Nenhuma ficha de controle de importação cadastrada."}
                        </p>
                        {temFiltro ? (
                            <button type="button" className="fci-limpar" onClick={limparFiltros}>
                                <X size={15} />
                                Limpar filtros
                            </button>
                        ) : (
                            <button type="button" className="fci-incluir" onClick={() => navigate("/fci#add")}>
                                <Plus size={16} />
                                Incluir FCI
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
