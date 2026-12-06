import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
    ArrowRightLeft,
    ArrowUp,
    Ban,
    Boxes,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Copy,
    Download,
    Eye,
    Filter,
    MapPin,
    MapPinOff,
    MoreHorizontal,
    MoreVertical,
    Package,
    Printer,
    QrCode,
    Search,
    Tags,
    Warehouse,
    X
} from "lucide-react";

import ModalEstoqueLocal from "../../components/ModalEstoqueLocal";
import QrImagem from "../../components/QrImagem";
import { garantirCatalogoLoja, produtosLoja } from "../../constants/catalogoLoja";
import { UNIDADE_EVT, unidadeAtual } from "../../constants/empresas";
import ROTAS from "../../constants/rotas";
import { imprimirEtiquetasGondola } from "../../services/etiquetaGondola";
import { listarInventarios } from "../../services/inventario.service";
import {
    SEM_LOCAL_ROTULO,
    SEM_PRATELEIRA,
    definirPrateleiraNoDeposito,
    depositoDaUnidade,
    filtrarPorLocalizacao,
    imprimirProdutosLocalizacao,
    localizacaoDe,
    metricasCatalogo,
    montarVinculoPrateleiras,
    normPrateleira,
    origemDoEstoque,
    passaFiltroEstoque,
    prateleiraNoDeposito,
    quantidadeNoDeposito,
    totalEmTodosEstoques,
    resumirLocalizacoes,
    setorDaLocalizacao,
    situacaoEstoque
} from "../../services/localizacao";
import { listarLocaisEstoque } from "../../services/estoqueLocais";
import { listarMovimentacoes } from "../../services/movimentacao.service";
import { urlMidia } from "../../services/produtoMidia.service";
import { atualizarProduto, listarProdutos } from "../../services/produto.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/localizacao.css";

const TAMANHOS = [10, 20, 50, 100];

