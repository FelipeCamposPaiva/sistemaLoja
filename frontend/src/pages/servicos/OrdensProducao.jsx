import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    Box,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Copy,
    Filter,
    Layers,
    MoreHorizontal,
    Package,
    Printer,
    RefreshCw,
    ScrollText,
    Search,
    Tag,
    Trash2,
    X
} from "lucide-react";

import GatoPlug from "../ferramentas/GatoPlug";
import ROTAS from "../../constants/rotas";
import {
    ACOES_LINHA_OP,
    ACOES_MASSA_OP,
    SITUACOES_OP,
    dataBrOp,
    faixaOp,
    hojeIsoOp,
    isoDeBrOp,
    mesAtualOp,
    numeroOp,
    qtdOp,
    situacaoOp
} from "../../constants/ordensProducao";
import { componentesDoProduto } from "../../services/kitComposicao";
import { buscarProdutos } from "../../services/produto.service";
import {
    atualizarStatusOrdemProducao,
    excluirOrdemProducao,
    lancarMovimentoEstoque,
    listarOrdensProducao,
    salvarOrdemProducao
} from "../../services/producao.service";
import { listarLocaisEstoque, saldosProduto } from "../../services/estoqueLocais";
import {
    htmlDetalheOp,
    htmlEstruturaOp,
    htmlEtiquetasOp,
    htmlListaOp,
    htmlNecessidadeOp
} from "./OP/opPrint";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ordens-producao.css";

const POR_PAGINA = 50;
const CLONE_KEY = "erp-op-clone";
const ICONES_LINHA = {
    estoque: Package,
    detalhe: Printer,
    estrutura: Layers,
    etiquetas: Tag,
    necessidade: ScrollText,
    tarefas: ClipboardList,
    ocorrencias: RefreshCw,
    clonar: Copy,
    marcadores: Tag
};

