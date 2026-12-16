import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    Calendar,
    ChevronDown,
    Filter,
    Mail,
    MoreHorizontal,
    Plug,
    Search
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import {
    ACOES_LINHA_COBRANCAS,
    ACOES_MENU_COBRANCAS,
    COLUNAS_COBRANCAS,
    FORMAS_RECEBIMENTO,
    MESES,
    STATUS_COBRANCA,
    nomeMes,
    situacaoCobrancaLabel
} from "../../constants/cobrancas";
import {
    criarCobrancasLote,
    excluirCobranca,
    excluirCobrancasCompetencia,
    listarCobrancas
} from "../../services/cobrancas.service";
import { listarContratosServico } from "../../services/contratosServico.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/cobrancas.css";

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

function contagemBr(n) {
    const v = Number(n || 0);
    return v < 100 ? String(v).padStart(2, "0") : String(v);
}

function competenciaAtual() {
    const d = new Date();
    return { mes: d.getMonth() + 1, ano: d.getFullYear() };
}

function parseHash(hash) {
    const h = String(hash || "").replace(/^#/, "");
    if (!h || h === "list") return { modo: "list" };
    return { modo: "list" };
}

export default function Cobrancas() {
    const navigate = useNavigate();
    const location = useLocation();
    const raiz = useRef(null);
    parseHash(location.hash);

    const hoje = competenciaAtual();
    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [busca, setBusca] = useState("");
    const [buscaFocus, setBuscaFocus] = useState(false);
    const [aba, setAba] = useState("todas");
    const [mes, setMes] = useState(hoje.mes);
    const [ano, setAno] = useState(hoje.ano);
    const [aberto, setAberto] = useState(null);
    const [marcados, setMarcados] = useState([]);
    const [aviso, setAviso] = useState("");
    const [gerando, setGerando] = useState(false);
    const [filtros, setFiltros] = useState({ forma: "", meio: "", gateway: "" });
    const [rascunho, setRascunho] = useState({ forma: "", meio: "", gateway: "" });

    const competencia = `${ano}-${String(mes).padStart(2, "0")}`;

    function toast(texto, warn) {
        setAviso(warn ? `warn:${texto}` : texto);
        window.setTimeout(() => setAviso(""), 3500);
    }

    async function carregar() {
        setCarregando(true);
        try {
            const data = await listarCobrancas({ competencia, limit: 500 });
            setLista(data.itens || []);
        } catch {
            setLista([]);
            toast("Não foi possível carregar cobranças.", true);
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [competencia]);

    useEffect(() => {
        function fechar(e) {
            if (!raiz.current?.contains(e.target)) setAberto(null);
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    const contagens = useMemo(() => {
        const out = {};
        for (const s of STATUS_COBRANCA) {
            if (s.id === "todas") out[s.id] = lista.length;
            else out[s.id] = lista.filter((c) => String(c.situacao || "").toUpperCase() === s.id).length;
        }
        return out;
    }, [lista]);

    const visiveis = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista.filter((c) => {
            const sit = String(c.situacao || "").toUpperCase();
            if (aba !== "todas" && sit !== aba) return false;
            if (filtros.forma && String(c.forma || "") !== filtros.forma) return false;
            if (!termo) return true;
            return [c.cliente, c.contrato, String(c.valor), c.forma, sit].join(" ").toLowerCase().includes(termo);
        });
    }, [lista, busca, aba, filtros]);

    const totalValor = visiveis.reduce((s, c) => s + Number(c.valor || 0), 0);
    const sitCor = (id) => STATUS_COBRANCA.find((s) => s.id === id)?.cor;

    function toggleTodos() {
        if (marcados.length === visiveis.length) setMarcados([]);
        else setMarcados(visiveis.map((c) => c.id));
    }

    function toggleMarcado(id) {
        setMarcados((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
    }

    async function gerarPeriodo() {
        setGerando(true);
        setAberto(null);
        try {
            let contratos = [];
            try {
                const data = await listarContratosServico({ limit: 500 });
                contratos = (data.itens || []).filter((c) => {
                    const sit = String(c.situacao || c.status || "").toUpperCase();
                    return sit === "ATIVO" || sit === "DEMONSTRACAO" || sit === "ISENTO";
                });
            } catch {
                contratos = [];
            }

            if (!contratos.length) {
                toast("Nenhum contrato ativo para gerar cobranças neste período.", true);
                return;
            }

            const diaPadrao = 10;
            const venc = `${competencia}-${String(diaPadrao).padStart(2, "0")}`;
            const lote = contratos.map((ct) => ({
                cliente: ct.cliente || "Cliente",
                clienteId: ct.clienteId || null,
                contrato: ct.descricao || ct.nome || `Contrato ${ct.id}`,
                contratoId: ct.id,
                competencia,
                vencimento: venc,
                valor: ct.valor || 0,
                situacao: "ABERTA",
                forma: "boleto"
            }));

            const res = await criarCobrancasLote(lote);
            await carregar();
            toast(`${res.total} cobrança(s) gerada(s) para ${nomeMes(mes)}/${ano}.`);
        } catch {
            toast("Falha ao gerar cobranças do período.", true);
        } finally {
            setGerando(false);
        }
    }

    function enviarBoletos() {
        setAberto(null);
        if (!visiveis.length) {
            toast("Não há cobranças neste mês para enviar.", true);
            return;
        }
        toast("Envio de boletos — integração bancária em P1.", true);
    }

    function imprimirBoletos() {
        setAberto(null);
        const html = `<table><thead><tr><th>Cliente</th><th>Contrato</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>${
            visiveis.map((c) => `<tr><td>${c.cliente || ""}</td><td>${c.contrato || ""}</td><td>${dataBr(c.vencimento)}</td><td>${moneyPlain(c.valor)}</td></tr>`).join("")
        }</tbody></table>`;
        const janela = window.open("", "_blank");
        if (!janela) return;
        janela.document.write(`<html><head><title>Boletos ${nomeMes(mes)}/${ano}</title><style>body{font:14px sans-serif;padding:24px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left}</style></head><body><h1>Cobranças — ${nomeMes(mes)}/${ano}</h1>${html}</body></html>`);
        janela.document.close();
        janela.print();
    }

    async function executarAcaoMenu(id) {
        setAberto(null);
        if (id === "enviar-boletos" || id === "enviar-boletos-email") {
            enviarBoletos();
            return;
        }
        if (id === "gerar-periodo") {
            await gerarPeriodo();
            return;
        }
        if (id === "imprimir-boletos") {
            imprimirBoletos();
            return;
        }
        if (id === "excluir-faturamento" || id === "excluir-cobrancas") {
            if (!window.confirm(`Excluir cobranças de ${nomeMes(mes)}/${ano}?`)) return;
            try {
                await excluirCobrancasCompetencia(competencia);
                await carregar();
                toast("Cobranças do mês excluídas.");
            } catch {
                toast("Falha ao excluir cobranças.", true);
            }
            return;
        }
        if (id === "gerar-nota") {
            navigate("/notas_servico#add");
            return;
        }
        toast(`“${id}” — fluxo Olist mapeado; backend em P1.`, true);
    }

    async function executarAcaoLinha(acao, item) {
        if (acao === "detalhes") {
            toast(`Cobrança ${item.id}: ${item.cliente} — ${moneyPlain(item.valor)}`);
            return;
        }
        if (acao === "gerar-nota") {
            navigate("/notas_servico#add");
            return;
        }
        if (acao === "imprimir-boleto") {
            const html = `<h1>Boleto</h1><p>${item.cliente}</p><p>${item.contrato}</p><p>Vencimento: ${dataBr(item.vencimento)}</p><p>Valor: ${moneyPlain(item.valor)}</p>`;
            const janela = window.open("", "_blank");
            if (!janela) return;
            janela.document.write(`<html><head><title>Boleto</title></head><body style="font:14px sans-serif;padding:24px">${html}</body></html>`);
            janela.document.close();
            janela.print();
            return;
        }
        if (acao === "excluir") {
            try {
                await excluirCobranca(item.id);
                await carregar();
                toast("Cobrança excluída.");
            } catch {
                toast("Falha ao excluir.", true);
            }
        }
    }

    const avisoTexto = aviso.startsWith("warn:") ? aviso.slice(5) : aviso;
    const avisoWarn = aviso.startsWith("warn:");

    return (
        <div className="cob-page" ref={raiz}>
            <div className="cob-main">
                <div className="cob-topo">
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <span>&gt;</span>
                        <span>serviços</span>
                        <span>&gt;</span>
                        <span>cobranças</span>
                    </nav>
                    <div className="cob-acoes">
                        <button type="button" className="cob-btn cob-btn-send" onClick={enviarBoletos}>
                            <Mail size={15} />
                            enviar boletos do mês
                        </button>
                        <button
                            type="button"
                            className="cob-btn cob-btn-primary"
                            disabled={gerando}
                            onClick={gerarPeriodo}
                        >
                            {gerando ? "gerando…" : "gerar cobranças do período"}
                        </button>
                        <div className="cob-drop">
                            <button
                                type="button"
                                className={`cob-btn cob-btn-ghost${aberto === "mais" ? " is-on" : ""}`}
                                onClick={() => setAberto(aberto === "mais" ? null : "mais")}
                            >
                                mais ações
                                <MoreHorizontal size={16} />
                            </button>
                            {aberto === "mais" ? (
                                <div className="cob-menu">
                                    {ACOES_MENU_COBRANCAS.map((a) => (
                                        <button
                                            key={a.id}
                                            type="button"
                                            className={a.perigo ? "is-danger" : ""}
                                            onClick={() => executarAcaoMenu(a.id)}
                                        >
                                            {a.nome}
                                        </button>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>

                <h2 className="cob-titulo">Cobranças de contratos de serviço</h2>

                {avisoTexto ? <p className={`cob-aviso${avisoWarn ? " is-warn" : ""}`}>{avisoTexto}</p> : null}

                <div className="cob-filtros">
                    <label className={`cob-search${buscaFocus ? " is-focus" : ""}`}>
                        <input
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            onFocus={() => setBuscaFocus(true)}
                            onBlur={() => setBuscaFocus(false)}
                            placeholder="Pesquise por cliente"
                        />
                        <Search size={16} />
                    </label>

                    <div className="cob-drop">
                        <button
                            type="button"
                            className="cob-chip is-active"
                            onClick={() => setAberto(aberto === "mes" ? null : "mes")}
                        >
                            <Calendar size={14} />
                            {nomeMes(mes)}
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "mes" ? (
                            <div className="cob-menu cob-menu-left">
                                <div style={{ padding: "8px 14px", display: "flex", gap: 8, alignItems: "center" }}>
                                    <strong style={{ margin: 0 }}>Ano</strong>
                                    <button type="button" onClick={() => setAno((a) => a - 1)}>‹</button>
                                    <span>{ano}</span>
                                    <button type="button" onClick={() => setAno((a) => a + 1)}>›</button>
                                </div>
                                <hr />
                                {MESES.map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        className={mes === m.id ? "is-sel" : ""}
                                        onClick={() => { setMes(m.id); setAberto(null); }}
                                    >
                                        {m.nome}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <div className="cob-drop">
                        <button
                            type="button"
                            className={`cob-chip${filtros.forma || filtros.meio || filtros.gateway ? " is-active" : ""}`}
                            onClick={() => {
                                setRascunho(filtros);
                                setAberto(aberto === "filtros" ? null : "filtros");
                            }}
                        >
                            <Filter size={14} />
                            filtros
                        </button>
                        {aberto === "filtros" ? (
                            <div className="cob-menu" style={{ minWidth: 280, padding: 12 }}>
                                <strong>Filtros</strong>
                                <label className="cob-field" style={{ marginBottom: 8 }}>
                                    Forma de recebimento
                                    <select
                                        value={rascunho.forma}
                                        onChange={(e) => setRascunho((a) => ({ ...a, forma: e.target.value }))}
                                    >
                                        {FORMAS_RECEBIMENTO.map((f) => (
                                            <option key={f.id || "todas"} value={f.id}>{f.nome}</option>
                                        ))}
                                    </select>
                                </label>
                                <label className="cob-field" style={{ marginBottom: 8 }}>
                                    Meio
                                    <input
                                        value={rascunho.meio}
                                        onChange={(e) => setRascunho((a) => ({ ...a, meio: e.target.value }))}
                                        placeholder="Opcional"
                                    />
                                </label>
                                <label className="cob-field" style={{ marginBottom: 8 }}>
                                    Gateway / Banco
                                    <input
                                        value={rascunho.gateway}
                                        onChange={(e) => setRascunho((a) => ({ ...a, gateway: e.target.value }))}
                                        placeholder="Opcional"
                                    />
                                </label>
                                <div style={{ display: "flex", gap: 8 }}>
                                    <button
                                        type="button"
                                        className="cob-btn cob-btn-primary"
                                        onClick={() => { setFiltros(rascunho); setAberto(null); }}
                                    >
                                        aplicar
                                    </button>
                                    <button
                                        type="button"
                                        className="cob-btn cob-btn-ghost"
                                        onClick={() => setAberto(null)}
                                    >
                                        cancelar
                                    </button>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                {lista.length > 0 ? (
                    <div className="cob-tabs" role="tablist">
                        {STATUS_COBRANCA.map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                role="tab"
                                aria-selected={aba === s.id}
                                className={aba === s.id ? "is-active" : ""}
                                onClick={() => setAba(s.id)}
                            >
                                <span className="cob-tab-top">
                                    {s.cor ? <span className="cob-dot" style={{ background: s.cor }} /> : null}
                                    <span className="cob-tab-label">{s.nome}</span>
                                </span>
                                {contagens[s.id] > 0 ? <em className="cob-tab-count">{contagemBr(contagens[s.id])}</em> : null}
                            </button>
                        ))}
                    </div>
                ) : null}

                <div className="cob-table-wrap">
                    {carregando ? (
                        <p className="cob-loading">Carregando cobranças…</p>
                    ) : visiveis.length ? (
                        <table className="cob-table">
                            <thead>
                                <tr>
                                    <th className="cob-col-check">
                                        <input
                                            type="checkbox"
                                            className="cob-check"
                                            checked={marcados.length > 0 && marcados.length === visiveis.length}
                                            onChange={toggleTodos}
                                            aria-label="Selecionar todas"
                                        />
                                    </th>
                                    {COLUNAS_COBRANCAS.map((c) => (
                                        <th
                                            key={c.id}
                                            className={c.id === "valor" ? "cob-col-valor" : undefined}
                                        >
                                            {c.label}
                                        </th>
                                    ))}
                                    <th className="cob-col-acoes">Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visiveis.map((c) => {
                                    const sit = String(c.situacao || "").toUpperCase();
                                    return (
                                        <tr key={c.id} className={marcados.includes(c.id) ? "is-sel" : ""}>
                                            <td className="cob-col-check">
                                                <input
                                                    type="checkbox"
                                                    className="cob-check"
                                                    checked={marcados.includes(c.id)}
                                                    onChange={() => toggleMarcado(c.id)}
                                                />
                                            </td>
                                            <td>{c.cliente || "—"}</td>
                                            <td>{c.contrato || "—"}</td>
                                            <td>{dataBr(c.vencimento)}</td>
                                            <td className="cob-num cob-col-valor">{moneyPlain(c.valor)}</td>
                                            <td>
                                                <span className="cob-sit">
                                                    {sitCor(sit) ? (
                                                        <span className="cob-dot" style={{ background: sitCor(sit) }} />
                                                    ) : null}
                                                    {situacaoCobrancaLabel(c.situacao)}
                                                </span>
                                            </td>
                                            <td>{c.forma || "—"}</td>
                                            <td className="cob-col-acoes">
                                                <div className="cob-acoes-linha">
                                                    {ACOES_LINHA_COBRANCAS.map((a) => (
                                                        <button
                                                            key={a.id}
                                                            type="button"
                                                            className={`cob-link${a.perigo ? " is-danger" : ""}`}
                                                            onClick={() => executarAcaoLinha(a.id, c)}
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
                        <div className="cob-empty-wrap">
                            <div className="cob-empty">
                                <div className="cob-empty-copy">
                                    {lista.length === 0 ? (
                                        <>
                                            <h3>Sem cobranças geradas para o mês.</h3>
                                            <p>Para gerar as cobranças você pode clicar em gerar cobranças do período.</p>
                                            <button
                                                type="button"
                                                className="cob-btn cob-btn-primary"
                                                disabled={gerando}
                                                onClick={gerarPeriodo}
                                            >
                                                {gerando ? "gerando…" : "gerar cobranças do período"}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <h3>Sua pesquisa não retornou resultados.</h3>
                                            <p>Tente outras opções de pesquisa, situações ou remova os filtros.</p>
                                            <button
                                                type="button"
                                                className="cob-btn cob-btn-primary"
                                                onClick={() => {
                                                    setBusca("");
                                                    setAba("todas");
                                                    setFiltros({ forma: "", meio: "", gateway: "" });
                                                    setAberto(null);
                                                }}
                                            >
                                                limpar filtros
                                            </button>
                                        </>
                                    )}
                                </div>
                                <div className="cob-empty-mascot" aria-hidden>
                                    <div className="cob-empty-cat">
                                        <span className="cob-empty-ear cob-empty-ear-l" />
                                        <span className="cob-empty-ear cob-empty-ear-r" />
                                        <span className="cob-empty-body">
                                            <span className="cob-empty-face">
                                                <i /><i />
                                                <em />
                                            </span>
                                            <span className="cob-empty-belly" />
                                        </span>
                                    </div>
                                    <Plug size={34} strokeWidth={1.5} className="cob-empty-plug" />
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {visiveis.length ? (
                    <div className="cob-rodape">
                        <span>
                            <small>quantidade</small>
                            <strong>{visiveis.length}</strong>
                        </span>
                        <span>
                            <small>valor total (R$)</small>
                            <strong>{moneyPlain(totalValor)}</strong>
                        </span>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
