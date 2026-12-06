import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    Check,
    Clock,
    CloudUpload,
    Eye,
    FilePlus,
    FileText,
    Filter,
    MoreHorizontal,
    Paperclip,
    Pencil,
    Save,
    Search,
    UserRound,
    X
} from "lucide-react";

import { dadosForamApagados } from "../../constants/dadosApagados";
import {
    listarFuncionarios,
    movimentosPorTipo,
    salvarMovimento
} from "../../constants/rh";
import ROTAS from "../../constants/rotas";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/rh.css";

const TIPOS = [
    "Declaração",
    "Segunda via",
    "Atualização cadastral",
    "Atestado",
    "Alteração de horário",
    "Inclusão de dependente",
    "Outros"
];

const ATALHOS = [
    { id: "Declaração", nome: "Declaração", Icon: FileText },
    { id: "Segunda via", nome: "Segunda via", Icon: FileText },
    { id: "Atualização cadastral", nome: "Atualização cadastral", Icon: UserRound },
    { id: "Outros", nome: "Outros", Icon: MoreHorizontal }
];

const SITUACOES = [
    { id: "", nome: "Todas as solicitações" },
    { id: "concluida", nome: "Concluída" },
    { id: "andamento", nome: "Em andamento" },
    { id: "negada", nome: "Negada" }
];

const BASE = [
    {
        id: "sol-125",
        numero: "000125",
        data: "2026-10-18",
        assunto: "Segunda via do Holerite",
        tipoSolicitacao: "Segunda via",
        situacao: "concluida",
        atualizado: "2026-10-19T09:24:00",
        detalhe: "Segunda via do holerite de setembro.",
        nome: "ELEN LACERDA CLARO",
        funcId: 32,
        anexos: []
    },
    {
        id: "sol-124",
        numero: "000124",
        data: "2026-10-15",
        assunto: "Declaração de Vínculo",
        tipoSolicitacao: "Declaração",
        situacao: "andamento",
        atualizado: "2026-10-15T16:40:00",
        detalhe: "Declaração de vínculo empregatício para financiamento.",
        nome: "ELEN LACERDA CLARO",
        funcId: 32,
        anexos: []
    },
    {
        id: "sol-123",
        numero: "000123",
        data: "2026-10-10",
        assunto: "Atualização de Dados Cadastrais",
        tipoSolicitacao: "Atualização cadastral",
        situacao: "concluida",
        atualizado: "2026-10-11T08:12:00",
        detalhe: "Atualização de endereço e telefone.",
        nome: "ELEN LACERDA CLARO",
        funcId: 32,
        anexos: []
    },
    {
        id: "sol-122",
        numero: "000122",
        data: "2026-10-05",
        assunto: "Outros – Ajuste de Ponto",
        tipoSolicitacao: "Outros",
        situacao: "negada",
        atualizado: "2026-10-06T14:20:00",
        detalhe: "Pedido de ajuste de ponto sem comprovante.",
        nome: "ELEN LACERDA CLARO",
        funcId: 32,
        anexos: []
    }
];

const ROTULO_SIT = {
    concluida: "Concluída",
    andamento: "Em andamento",
    negada: "Negada"
};

function dataBr(iso) {
    if (!iso) {
        return "—";
    }
    const [ano, mes, dia] = String(iso).slice(0, 10).split("-");
    return dia && mes && ano ? `${dia}/${mes}/${ano}` : "—";
}

function dataHoraBr(iso) {
    if (!iso) {
        return "—";
    }
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) {
        return dataBr(iso);
    }
    const dia = dataBr(iso);
    const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `${dia} ${hora}`;
}

function iconeTipo(tipo) {
    if (tipo === "Atualização cadastral") {
        return UserRound;
    }
    if (tipo === "Outros") {
        return MoreHorizontal;
    }
    return FileText;
}

function normalizar(item) {
    return {
        id: item.id,
        numero: item.numero || String(item.id).slice(-6).padStart(6, "0"),
        data: item.data || String(item.quando || "").slice(0, 10),
        assunto: item.assunto || "—",
        tipoSolicitacao: item.tipoSolicitacao || "Outros",
        situacao: item.situacao || "andamento",
        atualizado: item.atualizado || item.quando,
        detalhe: item.detalhe || "",
        nome: item.nome || "",
        funcId: item.funcId,
        anexos: Array.isArray(item.anexos) ? item.anexos : []
    };
}

function listarSolicitacoes() {
    const salvas = movimentosPorTipo("solicitacao").map(normalizar);
    const base = dadosForamApagados() ? [] : BASE.map(normalizar);
    const ids = new Set(salvas.map((item) => String(item.id)));
    return [...salvas, ...base.filter((item) => !ids.has(String(item.id)))]
        .sort((a, b) => String(b.atualizado || b.data).localeCompare(String(a.atualizado || a.data)));
}

