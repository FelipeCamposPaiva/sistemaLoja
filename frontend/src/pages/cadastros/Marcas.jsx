import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
    ArrowLeft,
    ArrowUp,
    Ban,
    CalendarDays,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleX,
    ClipboardList,
    CreditCard,
    Download,
    Eye,
    Factory,
    FileSpreadsheet,
    Filter,
    Globe,
    History,
    List,
    MoreHorizontal,
    MoreVertical,
    Package,
    PauseCircle,
    PenLine,
    Phone,
    Plus,
    Printer,
    RotateCcw,
    Save,
    Search,
    SlidersHorizontal,
    Tag,
    Tags,
    Trash2,
    Upload,
    X
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import { MARCAS_CATALOGO, nomesDeArquivoMarcas } from "../../constants/marcasCatalogo";
import useAuth from "../../hooks/useAuth";
import { listarProdutos } from "../../services/produto.service";
import { urlMidia } from "../../services/produtoMidia.service";
import {
    atualizarMarca,
    buscarLogosNaWeb,
    enviarLogoMarca,
    excluirMarca,
    importarMarcas,
    listarMarcas,
    removerLogoMarca,
    salvarMarca
} from "../../services/marca.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/marcas.css";

const TAMANHOS = [10, 20, 50, 100, 200];
const POR_PAGINA = 50;
const HIST_KEY = "erp-marcas-import-hist-v1";
const COLUNAS_KEY = "erp-marcas-colunas-v1";

const ABAS = [
    { id: "todas", label: "Todas", icon: Tags, cor: "#ff2f92", fundo: "#ffe4f2" },
    { id: "ativas", label: "Ativas", icon: Check, cor: "#16a34a", fundo: "#e5f8ec" },
    { id: "inativas", label: "Inativas", icon: PauseCircle, cor: "#e11d48", fundo: "#ffe4e6" },
    { id: "com-produtos", label: "Com produtos", icon: Package, cor: "#2563eb", fundo: "#e7f0ff" },
    { id: "sem-produtos", label: "Sem produtos", icon: Ban, cor: "#9333ea", fundo: "#f4e8ff" }
];

const REFINOS = [
    { id: "nome", label: "Nome" },
    { id: "fabricante", label: "Fabricante" },
    { id: "telefone", label: "Telefone" },
    { id: "descricao", label: "Descrição" },
    { id: "", label: "Não refinar" }
];

const PLACEHOLDERS = {
    "": "Pesquise por marca, fabricante, telefone ou produto",
    nome: "Pesquise por nome da marca",
    fabricante: "Pesquise por fabricante",
    telefone: "Pesquise por telefone",
    descricao: "Pesquise por descrição"
};

const ORDENS = [
    { id: "nome", label: "nome" },
    { id: "fabricante", label: "fabricante" },
    { id: "produtos", label: "produtos" },
    { id: "situacao", label: "situação" },
    { id: "data", label: "cadastro" },
    { id: "atualizacao", label: "atualização" }
];

const COLUNAS = [
    { id: "nome", label: "Marca", sort: "nome", icone: Tags },
    { id: "fabricante", label: "Fabricante", sort: "fabricante", icone: Factory },
    { id: "produtos", label: "Produtos", sort: "produtos", icone: Package },
    { id: "telefone", label: "Telefone", icone: Phone },
    { id: "situacao", label: "Situação", sort: "situacao", icone: Tag },
    { id: "cadastro", label: "Cadastro em", sort: "data", icone: CalendarDays },
    { id: "atualizacao", label: "Atualização", sort: "atualizacao", icone: History }
];

const COLUNAS_PADRAO = ["nome", "fabricante", "produtos", "situacao", "cadastro"];

const PERIODO_VAZIO = { modo: "sem", dia: "", de: "", ate: "", mes: "" };

const FORM_VAZIO = {
    nome: "",
    fabricante: "",
    descricao: "",
    logo: "",
    site: "",
    email: "",
    telefone: "",
    ativo: true
};

function qtdTab(n) {
    const q = Number(n || 0);
    return q < 10 ? String(q).padStart(2, "0") : String(q);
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

function ordenarColunas(ids) {
    const escolhidas = new Set(ids);
    const ordem = COLUNAS.map((coluna) => coluna.id).filter((id) => escolhidas.has(id));
    return ordem.length ? ordem : ["nome"];
}

function lerColunas() {
    try {
        const bruto = JSON.parse(localStorage.getItem(COLUNAS_KEY) || "null");
        if (Array.isArray(bruto) && bruto.length) {
            return ordenarColunas(bruto);
        }
    } catch {
        /* mantém o padrão */
    }
    return COLUNAS_PADRAO;
}

function codigoDe(marca) {
    if (marca.codigo) {
        return marca.codigo;
    }
    return `M-${marca.id}`;
}

function lerHistoricoImport() {
    try {
        const bruto = JSON.parse(localStorage.getItem(HIST_KEY) || "[]");
        return Array.isArray(bruto) ? bruto : [];
    } catch {
        return [];
    }
}

function gravarHistoricoImport(item) {
    const lista = [item, ...lerHistoricoImport()].slice(0, 20);
    localStorage.setItem(HIST_KEY, JSON.stringify(lista));
    return lista;
}

function baixarModeloCsv() {
    const csv = "Nome;Fabricante;Descricao;Telefone;Situacao\n3M;3M do Brasil;;;Ativo\nBIC;BIC Brasil;;;Ativo\n";
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "modelo-marcas.csv";
    a.click();
    URL.revokeObjectURL(url);
}

function paraData(bruto) {
    if (!bruto) {
        return null;
    }
    const d = bruto instanceof Date ? bruto : new Date(bruto);
    return Number.isNaN(d.getTime()) ? null : d;
}

function isoDia(bruto) {
    const d = paraData(bruto);
    if (!d) {
        return "";
    }
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mes}-${dia}`;
}

function formatarQuando(bruto) {
    const d = paraData(bruto);
    if (!d) {
        return { data: "—", hora: "" };
    }
    return {
        data: d.toLocaleDateString("pt-BR"),
        hora: d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    };
}

function instanteDe(marca, campo) {
    if (campo === "atualizacao") {
        return marca.atualizadoEm || marca.atualizado_em || marca.criadoEm || marca.criado_em || "";
    }
    return marca.criadoEm || marca.criado_em || marca.dataCadastro || "";
}

function noPeriodo(iso, periodo) {
    if (!periodo || periodo.modo === "sem") {
        return true;
    }
    const dia = isoDia(iso);
    if (!dia) {
        return false;
    }
    if (periodo.modo === "dia") {
        return !periodo.dia || dia === periodo.dia;
    }
    if (periodo.modo === "mes") {
        return !periodo.mes || dia.slice(0, 7) === periodo.mes;
    }
    if (periodo.modo === "intervalo") {
        if (periodo.de && dia < periodo.de) {
            return false;
        }
        if (periodo.ate && dia > periodo.ate) {
            return false;
        }
    }
    return true;
}

function csvValor(valor) {
    return `"${String(valor ?? "").replaceAll("\"", "\"\"")}"`;
}

