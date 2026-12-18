import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeftRight, ArrowUp, Ban, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, FileDown, FileUp, Filter, Landmark, MoreHorizontal, Pencil, Printer, Search, SlidersHorizontal, Tag, Trash2, Upload, X } from "lucide-react";

import { listarCategoriasFinanceiras } from "../../services/balancete.service";
import {
    atualizarMovimento,
    buscarFechamentoCaixa,
    buscarMovimento,
    excluirMovimento,
    importarCaixa,
    listarBloqueiosCaixa,
    listarCaixa,
    listarContasCaixa,
    listarSaldosContasCaixa,
    resumoCaixa,
    salvarFechamentoCaixa,
    salvarMovimento,
    transferirCaixa
} from "../../services/caixa.service";
import { listarClientes } from "../../services/clientes.service";
import {
    centavos,
    competenciaBr,
    dataBr,
    diaAnterior,
    isoLocal,
    moedaCaixa,
    partesLancamento,
    periodoCaixaLista,
    valorCaixa
} from "../../constants/caixaCalculo";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/os.css";
import "../../styles/pages/pedidos-venda.css";
import "../../styles/pages/caixa.css";

const POR_PAGINA = 100;
const PERIODOS_EMISSAO = [
    ["sem", "sem filtro"],
    ["30", "últimos 30 dias"],
    ["dia", "do dia"],
    ["semana", "da semana"],
    ["mes", "do mês"],
    ["intervalo", "intervalo"]
];
const PERIODOS_COMPETENCIA = [
    ["sem", "sem filtro"],
    ["30", "últimos 30 dias"],
    ["mes", "do mês"],
    ["intervalo", "intervalo"],
    ["sem-comp", "sem competência"]
];
const PERIODO_PADRAO = "sem";
const CONTA_PADRAO = "sem filtro";
const REFINOS = [
    ["", "Não refinar"],
    ["historico", "Histórico"],
    ["pedido", "Pedido de venda"],
    ["nf", "Nota Fiscal"],
    ["entrada", "Nota de Entrada"],
    ["compra", "Ordem de Compra"]
];
const MARCADOR_SEM = "__sem__";
const MARCADOR_CFG = "__cfg__";
const MARCADORES_CFG_KEY = "caixa.marcadores.config";
const CONTAS_TAMANHO_KEY = "caixa.contas.tamanho";
const CONTAS_TAMANHO_PADRAO = { width: 560, height: 360 };
const CONTAS_PADRAO = [
    "Caixa",
    "Adam - Banco do Brasil",
    "Adeline - Caixa Econômica",
    "Adeline - NuBank",
    "Adeline - Santander",
    "Caixa Econômica Federal",
    "Felipe - NuBank",
    "Felipe - PicPay",
    "Internet Banking Inter",
    "Mercado Pago - Felipe",
    "Mercado Pago Instituição de Pagamento Ltda",
    "Nu Pagamentos S.A. - Instituição de Pagamentos",
    "NuBank - STG",
    "Olist Conta Digital",
    "PagSeguro - STG",
    "PagSeguro Internet Instituição de Pagamento S/A",
    "Sicoob - STG",
    "Sicoob Credirochas - Cooperativa de Credito CrediR"
];

function normalizarConta(nome) {
    return String(nome || "").replace(/\s+/g, " ").trim();
}

function unificarContas(...listas) {
    const mapa = new Map();
    for (const lista of listas) {
        for (const nome of lista || []) {
            const limpo = normalizarConta(nome);
            if (!limpo) continue;
            const chave = limpo.toLowerCase();
            if (!mapa.has(chave)) mapa.set(chave, limpo);
        }
    }
    return [...mapa.values()].sort((a, b) => (a === "Caixa" ? 0 : 1) - (b === "Caixa" ? 0 : 1) || a.localeCompare(b, "pt-BR"));
}

function lerTamanhoContas() {
    try {
        const bruto = JSON.parse(localStorage.getItem(CONTAS_TAMANHO_KEY) || "null");
        if (!bruto || typeof bruto !== "object") return { ...CONTAS_TAMANHO_PADRAO };
        const width = Number(bruto.width);
        const height = Number(bruto.height);
        if (!Number.isFinite(width) || !Number.isFinite(height)) return { ...CONTAS_TAMANHO_PADRAO };
        // Descarta tamanhos inválidos/pequenos salvos por engano.
        if (width < 420 || height < 260) {
            localStorage.removeItem(CONTAS_TAMANHO_KEY);
            return { ...CONTAS_TAMANHO_PADRAO };
        }
        return {
            width: Math.min(Math.max(width, 420), 920),
            height: Math.min(Math.max(height, 260), 640)
        };
    } catch {
        return { ...CONTAS_TAMANHO_PADRAO };
    }
}

function lerMarcadoresConfig() {
    try {
        const bruto = JSON.parse(localStorage.getItem(MARCADORES_CFG_KEY) || "[]");
        return Array.isArray(bruto) ? [...new Set(bruto.map((item) => String(item || "").trim()).filter(Boolean))] : [];
    } catch {
        return [];
    }
}

function gravarMarcadoresConfig(lista) {
    const limpa = [...new Set((lista || []).map((item) => String(item || "").trim()).filter(Boolean))];
    localStorage.setItem(MARCADORES_CFG_KEY, JSON.stringify(limpa));
    return limpa;
}

function gruposCategoriasFiltro(categorias, extras, busca) {
    const termo = String(busca || "").trim().toLowerCase();
    const mapa = new Map();
    const vistos = new Set();
    for (const item of categorias || []) {
        const nome = String(item?.nome || "").trim();
        if (!nome || vistos.has(nome)) continue;
        if (termo && !nome.toLowerCase().includes(termo) && !String(item?.dreGrupo || "").toLowerCase().includes(termo)) continue;
        const grupo = String(item?.dreGrupo || "").trim()
            || (String(item?.tipo || "").toUpperCase() === "RECEITA" ? "Receitas" : String(item?.tipo || "").toUpperCase() === "DESPESA" ? "Despesas" : "Outras");
        if (!mapa.has(grupo)) mapa.set(grupo, []);
        mapa.get(grupo).push(nome);
        vistos.add(nome);
    }
    for (const nome of extras || []) {
        const texto = String(nome || "").trim();
        if (!texto || vistos.has(texto)) continue;
        if (termo && !texto.toLowerCase().includes(termo)) continue;
        if (!mapa.has("Outras")) mapa.set("Outras", []);
        mapa.get("Outras").push(texto);
        vistos.add(texto);
    }
    return [...mapa.entries()].map(([grupo, itens]) => [grupo, itens.sort((a, b) => a.localeCompare(b, "pt-BR"))]);
}

function rotuloPeriodo(periodo, tipoData) {
    const lista = tipoData === "competencia" ? PERIODOS_COMPETENCIA : PERIODOS_EMISSAO;
    const achado = lista.find((item) => item[0] === periodo);
    if (achado) return achado[1];
    if (periodo === "sem") return "sem filtro";
    if (periodo === "30") return "últimos 30 dias";
    return "período";
}

function tituloPeriodo(periodo, deLivre, ateLivre, tipoData = "emissao") {
    if (periodo === "intervalo") return `${dataBr(deLivre)} a ${dataBr(ateLivre)}`;
    const rotulo = rotuloPeriodo(periodo, tipoData);
    return rotulo.charAt(0).toUpperCase() + rotulo.slice(1);
}

function nomeAnexo(anexos) {
    if (!anexos) return "Nenhum anexo. O tamanho do arquivo não deve ultrapassar 2Mb.";
    if (String(anexos).startsWith("{")) {
        try {
            return JSON.parse(anexos).nome || "Anexo";
        } catch {
            return "Anexo";
        }
    }
    return anexos;
}

function valorOrdenacao(item, campo) {
    const tipo = String(item.tipo || "").toUpperCase();
    if (campo === "entradas") return tipo === "SAIDA" ? 0 : centavos(item.valor);
    if (campo === "saidas") return tipo === "SAIDA" ? centavos(item.valor) : 0;
    if (campo === "valor") return centavos(item.valor);
    if (campo === "origem") return origemLetra(item);
    if (campo === "data" || campo === "dataMovimento") return String(item.dataMovimento || "");
    return String(item[campo] || "");
}

function lerBlocosOfx(texto) {
    const fechados = [...texto.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)].map((bloco) => bloco[1]);
    if (fechados.length) return fechados;
    return texto.split(/<STMTTRN>/i).slice(1).map((bloco) => bloco.split(/<\/STMTTRN>/i)[0] || bloco);
}

function mensagemErro(erro) {
    return erro?.response?.data?.mensagem || erro?.message || "Não foi possível concluir a operação.";
}

function origemLetra(item) {
    const texto = String(item?.origem || "").toUpperCase();
    const historico = String(item?.descricao || "").toLowerCase();
    if (texto.includes("PEDIDO") || texto === "PDV" || historico.includes("pedido de venda")) return "V";
    if (texto === "BLING" && historico.includes("pedido")) return "V";
    if (texto.includes("RECEBER") || historico.includes("liquidação") || historico.includes("liquidacao")) return "B";
    if (texto.includes("PAGAR")) return "P";
    if (texto === "OS") return "S";
    if (texto === "TRANSFERENCIA") return "T";
    return "";
}

function numeroPedidoCaixa(item) {
    const historico = String(item?.descricao || "");
    const achado = historico.match(/pedido\s+de\s+venda\s+n[ºo°.]?\s*(\d+)/i)
        || historico.match(/n[ºo°.]\s*(\d+)/i);
    return achado?.[1] || "";
}

function origemMeta(item) {
    const letra = origemLetra(item);
    if (!letra) return null;
    if (letra === "V") {
        const numero = numeroPedidoCaixa(item);
        return {
            letra,
            title: "Pedido de venda",
            className: "is-venda",
            to: numero ? `/vendas#edit/${encodeURIComponent(numero)}` : ""
        };
    }
    if (letra === "B") {
        const baixaLocal = String(item?.origem || "").toUpperCase().includes("RECEBER");
        return {
            letra,
            title: "Liquidação de conta",
            className: "is-baixa",
            to: baixaLocal && item?.referenciaId ? `/contas_receber#/edit/${item.referenciaId}` : ""
        };
    }
    if (letra === "P") {
        return { letra, title: "Conta a pagar", className: "is-pagar", to: "" };
    }
    if (letra === "S") {
        return {
            letra,
            title: "Ordem de serviço",
            className: "is-os",
            to: item?.referenciaId ? `/ordem_servicos#edit/${item.referenciaId}` : ""
        };
    }
    if (letra === "T") {
        return { letra, title: "Transferência", className: "is-transf", to: "" };
    }
    return { letra, title: item?.origem || letra, className: "", to: "" };
}

