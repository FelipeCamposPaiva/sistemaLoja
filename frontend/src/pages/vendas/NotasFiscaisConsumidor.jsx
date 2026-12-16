import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    CalendarDays,
    ChevronDown,
    ExternalLink,
    Filter,
    Search,
    X
} from "lucide-react";

import { ESTADOS } from "../../constants/contatos";
import {
    ABAS_NFCE,
    MESES,
    formatarDataNfce,
    formatarMoedaNfce,
    mesAtual,
    notaNoPeriodo,
    sinalValido
} from "../../constants/notasConsumidor";
import ROTAS from "../../constants/rotas";
import { detalharNotaFiscal, listarNotasFiscais } from "../../services/notasFiscais.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/produtos.css";
import "../../styles/pages/notas-entrada.css";
import "../../styles/pages/notas-consumidor.css";

const FILTROS_VAZIOS = { uf: "", marcador: "" };

function imprimirDanfe(notas) {
    if (!notas.length) {
        return false;
    }
    const linhas = notas.map((n) => `
        <tr>
            <td>${n.numero}</td>
            <td>${formatarDataNfce(n.dataEmissao)}</td>
            <td>${n.cliente}</td>
            <td>${n.uf}</td>
            <td>${formatarMoedaNfce(n.valor)}</td>
        </tr>
    `).join("");
    const janela = window.open("", "_blank");
    if (!janela) {
        return false;
    }
    janela.document.write(`
        <html><head><title>DANFE NFC-e</title>
        <style>body{font:14px sans-serif;padding:24px} table{width:100%;border-collapse:collapse} th,td{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left}</style>
        </head><body>
        <h1>DANFE NFC-e</h1>
        <table><thead><tr><th>Nº</th><th>Emissão</th><th>Cliente</th><th>UF</th><th>Valor</th></tr></thead>
        <tbody>${linhas}</tbody></table>
        </body></html>
    `);
    janela.document.close();
    janela.focus();
    janela.print();
    return true;
}

function exportarCsv(lista) {
    const linhas = [["Nº", "Data emissão", "Cliente", "Nome fantasia", "UF", "Valor", "Situação", "Marcadores"].join(";")];
    lista.forEach((n) => {
        linhas.push([
            n.numero,
            formatarDataNfce(n.dataEmissao),
            n.cliente,
            n.fantasia || "",
            n.uf,
            formatarMoedaNfce(n.valor),
            n.status,
            (n.marcadores || []).join(", ")
        ].map((v) => `"${String(v).replaceAll("\"", "\"\"")}"`).join(";"));
    });
    const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "notas-fiscais-consumidor.csv";
    a.click();
    URL.revokeObjectURL(url);
}

function Selos({ nota }) {
    return (
        <div className="nfc-ints">
            {nota.venda ? <span className="nfe-int" title="Venda" style={{ background: "#16a34a" }}>V</span> : null}
            {nota.estoque ? <span className="nfe-int" title="Estoque" style={{ background: "#16a34a" }}>E</span> : null}
            {nota.contas ? <span className="nfe-int" title="Contas" style={{ background: "#16a34a" }}>C</span> : null}
            {nota.erro ? <span className="nfc-erro" title="Falha na autorização">ERRO</span> : null}
            <span className={`nfc-sinal is-${sinalValido(nota.sinal)}`} title="Situação na SEFAZ" />
        </div>
    );
}