function qtd(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

function nomeExibicao(produto) {
    const bruto = String(produto?.nome || "").trim();
    return bruto.replace(/^\d+\s*[:.\-]\s*/, "").trim() || bruto || "—";
}

function codigoExibicao(produto) {
    const sku = String(produto?.sku || "").trim();
    const gtin = String(produto?.gtin || produto?.codigoBarras || "").trim();
    const id = String(produto?.id || "");
    if (sku && sku !== id && !/^\d{1,4}$/.test(sku)) {
        return sku;
    }
    return gtin || (sku && sku !== id ? sku : "") || sku || "—";
}

function visualProduto(produto) {
    const capa = produto.imagem || produto.fotos?.[0]?.url;
    if (capa) {
        return { bg: "#fce7f3", img: urlMidia(capa), emoji: "" };
    }
    const t = `${nomeExibicao(produto)} ${produto.grupo || ""}`.toUpperCase();
    if (/CADERN/.test(t)) {
        return { bg: "#fef3c7", emoji: "📒" };
    }
    if (/CANETA|MARCA.?TEXTO/.test(t)) {
        return { bg: "#dbeafe", emoji: "🖊️" };
    }
    if (/L[AÁ]PIS/.test(t)) {
        return { bg: "#fce7f3", emoji: "✏️" };
    }
    if (/TESOURA/.test(t)) {
        return { bg: "#ede9fe", emoji: "✂️" };
    }
    if (/COLA/.test(t)) {
        return { bg: "#dcfce7", emoji: "🧴" };
    }
    if (/POST.?IT|BLOCO/.test(t)) {
        return { bg: "#ffedd5", emoji: "🟨" };
    }
    const letras = nomeExibicao(produto).replace(/[^A-Za-zÀ-ÿ]/g, "");
    return { bg: "#fce7f3", emoji: (letras[0] || nomeExibicao(produto)[0] || "?").toUpperCase() };
}

function corCategoria(nome) {
    const n = String(nome || "").toUpperCase();
    if (n.includes("PAPEL")) {
        return "#ec4899";
    }
    if (n.includes("UTIL")) {
        return "#8b5cf6";
    }
    if (n.includes("BRINQ")) {
        return "#f59e0b";
    }
    if (n.includes("PRESENT")) {
        return "#14b8a6";
    }
    return "#f472b6";
}

function filtroDaUrl(params) {
    const valor = params.get("estoque");
    if (valor === "sem" || valor === "negativo" || valor === "disponivel") {
        return valor;
    }
    return params.get("comEstoque") === "1" ? "disponivel" : "todos";
}

function instanteDe(valor) {
    if (!valor) {
        return 0;
    }
    if (Array.isArray(valor) && valor.length >= 3) {
        const [ano, mes, dia, hora = 0, min = 0, seg = 0] = valor;
        const data = new Date(ano, mes - 1, dia, hora, min, seg);
        return Number.isNaN(data.getTime()) ? 0 : data.getTime();
    }
    const data = new Date(valor);
    return Number.isNaN(data.getTime()) ? 0 : data.getTime();
}

function fmtData(ms) {
    if (!ms) {
        return "—";
    }
    return new Date(ms).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function janelaPaginas(atual, total) {
    const tamanho = 5;
    let inicio = Math.max(1, atual - 2);
    let fim = Math.min(total, inicio + tamanho - 1);
    inicio = Math.max(1, fim - tamanho + 1);
    const nums = [];
    for (let n = inicio; n <= fim; n += 1) {
        nums.push(n);
    }
    return nums;
}

function qtdCard(valor) {
    const n = Math.round(Number(valor || 0));
    if (n < 10) {
        return String(n).padStart(2, "0");
    }
    return n.toLocaleString("pt-BR");
}

function csvCelula(valor) {
    return `"${String(valor ?? "").replace(/"/g, "\"\"")}"`;
}

function baixarCsv(nome, linhas) {
    const csv = linhas.map((row) => row.map(csvCelula).join(";")).join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = nome;
    link.click();
    URL.revokeObjectURL(link.href);
}

function produtosUnicos(grupos) {
    const mapa = new Map();
    for (const grupo of grupos) {
        for (const produto of grupo.itens || []) {
            mapa.set(String(produto.id), produto);
        }
    }
    return [...mapa.values()];
}

function tituloMovimento(grupo) {
    if (grupo.movimento && grupo.contagem) {
        return grupo.movimento >= grupo.contagem
            ? "Última movimentação de estoque"
            : `Contagem de inventário em ${fmtData(grupo.contagem)}. Movimentação em ${fmtData(grupo.movimento)}.`;
    }
    if (grupo.contagem) {
        return "Última contagem registrada no inventário";
    }
    if (grupo.movimento) {
        return "Última movimentação de estoque";
    }
    return "Sem movimentação nem contagem nesta prateleira";
}

function linkPrateleira(nome) {
    const url = new URL(ROTAS.LOCALIZACOES, window.location.origin);
    url.searchParams.set("localizacao", nome);
    return url.toString();
}

function imprimirQrPrateleira(nome) {
    const img = document.querySelector(".loc-qr-view img");
    if (!img?.src) {
        return;
    }
    const janela = window.open("", "_blank", "noopener,width=420,height=560");
    if (!janela) {
        return;
    }
    const titulo = String(nome).replace(/[&<>]/g, (caractere) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[caractere]));
    janela.document.write(`<!DOCTYPE html><html><head><title>${titulo}</title><style>body{font-family:sans-serif;text-align:center;padding:24px}h1{font-size:22px;margin:0 0 8px}p{color:#666;margin:0 0 16px}img{width:240px;height:240px}</style></head><body><p>Prateleira</p><h1>${titulo}</h1><img src="${img.src}" alt="QR Code" /></body></html>`);
    janela.document.close();
    janela.focus();
    setTimeout(() => janela.print(), 250);
}

function dataExibida(grupo) {
    return fmtData(Math.max(grupo.movimento || 0, grupo.contagem || 0));
}

export default function Localizacoes() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const [produtos, setProdutos] = useState([]);
    const [movPorProduto, setMovPorProduto] = useState(() => new Map());
    const [contagemPorLocal, setContagemPorLocal] = useState(() => new Map());
    const [carregando, setCarregando] = useState(true);
    const [aberta, setAberta] = useState(params.get("localizacao") || "");
    const [busca, setBusca] = useState("");
    const [texto, setTexto] = useState("");
    const [filtroEstoque, setFiltroEstoque] = useState(() => filtroDaUrl(params));
    const [setor, setSetor] = useState("");
    const [aviso, setAviso] = useState("");
    const [categoria, setCategoria] = useState("todas");
    const [ordem, setOrdem] = useState("nome");
    const [ordemLoc, setOrdemLoc] = useState("localizacao");
    const [dirLoc, setDirLoc] = useState("asc");
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(50);
    const [sel, setSel] = useState(() => new Set());
    const [menuId, setMenuId] = useState("");
    const [menuPos, setMenuPos] = useState(null);
    const [painel, setPainel] = useState("");
    const [rascunho, setRascunho] = useState({ estoque: "todos", setor: "", categoria: "todas" });
    const [modal, setModal] = useState(null);
    const [qrNome, setQrNome] = useState("");
    const [unidade, setUnidade] = useState(() => unidadeAtual());
    const [locais, setLocais] = useState([]);
    const [marcaLoc, setMarcaLoc] = useState(0);
    const [marcaSaldo, setMarcaSaldo] = useState(0);

    useEffect(() => {
        let vivo = true;
        listarLocaisEstoque().then((lista) => {
            if (vivo) {
                setLocais(lista);
            }
        }).catch(() => {});
        function aoTrocarUnidade() {
            setUnidade(unidadeAtual());
        }
        window.addEventListener(UNIDADE_EVT, aoTrocarUnidade);
        return () => {
            vivo = false;
            window.removeEventListener(UNIDADE_EVT, aoTrocarUnidade);
        };
    }, []);

    const deposito = useMemo(() => depositoDaUnidade(unidade, locais), [unidade, locais]);
    const vinculo = useMemo(() => montarVinculoPrateleiras(produtos), [produtos, marcaLoc]);
    const depositoDaPrateleira = useMemo(() => {
        const codigo = vinculo.donos[normPrateleira(aberta)] || "";
        if (!codigo) {
            return deposito;
        }
        return locais.find((item) => String(item.codigo || item.sigla || "").toUpperCase() === codigo)
            || { codigo, nome: codigo };
    }, [vinculo, aberta, locais, deposito]);
    const catalogo = useMemo(() => produtos.flatMap((produto) => {
        const aqui = prateleiraNoDeposito(produto, deposito.codigo, vinculo);
        const outras = Object.entries(vinculo.porProduto[String(produto.id)] || {})
            .filter(([codigo, nome]) => codigo !== deposito.codigo && normPrateleira(nome));
        if (!aqui && outras.length) {
            return [];
        }
        return [{
            ...produto,
            localizacao: aqui,
            estoqueMovel: aqui ? quantidadeNoDeposito(produto, deposito) : 0,
            estoque: quantidadeNoDeposito(produto, deposito)
        }];
    }), [produtos, deposito, vinculo, marcaSaldo]);

    useEffect(() => {
        let vivo = true;
        (async () => {
            try {
                await garantirCatalogoLoja();
            } catch {
                /* catálogo local */
            }
            let lista = [];
            try {
                lista = await listarProdutos();
            } catch {
                lista = [];
            }
            if (!Array.isArray(lista) || !lista.length) {
                lista = produtosLoja();
            }
            let movimentos = [];
            let inventarios = [];
            try {
                movimentos = await listarMovimentacoes();
            } catch {
                movimentos = [];
            }
            try {
                inventarios = await listarInventarios();
            } catch {
                inventarios = [];
            }
            if (!vivo) {
                return;
            }
            const porProduto = new Map();
            for (const mov of movimentos || []) {
                const id = String(mov.produtoId || "");
                const ms = instanteDe(mov.dataMovimento);
                if (!id || !ms || ms <= (porProduto.get(id) || 0)) {
                    continue;
                }
                porProduto.set(id, ms);
            }
            const porLocal = new Map();
            for (const inv of inventarios || []) {
                const chave = String(inv.localizacao || "").trim().toLowerCase();
                const ms = instanteDe(inv.dataInventario);
                if (!chave || !ms || ms <= (porLocal.get(chave) || 0)) {
                    continue;
                }
                porLocal.set(chave, ms);
            }
            setMovPorProduto(porProduto);
            setContagemPorLocal(porLocal);
            setProdutos(lista);
            setCarregando(false);
        })();
        return () => {
            vivo = false;
        };
    }, []);

    useEffect(() => {
        function fechar(ev) {
            const alvo = ev.target;
            if (!(alvo instanceof Element)) {
                return;
            }
            if (!alvo.closest(".ctt-drop, .ctt-filtros-bg")) {
                setPainel("");
            }
            if (!alvo.closest(".ctt-row-menu, .loc-menu-linha")) {
                setMenuId("");
                setMenuPos(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    useEffect(() => {
        if (!menuId) {
            return undefined;
        }
        const quadro = document.querySelector(".loc-page .erp-table-scroll");
        function fechar() {
            setMenuId("");
            setMenuPos(null);
        }
        quadro?.addEventListener("scroll", fechar, { passive: true });
        window.addEventListener("resize", fechar);
        return () => {
            quadro?.removeEventListener("scroll", fechar);
            window.removeEventListener("resize", fechar);
        };
    }, [menuId]);

    useEffect(() => {
        const next = new URLSearchParams();
        if (aberta.trim()) {
            next.set("localizacao", aberta.trim());
        }
        if (filtroEstoque && filtroEstoque !== "todos") {
            next.set("estoque", filtroEstoque);
        }
        setParams(next, { replace: true });
    }, [aberta, filtroEstoque, setParams]);

    const filtroChave = [aberta, busca, texto, filtroEstoque, setor, porPagina, ordem, ordemLoc, dirLoc].join("|");
    const [chaveLista, setChaveLista] = useState(filtroChave);
    if (chaveLista !== filtroChave) {
        setChaveLista(filtroChave);
        setPagina(1);
        setSel(new Set());
        setMenuId("");
        setMenuPos(null);
    }

    const metricas = useMemo(() => metricasCatalogo(catalogo), [catalogo]);

    const resumo = useMemo(() => resumirLocalizacoes(catalogo, filtroEstoque).map((grupo) => {
        let movimento = 0;
        for (const item of grupo.itens) {
            const ms = movPorProduto.get(String(item.id)) || 0;
            if (ms > movimento) {
                movimento = ms;
            }
        }
        return {
            ...grupo,
            movimento,
            contagem: contagemPorLocal.get(grupo.localizacao.toLowerCase()) || 0
        };
    }), [catalogo, filtroEstoque, movPorProduto, contagemPorLocal]);

    const setores = useMemo(() => {
        const mapa = new Map();
        for (const item of resumo) {
            const nome = setorDaLocalizacao(item.localizacao);
            mapa.set(nome, (mapa.get(nome) || 0) + 1);
        }
        return [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt"));
    }, [resumo]);

    const listaLocais = useMemo(() => {
        const q = busca.trim().toLowerCase();
        const dados = resumo.filter((item) => {
            if (setor && setorDaLocalizacao(item.localizacao) !== setor) {
                return false;
            }
            if (!q) {
                return true;
            }
            if (item.localizacao.toLowerCase().includes(q) || setorDaLocalizacao(item.localizacao).toLowerCase().includes(q)) {
                return true;
            }
            return item.itens.some((p) => [p.nome, p.sku, p.gtin, p.codigoBarras].join(" ").toLowerCase().includes(q));
        });
        const cmp = {
            localizacao: (a, b) => a.localizacao.localeCompare(b.localizacao, "pt", { numeric: true }),
            produtos: (a, b) => a.qtd - b.qtd,
            estoque: (a, b) => a.estoque - b.estoque,
            ocupacao: (a, b) => a.ocupacao - b.ocupacao,
            movimento: (a, b) => Math.max(a.movimento, a.contagem) - Math.max(b.movimento, b.contagem),
            status: (a, b) => a.status.nome.localeCompare(b.status.nome, "pt")
        }[ordemLoc] || ((a, b) => a.localizacao.localeCompare(b.localizacao, "pt", { numeric: true }));
        const fator = dirLoc === "desc" ? -1 : 1;
        return [...dados].sort((a, b) => {
            if (ordemLoc === "localizacao") {
                if (a.localizacao === SEM_LOCAL_ROTULO) {
                    return 1;
                }
                if (b.localizacao === SEM_LOCAL_ROTULO) {
                    return -1;
                }
            }
            return cmp(a, b) * fator;
        });
    }, [resumo, busca, setor, ordemLoc, dirLoc]);

    const filtrados = useMemo(() => {
        if (!aberta.trim()) {
            return [];
        }
        const chave = normPrateleira(aberta);
        const codigoDono = vinculo.donos[chave] || deposito.codigo;
        const localDono = locais.find((item) => String(item.codigo || item.sigla || "").toUpperCase() === codigoDono)
            || { codigo: codigoDono, nome: codigoDono };
        return produtos.flatMap((produto) => {
            if (normPrateleira(prateleiraNoDeposito(produto, codigoDono, vinculo)) !== chave) {
                return [];
            }
            const linha = {
                ...produto,
                localizacao: aberta,
                estoqueCadastro: Number(produto.estoque || 0),
                estoqueTotal: totalEmTodosEstoques(produto),
                estoqueMovel: quantidadeNoDeposito(produto, localDono),
                estoque: quantidadeNoDeposito(produto, deposito)
            };
            if (!passaFiltroEstoque(linha, filtroEstoque)) {
                return [];
            }
            return [linha];
        });
    }, [produtos, aberta, filtroEstoque, vinculo, deposito, locais, marcaSaldo]);

    const categorias = useMemo(() => {
        const nomes = [...new Set(filtrados.map((p) => p.grupo || p.categoria).filter(Boolean))];
        return nomes.sort((a, b) => a.localeCompare(b, "pt"));
    }, [filtrados]);

    const lista = useMemo(() => {
        const q = texto.trim().toLowerCase();
        const dados = filtrados.filter((p) => {
            if (categoria !== "todas" && String(p.grupo || p.categoria) !== categoria) {
                return false;
            }
            if (!q) {
                return true;
            }
            return [nomeExibicao(p), codigoExibicao(p), p.grupo, p.categoria, p.marca].join(" ").toLowerCase().includes(q);
        });
        const chave = {
            nome: (a, b) => nomeExibicao(a).localeCompare(nomeExibicao(b), "pt"),
            sku: (a, b) => String(codigoExibicao(a)).localeCompare(String(codigoExibicao(b)), "pt"),
            estoque: (a, b) => Number(b.estoque || 0) - Number(a.estoque || 0),
            localizacao: (a, b) => String(a.localizacao).localeCompare(String(b.localizacao), "pt", { numeric: true })
        }[ordem] || ((a, b) => nomeExibicao(a).localeCompare(nomeExibicao(b), "pt"));
        return [...dados].sort(chave);
    }, [filtrados, categoria, ordem, texto]);

    const modoLocais = !aberta.trim();
    const fonte = modoLocais ? listaLocais : lista;
    const paginas = Math.max(1, Math.ceil(fonte.length / porPagina));
    const paginaAtual = Math.min(pagina, paginas);
    const fatia = lista.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);
    const fatiaLocais = listaLocais.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);
    const gruposAlvo = modoLocais
        ? (sel.size ? listaLocais.filter((item) => sel.has(item.localizacao)) : listaLocais)
        : [];
    const imprimiveis = modoLocais
        ? produtosUnicos(gruposAlvo)
        : lista.filter((p) => !sel.size || sel.has(String(p.id)));
    const alvoUnico = aberta.trim() || (sel.size === 1 ? [...sel][0] : "");
    const sufixoEstoque = filtroEstoque && filtroEstoque !== "todos" ? `&estoque=${filtroEstoque}` : "";
    const queryProdutos = alvoUnico
        ? `${ROTAS.PRODUTOS}?localizacao=${encodeURIComponent(alvoUnico)}${sufixoEstoque}`
        : ROTAS.PRODUTOS;
    const queryInventario = alvoUnico
        ? `${ROTAS.INVENTARIO}?localizacao=${encodeURIComponent(alvoUnico)}${sufixoEstoque}`
        : ROTAS.INVENTARIO;
    const queryEstoque = alvoUnico
        ? `${ROTAS.ESTOQUE}?localizacao=${encodeURIComponent(alvoUnico)}${sufixoEstoque}`
        : ROTAS.ESTOQUE;

    function alternarOrdem(coluna) {
        if (ordemLoc === coluna) {
            setDirLoc((atual) => (atual === "asc" ? "desc" : "asc"));
            return;
        }
        setOrdemLoc(coluna);
        setDirLoc(coluna === "localizacao" || coluna === "status" ? "asc" : "desc");
    }

    function abrirLocal(codigo) {
        setAberta(codigo);
        setTexto("");
        setCategoria("todas");
        setPainel("");
    }

    function teclaBusca(evento) {
        if (evento.key !== "Enter" || !modoLocais) {
            return;
        }
        const q = busca.trim().toLowerCase();
        const exato = listaLocais.find((item) => item.localizacao.toLowerCase() === q);
        if (exato) {
            abrirLocal(exato.localizacao);
            return;
        }
        if (listaLocais.length === 1) {
            abrirLocal(listaLocais[0].localizacao);
        }
    }

    function toggleSel(id) {
        const chave = String(id);
        setSel((atual) => {
            const prox = new Set(atual);
            if (prox.has(chave)) {
                prox.delete(chave);
            } else {
                prox.add(chave);
            }
            return prox;
        });
    }

    function toggleTodosLocais() {
        if (fatiaLocais.length && fatiaLocais.every((item) => sel.has(item.localizacao))) {
            setSel(new Set());
            return;
        }
        setSel(new Set(fatiaLocais.map((item) => item.localizacao)));
    }

    function toggleTodos() {
        if (fatia.every((p) => sel.has(String(p.id)))) {
            setSel(new Set());
            return;
        }
        setSel(new Set(fatia.map((p) => String(p.id))));
    }

    function fecharMenuLinha() {
        setMenuId("");
        setMenuPos(null);
    }

    function abrirMenuLinha(evento, id) {
        evento.stopPropagation();
        if (menuId === id) {
            fecharMenuLinha();
            return;
        }
        const rect = evento.currentTarget.getBoundingClientRect();
        const largura = 320;
        const margem = 12;
        let left = rect.left;
        if (left + largura > window.innerWidth - margem) {
            left = Math.max(margem, window.innerWidth - largura - margem);
        }
        const abaixo = window.innerHeight - rect.bottom - margem;
        const acima = rect.top - margem;
        if (abaixo < 280 && acima > abaixo) {
            setMenuPos({
                left,
                bottom: window.innerHeight - rect.top + 6,
                maxHeight: Math.max(180, Math.min(420, acima - 6))
            });
        } else {
            setMenuPos({
                left,
                top: rect.bottom + 6,
                maxHeight: Math.max(180, Math.min(420, abaixo - 6))
            });
        }
        setMenuId(id);
    }

    function copiar(textoCopia) {
        navigator.clipboard?.writeText(textoCopia).then(() => setAviso("Copiado.")).catch(() => {});
        fecharMenuLinha();
        setPainel("");
    }

    function abrirEdicao(produto) {
        if (!produto?.id) {
            return;
        }
        navigate(`${ROTAS.PRODUTOS}?edit=${encodeURIComponent(produto.id)}`);
    }

    async function mudarPrateleira(alvo, nova) {
        const lista = (Array.isArray(alvo) ? alvo : [alvo]).filter(Boolean);
        const valor = String(nova || "").trim();
        let corrente = vinculo;
        const gravados = [];
        let avisoFinal = "";
        for (const produto of lista) {
            const resultado = definirPrateleiraNoDeposito(produto, deposito.codigo, valor, corrente);
            if (!resultado.ok) {
                setAviso(gravados.length ? `${gravados.length} atualizado(s). ${resultado.mensagem}` : resultado.mensagem);
                if (gravados.length) {
                    setMarcaLoc((atual) => atual + 1);
                }
                return;
            }
            corrente = { ...corrente, porProduto: resultado.porProduto };
            const mapa = resultado.porProduto?.[String(produto.id)] || {};
            const canonica = mapa[deposito.codigo] || Object.values(mapa).find((nome) => normPrateleira(nome)) || "";
            try {
                if (produto.id) {
                    await atualizarProduto(produto.id, {
                        ...produto,
                        estoque: produto.estoqueCadastro ?? produto.estoqueMovel ?? produto.estoque,
                        localizacao: canonica
                    });
                }
            } catch {
                /* vínculo do depósito já gravado */
            }
            gravados.push({ id: produto.id, localizacao: canonica });
            avisoFinal = resultado.mensagem;
        }
        setProdutos((atual) => atual.map((p) => {
            const feito = gravados.find((item) => String(item.id) === String(p.id));
            return feito ? { ...p, localizacao: feito.localizacao } : p;
        }));
        setMarcaLoc((atual) => atual + 1);
        setAviso(lista.length > 1 ? `${lista.length} produtos atualizados neste depósito.` : avisoFinal);
        setModal(null);
        setSel(new Set());
        fecharMenuLinha();
    }

    function abrirLote(modo) {
        const lista = imprimiveis;
        if (!lista.length) {
            return;
        }
        const nomes = [...new Set(lista.map((item) => prateleiraNoDeposito(item, deposito.codigo, vinculo)))];
        setModal({
            produto: lista[0],
            lote: lista,
            modo,
            prateleiraAtual: nomes.length === 1 ? nomes[0] : "",
            mistas: nomes.length > 1
        });
    }

    function exportarLocais(grupos) {
        const linhas = [["Localização", "Setor", "Produtos", "Estoque", "Ocupação %", "Última movimentação", "Status"]];
        for (const item of grupos) {
            linhas.push([
                item.localizacao,
                setorDaLocalizacao(item.localizacao),
                item.qtd,
                item.estoque,
                item.ocupacao,
                dataExibida(item),
                item.status.nome
            ]);
        }
        baixarCsv("localizacoes.csv", linhas);
        setPainel("");
        setAviso("Planilha de prateleiras gerada.");
    }

    function exportarProdutos(itens) {
        const linhas = [["SKU", "Produto", "Categoria", "Localização", "Estoque", "Mínimo", "Máximo", "Situação"]];
        for (const produto of itens) {
            const sit = situacaoEstoque(produto);
            linhas.push([
                codigoExibicao(produto),
                nomeExibicao(produto),
                produto.grupo || produto.categoria || "",
                localizacaoDe(produto) || SEM_LOCAL_ROTULO,
                produto.estoque ?? "",
                produto.estoqueMinimo ?? "",
                produto.estoqueMaximo ?? "",
                sit.nome
            ]);
        }
        baixarCsv(alvoUnico ? `produtos-${alvoUnico}.csv` : "produtos-localizacoes.csv", linhas);
        setPainel("");
        setAviso("Planilha de produtos gerada.");
    }

    function imprimirAlvo() {
        if (!imprimiveis.length) {
            return;
        }
        const umSo = modoLocais && new Set(imprimiveis.map((p) => localizacaoDe(p) || SEM_LOCAL_ROTULO)).size === 1;
        imprimirProdutosLocalizacao(imprimiveis, umSo ? (localizacaoDe(imprimiveis[0]) || aberta) : aberta);
        setPainel("");
    }

    const rotuloVazio = filtroEstoque === "disponivel"
        ? " com estoque disponível"
        : filtroEstoque === "sem"
            ? " sem estoque disponível"
            : filtroEstoque === "negativo"
                ? " com estoque negativo"
                : "";
    const temFiltro = Boolean(setor) || (filtroEstoque && filtroEstoque !== "todos") || Boolean((modoLocais ? busca : texto).trim());
    const valorBusca = modoLocais ? busca : texto;
    const titulo = aberta
        ? (aberta === SEM_LOCAL_ROTULO ? "Produtos sem prateleira" : `Prateleira ${aberta}`)
        : "Localizações";
    const itemMenuLocal = modoLocais ? listaLocais.find((item) => item.localizacao === menuId) : null;
    const itemMenuProduto = !modoLocais ? lista.find((p) => String(p.id) === menuId) : null;

    function limparFiltros() {
        setFiltroEstoque("todos");
        setSetor("");
        setBusca("");
        setTexto("");
        setPainel("");
    }

    function ordenarColuna(id, children) {
        const ativo = ordemLoc === id;
        return (
            <th>
                <button type="button" className="ctt-th" onClick={() => alternarOrdem(id)}>
                    {children}
                    <span className={ativo ? "is-on" : ""}>{ativo && dirLoc === "desc" ? "▾" : "▴"}</span>
                </button>
            </th>
        );
    }

    return (
        <div className="ctt-page ctt-loja loc-page">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <span>›</span>
                <Link to="/contatos#/">Cadastros</Link>
                <span>›</span>
                {aberta ? (
                    <Link to={ROTAS.LOCALIZACOES} onClick={(e) => { e.preventDefault(); setAberta(""); setBusca(""); }}>Localizações</Link>
                ) : (
                    <Link to={ROTAS.LOCALIZACOES} aria-current="page">Localizações</Link>
                )}
                {aberta ? (
                    <>
                        <span>›</span>
                        <span>{aberta}</span>
                    </>
                ) : null}
            </nav>

            <div className="ctt-hero">
                <div>
                    <h2>{titulo}</h2>
                    <p className="ctt-sub">
                        {carregando
                            ? "Carregando prateleiras do cadastro..."
                            : aberta
                                ? (depositoDaPrateleira.codigo === deposito.codigo
                                    ? `Estoque deste móvel no depósito ${deposito.nome}. Esta prateleira não se repete em outro lugar.`
                                    : `Esta prateleira é do depósito ${depositoDaPrateleira.nome}. O mesmo código não existe em ${deposito.nome}.`)
                                : `Prateleiras do depósito ${deposito.nome}. Cada prateleira pertence a um lugar só.`}
                    </p>
                    {aviso ? <p className="ctt-sub ctt-ok">{aviso}</p> : null}
                </div>
                <div className="ctt-acoes">
                    <div className="ctt-drop">
                        <button type="button" className="ctt-btn-incluir" disabled={!imprimiveis.length} onClick={imprimirAlvo}>
                            <Printer size={16} />
                            Imprimir lista
                        </button>
                        <button
                            type="button"
                            className={`ctt-btn-incluir-mais${painel === "mais" ? " is-on" : ""}`}
                            aria-label="Mais ações"
                            onClick={() => setPainel(painel === "mais" ? "" : "mais")}
                        >
                            <ChevronDown size={16} />
                        </button>
                        {painel === "mais" ? (
                            <div className="ctt-menu ctt-menu-mais">
                                <button type="button" disabled={!imprimiveis.length} onClick={imprimirAlvo}>
                                    <Printer size={15} />
                                    Imprimir lista / contagem
                                </button>
                                <button type="button" disabled={!imprimiveis.length} onClick={() => { imprimirEtiquetasGondola(imprimiveis); setPainel(""); }}>
                                    <Tags size={15} />
                                    Etiquetas de gôndola
                                </button>
                                <hr />
                                {modoLocais ? (
                                    <button type="button" onClick={() => exportarLocais(sel.size ? listaLocais.filter((item) => sel.has(item.localizacao)) : listaLocais)}>
                                        <Download size={15} />
                                        Exportar prateleiras para planilha
                                    </button>
                                ) : null}
                                <button type="button" disabled={!imprimiveis.length} onClick={() => exportarProdutos(imprimiveis)}>
                                    <Download size={15} />
                                    Exportar produtos para planilha
                                </button>
                                <hr />
                                <button type="button" onClick={() => { setPainel(""); navigate(queryProdutos); }}>
                                    <ClipboardList size={15} />
                                    Abrir no cadastro de produtos
                                </button>
                                <button type="button" onClick={() => { setPainel(""); navigate(queryInventario); }}>
                                    <Package size={15} />
                                    Contar no inventário
                                </button>
                                <button type="button" onClick={() => { setPainel(""); navigate(queryEstoque); }}>
                                    <Warehouse size={15} />
                                    Controle de estoque
                                </button>
                                <button type="button" onClick={() => { setPainel(""); navigate(ROTAS.AUDITORIA_ESTOQUE); }}>
                                    <Eye size={15} />
                                    Auditoria de estoque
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
                            value={valorBusca}
                            onChange={(e) => (modoLocais ? setBusca(e.target.value) : setTexto(e.target.value))}
                            onKeyDown={teclaBusca}
                            placeholder={modoLocais ? "Pesquise por prateleira, caixa, corredor ou setor" : "Pesquise por produto ou SKU nesta prateleira"}
                            aria-label="Pesquisar localizações"
                            autoComplete="off"
                            spellCheck={false}
                        />
                        {valorBusca ? (
                            <button type="button" className="ctt-busca-limpar" onClick={() => (modoLocais ? setBusca("") : setTexto(""))} aria-label="Limpar busca">
                                <X size={14} />
                            </button>
                        ) : null}
                        <Search size={16} />
                    </label>
                    <div className="ctt-drop">
                        <button
                            type="button"
                            className="ctt-filtros-btn"
                            onClick={() => {
                                if (painel === "filtros") {
                                    setPainel("");
                                    return;
                                }
                                setRascunho({ estoque: filtroEstoque, setor, categoria });
                                setPainel("filtros");
                            }}
                        >
                            <Filter size={16} />
                            Filtros
                        </button>
                        {painel === "filtros" ? (
                            <div className="ctt-filtros-bg" onClick={() => setPainel("")}>
                                <div className="ctt-menu ctt-menu-form ctt-filtros-painel loc-filtros" onClick={(evento) => evento.stopPropagation()}>
                                    <header className="ctt-filtros-topo">
                                        <span className="ctt-filtros-marca" aria-hidden="true"><Filter size={18} /></span>
                                        <h3>Filtros</h3>
                                        <button type="button" className="ctt-filtros-fechar" onClick={() => setPainel("")}>
                                            fechar
                                            <X size={14} />
                                        </button>
                                    </header>
                                    <div className="ctt-filtros-card">
                                        <p className="ctt-filtros-titulo">Situação do estoque</p>
                                        <div className="ctt-pills">
                                            {[
                                                ["todos", "Todos"],
                                                ["disponivel", "Com estoque"],
                                                ["sem", "Sem estoque"],
                                                ["negativo", "Estoque negativo"]
                                            ].map(([id, nome]) => (
                                                <button
                                                    key={id}
                                                    type="button"
                                                    className={rascunho.estoque === id ? "is-on" : ""}
                                                    onClick={() => setRascunho((atual) => ({ ...atual, estoque: id }))}
                                                >
                                                    {nome}
                                                </button>
                                            ))}
                                        </div>
                                        {modoLocais ? (
                                            <>
                                                <p className="ctt-filtros-titulo">Setor</p>
                                                <div className="ctt-pills">
                                                    <button type="button" className={!rascunho.setor ? "is-on" : ""} onClick={() => setRascunho((atual) => ({ ...atual, setor: "" }))}>
                                                        Todos
                                                    </button>
                                                    {setores.map(([nome, total]) => (
                                                        <button
                                                            key={nome}
                                                            type="button"
                                                            className={rascunho.setor === nome ? "is-on" : ""}
                                                            onClick={() => setRascunho((atual) => ({ ...atual, setor: nome }))}
                                                        >
                                                            {nome} ({total})
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <p className="ctt-filtros-titulo">Categoria</p>
                                                <div className="ctt-pills">
                                                    <button type="button" className={rascunho.categoria === "todas" ? "is-on" : ""} onClick={() => setRascunho((atual) => ({ ...atual, categoria: "todas" }))}>
                                                        Todas
                                                    </button>
                                                    {categorias.map((c) => (
                                                        <button
                                                            key={c}
                                                            type="button"
                                                            className={rascunho.categoria === c ? "is-on" : ""}
                                                            onClick={() => setRascunho((atual) => ({ ...atual, categoria: c }))}
                                                        >
                                                            {c}
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                        <div className="ctt-filtros-acoes">
                                            <button
                                                type="button"
                                                className="ctt-aplicar"
                                                onClick={() => {
                                                    setFiltroEstoque(rascunho.estoque);
                                                    setSetor(rascunho.setor);
                                                    setCategoria(rascunho.categoria);
                                                    setPainel("");
                                                }}
                                            >
                                                <Filter size={14} />
                                                Aplicar filtros
                                            </button>
                                            <button
                                                type="button"
                                                className="ctt-filtros-limpar"
                                                onClick={() => {
                                                    setRascunho({ estoque: "todos", setor: "", categoria: "todas" });
                                                    setFiltroEstoque("todos");
                                                    setSetor("");
                                                    setCategoria("todas");
                                                }}
                                            >
                                                <Ban size={14} />
                                                Limpar filtros
                                            </button>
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
                        <button
                            type="button"
                            className={`ctt-card${filtroEstoque === "todos" && !aberta && !setor ? " is-active" : ""}`}
                            style={{ "--card": "#ff2f92", "--card-bg": "#ffe4f2" }}
                            onClick={() => { setFiltroEstoque("todos"); setSetor(""); setBusca(""); setAberta(""); }}
                        >
                            <span className="ctt-card-ico" aria-hidden="true"><MapPin size={18} /></span>
                            <span className="ctt-card-txt">
                                <strong>{carregando && !produtos.length ? "…" : qtdCard(metricas.total)}</strong>
                                <span>Localizações</span>
                            </span>
                        </button>
                        <button
                            type="button"
                            className={`ctt-card${filtroEstoque === "disponivel" ? " is-active" : ""}`}
                            style={{ "--card": "#16a34a", "--card-bg": "#e5f8ec" }}
                            onClick={() => setFiltroEstoque(filtroEstoque === "disponivel" ? "todos" : "disponivel")}
                        >
                            <span className="ctt-card-ico" aria-hidden="true"><Boxes size={18} /></span>
                            <span className="ctt-card-txt">
                                <strong>{qtdCard(metricas.comEstoque)}</strong>
                                <span>Com estoque</span>
                            </span>
                        </button>
                        <button
                            type="button"
                            className={`ctt-card${aberta === SEM_LOCAL_ROTULO ? " is-active" : ""}`}
                            style={{ "--card": "#7c3aed", "--card-bg": "#efe6ff" }}
                            onClick={() => (metricas.sem ? abrirLocal(SEM_LOCAL_ROTULO) : setAberta(""))}
                        >
                            <span className="ctt-card-ico" aria-hidden="true"><Package size={18} /></span>
                            <span className="ctt-card-txt">
                                <strong>{qtdCard(metricas.sem)}</strong>
                                <span>Sem prateleira</span>
                            </span>
                        </button>
                        <button
                            type="button"
                            className={`ctt-card${modoLocais && ordemLoc === "estoque" ? " is-active" : ""}`}
                            style={{ "--card": "#f59e0b", "--card-bg": "#fff3d6" }}
                            onClick={() => { setAberta(""); alternarOrdem("estoque"); }}
                        >
                            <span className="ctt-card-ico" aria-hidden="true"><Warehouse size={18} /></span>
                            <span className="ctt-card-txt">
                                <strong>{qtdCard(metricas.estoque)}</strong>
                                <span>{deposito.nome || "Unidades"}</span>
                            </span>
                        </button>
                    </div>
            </div>

            <div className="erp-table-scroll">
                {!fonte.length && temFiltro ? (
                    <div className="ctt-vazio-filtros">
                        <h3>Nenhuma localização com esses filtros.</h3>
                        <p>Não encontramos prateleiras ou produtos que atendam à pesquisa.</p>
                        <button type="button" className="ctt-vazio-limpar" onClick={limparFiltros}>
                            <X size={16} />
                            Limpar filtros
                        </button>
                    </div>
                ) : (
                    <table className="fer-table ctt-table">
                        <thead>
                            {modoLocais ? (
                                <tr>
                                    <th className="ctt-check">
                                        <input
                                            type="checkbox"
                                            checked={fatiaLocais.length > 0 && fatiaLocais.every((item) => sel.has(item.localizacao))}
                                            onChange={toggleTodosLocais}
                                            aria-label="Selecionar página"
                                        />
                                    </th>
                                    {ordenarColuna("localizacao", "Localização")}
                                    {ordenarColuna("produtos", "Produtos")}
                                    {ordenarColuna("estoque", deposito.nome || "Depósito")}
                                    {ordenarColuna("ocupacao", "Ocupação")}
                                    {ordenarColuna("movimento", "Última movimentação")}
                                    {ordenarColuna("status", "Situação")}
                                </tr>
                            ) : (
                                <tr>
                                    <th className="ctt-check">
                                        <input
                                            type="checkbox"
                                            checked={fatia.length > 0 && fatia.every((p) => sel.has(String(p.id)))}
                                            onChange={toggleTodos}
                                            aria-label="Selecionar página"
                                        />
                                    </th>
                                    <th>Produto</th>
                                    <th>SKU</th>
                                    <th>Categoria</th>
                                    <th className="loc-qtd">Total em todos os estoques</th>
                                    <th className="loc-qtd">Estoque em {deposito.nome || "depósito"}</th>
                                    <th className="loc-qtd">Situação</th>
                                </tr>
                            )}
                        </thead>
                        <tbody>
                            {modoLocais && !fatiaLocais.length ? (
                                <tr>
                                    <td colSpan={7} className="ctt-vazio">
                                        {carregando ? <strong>Carregando localizações...</strong> : <strong>Nenhuma prateleira{rotuloVazio} no cadastro.</strong>}
                                    </td>
                                </tr>
                            ) : modoLocais ? fatiaLocais.map((item) => (
                                <tr
                                    key={item.localizacao}
                                    className={`ctt-linha${sel.has(item.localizacao) ? " is-sel" : ""}`}
                                    onClick={() => abrirLocal(item.localizacao)}
                                >
                                    <td className="ctt-check" onClick={(e) => e.stopPropagation()}>
                                        <input type="checkbox" checked={sel.has(item.localizacao)} onChange={() => toggleSel(item.localizacao)} aria-label={`Selecionar ${item.localizacao}`} />
                                    </td>
                                    <td className="ctt-nome-cell" onClick={(e) => e.stopPropagation()}>
                                        <div className="ctt-row-menu">
                                            <button
                                                type="button"
                                                title="Mais"
                                                aria-label={`Ações de ${item.localizacao}`}
                                                aria-expanded={menuId === item.localizacao}
                                                onClick={(evento) => abrirMenuLinha(evento, item.localizacao)}
                                            >
                                                <MoreVertical size={16} />
                                            </button>
                                        </div>
                                        <button type="button" className="ctt-nome" onClick={() => abrirLocal(item.localizacao)}>
                                            {item.localizacao}
                                        </button>
                                        <button
                                            type="button"
                                            className="loc-qr-btn"
                                            title="Ver QR Code"
                                            aria-label={`Ver QR Code de ${item.localizacao}`}
                                            onClick={() => setQrNome(item.localizacao)}
                                        >
                                            <QrCode size={16} />
                                        </button>
                                    </td>
                                    <td>{qtd(item.qtd)}</td>
                                    <td>{qtd(item.estoque)}</td>
                                    <td>
                                        <div className="loc-ocup" title="Estoque em relação ao máximo cadastrado.">
                                            <span className={`loc-ocup-bar is-${item.status.id}`}><i style={{ width: `${Math.max(0, Math.min(100, item.ocupacao))}%` }} /></span>
                                            <b>{item.ocupacao}%</b>
                                        </div>
                                    </td>
                                    <td className="ctt-quando" title={tituloMovimento(item)}>
                                        <span>{dataExibida(item)}</span>
                                    </td>
                                    <td>
                                        <span className={`loc-sit is-${item.status.id}`}>{item.status.nome}</span>
                                    </td>
                                </tr>
                            )) : !fatia.length ? (
                                <tr>
                                    <td colSpan={7} className="ctt-vazio">
                                        <strong>Nenhum produto nesta localização{rotuloVazio}.</strong>
                                    </td>
                                </tr>
                            ) : fatia.map((p) => {
                                const vis = visualProduto(p);
                                const sit = Number(p.estoque || 0) <= 0 && Number(p.estoqueTotal || 0) > 0
                                    ? { id: "outro", nome: "Em outro depósito" }
                                    : situacaoEstoque(p);
                                const cat = p.grupo || p.categoria || "—";
                                const sku = codigoExibicao(p);
                                const nome = nomeExibicao(p);
                                return (
                                    <tr key={p.id} className={`ctt-linha${sel.has(String(p.id)) ? " is-sel" : ""}`} onClick={() => abrirEdicao(p)}>
                                        <td className="ctt-check" onClick={(e) => e.stopPropagation()}>
                                            <input type="checkbox" checked={sel.has(String(p.id))} onChange={() => toggleSel(p.id)} aria-label={`Selecionar ${nome}`} />
                                        </td>
                                        <td className="ctt-nome-cell" onClick={(e) => e.stopPropagation()}>
                                            <div className="ctt-row-menu">
                                                <button
                                                    type="button"
                                                    title="Mais"
                                                    aria-label={`Ações de ${nome}`}
                                                    aria-expanded={menuId === String(p.id)}
                                                    onClick={(evento) => abrirMenuLinha(evento, String(p.id))}
                                                >
                                                    <MoreVertical size={16} />
                                                </button>
                                            </div>
                                            <button type="button" className="ctt-nome" onClick={() => abrirEdicao(p)}>
                                                <span className="loc-foto" style={{ background: vis.bg }}>
                                                    {vis.img ? <img src={vis.img} alt="" /> : vis.emoji}
                                                </span>
                                                {nome}
                                            </button>
                                        </td>
                                        <td>{sku}</td>
                                        <td>
                                            <span className="loc-cat" style={{ background: `${corCategoria(cat)}22`, color: corCategoria(cat) }}>{cat}</span>
                                        </td>
                                        <td className="loc-qtd">{qtd(p.estoqueTotal)}</td>
                                        <td className="loc-qtd">
                                            <div className="loc-deposito">
                                                <b>{qtd(p.estoque)}</b>
                                                {origemDoEstoque(p, deposito, locais) ? <small>{origemDoEstoque(p, deposito, locais)}</small> : null}
                                            </div>
                                        </td>
                                        <td className="loc-qtd">
                                            <span className={`loc-sit is-${sit.id}`}>{sit.nome}</span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {sel.size ? (
                <div className="ctt-lote">
                    <div className="ctt-lote-esq">
                        <span className="ctt-lote-qtd">
                            <ArrowUp size={16} />
                            <strong>{String(sel.size).padStart(2, "0")}</strong>
                            <span>de {fonte.length} {modoLocais ? "prateleiras" : "produtos"}</span>
                            <button type="button" className="ctt-lote-limpar" aria-label="Limpar seleção" onClick={() => setSel(new Set())}>
                                <X size={14} />
                            </button>
                        </span>
                        <button type="button" className="ctt-lote-primario" onClick={imprimirAlvo}>
                            <Printer size={15} />
                            imprimir lista
                        </button>
                        <button type="button" className="ctt-lote-sec" onClick={() => (modoLocais ? exportarLocais(listaLocais.filter((item) => sel.has(item.localizacao))) : exportarProdutos(imprimiveis))}>
                            <Download size={15} />
                            exportar
                        </button>
                        {!modoLocais && sel.size >= 1 ? (
                            <>
                                <button type="button" className="ctt-lote-sec" onClick={() => abrirLote("prateleira")}>
                                    <MapPinOff size={15} />
                                    trocar prateleira
                                </button>
                                <button type="button" className="ctt-lote-sec" onClick={() => abrirLote("loja")}>
                                    <ArrowRightLeft size={15} />
                                    transferir para outra loja
                                </button>
                            </>
                        ) : null}
                        {sel.size === 1 && modoLocais ? (
                            <button type="button" className="ctt-lote-sec" onClick={() => navigate(queryInventario)}>
                                <Package size={15} />
                                contar
                            </button>
                        ) : null}
                    </div>
                    <button type="button" className="ctt-lote-sec" onClick={() => copiar([...sel].join(", "))}>
                        <Copy size={15} />
                        copiar
                    </button>
                </div>
            ) : null}

            <div className="ctt-foot">
                <p>
                    Mostrando {fonte.length ? (paginaAtual - 1) * porPagina + 1 : 0} a {Math.min(paginaAtual * porPagina, fonte.length)} de {fonte.length} registros
                </p>
                <nav className="ctt-pag" aria-label="Páginas">
                    <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} aria-label="Anterior">
                        <ChevronLeft size={16} />
                    </button>
                    {janelaPaginas(paginaAtual, paginas).map((n) => (
                        <button type="button" key={n} className={n === paginaAtual ? "is-active" : ""} onClick={() => setPagina(n)}>
                            {String(n).padStart(2, "0")}
                        </button>
                    ))}
                    <button type="button" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima">
                        <ChevronRight size={16} />
                    </button>
                </nav>
                <label className="erp-pager-size">
                    <select value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))} aria-label="Itens por página">
                        {TAMANHOS.map((n) => (
                            <option key={n} value={n}>{n} por página</option>
                        ))}
                    </select>
                </label>
            </div>

            {menuPos && (itemMenuLocal || itemMenuProduto) ? createPortal(
                <div
                    className="ctt-menu is-row is-fixo loc-menu-linha"
                    role="menu"
                    style={{
                        top: menuPos.top,
                        bottom: menuPos.bottom,
                        left: menuPos.left,
                        maxHeight: menuPos.maxHeight
                    }}
                >
                    {itemMenuLocal ? (
                        <>
                            <div className="ctt-menu-cab">
                                <span className="ctt-menu-pontos" aria-hidden="true"><MoreHorizontal size={14} /></span>
                                <strong>{itemMenuLocal.localizacao}</strong>
                            </div>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); abrirLocal(itemMenuLocal.localizacao); }}>
                                <Eye size={16} /> Ver produtos
                            </button>
                            <button type="button" role="menuitem" onClick={() => copiar(itemMenuLocal.localizacao)}>
                                <Copy size={16} /> Copiar código
                            </button>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); setQrNome(itemMenuLocal.localizacao); }}>
                                <QrCode size={16} /> Ver QR Code
                            </button>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); imprimirProdutosLocalizacao(itemMenuLocal.itens, itemMenuLocal.localizacao); }}>
                                <Printer size={16} /> Imprimir contagem
                            </button>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.PRODUTOS}?localizacao=${encodeURIComponent(itemMenuLocal.localizacao)}`); }}>
                                <ClipboardList size={16} /> Abrir no cadastro
                            </button>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.INVENTARIO}?localizacao=${encodeURIComponent(itemMenuLocal.localizacao)}`); }}>
                                <Package size={16} /> Contar no inventário
                            </button>
                        </>
                    ) : null}
                    {itemMenuProduto ? (
                        <>
                            <div className="ctt-menu-cab">
                                <span className="ctt-menu-pontos" aria-hidden="true"><MoreHorizontal size={14} /></span>
                                <strong title={nomeExibicao(itemMenuProduto)}>{nomeExibicao(itemMenuProduto)}</strong>
                            </div>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); setModal({ produto: itemMenuProduto, modo: "ver" }); }}>
                                <Eye size={16} /> Ver estoque por loja
                            </button>
                            <button type="button" role="menuitem" onClick={() => copiar(codigoExibicao(itemMenuProduto) !== "—" ? codigoExibicao(itemMenuProduto) : nomeExibicao(itemMenuProduto))}>
                                <Copy size={16} /> Copiar SKU
                            </button>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); setModal({ produto: itemMenuProduto, modo: "prateleira" }); }}>
                                <MapPinOff size={16} /> Trocar prateleira
                            </button>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); setModal({ produto: itemMenuProduto, modo: "loja" }); }}>
                                <ArrowRightLeft size={16} /> Transferir para outra loja
                            </button>
                            <button type="button" role="menuitem" onClick={() => { fecharMenuLinha(); navigate(`${ROTAS.ESTOQUE}?localizacao=${encodeURIComponent(itemMenuProduto.localizacao)}`); }}>
                                <Warehouse size={16} /> Movimentar no estoque
                            </button>
                        </>
                    ) : null}
                </div>,
                document.body
            ) : null}

            {qrNome ? (
                <div className="loc-modal-overlay" onClick={() => setQrNome("")}>
                    <div className="loc-modal loc-qr-view" onClick={(evento) => evento.stopPropagation()} role="dialog" aria-modal="true" aria-label={`QR Code de ${qrNome}`}>
                        <header>
                            <div>
                                <span>QR CODE</span>
                                <h3>{qrNome}</h3>
                                <p>Aponte a câmera para abrir esta prateleira.</p>
                            </div>
                            <button type="button" onClick={() => setQrNome("")} aria-label="Fechar">
                                <X size={16} />
                            </button>
                        </header>
                        <div className="loc-qr-corpo">
                            <QrImagem valor={linkPrateleira(qrNome)} tamanho={220} alt={`QR Code de ${qrNome}`} />
                            <code>{qrNome}</code>
                            <div className="loc-modal-acoes">
                                <button type="button" className="loc-btn" onClick={() => copiar(linkPrateleira(qrNome))}>
                                    <Copy size={15} /> Copiar link
                                </button>
                                <button type="button" className="loc-btn-pri" onClick={() => imprimirQrPrateleira(qrNome)}>
                                    <Printer size={15} /> Imprimir
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            {modal?.produto ? (
                <ModalEstoqueLocal
                    produto={modal.produto}
                    lote={modal.lote || []}
                    prateleirasMistas={Boolean(modal.mistas)}
                    modo={modal.modo}
                    prateleiraAtual={modal.lote?.length > 1 ? (modal.prateleiraAtual || "") : prateleiraNoDeposito(modal.produto, deposito.codigo, vinculo)}
                    produtos={produtos}
                    vinculo={vinculo}
                    deposito={deposito}
                    onFechar={() => setModal(null)}
                    onPrateleira={(nova) => mudarPrateleira(modal.lote?.length ? modal.lote : modal.produto, nova)}
                    onAviso={setAviso}
                    onTransferiu={() => setMarcaSaldo((marca) => marca + 1)}
                />
            ) : null}
        </div>
    );
}
