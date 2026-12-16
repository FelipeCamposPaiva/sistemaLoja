import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
    ArrowLeftRight,
    Box,
    CalendarDays,
    Check,
    CircleMinus,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Columns3,
    Copy,
    Download,
    FileCode2,
    FileSpreadsheet,
    FileText,
    Filter,
    Mail,
    MoreHorizontal,
    Plus,
    Printer,
    Search,
    Share2,
    Tag,
    Trash2,
    Undo2,
    Upload,
    Wallet,
    X
} from "lucide-react";

import GatoPlug from "../../ferramentas/GatoPlug";
import {
    ACOES_MASSA_DESTAQUE,
    ACOES_MASSA_MENU,
    ACOES_MENU_OS,
    CORES_SITUACAO_MENU,
    COLUNAS_CONFIG_OS,
    COLUNAS_OS,
    FILTROS_OS_VAZIO,
    MESES,
    SITUACOES,
    abaDaSituacao,
    acoesLinhaPermitidas,
    dataBr,
    isoDate,
    moeda,
    chaveOrigemVenda,
    nomesTecnicos,
    rotuloSituacao,
    situacaoMeta,
    tituloNome
} from "../../../constants/ordensServico";
import { EMPRESA_CONTA, lerConta } from "../../../constants/conta";
import { listarTecnicos } from "../../../constants/tecnicos";
import {
    atualizarOS,
    atualizarStatusOS,
    buscarOS,
    excluirOS,
    listarOS
} from "../../../services/os.service";
import { consumirOS, estornarConsumoOS, listarConsumos, salvarConsumo } from "../../../services/osConsumo.service";
import { registrarOsCaixa } from "../../../services/caixa.service";
import ROTAS from "../../../constants/rotas";
import { lerContatos } from "../../../constants/contatos";
import NovaOS from "./NovaOS";
import { baixarPdfListaOS, baixarPdfMultiplaOS, baixarPdfOS, nomeArquivoPdfOS } from "./osPdf";

import "../../../styles/layout/app-shell.css";
import "../../../styles/pages/indice.css";
import "../../../styles/pages/ferramentas.css";
import "../../../styles/pages/clientes.css";
import "../../../styles/pages/produtos.css";
import "../../../styles/pages/os.css";
import "../../../styles/pages/ordem-servicos.css";

const COLUNAS_KEY = "erp-os-colunas-v4";
const COLUNAS_PADRAO = ["numero", "data", "prevista", "conclusao", "cliente", "fantasia", "total", "equipamento", "marcadores", "integracoes"];
const HOJE = new Date();

function filtrosAtivos(f) {
    return Object.values(f || {}).some((v) => String(v || "").trim() !== "");
}

function periodoPadrao() {
    return {
        modo: "nenhum",
        campo: "entrada",
        mes: HOJE.getMonth(),
        ano: HOJE.getFullYear(),
        dia: isoDate(HOJE),
        de: isoDate(HOJE),
        ate: isoDate(HOJE)
    };
}

function dataCampo(os, campo) {
    if (campo === "prevista") {
        return os.dataPrevisao;
    }
    if (campo === "conclusao") {
        return os.dataConclusao;
    }
    return os.dataAbertura;
}

function passaPeriodo(os, periodo) {
    if (periodo.modo === "nenhum") {
        return true;
    }
    const iso = isoDate(dataCampo(os, periodo.campo));
    if (!iso) {
        return false;
    }
    if (periodo.modo === "mes") {
        const d = new Date(`${iso}T12:00:00`);
        return d.getMonth() === periodo.mes && d.getFullYear() === periodo.ano;
    }
    if (periodo.modo === "dia") {
        return iso === periodo.dia;
    }
    if (periodo.modo === "intervalo") {
        return iso >= periodo.de && iso <= periodo.ate;
    }
    return true;
}

function rotuloPeriodo(periodo) {
    if (periodo.modo === "nenhum") {
        return "por período";
    }
    if (periodo.modo === "dia") {
        const iso = isoDate(periodo.dia);
        if (!iso) {
            return "por período";
        }
        const [, mes, dia] = iso.split("-");
        return `${dia} ${MESES[Number(mes) - 1]}`;
    }
    if (periodo.modo === "intervalo") {
        const de = isoDate(periodo.de);
        const ate = isoDate(periodo.ate);
        if (!de || !ate) {
            return "intervalo";
        }
        const [anoDe, mesDe] = de.split("-");
        const [anoAte, mesAte] = ate.split("-");
        const nomeDe = MESES[Number(mesDe) - 1];
        const nomeAte = MESES[Number(mesAte) - 1];
        if (anoDe === anoAte && mesDe === mesAte) {
            return nomeDe;
        }
        if (anoDe === anoAte) {
            return `${nomeDe} – ${nomeAte}`;
        }
        return `${nomeDe} ${anoDe} – ${nomeAte} ${anoAte}`;
    }
    return MESES[periodo.mes];
}

function mudarMes(periodo, delta) {
    const d = new Date(periodo.ano, periodo.mes + delta, 1);
    return { ...periodo, mes: d.getMonth(), ano: d.getFullYear() };
}

function mudarDia(periodo, delta) {
    const d = new Date(`${periodo.dia || isoDate(HOJE)}T12:00:00`);
    d.setDate(d.getDate() + delta);
    return { ...periodo, dia: isoDate(d) };
}

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

function isoDeBr(texto) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(texto || ""));
    if (!m) {
        return "";
    }
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    const ano = Number(m[3]);
    const dt = new Date(ano, mes - 1, dia);
    if (dt.getFullYear() !== ano || dt.getMonth() !== mes - 1 || dt.getDate() !== dia) {
        return "";
    }
    return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function partesDeIso(iso) {
    const s = isoDate(iso) || isoDate(HOJE);
    const [ano, mes, dia] = s.split("-");
    return { dia, mes, ano };
}

function isoDasPartes(partes) {
    if (!partes || !/^\d{1,2}$/.test(partes.dia) || !/^\d{1,2}$/.test(partes.mes) || !/^\d{4}$/.test(partes.ano)) {
        return "";
    }
    return isoDeBr(`${partes.dia.padStart(2, "0")}/${partes.mes.padStart(2, "0")}/${partes.ano}`);
}

function celulasCalendario(ano, mes) {
    const inicio = new Date(ano, mes, 1).getDay();
    const total = new Date(ano, mes + 1, 0).getDate();
    const celulas = [];
    for (let i = 0; i < inicio; i += 1) {
        celulas.push(null);
    }
    for (let dia = 1; dia <= total; dia += 1) {
        celulas.push(dia);
    }
    return celulas;
}

function iniciarModoPeriodo(periodo, modo) {
    if (modo === "nenhum") {
        return { ...periodo, modo };
    }
    if (modo === "dia") {
        return { ...periodo, modo, dia: periodo.dia || isoDate(HOJE) };
    }
    if (modo === "mes") {
        return { ...periodo, modo, mes: periodo.mes ?? HOJE.getMonth(), ano: periodo.ano || HOJE.getFullYear() };
    }
    const inicio = new Date(HOJE.getFullYear(), HOJE.getMonth(), 1);
    const fim = new Date(HOJE.getFullYear(), HOJE.getMonth() + 1, 0);
    return {
        ...periodo,
        modo,
        de: periodo.de && periodo.modo === "intervalo" ? periodo.de : isoDate(inicio),
        ate: periodo.ate && periodo.modo === "intervalo" ? periodo.ate : isoDate(fim)
    };
}

function colunasSalvas() {
    try {
        const bruto = JSON.parse(localStorage.getItem(COLUNAS_KEY) || "null");
        if (Array.isArray(bruto) && bruto.length) {
            return bruto;
        }
    } catch {
        /* ignore */
    }
    return [...COLUNAS_PADRAO];
}

function faixasPagina(atual, total) {
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => ({ tipo: "pagina", n: i + 1 }));
    }
    let de = 2;
    let ate = 5;
    if (atual > 4 && atual < total - 3) {
        de = atual - 1;
        ate = atual + 1;
    } else if (atual >= total - 3) {
        de = Math.max(2, total - 4);
        ate = total - 1;
    }
    const itens = [{ tipo: "pagina", n: 1 }];
    if (de > 2) {
        itens.push({ tipo: "reticencias", id: "antes" });
    }
    for (let n = de; n <= ate; n += 1) {
        itens.push({ tipo: "pagina", n });
    }
    if (ate < total - 1) {
        itens.push({ tipo: "reticencias", id: "depois" });
    }
    itens.push({ tipo: "pagina", n: total });
    return itens;
}

function valorOrdem(os, campo) {
    if (campo === "numero") {
        const n = Number(String(os.numero || os.id || "").replace(/\D/g, ""));
        return Number.isFinite(n) ? n : 0;
    }
    if (campo === "data") {
        return isoDate(os.dataAbertura) || "";
    }
    if (campo === "prevista") {
        return isoDate(os.dataPrevisao) || "";
    }
    if (campo === "conclusao") {
        return isoDate(os.dataConclusao) || "";
    }
    if (campo === "total") {
        return Number(os.valor || 0);
    }
    if (campo === "cliente") {
        return String(os.cliente || "").toLowerCase();
    }
    if (campo === "fantasia") {
        return String(os.fantasia || "").toLowerCase();
    }
    if (campo === "equipamento") {
        return String(os.equipamento || "").toLowerCase();
    }
    if (campo === "marcadores") {
        return String(os.marcadores || "").toLowerCase();
    }
    if (campo === "tecnicos") {
        return nomesTecnicos(os).toLowerCase();
    }
    if (campo === "setor") {
        return String(os.setorAtual || os.status || "").toLowerCase();
    }
    return "";
}

function contatoDaOS(os) {
    const todos = lerContatos();
    if (os?.clienteId) {
        const porId = todos.find((c) => String(c.id) === String(os.clienteId));
        if (porId) {
            return porId;
        }
    }
    const nome = String(os?.cliente || "").trim().toLowerCase();
    if (!nome) {
        return null;
    }
    return todos.find((c) => String(c.nome || "").trim().toLowerCase() === nome) || null;
}

function foneWa(raw) {
    const digitos = String(raw || "").replace(/\D/g, "");
    if (!digitos) {
        return "";
    }
    return digitos.startsWith("55") ? digitos : `55${digitos}`;
}

function linkCompartilharOS(os) {
    return `${window.location.origin}/ordem_servicos#edit/${os.id}`;
}

