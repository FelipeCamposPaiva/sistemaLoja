import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
    ArrowUp,
    Ban,
    Briefcase,
    Building2,
    Check,
    ChevronDown,
    ChevronsUpDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    CircleX,
    Download,
    Filter,
    KeyRound,
    LayoutGrid,
    Mail,
    MapPin,
    MoreVertical,
    Phone,
    Plus,
    Printer,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Trash2,
    Upload,
    UserCheck,
    UserRoundPlus,
    Users,
    UserX,
    X
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import TecnicoForm from "./TecnicoForm";
import {
    aplicarTecnicos,
    excluirTecnico,
    importarPlanilhaTecnicos,
    listarTecnicosCadastro,
    restaurarTecnico
} from "../../constants/tecnicos";
import { corAvatar, rotuloStatus } from "../../constants/vendedoresCadastro";
import { UNIDADE_EVT, unidadeAtual } from "../../constants/empresas";
import { registrarAuditoria } from "../../services/auditoria.service";
import { depositosDaEmpresa } from "../../services/estoqueLocais";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/vendedores.css";
import "../../styles/pages/tecnicos.css";

const POR_PAGINA = 50;
const TAMANHOS = [10, 20, 50, 100, 200];

const ABAS = [
    { id: "todos", label: "Total", icon: Users, cor: "#e11d78", fundo: "#ffe4f0" },
    { id: "ativos", label: "Ativos", icon: UserCheck, cor: "#16a34a", fundo: "#dcfce7" },
    { id: "pendentes", label: "Pendentes", icon: Clock, cor: "#f59e0b", fundo: "#ffedd5" },
    { id: "inativos", label: "Inativos", icon: UserX, cor: "#ef4444", fundo: "#fee2e2" },
    { id: "excluidos", label: "Excluídos", icon: Trash2, cor: "#9333ea", fundo: "#f4e8ff" }
];

const COLUNAS_EXTRA = [
    { id: "codigo", label: "Código" },
    { id: "comissao", label: "Comissão" }
];

const REFINOS = [
    { id: "nome", label: "Nome" },
    { id: "codigo", label: "Código" },
    { id: "email", label: "E-mail" },
    { id: "telefone", label: "Telefone" },
    { id: "", label: "Não refinar" }
];

const PLACEHOLDERS = {
    "": "Pesquise por nome, código, e-mail ou telefone...",
    nome: "Pesquise por nome",
    codigo: "Pesquise por código",
    email: "Pesquise por e-mail",
    telefone: "Pesquise por telefone"
};

const ORDENS = [
    { id: "nome", label: "Nome" },
    { id: "codigo", label: "Código" },
    { id: "cidade", label: "Cidade" },
    { id: "status", label: "Situação" }
];

const UFS_BASE = ["RJ", "SP", "MG"];

const SITUACOES_FILTRO = [
    { id: "", label: "Todas" },
    { id: "ativo", label: "Ativo" },
    { id: "pendente", label: "Pendente" },
    { id: "inativo", label: "Inativo" }
];

const ACESSOS_FILTRO = [
    { id: "", label: "Qualquer acesso" },
    { id: "sistema", label: "Com acesso ao sistema" },
    { id: "sem", label: "Sem acesso ao sistema" }
];

const FILTRO_VAZIO = { cidade: "", uf: "", situacao: "", cargo: "", deposito: "", acesso: "" };

function visivelNaAba(vendedor, aba) {
    if (aba === "excluidos") {
        return Boolean(vendedor.excluido) || vendedor.status === "excluido";
    }
    if (vendedor.excluido || vendedor.status === "excluido") {
        return false;
    }
    if (aba === "ativos") {
        return vendedor.status === "ativo";
    }
    if (aba === "pendentes") {
        return vendedor.status === "pendente";
    }
    if (aba === "inativos") {
        return vendedor.status === "inativo";
    }
    return true;
}