function OrigemCaixa({ item }) {
    const meta = origemMeta(item);
    if (!meta) return null;
    const classe = `cx-origem ${meta.className}`.trim();
    if (meta.to) {
        return <Link to={meta.to} className={classe} title={meta.title} aria-label={meta.title}>{meta.letra}</Link>;
    }
    return <span className={classe} title={meta.title}>{meta.letra}</span>;
}

function nomeCategoria(categoria, categorias) {
    const texto = String(categoria || "").trim();
    if (!texto) return "";
    const achada = categorias.find((item) => item.codigo === texto || item.nome === texto);
    return achada?.nome || texto;
}

function diaMovimento(item, tipoData) {
    if (tipoData === "competencia" && item.competencia) {
        return String(item.competencia).slice(0, 10);
    }
    return String(item.dataMovimento || "").slice(0, 10);
}

function baixar(nome, conteudo, tipo) {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    URL.revokeObjectURL(url);
}

function linhasExportacao(lista) {
    return lista.map((item) => [
        dataBr(item.dataMovimento),
        competenciaBr(item.competencia),
        item.descricao || "",
        item.clienteNome || "",
        item.categoria || "",
        String(item.tipo || "").toUpperCase() === "SAIDA" ? "" : (Number(item.valor || 0).toFixed(2).replace(".", ",")),
        String(item.tipo || "").toUpperCase() === "SAIDA" ? (Number(item.valor || 0).toFixed(2).replace(".", ",")) : "",
        item.marcadores || "",
        item.origem || "",
        item.conta || "Caixa"
    ]);
}

function idRotaCaixa(item) {
    if (String(item?.origem || "").toUpperCase() === "BLING" && item?.referenciaId) {
        return item.referenciaId;
    }
    return item?.id;
}