export default function NotasFiscaisConsumidor() {
    const navigate = useNavigate();
    const { hash } = useLocation();
    const [lista, setLista] = useState([]);
    const [totalRemoto, setTotalRemoto] = useState(0);
    const [carregando, setCarregando] = useState(true);
    const [busca, setBusca] = useState("");
    const [aba, setAba] = useState("emitida");
    const [periodo, setPeriodo] = useState(null);
    const [periodoPronto, setPeriodoPronto] = useState(false);
    const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
    const [rascunho, setRascunho] = useState(FILTROS_VAZIOS);
    const [marcados, setMarcados] = useState([]);
    const [aberto, setAberto] = useState(null);
    const [menuLinha, setMenuLinha] = useState(null);
    const [ordem, setOrdem] = useState({ campo: "numero", dir: "desc" });
    const [aviso, setAviso] = useState("");
    const [detalhe, setDetalhe] = useState(null);
    const [form, setForm] = useState(null);

    useEffect(() => {
        let vivo = true;
        setCarregando(true);
        const timer = setTimeout(() => {
            listarNotasFiscais({
                modelo: "65",
                ano: periodo?.ano,
                mes: periodo && periodo.modo !== "todos" ? periodo.mes + 1 : undefined,
                q: busca.trim(),
                limit: 2000
            }).then((data) => {
                if (!vivo) {
                    return;
                }
                setLista(data.itens.map((n) => ({
                    ...n,
                    numero: String(n.numero || "").padStart(6, "0"),
                    fantasia: n.fantasia || "",
                    venda: n.venda !== false,
                    estoque: Boolean(n.estoque),
                    contas: Boolean(n.contas),
                    sinal: n.sinal || "verde",
                    marcadores: Array.isArray(n.marcadores) ? n.marcadores : []
                })));
                setTotalRemoto(data.total);
                if (!periodoPronto) {
                    if (data.ultimo) {
                        setPeriodo({ ...data.ultimo, modo: "mes" });
                    } else {
                        setPeriodo({ ...mesAtual(), modo: "mes" });
                    }
                    setPeriodoPronto(true);
                }
            }).catch(() => {
                if (vivo) {
                    setAviso("Não foi possível carregar as NFC-e.");
                }
            }).finally(() => {
                if (vivo) {
                    setCarregando(false);
                }
            });
        }, periodoPronto ? 250 : 0);
        return () => {
            vivo = false;
            clearTimeout(timer);
        };
    }, [periodo, busca, periodoPronto]);

    useEffect(() => {
        if (hash === "#add" || hash === "#/add") {
            abrirIncluir(false);
        }
    }, [hash]);

    useEffect(() => {
        function fechar(ev) {
            if (ev.target.closest(".ctt-drop, .ctt-row-menu, .nfc-drawer")) {
                return;
            }
            setAberto(null);
            setMenuLinha(null);
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    const base = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista.filter((n) => {
            if (!notaNoPeriodo(n.dataEmissao, periodo)) {
                return false;
            }
            if (filtros.uf && n.uf !== filtros.uf) {
                return false;
            }
            if (filtros.marcador && !(n.marcadores || []).some((tag) => tag.toLowerCase().includes(filtros.marcador.toLowerCase()))) {
                return false;
            }
            if (!termo) {
                return true;
            }
            return [n.numero, n.cliente, n.fantasia, n.uf, ...(n.marcadores || [])].join(" ").toLowerCase().includes(termo);
        });
    }, [lista, busca, periodo, filtros]);

    const contagens = useMemo(() => ({
        todas: base.length,
        pendente: base.filter((n) => n.status === "pendente").length,
        emitida: base.filter((n) => n.status === "emitida").length,
        cancelada: base.filter((n) => n.status === "cancelada").length
    }), [base]);

    const visiveis = useMemo(() => {
        const itens = aba === "todas" ? base : base.filter((n) => n.status === aba);
        const fator = ordem.dir === "asc" ? 1 : -1;
        return [...itens].sort((a, b) => {
            if (ordem.campo === "valor") {
                return (Number(a.valor) - Number(b.valor)) * fator;
            }
            if (ordem.campo === "data") {
                return String(a.dataEmissao).localeCompare(String(b.dataEmissao)) * fator;
            }
            return String(a[ordem.campo] || "").localeCompare(String(b[ordem.campo] || ""), "pt-BR", { numeric: true }) * fator;
        });
    }, [base, aba, ordem]);

    const total = visiveis.reduce((soma, n) => soma + Number(n.valor || 0), 0);
    const todosMarcados = visiveis.length > 0 && visiveis.every((n) => marcados.includes(n.id));

    function ordenar(campo) {
        setOrdem((atual) => (
            atual.campo === campo
                ? { campo, dir: atual.dir === "asc" ? "desc" : "asc" }
                : { campo, dir: "asc" }
        ));
    }

    function toggleMarca(id) {
        setMarcados((atual) => (atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]));
    }

    function marcarPagina() {
        if (todosMarcados) {
            const ids = new Set(visiveis.map((n) => n.id));
            setMarcados((atual) => atual.filter((id) => !ids.has(id)));
            return;
        }
        setMarcados((atual) => [...new Set([...atual, ...visiveis.map((n) => n.id)])]);
    }

    function limparFiltros() {
        setBusca("");
        setPeriodo(periodoPronto ? { ...mesAtual(), modo: "mes" } : null);
        setFiltros(FILTROS_VAZIOS);
        setRascunho(FILTROS_VAZIOS);
        setAba("emitida");
        setAberto(null);
    }

    function sefazPendente(msg) {
        setAberto(null);
        setMenuLinha(null);
        setAviso(msg || "Emissão/cancelamento SEFAZ ainda pendente — histórico NFC-e é somente leitura.");
    }

    function abrirIncluir(navegar = true) {
        setAberto(null);
        setDetalhe(null);
        setForm({
            cliente: "Consumidor final",
            fantasia: "",
            uf: "RJ",
            valor: "",
            marcador: "1ª venda"
        });
        if (navegar && hash !== "#add" && hash !== "#/add") {
            navigate({ pathname: "/notas_fiscais_consumidor", hash: "add" });
        }
    }

    function fecharIncluir() {
        setForm(null);
        if (hash === "#add" || hash === "#/add") {
            navigate(ROTAS.NOTAS_FISCAIS_CONSUMIDOR, { replace: true });
        }
    }

    function salvarNota() {
        fecharIncluir();
        sefazPendente("Inclusão de NFC-e aguarda biblioteca SEFAZ — use o histórico já migrado.");
    }

    function autorizar() {
        sefazPendente("Autorização SEFAZ ainda não disponível. As NFC-e migradas já estão autorizadas no histórico.");
    }

    function cancelar() {
        sefazPendente("Cancelamento SEFAZ ainda não disponível.");
    }

    function cancelarVarias() {
        sefazPendente("Cancelamento SEFAZ ainda não disponível.");
    }

    function excluir() {
        sefazPendente("Exclusão de NFC-e migrada não é permitida.");
    }

    function selecionadas() {
        const ids = new Set(marcados);
        return visiveis.filter((n) => ids.has(n.id));
    }

    const rotuloMes = !periodo || periodo.modo === "todos" ? "Todos" : MESES[periodo.mes];
    const avisoWarn = aviso.startsWith("Não") || aviso.includes("pendente") || aviso.includes("não");

    useEffect(() => {
        if (!detalhe?.id || Array.isArray(detalhe.itens)) {
            return;
        }
        let vivo = true;
        detalharNotaFiscal(detalhe.id).then((data) => {
            if (vivo && data?.encontrada) {
                setDetalhe((atual) => (atual && String(atual.id) === String(data.id) ? { ...atual, ...data } : atual));
            }
        }).catch(() => {});
        return () => {
            vivo = false;
        };
    }, [detalhe?.id]);

    return (
        <div className={`nfc-page nfe-page${form || detalhe ? " has-drawer" : ""}`}>
            <div className="nfe-main">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>início</Link>
                <span>›</span>
                <Link to="/dashboard#/vendas">vendas</Link>
                <span>›</span>
                <span>notas fiscais consumidor</span>
            </nav>

            <header className="nfc-head">
                <h1>Notas Fiscais para Consumidor</h1>
                <div className="nfc-acoes">
                    <button type="button" className="nfc-texto" onClick={() => autorizar(marcados.length ? selecionadas() : visiveis)}>
                        autorizar pendentes
                    </button>
                    <div className="ctt-drop">
                        <button type="button" className={`prd-btn${aberto === "danfe" ? " is-on" : ""}`} onClick={() => setAberto(aberto === "danfe" ? null : "danfe")}>
                            imprimir DANFEs
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "danfe" ? (
                            <div className="ctt-menu">
                                <button type="button" onClick={() => { imprimirDanfe(selecionadas()); setAberto(null); }}>imprimir selecionadas</button>
                                <button type="button" onClick={() => { imprimirDanfe(visiveis.filter((n) => n.status === "emitida")); setAberto(null); }}>imprimir autorizadas</button>
                            </div>
                        ) : null}
                    </div>
                    <button type="button" className="prd-btn prd-btn-primary" onClick={() => abrirIncluir()}>
                        incluir nota consumidor
                    </button>
                    <div className="ctt-drop">
                        <button type="button" className={`prd-btn${aberto === "mais" ? " is-on" : ""}`} onClick={() => setAberto(aberto === "mais" ? null : "mais")}>
                            mais ações
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "mais" ? (
                            <div className="ctt-menu">
                                <button type="button" onClick={() => { exportarCsv(visiveis); setAberto(null); }}>exportar para planilha</button>
                                <button type="button" onClick={() => { imprimirDanfe(visiveis); setAberto(null); }}>imprimir relatório</button>
                                <button type="button" onClick={() => cancelarVarias(selecionadas())}>cancelar selecionadas</button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </header>

            {aviso ? <p className={`nfe-aviso${avisoWarn ? " is-warn" : ""}`}>{aviso}</p> : null}

            <div className="fer-filtros">
                <label className="nfc-busca">
                    <input
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Pesquisa"
                        aria-label="Pesquisa"
                    />
                    <Search size={16} />
                </label>

                <div className="ctt-drop">
                    <button type="button" className="fer-chip is-active" onClick={() => setAberto(aberto === "mes" ? null : "mes")}>
                        <CalendarDays size={14} />
                        {rotuloMes}
                        <ChevronDown size={14} />
                    </button>
                    {aberto === "mes" ? (
                        <div className="ctt-menu">
                            <button type="button" className={!periodo || periodo.modo === "todos" ? "is-sel" : ""} onClick={() => { setPeriodo({ ...(periodo || mesAtual()), modo: "todos" }); setAberto(null); }}>
                                Todos
                            </button>
                            {MESES.map((nome, indice) => (
                                <button
                                    key={nome}
                                    type="button"
                                    className={periodo?.modo === "mes" && periodo.mes === indice ? "is-sel" : ""}
                                    onClick={() => { setPeriodo({ modo: "mes", mes: indice, ano: periodo?.ano || new Date().getFullYear() }); setAberto(null); }}
                                >
                                    {nome}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </div>

                <div className="ctt-drop">
                    <button
                        type="button"
                        className={`fer-chip${filtros.uf || filtros.marcador ? " is-active" : ""}`}
                        onClick={() => {
                            setRascunho(filtros);
                            setAberto(aberto === "filtros" ? null : "filtros");
                        }}
                    >
                        <Filter size={14} />
                        filtros
                    </button>
                    {aberto === "filtros" ? (
                        <div className="ctt-menu ctt-menu-form">
                            <strong>Filtros</strong>
                            <label>
                                Estado
                                <select value={rascunho.uf} onChange={(e) => setRascunho((a) => ({ ...a, uf: e.target.value }))}>
                                    <option value="">Todos</option>
                                    {ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                                </select>
                            </label>
                            <label>
                                Marcador
                                <input value={rascunho.marcador} onChange={(e) => setRascunho((a) => ({ ...a, marcador: e.target.value }))} />
                            </label>
                            <div className="ctt-menu-acoes">
                                <button type="button" className="idx-pill int-add" onClick={() => { setFiltros(rascunho); setAberto(null); }}>aplicar</button>
                                <button type="button" className="ctt-ghost" onClick={() => setAberto(null)}>cancelar</button>
                            </div>
                        </div>
                    ) : null}
                </div>

                <button type="button" className="idx-text" onClick={limparFiltros}>limpar filtros</button>
            </div>

            <div className="nfc-tabs" role="tablist">
                {ABAS_NFCE.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={aba === item.id}
                        className={aba === item.id ? "is-active" : ""}
                        onClick={() => setAba(item.id)}
                    >
                        {item.nome}
                        <em>{contagens[item.id] || 0}</em>
                    </button>
                ))}
            </div>

            <table className="fer-table nfc-table">
                <thead>
                    <tr>
                        <th className="ctt-check">
                            <input type="checkbox" checked={todosMarcados} onChange={marcarPagina} aria-label="Selecionar página" />
                        </th>
                        <th><button type="button" onClick={() => ordenar("numero")}>Nº <ChevronDown size={12} /></button></th>
                        <th><button type="button" onClick={() => ordenar("data")}>Data emissão <ChevronDown size={12} /></button></th>
                        <th><button type="button" onClick={() => ordenar("cliente")}>Cliente <ChevronDown size={12} /></button></th>
                        <th>Nome fantasia</th>
                        <th><button type="button" onClick={() => ordenar("uf")}>UF <ChevronDown size={12} /></button></th>
                        <th><button type="button" onClick={() => ordenar("valor")}>Valor <ChevronDown size={12} /></button></th>
                        <th>Marcadores</th>
                        <th>Integrações</th>
                        <th />
                    </tr>
                </thead>
                <tbody>
                    {visiveis.length ? visiveis.map((n) => (
                        <tr key={n.id} className={marcados.includes(n.id) ? "is-sel" : ""}>
                            <td className="ctt-check">
                                <input
                                    type="checkbox"
                                    checked={marcados.includes(n.id)}
                                    onChange={() => toggleMarca(n.id)}
                                    aria-label={`Selecionar ${n.numero}`}
                                />
                            </td>
                            <td>
                                <button type="button" className="nfc-num" onClick={() => { setDetalhe(n); setForm(null); }}>{n.numero}</button>
                            </td>
                            <td>{formatarDataNfce(n.dataEmissao)}</td>
                            <td>
                                <span className="nfc-cli">
                                    {n.cliente}
                                    <Link to={`/contatos?q=${encodeURIComponent(n.cliente)}`} aria-label={`Abrir contato ${n.cliente}`}>
                                        <ExternalLink size={13} />
                                    </Link>
                                </span>
                            </td>
                            <td>{n.fantasia || ""}</td>
                            <td>{n.uf}</td>
                            <td>{formatarMoedaNfce(n.valor)}</td>
                            <td>
                                <div className="nfe-tags">
                                    {(n.marcadores || []).map((tag) => <span key={tag} className="nfe-tag">{tag}</span>)}
                                </div>
                            </td>
                            <td><Selos nota={n} /></td>
                            <td className="ctt-row-menu">
                                <button type="button" aria-label="Ações" onClick={() => setMenuLinha(menuLinha === n.id ? null : n.id)}>
                                    <ChevronDown size={16} />
                                </button>
                                {menuLinha === n.id ? (
                                    <div className="ctt-menu is-row is-right">
                                        <button type="button" onClick={() => { setDetalhe(n); setMenuLinha(null); }}>visualizar</button>
                                        {n.status === "pendente" ? <button type="button" onClick={() => autorizar([n])}>autorizar</button> : null}
                                        <button type="button" onClick={() => { imprimirDanfe([n]); setMenuLinha(null); }}>imprimir DANFE</button>
                                        {n.status !== "cancelada" ? <button type="button" onClick={() => cancelar(n)}>cancelar</button> : null}
                                        <button type="button" onClick={() => excluir(n)}>excluir</button>
                                    </div>
                                ) : null}
                            </td>
                        </tr>
                    )) : (
                        <tr>
                            <td colSpan={10} className="ctt-vazio">Nenhuma nota fiscal de consumidor encontrada.</td>
                        </tr>
                    )}
                </tbody>
            </table>

            <div className="nfe-foot">
                <span><strong>{visiveis.length}</strong> {carregando ? "carregando" : totalRemoto > lista.length ? `de ${totalRemoto} no período` : "quantidade"}</span>
                <span><strong>{formatarMoedaNfce(total)}</strong> valor total (R$)</span>
            </div>
            </div>

            {form ? (
                <aside className="nfe-drawer nfc-drawer" aria-label="Incluir nota consumidor">
                    <header>
                        <h3>Incluir nota consumidor</h3>
                        <button type="button" className="idx-text" onClick={fecharIncluir}><X size={16} /></button>
                    </header>
                    <label>
                        Cliente
                        <input value={form.cliente} onChange={(e) => setForm((a) => ({ ...a, cliente: e.target.value }))} />
                    </label>
                    <label>
                        Nome fantasia
                        <input value={form.fantasia} onChange={(e) => setForm((a) => ({ ...a, fantasia: e.target.value }))} />
                    </label>
                    <label>
                        UF
                        <select value={form.uf} onChange={(e) => setForm((a) => ({ ...a, uf: e.target.value }))}>
                            {ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                        </select>
                    </label>
                    <label>
                        Valor
                        <input inputMode="decimal" value={form.valor} onChange={(e) => setForm((a) => ({ ...a, valor: e.target.value }))} placeholder="0,00" />
                    </label>
                    <label>
                        Marcador
                        <input value={form.marcador} onChange={(e) => setForm((a) => ({ ...a, marcador: e.target.value }))} />
                    </label>
                    <div className="nfe-drawer-foot">
                        <button type="button" className="ctt-ghost" onClick={fecharIncluir}>cancelar</button>
                        <button type="button" className="prd-btn prd-btn-primary" onClick={salvarNota}>salvar</button>
                    </div>
                </aside>
            ) : null}

            {detalhe && !form ? (
                <aside className="nfe-drawer nfc-drawer" aria-label={`NFC-e ${detalhe.numero}`}>
                    <header>
                        <h3>NFC-e {detalhe.numero}</h3>
                        <button type="button" className="idx-text" onClick={() => setDetalhe(null)}><X size={16} /></button>
                    </header>
                    <p><span className={`nfc-sit is-${detalhe.status}`}>{detalhe.status}</span></p>
                    <p>{detalhe.cliente}{detalhe.fantasia ? ` · ${detalhe.fantasia}` : ""}</p>
                    <p>{formatarDataNfce(detalhe.dataEmissao)} · {detalhe.uf} · {formatarMoedaNfce(detalhe.valor)}</p>
                    <Selos nota={detalhe} />
                    <div className="nfe-drawer-foot">
                        {detalhe.status === "pendente" ? (
                            <button type="button" className="prd-btn prd-btn-primary" onClick={() => { autorizar([detalhe]); setDetalhe(null); }}>autorizar</button>
                        ) : null}
                        <button type="button" className="prd-btn" onClick={() => imprimirDanfe([detalhe])}>imprimir DANFE</button>
                    </div>
                </aside>
            ) : null}
        </div>
    );
}