function iniciaisDe(nome) {
    const partes = String(nome || "").trim().split(/\s+/).filter(Boolean);
    if (!partes.length) {
        return "?";
    }
    const primeira = partes[0][0] || "";
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : partes[0][1] || "";
    return `${primeira}${ultima}`.toUpperCase();
}

function classeSituacao(status) {
    if (status === "ativo") {
        return "is-on";
    }
    if (status === "pendente") {
        return "is-pend";
    }
    return "is-off";
}

function exportarPlanilha(itens) {
    const linhas = [["Código", "Nome", "E-mail", "Telefone", "Cidade", "Estado", "Cargo", "Comissão", "Situação"].join(";")];
    itens.forEach((item) => {
        linhas.push([
            item.codigo,
            item.nome,
            item.email,
            item.telefone,
            item.cidade,
            item.uf,
            item.cargo,
            item.comissao,
            rotuloStatus(item.status)
        ].map((valor) => `"${String(valor ?? "").replaceAll("\"", "\"\"")}"`).join(";"));
    });
    const blob = new Blob([`\uFEFF${linhas.join("\n")}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "tecnicos.csv";
    link.click();
    URL.revokeObjectURL(url);
}

function auditar(tecnico, acao, resumo) {
    registrarAuditoria({
        entidade: "TECNICO",
        registroId: tecnico.id,
        registroNome: tecnico.nome,
        acao,
        resumo
    }).catch(() => null);
}

function ListaTecnicos() {
    const navigate = useNavigate();
    const [lista, setLista] = useState(() => listarTecnicosCadastro());
    const [busca, setBusca] = useState("");
    const [refino, setRefino] = useState("");
    const [aba, setAba] = useState("todos");
    const [cidade, setCidade] = useState("");
    const [uf, setUf] = useState("");
    const [situacao, setSituacao] = useState("");
    const [cargo, setCargo] = useState("");
    const [deposito, setDeposito] = useState("");
    const [empresaId, setEmpresaId] = useState(() => unidadeAtual().id);
    const [acesso, setAcesso] = useState("");
    const [rascunho, setRascunho] = useState(FILTRO_VAZIO);
    const [rascunhoOrdem, setRascunhoOrdem] = useState("nome");
    const [rascunhoDir, setRascunhoDir] = useState(1);
    const [aberto, setAberto] = useState(null);
    const [ordem, setOrdem] = useState({ campo: "nome", dir: 1 });
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(POR_PAGINA);
    const [colunas, setColunas] = useState({ codigo: false, comissao: false });
    const [marcados, setMarcados] = useState([]);
    const [menuId, setMenuId] = useState("");
    const [aviso, setAviso] = useState("");
    const arquivoRef = useRef(null);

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

    function recarregar() {
        setLista(listarTecnicosCadastro());
    }

    const totais = useMemo(() => ({
        todos: lista.filter((v) => !v.excluido && v.status !== "excluido").length,
        ativos: lista.filter((v) => !v.excluido && v.status === "ativo").length,
        pendentes: lista.filter((v) => !v.excluido && v.status === "pendente").length,
        inativos: lista.filter((v) => !v.excluido && v.status === "inativo").length,
        excluidos: lista.filter((v) => v.excluido || v.status === "excluido").length
    }), [lista]);

    const cidades = useMemo(
        () => [...new Set(lista.map((v) => v.cidade).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt")),
        [lista]
    );
    const ufs = useMemo(
        () => [...new Set([...UFS_BASE, ...lista.map((v) => v.uf).filter(Boolean)])].sort(),
        [lista]
    );
    const cargos = useMemo(
        () => [...new Set(lista.map((v) => v.cargo).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt")),
        [lista]
    );
    const depositos = useMemo(
        () => depositosDaEmpresa(empresaId).map((item) => item.nome),
        [empresaId]
    );

    useEffect(() => {
        function sync() {
            setEmpresaId(unidadeAtual().id);
        }
        window.addEventListener(UNIDADE_EVT, sync);
        return () => window.removeEventListener(UNIDADE_EVT, sync);
    }, []);

    useEffect(() => {
        const nomes = new Set(depositos);
        setDeposito((atual) => (atual && !nomes.has(atual) ? "" : atual));
        setRascunho((atual) => (
            atual.deposito && !nomes.has(atual.deposito) ? { ...atual, deposito: "" } : atual
        ));
    }, [depositos]);

    const filtrados = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        const campos = {
            "": ["nome", "codigo", "email", "telefone", "celular"],
            nome: ["nome"],
            codigo: ["codigo"],
            email: ["email"],
            telefone: ["telefone", "celular"]
        }[refino] || ["nome", "codigo", "email", "telefone", "celular"];
        const dados = lista.filter((v) => {
            if (!visivelNaAba(v, aba)) {
                return false;
            }
            if (cidade && v.cidade !== cidade) {
                return false;
            }
            if (uf && v.uf !== uf) {
                return false;
            }
            if (situacao && v.status !== situacao) {
                return false;
            }
            if (cargo && v.cargo !== cargo) {
                return false;
            }
            if (deposito && (v.deposito || "Água Limpa") !== deposito) {
                return false;
            }
            if (acesso === "sistema" && v.situacaoAcesso !== "ativo-sistema") {
                return false;
            }
            if (acesso === "sem" && v.situacaoAcesso === "ativo-sistema") {
                return false;
            }
            if (!termo) {
                return true;
            }
            return campos.some((campo) => String(v[campo] || "").toLowerCase().includes(termo));
        });
        return [...dados].sort((a, b) => {
            const va = String(a[ordem.campo] || a.nome || "");
            const vb = String(b[ordem.campo] || b.nome || "");
            return va.localeCompare(vb, "pt-BR", { numeric: true }) * ordem.dir;
        });
    }, [lista, busca, refino, aba, cidade, uf, situacao, cargo, deposito, acesso, ordem]);

    const paginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
    const paginaAtual = Math.min(pagina, paginas);
    const inicio = (paginaAtual - 1) * porPagina;
    const visiveis = filtrados.slice(inicio, inicio + porPagina);
    const temFiltro = Boolean(busca || refino || cidade || uf || situacao || cargo || deposito || acesso);
    const qtdFiltros = [cidade, uf, situacao, cargo, deposito, acesso].filter(Boolean).length;
    const selecionados = lista.filter((v) => marcados.includes(v.id));
    const podeAtivar = selecionados.some((v) => !v.excluido && v.status !== "ativo");
    const podeInativar = selecionados.some((v) => !v.excluido && v.status === "ativo");
    const podeRestaurar = selecionados.some((v) => v.excluido || v.status === "excluido");
    const podeExcluir = selecionados.some((v) => !v.excluido && v.status !== "excluido");

    useEffect(() => {
        setPagina(1);
    }, [busca, refino, aba, cidade, uf, situacao, cargo, deposito, acesso, porPagina]);

    function ordenar(campo) {
        setOrdem((atual) => ({ campo, dir: atual.campo === campo ? -atual.dir : 1 }));
    }

    function abrirNovo() {
        navigate("/tecnicos#/add");
        setAberto(null);
    }

    function importarArquivo(arquivo) {
        if (!arquivo) {
            return;
        }
        const leitor = new FileReader();
        leitor.onload = () => {
            try {
                const resumo = importarPlanilhaTecnicos(String(leitor.result || ""));
                setLista(resumo.lista);
                setAviso(resumo.novos || resumo.atualizados
                    ? `${resumo.novos} técnico(s) incluído(s) e ${resumo.atualizados} atualizado(s).`
                    : "Nenhum técnico encontrado na planilha.");
            } catch {
                setAviso("Não foi possível importar a planilha.");
            }
        };
        leitor.readAsText(arquivo);
    }

    function abrir(vendedor, modo) {
        const acao = modo === "ver" ? "view" : "edit";
        navigate(`/tecnicos#/${acao}/${encodeURIComponent(vendedor.id)}`);
        setMenuId("");
        setAberto(null);
    }

    function excluir(vendedor) {
        if (!window.confirm(`Excluir ${vendedor.nome}? O registro vai para Excluídos.`)) {
            return;
        }
        excluirTecnico(vendedor.id);
        auditar(vendedor, "EXCLUIR", "técnico excluído");
        recarregar();
        setMenuId("");
        setMarcados((ids) => ids.filter((id) => id !== vendedor.id));
        setAviso("Técnico movido para excluídos.");
    }

    function aplicarNos(ids, patch) {
        aplicarTecnicos(ids, patch);
        setLista(listarTecnicosCadastro());
        setMarcados([]);
        setAberto(null);
    }

    function excluirSelecionados() {
        const nomes = selecionados.filter((v) => !v.excluido && v.status !== "excluido");
        if (!nomes.length) {
            return;
        }
        if (!window.confirm(`Excluir ${nomes.length} técnico(s)? Os registros vão para Excluídos.`)) {
            return;
        }
        nomes.forEach((item) => auditar(item, "EXCLUIR", "técnico excluído"));
        aplicarNos(nomes.map((v) => v.id), { excluido: true, status: "excluido", ativo: false });
        setAviso("Técnicos movidos para excluídos.");
    }

    function limparFiltros() {
        setBusca("");
        setRefino("");
        setCidade("");
        setUf("");
        setSituacao("");
        setCargo("");
        setDeposito("");
        setAcesso("");
        setRascunho(FILTRO_VAZIO);
        setRascunhoOrdem("nome");
        setRascunhoDir(1);
        setAberto(null);
    }

    function abrirFiltros() {
        const abrindo = aberto !== "filtros";
        setRascunho({ cidade, uf, situacao, cargo, deposito, acesso });
        setRascunhoOrdem(ordem.campo);
        setRascunhoDir(ordem.dir);
        setAberto(abrindo ? "filtros" : null);
    }

    function aplicarFiltros() {
        setCidade(rascunho.cidade);
        setUf(rascunho.uf);
        setSituacao(rascunho.situacao);
        setCargo(rascunho.cargo);
        setDeposito(rascunho.deposito);
        setAcesso(rascunho.acesso);
        setOrdem({ campo: rascunhoOrdem, dir: rascunhoDir });
        if (rascunho.situacao) {
            setAba("todos");
        }
        setAberto(null);
    }

    return (
        <div className="ctt-page ctt-loja vend-page tec-page">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/contatos#/">Cadastros</Link>
                <span>›</span>
                <Link to={ROTAS.TECNICOS} aria-current="page">Técnicos</Link>
            </nav>

            <div className="ctt-hero">
                <div className="vend-titulo">
                    <span className="vend-titulo-ico" aria-hidden="true"><Users size={18} /></span>
                    <div>
                        <h2>Técnicos</h2>
                        <p className="ctt-sub">Gerencie técnicos, contatos e produção.</p>
                        {aviso ? <p className="ctt-sub ctt-ok">{aviso}</p> : null}
                    </div>
                </div>
                <div className="ctt-acoes">
                    <div className="ctt-drop">
                        <button type="button" className="ctt-btn-incluir" onClick={abrirNovo}>
                            <Plus size={16} />
                            Incluir técnico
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
                                    Exportar técnicos para planilha
                                </button>
                                <button type="button" onClick={() => { arquivoRef.current?.click(); setAberto(null); }}>
                                    <Upload size={15} />
                                    Importar técnicos de uma planilha
                                </button>
                            </div>
                        ) : null}
                        <input
                            ref={arquivoRef}
                            type="file"
                            accept=".csv,text/csv,.txt"
                            hidden
                            onChange={(evento) => {
                                importarArquivo(evento.target.files?.[0]);
                                evento.target.value = "";
                            }}
                        />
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
                            aria-label="Pesquisar técnicos"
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
                            <button type="button" className={`ctt-filtros-btn${qtdFiltros ? " is-on" : ""}`} onClick={abrirFiltros}>
                                <Filter size={16} />
                                Filtros{qtdFiltros ? ` (${qtdFiltros})` : ""}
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
                                                <div className="ctt-pills">
                                                    <button type="button" className={rascunhoDir === 1 ? "is-on" : ""} onClick={() => setRascunhoDir(1)}>A–Z</button>
                                                    <button type="button" className={rascunhoDir === -1 ? "is-on" : ""} onClick={() => setRascunhoDir(-1)}>Z–A</button>
                                                </div>
                                                <p className="ctt-filtros-titulo">Situação</p>
                                                <div className="ctt-pills">
                                                    {SITUACOES_FILTRO.map((item) => (
                                                        <button
                                                            key={item.id || "todas"}
                                                            type="button"
                                                            className={rascunho.situacao === item.id ? "is-on" : ""}
                                                            onClick={() => setRascunho((atual) => ({ ...atual, situacao: item.id }))}
                                                        >
                                                            {item.label}
                                                        </button>
                                                    ))}
                                                </div>
                                                <label>
                                                    Cargo
                                                    <span className="ctt-campo-ico">
                                                        <Briefcase size={16} />
                                                        <select
                                                            value={rascunho.cargo}
                                                            onChange={(e) => setRascunho((atual) => ({ ...atual, cargo: e.target.value }))}
                                                        >
                                                            <option value="">Todos</option>
                                                            {cargos.map((nome) => (
                                                                <option key={nome} value={nome}>{nome}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <p className="ctt-filtros-titulo">Colunas</p>
                                                <div className="vend-cols-filtro">
                                                    {COLUNAS_EXTRA.map((coluna) => (
                                                        <label key={coluna.id}>
                                                            <input
                                                                type="checkbox"
                                                                checked={colunas[coluna.id]}
                                                                onChange={() => setColunas((atual) => ({ ...atual, [coluna.id]: !atual[coluna.id] }))}
                                                            />
                                                            {coluna.label}
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="ctt-filtros-card">
                                                <div className="ctt-filtros-cabeca">
                                                    <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                                    <div>
                                                        <strong>Filtros de pesquisa</strong>
                                                        <p>Refine a listagem por local, depósito e acesso.</p>
                                                    </div>
                                                </div>
                                                <label>
                                                    Estado
                                                    <span className="ctt-campo-ico">
                                                        <MapPin size={16} />
                                                        <select
                                                            value={rascunho.uf}
                                                            onChange={(e) => setRascunho((atual) => ({ ...atual, uf: e.target.value, cidade: "" }))}
                                                        >
                                                            <option value="">Todos</option>
                                                            {ufs.map((sigla) => (
                                                                <option key={sigla} value={sigla}>{sigla}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Cidade
                                                    <span className="ctt-campo-ico">
                                                        <Building2 size={16} />
                                                        <select
                                                            value={rascunho.cidade}
                                                            onChange={(e) => setRascunho((atual) => ({ ...atual, cidade: e.target.value }))}
                                                        >
                                                            <option value="">Todas</option>
                                                            {cidades
                                                                .filter((nome) => !rascunho.uf || lista.some((v) => v.cidade === nome && v.uf === rascunho.uf))
                                                                .map((nome) => (
                                                                    <option key={nome} value={nome}>{nome}</option>
                                                                ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Depósito
                                                    <span className="ctt-campo-ico">
                                                        <Building2 size={16} />
                                                        <select
                                                            value={rascunho.deposito}
                                                            onChange={(e) => setRascunho((atual) => ({ ...atual, deposito: e.target.value }))}
                                                        >
                                                            <option value="">Todos</option>
                                                            {depositos.map((nome) => (
                                                                <option key={nome} value={nome}>{nome}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <label>
                                                    Acesso
                                                    <span className="ctt-campo-ico">
                                                        <UserCheck size={16} />
                                                        <select
                                                            value={rascunho.acesso}
                                                            onChange={(e) => setRascunho((atual) => ({ ...atual, acesso: e.target.value }))}
                                                        >
                                                            {ACESSOS_FILTRO.map((item) => (
                                                                <option key={item.id || "qualquer"} value={item.id}>{item.label}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <div className="ctt-filtros-acoes">
                                                    <button type="button" className="ctt-aplicar" onClick={aplicarFiltros}>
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
                {aba === "excluidos" && !visiveis.length && !temFiltro ? (
                    <div className="vend-vazio">
                        <span className="vend-vazio-ico" aria-hidden="true">
                            <Trash2 size={22} />
                        </span>
                        <h3>Nenhum técnico excluído</h3>
                        <p>Quando um técnico for excluído, ele aparece aqui e pode ser restaurado.</p>
                        <button type="button" className="vend-vazio-voltar" onClick={() => setAba("todos")}>
                            Voltar à lista
                        </button>
                    </div>
                ) : !visiveis.length && temFiltro ? (
                    <div className="ctt-vazio-filtros">
                        <h3>Nenhum técnico com esses filtros.</h3>
                        <p>Não encontramos técnicos que atendam aos filtros selecionados.</p>
                        <button type="button" className="ctt-vazio-limpar" onClick={limparFiltros}>
                            <CircleX size={16} />
                            Limpar filtros
                        </button>
                    </div>
                ) : (
                    <table className="fer-table ctt-table vend-table">
                        <thead>
                            <tr>
                                <th className="ctt-check">
                                    <input
                                        type="checkbox"
                                        checked={visiveis.length > 0 && visiveis.every((v) => marcados.includes(v.id))}
                                        onChange={() => {
                                            const ids = visiveis.map((v) => v.id);
                                            const todos = ids.every((id) => marcados.includes(id));
                                            setMarcados(todos ? marcados.filter((id) => !ids.includes(id)) : [...new Set([...marcados, ...ids])]);
                                        }}
                                        aria-label="Selecionar página"
                                    />
                                </th>
                                <th>
                                    <button type="button" className="ctt-th" onClick={() => ordenar("nome")}>
                                        Técnico <ChevronsUpDown size={14} />
                                    </button>
                                </th>
                                {colunas.codigo ? (
                                    <th>
                                        <button type="button" className="ctt-th" onClick={() => ordenar("codigo")}>
                                            Código <ChevronsUpDown size={14} />
                                        </button>
                                    </th>
                                ) : null}
                                <th>Telefone / E-mail</th>
                                <th>
                                    <button type="button" className="ctt-th" onClick={() => ordenar("cidade")}>
                                        Unidade / Cidade <ChevronsUpDown size={14} />
                                    </button>
                                </th>
                                {colunas.comissao ? <th>Comissão</th> : null}
                                <th>
                                    <button type="button" className="ctt-th" onClick={() => ordenar("status")}>
                                        Situação <ChevronsUpDown size={14} />
                                    </button>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visiveis.length ? visiveis.map((v, indice) => {
                                const fone = v.celular || v.telefone;
                                const comissao = v.comissao ?? v.comissaoPct;
                                return (
                                    <tr
                                        key={v.id}
                                        className={`ctt-linha${marcados.includes(v.id) ? " is-sel" : ""}`}
                                        onClick={() => abrir(v, "ver")}
                                    >
                                        <td className="ctt-check" onClick={(e) => e.stopPropagation()}>
                                            <input
                                                type="checkbox"
                                                checked={marcados.includes(v.id)}
                                                onChange={() => setMarcados((ids) => ids.includes(v.id) ? ids.filter((x) => x !== v.id) : [...ids, v.id])}
                                                aria-label={`Selecionar ${v.nome}`}
                                            />
                                        </td>
                                        <td>
                                            <div className="vend-pessoa-cell">
                                                <div className="ctt-row-menu" onClick={(e) => e.stopPropagation()}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setMenuId(menuId === String(v.id) ? "" : String(v.id))}
                                                        aria-label={`Ações de ${v.nome}`}
                                                    >
                                                        <MoreVertical size={16} />
                                                    </button>
                                                    {menuId === String(v.id) ? (
                                                        <div className={`vend-acoes-menu${indice >= visiveis.length - 3 ? " is-cima" : ""}`} role="menu">
                                                            <div className="vend-acoes-cab">
                                                                <span className="ctt-avatar" style={{ background: corAvatar(v.nome, indice) }}>{iniciaisDe(v.nome)}</span>
                                                                <span>
                                                                    <strong title={v.nome}>{v.nome}</strong>
                                                                    <small>Ações do técnico</small>
                                                                </span>
                                                            </div>
                                                            <Link role="menuitem" className="is-comissao" to={`${ROTAS.COMISSOES}?tecnico=${encodeURIComponent(v.nome || "")}`} onClick={() => setMenuId("")}>
                                                                <LayoutGrid size={16} />
                                                                Gerenciar comissões
                                                                <ChevronRight size={16} />
                                                            </Link>
                                                            {aba === "excluidos" || v.excluido ? (
                                                                <button type="button" role="menuitem" className="is-senha" onClick={() => {
                                                                    const salvo = restaurarTecnico(v.id);
                                                                    if (salvo) {
                                                                        auditar(salvo, "ALTERAR", "técnico restaurado");
                                                                    }
                                                                    recarregar();
                                                                    setMenuId("");
                                                                    setAviso("Técnico restaurado.");
                                                                }}>
                                                                    <RotateCcw size={16} />
                                                                    Restaurar técnico
                                                                </button>
                                                            ) : (
                                                                <button type="button" role="menuitem" className="is-excluir" onClick={() => excluir(v)}>
                                                                    <Trash2 size={16} />
                                                                    Excluir técnico
                                                                </button>
                                                            )}
                                                            {aba === "excluidos" || v.excluido ? null : (
                                                                <button
                                                                    type="button"
                                                                    role="menuitem"
                                                                    className="is-senha"
                                                                    onClick={() => navigate({ pathname: "/tecnicos", search: "senha=1", hash: `#/view/${encodeURIComponent(v.id)}` })}
                                                                >
                                                                    <KeyRound size={16} />
                                                                    Alterar senha de acesso
                                                                    <ChevronRight size={16} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    ) : null}
                                                </div>
                                                <button type="button" className="vend-pessoa" onClick={(e) => { e.stopPropagation(); abrir(v, "ver"); }}>
                                                    <span className="ctt-avatar" style={{ background: corAvatar(v.nome, indice) }}>{iniciaisDe(v.nome)}</span>
                                                    <span>
                                                        <strong>{v.nome}</strong>
                                                        {v.cargo ? <small>{v.cargo}</small> : null}
                                                    </span>
                                                </button>
                                            </div>
                                        </td>
                                        {colunas.codigo ? <td>{v.codigo || "—"}</td> : null}
                                        <td>
                                            {fone || v.email ? (
                                                <div className="ctt-contato vend-contato">
                                                    {fone ? (
                                                        <a className="ctt-fone-num" href={`tel:${String(fone).replace(/\D/g, "")}`} onClick={(e) => e.stopPropagation()}>
                                                            <Phone size={14} />
                                                            {fone}
                                                        </a>
                                                    ) : null}
                                                    {v.email ? (
                                                        <a className="ctt-mail" href={`mailto:${v.email}`} onClick={(e) => e.stopPropagation()}>
                                                            <Mail size={14} />
                                                            {v.email}
                                                        </a>
                                                    ) : null}
                                                </div>
                                            ) : "—"}
                                        </td>
                                        <td className="vend-cidade">{v.cidade ? `${v.cidade}${v.uf ? ` - ${v.uf}` : ""}` : "—"}</td>
                                        {colunas.comissao ? <td>{comissao != null && comissao !== "" ? (String(comissao).includes("%") ? comissao : `${comissao}%`) : "—"}</td> : null}
                                        <td>
                                            <span className={`vend-sit ${classeSituacao(v.status)}`}>
                                                <i />
                                                {rotuloStatus(v.status)}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan={5 + (colunas.codigo ? 1 : 0) + (colunas.comissao ? 1 : 0)} className="ctt-vazio">
                                        <strong>Nenhum técnico encontrado.</strong>
                                        <button type="button" className="ctt-btn-incluir" onClick={abrirNovo}>
                                            <Plus size={16} />
                                            Incluir técnico
                                        </button>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {marcados.length && filtrados.length ? (
                <div className="ctt-lote">
                    <div className="ctt-lote-esq">
                        <span className="ctt-lote-qtd">
                            <ArrowUp size={16} />
                            <strong>{String(marcados.length).padStart(2, "0")}</strong>
                            <span>de {filtrados.length} Técnicos</span>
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
                                    aplicarNos(selecionados.filter((v) => !v.excluido && v.status !== "ativo").map((v) => v.id), { status: "ativo", excluido: false, ativo: true });
                                    setAviso("Técnicos ativados.");
                                }}
                            >
                                <Check size={15} />
                                ativar técnicos
                            </button>
                        ) : null}
                        {podeInativar ? (
                            <button
                                type="button"
                                className="ctt-lote-sec"
                                onClick={() => {
                                    aplicarNos(selecionados.filter((v) => !v.excluido && v.status === "ativo").map((v) => v.id), { status: "inativo", excluido: false, ativo: false });
                                    setAviso("Técnicos inativados.");
                                }}
                            >
                                <X size={15} />
                                inativar técnicos
                            </button>
                        ) : null}
                        {podeRestaurar ? (
                            <button
                                type="button"
                                className="ctt-lote-sec"
                                onClick={() => {
                                    aplicarNos(selecionados.filter((v) => v.excluido || v.status === "excluido").map((v) => v.id), { status: "inativo", excluido: false, ativo: false });
                                    setAviso("Técnicos restaurados.");
                                }}
                            >
                                <UserRoundPlus size={15} />
                                restaurar cadastros
                            </button>
                        ) : null}
                        {podeExcluir ? (
                            <button type="button" className="ctt-lote-sec" onClick={excluirSelecionados}>
                                <Trash2 size={15} />
                                excluir técnico
                            </button>
                        ) : null}
                    </div>
                </div>
            ) : null}

            <div className="ctt-foot">
                <p>
                    {filtrados.length
                        ? `Mostrando ${inicio + 1} a ${Math.min(inicio + visiveis.length, filtrados.length)} de ${filtrados.length} técnicos`
                        : aba === "excluidos"
                            ? "Nenhum técnico excluído"
                            : "Nenhum técnico encontrado"}
                </p>
                {filtrados.length ? (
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
                            {numero}
                        </button>
                    ))}
                    <button type="button" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima">
                        <ChevronRight size={16} />
                    </button>
                </nav>
                ) : null}
                <label className="erp-pager-size vend-por-pagina">
                    Itens por página:
                    <select value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))} aria-label="Itens por página">
                        {TAMANHOS.map((n) => (
                            <option key={n} value={n}>{n}</option>
                        ))}
                    </select>
                </label>
            </div>

        </div>
    );
}

export default function Tecnicos() {
    const { hash, search } = useLocation();
    const contato = new URLSearchParams(search).get("contato");
    const transformar = String(hash || "").match(/^#transform\/([^/?#]+)/);
    if (transformar) {
        return <TecnicoForm contatoChave={decodeURIComponent(transformar[1])} />;
    }
    if (contato && (hash === "#list" || hash === "#/" || hash === "#" || hash === "#/add" || hash === "#add" || !hash)) {
        return <Navigate to={{ pathname: "/tecnicos", hash: `transform/${encodeURIComponent(contato)}` }} replace />;
    }
    if (hash === "#/add" || hash === "#add") {
        return <TecnicoForm />;
    }
    const ver = String(hash || "").match(/^#\/?view\/([^/?#]+)/);
    if (ver) {
        return <TecnicoForm chave={decodeURIComponent(ver[1])} visualizando />;
    }
    const editar = String(hash || "").match(/^#\/?edit\/([^/?#]+)/);
    if (editar) {
        return <TecnicoForm chave={decodeURIComponent(editar[1])} />;
    }
    return <ListaTecnicos />;
}