export default function Caixa() {
    const { hash, pathname } = useLocation();
    const editar = String(hash).match(/^#edit\/(\d+)/);
    if (hash === "#add" || hash === "#/add") {
        return <CaixaForm />;
    }
    const editarBarra = String(hash).match(/^#\/edit\/(\d+)/);
    if (editar || editarBarra) {
        return <CaixaForm id={(editar || editarBarra)[1]} />;
    }
    if (hash === "#importar" || hash === "#/importar") {
        return <CaixaImportar />;
    }
    return <CaixaLista pathname={pathname} />;
}

function CaixaLista({ pathname }) {
    const navigate = useNavigate();
    const [tipoData, setTipoData] = useState("emissao");
    const [periodo, setPeriodo] = useState(PERIODO_PADRAO);
    const [deLivre, setDeLivre] = useState(isoLocal());
    const [ateLivre, setAteLivre] = useState(isoLocal());
    const [busca, setBusca] = useState("");
    const [buscaTexto, setBuscaTexto] = useState("");
    const [refinar, setRefinar] = useState("");
    const [conta, setConta] = useState(CONTA_PADRAO);
    const [contas, setContas] = useState(["Caixa"]);
    const [saldosContas, setSaldosContas] = useState([]);
    const [contaHover, setContaHover] = useState(null);
    const [categorias, setCategorias] = useState([]);
    const [categoriaFiltro, setCategoriaFiltro] = useState([]);
    const [marcadorFiltro, setMarcadorFiltro] = useState("");
    const [valorDe, setValorDe] = useState("");
    const [valorAte, setValorAte] = useState("");
    const [valorExato, setValorExato] = useState(false);
    const [rascunhoFiltro, setRascunhoFiltro] = useState({ categorias: [], marcador: "", de: "", ate: "", exato: false });
    const [categoriaMenuAberto, setCategoriaMenuAberto] = useState(false);
    const [categoriaBuscaFiltro, setCategoriaBuscaFiltro] = useState("");
    const [marcadorMenuAberto, setMarcadorMenuAberto] = useState(false);
    const [marcadoresConfig, setMarcadoresConfig] = useState(() => lerMarcadoresConfig());
    const [marcadorConfigTexto, setMarcadorConfigTexto] = useState("");
    const [lista, setLista] = useState([]);
    const [resumo, setResumo] = useState({});
    const [loading, setLoading] = useState(true);
    const [aviso, setAviso] = useState("");
    const [menu, setMenu] = useState("");
    const [abaPainel, setAbaPainel] = useState("periodo");
    const [tamanhoContas, setTamanhoContas] = useState(() => lerTamanhoContas() || CONTAS_TAMANHO_PADRAO);
    const contasMenuRef = useRef(null);
    const contasResizeIgnorar = useRef(true);
    const [painel, setPainel] = useState("");
    const [pagina, setPagina] = useState(1);
    const [ordem, setOrdem] = useState({ campo: "dataMovimento", dir: "desc" });
    const [marcados, setMarcados] = useState([]);
    const [linhaMenu, setLinhaMenu] = useState(null);
    const [fechamento, setFechamento] = useState("");
    const [fechamentoPasso, setFechamentoPasso] = useState(false);
    const [formatoExportacao, setFormatoExportacao] = useState("xls");
    const [bloqueios, setBloqueios] = useState([]);
    const [transferencia, setTransferencia] = useState({ data: isoLocal(), valor: "", origem: "Caixa", destino: "", historico: "Transferência entre contas" });
    const [marcadorTexto, setMarcadorTexto] = useState("");
    const [contaDestino, setContaDestino] = useState("");
    const [contaOfx, setContaOfx] = useState("Caixa");
    const [impressao, setImpressao] = useState(null);
    const ofxRef = useRef(null);

    const faixa = periodoCaixaLista(periodo, deLivre, ateLivre);

    async function carregar() {
        setLoading(true);
        try {
            const contaApi = conta === "sem filtro" ? "" : conta;
            const filtros = { conta: contaApi, tipoData, de: faixa.de, ate: faixa.ate };
            const [movs, tot, nomes, cats, saldos] = await Promise.all([
                listarCaixa(filtros),
                resumoCaixa({ conta: contaApi, tipoData, de: faixa.de, ate: faixa.ate }),
                listarContasCaixa().catch(() => ["Caixa"]),
                listarCategoriasFinanceiras().catch(() => []),
                listarSaldosContasCaixa().catch(() => [])
            ]);
            setCategorias(Array.isArray(cats) ? cats : []);
            setLista(movs);
            setResumo(tot);
            const unificadas = unificarContas(CONTAS_PADRAO, Array.isArray(nomes) ? nomes : [], (saldos || []).map((item) => item?.nome));
            setContas(unificadas);
            const mapaSaldo = new Map();
            for (const item of Array.isArray(saldos) ? saldos : []) {
                const chave = normalizarConta(item?.nome).toLowerCase();
                if (!chave) continue;
                const atual = Number(mapaSaldo.get(chave) || 0);
                const valor = Number(item?.saldoHoje || 0);
                // Preferência pelo saldo com movimento quando há nomes duplicados por espaços.
                mapaSaldo.set(chave, Math.abs(valor) >= Math.abs(atual) ? valor : atual);
            }
            setSaldosContas(unificadas.map((nome) => ({
                nome,
                saldoHoje: mapaSaldo.get(normalizarConta(nome).toLowerCase()) || 0
            })));
            setAviso("");
        } catch (erro) {
            setLista([]);
            setAviso(mensagemErro(erro) || "Não foi possível carregar o caixa.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        const espera = setTimeout(() => setBusca(buscaTexto.trim()), 280);
        return () => clearTimeout(espera);
    }, [buscaTexto]);

    useEffect(() => {
        carregar();
        setPagina(1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [conta, busca, refinar, tipoData, periodo, deLivre, ateLivre]);

    useEffect(() => {
        if (menu !== "contas") return undefined;
        const el = contasMenuRef.current;
        if (!el || typeof ResizeObserver === "undefined") return undefined;
        contasResizeIgnorar.current = true;
        const liberar = window.setTimeout(() => { contasResizeIgnorar.current = false; }, 200);
        let timer = 0;
        const observer = new ResizeObserver(() => {
            if (contasResizeIgnorar.current) return;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                const width = Math.round(el.offsetWidth);
                const height = Math.round(el.offsetHeight);
                if (width < 420 || height < 260) return;
                const proximo = {
                    width: Math.min(Math.max(width, 420), 920),
                    height: Math.min(Math.max(height, 260), 640)
                };
                setTamanhoContas(proximo);
                localStorage.setItem(CONTAS_TAMANHO_KEY, JSON.stringify(proximo));
            }, 120);
        });
        observer.observe(el);
        return () => {
            window.clearTimeout(liberar);
            window.clearTimeout(timer);
            observer.disconnect();
        };
    }, [menu]);

    const filtrada = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        const deValor = valorDe.trim() ? centavos(valorDe) : null;
        const ateValor = valorAte.trim() ? centavos(valorAte) : null;
        return lista.filter((item) => {
            if (periodo === "sem-comp" && String(item.competencia || "").trim()) return false;
            const partes = partesLancamento(item);
            if (termo) {
                const alvo = `${partes.cliente} ${partes.historico} ${item.categoria || ""} ${item.marcadores || ""}`.toLowerCase();
                if (refinar === "historico" && !partes.historico.toLowerCase().includes(termo)) return false;
                if (refinar === "pedido" && !(partes.historico.toLowerCase().includes(termo) && /pedido/i.test(partes.historico))) return false;
                if (refinar === "nf" && !(partes.historico.toLowerCase().includes(termo) && /nota|nf/i.test(partes.historico))) return false;
                if (refinar === "entrada" && !(partes.historico.toLowerCase().includes(termo) && /entrada/i.test(`${partes.historico} ${item.origem || ""}`))) return false;
                if (refinar === "compra" && !(partes.historico.toLowerCase().includes(termo) && /compra/i.test(`${partes.historico} ${item.origem || ""}`))) return false;
                if (!refinar && !alvo.includes(termo) && !partes.cliente.toLowerCase().includes(termo)) return false;
            }
            if (categoriaFiltro.length) {
                const nome = nomeCategoria(item.categoria, categorias);
                if (!categoriaFiltro.includes(nome) && !categoriaFiltro.includes(item.categoria)) return false;
            }
            if (marcadorFiltro === MARCADOR_SEM && String(item.marcadores || "").trim()) return false;
            if (marcadorFiltro && marcadorFiltro !== MARCADOR_SEM && !String(item.marcadores || "").toLowerCase().includes(marcadorFiltro.toLowerCase())) return false;
            const valor = centavos(item.valor);
            if (valorExato && deValor != null && valor !== deValor) return false;
            if (!valorExato && deValor != null && valor < deValor) return false;
            if (!valorExato && ateValor != null && valor > ateValor) return false;
            return true;
        });
    }, [lista, busca, refinar, categoriaFiltro, marcadorFiltro, valorDe, valorAte, valorExato, categorias, periodo]);

    const filtrosExtras = Boolean(busca || categoriaFiltro.length || marcadorFiltro || valorDe || valorAte || periodo === "sem-comp");

    const ordenada = useMemo(() => {
        const copia = [...filtrada];
        copia.sort((a, b) => {
            const dir = ordem.dir === "asc" ? 1 : -1;
            const va = valorOrdenacao(a, ordem.campo);
            const vb = valorOrdenacao(b, ordem.campo);
            if (va < vb) return -1 * dir;
            if (va > vb) return 1 * dir;
            return Number(a.id || 0) - Number(b.id || 0);
        });
        return copia;
    }, [filtrada, ordem]);

    const totaisFiltrados = useMemo(() => {
        const entradas = filtrada.reduce((s, item) => String(item.tipo).toUpperCase() === "SAIDA" ? s : s + Number(item.valor || 0), 0);
        const saidas = filtrada.reduce((s, item) => String(item.tipo).toUpperCase() === "SAIDA" ? s + Number(item.valor || 0) : s, 0);
        const saldoInicial = Number(resumo.saldoInicial || 0);
        return {
            entradas,
            saidas,
            saldoInicial,
            saldoFinal: filtrosExtras ? saldoInicial + entradas - saidas : Number(resumo.saldoFinal || 0),
            selecionados: ordenada.filter((item) => marcados.includes(item.id)).reduce((s, item) => s + Number(item.valor || 0), 0)
        };
    }, [filtrada, filtrosExtras, resumo.saldoInicial, resumo.saldoFinal, ordenada, marcados]);

    const paginas = Math.max(1, Math.ceil(ordenada.length / POR_PAGINA));
    const visiveis = ordenada.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

    const baseSaldo = filtrosExtras ? filtrada : lista;

    const grupos = useMemo(() => {
        const saida = [];
        const mostrarSaldos = ordem.campo === "data" || ordem.campo === "dataMovimento";
        if (faixa.de && mostrarSaldos && pagina === 1) {
            saida.push({ tipo: "saldo", chave: `ini-${faixa.de}`, texto: "saldo em", data: dataBr(diaAnterior(faixa.de)), valor: totaisFiltrados.saldoInicial });
        }
        let diaAtual = "";
        visiveis.forEach((item, indice) => {
            const dia = diaMovimento(item, tipoData);
            if (mostrarSaldos && diaAtual && dia !== diaAtual) {
                saida.push({ tipo: "saldo", chave: `dia-${diaAtual}`, texto: "saldo em", data: dataBr(diaAtual), valor: saldoDoDia(baseSaldo, diaAtual, totaisFiltrados.saldoInicial, tipoData, faixa.de) });
            }
            diaAtual = dia;
            saida.push({ tipo: "mov", chave: item.id, item });
            if (indice === visiveis.length - 1 && dia) {
                const ultimoDaPagina = ordenada[(pagina * POR_PAGINA)];
                const proximoDia = ultimoDaPagina ? diaMovimento(ultimoDaPagina, tipoData) : "";
                if (mostrarSaldos && (!ultimoDaPagina || proximoDia !== dia)) {
                    saida.push({ tipo: "saldo", chave: `fim-${dia}`, texto: "saldo em", data: dataBr(dia), valor: saldoDoDia(baseSaldo, dia, totaisFiltrados.saldoInicial, tipoData, faixa.de) });
                }
            }
        });
        return saida;
    }, [visiveis, ordenada, baseSaldo, pagina, faixa.de, totaisFiltrados.saldoInicial, tipoData, ordem.campo]);

    function ordenar(campo) {
        setOrdem((atual) => ({ campo, dir: atual.campo === campo && atual.dir === "desc" ? "asc" : "desc" }));
    }

    function classeOrdenacao(campo) {
        if (ordem.campo !== campo) return "";
        return ordem.dir === "asc" ? "is-asc" : "is-desc";
    }

    const filtrosAtivos = Boolean(
        buscaTexto.trim()
        || busca.trim()
        || refinar
        || periodo !== PERIODO_PADRAO
        || tipoData !== "emissao"
        || categoriaFiltro.length
        || marcadorFiltro
        || valorDe
        || valorAte
        || valorExato
        || conta !== CONTA_PADRAO
    );

    function limpar() {
        const hoje = isoLocal();
        setBusca("");
        setBuscaTexto("");
        setRefinar("");
        setPeriodo(PERIODO_PADRAO);
        setTipoData("emissao");
        setDeLivre(hoje);
        setAteLivre(hoje);
        setConta(CONTA_PADRAO);
        setAbaPainel("periodo");
        setCategoriaFiltro([]);
        setMarcadorFiltro("");
        setValorDe("");
        setValorAte("");
        setValorExato(false);
        setRascunhoFiltro({ categorias: [], marcador: "", de: "", ate: "", exato: false });
        setCategoriaMenuAberto(false);
        setMarcadorMenuAberto(false);
        setCategoriaBuscaFiltro("");
        setMarcados([]);
        setPagina(1);
        setOrdem({ campo: "dataMovimento", dir: "desc" });
        setLinhaMenu(null);
        setMenu("");
        setPainel("");
    }

    function abrirPainel(aba) {
        if (menu === "painel" && abaPainel === aba) {
            setMenu("");
            setCategoriaMenuAberto(false);
            setMarcadorMenuAberto(false);
            return;
        }
        setAbaPainel(aba);
        setCategoriaMenuAberto(false);
        setMarcadorMenuAberto(false);
        setCategoriaBuscaFiltro("");
        if (aba === "filtros") {
            setRascunhoFiltro({ categorias: [...categoriaFiltro], marcador: marcadorFiltro, de: valorDe, ate: valorAte, exato: valorExato });
        }
        setMenu("painel");
    }

    function rotuloMarcador(valor) {
        if (!valor) return "Sem filtro por marcador";
        if (valor === MARCADOR_SEM) return "Sem marcadores";
        return valor;
    }

    function escolherMarcador(valor) {
        if (valor === MARCADOR_CFG) {
            setMarcadorConfigTexto(marcadoresConfig.join(", "));
            setPainel("marcadores-config");
            setMenu("");
            setMarcadorMenuAberto(false);
            return;
        }
        setRascunhoFiltro({ ...rascunhoFiltro, marcador: valor });
        setMarcadorMenuAberto(false);
    }

    function salvarConfigMarcadores() {
        const limpa = gravarMarcadoresConfig(marcadorConfigTexto.split(/[,;\t]/));
        setMarcadoresConfig(limpa);
        setPainel("");
        setAviso(limpa.length ? `${limpa.length} marcador(es) configurado(s).` : "Catálogo de marcadores limpo.");
    }

    function trocarTipoData(proximo) {
        setTipoData(proximo);
        if (proximo === "competencia" && (periodo === "dia" || periodo === "semana")) {
            setPeriodo(PERIODO_PADRAO);
        }
        if (proximo === "emissao" && periodo === "sem-comp") {
            setPeriodo(PERIODO_PADRAO);
        }
    }

    function escolherPeriodo(id) {
        setPeriodo(id);
        if (id !== "intervalo") {
            const hoje = isoLocal();
            setDeLivre(hoje);
            setAteLivre(hoje);
        }
    }

    function itensImpressao(somenteMarcados = false) {
        return somenteMarcados && marcados.length
            ? ordenada.filter((item) => marcados.includes(item.id))
            : ordenada;
    }

    function abrirImpressao(somenteMarcados = false) {
        setImpressao({
            titulo: `Caixa ${tituloPeriodo(periodo, deLivre, ateLivre, tipoData)}`,
            itens: itensImpressao(somenteMarcados)
        });
        setMenu("");
    }

    function confirmarImpressao() {
        window.print();
    }

    useEffect(() => {
        if (!impressao) return undefined;
        function tecla(evento) {
            if (evento.key === "Escape") {
                setImpressao(null);
            }
            if (evento.key === "Enter" && (evento.ctrlKey || evento.metaKey)) {
                evento.preventDefault();
                window.print();
            }
        }
        window.addEventListener("keydown", tecla);
        return () => window.removeEventListener("keydown", tecla);
    }, [impressao]);

    function exportar(formato) {
        const base = marcados.length ? ordenada.filter((item) => marcados.includes(item.id)) : ordenada;
        const cab = ["Data", "Competência", "Histórico", "Cliente", "Categoria", "Entradas", "Saídas", "Marcadores", "Origem", "Conta"];
        const linhas = [cab, ...linhasExportacao(base)];
        if (formato === "csv") {
            baixar("caixa.csv", linhas.map((linha) => linha.map((cel) => `"${String(cel).replace(/"/g, '""')}"`).join(";")).join("\n"), "text/csv;charset=utf-8");
        } else {
            const html = `<table>${linhas.map((linha) => `<tr>${linha.map((cel) => `<td>${cel}</td>`).join("")}</tr>`).join("")}</table>`;
            baixar("caixa.xls", html, "application/vnd.ms-excel");
        }
        setPainel("");
        setAviso("Exportação gerada.");
    }

    async function salvarTransferencia() {
        try {
            await transferirCaixa({
                data: transferencia.data,
                valor: transferencia.valor,
                origem: transferencia.origem || conta,
                destino: transferencia.destino,
                historico: transferencia.historico
            });
            setPainel("");
            setAviso("Transferência registrada.");
            await carregar();
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    async function abrirFechamento() {
        const atual = await buscarFechamentoCaixa();
        setFechamento(atual.data || "");
        setFechamentoPasso(Boolean(atual.data));
        setPainel("fechamento");
        setMenu("");
    }

    async function gravarFechamento() {
        if (!fechamento) {
            setAviso("Informe a data de fechamento.");
            return;
        }
        if (!window.confirm(`Fechar o período financeiro até ${dataBr(fechamento)}? Lançamentos até essa data ficarão bloqueados.`)) {
            return;
        }
        try {
            await salvarFechamentoCaixa(fechamento);
            setPainel("");
            setAviso("Fechamento financeiro gravado.");
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    async function abrirBloqueios() {
        setBloqueios(await listarBloqueiosCaixa());
        setPainel("bloqueios");
        setMenu("");
    }

    async function excluir(item) {
        if (!window.confirm("Excluir este registro? Esta operação não poderá ser desfeita.")) {
            return;
        }
        try {
            await excluirMovimento(item.id);
            setLinhaMenu(null);
            setMarcados((atual) => atual.filter((id) => id !== item.id));
            await carregar();
            setAviso("Lançamento excluído.");
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    async function excluirMarcados() {
        if (!marcados.length) return;
        if (!window.confirm(`Excluir ${marcados.length} lançamento(s)? Esta operação não poderá ser desfeita.`)) {
            return;
        }
        try {
            for (const id of marcados) {
                await excluirMovimento(id);
            }
            setMarcados([]);
            setMenu("");
            await carregar();
            setAviso("Lançamentos excluídos.");
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    function imprimirRecibo(item) {
        const w = window.open("", "_blank");
        if (!w) return;
        w.document.write(`<!doctype html><html><body style="font-family:sans-serif;padding:24px"><h1>Recibo</h1><p>${dataBr(item.dataMovimento)}</p><p>${item.descricao || ""}</p><p>${item.clienteNome || ""}</p><p>${moedaCaixa(item.valor)}</p></body></html>`);
        w.document.close();
        w.print();
        setLinhaMenu(null);
    }

    function imprimirRecibosMarcados() {
        const itens = ordenada.filter((item) => marcados.includes(item.id));
        const w = window.open("", "_blank");
        if (!w) return;
        w.document.write(`<!doctype html><html><body style="font-family:sans-serif;padding:24px">${itens.map((item) => `<section style="page-break-after:always"><h1>Recibo</h1><p>${dataBr(item.dataMovimento)}</p><p>${item.descricao || ""}</p><p>${item.clienteNome || ""}</p><p>${moedaCaixa(item.valor)}</p></section>`).join("")}</body></html>`);
        w.document.close();
        w.print();
        setMenu("");
    }

    async function gravarMarcadores(item) {
        try {
            await atualizarMovimento(item.id, { ...item, marcadores: marcadorTexto });
            setPainel("");
            await carregar();
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    async function gravarMarcadoresLote() {
        try {
            const selecionados = ordenada.filter((item) => marcados.includes(item.id));
            for (const item of selecionados) {
                await atualizarMovimento(item.id, { ...item, marcadores: marcadorTexto });
            }
            setPainel("");
            setMenu("");
            await carregar();
            setAviso("Marcadores atualizados.");
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    async function gravarConta(item) {
        try {
            await atualizarMovimento(item.id, { ...item, conta: contaDestino || item.conta });
            setPainel("");
            await carregar();
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    async function importarOfx(arquivo) {
        if (!arquivo) return;
        if (arquivo.size > 2 * 1024 * 1024) {
            setAviso("O arquivo não deve ultrapassar 2Mb.");
            return;
        }
        const destino = conta === "sem filtro" ? contaOfx : conta;
        if (!destino || destino === "sem filtro") {
            setAviso("Selecione a conta de destino do OFX.");
            return;
        }
        const texto = await arquivo.text();
        const linhas = lerBlocosOfx(texto).map((corpo) => {
            const valor = Number((corpo.match(/<TRNAMT>([^<\r\n]+)/i) || [])[1] || 0);
            const data = String((corpo.match(/<DTPOSTED>(\d{8})/i) || [])[1] || "");
            const memo = (corpo.match(/<MEMO>([^<\r\n]+)/i) || corpo.match(/<NAME>([^<\r\n]+)/i) || [])[1] || "Extrato OFX";
            return {
                data: data ? `${data.slice(0, 4)}-${data.slice(4, 6)}-${data.slice(6, 8)}` : isoLocal(),
                historico: memo,
                tipo: valor < 0 ? "SAIDA" : "ENTRADA",
                valor: Math.abs(valor),
                conta: destino,
                categoria: "Extrato"
            };
        });
        if (!linhas.length) {
            setAviso("Nenhuma movimentação encontrada no OFX.");
            return;
        }
        const resumoImp = await importarCaixa(linhas);
        setPainel("");
        setAviso(`${resumoImp.novos || 0} lançamento(s) importado(s).`);
        await carregar();
    }

    function irIncluir() {
        const contaNova = conta === "sem filtro" ? "Caixa" : conta;
        sessionStorage.setItem("caixaContaSelecionada", contaNova);
        navigate(`${pathname}#/add`);
    }

    const nomesCategoria = [...new Set([...categorias.map((item) => item.nome), ...lista.map((item) => nomeCategoria(item.categoria, categorias))].filter(Boolean))];
    const nomesMarcador = [...new Set([
        ...marcadoresConfig,
        ...lista.flatMap((item) => String(item.marcadores || "").split(/[,;\t]/).map((parte) => parte.trim()).filter(Boolean))
    ])].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const gruposCategoria = gruposCategoriasFiltro(categorias, nomesCategoria, categoriaBuscaFiltro);
    const nomesCategoriaVisiveis = gruposCategoria.flatMap(([, itens]) => itens);
    const todasCategoriasMarcadas = nomesCategoriaVisiveis.length > 0 && nomesCategoriaVisiveis.every((nome) => rascunhoFiltro.categorias.includes(nome));
    const saldoTodasContas = saldosContas.reduce((s, item) => s + Number(item.saldoHoje || 0), 0);
    const resumoPorConta = useMemo(() => {
        const mapa = new Map();
        for (const item of lista) {
            const nome = String(item.conta || "Caixa").replace(/\s+/g, " ").trim();
            const atual = mapa.get(nome) || { entradas: 0, saidas: 0 };
            const tipo = String(item.tipo || "").toUpperCase();
            const valor = Number(item.valor || 0);
            if (tipo === "ENTRADA") atual.entradas += valor;
            else if (tipo === "SAIDA") atual.saidas += valor;
            mapa.set(nome, atual);
        }
        return mapa;
    }, [lista]);

    return (
        <div className="os-page cx-page">
            <div className="cx-topo">
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to="/index">Início</Link>
                    <span aria-hidden="true">›</span>
                    <Link to="/relatorio/financeiro">finanças</Link>
                    <span aria-hidden="true">›</span>
                    <span className="is-atual" aria-current="page">caixa</span>
                </nav>
                <div className="cx-acoes">
                    <button type="button" onClick={() => abrirImpressao(false)}><Printer size={15} /> imprimir relatório</button>
                    <button type="button" onClick={() => { setTransferencia((a) => ({ ...a, origem: conta === "sem filtro" ? "Caixa" : conta })); setPainel("transferir"); }}><ArrowLeftRight size={15} /> transferir entre contas</button>
                    <button type="button" className="is-primary" onClick={irIncluir}>incluir lançamento</button>
                    <div className="cx-pop">
                        <button type="button" onClick={() => setMenu(menu === "mais" ? "" : "mais")}>mais ações <MoreHorizontal size={15} /></button>
                        {menu === "mais" ? (
                            <div className="cx-menu cx-menu-direita cx-menu-acoes">
                                <button type="button" onClick={() => { setPainel("exportar"); setMenu(""); }}><FileUp size={15} /> exportar lançamentos para planilha</button>
                                <button type="button" onClick={() => { setMenu(""); navigate("/importador_caixa"); }}><FileDown size={15} /> importar lançamentos de uma planilha</button>
                                <button type="button" onClick={() => { setContaOfx(conta === "sem filtro" ? "Caixa" : conta); setPainel("ofx"); setMenu(""); }}><FileDown size={15} /> importar extrato OFX</button>
                                <hr className="cx-menu-sep" />
                                <button type="button" onClick={abrirFechamento}><CalendarDays size={15} /> gerenciar fechamento financeiro</button>
                                <button type="button" onClick={abrirBloqueios}><Ban size={15} /> movimentações financeiras bloqueadas</button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>

            <h1>Caixa e Bancos</h1>
            {aviso ? <p className="prd-aviso">{aviso}</p> : null}

            <div className="cx-barra">
                <label className="cx-busca">
                    <input value={buscaTexto} onChange={(e) => setBuscaTexto(e.target.value)} placeholder="Pesquise por cliente" />
                    <Search size={15} />
                    <button type="button" className="cx-icone" aria-label="refinar busca" onClick={() => setMenu(menu === "refino" ? "" : "refino")}><SlidersHorizontal size={15} /></button>
                    {menu === "refino" ? (
                        <div className="cx-menu">
                            {REFINOS.map(([id, nome]) => (
                                <button key={nome} type="button" className={refinar === id ? "is-on" : ""} onClick={() => { setRefinar(id); setMenu(""); }}>{nome}</button>
                            ))}
                        </div>
                    ) : null}
                </label>
                <div className="cx-pop">
                    <button
                        type="button"
                        className={`cx-chip ${periodo !== PERIODO_PADRAO || (menu === "painel" && abaPainel === "periodo") ? "is-on" : ""}`}
                        onClick={() => abrirPainel("periodo")}
                        title={tituloPeriodo(periodo, deLivre, ateLivre, tipoData)}
                    >
                        <CalendarDays size={14} /> por período
                    </button>
                    <button type="button" className={`cx-chip ${categoriaFiltro.length || marcadorFiltro || valorDe || valorAte || (menu === "painel" && abaPainel === "filtros") ? "is-on" : ""}`} onClick={() => abrirPainel("filtros")}>
                        <Filter size={14} /> filtros
                    </button>
                    {filtrosAtivos ? (
                        <button type="button" className="is-on" onClick={limpar} title="Voltar ao padrão: sem filtro">
                            <X size={14} /> limpar filtros
                        </button>
                    ) : null}
                    {menu === "painel" ? (
                        <div className="cx-menu cx-painel-filtro">
                            <div className="cx-painel-topo">
                                <button type="button" className={abaPainel === "periodo" ? "cx-pill is-on" : "cx-pill"} onClick={() => setAbaPainel("periodo")}>
                                    <CalendarDays size={14} /> por período
                                </button>
                                <button type="button" className={abaPainel === "filtros" ? "cx-pill is-on" : "cx-pill"} onClick={() => { setAbaPainel("filtros"); setRascunhoFiltro({ categorias: [...categoriaFiltro], marcador: marcadorFiltro, de: valorDe, ate: valorAte, exato: valorExato }); }}>
                                    <Filter size={14} /> filtros
                                </button>
                            </div>
                            {abaPainel === "periodo" ? (
                                <div className="cx-periodo-painel">
                                    <div className="cx-subabas">
                                        <button type="button" className={tipoData === "emissao" ? "is-on" : ""} onClick={() => trocarTipoData("emissao")}>por emissão</button>
                                        <button type="button" className={tipoData === "competencia" ? "is-on" : ""} onClick={() => trocarTipoData("competencia")}>por competência</button>
                                    </div>
                                    <p className="cx-menu-rotulo">Período</p>
                                    <div className="cx-periodos">
                                        {(tipoData === "competencia" ? PERIODOS_COMPETENCIA : PERIODOS_EMISSAO).map(([id, nome]) => (
                                            <button key={id} type="button" className={periodo === id ? "cx-chip is-on" : "cx-chip"} onClick={() => escolherPeriodo(id)}>{nome}</button>
                                        ))}
                                    </div>
                                    {periodo === "intervalo" ? (
                                        <div className="cx-intervalo">
                                            <label>De<input type="date" value={deLivre} onChange={(e) => setDeLivre(e.target.value)} /></label>
                                            <label>Até<input type="date" value={ateLivre} onChange={(e) => setAteLivre(e.target.value)} /></label>
                                        </div>
                                    ) : null}
                                </div>
                            ) : (
                                <div className="cx-filtros-caixa">
                                    <label className="cx-campo">Categoria
                                        <div className={`cx-multi ${categoriaMenuAberto ? "is-open" : ""}`}>
                                            <button
                                                type="button"
                                                className="cx-multi-trigger"
                                                onClick={() => { setCategoriaMenuAberto((a) => !a); setMarcadorMenuAberto(false); }}
                                            >
                                                <span>{rascunhoFiltro.categorias.length ? `${rascunhoFiltro.categorias.length} selecionada(s)` : "Nenhuma opção selecionada"}</span>
                                                <ChevronDown size={15} />
                                            </button>
                                            {categoriaMenuAberto ? (
                                                <div className="cx-multi-lista">
                                                    <label className="cx-multi-busca">
                                                        <Search size={14} />
                                                        <input value={categoriaBuscaFiltro} onChange={(e) => setCategoriaBuscaFiltro(e.target.value)} placeholder="Pesquisar" />
                                                    </label>
                                                    <label className="cx-radio cx-multi-todas">
                                                        <input
                                                            type="checkbox"
                                                            checked={todasCategoriasMarcadas}
                                                            onChange={(e) => setRascunhoFiltro({
                                                                ...rascunhoFiltro,
                                                                categorias: e.target.checked
                                                                    ? [...new Set([...rascunhoFiltro.categorias, ...nomesCategoriaVisiveis])]
                                                                    : rascunhoFiltro.categorias.filter((item) => !nomesCategoriaVisiveis.includes(item))
                                                            })}
                                                        />
                                                        Selecionar todas
                                                    </label>
                                                    {gruposCategoria.map(([grupo, itens]) => (
                                                        <div key={grupo} className="cx-multi-grupo">
                                                            <p>{grupo}</p>
                                                            {itens.map((nome) => (
                                                                <label key={nome} className="cx-radio">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={rascunhoFiltro.categorias.includes(nome)}
                                                                        onChange={(e) => setRascunhoFiltro({
                                                                            ...rascunhoFiltro,
                                                                            categorias: e.target.checked
                                                                                ? [...rascunhoFiltro.categorias, nome]
                                                                                : rascunhoFiltro.categorias.filter((item) => item !== nome)
                                                                        })}
                                                                    />
                                                                    {nome}
                                                                </label>
                                                            ))}
                                                        </div>
                                                    ))}
                                                    {!gruposCategoria.length ? <p className="cx-multi-vazio">Nenhuma categoria encontrada</p> : null}
                                                </div>
                                            ) : null}
                                        </div>
                                    </label>
                                    <label className="cx-campo">Valor
                                        <span className={`cx-valor-faixa ${rascunhoFiltro.exato ? "is-exato" : ""}`}>
                                            <input value={rascunhoFiltro.de} onChange={(e) => setRascunhoFiltro({ ...rascunhoFiltro, de: e.target.value })} placeholder="De" />
                                            <input value={rascunhoFiltro.ate} onChange={(e) => setRascunhoFiltro({ ...rascunhoFiltro, ate: e.target.value })} placeholder="Até" disabled={rascunhoFiltro.exato} />
                                        </span>
                                    </label>
                                    <button
                                        type="button"
                                        className={`cx-switch ${rascunhoFiltro.exato ? "is-on" : ""}`}
                                        onClick={() => setRascunhoFiltro({ ...rascunhoFiltro, exato: !rascunhoFiltro.exato, ate: !rascunhoFiltro.exato ? "" : rascunhoFiltro.ate })}
                                    >
                                        <i /> Valor exato
                                    </button>
                                    <label className="cx-campo">Marcador
                                        <div className={`cx-select ${marcadorMenuAberto ? "is-open" : ""}`}>
                                            <button
                                                type="button"
                                                className="cx-select-trigger"
                                                onClick={() => { setMarcadorMenuAberto((a) => !a); setCategoriaMenuAberto(false); }}
                                            >
                                                <span>{rotuloMarcador(rascunhoFiltro.marcador)}</span>
                                                <ChevronDown size={15} />
                                            </button>
                                            {marcadorMenuAberto ? (
                                                <div className="cx-select-lista">
                                                    <button type="button" className={!rascunhoFiltro.marcador ? "is-on" : ""} onClick={() => escolherMarcador("")}>Sem filtro por marcador</button>
                                                    <button type="button" onClick={() => escolherMarcador(MARCADOR_CFG)}>Configuração de marcadores Caixa</button>
                                                    <button type="button" className={rascunhoFiltro.marcador === MARCADOR_SEM ? "is-on" : ""} onClick={() => escolherMarcador(MARCADOR_SEM)}>Sem marcadores</button>
                                                    {nomesMarcador.map((nome) => (
                                                        <button key={nome} type="button" className={rascunhoFiltro.marcador === nome ? "is-on" : ""} onClick={() => escolherMarcador(nome)}>{nome}</button>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </div>
                                    </label>
                                    <div className="cx-acoes">
                                        <button type="button" className="is-primary" onClick={() => { setCategoriaFiltro(rascunhoFiltro.categorias); setMarcadorFiltro(rascunhoFiltro.marcador); setValorDe(rascunhoFiltro.de); setValorAte(rascunhoFiltro.ate); setValorExato(rascunhoFiltro.exato); setMenu(""); setCategoriaMenuAberto(false); setMarcadorMenuAberto(false); }}>aplicar</button>
                                        <button type="button" onClick={() => { setMenu(""); setCategoriaMenuAberto(false); setMarcadorMenuAberto(false); }}>cancelar</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : null}
                </div>
            </div>

            <div className="cx-contas-faixa" aria-label="Contas e saldos">
                <div className="cx-pop cx-contas-mais">
                    <button
                        type="button"
                        className={`cx-chip ${conta !== CONTA_PADRAO || menu === "contas" ? "is-on" : ""}`}
                        onClick={() => setMenu(menu === "contas" ? "" : "contas")}
                    >
                        <Landmark size={14} /> por conta
                    </button>
                    {menu === "contas" ? (
                        <div
                            ref={contasMenuRef}
                            className="cx-menu cx-contas"
                            style={tamanhoContas ? { width: `${tamanhoContas.width}px`, height: `${tamanhoContas.height}px` } : undefined}
                        >
                            <p className="cx-menu-rotulo">Conta</p>
                            <div className="cx-contas-chips">
                                <button type="button" className={conta === CONTA_PADRAO ? "cx-chip is-on" : "cx-chip"} onClick={() => { setConta(CONTA_PADRAO); setMenu(""); }}>sem filtro</button>
                                {contas.map((nome) => (
                                    <button key={nome} type="button" className={conta === nome ? "cx-chip is-on" : "cx-chip"} onClick={() => { setConta(nome); setMenu(""); }}>{nome}</button>
                                ))}
                            </div>
                        </div>
                    ) : null}
                </div>
                <div className="cx-saldo-hoje">
                    <strong className={(conta === CONTA_PADRAO ? saldoTodasContas : Number(resumo.saldoHoje || 0)) < 0 ? "is-neg" : ""}>
                        {valorCaixa(conta === CONTA_PADRAO ? saldoTodasContas : resumo.saldoHoje)}
                    </strong>
                    <span>saldo hoje (R$)</span>
                </div>
                <div className="cx-contas-scroll">
                    {saldosContas.map((item) => (
                        <button
                            key={item.nome}
                            type="button"
                            className={`cx-conta-card ${conta === item.nome ? "is-on" : ""}`}
                            onClick={() => setConta(item.nome)}
                            onMouseEnter={(e) => {
                                const r = e.currentTarget.getBoundingClientRect();
                                setContaHover({ nome: item.nome, x: r.left + r.width / 2, y: r.bottom + 8 });
                            }}
                            onMouseLeave={() => setContaHover(null)}
                        >
                            <span className="cx-conta-card-nome">{item.nome} (R$)</span>
                            <strong className={(Number(item.saldoHoje) || 0) < 0 ? "is-neg" : "is-pos"}>{valorCaixa(item.saldoHoje)}</strong>
                        </button>
                    ))}
                </div>
                {contaHover ? (() => {
                    const tot = resumoPorConta.get(String(contaHover.nome || "").replace(/\s+/g, " ").trim()) || { entradas: 0, saidas: 0 };
                    return (
                        <div className="cx-conta-tooltip" style={{ left: `${contaHover.x}px`, top: `${contaHover.y}px` }}>
                            <div className="cx-conta-tooltip-titulo">Detalhes do período</div>
                            <div className="cx-conta-tooltip-linha">
                                <span>Entradas</span>
                                <strong>{valorCaixa(tot.entradas)}</strong>
                            </div>
                            <div className="cx-conta-tooltip-linha">
                                <span>Saídas</span>
                                <strong>{valorCaixa(tot.saidas)}</strong>
                            </div>
                        </div>
                    );
                })() : null}
            </div>

            {loading ? <p className="cx-vazio">Carregando lançamentos…</p> : (
                <div className="cx-tabela-wrap">
                <table className="cx-tabela">
                    <colgroup>
                        <col className="cx-col-check" />
                        <col className="cx-col-acao" />
                        <col className="cx-col-data" />
                        <col className="cx-col-comp" />
                        <col className="cx-col-conta" />
                        <col />
                        <col />
                        <col />
                        <col className="cx-col-valor" />
                        <col className="cx-col-valor" />
                        <col />
                        <col className="cx-col-origem" />
                    </colgroup>
                    <thead>
                        <tr>
                            <th><input type="checkbox" checked={visiveis.length > 0 && visiveis.every((item) => marcados.includes(item.id))} onChange={() => setMarcados(visiveis.every((item) => marcados.includes(item.id)) ? [] : visiveis.map((item) => item.id))} /></th>
                            <th></th>
                            <th><button type="button" className={classeOrdenacao("dataMovimento")} onClick={() => ordenar("dataMovimento")}>Data</button></th>
                            <th><button type="button" className={classeOrdenacao("competencia")} onClick={() => ordenar("competencia")}>Competência</button></th>
                            <th><button type="button" className={classeOrdenacao("conta")} onClick={() => ordenar("conta")}>Conta</button></th>
                            <th><button type="button" className={classeOrdenacao("descricao")} onClick={() => ordenar("descricao")}>Histórico</button></th>
                            <th><button type="button" className={classeOrdenacao("clienteNome")} onClick={() => ordenar("clienteNome")}>Cliente</button></th>
                            <th><button type="button" className={classeOrdenacao("categoria")} onClick={() => ordenar("categoria")}>Categoria</button></th>
                            <th className="is-num"><button type="button" className={classeOrdenacao("entradas")} onClick={() => ordenar("entradas")}>Entradas</button></th>
                            <th className="is-num"><button type="button" className={classeOrdenacao("saidas")} onClick={() => ordenar("saidas")}>Saídas</button></th>
                            <th><button type="button" className={classeOrdenacao("marcadores")} onClick={() => ordenar("marcadores")}>Marcadores</button></th>
                            <th><button type="button" className={classeOrdenacao("origem")} onClick={() => ordenar("origem")}>Origem</button></th>
                        </tr>
                    </thead>
                    <tbody>
                        {grupos.length === 0 ? (
                            <tr><td colSpan={12} className="cx-vazio">Nenhum lançamento neste período.</td></tr>
                        ) : grupos.map((grupo) => grupo.tipo === "saldo" ? (
                            <tr key={grupo.chave} className="is-saldo">
                                <td colSpan={2}></td>
                                <td colSpan={3} className="cx-saldo-rotulo"><span>{grupo.texto}</span><strong>{grupo.data}</strong></td>
                                <td className="cx-saldo-valor">{moedaCaixa(grupo.valor)}</td>
                                <td colSpan={6}></td>
                            </tr>
                        ) : (
                            <tr key={grupo.item.id} className={marcados.includes(grupo.item.id) ? "is-marcada" : ""}>
                                <td><input type="checkbox" checked={marcados.includes(grupo.item.id)} onChange={() => setMarcados((atual) => atual.includes(grupo.item.id) ? atual.filter((id) => id !== grupo.item.id) : [...atual, grupo.item.id])} /></td>
                                <td className="cx-pop">
                                    <button type="button" aria-label="ações do lançamento" onClick={() => setLinhaMenu(linhaMenu === grupo.item.id ? null : grupo.item.id)}><MoreHorizontal size={16} /></button>
                                    {linhaMenu === grupo.item.id ? (
                                        <div className="cx-menu cx-menu-linha">
                                            <button type="button" onClick={() => navigate(`${pathname}#/edit/${idRotaCaixa(grupo.item)}`)}><Pencil size={14} /> editar</button>
                                            <button type="button" onClick={() => imprimirRecibo(grupo.item)}><Printer size={14} /> imprimir recibo</button>
                                            <button type="button" onClick={() => excluir(grupo.item)}><Trash2 size={14} /> excluir registro</button>
                                            <button type="button" onClick={() => { setContaDestino(grupo.item.conta || "Caixa"); setLinhaMenu(null); setPainel(`conta:${grupo.item.id}`); }}><ArrowLeftRight size={14} /> alterar conta</button>
                                            <button type="button" onClick={() => { setMarcadorTexto(grupo.item.marcadores || ""); setLinhaMenu(null); setPainel(`marcador:${grupo.item.id}`); }}><Tag size={14} /> marcadores</button>
                                        </div>
                                    ) : null}
                                </td>
                                <td><button type="button" className="cx-linkbtn" onClick={() => navigate(`${pathname}#/edit/${idRotaCaixa(grupo.item)}`)}>{dataBr(grupo.item.dataMovimento)}</button></td>
                                <td>{competenciaBr(grupo.item.competencia || grupo.item.dataMovimento)}</td>
                                <td>{grupo.item.conta || "Caixa"}</td>
                                <td>{partesLancamento(grupo.item).historico}</td>
                                <td>{partesLancamento(grupo.item).cliente}</td>
                                <td>{nomeCategoria(grupo.item.categoria, categorias)}</td>
                                <td className="is-num">{String(grupo.item.tipo || "").toUpperCase() === "SAIDA" ? "" : valorCaixa(grupo.item.valor)}</td>
                                <td className="is-num">{String(grupo.item.tipo || "").toUpperCase() === "SAIDA" ? valorCaixa(grupo.item.valor) : ""}</td>
                                <td>{grupo.item.marcadores || ""}</td>
                                <td><OrigemCaixa item={grupo.item} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                </div>
            )}

            {marcados.length ? (
                <div className="cx-lote">
                    <span>{String(marcados.length).padStart(2, "0")} de {String(Math.min(POR_PAGINA, visiveis.length || POR_PAGINA)).padStart(2, "0")} Lançamentos</span>
                    <button type="button" className="is-primary" onClick={() => { setMarcadorTexto(""); setPainel("marcador:lote"); }}>alterar marcadores</button>
                    <button type="button" onClick={() => abrirImpressao(true)}><Printer size={14} /> imprimir relatório</button>
                    <div className="cx-pop">
                        <button type="button" onClick={() => setMenu(menu === "lote" ? "" : "lote")}>mais ações <MoreHorizontal size={14} /></button>
                        {menu === "lote" ? (
                            <div className="cx-menu">
                                <button type="button" onClick={() => { setMarcadorTexto(""); setPainel("marcador:lote"); setMenu(""); }}>Alterar marcadores</button>
                                <button type="button" onClick={imprimirRecibosMarcados}>Imprimir recibos</button>
                                <button type="button" onClick={excluirMarcados}>Excluir lançamentos</button>
                            </div>
                        ) : null}
                    </div>
                </div>
            ) : null}

            <div className="cx-rodape">
                <div className="cx-pager">
                    {paginasVisiveis(pagina, paginas).map((n, indice, todas) => (
                        <span key={`${n}-${indice}`} className="cx-pager-item">
                            {indice > 0 && n - todas[indice - 1] > 1 ? <span className="cx-pager-gap">...</span> : null}
                            <button type="button" className={pagina === n ? "is-on" : ""} onClick={() => setPagina(n)}>{String(n).padStart(2, "0")}</button>
                        </span>
                    ))}
                    <button type="button" disabled={pagina >= paginas} onClick={() => setPagina((n) => Math.min(paginas, n + 1))}>→</button>
                </div>
                <div className="cx-totais">
                    {marcados.length ? <div><strong>{valorCaixa(totaisFiltrados.selecionados)}</strong><span>selecionados (R$)</span></div> : null}
                    <div><strong>{valorCaixa(totaisFiltrados.saldoInicial)}</strong><span>saldo inicial (R$)</span></div>
                    <div><strong>{valorCaixa(totaisFiltrados.entradas)}</strong><span>entradas (R$)</span></div>
                    <div><strong>{valorCaixa(totaisFiltrados.saidas)}</strong><span>saídas (R$)</span></div>
                    <div><strong>{valorCaixa(totaisFiltrados.saldoFinal)}</strong><span>saldo final (R$)</span></div>
                    <div><strong>{filtrada.length}</strong><span>lançamentos</span></div>
                    <button type="button" className="cx-subir" aria-label="voltar ao topo" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp size={16} /></button>
                </div>
            </div>

            {painel ? <button type="button" className="cx-painel-bg" aria-label="fechar" onClick={() => setPainel("")} /> : null}
            {painel === "transferir" ? (
                <aside className="cx-painel">
                    <header><h2>Transferência entre contas</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <div className="cx-form">
                        <label>Data<input type="date" value={transferencia.data} onChange={(e) => setTransferencia({ ...transferencia, data: e.target.value })} /></label>
                        <label>Valor<input value={transferencia.valor} onChange={(e) => setTransferencia({ ...transferencia, valor: e.target.value })} placeholder="R$" /></label>
                        <label>Conta de origem
                            <select value={transferencia.origem} onChange={(e) => setTransferencia({ ...transferencia, origem: e.target.value })}>
                                {contas.map((nome) => <option key={nome}>{nome}</option>)}
                            </select>
                        </label>
                        <label>Conta de destino
                            <select value={contas.includes(transferencia.destino) ? transferencia.destino : ""} onChange={(e) => setTransferencia({ ...transferencia, destino: e.target.value })}>
                                <option value="">Selecione</option>
                                {contas.filter((nome) => nome !== transferencia.origem).map((nome) => <option key={nome}>{nome}</option>)}
                            </select>
                        </label>
                        {contas.filter((nome) => nome !== transferencia.origem).length === 0 ? (
                            <label>Nova conta de destino<input value={transferencia.destino} onChange={(e) => setTransferencia({ ...transferencia, destino: e.target.value })} placeholder="Nome da conta" /></label>
                        ) : null}
                        <label>Histórico<textarea value={transferencia.historico} onChange={(e) => setTransferencia({ ...transferencia, historico: e.target.value })} /></label>
                        <div className="cx-acoes">
                            <button type="button" className="is-primary" onClick={salvarTransferencia}>salvar</button>
                            <button type="button" onClick={() => setPainel("")}>cancelar</button>
                        </div>
                    </div>
                </aside>
            ) : null}
            {painel === "exportar" ? (
                <aside className="cx-painel">
                    <header><h2>Exportação do caixa</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <label className="cx-radio"><input type="radio" name="fmt" checked={formatoExportacao === "xls"} onChange={() => setFormatoExportacao("xls")} /> Exportar no formato Excel (.xls)</label>
                    <label className="cx-radio"><input type="radio" name="fmt" checked={formatoExportacao === "csv"} onChange={() => setFormatoExportacao("csv")} /> Exportar no formato texto (.csv)</label>
                    <div className="cx-acoes">
                        <button type="button" className="is-primary" onClick={() => exportar(formatoExportacao)}>exportar</button>
                        <button type="button" onClick={() => setPainel("")}>cancelar</button>
                    </div>
                </aside>
            ) : null}
            {painel === "ofx" ? (
                <aside className="cx-painel">
                    <header><h2>Importar dados</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <p>Os registros serão importados na conta {conta === "sem filtro" ? contaOfx : conta}.</p>
                    <p>O banco permite a exportação das movimentações financeiras para um arquivo no formato OFX, que pode ser importado para sua conta no Sistema ERP.</p>
                    {conta === "sem filtro" ? (
                        <label>Conta
                            <select value={contaOfx} onChange={(e) => setContaOfx(e.target.value)}>
                                {contas.map((nome) => <option key={nome}>{nome}</option>)}
                            </select>
                        </label>
                    ) : null}
                    <input ref={ofxRef} type="file" accept=".ofx,.OFX" hidden onChange={(e) => importarOfx(e.target.files?.[0])} />
                    <button type="button" className="is-primary" onClick={() => ofxRef.current?.click()}>procurar arquivo</button>
                    <p>O tamanho do arquivo não deve ultrapassar 2Mb</p>
                    <button type="button" onClick={() => setPainel("")}>cancelar</button>
                </aside>
            ) : null}
            {painel === "fechamento" ? (
                <aside className="cx-painel">
                    <header><h2>Gerenciar fechamento financeiro</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <p>O fechamento de período financeiro é recomendado para as empresas que fazem a conciliação financeira periodicamente e desejam bloquear lançamentos retroativos ao período de fechamento de caixa.</p>
                    {fechamento ? <p>Período fechado até {dataBr(fechamento)}.</p> : null}
                    {fechamentoPasso ? (
                        <>
                            <label>Data de fechamento<input type="date" value={fechamento} onChange={(e) => setFechamento(e.target.value)} /></label>
                            <button type="button" className="is-primary" onClick={gravarFechamento}>salvar fechamento</button>
                        </>
                    ) : (
                        <button type="button" className="is-primary" onClick={() => setFechamentoPasso(true)}>informar data de fechamento</button>
                    )}
                </aside>
            ) : null}
            {painel === "bloqueios" ? (
                <aside className="cx-painel">
                    <header><h2>Movimentações financeiras bloqueadas</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <p>As movimentações financeiras automáticas abaixo não foram realizadas, devido ao fechamento do período financeiro.</p>
                    {bloqueios.length === 0 ? <p>Não há movimentações financeiras para serem exibidas.</p> : bloqueios.map((item) => (
                        <p key={item.id}>{dataBr(item.data)} · {item.descricao} · {item.motivo}</p>
                    ))}
                </aside>
            ) : null}
            {String(painel).startsWith("marcador:") ? (
                <aside className="cx-painel">
                    <header><h2>Marcadores</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <label>Marcadores
                        <input value={marcadorTexto} onChange={(e) => setMarcadorTexto(e.target.value)} />
                        <small>Separados por vírgula ou tab</small>
                    </label>
                    <button
                        type="button"
                        className="is-primary"
                        onClick={() => {
                            if (painel === "marcador:lote") {
                                gravarMarcadoresLote();
                                return;
                            }
                            gravarMarcadores(lista.find((item) => String(item.id) === painel.split(":")[1]));
                        }}
                    >
                        salvar
                    </button>
                </aside>
            ) : null}
            {painel === "marcadores-config" ? (
                <aside className="cx-painel">
                    <header><h2>Configuração de marcadores Caixa</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <label>Marcadores disponíveis
                        <textarea value={marcadorConfigTexto} onChange={(e) => setMarcadorConfigTexto(e.target.value)} rows={6} placeholder="Ex.: prioridade, conciliar, revisão" />
                        <small>Separados por vírgula. Aparecem no filtro de marcadores.</small>
                    </label>
                    <button type="button" className="is-primary" onClick={salvarConfigMarcadores}>salvar</button>
                </aside>
            ) : null}
            {impressao ? (
                <div className="cx-preview">
                    <div className="cx-preview-acoes no-print">
                        <button type="button" className="is-primary" onClick={confirmarImpressao}>imprimir CTRL+ENTER</button>
                        <button type="button" onClick={() => setImpressao(null)}>fechar ESC</button>
                    </div>
                    <article className="cx-preview-folha">
                        <h1>{impressao.titulo}</h1>
                        <table>
                            <thead>
                                <tr>
                                    <th>Data</th>
                                    <th>Histórico</th>
                                    <th>Cliente</th>
                                    <th>Categoria</th>
                                    <th>Entrada/Saída</th>
                                </tr>
                            </thead>
                            <tbody>
                                {impressao.itens.map((item) => (
                                    <tr key={item.id}>
                                        <td>{dataBr(item.dataMovimento)}</td>
                                        <td>{partesLancamento(item).historico}</td>
                                        <td>{partesLancamento(item).cliente}</td>
                                        <td>{nomeCategoria(item.categoria, categorias)}</td>
                                        <td>{moedaCaixa(item.valor)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </article>
                </div>
            ) : null}
            {String(painel).startsWith("conta:") ? (
                <aside className="cx-painel">
                    <header><h2>Alterar conta</h2><button type="button" onClick={() => setPainel("")}>fechar ×</button></header>
                    <label>Conta
                        <select value={contaDestino} onChange={(e) => setContaDestino(e.target.value)}>
                            {contas.map((nome) => <option key={nome}>{nome}</option>)}
                        </select>
                    </label>
                    <label>Nova conta<input value={contaDestino} onChange={(e) => setContaDestino(e.target.value)} /></label>
                    <button type="button" className="is-primary" onClick={() => gravarConta(lista.find((item) => String(item.id) === painel.split(":")[1]))}>salvar</button>
                </aside>
            ) : null}
        </div>
    );
}

function saldoDoDia(lista, dia, saldoInicial, tipoData, inicio) {
    let saldo = centavos(saldoInicial);
    const cronologica = [...lista].sort((a, b) => String(diaMovimento(a, tipoData)).localeCompare(String(diaMovimento(b, tipoData))) || String(a.dataMovimento || "").localeCompare(String(b.dataMovimento || "")) || (a.id - b.id));
    for (const item of cronologica) {
        const diaItem = diaMovimento(item, tipoData);
        if (!diaItem || diaItem > dia) continue;
        if (inicio && diaItem < inicio) continue;
        const valor = centavos(item.valor);
        saldo += String(item.tipo || "").toUpperCase() === "SAIDA" ? -valor : valor;
    }
    return saldo / 100;
}

function paginasVisiveis(atual, total) {
    if (total <= 6) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (atual <= 4) {
        return [1, 2, 3, 4, 5, total];
    }
    if (atual >= total - 3) {
        return [1, total - 4, total - 3, total - 2, total - 1, total];
    }
    return [1, atual - 1, atual, atual + 1, total];
}

function CaixaForm({ id }) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [aba, setAba] = useState("dados");
    const [categorias, setCategorias] = useState([]);
    const [clientes, setClientes] = useState([]);
    const [aviso, setAviso] = useState("");
    const [salvando, setSalvando] = useState(false);
    const [categoriaAberta, setCategoriaAberta] = useState(false);
    const [categoriaBusca, setCategoriaBusca] = useState("");
    const [pesquisaContatoAberta, setPesquisaContatoAberta] = useState(false);
    const [pesquisaContatoTermo, setPesquisaContatoTermo] = useState("");
    const contaInicial = sessionStorage.getItem("caixaContaSelecionada") || "Caixa";
    const [form, setForm] = useState({
        categoria: "",
        tipo: "SAIDA",
        data: isoLocal(),
        valor: "",
        descricao: "",
        clienteNome: "",
        clienteId: "",
        competencia: isoLocal().slice(0, 7),
        marcadores: "",
        anexos: "",
        conta: contaInicial,
        origem: "CAIXA"
    });

    useEffect(() => {
        listarCategoriasFinanceiras().then(setCategorias).catch(() => setCategorias([]));
        listarClientes().then((dados) => setClientes(Array.isArray(dados) ? dados : [])).catch(() => setClientes([]));
        if (id) {
            buscarMovimento(id).then((item) => {
                setForm({
                    ...item,
                    tipo: String(item.tipo || "SAIDA").toUpperCase(),
                    data: String(item.dataMovimento || "").slice(0, 10),
                    valor: item.valor != null && item.valor !== "" ? Number(item.valor).toFixed(2).replace(".", ",") : "",
                    competencia: String(item.competencia || item.dataMovimento || "").slice(0, 7),
                    descricao: item.descricao || "",
                    clienteNome: item.clienteNome || "",
                    marcadores: item.marcadores || "",
                    anexos: item.anexos || "",
                    conta: item.conta || "Caixa"
                });
            }).catch((erro) => setAviso(mensagemErro(erro)));
        } else {
            const contaNova = sessionStorage.getItem("caixaContaSelecionada") || "Caixa";
            setForm((atual) => ({ ...atual, conta: contaNova }));
        }
    }, [id]);

    function mudarCompetencia(delta) {
        const base = form.competencia || isoLocal().slice(0, 7);
        const [ano, mes] = base.split("-").map(Number);
        const data = new Date(ano, mes - 1 + delta, 1);
        campo("competencia", `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`);
    }

    function lerAnexo(arquivo) {
        if (!arquivo) return;
        if (arquivo.size > 2 * 1024 * 1024) {
            setAviso("O tamanho do arquivo não deve ultrapassar 2Mb.");
            return;
        }
        const leitor = new FileReader();
        leitor.onload = () => campo("anexos", JSON.stringify({ nome: arquivo.name, tamanho: arquivo.size, conteudo: String(leitor.result || "") }));
        leitor.readAsDataURL(arquivo);
    }

    function campo(nome, valor) {
        setForm((atual) => ({ ...atual, [nome]: valor }));
    }

    async function salvar() {
        if (!form.categoria) {
            setAviso("Selecione a categoria.");
            return;
        }
        if (!form.descricao.trim()) {
            setAviso("Informe o histórico.");
            return;
        }
        if (form.tipo !== "SALDO" && centavos(form.valor) <= 0) {
            setAviso("Informe um valor maior que zero.");
            return;
        }
        setSalvando(true);
        try {
            const payload = {
                ...form,
                valor: centavos(form.valor) / 100,
                saldoInformado: form.tipo === "SALDO" ? centavos(form.valor) / 100 : form.saldoInformado,
                dataMovimento: `${form.data}T12:00:00`,
                competencia: `${form.competencia || form.data.slice(0, 7)}-01`,
                clienteId: form.clienteId || null
            };
            if (id) {
                await atualizarMovimento(id, payload);
            } else {
                await salvarMovimento(payload);
            }
            navigate(pathname);
        } catch (erro) {
            setAviso(mensagemErro(erro));
        } finally {
            setSalvando(false);
        }
    }

    const gruposCategoriasForm = useMemo(
        () => gruposCategoriasFiltro(categorias, [], categoriaBusca).map(([titulo, itens]) => ({ titulo, itens })),
        [categorias, categoriaBusca]
    );

    const contatosDrawer = useMemo(() => {
        const termo = pesquisaContatoTermo.trim().toLowerCase();
        const base = clientes;
        if (!termo) return base.slice(0, 30);
        return base.filter((item) => {
            const campos = [item.nome, item.fantasia, item.codigo, item.email, item.cpfCnpj, item.documento, item.id];
            return campos.some((c) => String(c || "").toLowerCase().includes(termo));
        }).slice(0, 40);
    }, [clientes, pesquisaContatoTermo]);

    const competenciaFormatada = useMemo(() => {
        const base = form.competencia || isoLocal().slice(0, 7);
        const [ano, mes] = base.split("-");
        return ano && mes ? `${mes}/${ano}` : base;
    }, [form.competencia]);

    return (
        <div className="os-page cx-page cx-form-page">
            <div className="cx-form-corpo">
                <nav className="dash-crumb cx-form-crumb" aria-label="Trilha">
                    <button type="button" className="cx-voltar" onClick={() => navigate(pathname)}>
                        <span className="cx-voltar-ico"><ChevronLeft size={14} /></span>
                        <span>voltar</span>
                    </button>
                    <Link to="/index">início</Link>
                    <span aria-hidden="true">›</span>
                    <Link to="/relatorio/financeiro">finanças</Link>
                    <span aria-hidden="true">›</span>
                    <Link to="/caixa">caixa</Link>
                </nav>
                <div className="cx-form-titulo-linha">
                    <h1>{id ? "Lançamento" : "Novo lançamento"}</h1>
                    {id ? <OrigemCaixa item={form} /> : null}
                </div>
                <p className="cx-subconta">{form.conta || "Caixa"}</p>
                {aviso ? <p className="prd-aviso">{aviso}</p> : null}
                <div className="cx-tabs">
                    {[["dados", "dados do lançamento"], ["competencia", "competência"], ["anexos", "anexos"], ["marcadores", "marcadores"]].map(([chave, nome]) => (
                        <button key={chave} type="button" className={aba === chave ? "is-on" : ""} onClick={() => setAba(chave)}>{nome}</button>
                    ))}
                </div>
                <div className="cx-form">
                    {aba === "dados" ? (
                        <>
                            <div className="cx-grid-dupla">
                                <label>Categoria
                                    <div className="cx-pop">
                                        <button type="button" className="cx-select cx-select-seta" onClick={() => setCategoriaAberta((atual) => !atual)}>
                                            <span>{form.categoria || "Selecione"}</span>
                                            <ChevronDown size={15} />
                                        </button>
                                        {categoriaAberta ? (
                                            <div className="cx-menu cx-categorias">
                                                <input value={categoriaBusca} onChange={(e) => setCategoriaBusca(e.target.value)} placeholder="Pesquisar" autoFocus />
                                                <button type="button" className="cx-cat-item" onClick={() => { campo("categoria", ""); setCategoriaAberta(false); }}>Selecione</button>
                                                {gruposCategoriasForm.map((grupo) => (
                                                    <div key={grupo.titulo} className="cx-cat-grupo">
                                                        <strong>{grupo.titulo}</strong>
                                                        {grupo.itens.map((nome) => (
                                                            <button
                                                                key={nome}
                                                                type="button"
                                                                className={`cx-cat-item${form.categoria === nome ? " is-ativo" : ""}`}
                                                                onClick={() => { campo("categoria", nome); setCategoriaAberta(false); }}
                                                            >
                                                                {nome}
                                                            </button>
                                                        ))}
                                                    </div>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                </label>
                                <label>Tipo
                                    <select value={form.tipo} onChange={(e) => campo("tipo", e.target.value)}>
                                        <option value="SAIDA">Saída</option>
                                        <option value="ENTRADA">Entrada</option>
                                        <option value="SALDO">Saldo</option>
                                    </select>
                                </label>
                            </div>
                            <div className="cx-grid-data-valor">
                                <label>Data
                                    <input type="date" value={form.data} onChange={(e) => campo("data", e.target.value)} />
                                </label>
                                <label>Valor
                                    <span className="cx-valor-wrap">
                                        <span className="cx-valor-prefixo">R$</span>
                                        <input value={form.valor} onChange={(e) => campo("valor", e.target.value)} placeholder="0,00" />
                                    </span>
                                </label>
                            </div>
                            <label>Histórico
                                <textarea value={form.descricao} onChange={(e) => campo("descricao", e.target.value)} />
                            </label>
                            <label>Cliente ou Fornecedor
                                <span className="cx-contato-wrap">
                                    <input value={form.clienteNome} onChange={(e) => campo("clienteNome", e.target.value)} placeholder="Pesquise pelas iniciais do nome do cliente/fornecedor ou pelo cpf/cnpj" />
                                    <button type="button" className="cx-contato-ico" aria-label="Editar contato" title="Editar contato" disabled={!form.clienteId} onClick={() => form.clienteId && navigate(`/clientes/${form.clienteId}`)}><Pencil size={14} /></button>
                                    <button type="button" className="cx-contato-ico" aria-label="Pesquisar cadastro" title="Pesquisar cadastro" onClick={() => { setPesquisaContatoTermo(form.clienteNome || ""); setPesquisaContatoAberta(true); }}><Search size={14} /></button>
                                </span>
                            </label>
                        </>
                    ) : null}
                    {aba === "competencia" ? (
                        <label className="cx-comp-label">Competência
                            <span className="cx-competencia-box">
                                <button type="button" onClick={() => mudarCompetencia(-1)} aria-label="mês anterior"><ChevronLeft size={14} /></button>
                                <span>{competenciaFormatada}</span>
                                <button type="button" onClick={() => mudarCompetencia(1)} aria-label="próximo mês"><ChevronRight size={14} /></button>
                            </span>
                        </label>
                    ) : null}
                    {aba === "anexos" ? (
                        <div className="cx-anexos-box">
                            <button type="button" className="cx-upload-btn" onClick={() => document.getElementById("cx-anexo-file")?.click()}>
                                <span className="cx-upload-ico"><Upload size={14} /></span>
                                <span>procurar arquivo</span>
                            </button>
                            <input id="cx-anexo-file" type="file" hidden onChange={(e) => lerAnexo(e.target.files?.[0])} />
                            <small>O tamanho do arquivo não deve ultrapassar 2Mb</small>
                            {form.anexos ? (
                                <div className="cx-anexo-atual">
                                    <span>{nomeAnexo(form.anexos)}</span>
                                    <button type="button" className="cx-linkbtn" onClick={() => campo("anexos", "")}>remover anexo</button>
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                    {aba === "marcadores" ? (
                        <label>Marcadores
                            <input
                                value={form.marcadores}
                                onChange={(e) => campo("marcadores", e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Tab" && form.marcadores && !form.marcadores.trim().endsWith(",")) {
                                        e.preventDefault();
                                        campo("marcadores", `${form.marcadores.trim()}, `);
                                    }
                                }}
                            />
                            <small>Separados por vírgula ou tab</small>
                        </label>
                    ) : null}
                </div>
            </div>
            <div className="cx-form-rodape">
                <button type="button" className="is-primary" disabled={salvando} onClick={salvar}>{salvando ? "salvando…" : "salvar"}</button>
                <button type="button" className="cx-btn-cancelar" onClick={() => navigate(pathname)}>cancelar</button>
            </div>
            {pesquisaContatoAberta ? (
                <div className="cx-drawer-backdrop" onClick={() => setPesquisaContatoAberta(false)}>
                    <aside className="cx-drawer" onClick={(e) => e.stopPropagation()} aria-label="Pesquisar Cadastro">
                        <div className="cx-drawer-topo">
                            <h2>Pesquisar Cadastro</h2>
                            <button type="button" className="cx-drawer-fechar" onClick={() => setPesquisaContatoAberta(false)}>
                                <span>fechar</span>
                                <X size={14} />
                            </button>
                        </div>
                        <div className="cx-drawer-busca">
                            <input
                                value={pesquisaContatoTermo}
                                onChange={(e) => setPesquisaContatoTermo(e.target.value)}
                                placeholder="Pesquise por nome, cód., fantasia, email ou CPF/CNPJ"
                                autoFocus
                            />
                            <Search size={15} />
                        </div>
                        <div className="cx-drawer-lista">
                            {contatosDrawer.length ? contatosDrawer.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    className="cx-drawer-item"
                                    onClick={() => {
                                        setForm((atual) => ({ ...atual, clienteId: item.id, clienteNome: item.nome }));
                                        setPesquisaContatoAberta(false);
                                    }}
                                >
                                    <strong>{item.nome}</strong>
                                    {item.cpfCnpj || item.documento || item.email ? (
                                        <span>{[item.cpfCnpj || item.documento, item.email].filter(Boolean).join(" • ")}</span>
                                    ) : null}
                                </button>
                            )) : <p className="cx-vazio">Nenhum cadastro encontrado.</p>}
                        </div>
                        <div className="cx-drawer-rodape">
                            <button type="button" onClick={() => setPesquisaContatoAberta(false)}>fechar</button>
                        </div>
                    </aside>
                </div>
            ) : null}
        </div>
    );
}

export function CaixaImportar() {
    const navigate = useNavigate();
    const [aviso, setAviso] = useState("");
    const arquivoRef = useRef(null);

    function baixarLayout() {
        baixar(
            "layout-caixa.csv",
            "Data;Categoria;Histórico;Tipo;Valor;ID;Contato;CNPJ;Marcadores;Conta de destino;Nº documento\n27/01/2014;Água, luz;;D;140;0;Cliente 01;00.111.222/0001-12;filial;Caixa;\n27/01/2014;Água, luz;;C;42;0;Cliente 02;;;Caixa;12/02-009\n27/01/2014;Veículos, transportes;;D;100;0;Cliente 01;00.111.222/0001-12;;Itaú;\n27/01/2014;Veículos, transportes;;C;33;0;Cliente 03;;;Pagar.me;\n",
            "text/csv;charset=utf-8"
        );
    }

    async function importar(arquivo) {
        if (!arquivo) return;
        const texto = await arquivo.text();
        const linhas = texto.split(/\r?\n/).map((linha) => linha.split(";")).filter((cols) => cols.length >= 5 && !/^data$/i.test(cols[0]));
        const payload = linhas.map((cols) => ({
            data: cols[0],
            categoria: cols[1],
            historico: cols[2],
            tipo: cols[3],
            valor: cols[4],
            contato: cols[6],
            marcadores: cols[8],
            conta: cols[9] || "Caixa"
        }));
        try {
            const resumo = await importarCaixa(payload);
            setAviso(`${resumo.novos || 0} lançamento(s) importado(s)${resumo.erros ? `, ${resumo.erros} com erro` : ""}.`);
        } catch (erro) {
            setAviso(mensagemErro(erro));
        }
    }

    return (
        <div className="os-page cx-page">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to="/index">Início</Link>
                <span aria-hidden="true">›</span>
                <Link to="/caixa">finanças</Link>
                <span aria-hidden="true">›</span>
                <Link to="/caixa">caixa</Link>
                <span aria-hidden="true">›</span>
                <span className="is-atual" aria-current="page">importador</span>
            </nav>
            <h1>Importador de Caixa</h1>
            {aviso ? <p className="prd-aviso">{aviso}</p> : null}
            <div className="cx-acoes">
                <button type="button" className="is-primary" onClick={() => arquivoRef.current?.click()}>proseguir com a importação</button>
            </div>
            <input ref={arquivoRef} type="file" accept=".csv,.txt,.xls,.xlsx" hidden onChange={(e) => importar(e.target.files?.[0])} />
            <p>Exemplo de planilha compatível com o Sistema ERP</p>
            <div className="cx-tabela-wrap">
                <table className="cx-tabela">
                    <thead><tr><th>Data</th><th>Categoria</th><th>Histórico</th><th>Tipo</th><th>Valor</th><th>ID</th><th>Contato</th><th>CNPJ</th><th>Marcadores</th><th>Conta de destino</th><th>Nº documento</th></tr></thead>
                    <tbody>
                        <tr><td>27/01/2014</td><td>Água, luz</td><td></td><td>D</td><td>140</td><td>0</td><td>Cliente 01</td><td>00.111.222/0001-12</td><td>filial</td><td>Caixa</td><td></td></tr>
                        <tr><td>27/01/2014</td><td>Água, luz</td><td></td><td>C</td><td>42</td><td>0</td><td>Cliente 02</td><td></td><td></td><td>Caixa</td><td>12/02-009</td></tr>
                        <tr><td>27/01/2014</td><td>Veículos, transportes</td><td></td><td>D</td><td>100</td><td>0</td><td>Cliente 01</td><td>00.111.222/0001-12</td><td></td><td>Itaú</td><td></td></tr>
                        <tr><td>27/01/2014</td><td>Veículos, transportes</td><td></td><td>C</td><td>33</td><td>0</td><td>Cliente 03</td><td></td><td></td><td>Pagar.me</td><td></td></tr>
                    </tbody>
                </table>
            </div>
            <button type="button" className="cx-linkbtn" onClick={baixarLayout}>download do arquivo de layout</button>
            <button type="button" className="cx-linkbtn" onClick={() => navigate("/caixa")}>voltar ao caixa</button>
        </div>
    );
}
