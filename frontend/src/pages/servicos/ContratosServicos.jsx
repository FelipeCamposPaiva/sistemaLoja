import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    ChevronDown,
    ChevronLeft,
    ChevronUp,
    Filter,
    MoreHorizontal,
    Printer,
    Search,
    Upload
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import {
    ACOES_LINHA,
    ACOES_MENU,
    COLUNAS_CONTRATOS,
    MES_VENCIMENTO,
    PERIODICIDADES,
    POR_PAGINA_OPCOES,
    SITUACOES_FORM,
    STATUS_CONTRATO,
    contratoVazio
} from "../../constants/contratosServico";
import {
    atualizarContratoServico,
    criarContratoServico,
    listarContratosServico
} from "../../services/contratosServico.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/contratos-servicos.css";

function moneyPlain(v) {
    const n = Number(v || 0);
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function contagemBr(n) {
    const v = Number(n || 0);
    return v < 100 ? String(v).padStart(2, "0") : String(v);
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

export default function ContratosServicos() {
    const navigate = useNavigate();
    const location = useLocation();
    const raiz = useRef(null);
    const vista = parseHash(location.hash);

    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [busca, setBusca] = useState("");
    const [aba, setAba] = useState("todos");
    const [aberto, setAberto] = useState(null);
    const [menuLinha, setMenuLinha] = useState(null);
    const [marcados, setMarcados] = useState([]);
    const [aviso, setAviso] = useState("");
    const [form, setForm] = useState(contratoVazio);
    const [extras, setExtras] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [filtros, setFiltros] = useState({ cliente: "", marcador: "", de: "", ate: "" });
    const [rascunho, setRascunho] = useState({ cliente: "", marcador: "", de: "", ate: "" });
    const [ordem, setOrdem] = useState({ campo: "dataContrato", dir: "desc" });
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(50);
    const [rodapeAberto, setRodapeAberto] = useState(true);

    function toast(texto, warn) {
        setAviso(warn ? `warn:${texto}` : texto);
        window.setTimeout(() => setAviso(""), 3500);
    }

    async function carregar() {
        setCarregando(true);
        try {
            const data = await listarContratosServico({ limit: 500 });
            setLista(
                (data.itens || []).map((c) => ({
                    ...c,
                    codigo: c.codigo || `CT-${c.id}`,
                    nome: c.descricao || c.nome || "",
                    status: c.situacao || c.status || "ATIVO",
                    situacao: c.situacao || c.status || "ATIVO",
                    contasAberto: Number(c.contasAberto ?? c.contas_aberto ?? 0),
                    ultimoPagamento: c.ultimoPagamento || c.ultimo_pagamento || null,
                    marcadorCor: c.marcadorCor || c.marcador_cor || "#22c55e",
                    marcadores: c.marcadores || []
                }))
            );
        } catch {
            setLista([]);
            toast("Não foi possível carregar contratos.", true);
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregar();
    }, []);

    useEffect(() => {
        if (vista.modo === "add") {
            setForm(contratoVazio());
            setExtras(false);
            return;
        }
        if (vista.modo === "edit" && vista.id) {
            const item = lista.find((c) => Number(c.id) === Number(vista.id));
            if (item) {
                setForm({
                    ...contratoVazio(),
                    id: item.id,
                    descricao: item.descricao || item.nome || "",
                    situacao: String(item.situacao || item.status || "ATIVO").toUpperCase(),
                    dataContrato: String(item.dataContrato || "").slice(0, 10),
                    valor: item.valor ?? "",
                    diaVencimento: item.diaVencimento ?? "",
                    periodicidade: item.periodicidade || "MENSAL",
                    emitirNf: Boolean(item.emitirNf),
                    clienteId: item.clienteId || null,
                    contatoId: item.contatoId || null,
                    cliente: item.cliente || "",
                    observacoes: item.observacoes || ""
                });
            }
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

    function emAtraso(n) {
        const sit = String(n.situacao || n.status || "").toUpperCase();
        return sit === "ATIVO" && Number(n.contasAberto || 0) > 0;
    }

    const contagens = useMemo(() => {
        const base = lista.filter((n) => String(n.situacao || n.status || "").toUpperCase() !== "EXCLUIDO");
        const por = (id) => {
            if (id === "todos") return base.length;
            if (id === "ATRASO") return base.filter(emAtraso).length;
            return base.filter((n) => String(n.situacao || n.status || "").toUpperCase() === id).length;
        };
        const out = {};
        for (const s of STATUS_CONTRATO) out[s.id] = por(s.id);
        return out;
    }, [lista]);

    const filtrados = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista.filter((n) => {
            const sit = String(n.situacao || n.status || "").toUpperCase();
            if (sit === "EXCLUIDO") return false;
            if (aba === "ATRASO") {
                if (!emAtraso(n)) return false;
            } else if (aba !== "todos" && sit !== aba) {
                return false;
            }
            if (filtros.cliente && !(n.cliente || "").toLowerCase().includes(filtros.cliente.toLowerCase())) return false;
            if (filtros.marcador) {
                const tags = (n.marcadores || []).join(" ").toLowerCase();
                if (!tags.includes(filtros.marcador.toLowerCase())) return false;
            }
            const data = String(n.dataContrato || "").slice(0, 10);
            if (filtros.de && data && data < filtros.de) return false;
            if (filtros.ate && data && data > filtros.ate) return false;
            if (!termo) return true;
            return [n.codigo, n.descricao, n.nome, n.cliente, String(n.valor), sit]
                .join(" ")
                .toLowerCase()
                .includes(termo);
        });
    }, [lista, busca, aba, filtros]);

    const ordenados = useMemo(() => {
        const arr = [...filtrados];
        const { campo, dir } = ordem;
        const mul = dir === "asc" ? 1 : -1;
        arr.sort((a, b) => {
            let va = a[campo];
            let vb = b[campo];
            if (campo === "descricao") {
                va = a.descricao || a.nome || "";
                vb = b.descricao || b.nome || "";
            }
            if (campo === "valor" || campo === "diaVencimento" || campo === "contasAberto") {
                return (Number(va || 0) - Number(vb || 0)) * mul;
            }
            return String(va || "").localeCompare(String(vb || ""), "pt-BR", { sensitivity: "base" }) * mul;
        });
        return arr;
    }, [filtrados, ordem]);

    const totalPaginas = Math.max(1, Math.ceil(ordenados.length / porPagina));
    const paginaAtual = Math.min(pagina, totalPaginas);
    const visiveis = useMemo(() => {
        const inicio = (paginaAtual - 1) * porPagina;
        return ordenados.slice(inicio, inicio + porPagina);
    }, [ordenados, paginaAtual, porPagina]);

    useEffect(() => {
        setPagina(1);
        setMarcados([]);
    }, [busca, aba, filtros, ordem.campo, ordem.dir, porPagina]);

    const totalValorLista = ordenados.reduce((s, n) => s + Number(n.valor || 0), 0);

    function irList() {
        navigate({ pathname: ROTAS.CONTRATOS_SERVICOS, hash: "list" });
        setAberto(null);
        setMenuLinha(null);
    }

    function irAdd() {
        setForm(contratoVazio());
        navigate({ pathname: ROTAS.CONTRATOS_SERVICOS, hash: "add" });
        setAberto(null);
    }

    function irEdit(id) {
        navigate({ pathname: ROTAS.CONTRATOS_SERVICOS, hash: `edit/${id}` });
        setMenuLinha(null);
        setAberto(null);
    }

    function toggleMarcado(id) {
        setMarcados((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));
    }

    function toggleTodos() {
        const idsPagina = visiveis.map((n) => n.id);
        const todosMarcados = idsPagina.length > 0 && idsPagina.every((id) => marcados.includes(id));
        if (todosMarcados) {
            setMarcados((atual) => atual.filter((id) => !idsPagina.includes(id)));
            return;
        }
        setMarcados((atual) => [...new Set([...atual, ...idsPagina])]);
    }

    function ordenarPor(campo) {
        setOrdem((atual) => {
            if (atual.campo === campo) {
                return { campo, dir: atual.dir === "asc" ? "desc" : "asc" };
            }
            return { campo, dir: "asc" };
        });
    }

    function setCampo(nome, valor) {
        setForm((a) => ({ ...a, [nome]: valor }));
    }

    async function salvar() {
        if (!form.descricao.trim()) {
            toast("Informe a descrição do contrato.", true);
            return;
        }
        setSalvando(true);
        try {
            const payload = {
                descricao: form.descricao.trim(),
                situacao: form.situacao || "ATIVO",
                dataContrato: form.dataContrato || null,
                valor: form.valor,
                diaVencimento: form.diaVencimento || null,
                periodicidade: form.periodicidade || "MENSAL",
                clienteId: form.clienteId,
                contatoId: form.contatoId,
                observacoes: form.observacoes || null,
                emitirNf: form.emitirNf
            };
            if (form.id) {
                await atualizarContratoServico(form.id, payload);
                toast("Contrato atualizado.");
            } else {
                await criarContratoServico(payload);
                toast("Contrato salvo.");
            }
            await carregar();
            irList();
        } catch {
            toast("Falha ao salvar contrato.", true);
        } finally {
            setSalvando(false);
        }
    }

    function exportarCsv() {
        const linhas = [
            ["codigo", "cliente", "descricao", "situacao", "data", "valor", "periodicidade"].join(";")
        ];
        for (const n of visiveis) {
            linhas.push(
                [
                    n.codigo,
                    n.cliente || "",
                    (n.descricao || n.nome || "").replace(/;/g, ","),
                    n.situacao || n.status || "",
                    String(n.dataContrato || "").slice(0, 10),
                    String(n.valor ?? "").replace(".", ","),
                    n.periodicidade || ""
                ].join(";")
            );
        }
        const blob = new Blob([linhas.join("\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `contratos-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        setAberto(null);
        toast("Exportação gerada.");
    }

    function executarAcaoMenu(id) {
        setAberto(null);
        if (id === "imprimir-relatorio" || id.startsWith("relatorio-")) {
            window.print();
            toast("Relatório enviado para impressão.");
            return;
        }
        if (id === "excluir") {
            if (!marcados.length) {
                toast("Selecione contratos para excluir.", true);
                return;
            }
            toast("Exclusão em lote: marque e use a API quando habilitada.", true);
            return;
        }
        if (id === "ver-cobrancas") {
            navigate("/cobrancas#list");
            return;
        }
        if (id === "valores-adicionais" || id === "marcadores" || id === "alterar-marcadores") {
            toast("Ação disponível na ficha do contrato (paridade Olist em andamento).", true);
            return;
        }
        if (id === "exportar") {
            exportarCsv();
        }
    }

    function acoesLinhaPermitidas(item) {
        const sit = String(item.situacao || item.status || "").toUpperCase();
        return ACOES_LINHA.filter((a) => {
            if (a.id === "encerrar") return sit === "ATIVO" || sit === "DEMONSTRACAO" || sit === "INATIVO";
            if (a.id === "gerar-contas") return sit === "ATIVO" || sit === "DEMONSTRACAO";
            if (a.id === "excluir") return sit !== "BAIXADO";
            return true;
        });
    }

    async function executarAcaoLinha(acao, item) {
        setMenuLinha(null);
        if (acao === "visualizar" || acao === "editar") {
            irEdit(item.id);
            return;
        }
        if (acao === "duplicar") {
            setForm({
                ...contratoVazio(),
                descricao: `${item.descricao || item.nome || "Contrato"} (cópia)`,
                situacao: String(item.situacao || item.status || "ATIVO").toUpperCase(),
                dataContrato: new Date().toISOString().slice(0, 10),
                valor: item.valor ?? "",
                diaVencimento: item.diaVencimento ?? "",
                periodicidade: item.periodicidade || "MENSAL",
                emitirNf: Boolean(item.emitirNf),
                clienteId: item.clienteId || null,
                contatoId: item.contatoId || null,
                cliente: item.cliente || "",
                observacoes: item.observacoes || ""
            });
            navigate({ pathname: ROTAS.CONTRATOS_SERVICOS, hash: "add" });
            toast("Contrato duplicado — revise e salve.");
            return;
        }
        if (acao === "imprimir") {
            window.print();
            toast("Contrato enviado para impressão.");
            return;
        }
        if (acao === "gerar-contas") {
            navigate("/cobrancas#list");
            toast("Abra gerar cobranças do período em Cobranças.");
            return;
        }
        if (acao === "encerrar") {
            try {
                await atualizarContratoServico(item.id, { situacao: "ENCERRADO" });
                toast("Contrato encerrado.");
                await carregar();
            } catch {
                toast("Falha ao encerrar contrato.", true);
            }
            return;
        }
        if (acao === "excluir") {
            try {
                await atualizarContratoServico(item.id, { situacao: "EXCLUIDO" });
                toast("Contrato excluído.");
                await carregar();
            } catch {
                toast("Falha ao excluir contrato.", true);
            }
        }
    }

    const avisoTexto = aviso.startsWith("warn:") ? aviso.slice(5) : aviso;
    const avisoWarn = aviso.startsWith("warn:");
    const emFormulario = vista.modo === "add" || vista.modo === "edit";

    return (
        <div className="cts-page" ref={raiz}>
            <div className="cts-main">
                <div className="cts-topo">
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <span>»</span>
                        <span>serviços</span>
                        <span>»</span>
                        <span>contratos</span>
                    </nav>
                    {!emFormulario ? (
                        <div className="cts-acoes">
                            <button
                                type="button"
                                className="cts-btn cts-btn-print"
                                onClick={() => executarAcaoMenu("imprimir-relatorio")}
                            >
                                <Printer size={15} />
                                imprimir
                            </button>
                            <button type="button" className="cts-btn cts-btn-primary" onClick={irAdd}>
                                incluir contrato
                            </button>
                            <div className="cts-drop">
                                <button
                                    type="button"
                                    className={`cts-btn cts-btn-mais${aberto === "acoes" ? " is-on" : ""}`}
                                    aria-label="mais ações"
                                    title="mais ações"
                                    onClick={() => setAberto(aberto === "acoes" ? null : "acoes")}
                                >
                                    <MoreHorizontal size={18} />
                                </button>
                                {aberto === "acoes" ? (
                                    <div className="cts-menu">
                                        {ACOES_MENU.map((a) => (
                                            <button
                                                key={a.id}
                                                type="button"
                                                className={a.perigo ? "is-danger" : ""}
                                                onClick={() => executarAcaoMenu(a.id)}
                                            >
                                                {a.nome}
                                            </button>
                                        ))}
                                        <hr />
                                        <button type="button" onClick={exportarCsv}>
                                            exportar contratos
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    ) : null}
                </div>

                {emFormulario ? (
                    <>
                        <div className="cts-form-crumb">
                            <button type="button" className="cts-btn cts-btn-voltar" onClick={irList}>
                                <ChevronLeft size={16} />
                                voltar
                            </button>
                            <nav className="dash-crumb" aria-label="Trilha form">
                                <button type="button" className="cts-link" onClick={irList}>início</button>
                                <span>»</span>
                                <span>serviços</span>
                                <span>»</span>
                                <span>contratos</span>
                            </nav>
                        </div>
                        <h2 className="cts-titulo">Contrato</h2>
                    </>
                ) : (
                    <h2 className="cts-titulo">Contratos de serviço</h2>
                )}

                {avisoTexto ? <p className={`cts-aviso${avisoWarn ? " is-warn" : ""}`}>{avisoTexto}</p> : null}

                {emFormulario ? (
                    <div className="cts-form">
                        <div className="cts-form-head">
                            <h3>Dados do contrato</h3>
                            <button type="button" className="cts-link" onClick={() => setExtras((v) => !v)}>
                                {extras ? "ocultar" : "exibir"} dados adicionais
                            </button>
                        </div>

                        <div className="cts-form-grid">
                            <div className="cts-field cts-span-full cts-field-with-icon">
                                <span>Cliente</span>
                                <input
                                    value={form.cliente}
                                    onChange={(e) => setCampo("cliente", e.target.value)}
                                    placeholder="Nome do cliente"
                                />
                                <Search size={15} className="cts-field-ico" />
                                <button type="button" className="cts-link" style={{ alignSelf: "flex-start", marginTop: 2 }}>
                                    dados do cliente
                                </button>
                            </div>
                            <div className="cts-field cts-span-3">
                                <span>Descrição do contrato</span>
                                <input
                                    value={form.descricao}
                                    onChange={(e) => setCampo("descricao", e.target.value)}
                                />
                            </div>
                            <div className="cts-field">
                                <span>Situação</span>
                                <select value={form.situacao} onChange={(e) => setCampo("situacao", e.target.value)}>
                                    {SITUACOES_FORM.map((s) => (
                                        <option key={s.id} value={s.id}>{s.nome}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="cts-field">
                                <span>Data do contrato</span>
                                <input
                                    type="date"
                                    value={form.dataContrato || ""}
                                    onChange={(e) => setCampo("dataContrato", e.target.value)}
                                />
                            </div>
                            <div className="cts-field">
                                <span>Valor</span>
                                <input
                                    value={form.valor}
                                    onChange={(e) => setCampo("valor", e.target.value)}
                                    placeholder="R$"
                                />
                            </div>
                            <div className="cts-field">
                                <span>Vencimento</span>
                                <select value={form.mesVencimento} onChange={(e) => setCampo("mesVencimento", e.target.value)}>
                                    {MES_VENCIMENTO.map((m) => (
                                        <option key={m.id} value={m.id}>{m.nome}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="cts-field">
                                <span>Dia</span>
                                <input
                                    value={form.diaVencimento}
                                    onChange={(e) => setCampo("diaVencimento", e.target.value)}
                                />
                            </div>
                            <div className="cts-field cts-span-2">
                                <span>Periodicidade</span>
                                <select value={form.periodicidade} onChange={(e) => setCampo("periodicidade", e.target.value)}>
                                    {PERIODICIDADES.map((p) => (
                                        <option key={p.id} value={p.id}>{p.nome}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="cts-field cts-span-2">
                                <span>Categoria</span>
                                <input
                                    value={form.categoria}
                                    onChange={(e) => setCampo("categoria", e.target.value)}
                                    placeholder="Receita"
                                />
                            </div>
                            <div className="cts-field cts-span-full">
                                <span>Forma de recebimento</span>
                                <input
                                    value={form.formaRecebimento}
                                    onChange={(e) => setCampo("formaRecebimento", e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="cts-section">Nota Fiscal de Serviço</div>
                        <div className="cts-form-grid">
                            <div className="cts-field">
                                <span>Emitir NF</span>
                                <select
                                    value={form.emitirNf ? "S" : "N"}
                                    onChange={(e) => setCampo("emitirNf", e.target.value === "S")}
                                >
                                    <option value="N">Não</option>
                                    <option value="S">Sim</option>
                                </select>
                            </div>
                        </div>

                        {extras ? (
                            <>
                                <div className="cts-section">Dados fiscais adicionais</div>
                                <div className="cts-form-grid">
                                    <div className="cts-field">
                                        <span>ISS específico (%)</span>
                                        <input value={form.percentualIss} onChange={(e) => setCampo("percentualIss", e.target.value)} />
                                        <span className="cts-field-hint">Zere para usar o padrão</span>
                                    </div>
                                    <div className="cts-field">
                                        <span>ISS Retido</span>
                                        <select
                                            value={form.issRetido ? "S" : "N"}
                                            onChange={(e) => setCampo("issRetido", e.target.value === "S")}
                                        >
                                            <option value="N">Não</option>
                                            <option value="S">Sim</option>
                                        </select>
                                    </div>
                                    <div className="cts-field">
                                        <span>Código da lista de serviços</span>
                                        <input value={form.listaServico} onChange={(e) => setCampo("listaServico", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>NBS</span>
                                        <input value={form.codigoNbs} onChange={(e) => setCampo("codigoNbs", e.target.value)} />
                                    </div>
                                    <div className="cts-field cts-span-full">
                                        <span>Texto para Nota Fiscal</span>
                                        <textarea value={form.textoNota} onChange={(e) => setCampo("textoNota", e.target.value)} />
                                    </div>
                                    <div className="cts-field cts-span-2">
                                        <span>Natureza de operação</span>
                                        <input value={form.naturezaOperacao} onChange={(e) => setCampo("naturezaOperacao", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>CFOP</span>
                                        <input value={form.cfop} onChange={(e) => setCampo("cfop", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>CNAE</span>
                                        <input value={form.cnae} onChange={(e) => setCampo("cnae", e.target.value)} />
                                    </div>
                                </div>
                                <div className="cts-section">Renovação / reajuste</div>
                                <div className="cts-form-grid">
                                    <div className="cts-field">
                                        <span>Data renovação</span>
                                        <input type="date" value={form.dataRenovacao} onChange={(e) => setCampo("dataRenovacao", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>Duração estimada (meses)</span>
                                        <input value={form.duracaoEstimada} onChange={(e) => setCampo("duracaoEstimada", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>Tipo manutenção</span>
                                        <input value={form.tipoManutencao} onChange={(e) => setCampo("tipoManutencao", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>Reajuste</span>
                                        <input value={form.reajuste} onChange={(e) => setCampo("reajuste", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>Desconto — R$</span>
                                        <input value={form.desconto} onChange={(e) => setCampo("desconto", e.target.value)} />
                                    </div>
                                    <div className="cts-field">
                                        <span>Carência (meses)</span>
                                        <input value={form.carencia} onChange={(e) => setCampo("carencia", e.target.value)} />
                                    </div>
                                    <div className="cts-field cts-span-full">
                                        <span>Descrição detalhada</span>
                                        <textarea value={form.descricaoDetalhada} onChange={(e) => setCampo("descricaoDetalhada", e.target.value)} />
                                    </div>
                                    <div className="cts-field cts-span-full">
                                        <span>Observações</span>
                                        <textarea value={form.observacoes} onChange={(e) => setCampo("observacoes", e.target.value)} />
                                    </div>
                                </div>
                            </>
                        ) : null}

                        <div className="cts-form-foot">
                            <button type="button" className="cts-btn cts-btn-primary" disabled={salvando} onClick={salvar}>
                                {salvando ? "salvando…" : "salvar"}
                            </button>
                            <button type="button" className="cts-btn cts-btn-ghost" onClick={irList}>
                                cancelar
                            </button>
                        </div>

                        <div className="cts-section">Anexos</div>
                        <div className="cts-anexos">
                            <div className="cts-anexos-row">
                                <button type="button" className="cts-btn cts-btn-upload">
                                    <Upload size={14} />
                                    procurar arquivo
                                </button>
                                <span className="cts-field-hint">O tamanho do arquivo não deve ultrapassar 2Mb</span>
                            </div>
                        </div>

                        <div className="cts-section">Marcadores</div>
                        <div className="cts-marcadores">
                            <div className="cts-field">
                                <input
                                    value={(form.marcadores || []).join(", ")}
                                    onChange={(e) => setCampo(
                                        "marcadores",
                                        e.target.value.split(/[,;\t]/).map((t) => t.trim()).filter(Boolean)
                                    )}
                                    placeholder="Separados por vírgula ou tab"
                                />
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="cts-filtros">
                            <label className="cts-search">
                                <input
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                    placeholder="Pesquise por cliente"
                                    aria-label="Pesquise por cliente"
                                />
                                <Search size={16} aria-hidden />
                            </label>
                            <div className="cts-drop">
                                <button
                                    type="button"
                                    className={`cts-chip${filtros.cliente || filtros.marcador || filtros.de || filtros.ate ? " is-active" : ""}`}
                                    onClick={() => {
                                        setRascunho(filtros);
                                        setAberto(aberto === "filtros" ? null : "filtros");
                                    }}
                                >
                                    <Filter size={14} />
                                    filtros
                                </button>
                                {aberto === "filtros" ? (
                                    <div className="cts-menu cts-menu-filtros">
                                        <strong>filtros</strong>
                                        <label className="cts-field">
                                            <span>Cliente</span>
                                            <input
                                                value={rascunho.cliente}
                                                onChange={(e) => setRascunho((a) => ({ ...a, cliente: e.target.value }))}
                                                placeholder="Nome do cliente"
                                            />
                                        </label>
                                        <label className="cts-field">
                                            <span>Marcador</span>
                                            <input
                                                value={rascunho.marcador}
                                                onChange={(e) => setRascunho((a) => ({ ...a, marcador: e.target.value }))}
                                            />
                                        </label>
                                        <div className="cts-filtros-periodo">
                                            <label className="cts-field">
                                                <span>Período de</span>
                                                <input
                                                    type="date"
                                                    value={rascunho.de}
                                                    onChange={(e) => setRascunho((a) => ({ ...a, de: e.target.value }))}
                                                />
                                            </label>
                                            <label className="cts-field">
                                                <span>até</span>
                                                <input
                                                    type="date"
                                                    value={rascunho.ate}
                                                    onChange={(e) => setRascunho((a) => ({ ...a, ate: e.target.value }))}
                                                />
                                            </label>
                                        </div>
                                        <div className="cts-filtros-acoes">
                                            <button
                                                type="button"
                                                className="cts-btn cts-btn-primary"
                                                onClick={() => { setFiltros(rascunho); setAberto(null); }}
                                            >
                                                aplicar
                                            </button>
                                            <button
                                                type="button"
                                                className="cts-btn cts-btn-ghost"
                                                onClick={() => {
                                                    const limpo = { cliente: "", marcador: "", de: "", ate: "" };
                                                    setRascunho(limpo);
                                                    setFiltros(limpo);
                                                    setAberto(null);
                                                }}
                                            >
                                                limpar
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </div>

                        <div className="cts-tabs" role="tablist">
                            {STATUS_CONTRATO.map((s) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={aba === s.id}
                                    className={aba === s.id ? "is-active" : ""}
                                    onClick={() => setAba(s.id)}
                                >
                                    <span className="cts-tab-top">
                                        {s.cor ? <span className="cts-dot" style={{ background: s.cor }} /> : null}
                                        <span className="cts-tab-label">{s.nome}</span>
                                    </span>
                                    <em className="cts-tab-count">{contagemBr(contagens[s.id] || 0)}</em>
                                </button>
                            ))}
                        </div>

                        <div className="cts-table-wrap">
                            {carregando ? (
                                <p className="cts-empty">Carregando contratos…</p>
                            ) : ordenados.length ? (
                                <table className="cts-table">
                                    <thead>
                                        <tr>
                                            <th className="cts-col-check">
                                                <input
                                                    type="checkbox"
                                                    className="cts-check"
                                                    checked={visiveis.length > 0 && visiveis.every((n) => marcados.includes(n.id))}
                                                    onChange={toggleTodos}
                                                    aria-label="Selecionar todos"
                                                />
                                            </th>
                                            <th className="cts-col-opcoes" aria-label="Ações" />
                                            {COLUNAS_CONTRATOS.map((c) => (
                                                <th key={c.id}>
                                                    {c.sortable ? (
                                                        <button
                                                            type="button"
                                                            className={`cts-th-sort${ordem.campo === c.id ? " is-on" : ""}`}
                                                            onClick={() => ordenarPor(c.id)}
                                                        >
                                                            {c.label}
                                                            {ordem.campo === c.id ? (
                                                                ordem.dir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                                                            ) : null}
                                                        </button>
                                                    ) : (
                                                        c.label
                                                    )}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visiveis.map((n) => (
                                            <tr key={n.id} className={marcados.includes(n.id) ? "is-sel" : ""}>
                                                <td className="cts-col-check">
                                                    <input
                                                        type="checkbox"
                                                        className="cts-check"
                                                        checked={marcados.includes(n.id)}
                                                        onChange={() => toggleMarcado(n.id)}
                                                        aria-label={`Selecionar ${n.descricao || n.nome || n.id}`}
                                                    />
                                                </td>
                                                <td className="cts-col-opcoes">
                                                    <div className="cts-drop cts-drop-linha">
                                                        <button
                                                            type="button"
                                                            className="cts-nav-btn"
                                                            aria-label="Ações do contrato"
                                                            onClick={() => setMenuLinha(menuLinha === n.id ? null : n.id)}
                                                        >
                                                            <MoreHorizontal size={16} />
                                                        </button>
                                                        {menuLinha === n.id ? (
                                                            <div className="cts-menu cts-menu-linha">
                                                                {acoesLinhaPermitidas(n).map((a) => (
                                                                    <button
                                                                        key={a.id}
                                                                        type="button"
                                                                        className={a.perigo ? "is-danger" : ""}
                                                                        onClick={() => executarAcaoLinha(a.id, n)}
                                                                    >
                                                                        {a.nome}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td>
                                                    <button type="button" className="cts-link cts-desc" onClick={() => irEdit(n.id)}>
                                                        {n.descricao || n.nome || "—"}
                                                    </button>
                                                </td>
                                                <td>{n.cliente || "—"}</td>
                                                <td>{dataBr(n.dataContrato)}</td>
                                                <td className="cts-num">{n.diaVencimento || "—"}</td>
                                                <td>{n.ultimoPagamento ? dataBr(n.ultimoPagamento) : ""}</td>
                                                <td className="cts-num">{n.contasAberto ?? 0}</td>
                                                <td className="cts-num">{moneyPlain(n.valor)}</td>
                                                <td>
                                                    {(n.marcadores || []).length ? (
                                                        <div className="cts-tags">
                                                            {(n.marcadores || []).map((m) => (
                                                                <span key={m} className="cts-tag">{m}</span>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span
                                                            className="cts-dot cts-dot-mark"
                                                            style={{ background: n.marcadorCor || "#22c55e" }}
                                                            title="Marcador"
                                                        />
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <div className="cts-empty-wrap">
                                    <div className="cts-empty-card">
                                        <div className="cts-empty-copy">
                                            <h3>Você não possui nenhum item cadastrado.</h3>
                                            <p>Para inserir novos registros você pode clicar em incluir contrato.</p>
                                            <button type="button" className="cts-btn cts-btn-primary" onClick={irAdd}>
                                                incluir contrato
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {ordenados.length && totalPaginas > 1 ? (
                            <div className="cts-pager">
                                <span className="cts-pager-info">
                                    página {paginaAtual} de {totalPaginas}
                                </span>
                                <div className="cts-pager-nav">
                                    <button
                                        type="button"
                                        className="cts-btn cts-btn-ghost"
                                        disabled={paginaAtual <= 1}
                                        onClick={() => setPagina((p) => Math.max(1, p - 1))}
                                        aria-label="Página anterior"
                                    >
                                        anterior
                                    </button>
                                    <button
                                        type="button"
                                        className="cts-btn cts-btn-ghost"
                                        disabled={paginaAtual >= totalPaginas}
                                        onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                                        aria-label="Próxima página"
                                    >
                                        próxima
                                    </button>
                                    <label className="cts-pager-size">
                                        <span>por página</span>
                                        <select
                                            value={porPagina}
                                            onChange={(e) => setPorPagina(Number(e.target.value))}
                                        >
                                            {POR_PAGINA_OPCOES.map((n) => (
                                                <option key={n} value={n}>{n}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                            </div>
                        ) : null}

                        {ordenados.length ? (
                            <div className={`cts-rodape${rodapeAberto ? "" : " is-collapsed"}`}>
                                {rodapeAberto ? (
                                    <>
                                        <span>
                                            <strong>{ordenados.length}</strong>
                                            <small>quantidade</small>
                                        </span>
                                        <span className="cts-rodape-total">
                                            <strong>{moneyPlain(totalValorLista)}</strong>
                                            <small>valor total (R$)</small>
                                        </span>
                                    </>
                                ) : (
                                    <span className="cts-rodape-mini">
                                        {ordenados.length} · {moneyPlain(totalValorLista)}
                                    </span>
                                )}
                                <button
                                    type="button"
                                    className="cts-rodape-toggle"
                                    onClick={() => setRodapeAberto((v) => !v)}
                                    aria-expanded={rodapeAberto}
                                    aria-label={rodapeAberto ? "Recolher resumo" : "Expandir resumo"}
                                >
                                    {rodapeAberto ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </button>
                            </div>
                        ) : null}
                    </>
                )}
            </div>
        </div>
    );
}