function novoId(prefixo) {
    return `${prefixo}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
}

function formVazio() {
    return {
        id: null,
        produto: "",
        cliente: "",
        quantidade: "",
        unidade: "UN",
        data: "",
        dataPrevista: "",
        hora: "09:00",
        numero: "",
        foto: "",
        sku: "",
        produtoId: "",
        categoria: "",
        pedido: "",
        vendaId: "",
        responsavel: "",
        supervisor: "",
        status: "EM_ABERTO",
        observacao: "",
        marcadores: "",
        composicao: [],
        etapas: [],
        anexos: [],
        estoqueLancado: false,
        deposito: "",
        ocorrencias: []
    };
}

function abrirOrdem(item) {
    return {
        ...formVazio(),
        ...item,
        quantidade: qtdOp(item.quantidade),
        data: dataBrOp(item.data),
        dataPrevista: dataBrOp(item.dataPrevista),
        composicao: Array.isArray(item.composicao) ? item.composicao : [],
        etapas: Array.isArray(item.etapas) ? item.etapas : [],
        ocorrencias: Array.isArray(item.ocorrencias) ? item.ocorrencias : []
    };
}

function composicaoDoProduto(produto) {
    return componentesDoProduto(produto).map((item) => ({
        id: novoId("cp"),
        produto: item.nome || item.sku || "",
        sku: item.sku || "",
        quantidade: qtdOp(item.quantidade || 1),
        unidade: item.unidade || "",
        produtoId: item.id || item.produtoId || ""
    }));
}

function BuscaProduto({ value, onPick, onChange }) {
    const [aberto, setAberto] = useState(false);
    const [opcoes, setOpcoes] = useState([]);

    useEffect(() => {
        const termo = String(value || "").trim();
        if (!aberto || termo.length < 2) {
            setOpcoes([]);
            return undefined;
        }
        let vivo = true;
        const timer = setTimeout(() => {
            buscarProdutos(termo)
                .then((lista) => {
                    if (vivo) {
                        setOpcoes(lista.slice(0, 8));
                    }
                })
                .catch(() => {
                    if (vivo) {
                        setOpcoes([]);
                    }
                });
        }, 220);
        return () => {
            vivo = false;
            clearTimeout(timer);
        };
    }, [aberto, value]);

    return (
        <div className="opf-busca">
            <input
                value={value}
                placeholder="Pesquise por descrição, código (SKU) ou GTIN"
                onFocus={() => setAberto(true)}
                onBlur={() => setTimeout(() => setAberto(false), 180)}
                onChange={(e) => onChange(e.target.value)}
            />
            {aberto && opcoes.length ? (
                <ul>
                    {opcoes.map((produto) => (
                        <li key={produto.id}>
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    onPick(produto);
                                    setAberto(false);
                                }}
                            >
                                <strong>{produto.nome}</strong>
                                <span>{produto.sku || produto.gtin || "sem código"}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}

function CampoData({ label, hint, value, onChange }) {
    const nativo = useRef(null);
    return (
        <label className="opf-campo">
            <span>{label}</span>
            <span className="opf-data">
                <input
                    value={value}
                    placeholder="(dd/mm/aaaa)"
                    onChange={(e) => onChange(e.target.value)}
                    onBlur={(e) => {
                        const iso = isoDeBrOp(e.target.value);
                        if (iso) {
                            onChange(dataBrOp(iso));
                        }
                    }}
                />
                <button type="button" aria-label={`Calendário ${label}`} onClick={() => nativo.current?.showPicker?.() || nativo.current?.click()}>
                    <CalendarDays size={16} />
                </button>
                <input
                    ref={nativo}
                    className="opf-data-nativo"
                    type="date"
                    value={isoDeBrOp(value)}
                    onChange={(e) => onChange(dataBrOp(e.target.value))}
                    tabIndex={-1}
                />
            </span>
            {hint ? <small>{hint}</small> : null}
        </label>
    );
}

export default function OrdensProducao() {
    const location = useLocation();
    const navigate = useNavigate();
    const buscaRef = useRef(null);
    const formChave = useRef("");
    const baseLista = location.pathname.startsWith("/ordens_producao") ? "/ordens_producao" : ROTAS.PRODUCAO;
    const [ordens, setOrdens] = useState([]);
    const [busca, setBusca] = useState("");
    const [buscaAplicada, setBuscaAplicada] = useState("");
    const [faixa, setFaixa] = useState("em-aberto");
    const [pedidoFiltro, setPedidoFiltro] = useState("");
    const [rascunhoPedido, setRascunhoPedido] = useState("");
    const [periodo, setPeriodo] = useState({ modo: "sem", dia: hojeIsoOp(), mes: mesAtualOp(), de: "", ate: "", previsto: "" });
    const [rascunhoPeriodo, setRascunhoPeriodo] = useState(periodo);
    const [aberto, setAberto] = useState(null);
    const [marcados, setMarcados] = useState([]);
    const [ordem, setOrdem] = useState({ campo: "numero", dir: "desc" });
    const [pagina, setPagina] = useState(1);
    const [form, setForm] = useState(null);
    const [aviso, setAviso] = useState("");
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [painel, setPainel] = useState(null);
    const [menuLinha, setMenuLinha] = useState(null);
    const [depositos, setDepositos] = useState([]);
    const [deposito, setDeposito] = useState("");
    const [marcadoresDraft, setMarcadoresDraft] = useState("");
    const [etiquetas, setEtiquetas] = useState({ modelo: "Pimaco", estoqueAtual: false, quantidade: 1, ignorar: 0, reutilizar: false });
    const [preview, setPreview] = useState(null);

    useEffect(() => {
        let vivo = true;
        listarOrdensProducao()
            .then((dados) => {
                if (vivo) {
                    setOrdens(dados);
                }
            })
            .catch(() => {
                if (vivo) {
                    setErro("Não foi possível carregar as ordens de produção.");
                }
            })
            .finally(() => {
                if (vivo) {
                    setCarregando(false);
                }
            });
        listarLocaisEstoque().then((lista) => {
            if (vivo) {
                setDepositos(lista);
                setDeposito(lista[0]?.nome || "");
            }
        }).catch(() => {});
        return () => {
            vivo = false;
        };
    }, []);

    useEffect(() => {
        const hash = location.hash;
        if (hash === "#add") {
            if (carregando) {
                return;
            }
            const chave = `add:${location.search}`;
            if (formChave.current === chave) {
                return;
            }
            formChave.current = chave;
            const params = new URLSearchParams(location.search);
            let clone = null;
            try {
                clone = JSON.parse(sessionStorage.getItem(CLONE_KEY) || "null");
            } catch {
                clone = null;
            }
            sessionStorage.removeItem(CLONE_KEY);
            const nums = ordens.map((item) => Number(item.numero || item.id) || 0);
            const proximo = String(Math.max(0, ...nums, 0) + 1);
            const quantidadeBruta = clone?.quantidade || params.get("quantidade") || "";
            setForm({
                ...formVazio(),
                ...(clone || {}),
                id: null,
                numero: proximo,
                status: "EM_ABERTO",
                estoqueLancado: false,
                data: clone?.data ? dataBrOp(clone.data) : (params.get("produto") ? dataBrOp(hojeIsoOp()) : ""),
                dataPrevista: clone?.dataPrevista ? dataBrOp(clone.dataPrevista) : "",
                produto: clone?.produto || params.get("produto") || "",
                cliente: clone?.cliente || params.get("cliente") || "",
                pedido: clone?.pedido || params.get("pedido") || "",
                sku: clone?.sku || params.get("sku") || "",
                unidade: clone?.unidade || params.get("unidade") || "UN",
                quantidade: quantidadeBruta ? qtdOp(quantidadeBruta) : ""
            });
            return;
        }
        formChave.current = "";
        const editar = hash.match(/^#(?:edit\/)?(\d+)$/);
        if (!editar) {
            setForm(null);
            return;
        }
        const achada = ordens.find((item) => String(item.id) === editar[1]);
        if (achada) {
            setForm((atual) => (atual && String(atual.id) === editar[1] ? atual : abrirOrdem(achada)));
        }
    }, [location.hash, location.search, ordens, carregando]);

    useEffect(() => {
        function fechar(ev) {
            if (ev.key === "Escape") {
                setAberto(null);
                setMenuLinha(null);
                setPreview(null);
                setPainel(null);
            }
            if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter" && preview) {
                ev.preventDefault();
                window.print();
            }
        }
        window.addEventListener("keydown", fechar);
        return () => window.removeEventListener("keydown", fechar);
    }, [preview]);

    const filtradas = useMemo(() => {
        const termo = buscaAplicada.trim().toLowerCase();
        return ordens.filter((item) => {
            if (faixa !== "todas" && faixaOp(item.status) !== faixa) {
                return false;
            }
            if (pedidoFiltro && String(item.pedido || "") !== String(pedidoFiltro)) {
                return false;
            }
            const data = String(item.data || "").slice(0, 10);
            const prevista = String(item.dataPrevista || "").slice(0, 10);
            if (periodo.modo === "dia" && data !== periodo.dia) {
                return false;
            }
            if (periodo.modo === "mes" && !data.startsWith(periodo.mes)) {
                return false;
            }
            if (periodo.modo === "intervalo") {
                if (periodo.de && data && data < periodo.de) {
                    return false;
                }
                if (periodo.ate && data && data > periodo.ate) {
                    return false;
                }
            }
            if (periodo.modo === "previsto" && prevista !== periodo.previsto) {
                return false;
            }
            if (!termo) {
                return true;
            }
            return [item.numero, item.id, item.produto, item.sku, item.pedido]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(termo);
        });
    }, [ordens, faixa, pedidoFiltro, periodo, buscaAplicada]);

    const ordenadas = useMemo(() => {
        const lista = [...filtradas];
        const dir = ordem.dir === "asc" ? 1 : -1;
        lista.sort((a, b) => {
            const va = valorOrdem(a, ordem.campo);
            const vb = valorOrdem(b, ordem.campo);
            if (va < vb) {
                return -1 * dir;
            }
            if (va > vb) {
                return 1 * dir;
            }
            return 0;
        });
        return lista;
    }, [filtradas, ordem]);

    const paginas = Math.max(1, Math.ceil(ordenadas.length / POR_PAGINA));
    const paginaAtual = Math.min(pagina, paginas);
    const fatia = ordenadas.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
    const selecionadas = ordenadas.filter((item) => marcados.includes(item.id));

    function valorOrdem(item, campo) {
        if (campo === "numero") {
            return Number(item.numero || item.id) || 0;
        }
        if (campo === "quantidade") {
            return Number(item.quantidade) || 0;
        }
        if (campo === "data" || campo === "dataPrevista") {
            return String(item[campo] || "");
        }
        return String(item[campo] || "").toLowerCase();
    }

    function alternarOrdem(campo) {
        setOrdem((atual) => ({
            campo,
            dir: atual.campo === campo && atual.dir === "asc" ? "desc" : "asc"
        }));
    }

    function contagem(id) {
        return ordens.filter((item) => id === "todas" || faixaOp(item.status) === id).length;
    }

    function limparFiltros() {
        setBusca("");
        setBuscaAplicada("");
        setPedidoFiltro("");
        setRascunhoPedido("");
        setPeriodo({ modo: "sem", dia: hojeIsoOp(), mes: mesAtualOp(), de: "", ate: "", previsto: "" });
        setFaixa("todas");
        setAberto(null);
        setPagina(1);
    }

    function fecharForm() {
        setForm(null);
        navigate(`${baseLista}#list`);
    }

    function abrirNova() {
        setErro("");
        navigate(`${baseLista}#add`);
    }

    function abrirEdicao(item) {
        navigate(`${baseLista}#edit/${item.id}`);
    }

    function registrarOcorrencia(item, texto) {
        return [
            ...(item.ocorrencias || []),
            { em: new Date().toISOString(), texto }
        ];
    }

    async function gravar(item) {
        const salva = await salvarOrdemProducao({
            ...item,
            quantidade: numeroOp(item.quantidade) || 1,
            data: isoDeBrOp(item.data) || item.data,
            dataPrevista: isoDeBrOp(item.dataPrevista) || item.dataPrevista
        });
        setOrdens((atual) => [salva, ...atual.filter((linha) => linha.id !== salva.id)]);
        return salva;
    }

    async function salvarForm(event) {
        event.preventDefault();
        if (!String(form.produto || "").trim()) {
            setErro("Informe o produto a ser produzido.");
            return;
        }
        if (!(numeroOp(form.quantidade) > 0)) {
            setErro("Informe a quantidade.");
            return;
        }
        setSalvando(true);
        setErro("");
        try {
            await gravar({
                ...form,
                produto: form.produto.trim(),
                data: isoDeBrOp(form.data) || hojeIsoOp(),
                dataPrevista: isoDeBrOp(form.dataPrevista),
                ocorrencias: form.id
                    ? form.ocorrencias
                    : registrarOcorrencia(form, "Ordem de produção incluída.")
            });
            setAviso("Ordem de produção salva.");
            fecharForm();
        } catch {
            setErro("Não foi possível salvar a ordem de produção.");
        } finally {
            setSalvando(false);
        }
    }

    function alvos(ids) {
        const lista = ids?.length ? ordens.filter((item) => ids.includes(item.id)) : selecionadas;
        return lista;
    }

    async function mudarSituacao(ids, status) {
        setErro("");
        try {
            for (const item of alvos(ids)) {
                const atualizada = await atualizarStatusOrdemProducao(item.id, status);
                const comLog = await gravar({
                    ...item,
                    ...atualizada,
                    status,
                    ocorrencias: registrarOcorrencia(item, `Situação alterada para ${situacaoOp(status).formulario}.`)
                });
                setOrdens((atual) => atual.map((linha) => (linha.id === comLog.id ? comLog : linha)));
            }
            setAviso("Situação alterada.");
            setPainel(null);
            setMenuLinha(null);
        } catch {
            setErro("Não foi possível alterar a situação.");
        }
    }

    async function salvarMarcadores(ids) {
        setErro("");
        try {
            for (const item of alvos(ids)) {
                await gravar({ ...item, marcadores: marcadoresDraft });
            }
            setAviso("Marcadores salvos.");
            setPainel(null);
        } catch {
            setErro("Não foi possível salvar os marcadores.");
        }
    }

    async function confirmarExclusao() {
        const ids = painel?.ids || [];
        setSalvando(true);
        setErro("");
        try {
            for (const id of ids) {
                await excluirOrdemProducao(id);
            }
            setOrdens((atual) => atual.filter((item) => !ids.includes(item.id)));
            setMarcados([]);
            setPainel(null);
            setAviso(ids.length > 1 ? "Ordens de produção excluídas." : "Ordem de produção excluída.");
        } catch {
            setErro("Não foi possível excluir as ordens de produção.");
        } finally {
            setSalvando(false);
        }
    }

    async function produtoPorSkuOuNome(sku, nome) {
        const termo = String(sku || nome || "").trim();
        if (!termo) {
            return null;
        }
        const lista = await buscarProdutos(termo);
        return lista.find((item) => sku && String(item.sku || "") === String(sku))
            || lista.find((item) => String(item.nome || "").toLowerCase() === String(nome || "").toLowerCase())
            || null;
    }

    async function confirmarEstoque() {
        const ids = painel?.ids || [];
        const local = depositos.find((item) => item.nome === deposito) || depositos[0];
        if (!local) {
            setErro("Selecione o depósito.");
            return;
        }
        setSalvando(true);
        setErro("");
        try {
            for (const item of alvos(ids)) {
                if (item.estoqueLancado) {
                    throw new Error(`A ordem ${item.numero || item.id} já teve o estoque lançado.`);
                }
                const acabado = item.produtoId
                    ? { id: Number(item.produtoId) }
                    : await produtoPorSkuOuNome(item.sku, item.produto);
                if (!acabado?.id) {
                    throw new Error(`Produto da ordem ${item.numero || item.id} não encontrado no estoque.`);
                }
                for (const linha of item.composicao || []) {
                    const componente = linha.produtoId
                        ? { id: Number(linha.produtoId) }
                        : await produtoPorSkuOuNome(linha.sku, linha.produto);
                    if (!componente?.id) {
                        throw new Error(`Componente ${linha.produto || linha.sku} não encontrado no estoque.`);
                    }
                    await lancarMovimentoEstoque({
                        produtoId: componente.id,
                        tipo: "SAIDA",
                        quantidade: (numeroOp(linha.quantidade) || 0) * (Number(item.quantidade) || 0),
                        localOrigem: local.id,
                        origem: "MANUAL",
                        origemId: item.id,
                        origemRef: `OP ${item.numero || item.id}`,
                        observacao: `Consumo da ordem de produção ${item.numero || item.id}`
                    });
                }
                await lancarMovimentoEstoque({
                    produtoId: acabado.id,
                    tipo: "PRODUCAO",
                    quantidade: Number(item.quantidade) || 0,
                    localDestino: local.id,
                    origem: "MANUAL",
                    origemId: item.id,
                    origemRef: `OP ${item.numero || item.id}`,
                    observacao: `Entrada da ordem de produção ${item.numero || item.id} em ${local.nome}`
                });
                await gravar({
                    ...item,
                    estoqueLancado: true,
                    deposito: local.nome,
                    ocorrencias: registrarOcorrencia(item, `Estoque lançado no depósito ${local.nome}.`)
                });
            }
            setPainel(null);
            setAviso("Estoque lançado.");
        } catch (falha) {
            setErro(falha?.response?.data?.message || falha?.message || "Não foi possível lançar o estoque.");
        } finally {
            setSalvando(false);
        }
    }

    async function abrirImpressao(tipo, ids) {
        const lista = alvos(ids);
        if (!lista.length) {
            setErro("Selecione ao menos uma ordem de produção.");
            return;
        }
        if (tipo === "lista") {
            const titulo = faixa === "todas"
                ? "Últimas ordens de produção"
                : `Últimas ordens de produção - ${situacaoOp(SITUACOES_OP.find((s) => s.id === faixa)?.status).label}`;
            setPreview({ titulo: "Impressão", html: htmlListaOp(lista, titulo.replace("em aberto", "Em aberto")) });
            return;
        }
        if (tipo === "detalhe") {
            setPreview({ titulo: "Impressão", html: lista.map(htmlDetalheOp).join("<hr />") });
            return;
        }
        if (tipo === "estrutura") {
            setPreview({ titulo: "Impressão", html: lista.map(htmlEstruturaOp).join("<hr />") });
            return;
        }
        if (tipo === "necessidade") {
            const saldos = {};
            for (const item of lista) {
                for (const linha of item.composicao || []) {
                    const produto = await produtoPorSkuOuNome(linha.sku, linha.produto);
                    saldos[String(linha.sku || linha.produto || "")] = produto ? Number(produto.estoque || 0) : null;
                }
            }
            setPreview({ titulo: "Impressão", html: htmlNecessidadeOp(lista, saldos) });
            return;
        }
        if (tipo === "etiquetas") {
            setEtiquetas({
                modelo: "Pimaco",
                estoqueAtual: false,
                quantidade: Number(lista[0]?.quantidade) || 1,
                ignorar: 0,
                reutilizar: false,
                ids: lista.map((item) => item.id)
            });
            setPainel({ tipo: "etiquetas", ids: lista.map((item) => item.id) });
        }
    }

    async function quantidadeEtiqueta(item) {
        if (!etiquetas.estoqueAtual) {
            return Number(etiquetas.quantidade) || Number(item.quantidade) || 1;
        }
        const produto = item.produtoId ? { id: item.produtoId, estoque: 0 } : await produtoPorSkuOuNome(item.sku, item.produto);
        if (!produto?.id) {
            return 0;
        }
        const saldos = await saldosProduto(produto);
        return saldos.reduce((acc, linha) => acc + (Number(linha.quantidade) || 0), 0);
    }

    async function imprimirEtiquetas() {
        const lista = alvos(painel?.ids);
        const itens = [];
        for (const item of lista) {
            itens.push({
                produto: item.produto,
                sku: item.sku,
                numero: item.numero || item.id,
                quantidade: await quantidadeEtiqueta(item)
            });
        }
        setPainel(null);
        setPreview({
            titulo: "Etiquetas",
            html: htmlEtiquetasOp(itens, etiquetas.reutilizar ? etiquetas.ignorar : 0)
        });
    }

    function clonar(item) {
        sessionStorage.setItem(CLONE_KEY, JSON.stringify({
            ...item,
            id: null,
            numero: "",
            status: "EM_ABERTO",
            estoqueLancado: false,
            ocorrencias: []
        }));
        navigate(`${baseLista}#add`);
    }

    function executar(acao, ids) {
        const lista = alvos(ids);
        setMenuLinha(null);
        setAberto(null);
        if (!lista.length && acao !== "imprimir") {
            setErro("Selecione ao menos uma ordem de produção.");
            return;
        }
        if (acao === "imprimir" || acao === "lista") {
            abrirImpressao("lista", lista.map((item) => item.id));
            return;
        }
        if (acao === "detalhe" || acao === "estrutura" || acao === "necessidade" || acao === "etiquetas") {
            abrirImpressao(acao, lista.map((item) => item.id));
            return;
        }
        if (acao === "estoque") {
            setPainel({ tipo: "estoque", ids: lista.map((item) => item.id) });
            return;
        }
        if (acao === "marcadores") {
            setMarcadoresDraft(lista.length === 1 ? (lista[0].marcadores || "") : "");
            setPainel({ tipo: "marcadores", ids: lista.map((item) => item.id) });
            return;
        }
        if (acao === "situacao") {
            setPainel({ tipo: "situacao", ids: lista.map((item) => item.id) });
            return;
        }
        if (acao === "tarefas") {
            setPainel({ tipo: "tarefas", ids: [lista[0].id] });
            return;
        }
        if (acao === "ocorrencias") {
            setPainel({ tipo: "ocorrencias", ids: [lista[0].id] });
            return;
        }
        if (acao === "clonar") {
            clonar(lista[0]);
            return;
        }
        if (acao === "excluir") {
            setPainel({ tipo: "excluir", ids: lista.map((item) => item.id) });
        }
    }

    async function escolherProduto(produto) {
        setErro("");
        const composicao = composicaoDoProduto(produto);
        setForm((atual) => ({
            ...atual,
            produto: produto.nome,
            sku: produto.sku || produto.gtin || "",
            produtoId: produto.id || "",
            unidade: produto.unidade || atual.unidade || "UN",
            categoria: produto.categoria || produto.grupo || "",
            composicao
        }));
        const enriquecida = await Promise.all(composicao.map(async (linha) => {
            if (linha.unidade && linha.produtoId) {
                return linha;
            }
            const achado = await produtoPorSkuOuNome(linha.sku, linha.produto);
            return {
                ...linha,
                unidade: linha.unidade || achado?.unidade || "",
                produtoId: linha.produtoId || achado?.id || ""
            };
        }));
        setForm((atual) => (atual && atual.produto === produto.nome ? { ...atual, composicao: enriquecida } : atual));
    }

    const painelOrdem = painel?.ids?.length === 1 ? ordens.find((item) => item.id === painel.ids[0]) : null;

    if (form) {
        const sit = situacaoOp(form.status);
        const qtdForm = numeroOp(form.quantidade) || 0;
        return (
            <div className="opf-page">
                <div className="opf-topo">
                    <button type="button" className="opf-voltar" onClick={fecharForm}>
                        <ChevronLeft size={16} /> voltar
                    </button>
                    <nav aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <span>»</span>
                        <Link to="/ordens_producao#list">suprimentos</Link>
                        <span>»</span>
                        <Link to={`${baseLista}#list`}>ordens de produção</Link>
                    </nav>
                </div>
                <header className="opf-head">
                    <h1>Ordem de Produção</h1>
                    {form.id ? (
                        <div className="opf-meta">
                            {form.pedido || form.vendaId ? (
                                <Link className="opf-venda" to={`${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(form.vendaId || form.pedido)}`} title="Gerada pela Venda">V</Link>
                            ) : null}
                            <span><i style={{ background: sit.cor }} />{sit.formulario}</span>
                        </div>
                    ) : null}
                </header>
                {erro ? <p className="opf-erro" role="alert">{erro}</p> : null}
                <form onSubmit={salvarForm}>
                    <div className="opf-linha">
                        <label className="opf-campo is-produto">
                            <span>Produto a ser produzido</span>
                            <BuscaProduto
                                value={form.produto}
                                onChange={(nome) => setForm((atual) => ({ ...atual, produto: nome }))}
                                onPick={escolherProduto}
                            />
                        </label>
                        <label className="opf-campo is-qtd">
                            <span>Quantidade</span>
                            <span className="opf-qtd">
                                <input value={form.quantidade} onChange={(e) => setForm({ ...form, quantidade: e.target.value })} />
                                <em>{form.unidade || "UN"}</em>
                            </span>
                        </label>
                    </div>
                    <div className="opf-linha">
                        <CampoData label="Data" hint="(dd/mm/aaaa)" value={form.data} onChange={(valor) => setForm({ ...form, data: valor })} />
                        <CampoData label="Data prevista" hint="(dd/mm/aaaa)" value={form.dataPrevista} onChange={(valor) => setForm({ ...form, dataPrevista: valor })} />
                        <label className="opf-campo">
                            <span>Número da OP</span>
                            <input value={form.numero || ""} readOnly />
                            <small>Número da ordem de produção</small>
                        </label>
                    </div>

                    <section>
                        <h2>Composição</h2>
                        {form.composicao.length ? (
                            <table>
                                <thead>
                                    <tr><th>Produto</th><th>Código (SKU)</th><th>Quantidade</th><th>Quantidade Total</th></tr>
                                </thead>
                                <tbody>
                                    {form.composicao.map((linha) => (
                                        <tr key={linha.id || linha.sku || linha.produto}>
                                            <td>{linha.produto}</td>
                                            <td>{linha.sku}</td>
                                            <td>{qtdOp(linha.quantidade)} {linha.unidade || ""}</td>
                                            <td>{qtdOp(numeroOp(linha.quantidade) * qtdForm)} {linha.unidade || ""}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : null}
                    </section>

                    <section>
                        <h2>Etapas da Produção</h2>
                        <table>
                            <thead>
                                <tr><th>Nro</th><th>Etapa</th><th>Data Início</th><th>Data Fim</th><th>Situação</th></tr>
                            </thead>
                            <tbody>
                                {form.etapas.map((linha, indice) => (
                                    <tr key={linha.id || indice}>
                                        <td>{indice + 1}</td>
                                        <td>{linha.nome || linha.etapa}</td>
                                        <td>{formatarEtapa(linha.inicio)}</td>
                                        <td>{formatarEtapa(linha.fim)}</td>
                                        <td><i className="opf-dot" style={{ background: situacaoOp(linha.situacao).cor }} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </section>

                    <label className="opf-campo">
                        <span>Observações</span>
                        <textarea rows={4} value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
                    </label>
                    <label className="opf-campo">
                        <span>Marcadores</span>
                        <input value={form.marcadores} onChange={(e) => setForm({ ...form, marcadores: e.target.value })} />
                        <small>Separados por vírgula ou tab</small>
                    </label>
                    <div className="opf-acoes">
                        <button type="submit" className="opf-salvar" disabled={salvando}>{salvando ? "salvando..." : "salvar"}</button>
                        <button type="button" className="opf-cancelar" onClick={fecharForm}>cancelar</button>
                    </div>
                </form>
            </div>
        );
    }

    return (
        <div className={`op-page op-lista${selecionadas.length ? " has-bulk" : ""}`}>
            <nav className="op-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>início</Link>
                <span>»</span>
                <span>suprimentos</span>
                <span>»</span>
                <strong>ordens de produção</strong>
            </nav>

            <div className="op-titulo">
                <h1>Ordens de produção</h1>
                <div className="op-titulo-acoes">
                    <button type="button" className="op-btn-print" onClick={() => abrirImpressao("lista", ordenadas.map((item) => item.id))}>
                        <Printer size={14} /> imprimir
                    </button>
                    <button type="button" className="op-btn-incluir" onClick={abrirNova}>incluir ordem de produção</button>
                </div>
            </div>

            <div className="op-filtros">
                <label className="op-busca">
                    <input
                        ref={buscaRef}
                        value={busca}
                        placeholder="Pesquise pelo produto ou número da ordem"
                        onChange={(e) => setBusca(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                setBuscaAplicada(busca);
                                setPagina(1);
                            }
                        }}
                    />
                    <button type="button" aria-label="Pesquisar" onClick={() => { setBuscaAplicada(busca); setPagina(1); }}>
                        <Search size={16} />
                    </button>
                </label>
                <div className="op-filtro-wrap">
                    <button type="button" className={aberto === "periodo" ? "is-on" : ""} onClick={() => { setRascunhoPeriodo(periodo); setAberto(aberto === "periodo" ? null : "periodo"); }}>
                        <CalendarDays size={14} /> por período
                    </button>
                    {aberto === "periodo" ? (
                        <div className="op-pop" role="dialog" aria-label="Período">
                            <strong>Período</strong>
                            <span>Período</span>
                            <div className="op-chips">
                                {[
                                    ["sem", "sem filtro"],
                                    ["dia", "do dia"],
                                    ["mes", "do mês"],
                                    ["intervalo", "do intervalo"],
                                    ["previsto", "previstos para"]
                                ].map(([id, nome]) => (
                                    <button key={id} type="button" className={rascunhoPeriodo.modo === id ? "is-on" : ""} onClick={() => setRascunhoPeriodo((a) => ({ ...a, modo: id }))}>{nome}</button>
                                ))}
                            </div>
                            {rascunhoPeriodo.modo === "dia" ? (
                                <div className="op-dia">
                                    <button type="button" aria-label="Dia anterior" onClick={() => setRascunhoPeriodo((a) => ({ ...a, dia: deslocarDia(a.dia, -1) }))}><ChevronLeft size={16} /></button>
                                    <span>{dataBrOp(rascunhoPeriodo.dia)}</span>
                                    <button type="button" aria-label="Próximo dia" onClick={() => setRascunhoPeriodo((a) => ({ ...a, dia: deslocarDia(a.dia, 1) }))}><ChevronRight size={16} /></button>
                                </div>
                            ) : null}
                            {rascunhoPeriodo.modo === "mes" ? (
                                <input type="month" value={rascunhoPeriodo.mes} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, mes: e.target.value }))} />
                            ) : null}
                            {rascunhoPeriodo.modo === "intervalo" ? (
                                <div className="op-intervalo">
                                    <input type="date" value={rascunhoPeriodo.de} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, de: e.target.value }))} />
                                    <input type="date" value={rascunhoPeriodo.ate} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, ate: e.target.value }))} />
                                </div>
                            ) : null}
                            {rascunhoPeriodo.modo === "previsto" ? (
                                <input type="date" value={rascunhoPeriodo.previsto} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, previsto: e.target.value }))} />
                            ) : null}
                            <div className="op-pop-acoes">
                                <button type="button" className="op-aplicar" onClick={() => { setPeriodo(rascunhoPeriodo); setAberto(null); setPagina(1); }}>aplicar</button>
                                <button type="button" onClick={() => setAberto(null)}>cancelar</button>
                            </div>
                        </div>
                    ) : null}
                </div>
                <div className="op-filtro-wrap">
                    <button type="button" className={aberto === "filtros" ? "is-on" : ""} onClick={() => { setRascunhoPedido(pedidoFiltro); setAberto(aberto === "filtros" ? null : "filtros"); }}>
                        <Filter size={14} /> filtros
                    </button>
                    {aberto === "filtros" ? (
                        <div className="op-pop" role="dialog" aria-label="Filtros">
                            <label>
                                Número do Pedido de Venda
                                <input value={rascunhoPedido} onChange={(e) => setRascunhoPedido(e.target.value)} />
                            </label>
                            <div className="op-pop-acoes">
                                <button type="button" className="op-aplicar" onClick={() => { setPedidoFiltro(rascunhoPedido.trim()); setAberto(null); setPagina(1); }}>aplicar</button>
                                <button type="button" onClick={() => setAberto(null)}>cancelar</button>
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>

            <div className="op-abas" role="tablist">
                {SITUACOES_OP.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={faixa === item.id}
                        className={faixa === item.id ? "is-on" : ""}
                        onClick={() => { setFaixa(item.id); setPagina(1); setMarcados([]); }}
                    >
                        {item.cor ? <i style={{ background: item.cor }} /> : null}
                        <span>{item.label}</span>
                        {item.id === "todas" || item.id === "em-aberto" || contagem(item.id) > 0 ? (
                            <em>{String(contagem(item.id)).padStart(2, "0")}</em>
                        ) : null}
                    </button>
                ))}
            </div>

            {aviso ? <p className="op-aviso">{aviso}</p> : null}
            {erro ? <p className="op-erro" role="alert">{erro}</p> : null}
            {carregando ? <p className="op-muted">Carregando ordens de produção...</p> : null}

            {!carregando && ordenadas.length === 0 ? (
                <div className="op-empty">
                    <div>
                        <h3>Sua pesquisa não retornou resultados.</h3>
                        <p>Tente outras opções de situações, períodos ou remova os filtros.</p>
                        <div>
                            <button type="button" className="op-aplicar" onClick={() => buscaRef.current?.focus()}>alterar pesquisa</button>
                            <button type="button" className="op-limpar" onClick={limparFiltros}>limpar filtros</button>
                        </div>
                    </div>
                    <GatoPlug lupa />
                </div>
            ) : null}

            {fatia.length ? (
                <table className="op-table">
                    <thead>
                        <tr>
                            <th>
                                <input
                                    type="checkbox"
                                    checked={fatia.length > 0 && fatia.every((item) => marcados.includes(item.id))}
                                    onChange={() => {
                                        const ids = fatia.map((item) => item.id);
                                        setMarcados((atual) => (ids.every((id) => atual.includes(id)) ? atual.filter((id) => !ids.includes(id)) : [...new Set([...atual, ...ids])]));
                                    }}
                                    aria-label="Selecionar a página"
                                />
                            </th>
                            <th />
                            {[
                                ["numero", "Número"],
                                ["pedido", "Pedidos"],
                                ["data", "Data"],
                                ["dataPrevista", "Data Prevista"],
                                ["produto", "Código (SKU) - Descrição do produto"],
                                ["quantidade", "Quantidade"],
                                ["unidade", "Un"],
                                ["marcadores", "Marcadores"],
                                ["integracoes", "Integrações"]
                            ].map(([campo, label]) => (
                                <th key={campo}>
                                    <button type="button" onClick={() => alternarOrdem(campo)}>
                                        {label}
                                        <span>{ordem.campo === campo ? (ordem.dir === "asc" ? "↑" : "↓") : "↕"}</span>
                                    </button>
                                </th>
                            ))}
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {fatia.map((item) => {
                            const sit = situacaoOp(item.status);
                            return (
                                <tr key={item.id} className={marcados.includes(item.id) ? "is-sel" : ""}>
                                    <td>
                                        <input
                                            type="checkbox"
                                            checked={marcados.includes(item.id)}
                                            onChange={() => setMarcados((atual) => (atual.includes(item.id) ? atual.filter((id) => id !== item.id) : [...atual, item.id]))}
                                            aria-label={`Selecionar ordem ${item.numero || item.id}`}
                                        />
                                    </td>
                                    <td className="op-menu-cel">
                                        <button
                                            type="button"
                                            className="op-mais"
                                            aria-label={`Ações da ordem ${item.numero || item.id}`}
                                            onClick={() => setMenuLinha(menuLinha === item.id ? null : item.id)}
                                        >
                                            <MoreHorizontal size={16} />
                                        </button>
                                        {menuLinha === item.id ? (
                                            <div className="op-menu-linha" role="menu">
                                                <strong>Nº {item.numero || item.id} - {item.produto}</strong>
                                                {ACOES_LINHA_OP.filter((acao) => acao.id !== "situacao" && acao.id !== "clonar" && acao.id !== "marcadores").map((acao) => {
                                                    const Icone = ICONES_LINHA[acao.id];
                                                    return (
                                                        <button key={acao.id} type="button" role="menuitem" onClick={() => executar(acao.id, [item.id])}>
                                                            {Icone ? <Icone size={14} /> : null}
                                                            {acao.nome}
                                                        </button>
                                                    );
                                                })}
                                                <span className="op-sit-label"><RefreshCw size={14} /> alterar situação</span>
                                                <div className="op-sit-dots">
                                                    {SITUACOES_OP.filter((s) => s.id !== "todas").map((s) => (
                                                        <button
                                                            key={s.id}
                                                            type="button"
                                                            title={s.formulario}
                                                            aria-label={s.formulario}
                                                            style={{ background: s.cor }}
                                                            onClick={() => mudarSituacao([item.id], s.status)}
                                                        />
                                                    ))}
                                                </div>
                                                {ACOES_LINHA_OP.filter((acao) => acao.id === "clonar" || acao.id === "marcadores").map((acao) => {
                                                    const Icone = ICONES_LINHA[acao.id];
                                                    return (
                                                        <button key={acao.id} type="button" role="menuitem" onClick={() => executar(acao.id, [item.id])}>
                                                            {Icone ? <Icone size={14} /> : null}
                                                            {acao.nome}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        ) : null}
                                    </td>
                                    <td><button type="button" className="op-link" onClick={() => abrirEdicao(item)}>{item.numero || item.id}</button></td>
                                    <td>{item.pedido || ""}</td>
                                    <td>{dataBrOp(item.data)}</td>
                                    <td>{dataBrOp(item.dataPrevista)}</td>
                                    <td><button type="button" className="op-link" onClick={() => abrirEdicao(item)}>{item.produto}</button></td>
                                    <td className="is-num">{qtdOp(item.quantidade)}</td>
                                    <td>{String(item.unidade || "UN").toUpperCase()}</td>
                                    <td>{item.marcadores || ""}</td>
                                    <td>
                                        {item.pedido || item.vendaId ? (
                                            <Link className="op-venda" to={`${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(item.vendaId || item.pedido)}`} title="Gerada pela Venda">V</Link>
                                        ) : null}
                                    </td>
                                    <td><i className="op-led" title={sit.formulario === "pendente" ? "Pendente" : sit.label} style={{ background: sit.cor }} /></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            ) : null}

            {paginas > 1 ? (
                <nav className="op-pag" aria-label="Páginas">
                    <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} aria-label="Página anterior"><ChevronLeft size={16} /></button>
                    <span>{paginaAtual} / {paginas}</span>
                    <button type="button" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima página"><ChevronRight size={16} /></button>
                </nav>
            ) : null}

            {selecionadas.length ? (
                <div className="op-bulk" role="toolbar" aria-label="Ações em massa">
                    <strong>{String(selecionadas.length).padStart(2, "0")}</strong>
                    <button type="button" className="is-pri" onClick={() => executar("imprimir")}><Printer size={14} /> imprimir</button>
                    <button type="button" onClick={() => executar("estoque")}><Box size={14} /> lançar estoque</button>
                    <button type="button" onClick={() => executar("marcadores")}><Tag size={14} /> alterar marcadores</button>
                    <div className="op-filtro-wrap">
                        <button type="button" onClick={() => setAberto(aberto === "massa" ? null : "massa")}>
                            mais ações <MoreHorizontal size={14} />
                        </button>
                        {aberto === "massa" ? (
                            <div className="op-menu-massa" role="menu">
                                {ACOES_MASSA_OP.map((acao) => (
                                    <button key={acao.id} type="button" role="menuitem" className={acao.perigo ? "is-danger" : ""} onClick={() => executar(acao.id)}>
                                        {acao.id === "excluir" ? <Trash2 size={14} /> : null}
                                        {acao.nome}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </div>
            ) : null}

            {painel ? (
                <div className="op-drawer-bg" onClick={() => setPainel(null)}>
                    <aside className="op-drawer" role="dialog" onClick={(e) => e.stopPropagation()}>
                        <header>
                            <h2>
                                {painel.tipo === "estoque" ? "Depósitos" : null}
                                {painel.tipo === "marcadores" ? "Marcadores" : null}
                                {painel.tipo === "tarefas" ? "Tarefas da Ordem de Produção" : null}
                                {painel.tipo === "ocorrencias" ? "Ocorrências" : null}
                                {painel.tipo === "etiquetas" ? "Imprimir etiquetas" : null}
                                {painel.tipo === "situacao" ? "Alterar situação" : null}
                                {painel.tipo === "excluir" ? "Excluir" : null}
                            </h2>
                            <button type="button" onClick={() => setPainel(null)}>fechar <X size={14} /></button>
                        </header>

                        {painel.tipo === "estoque" ? (
                            <>
                                <label>
                                    Selecione o depósito de entrada das mercadorias
                                    <select value={deposito} onChange={(e) => setDeposito(e.target.value)}>
                                        {depositos.map((item) => <option key={item.id || item.nome} value={item.nome}>{item.nome}</option>)}
                                    </select>
                                </label>
                                <div className="op-drawer-acoes">
                                    <button type="button" className="op-aplicar" disabled={salvando} onClick={confirmarEstoque}>{salvando ? "lançando..." : "lançar"}</button>
                                    <button type="button" onClick={() => setPainel(null)}>cancelar</button>
                                </div>
                            </>
                        ) : null}

                        {painel.tipo === "marcadores" ? (
                            <>
                                <label>
                                    Marcadores
                                    <input value={marcadoresDraft} onChange={(e) => setMarcadoresDraft(e.target.value)} />
                                    <small>Separados por vírgula ou tab</small>
                                </label>
                                <button type="button" className="op-aplicar" onClick={() => salvarMarcadores(painel.ids)}>salvar</button>
                            </>
                        ) : null}

                        {painel.tipo === "tarefas" ? (
                            <>
                                <h3>Etapas</h3>
                                <table>
                                    <thead><tr><th>Tarefa</th><th>Data Início</th><th>Data Término</th><th>Situação</th></tr></thead>
                                    <tbody>
                                        {(painelOrdem?.etapas || []).map((linha, indice) => (
                                            <tr key={linha.id || indice}>
                                                <td>{linha.nome || linha.etapa}</td>
                                                <td>{formatarEtapa(linha.inicio)}</td>
                                                <td>{formatarEtapa(linha.fim)}</td>
                                                <td><i className="op-led" style={{ background: situacaoOp(linha.situacao).cor }} /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                <button type="button" className="op-aplicar" onClick={() => setPainel(null)}>fechar</button>
                            </>
                        ) : null}

                        {painel.tipo === "ocorrencias" ? (
                            <>
                                <table>
                                    <thead><tr><th>Data</th><th>Ocorrência</th></tr></thead>
                                    <tbody>
                                        {(painelOrdem?.ocorrencias || []).length ? painelOrdem.ocorrencias.map((item, indice) => (
                                            <tr key={`${item.em}-${indice}`}>
                                                <td>{formatarOcorrencia(item.em)}</td>
                                                <td>{item.texto}</td>
                                            </tr>
                                        )) : (
                                            <tr><td colSpan={2}>Nenhuma ocorrência.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                                <button type="button" className="op-aplicar" onClick={() => setPainel(null)}>fechar</button>
                            </>
                        ) : null}

                        {painel.tipo === "etiquetas" ? (
                            <>
                                <label>
                                    Modelo da etiqueta
                                    <select value={etiquetas.modelo} onChange={(e) => setEtiquetas((a) => ({ ...a, modelo: e.target.value }))}>
                                        <option>Pimaco</option>
                                    </select>
                                </label>
                                <label className="op-check">
                                    <input type="checkbox" checked={etiquetas.estoqueAtual} onChange={(e) => setEtiquetas((a) => ({ ...a, estoqueAtual: e.target.checked }))} />
                                    Quantidade obtida através do estoque atual
                                </label>
                                <div className="op-etiq-cab">
                                    <span>Produto</span>
                                    <span>Quantidade</span>
                                </div>
                                <div className="op-etiq-linha">
                                    <span>{painelOrdem?.produto || `${painel.ids.length} ordens`}</span>
                                    <input type="number" min="1" value={etiquetas.quantidade} onChange={(e) => setEtiquetas((a) => ({ ...a, quantidade: e.target.value }))} />
                                </div>
                                <button type="button" className="op-link" onClick={() => setEtiquetas((a) => ({ ...a, reutilizar: !a.reutilizar }))}>reutilizar folha</button>
                                {etiquetas.reutilizar ? (
                                    <label>
                                        Número de etiquetas a serem ignoradas
                                        <input type="number" min="0" value={etiquetas.ignorar} onChange={(e) => setEtiquetas((a) => ({ ...a, ignorar: e.target.value }))} />
                                    </label>
                                ) : null}
                                <div className="op-drawer-acoes">
                                    <button type="button" className="op-aplicar" onClick={imprimirEtiquetas}>imprimir</button>
                                    <button type="button" onClick={() => setPainel(null)}>cancelar</button>
                                </div>
                            </>
                        ) : null}

                        {painel.tipo === "situacao" ? (
                            <div className="op-sit-dots is-painel">
                                {SITUACOES_OP.filter((s) => s.id !== "todas").map((s) => (
                                    <button key={s.id} type="button" title={s.label} onClick={() => mudarSituacao(painel.ids, s.status)}>
                                        <i style={{ background: s.cor }} /> {s.label}
                                    </button>
                                ))}
                            </div>
                        ) : null}

                        {painel.tipo === "excluir" ? (
                            <>
                                <p>
                                    {painel.ids.length > 1
                                        ? "Confirma a exclusão das ordens de produção selecionadas?"
                                        : "Confirma a exclusão da ordem de produção selecionada?"}
                                </p>
                                <div className="op-drawer-acoes">
                                    <button type="button" className="op-aplicar" disabled={salvando} onClick={confirmarExclusao}>{salvando ? "excluindo..." : "excluir"}</button>
                                    <button type="button" onClick={() => setPainel(null)}>cancelar</button>
                                </div>
                            </>
                        ) : null}
                    </aside>
                </div>
            ) : null}

            {preview ? (
                <div className="op-print-overlay">
                    <div className="op-print-toolbar">
                        <button type="button" className="op-print-go" onClick={() => window.print()}>
                            <Printer size={16} /> imprimir <kbd>CTRL+ENTER</kbd>
                        </button>
                        <button type="button" className="op-print-close" onClick={() => setPreview(null)}>fechar <kbd>ESC</kbd></button>
                    </div>
                    <article className="op-print-sheet" dangerouslySetInnerHTML={{ __html: preview.html }} />
                </div>
            ) : null}
        </div>
    );
}

function deslocarDia(iso, delta) {
    const data = new Date(`${iso}T12:00:00`);
    data.setDate(data.getDate() + delta);
    const m = String(data.getMonth() + 1).padStart(2, "0");
    const d = String(data.getDate()).padStart(2, "0");
    return `${data.getFullYear()}-${m}-${d}`;
}

function formatarEtapa(valor) {
    const texto = String(valor || "").replace(" ", "T");
    if (!texto) {
        return "";
    }
    const [data, hora] = texto.split("T");
    const br = dataBrOp(data);
    return hora ? `${br} ${hora.slice(0, 5)}` : br;
}

function formatarOcorrencia(valor) {
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) {
        return valor || "";
    }
    const p = (n) => String(n).padStart(2, "0");
    return `${p(data.getDate())}/${p(data.getMonth() + 1)}/${data.getFullYear()} ${p(data.getHours())}:${p(data.getMinutes())}:${p(data.getSeconds())}`;
}
