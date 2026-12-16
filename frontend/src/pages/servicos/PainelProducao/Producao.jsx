import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import {
    BarChart3,
    CalendarDays,
    CheckCircle2,
    ChevronRight,
    FileText,
    Image as ImageIcon,
    Package,
    Palette,
    Plus,
    Scissors,
    Search,
    SlidersHorizontal,
    Truck
} from "lucide-react";

import {
    MESES,
    dataBr,
    isoDate,
    moeda,
    setorDaSituacao,
    totalLiquido
} from "../../../constants/ordensServico";
import { SETORES_OS } from "../../../constants/tecnicos";
import ROTAS from "../../../constants/rotas";
import { atualizarOS, listarOS } from "../../../services/os.service";

import "../../../styles/pages/painel-producao.css";

const QUADRO = [
    { id: "EM_ABERTO", label: "Em aberto", cor: "#F0C400", Icone: FileText },
    { id: "ARTE", label: "Em criação da arte", cor: "#F97316", Icone: Palette },
    { id: "CONFERENCIA", label: "Conferência", cor: "#FB7185", Icone: ImageIcon },
    { id: "AGUARDANDO_APROVACAO", label: "Aguardando aprovação", cor: "#FF2F92", Icone: CheckCircle2 },
    { id: "CONCLUIDO", label: "Concluído", cor: "#C4B5FD", Icone: Package },
    { id: "FINALIZADA", label: "Finalizado", cor: "#3B82F6", Icone: CheckCircle2 },
    { id: "ENVIADO", label: "Enviado", cor: "#22C55E", Icone: Truck },
    { id: "CANCELADA", label: "Cancelada", cor: "#EF4444", Icone: Scissors }
];

const FECHADOS = new Set(["CONCLUIDO", "FINALIZADA", "ENVIADO", "CANCELADA"]);
const LOTE = 40;

const ROTULO = Object.fromEntries(QUADRO.map((coluna) => [coluna.id, coluna]));

function rotuloDia(iso) {
    const [ano, mes, dia] = String(iso || "").split("-");
    const nome = MESES[Number(mes) - 1] || "";
    const texto = `${dia} de ${nome} de ${ano}`;
    return iso === isoDate(new Date()) ? `Hoje, ${texto}` : texto;
}

function mesAtual() {
    return isoDate(new Date()).slice(0, 7);
}

function rotuloMes(ym) {
    const [ano, mes] = String(ym || "").split("-");
    const nome = MESES[Number(mes) - 1] || "";
    return nome && ano ? `${nome} ${ano}` : "Mês";
}

function mesDaOS(os) {
    return String(os?.dataAbertura || os?.dataInicio || "").slice(0, 7);
}

function setorDa(os) {
    return setorDaSituacao(os?.status);
}

function resumo(os) {
    const item = (os?.itens || []).map((linha) => linha?.descricao).find(Boolean);
    return item || os?.descricao || os?.equipamento || "Sem descrição";
}

function valorDa(os) {
    if ((os?.itens || []).length) {
        const liquido = totalLiquido(os);
        if (liquido > 0) {
            return liquido;
        }
    }
    return Number(os?.valor || 0);
}

function miniatura(os) {
    const anexo = (os?.anexos || []).find((item) => /^data:image|^https?:/i.test(String(item?.dataUrl || item?.url || "")));
    if (anexo) {
        return anexo.dataUrl || anexo.url;
    }
    const item = (os?.itens || []).find((linha) => linha?.imagem || linha?.foto);
    return item?.imagem || item?.foto || "";
}

function atrasada(os, ref) {
    if (FECHADOS.has(setorDa(os))) {
        return false;
    }
    return Boolean(os?.dataPrevisao) && os.dataPrevisao < ref;
}

