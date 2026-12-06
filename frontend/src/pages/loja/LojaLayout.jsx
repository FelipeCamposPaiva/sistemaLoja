import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    Bookmark,
    BookOpen,
    Building2,
    ChevronDown,
    Coffee,
    LayoutGrid,
    Store,
    ClipboardList,
    CreditCard,
    Gift,
    Headset,
    Heart,
    Home,
    Mail,
    Menu,
    MessageCircle,
    Palette,
    Phone,
    Printer,
    Scissors,
    Search,
    Shield,
    ShoppingBag,
    ShoppingBasket,
    ShoppingCart,
    Sparkles,
    Star,
    Tag,
    Ticket,
    Truck,
    UserRound,
    X
} from "lucide-react";
import { FaFacebook, FaInstagram, FaPinterest, FaSkype, FaWhatsapp, FaYoutube } from "react-icons/fa";
import { FaTiktok, FaXTwitter } from "react-icons/fa6";

import { garantirCatalogoLoja } from "../../constants/catalogoLoja";
import { ouvirPrecos } from "../../constants/precoPromocional";
import {
    catalogoVitrine,
    clienteLojaAtual,
    addCarrinho,
    alertaFreteCarrinho,
    brl,
    contatosLoja,
    foneWa,
    hrefContato,
    enviosDoRodape,
    gruposVisiveis,
    hrefRede,
    lerCarrinho,
    lerDesejos,
    lerLoja,
    qtdCarrinho,
    RASTREIO_SITES,
    resumoCarrinho,
    rotuloDesconto,
    setQtdCarrinho,
    sugestaoCarrinho,
    totalCarrinho,
    urlProduto,
    visualProdutoLoja,
    arvoreMenu,
    produtosMenuCategoria
} from "../../constants/loja";
import useAuth from "../../hooks/useAuth.jsx";
import { separarBlog } from "../../constants/blogLoja";
import { FormularioFale } from "./LojaFale";
import { FacebookBox, FeedInstagram } from "./LojaInstagram";
import { PopupNewsletter } from "./LojaNewsletter";
import { BotaoBaixou } from "./LojaPromocoes";
import LogoMarca from "./LogoMarca";

import "../../styles/pages/loja.css";

const FAIXA_ITENS = [
    { id: "frete", texto: "Frete Econômico para todo o Brasil", Icon: Truck },
    { id: "parcela", texto: "Parcele em até 12x no cartão", Icon: CreditCard },
    { id: "cupom", texto: "Cupom PRIMEIRACOMPRA", Icon: Ticket },
    { id: "seguro", texto: "Compra Garantida", Icon: Shield },
    { id: "producao", texto: "Produção Própria", Icon: Printer }
];

function FaixaLoja() {
    const grupo = [...FAIXA_ITENS, ...FAIXA_ITENS, ...FAIXA_ITENS];
    return (
        <div className="lj-faixa" aria-label="Vantagens da loja">
            <div className="lj-faixa-trilho">
                {[0, 1].map((copia) => (
                    <div className="lj-faixa-grupo" key={copia} aria-hidden={copia === 1}>
                        {grupo.map((item, indice) => {
                            const Icon = item.Icon;
                            return (
                                <span key={`${copia}-${item.id}-${indice}`}>
                                    <Icon size={16} />
                                    {item.texto}
                                </span>
                            );
                        })}
                    </div>
                ))}
            </div>
        </div>
    );
}

function rotuloGrupo(nome) {
    return String(nome || "")
        .toLocaleLowerCase("pt-BR")
        .replace(/(^|[\s/-])(\p{L})/gu, (tudo, sep, letra) => `${sep}${letra.toLocaleUpperCase("pt-BR")}`);
}

