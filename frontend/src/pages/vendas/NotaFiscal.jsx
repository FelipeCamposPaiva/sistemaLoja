import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronDown, Filter, MoreHorizontal, Search, SlidersHorizontal, X } from "lucide-react";

import { ESTADOS, lerContatos } from "../../constants/contatos";
import { rotaContato } from "../../constants/rotas";
import {
    CAMPOS_DATA_NF,
    INTEGRACOES_NF,
    MESES_NF,
    STATUS_NF,
    UF_EMPRESA,
    dentroDoMes,
    formatarData,
    formatarMoeda,
    mesAtual,
    proximoNumeroNf
} from "../../constants/notasFiscais";

import { detalharNotaFiscal, listarNotasFiscais } from "../../services/notasFiscais.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/produtos.css";
import "../../styles/pages/notas-entrada.css";
import "../../styles/pages/notas-fiscais.css";

const COLUNAS = [
    { id: "numero", label: "Nº" },
    { id: "data", label: "Data emissão" },
    { id: "cliente", label: "Cliente" },
    { id: "uf", label: "UF" },
    { id: "valor", label: "Valor" },
    { id: "marcadores", label: "Marcadores" },
    { id: "integracoes", label: "Integrações" }
];

function hojeIso() {
    return new Date().toISOString().slice(0, 10);
}

function contatoDoNome(nome) {
    const alvo = String(nome || "").trim().toLowerCase();
    if (!alvo) {
        return null;
    }
    return lerContatos().find((item) => String(item.nome || "").trim().toLowerCase() === alvo) || null;
}

function exportarCsv(lista) {
    const linhas = [["Nº", "Data emissão", "Cliente", "UF", "Valor", "Situação"].join(";")];
    lista.forEach((n) => {
        linhas.push([n.numero, formatarData(n.dataEmissao), n.cliente, n.uf || "", formatarMoeda(n.valor), n.status]
            .map((v) => `"${String(v).replaceAll("\"", "\"\"")}"`)
            .join(";"));
    });
    const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "notas-fiscais.csv";
    a.click();
    URL.revokeObjectURL(url);
}

function imprimirDanfes(lista) {
    const emitidas = lista.filter((n) => n.status === "emitida");
    if (!emitidas.length) {
        return false;
    }
    const linhas = emitidas.map((n) => `
        <section style="page-break-after:always;margin-bottom:24px">
            <h2>DANFE — NF-e ${n.numero}</h2>
            <p>Série ${n.serie || "1"} · emissão ${formatarData(n.dataEmissao)}</p>
            <p>Destinatário: ${n.cliente}${n.uf ? ` · ${n.uf}` : ""}</p>
            <p>Valor: R$ ${formatarMoeda(n.valor)}</p>
        </section>
    `).join("");
    const janela = window.open("", "_blank");
    if (!janela) {
        return false;
    }
    janela.document.write(`<html><head><title>DANFE</title><style>body{font:14px sans-serif;padding:24px}</style></head><body>${linhas}</body></html>`);
    janela.document.close();
    janela.print();
    return true;
}