function proximoNumero(lista) {
    const maior = lista.reduce((max, item) => Math.max(max, Number(item.numero) || 0), 0);
    return String(maior + 1).padStart(6, "0");
}

function Ondas() {
    return (
        <div className="rh-ondas" aria-hidden="true">
            <svg className="rh-onda rh-onda-topo" viewBox="0 0 1440 280" preserveAspectRatio="none">
                <path fill="#ffc2df" d="M0 80C180 20 280 10 460 70c160 54 240 90 420 40 200-56 320-20 560 30v140H0Z" opacity="0.55" />
                <path fill="#ff9ecb" d="M180 40c220-70 340-20 520 30 210 58 340 10 740-20v90C1120 180 980 150 760 110 520 66 360 90 180 150Z" opacity="0.45" />
            </svg>
            <svg className="rh-onda rh-onda-base" viewBox="0 0 1440 220" preserveAspectRatio="none">
                <path fill="#ffd0e8" d="M0 90c220 70 380 40 560-10 200-56 360-20 560 40 120 36 220 20 320-10v110H0Z" opacity="0.7" />
                <path fill="#ffb3d6" d="M0 150c260 40 420-20 640-30 240-12 380 40 800 10v90H0Z" opacity="0.55" />
            </svg>
        </div>
    );
}

function Prancheta() {
    return (
        <svg className="rh-sol-arte" viewBox="0 0 220 150" aria-hidden="true">
            <ellipse cx="150" cy="128" rx="58" ry="10" fill="#ffd0e8" />
            <rect x="108" y="18" width="78" height="104" rx="10" fill="#fff" stroke="#ff2f92" strokeWidth="3" />
            <rect x="128" y="10" width="38" height="16" rx="5" fill="#ff2f92" />
            <path d="M122 46h50M122 62h40M122 78h46" stroke="#f9a8d4" strokeWidth="4" strokeLinecap="round" />
            <circle cx="164" cy="46" r="6" fill="#ffe4f1" stroke="#ff2f92" />
            <path d="M161 46l2 2 4-5" stroke="#ff2f92" strokeWidth="1.6" fill="none" />
            <circle cx="164" cy="62" r="6" fill="#ffe4f1" stroke="#ff2f92" />
            <path d="M161 62l2 2 4-5" stroke="#ff2f92" strokeWidth="1.6" fill="none" />
            <circle cx="164" cy="78" r="6" fill="#ffe4f1" stroke="#ff2f92" />
            <path d="M161 78l2 2 4-5" stroke="#ff2f92" strokeWidth="1.6" fill="none" />
            <circle cx="62" cy="58" r="16" fill="#ff8ac4" />
            <path d="M36 108c2-22 12-32 26-32s24 10 26 32" fill="#ff2f92" />
            <circle cx="98" cy="64" r="14" fill="#c084fc" />
            <path d="M76 112c2-18 10-28 22-28s20 10 22 28" fill="#a855f7" />
        </svg>
    );
}