function mensagemCompartilharOS(os, contato) {
    const cpf = contato?.cpfCnpj || os.cpfCnpj || "—";
    return [
        `${os.cliente || "—"}: Nome do cliente`,
        `${cpf}: CNPJ/CPF do cliente`,
        `${os.numero || os.id}: Nº da ordem de serviço`,
        `${dataBr(os.dataAbertura) || "—"}: Data de entrada da OS`,
        `${dataBr(os.dataPrevisao) || "—"}: Data prevista da OS`,
        `${os.hora || "—"}: Hora prevista da OS`,
        "",
        "Segue a ordem de servico. Qualquer dúvida entrar em contato."
    ].join("\n");
}

function abrirCompartilharOS(os) {
    const contato = contatoDaOS(os);
    return {
        os,
        email: contato?.email || contato?.emailNfe || os.email || "",
        celular: contato?.celular || contato?.telefone || os.telefone || "",
        mensagem: mensagemCompartilharOS(os, contato),
        linkOn: false,
        link: linkCompartilharOS(os),
        avancado: false
    };
}

function exportarCsv(lista) {
    const linhas = [["Número", "Data", "Data prevista", "Conclusão", "Cliente", "Fantasia", "Total", "Equipamento", "Marcadores", "Situação"].join(";")];
    lista.forEach((os) => {
        linhas.push([
            os.numero, dataBr(os.dataAbertura), dataBr(os.dataPrevisao), dataBr(os.dataConclusao),
            os.cliente, os.fantasia, moeda(os.valor), os.equipamento, os.marcadores, situacaoMeta(os.status).label
        ].map((v) => `"${String(v ?? "").replaceAll("\"", "\"\"")}"`).join(";"));
    });
    const blob = new Blob([linhas.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ordens-de-servico.csv";
    a.click();
    URL.revokeObjectURL(url);
}

export default function OrdemServico() {
    const { hash, search } = useLocation();
    if (hash === "#add" || hash.startsWith("#add")) {
        return <NovaOS key={`add${search}`} />;
    }
    const editar = String(hash).match(/^#edit\/([^/?#]+)/);
    if (editar) {
        return <NovaOS key={`edit-${editar[1]}`} id={decodeURIComponent(editar[1])} />;
    }
    return <ListaOS />;
}

function ListaOS() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const raiz = useRef(null);
    const filtroRef = useRef(null);
    const buscaRef = useRef(null);
    const tabsRef = useRef(null);
    const [lista, setLista] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busca, setBusca] = useState("");
    const [aba, setAba] = useState("em-aberto");
    const [periodo, setPeriodo] = useState(periodoPadrao);
    const [rascunhoPeriodo, setRascunhoPeriodo] = useState(periodoPadrao);
    const [calAberto, setCalAberto] = useState(false);
    const [calMes, setCalMes] = useState(HOJE.getMonth());
    const [calAno, setCalAno] = useState(HOJE.getFullYear());
    const [partesData, setPartesData] = useState(() => partesDeIso(isoDate(HOJE)));
    const parteDiaRef = useRef(null);
    const parteMesRef = useRef(null);
    const parteAnoRef = useRef(null);
    const parteNovaRef = useRef(true);
    const partesRef = useRef(partesData);
    const [aberto, setAberto] = useState(null);
    const [colunas, setColunas] = useState(colunasSalvas);
    const [rascunhoColunas, setRascunhoColunas] = useState(colunasSalvas);
    const [marcados, setMarcados] = useState([]);
    const [filtros, setFiltros] = useState(() => FILTROS_OS_VAZIO());
    const [rascunho, setRascunho] = useState(() => FILTROS_OS_VAZIO());
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(50);
    const [ordem, setOrdem] = useState({ campo: "numero", dir: "desc" });
    const [rodapeAberto, setRodapeAberto] = useState(true);
    const [previewPrint, setPreviewPrint] = useState(false);
    const [printIds, setPrintIds] = useState(null);
    const [share, setShare] = useState(null);
    /** Drawer Olist “Marcadores” — { ids, texto }. */
    const [marcadoresPainel, setMarcadoresPainel] = useState(null);
    const [salvandoMarcadores, setSalvandoMarcadores] = useState(false);
    /** Drawer Olist “Excluir ordem de serviço” — { ids }. */
    const [excluirPainel, setExcluirPainel] = useState(null);
    const [excluindo, setExcluindo] = useState(false);
    /** Quantas abas cabem na faixa; o resto vai para “mais”. */
    const [tabsVisiveis, setTabsVisiveis] = useState(SITUACOES.length);

    async function carregar() {
        setLoading(true);
        try {
            setLista(await listarOS());
        } catch (erro) {
            console.error(erro);
            setLista([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        carregar();
    }, []);

    useEffect(() => {
        setPagina(1);
    }, [busca, aba, periodo, filtros, porPagina]);

    useEffect(() => {
        partesRef.current = partesData;
    }, [partesData]);

    useEffect(() => {
        const partes = partesDeIso(rascunhoPeriodo.dia);
        partesRef.current = partes;
        setPartesData(partes);
        const iso = isoDate(rascunhoPeriodo.dia);
        if (!iso) {
            return;
        }
        const d = new Date(`${iso}T12:00:00`);
        setCalMes(d.getMonth());
        setCalAno(d.getFullYear());
    }, [rascunhoPeriodo.dia]);

    useEffect(() => {
        if (!calAberto) {
            return undefined;
        }
        function fecharCal(ev) {
            if (ev.target.closest?.(".os-dia-wrap")) {
                return;
            }
            setCalAberto(false);
        }
        document.addEventListener("mousedown", fecharCal);
        return () => document.removeEventListener("mousedown", fecharCal);
    }, [calAberto]);

    useEffect(() => {
        const equipamento = params.get("equipamento");
        if (equipamento) {
            setBusca(equipamento);
        }
        const id = params.get("contato");
        if (!id) {
            return;
        }
        const contato = lerContatos().find((item) => String(item.id) === String(id));
        if (contato?.nome) {
            setBusca(contato.nome);
        }
    }, [params]);

    useEffect(() => {
        function fechar(ev) {
            const alvo = ev.target;
            setAberto((atual) => {
                if (atual == null || atual === "colunas") {
                    return atual;
                }
                if (atual === "mes" || atual === "filtros") {
                    return filtroRef.current?.contains(alvo) ? atual : null;
                }
                if (atual === "mais" || atual === "tabs-mais") {
                    return alvo.closest?.(".ctt-drop, .os-tab-mais") ? atual : null;
                }
                if (atual === "bulk-sit" || atual === "bulk-mais") {
                    return alvo.closest?.(".os-bulk") ? atual : null;
                }
                if (alvo.closest?.(".ctt-menu, .ctt-drop")) {
                    return atual;
                }
                return null;
            });
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    const baseFiltrada = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista.filter((os) => {
            if (!passaPeriodo(os, periodo)) {
                return false;
            }
            if (filtros.cliente && !(os.cliente || "").toLowerCase().includes(filtros.cliente.toLowerCase())) {
                return false;
            }
            if (filtros.numero && !String(os.numero || os.id || "").toLowerCase().includes(filtros.numero.toLowerCase())) {
                return false;
            }
            if (filtros.serie) {
                const serie = String(os.numeroSerie || os.serie || os.equipamento || "").toLowerCase();
                if (!serie.includes(filtros.serie.toLowerCase())) {
                    return false;
                }
            }
            const ab = isoDate(os.dataAbertura) || "";
            if (filtros.dataAberturaDe && ab && ab < filtros.dataAberturaDe) return false;
            if (filtros.dataAberturaAte && ab && ab > filtros.dataAberturaAte) return false;
            const pr = isoDate(os.dataPrevisao) || "";
            if (filtros.dataPrevistaDe && pr && pr < filtros.dataPrevistaDe) return false;
            if (filtros.dataPrevistaAte && pr && pr > filtros.dataPrevistaAte) return false;
            const cc = isoDate(os.dataConclusao) || "";
            if (filtros.dataConclusaoDe && cc && cc < filtros.dataConclusaoDe) return false;
            if (filtros.dataConclusaoAte && cc && cc > filtros.dataConclusaoAte) return false;
            if (filtros.situacao && abaDaSituacao(os.status) !== filtros.situacao) {
                return false;
            }
            if (filtros.equipamento && !(os.equipamento || "").toLowerCase().includes(filtros.equipamento.toLowerCase())) {
                return false;
            }
            if (filtros.marcador === "sem" && String(os.marcadores || "").trim()) {
                return false;
            }
            if (filtros.marcador && filtros.marcador !== "sem"
                && !(os.marcadores || "").toLowerCase().includes(filtros.marcador.toLowerCase())) {
                return false;
            }
            if (filtros.tecnico) {
                const blobTec = [os.vendedor, nomesTecnicos(os)].join(" ").toLowerCase();
                if (!blobTec.includes(filtros.tecnico.toLowerCase())) {
                    return false;
                }
            }
            if (termo) {
                const blob = [
                    os.cliente, os.fantasia, os.numero, os.numeroSerie, os.serie,
                    os.descricao, os.equipamento, os.marcadores, nomesTecnicos(os)
                ].join(" ").toLowerCase();
                if (!blob.includes(termo)) {
                    return false;
                }
            }
            return true;
        });
    }, [lista, busca, periodo, filtros]);

    const marcadoresDisponiveis = useMemo(() => {
        const set = new Set();
        lista.forEach((os) => {
            String(os.marcadores || "")
                .split(/[,;]/)
                .map((t) => t.trim())
                .filter(Boolean)
                .forEach((t) => set.add(t));
        });
        return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
    }, [lista]);

    const contagens = useMemo(() => {
        const base = Object.fromEntries(SITUACOES.map((s) => [s.id, 0]));
        baseFiltrada.forEach((os) => {
            base.todas += 1;
            const id = abaDaSituacao(os.status);
            base[id] = (base[id] || 0) + 1;
        });
        return base;
    }, [baseFiltrada]);

    const abasVisiveis = SITUACOES.slice(0, tabsVisiveis);
    const abasOcultas = SITUACOES.slice(tabsVisiveis);
    const contagemOcultas = abasOcultas.reduce((acc, sit) => acc + (contagens[sit.id] || 0), 0);

    useEffect(() => {
        const root = tabsRef.current;
        if (!root || loading) {
            return undefined;
        }
        const probe = root.querySelector(".os-tabs-probe");
        if (!probe) {
            return undefined;
        }

        function medir() {
            const cols = probe.querySelector(".os-cols-probe");
            const mais = probe.querySelector(".os-mais-probe");
            const probes = [...probe.querySelectorAll("[data-os-probe]")];
            const larguras = probes.map((el) => el.getBoundingClientRect().width);
            const colsW = cols?.getBoundingClientRect().width || 48;
            const maisW = mais?.getBoundingClientRect().width || 72;
            const avail = root.clientWidth - colsW - 8;
            const total = larguras.reduce((a, b) => a + b, 0);

            if (total <= avail) {
                setTabsVisiveis((atual) => (atual === SITUACOES.length ? atual : SITUACOES.length));
                return;
            }

            let usado = 0;
            let cabem = 0;
            const limite = avail - maisW;
            for (let i = 0; i < larguras.length; i += 1) {
                if (usado + larguras[i] > limite) {
                    break;
                }
                usado += larguras[i];
                cabem += 1;
            }
            const proximo = Math.max(1, cabem);
            setTabsVisiveis((atual) => (atual === proximo ? atual : proximo));
        }

        medir();
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => medir()) : null;
        ro?.observe(root);
        window.addEventListener("resize", medir);
        return () => {
            ro?.disconnect();
            window.removeEventListener("resize", medir);
        };
    }, [loading, contagens]);

    const visiveis = useMemo(() => {
        return baseFiltrada.filter((os) => aba === "todas" || abaDaSituacao(os.status) === aba);
    }, [baseFiltrada, aba]);

    const ordenadas = useMemo(() => {
        const fator = ordem.dir === "asc" ? 1 : -1;
        return [...visiveis].sort((a, b) => {
            const va = valorOrdem(a, ordem.campo);
            const vb = valorOrdem(b, ordem.campo);
            if (va < vb) {
                return -1 * fator;
            }
            if (va > vb) {
                return 1 * fator;
            }
            return 0;
        });
    }, [visiveis, ordem]);

    const totalPaginas = Math.max(1, Math.ceil(ordenadas.length / porPagina));
    const paginaAtual = Math.min(pagina, totalPaginas);
    const fatia = ordenadas.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);

    const temFiltro = Boolean(busca || periodo.modo !== "nenhum" || filtrosAtivos(filtros));

    function visivel(id) {
        return colunas.includes(id);
    }

    function limparFiltros() {
        setBusca("");
        setAba("todas");
        const limpo = { ...periodoPadrao(), modo: "nenhum" };
        setPeriodo(limpo);
        setRascunhoPeriodo(limpo);
        const f = FILTROS_OS_VAZIO();
        setFiltros(f);
        setRascunho(f);
        setCalAberto(false);
        setAberto(null);
    }

    function iconeAcaoLinha(id) {
        const props = { size: 16, strokeWidth: 1.75 };
        if (id === "nf" || id === "nfs") return <FileCode2 {...props} />;
        if (id === "estoque") return <Box {...props} />;
        if (id === "contas") return <Wallet {...props} />;
        if (id === "estornar") return <Undo2 {...props} />;
        if (id === "clonar") return <Copy {...props} />;
        if (id === "share") return <Share2 {...props} />;
        if (id === "print") return <Printer {...props} />;
        if (id === "pdf") return <FileText {...props} />;
        if (id === "situacao") return <ArrowLeftRight {...props} />;
        if (id === "tag") return <Tag {...props} />;
        if (id === "check") return <Check {...props} />;
        if (id === "trash") return <Trash2 {...props} />;
        return <MoreHorizontal {...props} />;
    }

    async function executarAcaoLinha(acao, os) {
        if (acao === "alterar-situacao") {
            return;
        }
        setAberto(null);
        if (acao === "gerar-nf") {
            navigate({ pathname: ROTAS.NOTAS_FISCAIS, search: `?os=${os.id}` });
            return;
        }
        if (acao === "gerar-nfs") {
            navigate({ pathname: ROTAS.NFS, search: `?os=${os.id}` });
            return;
        }
        if (acao === "lancar-estoque") {
            const res = await lancarEstoqueUma(os);
            if (res.ok) {
                await carregar();
            }
            return;
        }
        if (acao === "estornar-estoque") {
            const res = await estornarEstoqueUma(os);
            if (res.ok) {
                await carregar();
            }
            return;
        }
        if (acao === "lancar-contas") {
            const res = await lancarContasUma(os);
            if (res.ok) {
                await carregar();
            }
            return;
        }
        if (acao === "estornar-contas") {
            const res = await estornarContasUma(os);
            if (res.ok) {
                await carregar();
            }
            return;
        }
        if (acao === "clonar") {
            navigate({
                pathname: ROTAS.ORDEM_SERVICO,
                hash: "add",
                search: os.id ? `?clonar=${os.id}` : ""
            });
            return;
        }
        if (acao === "compartilhar") {
            setShare(abrirCompartilharOS(os));
            return;
        }
        if (acao === "imprimir" || acao === "pdf" || acao === "imprimir-tecnico") {
            const arquivo = acao === "pdf"
                ? nomeArquivoPdfOS(os)
                : acao === "imprimir-tecnico"
                    ? "ERP Tem de Tudo - Ordens de serviço para o tecnico.pdf"
                    : "ERP Tem de Tudo - Ordens de serviço.pdf";
            let detalhe = os;
            try {
                detalhe = await buscarOS(os.id);
            } catch {
                /* usa dados da listagem */
            }
            baixarPdfOS(detalhe, {
                empresa: EMPRESA_CONTA,
                contatos: lerContatos(),
                tecnico: acao === "imprimir-tecnico",
                fileName: arquivo
            });
            return;
        }
        if (acao === "marcadores") {
            setAberto(null);
            setMarcadoresPainel({
                ids: [os.id],
                texto: String(os.marcadores || ""),
                rotulo: os.numero || os.id
            });
            return;
        }
        if (acao === "finalizar") {
            await aplicarStatus("FINALIZADA", [os.id]);
            return;
        }
        if (acao === "excluir") {
            setAberto(null);
            setExcluirPainel({ ids: [os.id] });
        }
    }

    function normalizarMarcadores(texto) {
        return String(texto || "")
            .split(/[,;\t\n]+/)
            .map((t) => t.trim())
            .filter(Boolean)
            .join(", ");
    }

    async function salvarMarcadoresPainel() {
        if (!marcadoresPainel?.ids?.length || salvandoMarcadores) {
            return;
        }
        const tags = normalizarMarcadores(marcadoresPainel.texto);
        setSalvandoMarcadores(true);
        try {
            const alvos = lista.filter((os) => marcadoresPainel.ids.includes(os.id));
            await Promise.allSettled(
                alvos.map((os) => atualizarOS(os.id, { ...os, marcadores: tags }))
            );
            setMarcadoresPainel(null);
            if (marcadoresPainel.ids.length > 1) {
                setMarcados([]);
            }
            await carregar();
        } finally {
            setSalvandoMarcadores(false);
        }
    }

    function toggleMarca(id) {
        setMarcados((atual) => atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]);
    }

    function marcarPagina(ev) {
        const ids = fatia.map((os) => os.id);
        if (ev.target.checked) {
            setMarcados((atual) => [...new Set([...atual, ...ids])]);
            return;
        }
        setMarcados((atual) => atual.filter((id) => !ids.includes(id)));
    }

    function alternarOrdem(campo) {
        setOrdem((atual) => (
            atual.campo === campo
                ? { campo, dir: atual.dir === "asc" ? "desc" : "asc" }
                : { campo, dir: campo === "numero" || campo === "data" || campo === "total" ? "desc" : "asc" }
        ));
    }

    async function lancarEstoqueUma(os) {
        try {
            if (os.estoqueLancado) {
                return { ok: true };
            }
            const atuais = await listarConsumos(os.id);
            if (!atuais.length) {
                const pecas = (os.itens || []).filter((i) => i.produtoId && Number(i.quantidade) > 0);
                if (!pecas.length) {
                    return { ok: false, erro: `OS ${os.numero}: inclua peças com produto do cadastro antes de lançar estoque.` };
                }
                for (const peca of pecas) {
                    await salvarConsumo({
                        osId: os.id,
                        produtoId: Number(peca.produtoId),
                        quantidade: Number(String(peca.quantidade).replace(",", ".")) || 0
                    });
                }
            }
            await consumirOS(os.id);
            await atualizarOS(os.id, { ...os, estoqueLancado: true });
            return { ok: true };
        } catch (erro) {
            console.error(erro);
            return { ok: false, erro: `Não foi possível lançar o estoque da OS ${os.numero}.` };
        }
    }

    async function lancarContasUma(os) {
        try {
            if (os.contasLancadas) {
                return { ok: true };
            }
            const valor = Number(os.valor || 0);
            if (valor <= 0) {
                return { ok: false, erro: `OS ${os.numero}: valor zerado — não lançou no caixa.` };
            }
            await registrarOsCaixa({
                valor,
                descricao: `OS ${os.numero || os.id} · ${os.cliente || ""} · ${os.formaPagamento || ""}`.trim(),
                referenciaId: os.id
            });
            await atualizarOS(os.id, { ...os, contasLancadas: true });
            return { ok: true };
        } catch (erro) {
            console.error(erro);
            return { ok: false, erro: `Não foi possível lançar contas da OS ${os.numero}.` };
        }
    }

    async function estornarEstoqueUma(os) {
        try {
            if (!os.estoqueLancado) {
                return { ok: true };
            }
            await estornarConsumoOS(os.id);
            await atualizarOS(os.id, { ...os, estoqueLancado: false });
            return { ok: true };
        } catch (erro) {
            console.error(erro);
            return { ok: false, erro: `Não foi possível estornar o estoque da OS ${os.numero}.` };
        }
    }

    async function estornarContasUma(os) {
        try {
            if (!os.contasLancadas) {
                return { ok: true };
            }
            await atualizarOS(os.id, { ...os, contasLancadas: false });
            return { ok: true };
        } catch (erro) {
            console.error(erro);
            return { ok: false, erro: `Não foi possível estornar as contas da OS ${os.numero}.` };
        }
    }

    async function aplicarStatus(status, idsAlvo) {
        const ids = Array.isArray(idsAlvo) && idsAlvo.length ? idsAlvo : (marcados.length ? marcados : []);
        if (!ids.length) {
            return false;
        }
        const resultados = await Promise.allSettled(ids.map((id) => atualizarStatusOS(id, status)));
        const falhas = resultados.filter((r) => r.status === "rejected").length;
        setMarcados((atual) => atual.filter((id) => !ids.includes(id)));
        setAberto(null);
        await carregar();
        return falhas === 0;
    }

    async function executarMassa(acao) {
        const alvo = lista.filter((os) => marcados.includes(os.id));
        if (!alvo.length) {
            return;
        }
        if (acao === "imprimir") {
            await imprimirMultipla();
            return;
        }
        if (acao === "exportar") {
            exportarCsv(alvo);
            setAberto(null);
            return;
        }
        if (acao === "gerar-nf") {
            navigate({ pathname: ROTAS.NOTAS_FISCAIS, search: `?os=${alvo.map((o) => o.id).join(",")}` });
            return;
        }
        if (acao === "gerar-nfs") {
            navigate({ pathname: ROTAS.NFS, search: `?os=${alvo.map((o) => o.id).join(",")}` });
            return;
        }
        if (acao === "alterar-situacao") {
            setAberto(aberto === "bulk-sit" ? null : "bulk-sit");
            return;
        }
        if (acao === "cancelar") {
            await aplicarStatus("CANCELADA");
            return;
        }
        if (acao === "finalizar") {
            await aplicarStatus("FINALIZADA");
            return;
        }
        if (acao === "excluir") {
            await excluirMarcadas();
            return;
        }
        if (acao === "marcadores") {
            setAberto(null);
            setMarcadoresPainel({
                ids: alvo.map((os) => os.id),
                texto: "",
                rotulo: alvo.length === 1 ? (alvo[0].numero || alvo[0].id) : `${alvo.length} ordens`
            });
            return;
        }
        if (acao === "lancar-estoque") {
            for (const os of alvo) {
                await lancarEstoqueUma(os);
            }
            setMarcados([]);
            setAberto(null);
            await carregar();
            return;
        }
        if (acao === "lancar-contas") {
            for (const os of alvo) {
                await lancarContasUma(os);
            }
            setMarcados([]);
            setAberto(null);
            await carregar();
        }
    }

    async function excluirMarcadas() {
        if (!marcados.length) {
            return;
        }
        setAberto(null);
        setExcluirPainel({ ids: [...marcados] });
    }

    async function confirmarExclusaoPainel() {
        if (!excluirPainel?.ids?.length || excluindo) {
            return;
        }
        const ids = excluirPainel.ids;
        setExcluindo(true);
        try {
            await Promise.allSettled(ids.map((id) => excluirOS(id)));
            setExcluirPainel(null);
            setMarcados((atual) => atual.filter((id) => !ids.includes(id)));
            setAberto(null);
            await carregar();
        } finally {
            setExcluindo(false);
        }
    }

    function imprimir() {
        setAberto(null);
        const alvo = marcados.length
            ? lista.filter((os) => marcados.includes(os.id))
            : ordenadas;
        baixarPdfListaOS(alvo, { empresa: EMPRESA_CONTA });
    }

    /** Impressão em massa Olist → “… Ordens de serviço multipla.pdf”. */
    async function imprimirMultipla() {
        setAberto(null);
        const base = marcados.length
            ? lista.filter((os) => marcados.includes(os.id))
            : ordenadas;
        if (!base.length) {
            return;
        }
        const detalhadas = await Promise.all(
            base.map(async (os) => {
                try {
                    return await buscarOS(os.id);
                } catch {
                    return os;
                }
            })
        );
        baixarPdfMultiplaOS(detalhadas, {
            empresa: EMPRESA_CONTA,
            contatos: lerContatos()
        });
    }

    function confirmarImpressao() {
        const prev = document.title;
        document.title = "ERP Tem de Tudo - Ordens de serviço";
        window.print();
        setTimeout(() => {
            document.title = prev;
        }, 500);
    }

    function fecharPreviewPrint() {
        setPreviewPrint(false);
        setPrintIds(null);
    }

    useEffect(() => {
        if (!previewPrint) {
            return undefined;
        }
        function tecla(ev) {
            if (ev.key === "Escape") {
                ev.preventDefault();
                setPreviewPrint(false);
                setPrintIds(null);
                return;
            }
            if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
                ev.preventDefault();
                window.print();
            }
        }
        document.addEventListener("keydown", tecla);
        return () => document.removeEventListener("keydown", tecla);
    }, [previewPrint]);

    if (loading) {
        return (
            <div className="os-page">
                <p>Carregando ordens de serviço...</p>
            </div>
        );
    }

    const selecionadas = ordenadas.filter((os) => marcados.includes(os.id));
    const qtdSel = selecionadas.length;
    const totalSel = selecionadas.reduce((acc, os) => acc + Number(os.valor || 0), 0);
    const totalVis = ordenadas.reduce((acc, os) => acc + Number(os.valor || 0), 0);
    const linhasPrint = printIds?.length
        ? printIds.map((id) => lista.find((os) => os.id === id)).filter(Boolean)
        : ordenadas;
    const empresaPrint = lerConta()?.empresa || "Tem de Tudo";

    function rotuloPrint(status) {
        return rotuloSituacao(status);
    }

    return (
        <div className={`os-page has-pager${previewPrint ? " is-print-preview" : ""}`} ref={raiz}>
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>início</Link>
                <span>»</span>
                <Link to={ROTAS.PAINEL_PRODUCAO}>serviços</Link>
                <span>»</span>
                <span aria-current="page">ordens de serviço</span>
            </nav>

            <div className="fer-head">
                <div>
                    <h2>Ordens de serviço</h2>
                </div>
                <div className="os-topo-acoes">
                    <button type="button" className="os-ghost os-btn-print" onClick={imprimir}>
                        <Printer size={15} />
                        imprimir
                    </button>
                    <div className="ctt-drop os-incluir-drop">
                        <button
                            type="button"
                            className="os-btn-incluir"
                            onClick={() => navigate({ pathname: ROTAS.ORDEM_SERVICO, hash: "add" })}
                        >
                            <Plus size={16} />
                            incluir ordem de serviço
                        </button>
                        <button
                            type="button"
                            className={`os-btn-incluir-mais${aberto === "mais" ? " is-on" : ""}`}
                            aria-label="mais ações"
                            title="mais ações"
                            aria-expanded={aberto === "mais"}
                            onClick={() => setAberto(aberto === "mais" ? null : "mais")}
                        >
                            <ChevronDown size={16} />
                        </button>
                        {aberto === "mais" ? (
                            <div className="ctt-menu is-right os-menu-mais" role="menu">
                                {ACOES_MENU_OS.map((a) => (
                                    <div key={a.id} className="os-menu-bloco">
                                        <button
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                                if (a.id === "imprimir-relatorio") { imprimir(); return; }
                                                if (a.id === "exportar") { navigate("/exportacao_ordens_servico"); setAberto(null); return; }
                                                if (a.id === "importar") { navigate("/importador_ordem_servicos"); setAberto(null); }
                                            }}
                                        >
                                            {a.icone === "print" ? <Printer size={16} /> : null}
                                            {a.icone === "upload" ? <Upload size={16} /> : null}
                                            {a.icone === "download" ? <Download size={16} /> : null}
                                            {a.nome}
                                        </button>
                                        {a.sepAfter ? <hr /> : null}
                                    </div>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="os-toolbar">
                <label className="fer-search os-search">
                    <input
                        ref={buscaRef}
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Pesquise por cliente, nº da ordem ou nº de série"
                        aria-label="Pesquise por cliente, nº da ordem ou nº de série"
                    />
                    <Search size={16} aria-hidden />
                </label>
                <div
                    ref={filtroRef}
                    className={`os-filtro-grupo${aberto === "mes" || aberto === "filtros" ? " is-open" : ""}`}
                >
                    <button
                        type="button"
                        className={`os-chip os-chip-periodo${periodo.modo !== "nenhum" || aberto === "mes" ? " is-on" : ""}`}
                        title="Período"
                        aria-expanded={aberto === "mes"}
                        onClick={() => {
                            setRascunhoPeriodo(periodo);
                            setRascunho(filtros);
                            setAberto(aberto === "mes" ? null : "mes");
                        }}
                    >
                        <CalendarDays size={14} />
                        {periodo.modo === "nenhum" ? "por período" : rotuloPeriodo(periodo)}
                    </button>
                    <button
                        type="button"
                        className={`os-chip${filtrosAtivos(filtros) || aberto === "filtros" ? " is-on" : ""}`}
                        title="Filtros"
                        aria-expanded={aberto === "filtros"}
                        onClick={() => {
                            setRascunhoPeriodo(periodo);
                            setRascunho(filtros);
                            setAberto(aberto === "filtros" ? null : "filtros");
                        }}
                    >
                        <Filter size={14} />
                        filtros
                    </button>
                    {temFiltro ? (
                        <button type="button" className="os-chip os-chip-limpar" onClick={limparFiltros}>
                            <CircleMinus size={14} />
                            limpar filtros
                        </button>
                    ) : null}
                    {aberto === "mes" || aberto === "filtros" ? (
                        <div
                            className={`ctt-menu ctt-menu-form os-filtro-pop${aberto === "mes" ? " is-periodo" : ""}`}
                            role="dialog"
                            aria-label={aberto === "mes" ? "Filtro por período" : "Filtros da listagem"}
                        >
                            {aberto === "mes" ? (
                                <div className="os-periodo">
                                    <label className="os-filtro-campo">
                                        <span>Data a ser utilizada</span>
                                        <select
                                            value={rascunhoPeriodo.campo}
                                            onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, campo: e.target.value }))}
                                        >
                                            <option value="entrada">Data de entrada</option>
                                            <option value="prevista">Data prevista</option>
                                            <option value="conclusao">Data de conclusão</option>
                                        </select>
                                    </label>
                                    <p className="os-filtro-label">Período</p>
                                    <div className="os-periodo-modos">
                                        {[
                                            ["nenhum", "sem filtro"],
                                            ["dia", "do dia"],
                                            ["mes", "do mês"],
                                            ["intervalo", "do intervalo"]
                                        ].map(([id, nome]) => (
                                            <button
                                                key={id}
                                                type="button"
                                                className={rascunhoPeriodo.modo === id ? "is-on" : ""}
                                                onClick={() => {
                                                    setCalAberto(false);
                                                    setRascunhoPeriodo((a) => iniciarModoPeriodo(a, id));
                                                }}
                                            >
                                                {nome}
                                            </button>
                                        ))}
                                    </div>
                                    {rascunhoPeriodo.modo === "mes" ? (
                                        <div className="os-mes-nav">
                                            <button type="button" aria-label="Mês anterior" onClick={() => setRascunhoPeriodo((a) => mudarMes(a, -1))}>
                                                <ChevronLeft size={16} />
                                            </button>
                                            <strong className="os-mes-valor">
                                                {String((rascunhoPeriodo.mes ?? 0) + 1).padStart(2, "0")}/{rascunhoPeriodo.ano}
                                            </strong>
                                            <button type="button" aria-label="Próximo mês" onClick={() => setRascunhoPeriodo((a) => mudarMes(a, 1))}>
                                                <ChevronRight size={16} />
                                            </button>
                                        </div>
                                    ) : null}
                                    {rascunhoPeriodo.modo === "dia" ? (
                                        <div className={`os-dia-wrap${calAberto ? " is-open" : ""}`}>
                                            <div className={`os-mes-nav os-dia-nav${calAberto ? " is-open" : ""}`}>
                                                <button type="button" aria-label="Dia anterior" onClick={() => setRascunhoPeriodo((a) => mudarDia(a, -1))}>
                                                    <ChevronLeft size={16} />
                                                </button>
                                                <div className="os-dia-partes" onClick={() => setCalAberto(true)}>
                                                    {[
                                                        ["dia", parteDiaRef, 2, "Dia"],
                                                        ["mes", parteMesRef, 2, "Mês"],
                                                        ["ano", parteAnoRef, 4, "Ano"]
                                                    ].map(([qual, ref, limite, rotulo], idx) => (
                                                        <span key={qual} className="os-dia-parte">
                                                            {idx > 0 ? <span aria-hidden="true">/</span> : null}
                                                            <input
                                                                ref={ref}
                                                                value={partesData[qual]}
                                                                inputMode="numeric"
                                                                maxLength={limite}
                                                                aria-label={rotulo}
                                                                onFocus={(e) => {
                                                                    setCalAberto(true);
                                                                    parteNovaRef.current = true;
                                                                    e.target.select();
                                                                }}
                                                                onKeyDown={(e) => {
                                                                    if (e.key >= "0" && e.key <= "9") {
                                                                        e.preventDefault();
                                                                        const atual = partesRef.current;
                                                                        const base = parteNovaRef.current ? "" : atual[qual];
                                                                        parteNovaRef.current = false;
                                                                        const prox = `${base}${e.key}`.slice(0, limite);
                                                                        const next = { ...atual, [qual]: prox };
                                                                        partesRef.current = next;
                                                                        setPartesData(next);
                                                                        const iso = isoDasPartes(next);
                                                                        if (iso) {
                                                                            setRascunhoPeriodo((a) => (a.dia === iso ? a : { ...a, dia: iso }));
                                                                        }
                                                                        if (prox.length === limite) {
                                                                            const seguinte = qual === "dia" ? parteMesRef : qual === "mes" ? parteAnoRef : null;
                                                                            seguinte?.current?.focus();
                                                                        }
                                                                        return;
                                                                    }
                                                                    if (e.key === "Backspace") {
                                                                        e.preventDefault();
                                                                        parteNovaRef.current = false;
                                                                        setPartesData((a) => {
                                                                            const next = { ...a, [qual]: a[qual].slice(0, -1) };
                                                                            partesRef.current = next;
                                                                            return next;
                                                                        });
                                                                        return;
                                                                    }
                                                                    if (e.key === "/" || e.key === "ArrowRight") {
                                                                        e.preventDefault();
                                                                        (qual === "dia" ? parteMesRef : parteAnoRef).current?.focus();
                                                                        return;
                                                                    }
                                                                    if (e.key === "ArrowLeft") {
                                                                        e.preventDefault();
                                                                        (qual === "ano" ? parteMesRef : parteDiaRef).current?.focus();
                                                                    }
                                                                }}
                                                                onBlur={() => {
                                                                    window.setTimeout(() => {
                                                                        if (document.activeElement?.closest?.(".os-dia-partes")) {
                                                                            return;
                                                                        }
                                                                        setPartesData((atual) => {
                                                                            const iso = isoDasPartes({
                                                                                dia: atual.dia.padStart(2, "0"),
                                                                                mes: atual.mes.padStart(2, "0"),
                                                                                ano: atual.ano
                                                                            });
                                                                            if (iso) {
                                                                                setRascunhoPeriodo((a) => (a.dia === iso ? a : { ...a, dia: iso }));
                                                                                return partesDeIso(iso);
                                                                            }
                                                                            return partesDeIso(rascunhoPeriodo.dia);
                                                                        });
                                                                    }, 0);
                                                                }}
                                                                onChange={() => {}}
                                                            />
                                                        </span>
                                                    ))}
                                                </div>
                                                <button type="button" aria-label="Próximo dia" onClick={() => setRascunhoPeriodo((a) => mudarDia(a, 1))}>
                                                    <ChevronRight size={16} />
                                                </button>
                                            </div>
                                            {calAberto ? (
                                                <div className="os-mini-cal" role="dialog" aria-label="Calendário">
                                                    <div className="os-mini-cal-nav">
                                                        <button
                                                            type="button"
                                                            aria-label="Mês anterior"
                                                            onClick={() => {
                                                                const d = new Date(calAno, calMes - 1, 1);
                                                                setCalMes(d.getMonth());
                                                                setCalAno(d.getFullYear());
                                                            }}
                                                        >
                                                            <ChevronLeft size={16} />
                                                        </button>
                                                        <strong>{MESES[calMes]} {calAno}</strong>
                                                        <button
                                                            type="button"
                                                            aria-label="Próximo mês"
                                                            onClick={() => {
                                                                const d = new Date(calAno, calMes + 1, 1);
                                                                setCalMes(d.getMonth());
                                                                setCalAno(d.getFullYear());
                                                            }}
                                                        >
                                                            <ChevronRight size={16} />
                                                        </button>
                                                    </div>
                                                    <div className="os-mini-cal-semana">
                                                        {DIAS_SEMANA.map((letra, i) => (
                                                            <span key={`${letra}-${i}`}>{letra}</span>
                                                        ))}
                                                    </div>
                                                    <div className="os-mini-cal-dias">
                                                        {celulasCalendario(calAno, calMes).map((dia, i) => {
                                                            if (!dia) {
                                                                return <span key={`v-${i}`} />;
                                                            }
                                                            const iso = `${calAno}-${String(calMes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
                                                            const on = iso === rascunhoPeriodo.dia;
                                                            return (
                                                                <button
                                                                    key={iso}
                                                                    type="button"
                                                                    className={on ? "is-on" : ""}
                                                                    onClick={() => {
                                                                        setRascunhoPeriodo((a) => ({ ...a, dia: iso }));
                                                                        setCalAberto(false);
                                                                    }}
                                                                >
                                                                    {dia}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ) : null}
                                        </div>
                                    ) : null}
                                    {rascunhoPeriodo.modo === "intervalo" ? (
                                        <div className="os-intervalo">
                                            <label className="os-intervalo-campo">
                                                <span className="os-intervalo-badge">De</span>
                                                <input
                                                    type="date"
                                                    value={rascunhoPeriodo.de || ""}
                                                    onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, de: e.target.value }))}
                                                />
                                                <CalendarDays size={14} aria-hidden />
                                            </label>
                                            <label className="os-intervalo-campo">
                                                <span className="os-intervalo-badge">Até</span>
                                                <input
                                                    type="date"
                                                    value={rascunhoPeriodo.ate || ""}
                                                    onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, ate: e.target.value }))}
                                                />
                                                <CalendarDays size={14} aria-hidden />
                                            </label>
                                        </div>
                                    ) : null}
                                    <div className="os-filtro-acoes">
                                        <button
                                            type="button"
                                            className="os-filtro-aplicar"
                                            onClick={() => {
                                                const iso = rascunhoPeriodo.modo === "dia" ? isoDasPartes({
                                                    dia: String(partesData.dia || "").padStart(2, "0"),
                                                    mes: String(partesData.mes || "").padStart(2, "0"),
                                                    ano: partesData.ano
                                                }) : "";
                                                setPeriodo(iso ? { ...rascunhoPeriodo, dia: iso } : rascunhoPeriodo);
                                                setCalAberto(false);
                                                setAberto(null);
                                            }}
                                        >
                                            aplicar
                                        </button>
                                        <button type="button" className="os-filtro-cancelar" onClick={() => { setCalAberto(false); setAberto(null); }}>cancelar</button>
                                    </div>
                                </div>
                            ) : (
                                <div className="os-filtros-panel">
                                    <label className="os-filtro-campo">
                                        <span>Cliente</span>
                                        <input
                                            value={rascunho.cliente || ""}
                                            onChange={(e) => setRascunho((a) => ({ ...a, cliente: e.target.value }))}
                                            placeholder="Nome do cliente"
                                        />
                                    </label>
                                    <label className="os-filtro-campo">
                                        <span>Número da ordem</span>
                                        <input
                                            value={rascunho.numero || ""}
                                            onChange={(e) => setRascunho((a) => ({ ...a, numero: e.target.value }))}
                                            placeholder="Nº"
                                        />
                                    </label>
                                    <label className="os-filtro-campo">
                                        <span>Número de série</span>
                                        <input
                                            value={rascunho.serie || ""}
                                            onChange={(e) => setRascunho((a) => ({ ...a, serie: e.target.value }))}
                                            placeholder="Série / equipamento"
                                        />
                                    </label>
                                    <label className="os-filtro-campo">
                                        <span>Equipamento</span>
                                        <input
                                            value={rascunho.equipamento || ""}
                                            onChange={(e) => setRascunho((a) => ({ ...a, equipamento: e.target.value }))}
                                            placeholder="Equipamento"
                                        />
                                    </label>
                                    <label className="os-filtro-campo">
                                        <span>Situação</span>
                                        <select
                                            value={rascunho.situacao || ""}
                                            onChange={(e) => setRascunho((a) => ({ ...a, situacao: e.target.value }))}
                                        >
                                            <option value="">Todas</option>
                                            {SITUACOES.filter((s) => s.id !== "todas").map((s) => (
                                                <option key={s.id} value={s.id}>{s.label}</option>
                                            ))}
                                        </select>
                                    </label>
                                    <div className="os-filtro-datas">
                                        <label className="os-filtro-campo">
                                            <span>Abertura de</span>
                                            <input type="date" value={rascunho.dataAberturaDe || ""} onChange={(e) => setRascunho((a) => ({ ...a, dataAberturaDe: e.target.value }))} />
                                        </label>
                                        <label className="os-filtro-campo">
                                            <span>Abertura até</span>
                                            <input type="date" value={rascunho.dataAberturaAte || ""} onChange={(e) => setRascunho((a) => ({ ...a, dataAberturaAte: e.target.value }))} />
                                        </label>
                                        <label className="os-filtro-campo">
                                            <span>Prevista de</span>
                                            <input type="date" value={rascunho.dataPrevistaDe || ""} onChange={(e) => setRascunho((a) => ({ ...a, dataPrevistaDe: e.target.value }))} />
                                        </label>
                                        <label className="os-filtro-campo">
                                            <span>Prevista até</span>
                                            <input type="date" value={rascunho.dataPrevistaAte || ""} onChange={(e) => setRascunho((a) => ({ ...a, dataPrevistaAte: e.target.value }))} />
                                        </label>
                                        <label className="os-filtro-campo">
                                            <span>Conclusão de</span>
                                            <input type="date" value={rascunho.dataConclusaoDe || ""} onChange={(e) => setRascunho((a) => ({ ...a, dataConclusaoDe: e.target.value }))} />
                                        </label>
                                        <label className="os-filtro-campo">
                                            <span>Conclusão até</span>
                                            <input type="date" value={rascunho.dataConclusaoAte || ""} onChange={(e) => setRascunho((a) => ({ ...a, dataConclusaoAte: e.target.value }))} />
                                        </label>
                                    </div>
                                    <label className="os-filtro-campo">
                                        <span>Marcador</span>
                                        <select
                                            value={rascunho.marcador || ""}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                if (v === "__config__") {
                                                    setAberto(null);
                                                    navigate(ROTAS.CONFIGURACOES);
                                                    return;
                                                }
                                                setRascunho((a) => ({ ...a, marcador: v }));
                                            }}
                                        >
                                            <option value="">Sem filtro por marcador</option>
                                            <option value="__config__">Configuração de marcadores Ordens de Serviço</option>
                                            <option value="sem">Sem marcadores</option>
                                            {marcadoresDisponiveis.map((m) => (
                                                <option key={m} value={m}>{m}</option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="os-filtro-campo">
                                        <span>Técnico</span>
                                        <input
                                            list="os-filtro-tecnicos"
                                            value={rascunho.tecnico || ""}
                                            onChange={(e) => setRascunho((a) => ({ ...a, tecnico: e.target.value }))}
                                            placeholder="Qualquer técnico"
                                        />
                                        <datalist id="os-filtro-tecnicos">
                                            {listarTecnicos().map((t) => (
                                                <option key={t.id} value={t.nome} />
                                            ))}
                                        </datalist>
                                    </label>
                                    <div className="os-filtro-acoes">
                                        <button
                                            type="button"
                                            className="os-filtro-aplicar"
                                            onClick={() => { setFiltros(rascunho); setAberto(null); }}
                                        >
                                            aplicar
                                        </button>
                                        <button
                                            type="button"
                                            className="os-filtro-cancelar"
                                            onClick={() => {
                                                setRascunho(filtros);
                                                setAberto(null);
                                            }}
                                        >
                                            cancelar
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : null}
                </div>
            </div>

            <div className="os-tabs" role="tablist" ref={tabsRef}>
                <div className="os-tabs-probe" aria-hidden="true">
                    {SITUACOES.map((sit) => (
                        <button key={`probe-${sit.id}`} type="button" tabIndex={-1} data-os-probe="">
                            <span className="os-tab-top">
                                {sit.cor ? <i style={{ background: sit.cor }} /> : null}
                                <span className="os-tab-label">{sit.label}</span>
                            </span>
                            <strong className="os-tab-count">{String(contagens[sit.id] || 0).padStart(2, "0")}</strong>
                        </button>
                    ))}
                    <button type="button" tabIndex={-1} className="os-mais-probe">
                        <span className="os-tab-top">
                            <span className="os-tab-label">mais</span>
                            <ChevronDown size={12} aria-hidden />
                        </span>
                        <strong className="os-tab-count">00</strong>
                    </button>
                    <button type="button" tabIndex={-1} className="os-cols-btn os-cols-probe">
                        <Columns3 size={16} />
                    </button>
                </div>
                {abasVisiveis.map((sit) => (
                    <button
                        key={sit.id}
                        type="button"
                        role="tab"
                        aria-selected={aba === sit.id}
                        className={aba === sit.id ? "is-active" : ""}
                        onClick={() => setAba(sit.id)}
                    >
                        <span className="os-tab-top">
                            {sit.cor ? <i style={{ background: sit.cor }} /> : null}
                            <span className="os-tab-label">{sit.label}</span>
                        </span>
                        <strong className="os-tab-count">{String(contagens[sit.id] || 0).padStart(2, "0")}</strong>
                    </button>
                ))}
                {abasOcultas.length > 0 ? (
                    <div className={`os-tab-mais${aberto === "tabs-mais" || abasOcultas.some((s) => s.id === aba) ? " is-on" : ""}`}>
                        <button
                            type="button"
                            aria-haspopup="menu"
                            aria-expanded={aberto === "tabs-mais"}
                            aria-label="mais situações"
                            className={abasOcultas.some((s) => s.id === aba) ? "is-active" : ""}
                            onClick={(ev) => {
                                ev.preventDefault();
                                ev.stopPropagation();
                                setAberto((atual) => (atual === "tabs-mais" ? null : "tabs-mais"));
                            }}
                        >
                            <span className="os-tab-top">
                                <span className="os-tab-label">mais</span>
                                <ChevronDown size={12} aria-hidden />
                            </span>
                            <strong className="os-tab-count">
                                {String(contagemOcultas).padStart(2, "0")}
                            </strong>
                        </button>
                        {aberto === "tabs-mais" ? (
                            <div
                                className="ctt-menu os-menu-tabs-mais"
                                role="menu"
                                onMouseDown={(ev) => ev.stopPropagation()}
                            >
                                {abasOcultas.map((sit) => (
                                    <button
                                        key={sit.id}
                                        type="button"
                                        role="menuitem"
                                        className={aba === sit.id ? "is-on" : ""}
                                        onClick={(ev) => {
                                            ev.preventDefault();
                                            ev.stopPropagation();
                                            setAba(sit.id);
                                            setAberto(null);
                                        }}
                                    >
                                        {sit.cor ? <i className="os-menu-dot" style={{ background: sit.cor }} aria-hidden /> : null}
                                        <span>{sit.label}</span>
                                        <em>{String(contagens[sit.id] || 0).padStart(2, "0")}</em>
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                ) : null}
                <button
                    type="button"
                    className="os-cols-btn"
                    title="Informações visíveis"
                    aria-label="Configurar colunas"
                    onClick={() => {
                        setRascunhoColunas(colunas);
                        setAberto("colunas");
                    }}
                >
                    <Columns3 size={16} />
                </button>
            </div>

            {ordenadas.length === 0 && !loading ? (
                <div className="os-empty-wrap">
                    <div className="os-empty">
                        <div className="os-empty-copy">
                            <h3>Sua pesquisa não retornou resultados.</h3>
                            <p>Tente outras opções de pesquisa, situações ou remova os filtros.</p>
                            <div className="os-empty-actions">
                                <button
                                    type="button"
                                    className="os-empty-alterar"
                                    onClick={() => {
                                        setAberto(null);
                                        buscaRef.current?.focus();
                                    }}
                                >
                                    alterar pesquisa
                                </button>
                                <button type="button" className="os-empty-limpar" onClick={limparFiltros}>
                                    limpar filtros
                                </button>
                            </div>
                        </div>
                        <GatoPlug lupa />
                    </div>
                </div>
            ) : (
            <div className="os-scroll">
                <table className="fer-table os-table">
                    <thead>
                        <tr>
                            <th className="ctt-check">
                                <input
                                    type="checkbox"
                                    checked={fatia.length > 0 && fatia.every((os) => marcados.includes(os.id))}
                                    onChange={marcarPagina}
                                    aria-label="Selecionar a página"
                                />
                            </th>
                            <th />
                            {COLUNAS_OS.filter((c) => visivel(c.id)).map((c) => (
                                <th key={c.id} className={c.id === "cliente" ? "is-cliente" : "is-center"}>
                                    <button type="button" className="os-sort" onClick={() => alternarOrdem(c.id)}>
                                        {c.label}
                                        <span>{ordem.campo === c.id ? (ordem.dir === "asc" ? "↑" : "↓") : "↕"}</span>
                                    </button>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {ordenadas.length === 0 ? (
                            <tr>
                                <td colSpan={2 + colunas.length} className="ctt-vazio">
                                    Nenhuma ordem de serviço encontrada.
                                </td>
                            </tr>
                        ) : fatia.map((os) => {
                            const sit = situacaoMeta(os.status);
                            return (
                                <tr key={os.id} className={marcados.includes(os.id) ? "is-sel" : ""}>
                                    <td className="ctt-check">
                                        <input
                                            type="checkbox"
                                            checked={marcados.includes(os.id)}
                                            onChange={() => toggleMarca(os.id)}
                                        />
                                    </td>
                                    <td className="os-row-menu">
                                        <button type="button" onClick={() => setAberto(aberto === os.id ? null : os.id)} aria-label="Ações">
                                            <MoreHorizontal size={16} />
                                        </button>
                                        {aberto === os.id ? (
                                            <div className="ctt-menu is-row os-menu-linha" role="menu">
                                                <div className="ctt-menu-cab">
                                                    <span className="ctt-menu-pontos" aria-hidden="true">
                                                        <MoreHorizontal size={14} />
                                                    </span>
                                                    <strong title={`Nº ${os.numero || os.id} – ${tituloNome(os.cliente) || ""}`}>
                                                        Nº {os.numero || os.id} – {tituloNome(os.cliente) || "sem cliente"}
                                                    </strong>
                                                </div>
                                                {acoesLinhaPermitidas(os).map((a) => (
                                                    <div key={a.id} className="os-menu-bloco">
                                                        <button
                                                            type="button"
                                                            role="menuitem"
                                                            className={a.perigo ? "is-danger" : ""}
                                                            onClick={() => executarAcaoLinha(a.id, os)}
                                                        >
                                                            {iconeAcaoLinha(a.icone)}
                                                            {a.nome}
                                                        </button>
                                                        {a.swatches ? (
                                                            <div className="os-sit-swatches" role="group" aria-label="Alterar situação">
                                                                {CORES_SITUACAO_MENU.map((c) => {
                                                                    const atual = abaDaSituacao(os.status) === c.id;
                                                                    return (
                                                                        <button
                                                                            key={c.id}
                                                                            type="button"
                                                                            className={`os-sit-dot${atual ? " is-on" : ""}${c.light ? " is-light" : ""}`}
                                                                            style={{ background: c.cor, "--sit-cor": c.cor }}
                                                                            data-tip={c.tip}
                                                                            aria-label={c.tip}
                                                                            aria-pressed={atual}
                                                                            onClick={() => aplicarStatus(c.status, [os.id])}
                                                                        >
                                                                            {atual ? <Check size={10} strokeWidth={3} /> : null}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        ) : null}
                                                        {a.sepAfter ? <hr /> : null}
                                                    </div>
                                                ))}
                                            </div>
                                        ) : null}
                                    </td>
                                    {visivel("numero") ? (
                                        <td className="is-center">
                                            <Link className="os-num" to={`${ROTAS.ORDEM_SERVICO}#edit/${os.id}`}>{os.numero || os.id}</Link>
                                        </td>
                                    ) : null}
                                    {visivel("data") ? <td className="is-center">{dataBr(os.dataAbertura)}</td> : null}
                                    {visivel("prevista") ? <td className="is-center">{dataBr(os.dataPrevisao)}</td> : null}
                                    {visivel("conclusao") ? <td className="is-center">{dataBr(os.dataConclusao)}</td> : null}
                                    {visivel("cliente") ? (
                                        <td className="is-cliente">
                                            <Link className="os-cli" to={`${ROTAS.ORDEM_SERVICO}#edit/${os.id}`}>
                                                {tituloNome(os.cliente) || "—"}
                                            </Link>
                                        </td>
                                    ) : null}
                                    {visivel("fantasia") ? (
                                        <td className="is-center">{tituloNome(os.fantasia) || ""}</td>
                                    ) : null}
                                    {visivel("tecnicos") ? <td className="is-center">{nomesTecnicos(os) || "—"}</td> : null}
                                    {visivel("setor") ? <td className="is-center">{os.setorAtual || os.status || ""}</td> : null}
                                    {visivel("total") ? <td className="is-center">{moeda(os.valor)}</td> : null}
                                    {visivel("equipamento") ? <td className="is-center">{os.equipamento || ""}</td> : null}
                                    {visivel("marcadores") ? (
                                        <td className="is-center">
                                            {String(os.marcadores || "").trim() ? (
                                                <div className="os-tags">
                                                    {String(os.marcadores).split(/[,;]/).map((t) => t.trim()).filter(Boolean).map((m) => (
                                                        <span key={m} className="os-tag">{m}</span>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </td>
                                    ) : null}
                                    {visivel("integracoes") ? (
                                        <td className="is-center">
                                            <span className="os-int">
                                                {os.contasLancadas ? (
                                                    <em className="is-on" title={os.contasLancadasVenda ? "Contas lançadas pela venda" : "Contas lançadas"}>C</em>
                                                ) : null}
                                                {chaveOrigemVenda(os) ? (
                                                    <Link
                                                        className="os-origem-venda"
                                                        to={`${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(chaveOrigemVenda(os))}`}
                                                        title="Origem Venda"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        V
                                                    </Link>
                                                ) : os.origemVenda ? (
                                                    <em className="is-v is-on" title="Origem Venda">V</em>
                                                ) : null}
                                                {os.emailTitulo ? (
                                                    <em className="os-int-email" title={os.emailTitulo}>
                                                        <Mail size={12} />
                                                    </em>
                                                ) : null}
                                            </span>
                                        </td>
                                    ) : null}
                                    {visivel("situacao") ? (
                                        <td className="is-center">
                                            <span className="os-dot" style={{ background: sit.cor }} title={sit.label} />
                                        </td>
                                    ) : null}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            )}

            {marcados.length > 0 ? (
                <div className="os-bulk" role="toolbar" aria-label="Ações em massa">
                    <div className="os-bulk-sel">
                        <ChevronUp size={14} aria-hidden />
                        <strong>
                            {String(marcados.length).padStart(2, "0")} de {String(ordenadas.length).padStart(2, "0")} Ordens
                        </strong>
                        <button
                            type="button"
                            className="os-bulk-limpar"
                            aria-label="Limpar seleção"
                            onClick={() => setMarcados([])}
                        >
                            <X size={14} />
                        </button>
                    </div>
                    {ACOES_MASSA_DESTAQUE.map((a) => (
                        <button
                            key={a.id}
                            type="button"
                            className={`os-bulk-acao${a.destaque ? " is-pri" : ""}${a.perigo ? " is-danger" : ""}`}
                            onClick={() => executarMassa(a.id)}
                        >
                            {a.icone === "check" ? <Check size={14} /> : null}
                            {a.icone === "print" ? <Printer size={14} /> : null}
                            {a.icone === "nf" ? <FileText size={14} /> : null}
                            {a.icone === "trash" ? (
                                <span className="os-bulk-ico"><Trash2 size={14} /></span>
                            ) : null}
                            {a.nome}
                        </button>
                    ))}
                    <div className="os-bulk-mais-wrap">
                        <button
                            type="button"
                            className={`os-bulk-mais${aberto === "bulk-mais" || aberto === "bulk-sit" ? " is-on" : ""}`}
                            aria-expanded={aberto === "bulk-mais" || aberto === "bulk-sit"}
                            onClick={() => setAberto(aberto === "bulk-mais" ? null : "bulk-mais")}
                        >
                            <span>mais ações</span>
                            <em className="os-bulk-mais-dot" aria-hidden>
                                <MoreHorizontal size={14} />
                            </em>
                        </button>
                        {aberto === "bulk-mais" ? (
                            <div className="ctt-menu is-up os-bulk-menu" role="menu">
                                {ACOES_MASSA_MENU.map((a, idx) => (
                                    a.id === "sep" ? (
                                        <hr key={`sep-${idx}`} />
                                    ) : (
                                        <button
                                            key={a.id}
                                            type="button"
                                            role="menuitem"
                                            className={a.perigo ? "is-danger" : ""}
                                            onClick={() => {
                                                if (a.id === "alterar-situacao") {
                                                    setAberto("bulk-sit");
                                                    return;
                                                }
                                                setAberto(null);
                                                executarMassa(a.id);
                                            }}
                                        >
                                            {a.icone === "check" ? <Check size={15} /> : null}
                                            {a.icone === "print" ? <Printer size={15} /> : null}
                                            {a.icone === "nf" ? <FileText size={15} /> : null}
                                            {a.icone === "trash" ? <Trash2 size={15} /> : null}
                                            {a.icone === "contas" ? <Wallet size={15} /> : null}
                                            {a.icone === "estoque" ? <Box size={15} /> : null}
                                            {a.icone === "tag" ? <Tag size={15} /> : null}
                                            {a.icone === "situacao" ? <ArrowLeftRight size={15} /> : null}
                                            {a.nome}
                                        </button>
                                    )
                                ))}
                            </div>
                        ) : null}
                        {aberto === "bulk-sit" ? (
                            <div className="ctt-menu is-up os-bulk-sit" role="menu">
                                {SITUACOES.filter((s) => s.status?.[0]).map((s) => (
                                    <button key={s.id} type="button" onClick={() => aplicarStatus(s.status[0])}>
                                        <i style={{ background: s.cor }} /> {s.label}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </div>
            ) : null}

            <footer className={`os-foot${rodapeAberto ? "" : " is-collapsed"}`}>
                <div className="os-foot-nav">
                    {totalPaginas > 1 ? (
                        <nav className="os-pag" aria-label="Páginas">
                            {paginaAtual > 1 ? (
                                <button type="button" className="os-pag-seta" onClick={() => setPagina(paginaAtual - 1)} aria-label="Página anterior">
                                    <ChevronLeft size={16} />
                                </button>
                            ) : null}
                            {faixasPagina(paginaAtual, totalPaginas).map((item) => (
                                item.tipo === "reticencias" ? (
                                    <span key={item.id} className="os-ellipsis">…</span>
                                ) : (
                                    <button
                                        key={item.n}
                                        type="button"
                                        className={item.n === paginaAtual ? "is-active" : ""}
                                        onClick={() => setPagina(item.n)}
                                    >
                                        {String(item.n).padStart(2, "0")}
                                    </button>
                                )
                            ))}
                            {paginaAtual < totalPaginas ? (
                                <button type="button" className="os-pag-seta" onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima página">
                                    <ChevronRight size={16} />
                                </button>
                            ) : null}
                        </nav>
                    ) : null}
                </div>
                <div className="os-foot-tot">
                    {rodapeAberto ? (
                        <>
                            {qtdSel > 0 ? (
                                <span className="os-foot-stat is-sel">
                                    <strong>{moeda(totalSel)}</strong>
                                    <small>selecionadas (R$)</small>
                                </span>
                            ) : null}
                            <span className="os-foot-stat">
                                <strong>{qtdSel || ordenadas.length}</strong>
                                <small>quantidade</small>
                            </span>
                            <span className="os-foot-stat">
                                <strong>{moeda(qtdSel ? totalSel : totalVis)}</strong>
                                <small>valor total (R$)</small>
                            </span>
                        </>
                    ) : null}
                    <button
                        type="button"
                        className="os-rodape-toggle"
                        onClick={() => setRodapeAberto((v) => !v)}
                        aria-expanded={rodapeAberto}
                        aria-label={rodapeAberto ? "Ocultar totalizadores" : "Exibir totalizadores"}
                    >
                        {rodapeAberto ? <ChevronUp size={14} strokeWidth={2} /> : <ChevronDown size={14} strokeWidth={2} />}
                    </button>
                </div>
            </footer>

            {previewPrint ? (
                <div className="os-print-overlay" role="dialog" aria-label="Últimas ordens de serviço">
                    <div className="os-print-toolbar no-print">
                        <button type="button" className="os-print-go" onClick={confirmarImpressao}>
                            Imprimir <kbd>CTRL+ENTER</kbd>
                        </button>
                        <button type="button" className="os-print-close" onClick={fecharPreviewPrint}>
                            fechar <kbd>ESC</kbd>
                        </button>
                    </div>
                    <div className="os-print-sheet">
                        <header className="os-print-cab">
                            <strong>{empresaPrint}</strong>
                            <h1>Últimas ordens de serviço</h1>
                        </header>
                        <table className="os-print-table">
                            <thead>
                                <tr>
                                    <th>Número</th>
                                    <th>Data</th>
                                    <th>Data Prevista</th>
                                    <th>Data de conclusão</th>
                                    <th>Cliente</th>
                                    <th>Situação</th>
                                    <th className="is-num">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {linhasPrint.length === 0 ? (
                                    <tr>
                                        <td colSpan={7}>Nenhuma ordem de serviço para imprimir.</td>
                                    </tr>
                                ) : linhasPrint.map((os) => (
                                    <tr key={os.id}>
                                        <td>{os.numero || os.id}</td>
                                        <td>{dataBr(os.dataAbertura)}</td>
                                        <td>{dataBr(os.dataPrevisao)}</td>
                                        <td>{dataBr(os.dataConclusao)}</td>
                                        <td>{tituloNome(os.cliente) || "—"}</td>
                                        <td>{rotuloPrint(os.status)}</td>
                                        <td className="is-num">{moeda(os.valor)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : null}

            {excluirPainel ? (
                <>
                    <button
                        type="button"
                        className="os-colunas-bg"
                        aria-label="Fechar"
                        onClick={() => setExcluirPainel(null)}
                    />
                    <aside className="os-excluir-panel" role="dialog" aria-labelledby="os-excluir-titulo">
                        <header>
                            <strong id="os-excluir-titulo">
                                {excluirPainel.ids.length > 1
                                    ? "Excluir ordens de serviço"
                                    : "Excluir ordem de serviço"}
                            </strong>
                            <button
                                type="button"
                                className="os-colunas-fechar"
                                onClick={() => setExcluirPainel(null)}
                            >
                                fechar
                                <span aria-hidden="true"><X size={14} /></span>
                            </button>
                        </header>
                        <p className="os-excluir-msg">
                            {excluirPainel.ids.length > 1
                                ? "Confirma a exclusão das ordens de serviço selecionadas?"
                                : "Confirma a exclusão da ordem de serviço selecionada?"}
                        </p>
                        <div className="os-excluir-acoes">
                            <button
                                type="button"
                                className="os-excluir-confirmar"
                                disabled={excluindo}
                                onClick={confirmarExclusaoPainel}
                            >
                                {excluindo ? "excluindo…" : "excluir"}
                            </button>
                            <button
                                type="button"
                                className="os-excluir-cancelar"
                                disabled={excluindo}
                                onClick={() => setExcluirPainel(null)}
                            >
                                cancelar
                            </button>
                        </div>
                    </aside>
                </>
            ) : null}

            {marcadoresPainel ? (
                <>
                    <button
                        type="button"
                        className="os-colunas-bg"
                        aria-label="Fechar"
                        onClick={() => setMarcadoresPainel(null)}
                    />
                    <aside className="os-marcadores-panel" role="dialog" aria-labelledby="os-marcadores-titulo">
                        <header>
                            <strong id="os-marcadores-titulo">Marcadores</strong>
                            <button
                                type="button"
                                className="os-colunas-fechar"
                                onClick={() => setMarcadoresPainel(null)}
                            >
                                fechar
                                <span aria-hidden="true"><X size={14} /></span>
                            </button>
                        </header>
                        <label className="os-marcadores-campo">
                            <span>Marcadores</span>
                            <input
                                type="text"
                                autoFocus
                                value={marcadoresPainel.texto}
                                onChange={(e) => setMarcadoresPainel((a) => ({ ...a, texto: e.target.value }))}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        salvarMarcadoresPainel();
                                    }
                                }}
                            />
                        </label>
                        <p className="os-marcadores-hint">Separados por vírgula ou tab</p>
                        <button
                            type="button"
                            className="os-marcadores-salvar"
                            disabled={salvandoMarcadores}
                            onClick={salvarMarcadoresPainel}
                        >
                            {salvandoMarcadores ? "salvando…" : "salvar"}
                        </button>
                    </aside>
                </>
            ) : null}

            {share ? (
                <>
                    <button type="button" className="os-colunas-bg" aria-label="Fechar" onClick={() => setShare(null)} />
                    <aside className="os-share-panel" role="dialog" aria-labelledby="os-share-titulo">
                        <header>
                            <strong id="os-share-titulo">Compartilhar documento</strong>
                            <button type="button" className="os-colunas-fechar" onClick={() => setShare(null)}>
                                fechar
                                <span aria-hidden="true"><X size={14} /></span>
                            </button>
                        </header>
                        <label className="os-share-campo">
                            <span>E-mail do destinatário</span>
                            <input
                                type="email"
                                value={share.email}
                                onChange={(e) => setShare((a) => ({ ...a, email: e.target.value }))}
                                placeholder="email@cliente.com"
                            />
                        </label>
                        <label className="os-share-campo">
                            <span>Mensagem</span>
                            <textarea
                                rows={10}
                                value={share.mensagem}
                                onChange={(e) => setShare((a) => ({ ...a, mensagem: e.target.value }))}
                            />
                        </label>
                        <button
                            type="button"
                            className="os-share-avancado"
                            onClick={() => setShare((a) => ({ ...a, avancado: !a.avancado }))}
                        >
                            {share.avancado ? "ocultar opções avançadas" : "exibir opções avançadas"}
                        </button>
                        {share.avancado ? (
                            <p className="os-share-hint">
                                O link público abre a ordem de serviço no ERP Tem de Tudo.
                            </p>
                        ) : null}
                        <label className="os-share-toggle">
                            <button
                                type="button"
                                className={`os-switch${share.linkOn ? " is-on" : ""}`}
                                role="switch"
                                aria-checked={share.linkOn}
                                aria-label="gerar link compartilhável"
                                onClick={() => setShare((a) => ({ ...a, linkOn: !a.linkOn }))}
                            >
                                <i />
                            </button>
                            <span>gerar link compartilhável</span>
                        </label>
                        {share.linkOn ? (
                            <label className="os-share-campo">
                                <span>Link para compartilhamento</span>
                                <div className="os-share-link">
                                    <input type="text" readOnly value={share.link} />
                                    <button
                                        type="button"
                                        title="Copiar link"
                                        aria-label="Copiar link"
                                        onClick={() => {
                                            navigator.clipboard?.writeText(share.link).catch(() => {});
                                        }}
                                    >
                                        <Copy size={15} />
                                    </button>
                                </div>
                            </label>
                        ) : null}
                        <div className="os-share-acoes">
                            <button
                                type="button"
                                className="os-filtro-aplicar"
                                onClick={() => {
                                    const corpo = share.linkOn
                                        ? `${share.mensagem}\n\n${share.link}`
                                        : share.mensagem;
                                    const assunto = encodeURIComponent(`Ordem de serviço ${share.os.numero || share.os.id}`);
                                    const body = encodeURIComponent(corpo);
                                    const para = encodeURIComponent(share.email || "");
                                    window.location.href = `mailto:${para}?subject=${assunto}&body=${body}`;
                                }}
                            >
                                <Mail size={15} />
                                enviar por e-mail
                            </button>
                            <button
                                type="button"
                                className="os-share-wa"
                                onClick={() => {
                                    const texto = share.linkOn
                                        ? `${share.mensagem}\n\n${share.link}`
                                        : share.mensagem;
                                    const fone = foneWa(share.celular);
                                    const url = fone
                                        ? `https://wa.me/${fone}?text=${encodeURIComponent(texto)}`
                                        : `https://wa.me/?text=${encodeURIComponent(texto)}`;
                                    window.open(url, "_blank", "noopener,noreferrer");
                                }}
                            >
                                whatsapp
                            </button>
                            <button type="button" className="os-filtro-cancelar" onClick={() => setShare(null)}>
                                cancelar
                            </button>
                        </div>
                        <p className="os-share-foot">
                            Este formulário envia a mensagem pelo aplicativo de e-mail ou WhatsApp do seu dispositivo.
                        </p>
                    </aside>
                </>
            ) : null}

            {aberto === "colunas" ? (
                <>
                    <button type="button" className="os-colunas-bg" aria-label="Fechar" onClick={() => setAberto(null)} />
                    <aside className="os-colunas-modal" role="dialog" aria-labelledby="os-colunas-titulo">
                        <header>
                            <strong id="os-colunas-titulo">Informações visíveis</strong>
                            <button type="button" className="os-colunas-fechar" onClick={() => setAberto(null)}>
                                fechar
                                <span aria-hidden="true"><X size={14} /></span>
                            </button>
                        </header>
                        <p>Selecione abaixo quais informações deseja que estejam visíveis</p>
                        <label className="os-colunas-todas">
                            <input
                                type="checkbox"
                                checked={COLUNAS_CONFIG_OS.every((c) => rascunhoColunas.includes(c.id))}
                                onChange={(e) => setRascunhoColunas(
                                    e.target.checked ? COLUNAS_CONFIG_OS.map((c) => c.id) : []
                                )}
                            />
                            <span>Colunas</span>
                        </label>
                        <ul className="os-colunas-lista">
                            {COLUNAS_CONFIG_OS.map((c) => {
                                const ligada = rascunhoColunas.includes(c.id);
                                return (
                                    <li key={c.id}>
                                        <button
                                            type="button"
                                            className={`os-switch${ligada ? " is-on" : ""}`}
                                            role="switch"
                                            aria-checked={ligada}
                                            aria-label={c.label}
                                            onClick={() => setRascunhoColunas((atual) => (
                                                ligada ? atual.filter((id) => id !== c.id) : [...atual, c.id]
                                            ))}
                                        >
                                            <i />
                                        </button>
                                        <span>{c.label}</span>
                                    </li>
                                );
                            })}
                        </ul>
                        <footer className="os-filtro-acoes">
                            <button
                                type="button"
                                className="os-filtro-aplicar"
                                onClick={() => {
                                    const next = rascunhoColunas.length ? rascunhoColunas : ["numero", "cliente"];
                                    setColunas(next);
                                    localStorage.setItem(COLUNAS_KEY, JSON.stringify(next));
                                    setAberto(null);
                                }}
                            >
                                aplicar
                            </button>
                            <button
                                type="button"
                                className="os-filtro-cancelar"
                                onClick={() => {
                                    setRascunhoColunas(colunas);
                                    setAberto(null);
                                }}
                            >
                                cancelar
                            </button>
                        </footer>
                    </aside>
                </>
            ) : null}
        </div>
    );
}
