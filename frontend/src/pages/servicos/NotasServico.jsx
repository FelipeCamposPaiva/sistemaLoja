import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    Calendar,
    ChevronDown,
    ChevronLeft,
    Filter,
    Plug,
    Printer,
    Search,
    Send
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import {
    ACOES_LINHA_NFS,
    COLUNAS_NOTAS_SERVICO,
    PERIODOS_NFS,
    STATUS_NFS,
    competenciaDe,
    notaServicoVazia,
    situacaoNfsLabel
} from "../../constants/notasServico";
import {
    atualizarNotaServico,
    criarNotaServico,
    excluirNotaServico,
    listarNotasServico
} from "../../services/notasServico.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/notas-servico.css";

function moneyPlain(v) {
    const n = Number(v || 0);
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dataBr(iso) {
    if (!iso) return "—";
    const s = String(iso).slice(0, 10);
    const [y, m, d] = s.split("-");
    if (!y || !m || !d) return s;
    return `${d}/${m}/${y}`;
}

function parseHash(hash) {
    const h = String(hash || "").replace(/^#/, "");
    if (!h || h === "list") return { modo: "list" };
    if (h === "add") return { modo: "add" };
    const m = h.match(/^edit\/(\d+)/i);
    if (m) return { modo: "edit", id: Number(m[1]) };
    return { modo: "list" };
}

function dentroPeriodo(iso, dias) {
    if (dias === "sem" || !iso) return true;
    const data = new Date(`${iso}T12:00:00`);
    const limite = new Date();
    limite.setDate(limite.getDate() - Number(dias));
    limite.setHours(0, 0, 0, 0);
    return data >= limite;
}

function contagemBr(n) {
    const v = Number(n || 0);
    return v < 100 ? String(v).padStart(2, "0") : String(v);
}

export default function NotasServico() {
    const navigate = useNavigate();
    const location = useLocation();
    const raiz = useRef(null);
    const vista = parseHash(location.hash);

    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [busca, setBusca] = useState("");
    const [aba, setAba] = useState("todas");
    const [periodo, setPeriodo] = useState("sem");
    const [aberto, setAberto] = useState(null);
    const [menuLinha, setMenuLinha] = useState(null);
    const [marcados, setMarcados] = useState([]);
    const [aviso, setAviso] = useState("");
    const [form, setForm] = useState(notaServicoVazia);
    const [extras, setExtras] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [filtros, setFiltros] = useState({ cliente: "", marcador: "" });
    const [rascunho, setRascunho] = useState({ cliente: "", marcador: "" });
    const [configOk] = useState(false);
    const [alertaFechado, setAlertaFechado] = useState(false);

    function toast(texto, warn) {
        setAviso(warn ? `warn:${texto}` : texto);
        window.setTimeout(() => setAviso(""), 3500);
    }

    async function carregar() {
        setCarregando(true);
        try {
            const data = await listarNotasServico({ limit: 500 });
            setLista(data.itens || []);
        } catch {
            setLista([]);
            toast("Não foi possível carregar notas de serviço.", true);
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregar();
    }, []);

    useEffect(() => {
        if (vista.modo === "add") {
            setForm(notaServicoVazia());
            setExtras(false);
            return;
        }
        if (vista.modo === "edit" && vista.id) {
            const item = lista.find((n) => Number(n.id) === Number(vista.id));
            if (item) setForm({ ...notaServicoVazia(), ...item });
        }
    }, [vista.modo, vista.id, lista]);

    useEffect(() => {
        function fechar(e) {
            if (!raiz.current?.contains(e.target)) {
                setAberto(null);
                setMenuLinha(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    const contagens = useMemo(() => {
        const base = lista.filter((n) => String(n.situacao || "").toUpperCase() !== "EXCLUIDO");
        const out = {};
        for (const s of STATUS_NFS) {
            if (s.id === "todas") out[s.id] = base.length;
            else out[s.id] = base.filter((n) => String(n.situacao || "").toUpperCase() === s.id).length;
        }
        return out;
    }, [lista]);

    const visiveis = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista.filter((n) => {
            const sit = String(n.situacao || "").toUpperCase();
            if (sit === "EXCLUIDO") return false;
            if (aba !== "todas" && sit !== aba) return false;
            if (!dentroPeriodo(n.dataEmissao, periodo)) return false;
            if (filtros.cliente && !(n.cliente || "").toLowerCase().includes(filtros.cliente.toLowerCase())) return false;
            if (filtros.marcador) {
                const tags = (n.marcadores || []).join(" ").toLowerCase();
                if (!tags.includes(filtros.marcador.toLowerCase())) return false;
            }
            if (!termo) return true;
            return [n.numero, n.numeroNfse, n.cliente, n.descricao, n.rps, String(n.valor), sit]
                .join(" ")
                .toLowerCase()
                .includes(termo);
        });
    }, [lista, busca, aba, periodo, filtros]);

    const emFormulario = vista.modo === "add" || vista.modo === "edit";

    function irList() {
        navigate({ pathname: ROTAS.NFS, hash: "list" });
        setAberto(null);
        setMenuLinha(null);
    }

    function irAdd() {
        setForm(notaServicoVazia());
        navigate({ pathname: ROTAS.NFS, hash: "add" });
        setAberto(null);
    }

    function irEdit(id) {
        navigate({ pathname: ROTAS.NFS, hash: `edit/${id}` });
        setAberto(null);
        setMenuLinha(null);
    }

    function setCampo(campo, valor) {
        setForm((a) => ({ ...a, [campo]: valor }));
    }

    function limparFiltros() {
        setBusca("");
        setPeriodo("sem");
        setFiltros({ cliente: "", marcador: "" });
        setAba("todas");
        setAberto(null);
    }

    function toggleTodos() {
        if (marcados.length === visiveis.length) setMarcados([]);
        else setMarcados(visiveis.map((n) => n.id));
    }

    function toggleMarcado(id) {
        setMarcados((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
    }

    async function salvar() {
        if (!form.cliente && !form.tomadorNaoIdentificado) {
            toast("Informe o contato/tomador.", true);
            return;
        }
        if (!form.descricao && !form.valor) {
            toast("Informe descrição ou valor do serviço.", true);
            return;
        }
        setSalvando(true);
        try {
            if (vista.modo === "edit" && form.id) {
                await atualizarNotaServico(form.id, form);
                toast("Nota atualizada.");
            } else {
                await criarNotaServico(form);
                toast("Nota incluída.");
            }
            await carregar();
            irList();
        } catch {
            toast("Falha ao salvar nota.", true);
        } finally {
            setSalvando(false);
        }
    }

    function exportarCsv() {
        const linhas = [["Nº", "Data", "Cliente", "Valor", "Situação", "RPS"].join(";")];
        visiveis.forEach((n) => {
            linhas.push([
                n.numero,
                dataBr(n.dataEmissao),
                n.cliente,
                moneyPlain(n.valor),
                situacaoNfsLabel(n.situacao),
                n.rps || ""
            ].map((v) => `"${String(v).replaceAll("\"", "\"\"")}"`).join(";"));
        });
        const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "notas-servico.csv";
        a.click();
        URL.revokeObjectURL(url);
        setAberto(null);
    }

    function imprimirLista() {
        const html = `<table><thead><tr><th>Nº</th><th>Data</th><th>Cliente</th><th>Valor</th><th>Situação</th></tr></thead><tbody>${
            visiveis.map((n) => `<tr><td>${n.numero || ""}</td><td>${dataBr(n.dataEmissao)}</td><td>${n.cliente || ""}</td><td>${moneyPlain(n.valor)}</td><td>${situacaoNfsLabel(n.situacao)}</td></tr>`).join("")
        }</tbody></table>`;
        const janela = window.open("", "_blank");
        if (!janela) return;
        janela.document.write(`<html><head><title>Notas de serviço</title><style>body{font:14px sans-serif;padding:24px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left}</style></head><body><h1>Notas de serviço</h1>${html}</body></html>`);
        janela.document.close();
        janela.print();
    }

    function executarAcaoMenu(id) {
        setAberto(null);
        if (id === "imprimir" || id === "imprimir-relatorio") {
            imprimirLista();
            return;
        }
        if (id === "enviar-pendentes" || id === "enviar-nfse") {
            toast("Envio NFS-e — conecte a configuração municipal (P1).", true);
            return;
        }
        if (id === "excluir") {
            toast("Selecione notas e use a ação de linha para excluir.", true);
            return;
        }
        toast(`“${id}” — fluxo Olist mapeado; backend NFS-e em P1.`, true);
    }

    async function executarAcaoLinha(acao, nota) {
        setMenuLinha(null);
        if (acao === "visualizar" || acao === "editar") {
            irEdit(nota.id);
            return;
        }
        if (acao === "imprimir-nfse") {
            const html = `<h1>NFS-e ${nota.numero || nota.id}</h1><p>Cliente: ${nota.cliente || "—"}</p><p>Data: ${dataBr(nota.dataEmissao)}</p><p>Valor: ${moneyPlain(nota.valor)}</p><p>${nota.descricao || ""}</p>`;
            const janela = window.open("", "_blank");
            if (!janela) return;
            janela.document.write(`<html><head><title>NFS-e ${nota.numero || ""}</title></head><body style="font:14px sans-serif;padding:24px">${html}</body></html>`);
            janela.document.close();
            janela.print();
            return;
        }
        if (acao === "excluir") {
            try {
                await excluirNotaServico(nota.id);
                await carregar();
                toast("Nota excluída.");
            } catch {
                toast("Falha ao excluir.", true);
            }
            return;
        }
        if (acao === "cancelar-nfse") {
            try {
                await atualizarNotaServico(nota.id, { situacao: "CANCELADA" });
                await carregar();
                toast("Nota cancelada.");
            } catch {
                toast("Falha ao cancelar.", true);
            }
            return;
        }
        if (acao === "marcar-enviada" || acao === "enviar-nfse") {
            try {
                await atualizarNotaServico(nota.id, { situacao: "EMITIDA" });
                await carregar();
                toast("Nota marcada como emitida.");
            } catch {
                toast("Falha ao atualizar situação.", true);
            }
            return;
        }
        toast(`“${acao}” — fluxo Olist mapeado; backend NFS-e em P1.`, true);
    }

    const avisoTexto = aviso.startsWith("warn:") ? aviso.slice(5) : aviso;
    const avisoWarn = aviso.startsWith("warn:");
    const sitCor = (id) => STATUS_NFS.find((s) => s.id === id)?.cor;

    return (
        <div className="nsv-page" ref={raiz}>
            <div className="nsv-main">
                {!configOk && !emFormulario && !alertaFechado ? (
                    <div className="nsv-alerta" role="status">
                        <span>
                            A nota de serviço ainda não foi configurada. Para configurar acesse{" "}
                            <Link className="nsv-link" to="/preferencias_geral">
                                Configuração da Nota Fiscal Eletrônica de Serviços (NFSe)
                            </Link>
                        </span>
                        <button
                            type="button"
                            className="nsv-alerta-close"
                            aria-label="Fechar aviso"
                            onClick={() => setAlertaFechado(true)}
                        >
                            ×
                        </button>
                    </div>
                ) : null}

                <div className="nsv-topo">
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <span>&gt;</span>
                        <span>serviços</span>
                        <span>&gt;</span>
                        <span>notas de serviço</span>
                    </nav>
                    {!emFormulario ? (
                        <div className="nsv-acoes">
                            <button type="button" className="nsv-btn nsv-btn-print" onClick={imprimirLista}>
                                <Printer size={15} />
                                imprimir
                            </button>
                            <button
                                type="button"
                                className="nsv-btn nsv-btn-send"
                                onClick={() => executarAcaoMenu("enviar-pendentes")}
                            >
                                <Send size={15} />
                                enviar pendentes
                            </button>
                            <button type="button" className="nsv-btn nsv-btn-primary" onClick={irAdd}>
                                incluir nota fiscal
                            </button>
                        </div>
                    ) : null}
                </div>

                {emFormulario ? (
                    <>
                        <div className="nsv-form-crumb">
                            <button type="button" className="nsv-btn nsv-btn-voltar" onClick={irList}>
                                <ChevronLeft size={16} />
                                voltar
                            </button>
                            <nav className="dash-crumb" aria-label="Trilha form">
                                <button type="button" className="nsv-link" onClick={irList}>início</button>
                                <span>&gt;</span>
                                <span>serviços</span>
                                <span>&gt;</span>
                                <span>notas de serviço</span>
                            </nav>
                        </div>
                        <h2 className="nsv-titulo">Nota de serviço</h2>
                    </>
                ) : (
                    <h2 className="nsv-titulo">Notas de serviço</h2>
                )}

                {avisoTexto ? <p className={`nsv-aviso${avisoWarn ? " is-warn" : ""}`}>{avisoTexto}</p> : null}

                {emFormulario ? (
                    <div className="nsv-form">
                        <div className="nsv-form-head">
                            <h3>Dados da nota</h3>
                            <button type="button" className="nsv-link" onClick={() => setExtras((v) => !v)}>
                                {extras ? "ocultar" : "exibir"} dados adicionais
                            </button>
                        </div>

                        <div className="nsv-form-grid">
                            <div className="nsv-field">
                                <span>Série</span>
                                <input value={form.serie} onChange={(e) => setCampo("serie", e.target.value)} />
                            </div>
                            <div className="nsv-field">
                                <span>Número NFS-e</span>
                                <input value={form.numeroNfse} onChange={(e) => setCampo("numeroNfse", e.target.value)} />
                            </div>
                            <div className="nsv-field">
                                <span>Data emissão</span>
                                <input type="date" value={form.dataEmissao || ""} onChange={(e) => setCampo("dataEmissao", e.target.value)} />
                            </div>
                            <div className="nsv-field">
                                <span>Situação</span>
                                <select value={form.situacao} onChange={(e) => setCampo("situacao", e.target.value)}>
                                    {STATUS_NFS.filter((s) => s.id !== "todas").map((s) => (
                                        <option key={s.id} value={s.id}>{s.nome}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="nsv-field nsv-span-3">
                                <span>Contato</span>
                                <input
                                    value={form.cliente}
                                    onChange={(e) => setCampo("cliente", e.target.value)}
                                    placeholder="Nome do tomador"
                                />
                            </div>
                            <div className="nsv-field">
                                <span>CPF / CNPJ</span>
                                <input value={form.cpfCnpj} onChange={(e) => setCampo("cpfCnpj", e.target.value)} />
                            </div>
                            <div className="nsv-field nsv-span-full">
                                <span>Descrição</span>
                                <textarea value={form.descricao} onChange={(e) => setCampo("descricao", e.target.value)} />
                            </div>
                            <div className="nsv-field">
                                <span>Valor</span>
                                <input value={form.valor} onChange={(e) => setCampo("valor", e.target.value)} placeholder="R$" />
                            </div>
                            <div className="nsv-field">
                                <span>RPS</span>
                                <input value={form.rps} onChange={(e) => setCampo("rps", e.target.value)} />
                            </div>
                            <div className="nsv-field nsv-span-2">
                                <span>Natureza da operação (NFSe)</span>
                                <input value={form.naturezaOperacao} onChange={(e) => setCampo("naturezaOperacao", e.target.value)} />
                            </div>
                        </div>

                        {extras ? (
                            <>
                                <div className="nsv-section">Tributos</div>
                                <div className="nsv-form-grid">
                                    <div className="nsv-field">
                                        <span>ISS (%)</span>
                                        <input value={form.iss} onChange={(e) => setCampo("iss", e.target.value)} />
                                    </div>
                                    <div className="nsv-field">
                                        <span>Valor ISS</span>
                                        <input value={form.valorIss} onChange={(e) => setCampo("valorIss", e.target.value)} />
                                    </div>
                                    <div className="nsv-field">
                                        <span>ISS Retido</span>
                                        <select
                                            value={form.issRetido ? "S" : "N"}
                                            onChange={(e) => setCampo("issRetido", e.target.value === "S")}
                                        >
                                            <option value="N">Não</option>
                                            <option value="S">Sim</option>
                                        </select>
                                    </div>
                                    <div className="nsv-field">
                                        <span>IR</span>
                                        <input value={form.ir} onChange={(e) => setCampo("ir", e.target.value)} />
                                    </div>
                                    <div className="nsv-field">
                                        <span>INSS</span>
                                        <input value={form.inss} onChange={(e) => setCampo("inss", e.target.value)} />
                                    </div>
                                    <div className="nsv-field">
                                        <span>NBS</span>
                                        <input value={form.nbs} onChange={(e) => setCampo("nbs", e.target.value)} />
                                    </div>
                                    <div className="nsv-field nsv-span-2">
                                        <span>Código de Tributação Nacional</span>
                                        <input value={form.codigoTributacaoNacional} onChange={(e) => setCampo("codigoTributacaoNacional", e.target.value)} />
                                    </div>
                                    <div className="nsv-field nsv-span-2">
                                        <span>Código de Tributação do Município</span>
                                        <input value={form.codigoTributacaoMunicipio} onChange={(e) => setCampo("codigoTributacaoMunicipio", e.target.value)} />
                                    </div>
                                    <div className="nsv-field nsv-span-full">
                                        <span>Observações</span>
                                        <textarea value={form.observacoes} onChange={(e) => setCampo("observacoes", e.target.value)} />
                                    </div>
                                </div>
                            </>
                        ) : null}

                        <div className="nsv-section">Marcadores</div>
                        <div className="nsv-field">
                            <input
                                value={(form.marcadores || []).join(", ")}
                                onChange={(e) => setCampo(
                                    "marcadores",
                                    e.target.value.split(/[,;\t]/).map((t) => t.trim()).filter(Boolean)
                                )}
                                placeholder="Separados por vírgula"
                            />
                        </div>

                        <div className="nsv-form-foot">
                            <button type="button" className="nsv-btn nsv-btn-primary" disabled={salvando} onClick={salvar}>
                                {salvando ? "salvando…" : "salvar"}
                            </button>
                            <button type="button" className="nsv-btn nsv-btn-ghost" onClick={irList}>
                                cancelar
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="nsv-filtros">
                            <label className="nsv-search">
                                <input
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                    placeholder="Pesquise por cliente ou número"
                                />
                                <Search size={16} />
                            </label>

                            <div className="nsv-drop">
                                <button
                                    type="button"
                                    className={`nsv-chip${periodo !== "sem" ? " is-active" : ""}`}
                                    onClick={() => setAberto(aberto === "periodo" ? null : "periodo")}
                                >
                                    <Calendar size={14} />
                                    {PERIODOS_NFS.find((p) => p.id === periodo)?.nome || "por período"}
                                    <ChevronDown size={14} />
                                </button>
                                {aberto === "periodo" ? (
                                    <div className="nsv-menu">
                                        {PERIODOS_NFS.map((p) => (
                                            <button
                                                key={p.id}
                                                type="button"
                                                className={periodo === p.id ? "is-sel" : ""}
                                                onClick={() => { setPeriodo(p.id); setAberto(null); }}
                                            >
                                                {p.nome}
                                            </button>
                                        ))}
                                    </div>
                                ) : null}
                            </div>

                            <div className="nsv-drop">
                                <button
                                    type="button"
                                    className={`nsv-chip${filtros.cliente || filtros.marcador ? " is-active" : ""}`}
                                    onClick={() => {
                                        setRascunho(filtros);
                                        setAberto(aberto === "filtros" ? null : "filtros");
                                    }}
                                >
                                    <Filter size={14} />
                                    filtros
                                </button>
                                {aberto === "filtros" ? (
                                    <div className="nsv-menu" style={{ minWidth: 260, padding: 12 }}>
                                        <strong>filtros</strong>
                                        <label className="nsv-field" style={{ marginBottom: 8 }}>
                                            Cliente
                                            <input
                                                value={rascunho.cliente}
                                                onChange={(e) => setRascunho((a) => ({ ...a, cliente: e.target.value }))}
                                            />
                                        </label>
                                        <label className="nsv-field" style={{ marginBottom: 8 }}>
                                            Marcador
                                            <input
                                                value={rascunho.marcador}
                                                onChange={(e) => setRascunho((a) => ({ ...a, marcador: e.target.value }))}
                                            />
                                        </label>
                                        <div style={{ display: "flex", gap: 8 }}>
                                            <button
                                                type="button"
                                                className="nsv-btn nsv-btn-primary"
                                                onClick={() => { setFiltros(rascunho); setAberto(null); }}
                                            >
                                                aplicar
                                            </button>
                                            <button type="button" className="nsv-btn nsv-btn-ghost" onClick={() => setAberto(null)}>
                                                cancelar
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </div>

                        <div className="nsv-tabs" role="tablist">
                            {STATUS_NFS.map((s) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={aba === s.id}
                                    className={aba === s.id ? "is-active" : ""}
                                    onClick={() => setAba(s.id)}
                                >
                                    <span className="nsv-tab-top">
                                        {s.cor ? <span className="nsv-dot" style={{ background: s.cor }} /> : null}
                                        <span className="nsv-tab-label">{s.nome}</span>
                                    </span>
                                    {contagens[s.id] > 0 ? <em className="nsv-tab-count">{contagemBr(contagens[s.id])}</em> : null}
                                </button>
                            ))}
                        </div>

                        <div className="nsv-table-wrap">
                            {carregando ? (
                                <p className="nsv-loading">Carregando notas…</p>
                            ) : visiveis.length ? (
                                <table className="nsv-table">
                                    <thead>
                                        <tr>
                                            <th className="nsv-col-check">
                                                <input
                                                    type="checkbox"
                                                    className="nsv-check"
                                                    checked={marcados.length > 0 && marcados.length === visiveis.length}
                                                    onChange={toggleTodos}
                                                    aria-label="Selecionar todas"
                                                />
                                            </th>
                                            {COLUNAS_NOTAS_SERVICO.map((c) => (
                                                <th
                                                    key={c.id}
                                                    className={c.id === "valor" ? "nsv-col-valor" : undefined}
                                                >
                                                    {c.label}
                                                </th>
                                            ))}
                                            <th className="nsv-col-acoes">Ações</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visiveis.map((n) => {
                                            const sit = String(n.situacao || "").toUpperCase();
                                            return (
                                                <tr key={n.id} className={marcados.includes(n.id) ? "is-sel" : ""}>
                                                    <td className="nsv-col-check">
                                                        <input
                                                            type="checkbox"
                                                            className="nsv-check"
                                                            checked={marcados.includes(n.id)}
                                                            onChange={() => toggleMarcado(n.id)}
                                                            aria-label={`Selecionar nota ${n.numero || n.id}`}
                                                        />
                                                    </td>
                                                    <td>
                                                        <button type="button" className="nsv-link" onClick={() => irEdit(n.id)}>
                                                            {n.numero || n.id}
                                                        </button>
                                                    </td>
                                                    <td>{n.cliente || "—"}</td>
                                                    <td>{dataBr(n.dataEmissao)}</td>
                                                    <td>{n.competencia || competenciaDe(n.dataEmissao)}</td>
                                                    <td className="nsv-num nsv-col-valor">{moneyPlain(n.valor)}</td>
                                                    <td>
                                                        <span className="nsv-sit">
                                                            {sitCor(sit) ? (
                                                                <span className="nsv-dot" style={{ background: sitCor(sit) }} />
                                                            ) : null}
                                                            {situacaoNfsLabel(n.situacao)}
                                                        </span>
                                                    </td>
                                                    <td className="nsv-col-acoes">
                                                        <div className="nsv-acoes-linha">
                                                            {ACOES_LINHA_NFS.map((a) => (
                                                                <button
                                                                    key={a.id}
                                                                    type="button"
                                                                    className={`nsv-link${a.perigo ? " is-danger" : ""}`}
                                                                    onClick={() => executarAcaoLinha(a.id, n)}
                                                                >
                                                                    {a.nome}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            ) : (
                                <div className="nsv-empty-wrap">
                                    <div className="nsv-empty">
                                        <div className="nsv-empty-copy">
                                            {lista.length === 0 ? (
                                                <>
                                                    <h3>Você não possui nenhum item cadastrado.</h3>
                                                    <p>Para inserir novos registros você pode clicar em incluir nota fiscal.</p>
                                                    <div className="nsv-empty-actions">
                                                        <button type="button" className="nsv-btn nsv-btn-primary" onClick={irAdd}>
                                                            incluir nota fiscal
                                                        </button>
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <h3>Sua pesquisa não retornou resultados.</h3>
                                                    <p>Tente outras opções de pesquisa, situações ou remova os filtros.</p>
                                                    <div className="nsv-empty-actions">
                                                        <button
                                                            type="button"
                                                            className="nsv-btn nsv-btn-primary"
                                                            onClick={() => {
                                                                const el = raiz.current?.querySelector(".nsv-search input");
                                                                el?.focus();
                                                            }}
                                                        >
                                                            alterar pesquisa
                                                        </button>
                                                        <button type="button" className="nsv-link" onClick={limparFiltros}>
                                                            limpar filtros
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                        <div className="nsv-empty-mascot" aria-hidden>
                                            <div className="nsv-empty-cat">
                                                <span className="nsv-empty-ear nsv-empty-ear-l" />
                                                <span className="nsv-empty-ear nsv-empty-ear-r" />
                                                <span className="nsv-empty-face">
                                                    <i /><i />
                                                    <em />
                                                </span>
                                            </div>
                                            <Plug size={36} strokeWidth={1.5} className="nsv-empty-plug" />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <footer className="nsv-ajuda">
                            <p>
                                Ficou com alguma dúvida?{" "}
                                <a
                                    className="nsv-link"
                                    href="https://ajuda.olist.com/"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    Acesse a ajuda do ERP.
                                </a>
                            </p>
                        </footer>
                    </>
                )}
            </div>
        </div>
    );
}