function exportarCsv(lista, quantidadeDe) {
    const linhas = [[
        "Código",
        "Nome",
        "Fabricante",
        "Descrição",
        "Telefone",
        "Situação",
        "Produtos",
        "Data de cadastro",
        "Hora de cadastro",
        "Cadastrado por",
        "Data de atualização",
        "Hora de atualização",
        "Atualizado por"
    ].join(";")];
    lista.forEach((marca) => {
        const cadastro = formatarQuando(instanteDe(marca, "cadastro"));
        const atualizacao = formatarQuando(instanteDe(marca, "atualizacao"));
        linhas.push([
            codigoDe(marca),
            marca.nome,
            marca.fabricante,
            marca.descricao,
            marca.telefone,
            ativa(marca) ? "Ativo" : "Inativo",
            quantidadeDe(marca),
            cadastro.data,
            cadastro.hora,
            marca.criadoPor || "",
            atualizacao.data,
            atualizacao.hora,
            marca.atualizadoPor || ""
        ].map(csvValor).join(";"));
    });
    const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "marcas.csv";
    a.click();
    URL.revokeObjectURL(url);
}

function ativa(marca) {
    return marca.ativo !== false && marca.ativo !== 0;
}

function passaAba(marca, aba, quantidade) {
    if (aba === "ativas") {
        return ativa(marca);
    }
    if (aba === "inativas") {
        return !ativa(marca);
    }
    if (aba === "com-produtos") {
        return quantidade > 0;
    }
    if (aba === "sem-produtos") {
        return quantidade <= 0;
    }
    return true;
}

function quantidadeDe(marca, contagem) {
    const porId = contagem.porId.get(String(marca?.id || "")) || 0;
    const porNome = contagem.porNome.get(String(marca?.nome || "").trim().toLowerCase()) || 0;
    return Math.max(porId, porNome, Number(marca?.qtdProdutos || 0));
}