export default function RhSolicitacao() {
    const equipe = useMemo(() => listarFuncionarios(), []);
    const arquivoRef = useRef(null);
    const [funcId, setFuncId] = useState(String(equipe[0]?.id || ""));
    const [tipo, setTipo] = useState("");
    const [assunto, setAssunto] = useState("");
    const [detalhe, setDetalhe] = useState("");
    const [anexos, setAnexos] = useState([]);
    const [arrastando, setArrastando] = useState(false);
    const [erro, setErro] = useState("");
    const [tick, setTick] = useState(0);
    const [busca, setBusca] = useState("");
    const [filtro, setFiltro] = useState("");
    const [aberta, setAberta] = useState(null);

    const lista = useMemo(() => listarSolicitacoes(), [tick]);
    const visiveis = useMemo(() => {
        const texto = busca.trim().toLowerCase();
        return lista.filter((item) => {
            if (filtro && item.situacao !== filtro) {
                return false;
            }
            if (!texto) {
                return true;
            }
            return [item.numero, item.assunto, item.tipoSolicitacao, item.nome]
                .join(" ")
                .toLowerCase()
                .includes(texto);
        });
    }, [lista, busca, filtro]);

    useEffect(() => {
        if (!aberta) {
            return undefined;
        }
        function fechar(ev) {
            if (ev.key === "Escape") {
                setAberta(null);
            }
        }
        window.addEventListener("keydown", fechar);
        return () => window.removeEventListener("keydown", fechar);
    }, [aberta]);

    function aceitarArquivos(files) {
        const proximos = [];
        const falhas = [];
        Array.from(files || []).forEach((file) => {
            const nome = file.name || "arquivo";
            const okTipo = /\.(pdf|png|jpe?g)$/i.test(nome);
            if (!okTipo) {
                falhas.push(`${nome}: use PDF, JPG ou PNG.`);
                return;
            }
            if (file.size > 10 * 1024 * 1024) {
                falhas.push(`${nome}: passa de 10 MB.`);
                return;
            }
            proximos.push({ nome, tamanho: file.size });
        });
        if (falhas.length) {
            setErro(falhas[0]);
        } else {
            setErro("");
        }
        if (proximos.length) {
            setAnexos((atual) => [...atual, ...proximos].slice(0, 8));
        }
    }

    function salvar(ev) {
        ev.preventDefault();
        if (!funcId || !tipo || !assunto.trim()) {
            setErro("Informe empregado, tipo e assunto.");
            return;
        }
        const pessoa = equipe.find((f) => String(f.id) === String(funcId));
        const agora = new Date();
        const iso = agora.toISOString();
        salvarMovimento({
            id: Date.now(),
            tipo: "solicitacao",
            numero: proximoNumero(lista),
            funcId: Number(funcId),
            nome: pessoa?.nome || "",
            tipoSolicitacao: tipo,
            assunto: assunto.trim(),
            detalhe: detalhe.trim(),
            situacao: "andamento",
            data: iso.slice(0, 10),
            quando: iso,
            atualizado: iso,
            anexos
        });
        setAssunto("");
        setDetalhe("");
        setTipo("");
        setAnexos([]);
        setErro("");
        setTick((n) => n + 1);
    }

    return (
        <div className="rh-page rh-sol">
            <Ondas />
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/rh">RH</Link>
                <span>›</span>
                <span>Solicitação Geral</span>
            </nav>

            <header className="rh-sol-hero">
                <span className="rh-tile-ico rh-sol-hero-ico">
                    <FilePlus size={22} strokeWidth={1.8} />
                </span>
                <div>
                    <h2>Solicitação Geral</h2>
                    <p>Lançamento de solicitações e registros de ocorrências, documentos e demandas do RH.</p>
                </div>
                <Prancheta />
            </header>

            <form className="rh-sol-card" onSubmit={salvar}>
                <h3>
                    <FilePlus size={16} />
                    Nova Solicitação
                </h3>
                <div className="rh-sol-grid">
                    <label>
                        <span className="rh-sol-req">Empregado</span>
                        <select value={funcId} onChange={(e) => setFuncId(e.target.value)} required>
                            {equipe.map((f) => (
                                <option key={f.id} value={f.id}>{f.matricula} – {f.nome}</option>
                            ))}
                        </select>
                    </label>
                    <label>
                        <span className="rh-sol-req">Tipo de Solicitação</span>
                        <select value={tipo} onChange={(e) => setTipo(e.target.value)} required>
                            <option value="">Selecione o tipo</option>
                            {TIPOS.map((item) => (
                                <option key={item} value={item}>{item}</option>
                            ))}
                        </select>
                    </label>
                    <label>
                        <span className="rh-sol-req">Assunto</span>
                        <span className="rh-sol-field">
                            <Pencil size={15} />
                            <input
                                value={assunto}
                                onChange={(e) => setAssunto(e.target.value)}
                                placeholder="Informe um assunto da solicitação"
                                required
                            />
                        </span>
                    </label>
                    <label>
                        <span>Detalhe / Descrição</span>
                        <span className="rh-sol-field">
                            <FileText size={15} />
                            <input
                                value={detalhe}
                                onChange={(e) => setDetalhe(e.target.value)}
                                placeholder="Descreva a solicitação com mais detalhes..."
                            />
                        </span>
                    </label>

                    <div className="rh-sol-anexos">
                        <h4>
                            <Paperclip size={15} />
                            Anexos <em>(opcional)</em>
                        </h4>
                        <button
                            type="button"
                            className={`rh-sol-drop${arrastando ? " is-over" : ""}`}
                            onClick={() => arquivoRef.current?.click()}
                            onDragOver={(ev) => {
                                ev.preventDefault();
                                setArrastando(true);
                            }}
                            onDragLeave={() => setArrastando(false)}
                            onDrop={(ev) => {
                                ev.preventDefault();
                                setArrastando(false);
                                aceitarArquivos(ev.dataTransfer.files);
                            }}
                        >
                            <CloudUpload size={28} />
                            <span>
                                <strong>Arraste e solte os arquivos aqui ou clique para selecionar</strong>
                                <small>PDF, JPG, PNG (máx. 10 MB por arquivo)</small>
                            </span>
                        </button>
                        <input
                            ref={arquivoRef}
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                            multiple
                            hidden
                            onChange={(ev) => {
                                aceitarArquivos(ev.target.files);
                                ev.target.value = "";
                            }}
                        />
                        {anexos.length ? (
                            <ul className="rh-sol-arquivos">
                                {anexos.map((arq, i) => (
                                    <li key={`${arq.nome}-${i}`}>
                                        <span>{arq.nome}</span>
                                        <button type="button" onClick={() => setAnexos((atual) => atual.filter((_, n) => n !== i))} aria-label={`Remover ${arq.nome}`}>
                                            <X size={14} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                    </div>

                    <div className="rh-sol-tipos">
                        <h4>
                            <Filter size={15} />
                            Tipos mais utilizados
                        </h4>
                        <div className="rh-sol-chips">
                            {ATALHOS.map((atalho) => {
                                const Icon = atalho.Icon;
                                return (
                                    <button
                                        key={atalho.id}
                                        type="button"
                                        className={tipo === atalho.id ? "is-on" : ""}
                                        onClick={() => setTipo(atalho.id)}
                                    >
                                        <Icon size={14} />
                                        {atalho.nome}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {erro ? <p className="rh-erro">{erro}</p> : null}

                <div className="rh-sol-acoes">
                    <button type="submit" className="rh-sol-salvar">
                        <Save size={16} />
                        Salvar Solicitação
                    </button>
                    <Link to="/rh" className="rh-sol-voltar">
                        <ArrowLeft size={16} />
                        Voltar
                    </Link>
                </div>
            </form>

            <section className="rh-sol-card rh-sol-lista">
                <header>
                    <div>
                        <h3>
                            <FileText size={16} />
                            Minhas Solicitações
                        </h3>
                        <p>Acompanhe o histórico das suas solicitações.</p>
                    </div>
                    <div className="rh-sol-ferramentas">
                        <label className="rh-sol-busca">
                            <Search size={15} />
                            <input
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                                placeholder="Pesquisar por assunto, número ou tipo..."
                            />
                        </label>
                        <label className="rh-sol-filtro">
                            <Filter size={15} />
                            <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar solicitações">
                                {SITUACOES.map((item) => (
                                    <option key={item.id || "todas"} value={item.id}>{item.nome}</option>
                                ))}
                            </select>
                        </label>
                    </div>
                </header>
                <div className="rh-sol-tabela-wrap">
                    <table className="rh-sol-tabela">
                        <thead>
                            <tr>
                                <th>Nº</th>
                                <th>Data</th>
                                <th>Assunto</th>
                                <th>Tipo</th>
                                <th>Situação</th>
                                <th>Última Atualização</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visiveis.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>Nenhuma solicitação encontrada.</td>
                                </tr>
                            ) : visiveis.map((item) => {
                                const Icon = iconeTipo(item.tipoSolicitacao);
                                const SitIcon = item.situacao === "concluida" ? Check : item.situacao === "negada" ? X : Clock;
                                return (
                                    <tr key={item.id}>
                                        <td className="rh-sol-num">{item.numero}</td>
                                        <td>{dataBr(item.data)}</td>
                                        <td>{item.assunto}</td>
                                        <td>
                                            <span className="rh-sol-tipo">
                                                <Icon size={14} />
                                                {item.tipoSolicitacao}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`rh-sit is-${item.situacao}`}>
                                                <SitIcon size={13} />
                                                {ROTULO_SIT[item.situacao] || item.situacao}
                                            </span>
                                        </td>
                                        <td>{dataHoraBr(item.atualizado)}</td>
                                        <td>
                                            <button type="button" className="rh-sol-olho" aria-label={`Ver ${item.numero}`} onClick={() => setAberta(item)}>
                                                <Eye size={15} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>

            {aberta ? (
                <div className="rh-sol-modal" role="presentation" onClick={() => setAberta(null)}>
                    <div className="rh-sol-dialog" role="dialog" aria-modal="true" aria-labelledby="rh-sol-titulo" onClick={(ev) => ev.stopPropagation()}>
                        <header>
                            <h3 id="rh-sol-titulo">{aberta.assunto}</h3>
                            <button type="button" onClick={() => setAberta(null)} aria-label="Fechar">
                                <X size={16} />
                            </button>
                        </header>
                        <dl>
                            <div><dt>Número</dt><dd>{aberta.numero}</dd></div>
                            <div><dt>Empregado</dt><dd>{aberta.nome || "—"}</dd></div>
                            <div><dt>Tipo</dt><dd>{aberta.tipoSolicitacao}</dd></div>
                            <div><dt>Situação</dt><dd>{ROTULO_SIT[aberta.situacao] || aberta.situacao}</dd></div>
                            <div><dt>Aberta em</dt><dd>{dataBr(aberta.data)}</dd></div>
                            <div><dt>Atualizada</dt><dd>{dataHoraBr(aberta.atualizado)}</dd></div>
                        </dl>
                        <p>{aberta.detalhe || "Sem descrição."}</p>
                        {aberta.anexos.length ? (
                            <ul>
                                {aberta.anexos.map((arq) => (
                                    <li key={arq.nome}>{arq.nome}</li>
                                ))}
                            </ul>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