function IconeCategoria({ nome, size = 16 }) {
    const n = String(nome || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const Icon = n.includes("instituc") ? Building2
        : n.includes("marca") ? Tag
        : n.includes("caneca") || n.includes("copo") || n.includes("xicara") ? Coffee
        : n.includes("namor") || n.includes("amor") ? Heart
        : n.includes("azule") ? LayoutGrid
        : n.includes("papel") ? BookOpen
        : n.includes("artesan") ? Palette
        : n.includes("aviament") ? Scissors
        : n.includes("personal") ? Sparkles
        : n.includes("present") || n.includes("acessor") ? Gift
        : Store;
    return <Icon size={size} strokeWidth={2.25} />;
}

function IconeCarrinho({ tipo, size = 22 }) {
    const codigo = String(tipo || "4");
    const Icon = codigo === "1" ? ShoppingCart : codigo === "3" ? ShoppingBasket : ShoppingBag;
    return <Icon size={size} />;
}

function IconeDesejo({ tipo, size = 22, fill = "none" }) {
    const codigo = String(tipo || "1");
    const Icon = codigo === "2" ? Star : codigo === "3" ? Bookmark : codigo === "4" ? Gift : Heart;
    return <Icon size={size} fill={fill} />;
}

const BARRA_ATALHOS = {
    "01": { nome: "Início", Icon: Home, acao: "inicio" },
    "02": { nome: "Atendimento", Icon: Headset, acao: "atendimento" },
    "03": { nome: "Whatsapp", Icon: FaWhatsapp, acao: "whatsapp" },
    "04": { nome: "Conta", Icon: UserRound, acao: "conta" },
    "05": { nome: "Pedidos", Icon: ClipboardList, acao: "pedidos" },
    "06": { nome: "Desejos", Icon: Heart, acao: "desejos" },
    "07": { nome: "Busca", Icon: Search, acao: "busca" },
    "08": { nome: "Ofertas", Icon: Tag, acao: "ofertas" },
    "09": { nome: "Menu", Icon: Menu, acao: "menu" },
    "10": { nome: "Carrinho", Icon: ShoppingBag, acao: "carrinho" },
    "11": { nome: "Blog", Icon: BookOpen, acao: "blog" },
    "12": { nome: "Instagram", Icon: FaInstagram, acao: "instagram" }
};

const NOMES_VENDA = {
    f: ["Ana", "Maria", "Juliana", "Camila", "Fernanda", "Beatriz", "Larissa", "Patrícia"],
    m: ["Pedro", "Lucas", "Gabriel", "Rafael", "Bruno", "Felipe", "Diego", "André"]
};

export default function LojaLayout() {
    const navigate = useNavigate();
    const location = useLocation();
    const { autenticado } = useAuth();
    const [cfg, setCfg] = useState(lerLoja);
    const [qtd, setQtd] = useState(() => qtdCarrinho());
    const [total, setTotal] = useState(() => totalCarrinho());
    const [desejos, setDesejos] = useState(() => lerDesejos().length);
    const [cliente, setCliente] = useState(clienteLojaAtual);
    const [busca, setBusca] = useState("");
    const buscaRef = useRef(null);
    const [rastreioAberto, setRastreioAberto] = useState(false);
    const [codigoRastreio, setCodigoRastreio] = useState("");
    const [avisoVenda, setAvisoVenda] = useState(null);
    const [menuAberto, setMenuAberto] = useState(false);
    const [catsAberto, setCatsAberto] = useState(false);
    const [painel, setPainel] = useState(null);
    const [submenu, setSubmenu] = useState("");
    const [sCartAberto, setSCartAberto] = useState(false);
    const [itensCart, setItensCart] = useState(lerCarrinho);
    const [pronto, setPronto] = useState(false);
    const [revisao, setRevisao] = useState(0);

    useEffect(() => {
        document.body.classList.add("is-loja-publica");
        document.title = cfg.gerais.tituloSite || "Tem de Tudo";
        garantirCatalogoLoja().finally(() => setPronto(true));
        function syncCfg() {
            setCfg(lerLoja());
        }
        function syncCart() {
            const itens = lerCarrinho();
            setItensCart(itens);
            setQtd(qtdCarrinho(itens));
            setTotal(totalCarrinho(itens));
        }
        function abrirLateral() {
            if (lerLoja().tema?.carrinhoLateral !== false) {
                setSCartAberto(true);
            }
        }
        function syncCli() {
            setCliente(clienteLojaAtual());
        }
        function syncDesejos() {
            setDesejos(lerDesejos().length);
        }
        window.addEventListener("erp-loja-cfg", syncCfg);
        window.addEventListener("erp-loja-carrinho", syncCart);
        window.addEventListener("erp-loja-scart", abrirLateral);
        window.addEventListener("erp-loja-cliente", syncCli);
        window.addEventListener("erp-loja-desejos", syncDesejos);
        window.addEventListener("storage", syncCfg);
        const pararPrecos = ouvirPrecos(() => setRevisao((n) => n + 1));
        return () => {
            document.body.classList.remove("is-loja-publica");
            document.title = "ERP Tem de Tudo";
            window.removeEventListener("erp-loja-cfg", syncCfg);
            window.removeEventListener("erp-loja-carrinho", syncCart);
            window.removeEventListener("erp-loja-scart", abrirLateral);
            window.removeEventListener("erp-loja-cliente", syncCli);
            window.removeEventListener("erp-loja-desejos", syncDesejos);
            window.removeEventListener("storage", syncCfg);
            pararPrecos();
        };
    }, [cfg.gerais.tituloSite]);

    useEffect(() => {
        const fav = document.querySelector("link[rel='icon']");
        if (!fav) {
            return undefined;
        }
        const original = fav.getAttribute("href") || "/favicon.svg";
        fav.href = cfg.logo?.icone || "/favicon.svg";
        return () => {
            fav.href = original;
        };
    }, [cfg.logo?.icone]);

    useEffect(() => {
        const meta = document.querySelector("meta[name='theme-color']");
        if (!meta) {
            return undefined;
        }
        const original = meta.getAttribute("content") || "#ff2f92";
        meta.setAttribute("content", cfg.visual.corIcone || "#8632c1");
        return () => meta.setAttribute("content", original);
    }, [cfg.visual.corIcone]);

    useEffect(() => {
        const fonte = cfg.visual.fonte || "Anek Latin";
        const id = "lj-fonte-google";
        let link = document.getElementById(id);
        if (!link) {
            link = document.createElement("link");
            link.id = id;
            link.rel = "stylesheet";
            document.head.appendChild(link);
        }
        const familia = encodeURIComponent(fonte).replace(/%20/g, "+");
        link.href = `https://fonts.googleapis.com/css2?family=${familia}:wght@400;500;600;700;800&family=Baloo+2:wght@700;800&display=swap`;
    }, [cfg.visual.fonte]);

    useEffect(() => {
        if (cfg.tema?.notificacao === false) {
            return undefined;
        }
        function sortear() {
            const produtos = catalogoVitrine()
                .filter((produto) => /notifica/i.test(`${produto.grupo || ""} ${produto.categoria || ""}`))
                .slice(0, 25);
            if (!produtos.length) {
                return;
            }
            const produto = produtos[Math.floor(Math.random() * produtos.length)];
            const mulher = Math.random() < (Number(cfg.tema?.notificacaoD) >= 3 ? 0.25 : 0.5);
            const lista = mulher ? NOMES_VENDA.f : NOMES_VENDA.m;
            const nome = lista[Math.floor(Math.random() * lista.length)];
            const minutos = [1, 2, 3, 5, 8][Math.floor(Math.random() * 5)];
            setAvisoVenda({ nome, produto, minutos });
            window.setTimeout(() => setAvisoVenda((atual) => (atual?.produto?.id === produto.id ? null : atual)), 6500);
        }
        const primeiro = window.setTimeout(sortear, 8000);
        const loop = window.setInterval(sortear, 24000);
        return () => {
            window.clearTimeout(primeiro);
            window.clearInterval(loop);
        };
    }, [cfg.tema?.notificacao, cfg.tema?.notificacaoD, pronto]);

    useEffect(() => {
        setMenuAberto(false);
        setCatsAberto(false);
        setPainel(null);
        setSCartAberto(false);
        window.scrollTo(0, 0);
    }, [location.pathname]);

    const grupos = useMemo(() => gruposVisiveis(), [pronto]);
    const menuCfg = cfg.menu || {};
    const arvore = useMemo(() => arvoreMenu(), [pronto]);
    const menuCats = arvore.slice(0, Math.max(1, Number(menuCfg.quantidade) || 4));
    const paginasMenu = (menuCfg.paginas || []).filter((pagina) => pagina?.nome && pagina?.link).slice(0, 3);
    const resumoLateral = resumoCarrinho(itensCart, cfg);
    const sugestao = useMemo(() => (sCartAberto ? sugestaoCarrinho(itensCart) : null), [sCartAberto, itensCart]);
    const freteLateral = alertaFreteCarrinho(itensCart, cfg);
    const wps = contatosLoja(cfg, "whatsapp");
    const tels = contatosLoja(cfg, "telefone");
    const emails = contatosLoja(cfg, "email");
    const skypes = contatosLoja(cfg, "skype");
    const t = cfg.textos || {};
    const suporteModelo = Number(cfg.tema?.suporte || 2);
    const suporteEsquerda = (cfg.tema?.suporteLado || "esquerdo") !== "direito";
    const faleAtivo = cfg.tema?.fale !== false;
    const desejosAtivo = cfg.tema?.desejos !== false;
    const rastreioModo = Number(cfg.tema?.rastreio || 1);
    const rastreioUrl = RASTREIO_SITES[rastreioModo] || "";
    const barraItens = (cfg.tema?.barraMobile === false ? [] : (cfg.tema?.barraItens || ["01", "02", "04", "05", "07"]))
        .map((codigo) => BARRA_ATALHOS[codigo])
        .filter((item) => {
            if (!item) {
                return false;
            }
            if (item.acao === "desejos" && !desejosAtivo) {
                return false;
            }
            if (item.acao === "blog" && cfg.blog?.ativo === false) {
                return false;
            }
            if (item.acao === "instagram" && !hrefRede(cfg.redes?.instagram)) {
                return false;
            }
            return true;
        })
        .slice(0, 6);

    function acionarBarra(acao) {
        if (acao === "inicio") {
            navigate("/");
        } else if (acao === "atendimento") {
            setPainel("central");
        } else if (acao === "whatsapp") {
            window.open(`https://wa.me/${foneWa(wps[0]?.numero || cfg.dados.whatsapp)}`, "_blank", "noopener");
        } else if (acao === "conta" || acao === "pedidos") {
            navigate("/conta");
        } else if (acao === "desejos") {
            navigate("/desejos");
        } else if (acao === "busca") {
            window.scrollTo(0, 0);
            buscaRef.current?.focus();
        } else if (acao === "ofertas") {
            navigate(`/c/${encodeURIComponent(cfg.ofertas?.texto || "Ofertas")}`);
        } else if (acao === "menu") {
            setMenuAberto(true);
        } else if (acao === "carrinho") {
            if (cfg.tema?.carrinhoLateral !== false) {
                setSCartAberto(true);
            } else {
                navigate("/carrinho");
            }
        } else if (acao === "blog") {
            const capa = separarBlog(cfg.paginas, cfg.blog).capa;
            navigate(capa ? `/p/${capa.slug}` : "/");
        } else if (acao === "instagram") {
            window.open(hrefRede(cfg.redes?.instagram), "_blank", "noopener");
        }
    }

    function rastrear(e) {
        e.preventDefault();
        if (!rastreioUrl) {
            return;
        }
        const codigo = codigoRastreio.trim();
        const destino = rastreioModo === 8 && codigo ? `${rastreioUrl}#nums=${encodeURIComponent(codigo)}` : rastreioUrl;
        window.open(destino, "_blank", "noopener");
        setRastreioAberto(false);
    }

    function iconePosicao(indice) {
        if (menuCfg.icones === false) {
            return "";
        }
        return menuCfg.iconesLista?.[indice] || "";
    }

    function submenuConteudo(no, grande) {
        const produtos = menuCfg.produtos === false ? [] : produtosMenuCategoria(no.nome, 3);
        return (
            <>
                <div className="lj-sub-cols">
                    {no.filhos.length ? no.filhos.map((filho) => (
                        <div key={filho.nome} className="lj-sub-col">
                            <Link to={`/c/${encodeURIComponent(filho.nome)}`}>{rotuloGrupo(filho.nome)}</Link>
                            {grande ? filho.filhos.map((neto) => (
                                <Link key={neto.nome} className="is-n3" to={`/c/${encodeURIComponent(neto.nome)}`}>{rotuloGrupo(neto.nome)}</Link>
                            )) : null}
                        </div>
                    )) : (
                        <Link to={`/c/${encodeURIComponent(no.nome)}`}>Ver {rotuloGrupo(no.nome)}</Link>
                    )}
                </div>
                {produtos.length ? (
                    <div className="lj-sub-prods">
                        {produtos.map((produto) => {
                            const visual = visualProdutoLoja(produto);
                            return (
                                <Link key={produto.id} to={urlProduto(produto)} className="lj-sub-prod">
                                    {visual.img ? <img src={visual.img} alt="" /> : <span>{visual.emoji}</span>}
                                    <b>{produto.nome}</b>
                                </Link>
                            );
                        })}
                    </div>
                ) : null}
            </>
        );
    }
    const vars = {
        "--lj-pink": cfg.visual.corPrimaria || "#f394bd",
        "--lj-price": cfg.visual.corPreco || "#9e6d9a",
        "--lj-text": cfg.visual.corTexto || "#201f1f",
        "--lj-bg": cfg.visual.corFundo || "#fff",
        "--lj-menu": cfg.visual.corMenu || "#ecd6fc",
        "--lj-menu-txt": cfg.visual.corMenuTxt || "#8632c1",
        "--lj-icon": cfg.visual.corIcone || "#8632c1",
        "--lj-wa": cfg.visual.corWhatsapp || "#5ed979",
        "--lj-busca": cfg.visual.corBusca || "#f6f6f6",
        "--lj-busca-txt": cfg.visual.corBuscaTxt || "#bebebe",
        "--lj-tarja": cfg.visual.corTarja || "#9e6d9a",
        "--lj-titulo": cfg.visual.corTitulo || "#767676",
        "--lj-suporte": cfg.visual.corSuporte || "#10cf2d",
        "--lj-sup-x": `${Number(cfg.tema?.suporteDistancia ?? 20)}px`,
        "--lj-sup-y": `${Number(cfg.tema?.suporteAltura ?? 20)}px`,
        "--lj-logo": `${cfg.tema?.logoDesktop || 200}px`,
        "--lj-logo-m": `${cfg.tema?.logoMobile || 29}px`,
        "--lj-nav-ico": `${Number(cfg.menu?.iconeTamanho) || 20}px`,
        "--lj-cols": String(Math.min(5, Math.max(3, Number(cfg.listagem?.porLinha) || Number(cfg.tema?.produtosLinha) || 5))),
        "--lj-cols-m": String(Number(cfg.listagem?.porLinhaMobile ?? cfg.tema?.produtosLinhaMobile) === 1 ? 1 : 2),
        "--lj-titulo-linhas": String(Math.min(6, Math.max(1, Number(cfg.listagem?.linhasTitulo) || 3)))
    };

    function pesquisar(e) {
        e.preventDefault();
        const q = busca.trim();
        navigate(q ? `/busca?q=${encodeURIComponent(q)}` : "/busca");
    }

    if (!cfg.gerais.vitrineAtiva && !autenticado) {
        return <Navigate to="/login" replace />;
    }

    return (
        <div className={`loja-site${suporteEsquerda ? " is-sup-esq" : ""}${barraItens.length ? " has-barra" : ""}`} style={{ ...vars, fontFamily: `"${cfg.visual.fonte || "Anek Latin"}", sans-serif` }}>
            {cfg.cssExtra ? <style>{cfg.cssExtra}</style> : null}
            {autenticado ? (
                <div className="lj-erp-bar">
                    Você está no ERP ·
                    <Link to="/index">ir para o sistema</Link>
                    <Link to="/loja-admin">editar a loja</Link>
                </div>
            ) : null}

            {cfg.tema?.infoDestaque ? (
                cfg.tema.infoDestaqueLink ? (
                    <a className="lj-info-destaque" href={cfg.tema.infoDestaqueLink}>
                        <Gift size={16} />
                        <span><strong>{cfg.tema.infoDestaqueTxt}</strong> {cfg.tema.infoDestaqueTxt2}</span>
                    </a>
                ) : (
                    <p className="lj-info-destaque">
                        <Gift size={16} />
                        <span><strong>{cfg.tema.infoDestaqueTxt}</strong> {cfg.tema.infoDestaqueTxt2}</span>
                    </p>
                )
            ) : null}

            <div className={`lj-head${cfg.tema?.topoFlutuante === false ? "" : " is-sticky"}`}>
            <FaixaLoja />
            <header className="lj-top">
                <div className="lj-top-inner">
                    <Link to="/" className="lj-brand" aria-label={cfg.dados.nome}>
                        <LogoMarca url={cfg.logo.url} nome={cfg.dados.nome} />
                    </Link>
                    <button type="button" className="lj-burger" onClick={() => setMenuAberto(true)} aria-label="Menu">
                        <Menu size={22} />
                    </button>
                    <form className="lj-search" onSubmit={pesquisar}>
                        <input
                            ref={buscaRef}
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Digite o que você procura..."
                            aria-label="Buscar produtos"
                        />
                        <button type="submit" aria-label="Buscar">
                            <Search size={18} />
                        </button>
                    </form>
                    <div className="lj-top-links">
                        <button type="button" className="lj-atende" onClick={() => setPainel("central")}>
                            <Headset size={22} />
                            <span>
                                <strong>Central de</strong>
                                Atendimento
                            </span>
                            <ChevronDown size={14} />
                        </button>
                        <Link to="/conta" className="lj-atende is-conta">
                            <UserRound size={22} />
                            <span>
                                <strong>{cliente ? "Olá" : "Bem-vindo(a)"}</strong>
                                {cliente ? cliente.nome.split(" ")[0] : "Entrar ou Cadastrar"}
                            </span>
                            <ChevronDown size={14} className="lj-conta-seta" />
                        </Link>
                        <Link to="/carrinho" className="lj-bag" aria-label={qtd ? `Carrinho com ${qtd} item(ns)` : "Carrinho"}>
                            <span className="lj-atende-ico">
                                <IconeCarrinho tipo={cfg.tema?.carrinhoIcone} size={22} />
                                {qtd ? <em>{qtd > 99 ? "99+" : qtd}</em> : null}
                            </span>
                            <span className="lj-bag-txt">
                                <strong>Meu Carrinho</strong>
                                {brl(total)}
                            </span>
                        </Link>
                    </div>
                </div>
            </header>

            {menuCfg.rapido !== false ? (
                <div className="lj-menu-rapido" aria-label="Menu rápido">
                    {menuCats.map((g, indice) => {
                        const icone = iconePosicao(indice);
                        return (
                            <NavLink key={g.nome} to={`/c/${encodeURIComponent(g.nome)}`}>
                                {icone && !String(icone).includes("awsli.com")
                                    ? <img src={icone} alt="" className="lj-nav-ico" />
                                    : <IconeCategoria nome={g.nome} />}
                                {rotuloGrupo(g.nome)}
                            </NavLink>
                        );
                    })}
                </div>
            ) : null}

            <nav className="lj-nav" aria-label="Categorias" onMouseLeave={() => setSubmenu("")}>
                <div className="lj-nav-inner">
                    {menuCfg.todas !== false ? (
                        <div className="lj-cats">
                            <button type="button" className="lj-cats-btn" onClick={() => setCatsAberto((v) => !v)}>
                                <Menu size={16} />
                                {menuCfg.todasTxt || t.todasCategorias || "Todas as categorias"}
                                <ChevronDown size={14} />
                            </button>
                            {catsAberto ? (
                                <div className="lj-mega">
                                    {arvore.map((g) => (
                                        <Link key={g.nome} to={`/c/${encodeURIComponent(g.nome)}`}>
                                            {rotuloGrupo(g.nome)}
                                        </Link>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                    <div className="lj-nav-links">
                        {paginasMenu.map((pagina) => (
                            pagina.link.startsWith("/")
                                ? <NavLink key={pagina.link} to={pagina.link} className="is-soft"><IconeCategoria nome={pagina.nome} />{pagina.nome}<ChevronDown size={14} /></NavLink>
                                : <a key={pagina.link} href={pagina.link} className="is-soft"><IconeCategoria nome={pagina.nome} />{pagina.nome}<ChevronDown size={14} /></a>
                        ))}
                        <NavLink to="/busca?q=marca" className="is-soft"><IconeCategoria nome="Marcas" />{t.marcasPlural || "Marcas"}<ChevronDown size={14} /></NavLink>
                        {Number(cfg.ofertas?.menu) >= 1 && cfg.ofertas?.ativo !== false ? (
                            <NavLink to={`/c/${encodeURIComponent(cfg.ofertas.texto || "Ofertas")}`} className="is-soft">{cfg.ofertas.texto || "Ofertas"}</NavLink>
                        ) : null}
                        {menuCats.map((g, indice) => {
                            const icone = iconePosicao(indice);
                            const compacto = Number(menuCfg.modelo) === 2;
                            const abreEsquerda = compacto && indice + 1 >= (Number(menuCfg.abertura) || 4);
                            return (
                                <div
                                    key={g.nome}
                                    className={`lj-nav-item${abreEsquerda ? " is-esq" : ""}`}
                                    onMouseEnter={() => setSubmenu(g.nome)}
                                >
                                    <NavLink to={`/c/${encodeURIComponent(g.nome)}`}>
                                        {icone && !String(icone).includes("awsli.com")
                                            ? <img src={icone} alt="" className="lj-nav-ico" />
                                            : <IconeCategoria nome={g.nome} />}
                                        {rotuloGrupo(g.nome)}
                                        <ChevronDown size={14} />
                                    </NavLink>
                                    {compacto && submenu === g.nome ? (
                                        <div className="lj-sub is-compacto">{submenuConteudo(g, false)}</div>
                                    ) : null}
                                </div>
                            );
                        })}
                    </div>
                    {rastreioUrl ? (
                        <div className="lj-rastreio">
                            <button type="button" className="lj-nav-pedido" onClick={() => setRastreioAberto((v) => !v)}>
                                <Truck size={16} /> Acompanhe seu pedido
                            </button>
                            {rastreioAberto ? (
                                <form className="lj-rastreio-form" onSubmit={rastrear}>
                                    <input
                                        value={codigoRastreio}
                                        onChange={(e) => setCodigoRastreio(e.target.value)}
                                        placeholder="Código de rastreio"
                                        aria-label="Código de rastreio"
                                    />
                                    <button type="submit">Rastrear</button>
                                </form>
                            ) : null}
                        </div>
                    ) : null}
                </div>
                {Number(menuCfg.modelo) !== 2 && submenu ? (() => {
                    const no = menuCats.find((item) => item.nome === submenu);
                    return no ? <div className="lj-sub is-grande">{submenuConteudo(no, true)}</div> : null;
                })() : null}
            </nav>
            </div>

            {menuAberto ? (
                <div className="lj-drawer-fundo">
                    <button type="button" className="lj-drawer-velo" aria-label="Fechar menu" onClick={() => setMenuAberto(false)} />
                    <div className="lj-drawer">
                        <button type="button" className="lj-drawer-close" onClick={() => setMenuAberto(false)} aria-label="Fechar">
                            <X size={20} />
                        </button>
                        <p className="lj-drawer-titulo">Menu</p>
                        <Link to="/conta">{cliente ? `Olá, ${cliente.nome.split(" ")[0]}` : "Entrar ou cadastrar"}</Link>
                        {desejosAtivo ? <Link to="/desejos">{t.desejos || "Desejos"}{desejos ? ` · ${desejos}` : ""}</Link> : null}
                        <Link to="/carrinho">Carrinho · {brl(total)}</Link>
                        {rastreioUrl ? <Link to="/conta">Acompanhe seu pedido</Link> : null}
                        <p className="lj-drawer-sec">Sistema</p>
                        <Link to="/conta#colaborador">Área do colaborador</Link>
                        {autenticado ? <Link to="/index">Abrir o ERP</Link> : null}
                        <Link to="/busca?q=marca">{t.marcasPlural || "Marcas"}</Link>
                        <p className="lj-drawer-sec">Categorias</p>
                        {grupos.map((g) => (
                            <Link key={g.id || g.nome} to={`/c/${encodeURIComponent(g.nome)}`}>
                                {rotuloGrupo(g.nome)}
                            </Link>
                        ))}
                    </div>
                </div>
            ) : null}

            <main className="lj-main">
                <Outlet context={{ cfg, pronto, revisao }} />
            </main>

            <BotaoBaixou cfg={cfg} />
            <PopupNewsletter cfg={cfg} />

            <footer className="lj-foot">
                <div className="lj-foot-grid">
                    <div>
                        <h3>{t.rodapeSobre || "Sobre nós"}</h3>
                        {String(cfg.gerais?.descricao || "").trim() ? <LogoMarca url={cfg.rodape?.logo || cfg.logo.url} nome={cfg.dados.nome} /> : null}
                        {String(cfg.gerais?.descricao || "").trim() ? <p>{cfg.gerais.descricao}</p> : null}
                        {String(cfg.rodape?.endereco || "").trim() ? (
                            <a className="lj-end" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cfg.rodape.endereco)}`} target="_blank" rel="noopener noreferrer">{cfg.rodape.endereco}</a>
                        ) : null}
                    </div>
                    <div>
                        <h3>{t.telTitulo || "Dúvidas Sobre o Pagamento"}</h3>
                        <p>{t.wpTitulo || "Estamos no WhatsApp"}</p>
                        {wps.map((c) => (
                            <a key={c.id} href={hrefContato(c)} target="_blank" rel="noopener noreferrer">
                                <FaWhatsapp /> {c.numero} · {c.nome}
                            </a>
                        ))}
                        {tels.map((c) => (
                            <a key={c.id} href={hrefContato(c)}>{c.numero} · {c.nome}</a>
                        ))}
                        <p>{t.mailTitulo || "Assunto: Site"}</p>
                        {(emails.length ? emails : [{ id: "mail-loja", numero: cfg.dados.email, nome: "Geral" }]).map((c) => (
                            <a key={c.id} href={hrefContato({ ...c, tipo: "email" }, t.mailTitulo)}>{c.numero}{c.nome ? ` · ${c.nome}` : ""}</a>
                        ))}
                        {skypes.map((c) => (
                            <a key={c.id} href={hrefContato(c)}>{c.numero}{c.nome ? ` · ${c.nome}` : ""}</a>
                        ))}
                        <p>Horário de atendimento<br />{cfg.dados.horario}{cfg.dados.horarioSab ? <><br />{cfg.dados.horarioSab}</> : null}{cfg.dados.horarioExtra ? <><br />{cfg.dados.horarioExtra}</> : null}</p>
                        {faleAtivo ? (
                            <button type="button" className="lj-foot-fale" onClick={() => setPainel("fale")}>{t.fale || "Enviar mensagem"}</button>
                        ) : null}
                    </div>
                    <div>
                        <h3>{t.rodapePaginas || "Institucional"}</h3>
                        {separarBlog(cfg.paginas, cfg.blog).conteudo.map((p) => (
                            <Link key={p.slug} to={`/p/${p.slug}`}>{p.titulo}</Link>
                        ))}
                        {separarBlog(cfg.paginas, cfg.blog).capa ? (
                            <Link to={`/p/${separarBlog(cfg.paginas, cfg.blog).capa.slug}`}>Blog</Link>
                        ) : null}
                        <h3>{t.rodapeSocial || "Redes Sociais"}</h3>
                        <FacebookBox cfg={cfg} />
                        <FeedInstagram cfg={cfg} rodape />
                        <div className="lj-redes">
                            {[
                                { id: "instagram", Icon: FaInstagram, label: t.instagram || "Gostou? Segue a gente" },
                                { id: "facebook", Icon: FaFacebook, label: "Facebook" },
                                { id: "twitter", Icon: FaXTwitter, label: "X" },
                                { id: "pinterest", Icon: FaPinterest, label: "Pinterest" },
                                { id: "youtube", Icon: FaYoutube, label: "YouTube" },
                                { id: "tiktok", Icon: FaTiktok, label: "TikTok" }
                            ].map((rede) => {
                                const href = hrefRede(cfg.redes[rede.id]);
                                if (!href) {
                                    return null;
                                }
                                return (
                                    <a key={rede.id} href={href} target="_blank" rel="noopener noreferrer">
                                        <rede.Icon /> {rede.label}
                                    </a>
                                );
                            })}
                        </div>
                        <Link to="/conta#colaborador">Área do colaborador</Link>
                        {autenticado ? <Link to="/index">Abrir o ERP</Link> : null}
                    </div>
                </div>
                <div className="lj-foot-bar">
                    <div>
                        <strong>{t.rodapePagamento || "Formas de Pagamento"}</strong>
                        <span>{cfg.pagamentos.filter((p) => p.ativo).map((p) => p.nome).join(" · ") || "Pix"}</span>
                    </div>
                    <div>
                        <strong>{t.rodapeSelos || "Selos de Segurança"}</strong>
                        <span>Site protegido · Compra garantida</span>
                    </div>
                    {cfg.rodape?.envio === false ? null : (
                    <div>
                        <strong>{cfg.rodape?.envioTxt || t.rodapeEnvio || "Formas de envio"}</strong>
                        <span className="lj-envios">
                            {enviosDoRodape(cfg).map((item) => <img key={item.id} src={item.imagem} alt={item.nome} />)}
                        </span>
                    </div>
                    )}
                </div>
            </footer>

            {cfg.htmlExtra ? <div className="lj-html-extra" dangerouslySetInnerHTML={{ __html: cfg.htmlExtra }} /> : null}

            {painel === "atendentes" || painel === "central" ? (
                <div className={`lj-suporte${suporteEsquerda ? " is-esq" : ""}`}>
                    <button type="button" className="lj-suporte-x" onClick={() => setPainel(null)} aria-label="Fechar">
                        <X size={16} />
                    </button>
                    <strong>{painel === "central" ? "Central de atendimento" : (t.wpTitulo || "Estamos no whatsapp")}</strong>
                    {wps.map((c) => (
                        <a key={c.id} href={hrefContato(c)} target="_blank" rel="noopener noreferrer">
                            {c.foto ? <img src={c.foto} alt="" /> : <FaWhatsapp />}
                            <span>
                                <b>{c.nome}</b>
                                {c.setor} · {c.numero}
                            </span>
                        </a>
                    ))}
                    {painel === "central" ? tels.map((c) => (
                        <a key={c.id} href={hrefContato(c)}>
                            <Phone size={18} />
                            <span><b>{c.nome}</b>{c.numero}</span>
                        </a>
                    )) : null}
                    {painel === "central" ? emails.map((c) => (
                        <a key={c.id} href={hrefContato(c, t.mailTitulo)}>
                            <Mail size={18} />
                            <span><b>{c.nome || "E-mail"}</b>{c.numero}</span>
                        </a>
                    )) : null}
                    {painel === "central" ? skypes.map((c) => (
                        <a key={c.id} href={hrefContato(c)}>
                            <FaSkype />
                            <span><b>{c.nome || "Skype"}</b>{c.numero}</span>
                        </a>
                    )) : null}
                    {painel === "central" ? (
                        <p className="lj-suporte-hora">
                            {cfg.dados.horario}
                            {cfg.dados.horarioSab ? <><br />{cfg.dados.horarioSab}</> : null}
                            {cfg.dados.horarioExtra ? <><br />{cfg.dados.horarioExtra}</> : null}
                        </p>
                    ) : null}
                    {faleAtivo ? (
                        <button type="button" className="lj-fale" onClick={() => setPainel("fale")}>
                            <MessageCircle size={16} /> {t.fale || "Enviar mensagem"}
                        </button>
                    ) : null}
                </div>
            ) : null}

            {painel === "fale" && faleAtivo ? (
                <div className="lj-fale-pop" onClick={() => setPainel(null)}>
                    <div className="lj-fale-card" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="lj-suporte-x" onClick={() => setPainel(null)} aria-label="Fechar">
                            <X size={16} />
                        </button>
                        <FormularioFale cfg={cfg} compacto />
                    </div>
                </div>
            ) : null}

            {sCartAberto ? (
                <div className="lj-scart">
                    <button type="button" className="lj-drawer-velo" aria-label="Fechar carrinho" onClick={() => setSCartAberto(false)} />
                    <aside className="lj-scart-painel">
                        <header>
                            <strong>Meu Carrinho</strong>
                            <button type="button" onClick={() => setSCartAberto(false)} aria-label="Fechar">
                                <X size={18} />
                            </button>
                        </header>
                        {itensCart.length ? (
                            <ul>
                                {itensCart.map((item) => (
                                    <li key={item.linha || item.id}>
                                        <span>
                                            <b>{item.nome}</b>
                                            <small>{brl(item.preco)} · {item.qtd}</small>
                                        </span>
                                        <button type="button" onClick={() => setQtdCarrinho(item.id, 0, item.linha)} aria-label="Remover">
                                            <X size={14} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="lj-muted">Seu carrinho está vazio.</p>
                        )}
                        <footer>
                            {freteLateral?.noLateral ? (
                                <p className="lj-alerta">
                                    {freteLateral.falta > 0 ? `Faltam ${brl(freteLateral.falta)} para frete grátis` : "Frete grátis nesta compra"}
                                </p>
                            ) : null}
                            {resumoLateral.atual ? (
                                <p>Cupom {resumoLateral.atual.codigo} · {resumoLateral.automatico ? (resumoLateral.atual.beneficio || "aplicado") : `${rotuloDesconto(resumoLateral.atual.desconto, resumoLateral.fixo)} off`}</p>
                            ) : null}
                            {resumoLateral.proximo ? (
                                <p className="lj-muted">
                                    {resumoLateral.medeValor
                                        ? `Faltam ${brl(Number(resumoLateral.proximo.minimo) - resumoLateral.base)} para ${resumoLateral.proximo.codigo}`
                                        : `Faltam ${Number(resumoLateral.proximo.minimo) - resumoLateral.qtd} item(ns) para ${resumoLateral.proximo.codigo}`}
                                </p>
                            ) : null}
                            {sugestao ? (
                                <div className="lj-sugestao">
                                    <span>{sugestao.nome}</span>
                                    {sugestao.variacoes?.length || sugestao.grades?.length ? (
                                        <Link to={urlProduto(sugestao)} onClick={() => setSCartAberto(false)}>Ver</Link>
                                    ) : (
                                        <button type="button" onClick={() => addCarrinho(sugestao, 1)}>Adicionar</button>
                                    )}
                                </div>
                            ) : null}
                            <p>{brl(resumoLateral.subtotal)}</p>
                            <Link to="/carrinho" onClick={() => setSCartAberto(false)}>Ver carrinho</Link>
                            <Link to="/checkout" className="is-go" onClick={() => setSCartAberto(false)}>Finalizar</Link>
                        </footer>
                    </aside>
                </div>
            ) : null}

            {suporteModelo === 1 ? (
                <a
                    className={`lj-float-sup is-wa${suporteEsquerda ? " is-esq" : ""}`}
                    href={hrefContato(wps[0] || { tipo: "whatsapp", numero: cfg.dados.whatsapp })}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                >
                    <FaWhatsapp />
                </a>
            ) : (
                <button
                    type="button"
                    className={`lj-float-sup${suporteModelo === 2 ? " is-wa" : ""}${suporteEsquerda ? " is-esq" : ""}`}
                    onClick={() => setPainel((atual) => (atual === (suporteModelo === 2 ? "atendentes" : "central") ? null : (suporteModelo === 2 ? "atendentes" : "central")))}
                    aria-label={suporteModelo === 2 ? "WhatsApp" : "Atendimento"}
                >
                    {suporteModelo === 2 ? <FaWhatsapp /> : <Headset size={26} />}
                </button>
            )}

            {avisoVenda ? (
                <aside className="lj-venda" role="status">
                    <strong>{avisoVenda.nome}</strong> comprou
                    <Link to={urlProduto(avisoVenda.produto)}>{avisoVenda.produto.nome}</Link>
                    <small>há {avisoVenda.minutos} min</small>
                    <button type="button" onClick={() => setAvisoVenda(null)} aria-label="Fechar aviso">
                        <X size={14} />
                    </button>
                </aside>
            ) : null}

            {barraItens.length ? (
                <nav className="lj-barra" aria-label="Atalhos">
                    {barraItens.map((item) => (
                        <button key={item.acao} type="button" onClick={() => acionarBarra(item.acao)}>
                            <item.Icon size={20} />
                            <span>{item.acao === "desejos" ? (t.desejos || item.nome) : item.nome}</span>
                        </button>
                    ))}
                </nav>
            ) : null}
        </div>
    );
}