export default function Marcas() {
    const navigate = useNavigate();
    const { usuario } = useAuth();
    const { hash, pathname, state } = useLocation();
    const [params] = useSearchParams();
    const [marcas, setMarcas] = useState([]);
    const [produtos, setProdutos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [aviso, setAviso] = useState("");
    const [busca, setBusca] = useState(() => params.get("q") || "");
    const [refino, setRefino] = useState("");
    const [aba, setAba] = useState("todas");
    const [fabricante, setFabricante] = useState("");
    const [periodo, setPeriodo] = useState(PERIODO_VAZIO);
    const [rascunhoFabricante, setRascunhoFabricante] = useState("");
    const [rascunhoPeriodo, setRascunhoPeriodo] = useState(PERIODO_VAZIO);
    const [rascunhoOrdem, setRascunhoOrdem] = useState("nome");
    const [rascunhoColunas, setRascunhoColunas] = useState(COLUNAS_PADRAO);
    const [subFiltro, setSubFiltro] = useState("ordem");
    const [colunas, setColunas] = useState(lerColunas);
    const [ordem, setOrdem] = useState({ campo: "nome", dir: 1 });
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(POR_PAGINA);
    const [marcados, setMarcados] = useState([]);
    const [menuId, setMenuId] = useState("");
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState(FORM_VAZIO);
    const [salvando, setSalvando] = useState(false);
    const [aberto, setAberto] = useState(null);
    const [importando, setImportando] = useState(false);
    const [colar, setColar] = useState("");
    const [historico, setHistorico] = useState(() => lerHistoricoImport());
    const [logoArquivo, setLogoArquivo] = useState(null);
    const [logoPreview, setLogoPreview] = useState("");
    const [irPagina, setIrPagina] = useState(false);
    const [numeroPagina, setNumeroPagina] = useState("1");
    const arquivoRef = useRef(null);
    const logoRef = useRef(null);
    const modalRef = useRef(null);
    modalRef.current = modal;

    useEffect(() => {
        const q = params.get("q");
        if (q) {
            setBusca(q);
        }
    }, [params]);

    useEffect(() => {
        function fechar(evento) {
            const alvo = evento.target;
            if (alvo?.closest?.(".ctt-drop, .ctt-row-menu, .ctt-filtros-painel, .pv-modal, .mrc-modal, .ctt-modal")) {
                return;
            }
            setAberto((atual) => (atual === "colar" || atual === "historico" ? atual : null));
            setMenuId("");
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    async function carregar(autoCatalogo = false) {
        setLoading(true);
        try {
            let dados = await listarMarcas();
            if (autoCatalogo && Array.isArray(dados) && dados.length === 0) {
                await importarMarcas(MARCAS_CATALOGO);
                dados = await listarMarcas();
            }
            setMarcas(Array.isArray(dados) ? dados : []);
            setAviso("");
        } catch {
            setMarcas([]);
            setAviso("Não foi possível ler as marcas no servidor.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        carregar(true);
        listarProdutos().then((lista) => setProdutos(Array.isArray(lista) ? lista : [])).catch(() => setProdutos([]));
    }, []);

    async function aplicarImportacao(nomes, origem) {
        if (!nomes.length) {
            setAviso("Nenhuma marca para importar.");
            return;
        }
        setImportando(true);
        setAberto(null);
        try {
            const resumo = await importarMarcas(nomes);
            await carregar(false);
            const novos = resumo.novos ?? 0;
            const ignorados = resumo.ignorados ?? 0;
            setHistorico(gravarHistoricoImport({
                quando: new Date().toISOString(),
                origem,
                novos,
                ignorados,
                usuario: usuario?.nome || usuario?.usuario || ""
            }));
            setAviso(novos
                ? `${novos} marca(s) importada(s)${ignorados ? ` · ${ignorados} já existiam` : ""} (${origem}).`
                : `Nenhuma marca nova. ${ignorados} já estavam cadastradas.`);
        } catch {
            setAviso("Não foi possível importar as marcas.");
        } finally {
            setImportando(false);
        }
    }

    function importarArquivo(arquivo) {
        if (!arquivo) {
            return;
        }
        const leitor = new FileReader();
        leitor.onload = () => aplicarImportacao(nomesDeArquivoMarcas(String(leitor.result || "")), arquivo.name);
        leitor.readAsText(arquivo);
    }

    async function buscarLogos() {
        setAberto(null);
        setImportando(true);
        try {
            const resumo = await buscarLogosNaWeb();
            await carregar(false);
            const baixados = resumo.baixados ?? 0;
            const gerados = resumo.gerados ?? 0;
            const produtosAtualizados = resumo.produtos ?? 0;
            setAviso(`${baixados} logo(s) da internet e ${gerados} gerado(s). ${produtosAtualizados} produto(s) receberam a imagem da marca.`);
        } catch {
            setAviso("Não foi possível buscar os logos na internet.");
        } finally {
            setImportando(false);
        }
    }

    const contagem = useMemo(() => {
        const porId = new Map();
        const porNome = new Map();
        for (const produto of produtos) {
            if (produto.marcaId) {
                const chave = String(produto.marcaId);
                porId.set(chave, (porId.get(chave) || 0) + 1);
            }
            const nome = String(produto.marca || "").trim().toLowerCase();
            if (nome) {
                porNome.set(nome, (porNome.get(nome) || 0) + 1);
            }
        }
        return { porId, porNome };
    }, [produtos]);

    function qtdDe(marca) {
        return quantidadeDe(marca, contagem);
    }

    const fabricantes = useMemo(
        () => [...new Set(marcas.map((marca) => marca.fabricante).filter(Boolean))]
            .sort((a, b) => String(a).localeCompare(String(b), "pt-BR")),
        [marcas]
    );

    const base = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        const campos = {
            "": ["nome", "fabricante", "telefone", "descricao"],
            nome: ["nome"],
            fabricante: ["fabricante"],
            telefone: ["telefone"],
            descricao: ["descricao"]
        }[refino] || ["nome", "fabricante", "telefone", "descricao"];
        return marcas.filter((marca) => {
            if (fabricante && marca.fabricante !== fabricante) {
                return false;
            }
            if (!noPeriodo(instanteDe(marca, "cadastro"), periodo)) {
                return false;
            }
            if (!termo) {
                return true;
            }
            const noCadastro = campos.some((campo) => String(marca[campo] || "").toLowerCase().includes(termo));
            if (noCadastro) {
                return true;
            }
            if (refino) {
                return false;
            }
            return produtos.some((produto) => (
                String(produto.marcaId) === String(marca.id)
                && String(produto.nome || "").toLowerCase().includes(termo)
            ));
        });
    }, [marcas, busca, refino, fabricante, periodo, produtos]);

    const contagens = useMemo(() => ({
        todas: base.length,
        ativas: base.filter((marca) => ativa(marca)).length,
        inativas: base.filter((marca) => !ativa(marca)).length,
        "com-produtos": base.filter((marca) => qtdDe(marca) > 0).length,
        "sem-produtos": base.filter((marca) => qtdDe(marca) <= 0).length
    }), [base, contagem]);

    const filtradas = useMemo(() => {
        const lista = base.filter((marca) => passaAba(marca, aba, qtdDe(marca)));
        const { campo, dir } = ordem;
        return [...lista].sort((a, b) => {
            const valor = (marca) => {
                if (campo === "produtos") {
                    return qtdDe(marca);
                }
                if (campo === "fabricante") {
                    return marca.fabricante || "";
                }
                if (campo === "data") {
                    return instanteDe(marca, "cadastro");
                }
                if (campo === "atualizacao") {
                    return instanteDe(marca, "atualizacao");
                }
                if (campo === "situacao") {
                    return Number(ativa(marca));
                }
                return marca.nome || "";
            };
            const va = valor(a);
            const vb = valor(b);
            if (typeof va === "number" && typeof vb === "number") {
                return (va - vb) * dir;
            }
            return String(va).localeCompare(String(vb), "pt-BR", { numeric: true }) * dir;
        });
    }, [base, aba, ordem, contagem]);

    const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
    const paginaAtual = Math.min(pagina, paginas);
    const inicio = (paginaAtual - 1) * porPagina;
    const visiveis = filtradas.slice(inicio, inicio + porPagina);
    const faixas = faixasPagina(paginaAtual, paginas);
    const temFiltro = Boolean(busca || refino || fabricante || periodo.modo !== "sem");
    const selecionados = marcas.filter((marca) => marcados.includes(marca.id));
    const podeAtivar = selecionados.some((marca) => !ativa(marca));
    const podeInativar = selecionados.some((marca) => ativa(marca));
    const rotuloOrdem = ORDENS.find((item) => item.id === ordem.campo)?.label || "nome";
    const colunasVisiveis = COLUNAS.filter((coluna) => colunas.includes(coluna.id));

    useEffect(() => {
        setPagina(1);
    }, [busca, refino, aba, fabricante, periodo, ordem, porPagina]);

    function ordenar(campo) {
        setOrdem((atual) => ({
            campo,
            dir: atual.campo === campo ? -atual.dir : 1
        }));
    }

    function irLista(replace = true) {
        navigate({ pathname: "/marcas", hash: "list" }, { replace });
    }

    function limparFormulario() {
        setForm(FORM_VAZIO);
        setLogoArquivo(null);
        setLogoPreview("");
    }

    function abrirNovo() {
        limparFormulario();
        setModal({ modo: "editar" });
        setAberto(null);
        setMenuId("");
        navigate({ pathname: "/marcas", hash: "edit" });
    }

    function abrir(marca, modo) {
        setForm({ ...FORM_VAZIO, ...marca, ativo: ativa(marca) });
        setLogoArquivo(null);
        setLogoPreview(marca.logo || "");
        setModal({ modo, marca });
        setMenuId("");
        setAberto(null);
        if (modo !== "ver") {
            navigate({ pathname: "/marcas", hash: `edit/${marca.id}` }, { state: { modo } });
        }
    }

    function fecharModal() {
        setModal(null);
        limparFormulario();
        irLista();
    }

    function limparFiltros() {
        setBusca("");
        setRefino("");
        setFabricante("");
        setPeriodo(PERIODO_VAZIO);
        setRascunhoFabricante("");
        setRascunhoPeriodo(PERIODO_VAZIO);
        setSubFiltro("ordem");
        setAberto(null);
    }

    function abrirFiltros() {
        const abrindo = aberto !== "filtros";
        setRascunhoFabricante(fabricante);
        setRascunhoPeriodo(periodo);
        setRascunhoOrdem(ordem.campo);
        setRascunhoColunas(colunas);
        setSubFiltro(abrindo ? "ordem" : null);
        setAberto(abrindo ? "filtros" : null);
        setMenuId("");
    }

    useEffect(() => {
        const bruto = String(hash || "");
        const editar = bruto.match(/^#edit\/([^/?#]+)/);
        if (bruto === "#edit" || bruto === "#novo") {
            const atual = modalRef.current;
            if (atual && !atual.marca) {
                return;
            }
            limparFormulario();
            setModal({ modo: "editar" });
            return;
        }
        if (editar) {
            const id = editar[1];
            const marca = marcas.find((item) => String(item.id) === String(id));
            if (!marca) {
                if (!loading) {
                    setAviso("Marca não encontrada.");
                    irLista();
                }
                return;
            }
            const modo = "editar";
            const atual = modalRef.current;
            if (atual?.marca?.id === marca.id && atual?.modo === modo) {
                return;
            }
            setForm({ ...FORM_VAZIO, ...marca, ativo: ativa(marca) });
            setLogoArquivo(null);
            setLogoPreview(marca.logo || "");
            setModal({ modo, marca });
            return;
        }
        if (modalRef.current && modalRef.current.modo !== "ver") {
            setModal(null);
            limparFormulario();
        }
    }, [hash, marcas, loading, state, pathname]);

    function escolherLogo(arquivo) {
        if (!arquivo) {
            return;
        }
        if (!arquivo.type.startsWith("image/")) {
            setAviso("Selecione uma imagem JPG, PNG ou WEBP.");
            return;
        }
        setLogoArquivo(arquivo);
        setLogoPreview(URL.createObjectURL(arquivo));
    }

    async function salvar() {
        if (!form.nome.trim()) {
            setAviso("Informe o nome da marca.");
            return;
        }
        setSalvando(true);
        try {
            const quem = usuario?.nome || usuario?.usuario || "";
            const payload = {
                ...form,
                nome: form.nome.trim(),
                atualizadoPor: quem,
                criadoPor: form.criadoPor || quem
            };
            let salvo = modal?.marca;
            if (modal?.marca?.id) {
                salvo = await atualizarMarca(modal.marca.id, payload);
            } else {
                salvo = await salvarMarca(payload);
            }
            const id = salvo?.id || modal?.marca?.id;
            if (id && logoArquivo) {
                await enviarLogoMarca(id, logoArquivo);
            } else if (id && modal?.marca?.logo && !logoPreview) {
                await removerLogoMarca(id);
            }
            fecharModal();
            await carregar();
            setAviso("Marca salva.");
        } catch {
            setAviso("Não foi possível salvar a marca.");
        } finally {
            setSalvando(false);
        }
    }

    async function aplicarSituacao(ids, ativo) {
        if (!ids.length) {
            return;
        }
        setImportando(true);
        try {
            await Promise.all(ids.map((id) => {
                const marca = marcas.find((item) => item.id === id);
                return atualizarMarca(id, { ...marca, ativo });
            }));
            setMarcados([]);
            setAberto(null);
            await carregar(false);
            setAviso(ativo ? "Marcas ativadas." : "Marcas inativadas.");
        } catch {
            setAviso("Não foi possível atualizar as marcas.");
        } finally {
            setImportando(false);
        }
    }

    async function excluir(marca) {
        if (!window.confirm(`Excluir ${marca.nome}?`)) {
            return;
        }
        setMenuId("");
        try {
            await excluirMarca(marca.id);
            setMarcados((ids) => ids.filter((id) => id !== marca.id));
            await carregar(false);
            setAviso("Marca excluída.");
        } catch {
            setAviso("Não foi possível excluir a marca.");
        }
    }

    async function excluirSelecionados() {
        if (!selecionados.length) {
            return;
        }
        if (!window.confirm(`Excluir ${selecionados.length} marca(s)?`)) {
            return;
        }
        setImportando(true);
        try {
            await Promise.all(selecionados.map((marca) => excluirMarca(marca.id)));
            setMarcados([]);
            setAberto(null);
            await carregar(false);
            setAviso("Marcas excluídas.");
        } catch {
            setAviso("Não foi possível excluir as marcas.");
            await carregar(false);
        } finally {
            setImportando(false);
        }
    }

    function abrirIrPagina() {
        setNumeroPagina(String(paginaAtual));
        setIrPagina(true);
    }

    function confirmarPagina(evento) {
        evento.preventDefault();
        const numero = Number(numeroPagina);
        if (numero >= 1 && numero <= paginas) {
            setPagina(numero);
        }
        setIrPagina(false);
    }

    function verProdutos(marca) {
        setMenuId("");
        navigate(`${ROTAS.PRODUTOS}?marca=${encodeURIComponent(marca.nome || "")}&marcaId=${marca.id}`);
    }

    const leitura = modal?.modo === "ver";

    return (
        <div className="ctt-page ctt-loja mrc-page">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/contatos#/">Cadastros</Link>
                <span>›</span>
                <Link to={ROTAS.MARCAS} aria-current="page">Marcas</Link>
            </nav>

            <div className="ctt-hero">
                <div>
                    <h2>Marcas</h2>
                    <p className="ctt-sub">
                        {loading
                            ? "Carregando marcas do servidor..."
                            : "Cadastre e gerencie as marcas dos seus produtos."}
                    </p>
                    {aviso ? <p className={`ctt-sub ${aviso.includes("Não") ? "ctt-erro" : "ctt-ok"}`}>{aviso}</p> : null}
                </div>
                <div className="ctt-acoes">
                    <input
                        ref={arquivoRef}
                        type="file"
                        accept=".csv,.txt,.tsv"
                        hidden
                        onChange={(e) => {
                            importarArquivo(e.target.files?.[0]);
                            e.target.value = "";
                        }}
                    />
                    <div className="ctt-drop">
                        <button type="button" className="ctt-btn-incluir" onClick={abrirNovo}>
                            <Plus size={16} />
                            Incluir marca
                        </button>
                        <button
                            type="button"
                            className={`ctt-btn-incluir-mais${aberto === "mais" ? " is-on" : ""}`}
                            aria-label="Mais ações de cadastro"
                            onClick={() => setAberto(aberto === "mais" ? null : "mais")}
                        >
                            <ChevronDown size={16} />
                        </button>
                        {aberto === "mais" ? (
                            <div className="ctt-menu ctt-menu-mais">
                                <button type="button" onClick={() => { window.print(); setAberto(null); }}>
                                    <Printer size={15} />
                                    Imprimir
                                </button>
                                <button type="button" onClick={() => { exportarCsv(filtradas, qtdDe); setAberto(null); }}>
                                    <Download size={15} />
                                    Exportar marcas para planilha
                                </button>
                                <hr />
                                <button type="button" disabled={importando} onClick={() => aplicarImportacao(MARCAS_CATALOGO, "catálogo Tem de Tudo")}>
                                    <ClipboardList size={15} />
                                    {importando ? "Importando…" : `Importar catálogo Tem de Tudo (${MARCAS_CATALOGO.length})`}
                                </button>
                                <button type="button" disabled={importando} onClick={() => { arquivoRef.current?.click(); setAberto(null); }}>
                                    <FileSpreadsheet size={15} />
                                    Importar marcas de uma planilha
                                </button>
                                <button type="button" onClick={() => { baixarModeloCsv(); setAberto(null); }}>
                                    <Download size={15} />
                                    Baixar modelo CSV
                                </button>
                                <button type="button" onClick={() => { setColar(""); setAberto("colar"); }}>
                                    <Upload size={15} />
                                    Colar lista de nomes
                                </button>
                                <button type="button" onClick={() => setAberto("historico")}>
                                    <History size={15} />
                                    Histórico de importações
                                </button>
                                <button type="button" disabled={importando} onClick={buscarLogos}>
                                    <Globe size={15} />
                                    Buscar logos na internet
                                </button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="ctt-toolbar">
                <div className="ctt-busca-linha">
                    <label className="fer-search ctt-busca">
                        <input
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Escape") {
                                    setBusca("");
                                }
                            }}
                            placeholder={PLACEHOLDERS[refino] || PLACEHOLDERS[""]}
                            aria-label="Pesquisar marcas"
                            autoComplete="off"
                            spellCheck={false}
                        />
                        {busca ? (
                            <button type="button" className="ctt-busca-limpar" onClick={() => setBusca("")} aria-label="Limpar busca">
                                <X size={14} />
                            </button>
                        ) : null}
                        <Search size={16} />
                    </label>
                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`ctt-refinar${refino || aberto === "refino" ? " is-on" : ""}`}
                            aria-label="Refinar busca"
                            onClick={() => setAberto(aberto === "refino" ? null : "refino")}
                        >
                            <SlidersHorizontal size={16} />
                            <ChevronDown size={14} />
                        </button>
                        {aberto === "refino" ? (
                            <div className="ctt-menu ctt-menu-refino">
                                <p>Refinar Busca</p>
                                {REFINOS.map((opcao) => (
                                    <button
                                        key={opcao.id || "nao"}
                                        type="button"
                                        className={refino === opcao.id ? "is-sel" : ""}
                                        onClick={() => { setRefino(opcao.id); setAberto(null); }}
                                    >
                                        {opcao.label}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                    <div className="ctt-chips">
                        <div className="ctt-drop">
                            <button type="button" className="ctt-filtros-btn" onClick={abrirFiltros}>
                                <Filter size={16} />
                                Filtros
                            </button>
                            {aberto === "filtros" ? (
                                <div className="ctt-filtros-bg" onClick={() => setAberto(null)}>
                                    <div className="ctt-menu ctt-menu-form ctt-filtros-painel" onClick={(evento) => evento.stopPropagation()}>
                                        <header className="ctt-filtros-topo">
                                            <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                            <h3>Filtros</h3>
                                            <button type="button" className="ctt-filtros-fechar" onClick={() => setAberto(null)}>
                                                fechar
                                                <X size={14} />
                                            </button>
                                        </header>
                                        <div className="ctt-chips">
                                            <button
                                                type="button"
                                                className={`ctt-chip${subFiltro === "data" ? " is-on" : ""}`}
                                                onClick={() => setSubFiltro("data")}
                                            >
                                                <CalendarDays size={14} />
                                                por data do cadastro
                                            </button>
                                            <button
                                                type="button"
                                                className={`ctt-chip${subFiltro === "ordem" ? " is-on" : ""}`}
                                                onClick={() => setSubFiltro("ordem")}
                                            >
                                                <SlidersHorizontal size={14} />
                                                {rotuloOrdem}
                                            </button>
                                            <button
                                                type="button"
                                                className={`ctt-chip${subFiltro === "colunas" ? " is-on" : ""}`}
                                                onClick={() => setSubFiltro("colunas")}
                                            >
                                                <List size={14} />
                                                informações visíveis
                                            </button>
                                        </div>
                                        <div className="ctt-filtros-corpo">
                                            <div className="ctt-filtros-card">
                                                {subFiltro === "ordem" ? (
                                                    <>
                                                        <p className="ctt-filtros-titulo">Ordenar por</p>
                                                        <div className="ctt-pills">
                                                            {ORDENS.map((item) => (
                                                                <button
                                                                    key={item.id}
                                                                    type="button"
                                                                    className={rascunhoOrdem === item.id ? "is-on" : ""}
                                                                    onClick={() => setRascunhoOrdem(item.id)}
                                                                >
                                                                    {item.label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </>
                                                ) : null}
                                                {subFiltro === "data" ? (
                                                    <>
                                                        <p className="ctt-filtros-titulo">Período</p>
                                                        <div className="ctt-pills">
                                                            {[
                                                                ["sem", "sem filtro"],
                                                                ["dia", "dia"],
                                                                ["intervalo", "período"],
                                                                ["mes", "mês"]
                                                            ].map(([id, nome]) => (
                                                                <button
                                                                    key={id}
                                                                    type="button"
                                                                    className={rascunhoPeriodo.modo === id ? "is-on" : ""}
                                                                    onClick={() => setRascunhoPeriodo((atual) => ({ ...atual, modo: id }))}
                                                                >
                                                                    {nome}
                                                                </button>
                                                            ))}
                                                        </div>
                                                        {rascunhoPeriodo.modo === "dia" ? (
                                                            <label>
                                                                Data
                                                                <span className="ctt-campo-ico">
                                                                    <CalendarDays size={16} />
                                                                    <input
                                                                        type="date"
                                                                        value={rascunhoPeriodo.dia}
                                                                        onChange={(e) => setRascunhoPeriodo((atual) => ({ ...atual, dia: e.target.value }))}
                                                                    />
                                                                </span>
                                                            </label>
                                                        ) : null}
                                                        {rascunhoPeriodo.modo === "mes" ? (
                                                            <label>
                                                                Mês
                                                                <span className="ctt-campo-ico">
                                                                    <CalendarDays size={16} />
                                                                    <input
                                                                        type="month"
                                                                        value={rascunhoPeriodo.mes}
                                                                        onChange={(e) => setRascunhoPeriodo((atual) => ({ ...atual, mes: e.target.value }))}
                                                                    />
                                                                </span>
                                                            </label>
                                                        ) : null}
                                                        {rascunhoPeriodo.modo === "intervalo" ? (
                                                            <>
                                                                <label>
                                                                    Data inicial
                                                                    <span className="ctt-campo-ico">
                                                                        <CalendarDays size={16} />
                                                                        <input
                                                                            type="date"
                                                                            value={rascunhoPeriodo.de}
                                                                            onChange={(e) => setRascunhoPeriodo((atual) => ({ ...atual, de: e.target.value }))}
                                                                        />
                                                                    </span>
                                                                </label>
                                                                <label>
                                                                    Data final
                                                                    <span className="ctt-campo-ico">
                                                                        <CalendarDays size={16} />
                                                                        <input
                                                                            type="date"
                                                                            value={rascunhoPeriodo.ate}
                                                                            onChange={(e) => setRascunhoPeriodo((atual) => ({ ...atual, ate: e.target.value }))}
                                                                        />
                                                                    </span>
                                                                </label>
                                                            </>
                                                        ) : null}
                                                    </>
                                                ) : null}
                                                {subFiltro === "colunas" ? (
                                                    <div className="ctt-cols-painel is-no-filtro">
                                                        <div className="ctt-filtros-cabeca">
                                                            <span className="ctt-filtros-marca" aria-hidden="true"><Eye size={18} /></span>
                                                            <div>
                                                                <strong>Informações visíveis</strong>
                                                                <p>Selecione abaixo quais informações deseja que estejam visíveis na listagem de marcas.</p>
                                                            </div>
                                                        </div>
                                                        <div className="ctt-cols-grade">
                                                            <span>Colunas</span>
                                                            <span>Mostrar</span>
                                                        </div>
                                                        <ul>
                                                            {COLUNAS.map((coluna) => {
                                                                const ligada = rascunhoColunas.includes(coluna.id);
                                                                const Icone = coluna.icone;
                                                                return (
                                                                    <li key={coluna.id}>
                                                                        <span className="ctt-col-nome">
                                                                            <span className="ctt-col-ico" aria-hidden="true"><Icone size={15} /></span>
                                                                            {coluna.label}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            className={`ctt-switch${ligada ? " is-on" : ""}`}
                                                                            role="switch"
                                                                            aria-checked={ligada}
                                                                            aria-label={coluna.label}
                                                                            onClick={() => setRascunhoColunas((atual) => (
                                                                                ligada ? atual.filter((id) => id !== coluna.id) : [...atual, coluna.id]
                                                                            ))}
                                                                        >
                                                                            <i />
                                                                        </button>
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                        <div className="ctt-filtros-acoes">
                                                            <button
                                                                type="button"
                                                                className="ctt-aplicar"
                                                                onClick={() => {
                                                                    const next = ordenarColunas(rascunhoColunas);
                                                                    setColunas(next);
                                                                    localStorage.setItem(COLUNAS_KEY, JSON.stringify(next));
                                                                }}
                                                            >
                                                                <Check size={15} />
                                                                aplicar
                                                            </button>
                                                            <button type="button" className="ctt-filtros-cancelar" onClick={() => setRascunhoColunas(colunas)}>
                                                                cancelar
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </div>
                                            <div className="ctt-filtros-card">
                                                <div className="ctt-filtros-cabeca">
                                                    <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                                    <div>
                                                        <strong>Filtros de pesquisa</strong>
                                                        <p>Utilize os filtros ao lado para refinar a listagem de marcas.</p>
                                                    </div>
                                                </div>
                                                <label>
                                                    Fabricante
                                                    <span className="ctt-campo-ico">
                                                        <Factory size={16} />
                                                        <select
                                                            value={rascunhoFabricante}
                                                            onChange={(e) => setRascunhoFabricante(e.target.value)}
                                                        >
                                                            <option value="">Qualquer fabricante</option>
                                                            {fabricantes.map((nome) => (
                                                                <option key={nome} value={nome}>{nome}</option>
                                                            ))}
                                                        </select>
                                                    </span>
                                                </label>
                                                <div className="ctt-filtros-acoes">
                                                    <button
                                                        type="button"
                                                        className="ctt-aplicar"
                                                        onClick={() => {
                                                            setFabricante(rascunhoFabricante);
                                                            setPeriodo(rascunhoPeriodo);
                                                            setOrdem({ campo: rascunhoOrdem, dir: 1 });
                                                            setSubFiltro(null);
                                                            setAberto(null);
                                                        }}
                                                    >
                                                        <Filter size={14} />
                                                        Aplicar filtros
                                                    </button>
                                                    <button type="button" className="ctt-filtros-limpar" onClick={limparFiltros}>
                                                        <RotateCcw size={15} />
                                                        Limpar filtros
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                        {temFiltro ? (
                            <button type="button" className="ctt-limpar" onClick={limparFiltros}>
                                <Ban size={14} />
                                limpar filtros
                            </button>
                        ) : null}
                    </div>
                </div>

                <div className="ctt-tabs-linha">
                    <div className="ctt-tabs">
                        {ABAS.map((tab) => {
                            const Icone = tab.icon;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className={`ctt-card${aba === tab.id ? " is-active" : ""}`}
                                    style={{ "--card": tab.cor, "--card-bg": tab.fundo }}
                                    onClick={() => setAba(tab.id)}
                                >
                                    <span className="ctt-card-ico" aria-hidden="true">
                                        <Icone size={18} />
                                    </span>
                                    <span className="ctt-card-txt">
                                        <strong>{loading && !marcas.length ? "…" : qtdTab(contagens[tab.id])}</strong>
                                        <span>{tab.label}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="erp-table-scroll">
                {!visiveis.length && temFiltro ? (
                    <div className="ctt-vazio-filtros">
                        <h3>Nenhuma marca com esses filtros.</h3>
                        <p>Não encontramos marcas que atendam aos filtros selecionados.</p>
                        <button type="button" className="ctt-vazio-limpar" onClick={limparFiltros}>
                            <CircleX size={16} />
                            Limpar filtros
                        </button>
                    </div>
                ) : (
                    <table className="fer-table ctt-table">
                        <thead>
                            <tr>
                                <th className="ctt-check">
                                    <input
                                        type="checkbox"
                                        checked={visiveis.length > 0 && visiveis.every((marca) => marcados.includes(marca.id))}
                                        onChange={() => {
                                            const ids = visiveis.map((marca) => marca.id);
                                            const todos = ids.every((id) => marcados.includes(id));
                                            setMarcados(todos
                                                ? marcados.filter((id) => !ids.includes(id))
                                                : [...new Set([...marcados, ...ids])]);
                                        }}
                                        aria-label="Selecionar página"
                                    />
                                </th>
                                {colunasVisiveis.map((coluna) => (
                                    <th key={coluna.id}>
                                        {coluna.sort ? (
                                            <button type="button" className="ctt-th" onClick={() => ordenar(coluna.sort)}>
                                                {coluna.label} ↕
                                            </button>
                                        ) : coluna.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {loading && !marcas.length ? (
                                <tr>
                                    <td colSpan={1 + colunasVisiveis.length} className="ctt-vazio">
                                        <strong>Carregando marcas...</strong>
                                    </td>
                                </tr>
                            ) : visiveis.length ? visiveis.map((marca) => {
                                const cadastro = formatarQuando(instanteDe(marca, "cadastro"));
                                const atualizacao = formatarQuando(instanteDe(marca, "atualizacao"));
                                return (
                                    <tr
                                        key={marca.id}
                                        className={`ctt-linha${marcados.includes(marca.id) ? " is-sel" : ""}`}
                                        onClick={() => abrir(marca, "editar")}
                                    >
                                        <td className="ctt-check" onClick={(e) => e.stopPropagation()}>
                                            <input
                                                type="checkbox"
                                                checked={marcados.includes(marca.id)}
                                                onChange={() => setMarcados((ids) => (
                                                    ids.includes(marca.id) ? ids.filter((id) => id !== marca.id) : [...ids, marca.id]
                                                ))}
                                                aria-label={`Selecionar ${marca.nome}`}
                                            />
                                        </td>
                                        {colunasVisiveis.map((coluna) => {
                                            if (coluna.id === "nome") {
                                                return (
                                                    <td key={coluna.id} className="ctt-nome-cell" onClick={(e) => e.stopPropagation()}>
                                                        <div className="ctt-nome-linha">
                                                        <div className="ctt-row-menu">
                                                            <button
                                                                type="button"
                                                                onClick={() => setMenuId(menuId === String(marca.id) ? "" : String(marca.id))}
                                                                aria-label={`Ações de ${marca.nome}`}
                                                            >
                                                                <MoreVertical size={16} />
                                                            </button>
                                                            {menuId === String(marca.id) ? (
                                                                <div className="ctt-menu is-row" role="menu">
                                                                    <div className="ctt-menu-cab">
                                                                        <span className="ctt-menu-pontos" aria-hidden="true">
                                                                            <MoreHorizontal size={14} />
                                                                        </span>
                                                                        <strong title={marca.nome}>{marca.nome}</strong>
                                                                    </div>
                                                                    <div className="ctt-menu-grupo">
                                                                        <button type="button" role="menuitem" onClick={() => abrir(marca, "ver")}>
                                                                            <Eye size={16} />
                                                                            ver marca
                                                                        </button>
                                                                        <button type="button" role="menuitem" onClick={() => abrir(marca, "editar")}>
                                                                            <PenLine size={16} />
                                                                            editar marca
                                                                        </button>
                                                                        <button type="button" role="menuitem" onClick={() => verProdutos(marca)}>
                                                                            <Package size={16} />
                                                                            ver produtos
                                                                        </button>
                                                                    </div>
                                                                    <div className="ctt-menu-grupo">
                                                                        <hr />
                                                                        <button type="button" role="menuitem" onClick={() => excluir(marca)}>
                                                                            <Trash2 size={16} />
                                                                            excluir marca
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ) : null}
                                                        </div>
                                                        <button type="button" className="ctt-nome" onClick={() => abrir(marca, "editar")}>
                                                            {marca.logo ? (
                                                                <img src={urlMidia(marca.logo)} alt="" />
                                                            ) : (
                                                                <i aria-hidden="true">{String(marca.nome || "?").charAt(0)}</i>
                                                            )}
                                                            {marca.nome}
                                                        </button>
                                                        </div>
                                                    </td>
                                                );
                                            }
                                            if (coluna.id === "fabricante") {
                                                return <td key={coluna.id}>{marca.fabricante || "—"}</td>;
                                            }
                                            if (coluna.id === "produtos") {
                                                return (
                                                    <td key={coluna.id}>
                                                        <button type="button" className="mrc-qtd" onClick={(e) => { e.stopPropagation(); verProdutos(marca); }}>
                                                            {qtdDe(marca).toLocaleString("pt-BR")}
                                                        </button>
                                                    </td>
                                                );
                                            }
                                            if (coluna.id === "telefone") {
                                                const fone = marca.telefone;
                                                return (
                                                    <td key={coluna.id}>
                                                        {fone ? (
                                                            <a className="ctt-fone-num" href={`tel:${String(fone).replace(/\D/g, "")}`} onClick={(e) => e.stopPropagation()}>
                                                                <Phone size={14} />
                                                                {fone}
                                                            </a>
                                                        ) : "—"}
                                                    </td>
                                                );
                                            }
                                            if (coluna.id === "situacao") {
                                                return (
                                                    <td key={coluna.id}>
                                                        <span className={`ctt-sit ${ativa(marca) ? "is-on" : "is-off"}`}>
                                                            {ativa(marca) ? "Ativo" : "Inativo"}
                                                        </span>
                                                    </td>
                                                );
                                            }
                                            if (coluna.id === "cadastro") {
                                                return (
                                                    <td key={coluna.id}>
                                                        <span className="mrc-quando">
                                                            <span>{cadastro.data}</span>
                                                            {cadastro.hora ? <small>{cadastro.hora}</small> : null}
                                                            {marca.criadoPor ? <small>{marca.criadoPor}</small> : null}
                                                        </span>
                                                    </td>
                                                );
                                            }
                                            return (
                                                <td key={coluna.id}>
                                                    <span className="mrc-quando">
                                                        <span>{atualizacao.data}</span>
                                                        {atualizacao.hora ? <small>{atualizacao.hora}</small> : null}
                                                        {marca.atualizadoPor ? <small>{marca.atualizadoPor}</small> : null}
                                                    </span>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan={1 + colunasVisiveis.length} className="ctt-vazio">
                                        <strong>Nenhuma marca encontrada.</strong>
                                        <button type="button" className="ctt-btn-incluir" onClick={abrirNovo}>
                                            <Plus size={16} />
                                            Incluir marca
                                        </button>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {marcados.length && filtradas.length ? (
                <div className="ctt-lote">
                    <div className="ctt-lote-esq">
                        <span className="ctt-lote-qtd">
                            <ArrowUp size={16} />
                            <strong>{String(marcados.length).padStart(2, "0")}</strong>
                            <span>de {filtradas.length} Marcas</span>
                            <button
                                type="button"
                                className="ctt-lote-limpar"
                                aria-label="Limpar seleção"
                                onClick={() => { setMarcados([]); setAberto(null); }}
                            >
                                <X size={14} />
                            </button>
                        </span>
                        {podeAtivar ? (
                            <button
                                type="button"
                                className="ctt-lote-primario"
                                disabled={importando}
                                onClick={() => aplicarSituacao(selecionados.filter((marca) => !ativa(marca)).map((marca) => marca.id), true)}
                            >
                                <Check size={15} />
                                ativar marcas
                            </button>
                        ) : null}
                        {podeInativar ? (
                            <button
                                type="button"
                                className="ctt-lote-sec"
                                disabled={importando}
                                onClick={() => aplicarSituacao(selecionados.filter((marca) => ativa(marca)).map((marca) => marca.id), false)}
                            >
                                <X size={15} />
                                inativar marcas
                            </button>
                        ) : null}
                        <button
                            type="button"
                            className="ctt-lote-sec"
                            onClick={() => { exportarCsv(selecionados, qtdDe); setAberto(null); }}
                        >
                            <Download size={15} />
                            exportar planilha
                        </button>
                        <button type="button" className="ctt-lote-sec" disabled={importando} onClick={excluirSelecionados}>
                            <Trash2 size={15} />
                            excluir marca
                        </button>
                    </div>
                </div>
            ) : null}

            <div className="ctt-foot">
                <p>
                    Mostrando {filtradas.length ? inicio + 1 : 0} a {Math.min(inicio + visiveis.length, filtradas.length)} de {filtradas.length} marcas
                </p>
                <nav className="ctt-pag" aria-label="Páginas">
                    <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} aria-label="Anterior">
                        <ChevronLeft size={16} />
                    </button>
                    {faixas.map((item) => (
                        item.tipo === "reticencias" ? (
                            <button
                                key={item.id}
                                type="button"
                                className="ctt-pag-gap"
                                title="Navegar por página"
                                aria-label="Navegar por página"
                                onClick={abrirIrPagina}
                            >
                                …
                            </button>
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
                    <button type="button" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima">
                        <ChevronRight size={16} />
                    </button>
                </nav>
                <label className="erp-pager-size">
                    <select
                        value={porPagina}
                        onChange={(e) => setPorPagina(Number(e.target.value))}
                        aria-label="Itens por página"
                    >
                        {TAMANHOS.map((n) => (
                            <option key={n} value={n}>{n} por página</option>
                        ))}
                    </select>
                </label>
            </div>

            {irPagina ? (
                <div className="ctt-modal-bg ctt-ir-bg" onClick={() => setIrPagina(false)}>
                    <form className="ctt-modal ctt-ir-pagina" onClick={(e) => e.stopPropagation()} onSubmit={confirmarPagina}>
                        <h3>Navegação por página</h3>
                        <label>
                            Número da página
                            <input
                                type="number"
                                min={1}
                                max={paginas}
                                value={numeroPagina}
                                autoFocus
                                onChange={(e) => setNumeroPagina(e.target.value)}
                            />
                        </label>
                        <div className="ctt-menu-acoes">
                            <button type="submit" className="ctt-btn-incluir">confirmar</button>
                            <button type="button" className="ctt-ghost" onClick={() => setIrPagina(false)}>
                                cancelar
                            </button>
                        </div>
                    </form>
                </div>
            ) : null}

            {aberto === "colar" ? (
                <div className="pv-modal-bg" onClick={() => setAberto(null)}>
                    <div className="pv-modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Colar lista de marcas</h3>
                        <p className="ctt-sub">Um nome por linha, ou separado por ponto e vírgula.</p>
                        <label>
                            Nomes
                            <textarea
                                rows={10}
                                value={colar}
                                onChange={(e) => setColar(e.target.value)}
                                placeholder={"BIC\nTILIBRA\nFABER-CASTELL"}
                            />
                        </label>
                        <div className="ctt-menu-acoes">
                            <button
                                type="button"
                                className="ctt-btn-incluir mrc-incluir"
                                disabled={importando}
                                onClick={() => aplicarImportacao(nomesDeArquivoMarcas(colar), "lista colada")}
                            >
                                importar
                            </button>
                            <button type="button" className="mrc-acoes-cancelar" onClick={() => setAberto(null)}>cancelar</button>
                        </div>
                    </div>
                </div>
            ) : null}

            {aberto === "historico" ? (
                <div className="pv-modal-bg" onClick={() => setAberto(null)}>
                    <div className="pv-modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Histórico de importações</h3>
                        {historico.length === 0 ? (
                            <p className="ctt-sub">Nenhuma importação registrada neste navegador.</p>
                        ) : (
                            <ul className="mrc-hist">
                                {historico.map((item, i) => (
                                    <li key={`${item.quando}-${i}`}>
                                        <strong>{item.origem}</strong>
                                        <span>{new Date(item.quando).toLocaleString("pt-BR")} · {item.usuario || "—"}</span>
                                        <small>{item.novos} novas · {item.ignorados} já existiam</small>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div className="ctt-menu-acoes">
                            <button type="button" className="mrc-acoes-cancelar" onClick={() => setAberto(null)}>Fechar</button>
                        </div>
                    </div>
                </div>
            ) : null}

            {modal ? createPortal(
                <div className="pv-modal-bg mrc-modal-bg" onClick={fecharModal}>
                    <div className="mrc-modal" role="dialog" aria-modal="true" aria-labelledby="mrc-modal-titulo" onClick={(e) => e.stopPropagation()}>
                        <header className="mrc-modal-head">
                            <button type="button" className="mrc-voltar" onClick={fecharModal} aria-label="Voltar">
                                <ArrowLeft size={18} />
                            </button>
                            <span className="mrc-modal-ico" aria-hidden="true">
                                <Tags size={18} />
                            </span>
                            <h3 id="mrc-modal-titulo">{leitura ? "Ver marca" : modal.marca ? "Editar marca" : "Incluir marca"}</h3>
                            <button type="button" className="mrc-modal-x" onClick={fecharModal} aria-label="Fechar">
                                <X size={18} />
                            </button>
                        </header>

                        <div className="mrc-campo">
                            Logo da marca
                            <div className="mrc-logo-edit">
                                <label
                                    className={`mrc-logo-mini${leitura ? " is-off" : ""}`}
                                    onDragOver={(e) => {
                                        if (!leitura) {
                                            e.preventDefault();
                                        }
                                    }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        if (!leitura) {
                                            escolherLogo(e.dataTransfer.files?.[0]);
                                        }
                                    }}
                                >
                                    {logoPreview ? (
                                        <img src={urlMidia(logoPreview)} alt="Logo da marca" />
                                    ) : (
                                        <span>{String(form.nome || "?").charAt(0)}</span>
                                    )}
                                    <input
                                        ref={logoRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        hidden
                                        disabled={leitura}
                                        onChange={(e) => {
                                            escolherLogo(e.target.files?.[0]);
                                            e.target.value = "";
                                        }}
                                    />
                                </label>
                                {leitura ? null : (
                                    <button type="button" className="mrc-logo-btn" onClick={() => logoRef.current?.click()}>
                                        <Upload size={15} />
                                        Alterar imagem
                                    </button>
                                )}
                            </div>
                        </div>

                        <label className="mrc-campo">
                            Nome da marca *
                            <span>
                                <Tags size={16} />
                                <input
                                    value={form.nome}
                                    disabled={leitura}
                                    placeholder="Ex.: 3M, ACRILEX, Tilibra..."
                                    onChange={(e) => setForm((a) => ({ ...a, nome: e.target.value }))}
                                />
                            </span>
                        </label>
                        <label className="mrc-campo">
                            Fabricante
                            <span>
                                <Factory size={16} />
                                <input
                                    value={form.fabricante}
                                    disabled={leitura}
                                    placeholder="Pode ser diferente da marca"
                                    onChange={(e) => setForm((a) => ({ ...a, fabricante: e.target.value }))}
                                />
                            </span>
                        </label>
                        <label className="mrc-campo">
                            Descrição
                            <span className="mrc-area">
                                <ClipboardList size={16} />
                                <textarea
                                    rows={3}
                                    value={form.descricao}
                                    disabled={leitura}
                                    placeholder="Observações da marca"
                                    onChange={(e) => setForm((a) => ({ ...a, descricao: e.target.value }))}
                                />
                            </span>
                        </label>
                        <label className="mrc-campo">
                            Telefone
                            <span>
                                <Phone size={16} />
                                <input
                                    value={form.telefone}
                                    disabled={leitura}
                                    placeholder="(00) 00000-0000"
                                    onChange={(e) => setForm((a) => ({ ...a, telefone: e.target.value }))}
                                />
                            </span>
                        </label>
                        <label className="mrc-campo">
                            Situação
                            <span>
                                <CreditCard size={16} />
                                <select
                                    value={form.ativo ? "ativo" : "inativo"}
                                    disabled={leitura}
                                    onChange={(e) => setForm((a) => ({ ...a, ativo: e.target.value === "ativo" }))}
                                >
                                    <option value="ativo">Ativo</option>
                                    <option value="inativo">Inativo</option>
                                </select>
                                <ChevronDown size={16} className="mrc-select-seta" aria-hidden="true" />
                            </span>
                        </label>

                        {modal.marca ? (
                            <button type="button" className="mrc-vinculos" onClick={() => verProdutos(modal.marca)}>
                                <span className="mrc-vinculos-ico" aria-hidden="true">
                                    <Package size={18} />
                                </span>
                                <strong>Produtos vinculados</strong>
                                <span className="mrc-vinculos-qtd">
                                    {qtdDe(modal.marca).toLocaleString("pt-BR")} produtos
                                    <ChevronRight size={14} />
                                </span>
                            </button>
                        ) : null}

                        <div className="mrc-modal-foot">
                            <button type="button" className="mrc-acoes-cancelar" onClick={fecharModal}>
                                {leitura ? "Fechar" : "Cancelar"}
                            </button>
                            {leitura ? null : (
                                <button type="button" className="mrc-salvar" disabled={salvando} onClick={salvar}>
                                    <Save size={16} />
                                    {salvando ? "Salvando…" : "Salvar marca"}
                                </button>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            ) : null}
        </div>
    );
}