export default function NotaFiscal() {
    const navigate = useNavigate();
    const { hash } = useLocation();
    const [params] = useSearchParams();
    const raiz = useRef(null);
    const [lista, setLista] = useState([]);
    const [totalRemoto, setTotalRemoto] = useState(0);
    const [carregando, setCarregando] = useState(true);
    const [detalhe, setDetalhe] = useState(null);
    const [busca, setBusca] = useState("");
    const [aba, setAba] = useState("emitida");
    const [periodo, setPeriodo] = useState(null);
    const [periodoPronto, setPeriodoPronto] = useState(false);
    const [campoData, setCampoData] = useState("emissao");
    const [clienteFiltro, setClienteFiltro] = useState("");
    const [filtros, setFiltros] = useState({ uf: "", marcador: "", erro: false });
    const [rascunho, setRascunho] = useState({ uf: "", marcador: "", erro: false });
    const [marcados, setMarcados] = useState([]);
    const [aberto, setAberto] = useState(null);
    const [menuLinha, setMenuLinha] = useState(null);
    const [aviso, setAviso] = useState("");
    const [colunas, setColunas] = useState(COLUNAS.map((c) => c.id));
    const [rascunhoColunas, setRascunhoColunas] = useState(COLUNAS.map((c) => c.id));
    const [form, setForm] = useState({ cliente: "", uf: UF_EMPRESA, valor: "", dataEmissao: hojeIso(), primeira: true });

    const incluindo = hash === "#add" || hash === "#/add";
    const viewId = hash.startsWith("#/view/") ? decodeURIComponent(hash.slice("#/view/".length)) : "";
    const notaLista = viewId ? lista.find((n) => String(n.id) === String(viewId)) : null;
    const notaAberta = notaLista && detalhe && String(detalhe.id) === String(viewId)
        ? { ...notaLista, ...detalhe }
        : notaLista;

    useEffect(() => {
        let vivo = true;
        setCarregando(true);
        const timer = setTimeout(() => {
            listarNotasFiscais({
                modelo: "55",
                ano: periodo?.ano,
                mes: periodo ? periodo.mes + 1 : undefined,
                q: busca.trim(),
                limit: 2000
            }).then((data) => {
                if (!vivo) {
                    return;
                }
                setLista(data.itens);
                setTotalRemoto(data.total);
                if (!periodoPronto) {
                    if (data.ultimo) {
                        setPeriodo(data.ultimo);
                    }
                    setPeriodoPronto(true);
                }
            }).catch(() => {
                if (vivo) {
                    setAviso("warn:Não foi possível carregar as notas fiscais.");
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
        if (!viewId) {
            setDetalhe(null);
            return;
        }
        let vivo = true;
        detalharNotaFiscal(viewId).then((data) => {
            if (vivo && data?.encontrada) {
                setDetalhe(data);
            }
        }).catch(() => {});
        return () => {
            vivo = false;
        };
    }, [viewId]);

    useEffect(() => {
        const id = params.get("contato");
        if (!id) {
            return;
        }
        const contato = lerContatos().find((item) => String(item.id) === String(id));
        if (contato?.nome) {
            setBusca(contato.nome);
            setClienteFiltro(contato.nome);
            setPeriodo(null);
            setAba("todas");
        }
    }, [params]);

    useEffect(() => {
        function fechar(ev) {
            if (raiz.current && !raiz.current.contains(ev.target)) {
                setAberto(null);
                setMenuLinha(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    function ir(ancora) {
        navigate({ pathname: "/notas_fiscais", search: params.toString() ? `?${params.toString()}` : "", hash: ancora });
    }

    const clientes = useMemo(() => {
        const nomes = new Set(lista.map((n) => n.cliente).filter(Boolean));
        return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"));
    }, [lista]);

    const base = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista.filter((n) => {
            const data = campoData === "autorizacao" ? n.dataAutorizacao : n.dataEmissao;
            if (!dentroDoMes(data, periodo)) {
                return false;
            }
            if (clienteFiltro && n.cliente !== clienteFiltro) {
                return false;
            }
            if (filtros.uf && n.uf !== filtros.uf) {
                return false;
            }
            if (filtros.marcador && !(n.marcadores || []).some((tag) => tag.toLowerCase().includes(filtros.marcador.toLowerCase()))) {
                return false;
            }
            if (filtros.erro && !n.erro) {
                return false;
            }
            if (!termo) {
                return true;
            }
            return [n.numero, n.cliente, n.uf].join(" ").toLowerCase().includes(termo);
        });
    }, [lista, busca, periodo, campoData, clienteFiltro, filtros]);

    const contagens = useMemo(() => {
        const total = { todas: base.length, pendente: 0, emitida: 0, cancelada: 0 };
        base.forEach((n) => {
            if (total[n.status] !== undefined) {
                total[n.status] += 1;
            }
        });
        return total;
    }, [base]);

    const visiveis = useMemo(() => {
        const listaAba = aba === "todas" ? base : base.filter((n) => n.status === aba);
        return [...listaAba].sort((a, b) => String(b.numero).localeCompare(String(a.numero)));
    }, [base, aba]);

    const total = visiveis.reduce((soma, n) => soma + Number(n.valor || 0), 0);
    const selecionadas = lista.filter((n) => marcados.includes(n.id));
    const avisoTexto = aviso.startsWith("warn:") ? aviso.slice(5) : aviso;
    const avisoWarn = aviso.startsWith("warn:");

    function visivel(id) {
        return colunas.includes(id);
    }

    function toggleMarca(id) {
        setMarcados((atual) => (atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]));
    }

    function marcarPagina() {
        const ids = visiveis.map((n) => n.id);
        const todos = ids.length > 0 && ids.every((id) => marcados.includes(id));
        setMarcados(todos ? marcados.filter((id) => !ids.includes(id)) : [...new Set([...marcados, ...ids])]);
    }

    function limparFiltros() {
        setBusca("");
        setClienteFiltro("");
        setCampoData("emissao");
        setFiltros({ uf: "", marcador: "", erro: false });
        setAba("emitida");
        setPeriodo(null);
        setAberto(null);
    }

    function autorizar(ids) {
        const alvo = new Set(ids);
        let qtd = 0;
        setLista((atual) => atual.map((n) => {
            if (!alvo.has(n.id) || n.status !== "pendente") {
                return n;
            }
            qtd += 1;
            return {
                ...n,
                status: "emitida",
                erro: false,
                dataAutorizacao: n.dataAutorizacao || hojeIso(),
                integracoes: n.integracoes?.length ? n.integracoes : ["V", "E", "C"]
            };
        }));
        setMenuLinha(null);
        setAberto(null);
        setAviso(qtd ? `${qtd} nota(s) autorizada(s).` : "warn:Nenhuma nota pendente para autorizar.");
    }

    function autorizarPendentes() {
        const fonte = selecionadas.length ? selecionadas : visiveis;
        autorizar(fonte.filter((n) => n.status === "pendente").map((n) => n.id));
    }

    function cancelar(ids) {
        const alvo = new Set(ids);
        setLista((atual) => atual.map((n) => (alvo.has(n.id) && n.status !== "cancelada" ? { ...n, status: "cancelada", erro: false } : n)));
        setMenuLinha(null);
        setAviso("Nota fiscal cancelada.");
    }

    function salvarNota() {
        const cliente = form.cliente.trim();
        const valor = Number(String(form.valor).replace(",", "."));
        if (!cliente || !valor) {
            setAviso("warn:Informe o cliente e o valor da nota.");
            return;
        }
        const nova = {
            id: lista.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1,
            numero: proximoNumeroNf(lista),
            serie: "1",
            dataEmissao: form.dataEmissao || hojeIso(),
            dataAutorizacao: "",
            cliente: cliente.toUpperCase(),
            uf: form.uf,
            valor,
            status: "pendente",
            marcadores: form.primeira ? ["1ª venda"] : [],
            integracoes: ["V"],
            erro: false
        };
        setLista((atual) => [nova, ...atual]);
        setForm({ cliente: "", uf: UF_EMPRESA, valor: "", dataEmissao: hojeIso(), primeira: true });
        setAba("pendente");
        setAviso(`Nota ${nova.numero} incluída como pendente.`);
        ir("list");
    }

    function danfeDe(notas) {
        const ok = imprimirDanfes(notas);
        setAberto(null);
        setMenuLinha(null);
        if (!ok) {
            setAviso("warn:Só é possível imprimir o DANFE de notas emitidas.");
        }
    }

    function guias() {
        const interestaduais = lista.filter((n) => n.status === "emitida" && n.uf && n.uf !== UF_EMPRESA);
        setAberto(null);
        if (!interestaduais.length) {
            setAviso("Nenhuma guia de pagamento pendente.");
            return;
        }
        setAviso(`${interestaduais.length} nota(s) interestadual(is) podem gerar GNRE.`);
    }

    return (
        <div className={`nfe-page nfs-page${incluindo || notaAberta ? " has-drawer" : ""}`} ref={raiz}>
            <div className="nfe-main">
                <div className="nfs-topo">
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to="/index">início</Link>
                        <span>›</span>
                        <Link to="/dashboard#/vendas">vendas</Link>
                        <span>›</span>
                        <span>notas fiscais</span>
                    </nav>
                    <div className="nfs-acoes">
                        <button type="button" className="nfs-acao" onClick={guias}>guias de pagamento</button>
                        <button type="button" className="nfs-acao" onClick={() => danfeDe(selecionadas.length ? selecionadas : visiveis)}>imprimir DANFEs</button>
                        <button type="button" className="nfs-acao" onClick={autorizarPendentes}>autorizar pendentes</button>
                        <button type="button" className="prd-btn prd-btn-primary" onClick={() => ir("add")}>incluir nota fiscal</button>
                        <div className="ctt-drop">
                            <button
                                type="button"
                                className={`prd-btn${aberto === "mais" ? " is-on" : ""}`}
                                onClick={() => setAberto(aberto === "mais" ? null : "mais")}
                            >
                                mais ações
                                <MoreHorizontal size={15} />
                            </button>
                            {aberto === "mais" ? (
                                <div className="ctt-menu">
                                    <button type="button" onClick={autorizarPendentes}>autorizar notas pendentes</button>
                                    <button type="button" onClick={() => danfeDe(selecionadas.length ? selecionadas : visiveis)}>imprimir DANFEs</button>
                                    <button type="button" onClick={() => { exportarCsv(visiveis); setAberto(null); }}>exportar notas fiscais</button>
                                    <button type="button" onClick={() => { window.print(); setAberto(null); }}>imprimir relatório</button>
                                    <hr />
                                    <button type="button" onClick={() => { setAberto(null); navigate("/ferramentas/nfe-inutilizacao"); }}>inutilizar numeração</button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const ids = (selecionadas.length ? selecionadas : []).filter((n) => n.status !== "cancelada").map((n) => n.id);
                                            if (!ids.length) {
                                                setAviso("warn:Selecione as notas que deseja cancelar.");
                                                setAberto(null);
                                                return;
                                            }
                                            cancelar(ids);
                                            setAberto(null);
                                        }}
                                    >
                                        cancelar selecionadas
                                    </button>
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>

                <h2>Notas Fiscais</h2>
                {avisoTexto ? <p className={`nfe-aviso${avisoWarn ? " is-warn" : ""}`}>{avisoTexto}</p> : null}

                <div className="fer-filtros">
                    <label className="fer-search">
                        <Search size={15} />
                        <input
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Pesquise pelo nome do cliente"
                            aria-label="Pesquisar pelo nome do cliente"
                        />
                    </label>

                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`fer-chip${clienteFiltro ? " is-active" : ""}`}
                            onClick={() => setAberto(aberto === "cliente" ? null : "cliente")}
                        >
                            {clienteFiltro || "cliente"}
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "cliente" ? (
                            <div className="ctt-menu">
                                <button type="button" onClick={() => { setClienteFiltro(""); setAberto(null); }}>todos os clientes</button>
                                {clientes.map((nome) => (
                                    <button key={nome} type="button" className={clienteFiltro === nome ? "is-sel" : ""} onClick={() => { setClienteFiltro(nome); setAberto(null); }}>
                                        {nome}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`fer-chip${periodo ? " is-active" : ""}`}
                            onClick={() => setAberto(aberto === "mes" ? null : "mes")}
                        >
                            {periodo ? MESES_NF[periodo.mes] : "sem mês"}
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "mes" ? (
                            <div className="ctt-menu">
                                <div className="os-mes-nav">
                                    <button type="button" onClick={() => setPeriodo((atual) => {
                                        const baseMes = atual || mesAtual();
                                        const data = new Date(baseMes.ano, baseMes.mes - 1, 1);
                                        return { mes: data.getMonth(), ano: data.getFullYear() };
                                    })}>‹</button>
                                    <strong>{periodo ? `${MESES_NF[periodo.mes]} ${periodo.ano}` : "todos"}</strong>
                                    <button type="button" onClick={() => setPeriodo((atual) => {
                                        const baseMes = atual || mesAtual();
                                        const data = new Date(baseMes.ano, baseMes.mes + 1, 1);
                                        return { mes: data.getMonth(), ano: data.getFullYear() };
                                    })}>›</button>
                                </div>
                                <button type="button" onClick={() => { setPeriodo(null); setAberto(null); }}>sem filtro de mês</button>
                                <button type="button" onClick={() => { setPeriodo(mesAtual()); setAberto(null); }}>mês atual</button>
                            </div>
                        ) : null}
                    </div>

                    <div className="ctt-drop">
                        <button type="button" className="fer-chip is-active" onClick={() => setAberto(aberto === "data" ? null : "data")}>
                            {CAMPOS_DATA_NF.find((c) => c.id === campoData)?.nome}
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "data" ? (
                            <div className="ctt-menu">
                                {CAMPOS_DATA_NF.map((c) => (
                                    <button key={c.id} type="button" className={campoData === c.id ? "is-sel" : ""} onClick={() => { setCampoData(c.id); setAberto(null); }}>
                                        {c.nome}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`fer-chip${filtros.uf || filtros.marcador || filtros.erro ? " is-active" : ""}`}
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
                                <label>
                                    <span>
                                        <input type="checkbox" checked={rascunho.erro} onChange={(e) => setRascunho((a) => ({ ...a, erro: e.target.checked }))} />
                                        {" "}somente com erro
                                    </span>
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

                <div className="nfe-tabs">
                    {STATUS_NF.map((s) => (
                        <button key={s.id} type="button" className={aba === s.id ? "is-active" : ""} onClick={() => setAba(s.id)}>
                            {s.nome}
                            <em>{contagens[s.id] || 0}</em>
                        </button>
                    ))}
                    <div className="ctt-cols">
                        <button
                            type="button"
                            className={`ctt-cols-btn${aberto === "colunas" ? " is-on" : ""}`}
                            aria-label="Configurar informações visíveis"
                            onClick={() => {
                                if (aberto === "colunas") {
                                    setAberto(null);
                                    return;
                                }
                                setRascunhoColunas(colunas);
                                setAberto("colunas");
                            }}
                        >
                            <SlidersHorizontal size={16} />
                        </button>
                        {aberto === "colunas" ? (
                            <div className="ctt-cols-painel">
                                <header>
                                    <strong>Informações visíveis</strong>
                                    <button type="button" onClick={() => setAberto(null)}>fechar <X size={14} /></button>
                                </header>
                                <ul>
                                    {COLUNAS.map((c) => {
                                        const ligada = rascunhoColunas.includes(c.id);
                                        return (
                                            <li key={c.id}>
                                                <span>{c.label}</span>
                                                <button
                                                    type="button"
                                                    className={`ctt-switch${ligada ? " is-on" : ""}`}
                                                    role="switch"
                                                    aria-checked={ligada}
                                                    onClick={() => setRascunhoColunas((atual) => (ligada ? atual.filter((id) => id !== c.id) : [...atual, c.id]))}
                                                >
                                                    <i />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                                <div className="ctt-menu-acoes">
                                    <button type="button" className="idx-pill int-add" onClick={() => { setColunas(rascunhoColunas.length ? rascunhoColunas : COLUNAS.map((c) => c.id)); setAberto(null); }}>aplicar</button>
                                    <button type="button" className="ctt-ghost" onClick={() => setAberto(null)}>cancelar</button>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                <table className="fer-table nfe-table">
                    <thead>
                        <tr>
                            <th className="ctt-check">
                                <input
                                    type="checkbox"
                                    checked={visiveis.length > 0 && visiveis.every((n) => marcados.includes(n.id))}
                                    onChange={marcarPagina}
                                    aria-label="Selecionar página"
                                />
                            </th>
                            {visivel("numero") ? <th>Nº</th> : null}
                            {visivel("data") ? <th>Data emissão</th> : null}
                            {visivel("cliente") ? <th>Cliente</th> : null}
                            {visivel("uf") ? <th>UF</th> : null}
                            {visivel("valor") ? <th>Valor</th> : null}
                            {visivel("marcadores") ? <th>Marcadores</th> : null}
                            {visivel("integracoes") ? <th>Integrações</th> : null}
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {visiveis.length ? visiveis.map((n) => {
                            const contato = contatoDoNome(n.cliente);
                            return (
                                <tr key={n.id} className={marcados.includes(n.id) ? "is-sel" : ""}>
                                    <td className="ctt-check">
                                        <input type="checkbox" checked={marcados.includes(n.id)} onChange={() => toggleMarca(n.id)} aria-label={`Selecionar ${n.numero}`} />
                                    </td>
                                    {visivel("numero") ? (
                                        <td>
                                            <button type="button" className="nfe-num" onClick={() => ir(`/view/${n.id}`)}>{n.numero}</button>
                                        </td>
                                    ) : null}
                                    {visivel("data") ? <td>{formatarData(n.dataEmissao)}</td> : null}
                                    {visivel("cliente") ? (
                                        <td>
                                            <span className="nfs-cli">
                                                {contato ? <Link to={rotaContato(contato)}>{n.cliente}</Link> : n.cliente}
                                            </span>
                                        </td>
                                    ) : null}
                                    {visivel("uf") ? <td>{n.uf}</td> : null}
                                    {visivel("valor") ? <td>{formatarMoeda(n.valor)}</td> : null}
                                    {visivel("marcadores") ? (
                                        <td>
                                            <div className="nfe-tags">
                                                {(n.marcadores || []).map((tag) => <span key={tag} className="nfe-tag">{tag}</span>)}
                                            </div>
                                        </td>
                                    ) : null}
                                    {visivel("integracoes") ? (
                                        <td>
                                            <div className="nfe-ints">
                                                {(n.integracoes || []).map((cod) => {
                                                    const info = INTEGRACOES_NF[cod];
                                                    if (!info) {
                                                        return null;
                                                    }
                                                    return <span key={cod} className="nfe-int" title={info.nome} style={{ background: info.cor }}>{info.letra}</span>;
                                                })}
                                                {n.erro ? <span className="nfs-erro">ERRO <i className="nfs-ponto" /></span> : null}
                                            </div>
                                        </td>
                                    ) : null}
                                    <td className="ctt-row-menu">
                                        <button type="button" aria-label="Ações" onClick={() => setMenuLinha(menuLinha === n.id ? null : n.id)}>
                                            <ChevronDown size={16} />
                                        </button>
                                        {menuLinha === n.id ? (
                                            <div className="ctt-menu is-row is-right">
                                                <button type="button" onClick={() => { setMenuLinha(null); ir(`/view/${n.id}`); }}>visualizar</button>
                                                {n.status === "pendente" ? <button type="button" onClick={() => autorizar([n.id])}>autorizar</button> : null}
                                                {n.status === "emitida" ? <button type="button" onClick={() => danfeDe([n])}>imprimir DANFE</button> : null}
                                                {n.status !== "cancelada" ? <button type="button" onClick={() => cancelar([n.id])}>cancelar nota</button> : null}
                                            </div>
                                        ) : null}
                                    </td>
                                </tr>
                            );
                        }) : (
                            <tr>
                                <td colSpan={9}>Nenhuma nota fiscal nestes filtros.</td>
                            </tr>
                        )}
                    </tbody>
                </table>

                <footer className="nfs-foot">
                    <span><strong>{visiveis.length}</strong><small>{carregando ? "carregando" : totalRemoto > lista.length ? `de ${totalRemoto} no período` : "quantidade"}</small></span>
                    <span><strong>{formatarMoeda(total)}</strong><small>valor total (R$)</small></span>
                </footer>
            </div>

            {incluindo ? (
                <aside className="nfe-drawer" aria-label="Incluir nota fiscal">
                    <header>
                        <h3>Incluir nota fiscal</h3>
                        <button type="button" className="idx-text" onClick={() => ir("list")}>fechar x</button>
                    </header>
                    <label>
                        Cliente
                        <input value={form.cliente} onChange={(e) => setForm((a) => ({ ...a, cliente: e.target.value }))} list="nfs-clientes" />
                        <datalist id="nfs-clientes">
                            {clientes.map((nome) => <option key={nome} value={nome} />)}
                        </datalist>
                    </label>
                    <label>
                        UF
                        <select value={form.uf} onChange={(e) => setForm((a) => ({ ...a, uf: e.target.value }))}>
                            <option value="">—</option>
                            {ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                        </select>
                    </label>
                    <label>
                        Data de emissão
                        <input type="date" value={form.dataEmissao} onChange={(e) => setForm((a) => ({ ...a, dataEmissao: e.target.value }))} />
                    </label>
                    <label>
                        Valor
                        <input value={form.valor} onChange={(e) => setForm((a) => ({ ...a, valor: e.target.value }))} inputMode="decimal" />
                    </label>
                    <label>
                        <span>
                            <input type="checkbox" checked={form.primeira} onChange={(e) => setForm((a) => ({ ...a, primeira: e.target.checked }))} />
                            {" "}1ª venda
                        </span>
                    </label>
                    <div className="idx-drawer-actions">
                        <button type="button" className="idx-pill int-add" onClick={salvarNota}>incluir</button>
                        <button type="button" className="ctt-ghost" onClick={() => ir("list")}>cancelar</button>
                    </div>
                </aside>
            ) : null}

            {notaAberta ? (
                <aside className="nfe-drawer" aria-label={`Nota ${notaAberta.numero}`}>
                    <header>
                        <div>
                            <h3>NF-e {notaAberta.numero}</h3>
                            <small>{notaAberta.status} · série {notaAberta.serie || "1"}</small>
                        </div>
                        <button type="button" className="idx-text" onClick={() => ir("list")}>fechar x</button>
                    </header>
                    <p>{notaAberta.cliente}{notaAberta.uf ? ` · ${notaAberta.uf}` : ""}</p>
                    <p>Emissão {formatarData(notaAberta.dataEmissao)} · R$ {formatarMoeda(notaAberta.valor)} · modelo {notaAberta.modelo || "55"}</p>
                    {notaAberta.chave ? <p>Chave {notaAberta.chave}</p> : null}
                    {Array.isArray(notaAberta.itens) && notaAberta.itens.length ? (
                        <ul>
                            {notaAberta.itens.slice(0, 8).map((item, idx) => (
                                <li key={`${item.descricao}-${idx}`}>{item.descricao} · {formatarMoeda(item.valorTotal)}</li>
                            ))}
                        </ul>
                    ) : null}
                    {notaAberta.erro ? <p className="nfs-erro">ERRO na última tentativa de autorização</p> : null}
                    <div className="idx-drawer-actions">
                        {notaAberta.status === "pendente" ? <button type="button" className="idx-pill int-add" onClick={() => autorizar([notaAberta.id])}>autorizar</button> : null}
                        {notaAberta.status === "emitida" ? <button type="button" className="idx-pill int-add" onClick={() => danfeDe([notaAberta])}>imprimir DANFE</button> : null}
                        <button type="button" className="ctt-ghost" onClick={() => ir("list")}>fechar</button>
                    </div>
                </aside>
            ) : null}
        </div>
    );
}