export default function Producao() {
    const navigate = useNavigate();
    const dataInput = useRef(null);
    const filtroRef = useRef(null);
    const arrastou = useRef(false);
    const [ordens, setOrdens] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [aviso, setAviso] = useState("");
    const [busca, setBusca] = useState("");
    const [dataRef, setDataRef] = useState(() => isoDate(new Date()));
    const [mesRef, setMesRef] = useState(mesAtual);
    const [setorId, setSetorId] = useState("");
    const [soAtrasadas, setSoAtrasadas] = useState(false);
    const [filtrosAbertos, setFiltrosAbertos] = useState(false);
    const [lotes, setLotes] = useState({});

    useEffect(() => {
        carregar();
    }, []);

    useEffect(() => {
        function fechar(evento) {
            if (filtroRef.current && !filtroRef.current.contains(evento.target)) {
                setFiltrosAbertos(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    async function carregar() {
        setCarregando(true);
        try {
            setOrdens(await listarOS());
            setAviso("");
        } catch (erro) {
            console.error(erro);
            setOrdens([]);
            setAviso("Não foi possível ler as ordens de serviço.");
        } finally {
            setCarregando(false);
        }
    }

    const painel = ordens;
    const texto = busca.trim().toLowerCase();

    function casaBusca(os) {
        if (!texto) {
            return true;
        }
        const itens = (os.itens || []).map((linha) => linha?.descricao).join(" ");
        return [os.numero, os.id, os.cliente, os.fantasia, os.descricao, os.equipamento, itens]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(texto);
    }

    function cardEntra(os) {
        if (!casaBusca(os)) {
            return false;
        }
        if (mesRef && mesDaOS(os) !== mesRef) {
            return false;
        }
        if (soAtrasadas && !atrasada(os, dataRef)) {
            return false;
        }
        return true;
    }

    function colunaEntra(id) {
        if (setorId && id !== setorId) {
            return false;
        }
        return true;
    }

    const colunas = useMemo(() => {
        return QUADRO.filter((coluna) => colunaEntra(coluna.id)).map((coluna) => ({
            ...coluna,
            itens: painel.filter((os) => setorDa(os) === coluna.id && cardEntra(os))
        }));
    }, [painel, texto, setorId, soAtrasadas, dataRef, mesRef]);

    function limparFiltros() {
        setSetorId("");
        setSoAtrasadas(false);
        setBusca("");
        setMesRef(mesAtual());
        setFiltrosAbertos(false);
    }

    async function onDragEnd(result) {
        const mudou = result.destination && result.destination.droppableId !== result.source.droppableId;
        if (!mudou) {
            return;
        }
        arrastou.current = true;
        setTimeout(() => {
            arrastou.current = false;
        }, 80);
        const os = ordens.find((item) => String(item.id) === result.draggableId);
        const destino = SETORES_OS.find((setor) => setor.id === result.destination.droppableId);
        if (!os || !destino) {
            return;
        }
        const historicoWorkflow = [
            ...(os.historicoWorkflow || []),
            { setor: destino.id, status: destino.status, em: new Date().toISOString() }
        ];
        const atualizada = {
            ...os,
            status: destino.status,
            setorAtual: destino.id,
            dataConclusao: destino.id === "ENVIADO" || destino.id === "FINALIZADA"
                ? (os.dataConclusao || dataRef)
                : os.dataConclusao,
            historicoWorkflow
        };
        setOrdens((lista) => lista.map((item) => (item.id === os.id ? atualizada : item)));
        try {
            await atualizarOS(os.id, atualizada);
            setAviso("");
        } catch (erro) {
            console.error(erro);
            setAviso("Não foi possível encaminhar a OS.");
            carregar();
        }
    }

    function abrir(os) {
        if (arrastou.current) {
            return;
        }
        navigate(`${ROTAS.ORDEM_SERVICO}#edit/${os.id}`);
    }

    const filtrosAtivos = Boolean(setorId || soAtrasadas || texto || mesRef !== mesAtual());

    return (
        <div className="pp-page">
            <header className="pp-head">
                <div>
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>Início</Link>
                        <ChevronRight size={12} />
                        <span>Serviços</span>
                        <ChevronRight size={12} />
                        <span className="is-current">Painel de produção</span>
                    </nav>
                    <div className="pp-title">
                        <span className="pp-title-ico" aria-hidden="true">
                            <BarChart3 size={22} />
                        </span>
                        <div>
                            <h1>Painel de Produção</h1>
                            <p>Acompanhe o andamento das ordens de produção entre os setores.</p>
                        </div>
                    </div>
                </div>
                <div className="pp-tools">
                    <label className="pp-data">
                        <CalendarDays size={16} />
                        <span>{rotuloMes(mesRef)}</span>
                        <input
                            type="month"
                            value={mesRef}
                            aria-label="Filtrar por mês"
                            onChange={(evento) => setMesRef(evento.target.value || mesAtual())}
                        />
                    </label>
                    <label className="pp-data">
                        <CalendarDays size={16} />
                        <span>{rotuloDia(dataRef)}</span>
                        <input
                            ref={dataInput}
                            type="date"
                            value={dataRef}
                            aria-label="Data de referência das atrasadas"
                            onChange={(evento) => {
                                const proxima = evento.target.value || isoDate(new Date());
                                setDataRef(proxima);
                                setMesRef(proxima.slice(0, 7));
                            }}
                        />
                    </label>
                    <label className="pp-busca">
                        <Search size={16} />
                        <input
                            value={busca}
                            onChange={(evento) => setBusca(evento.target.value)}
                            placeholder="Buscar OS, cliente ou produto..."
                            aria-label="Buscar OS, cliente ou produto"
                        />
                    </label>
                    <div className="pp-filtro-wrap" ref={filtroRef}>
                        <button
                            type="button"
                            className={setorId || soAtrasadas ? "is-on" : ""}
                            onClick={() => setFiltrosAbertos((aberto) => !aberto)}
                        >
                            <SlidersHorizontal size={16} />
                            Filtros
                        </button>
                        {filtrosAbertos ? (
                            <div className="pp-pop" role="dialog" aria-label="Filtros do painel">
                                <label>
                                    Setor
                                    <select value={setorId} onChange={(evento) => setSetorId(evento.target.value)}>
                                        <option value="">Todos os setores</option>
                                        {QUADRO.map((coluna) => (
                                            <option key={coluna.id} value={coluna.id}>{coluna.label}</option>
                                        ))}
                                    </select>
                                </label>
                                <label className="pp-check">
                                    <input
                                        type="checkbox"
                                        checked={soAtrasadas}
                                        onChange={(evento) => setSoAtrasadas(evento.target.checked)}
                                    />
                                    Somente atrasadas
                                </label>
                                <button type="button" onClick={limparFiltros}>Limpar filtros</button>
                            </div>
                        ) : null}
                    </div>
                    <button type="button" className="pp-nova" onClick={() => navigate(`${ROTAS.ORDEM_SERVICO}#add`)}>
                        <Plus size={16} />
                        Nova OS
                    </button>
                </div>
            </header>

            {aviso ? <p className="pp-aviso" role="status">{aviso}</p> : null}

            {filtrosAtivos ? (
                <div className="pp-recorte">
                    <span>
                        {colunas.reduce((acc, coluna) => acc + coluna.itens.length, 0)} OS no recorte
                    </span>
                    <button type="button" onClick={limparFiltros}>Limpar</button>
                </div>
            ) : null}

        <DragDropContext onDragEnd={onDragEnd}>
                <div className="pp-board">
                    {colunas.map((coluna) => (
                        <Coluna
                            key={coluna.id}
                            coluna={coluna}
                            carregando={carregando}
                            limite={lotes[coluna.id] || LOTE}
                            onMais={() => setLotes((atual) => ({
                                ...atual,
                                [coluna.id]: (atual[coluna.id] || LOTE) + LOTE
                            }))}
                            onAbrir={abrir}
                        />
                    ))}
                </div>
            </DragDropContext>
        </div>
    );
}

function Coluna({ coluna, carregando, limite, onMais, onAbrir }) {
    const Icone = coluna.Icone;
    const visiveis = coluna.itens.slice(0, limite);
    return (
        <Droppable droppableId={coluna.id}>
            {(provided, snapshot) => (
                <section
                    className={`pp-col${snapshot.isDraggingOver ? " is-over" : ""}`}
                    style={{ "--pp-cor": coluna.cor }}
                >
                    <header className="pp-col-head">
                        <i />
                        <strong>{coluna.label}</strong>
                        <em>{coluna.itens.length}</em>
                    </header>
                    <div
                        className="pp-col-body"
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                    >
                        {carregando ? <CardEsqueleto /> : null}
                        {!carregando && coluna.itens.length === 0 ? (
                            <div className="pp-empty">
                                <span><Icone size={22} /></span>
                                <strong>Nenhuma OS</strong>
                                <small>Arraste uma ordem para cá</small>
                            </div>
                        ) : null}
                        {visiveis.map((os, index) => (
                            <Draggable key={os.id} draggableId={String(os.id)} index={index}>
                                {(drag, estado) => (
                                    <div
                                        ref={drag.innerRef}
                                        {...drag.draggableProps}
                                        {...drag.dragHandleProps}
                                        className={estado.isDragging ? "is-drag" : ""}
                                        onClick={() => onAbrir(os)}
                                    >
                                        <CardOS os={os} />
                                    </div>
                                )}
                            </Draggable>
                        ))}
                        {provided.placeholder}
                        {coluna.itens.length > visiveis.length ? (
                            <button type="button" className="pp-mais" onClick={onMais}>
                                Mostrar mais ({coluna.itens.length - visiveis.length})
                            </button>
                        ) : null}
                    </div>
                </section>
            )}
        </Droppable>
    );
}

function CardOS({ os }) {
    const coluna = ROTULO[setorDa(os)] || QUADRO[0];
    const foto = miniatura(os);
    const data = dataBr(os.dataAbertura || os.dataPrevisao);
    return (
        <article className="pp-card" style={{ "--pp-cor": coluna.cor }}>
            <div>
                <b>OS #{os.numero || os.id}</b>
                <strong>{os.cliente || os.fantasia || "Sem cliente"}</strong>
                <p>{resumo(os)}</p>
                <em>{coluna.label}</em>
                <span className="pp-preco">R$ {moeda(valorDa(os))}</span>
                {data ? <time>{data}</time> : null}
            </div>
            {foto ? (
                <img src={foto} alt="" />
            ) : (
                <span className="pp-thumb" aria-hidden="true">
                    <ImageIcon size={18} />
                </span>
            )}
        </article>
    );
}

function CardEsqueleto() {
    return (
        <div className="pp-card pp-skeleton" aria-hidden="true">
            <div>
                <b />
                <strong />
                <p />
            </div>
        </div>
    );
}
