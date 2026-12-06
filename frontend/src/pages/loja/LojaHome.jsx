import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ChevronLeft, ChevronRight, Cog, CreditCard, Gift, Heart, Package, Shield, Star, Truck, Zap } from "lucide-react";

import { catalogoVitrine, categoriaTem, filtrarVitrine, marcasLoja, tituloVitrine, youtubeId } from "../../constants/loja";
import { blocoAtivo, ordemDaPagina } from "../../constants/ordemLoja";
import LojaCard from "./LojaCard";
import LojaDepoimentos from "./LojaDepoimentos";
import { FeedBlog } from "./LojaBlog";
import { CaixaNewsletter } from "./LojaNewsletter";
import { FeedInstagram } from "./LojaInstagram";
import { ArteCaneca, ArteCanetas, ArteCategoria, ArteChaveiro, ArteMugFoguete, ArteMugPreguica } from "./LojaVitrineArte";

const ICONE_SELO = {
    truck: Truck,
    card: CreditCard,
    lock: Shield,
    gift: Gift,
    box: Package,
    bolt: Zap,
    gear: Cog
};

function linkCategoria(cat) {
    if (cat.link) {
        return cat.link;
    }
    if (cat.grupo) {
        return `/c/${encodeURIComponent(cat.grupo)}`;
    }
    if (cat.busca) {
        return `/busca?q=${encodeURIComponent(cat.busca)}`;
    }
    return "/busca";
}

function HeroCaneca({ banner }) {
    return (
        <Link to={banner.link || "/busca?q=caneca"} className="lj-hero lj-hero--caneca" aria-label={`${banner.titulo}. Ver produtos`}>
            <span className="lj-caneca-heart is-a" aria-hidden="true" />
            <span className="lj-caneca-heart is-b" aria-hidden="true" />
            <div className="lj-caneca-copy">
                <h2 className="lj-caneca-titulo">
                    <span>Personalize</span>
                    <em>sua Caneca</em>
                </h2>
                <p className="lj-caneca-pill">
                    <Heart size={16} fill="currentColor" />
                    {banner.subtitulo || "Do seu jeito • Com sua foto • Com sua frase"}
                </p>
            </div>
            <div className="lj-caneca-mugs">
                <ArteMugFoguete />
                <ArteMugPreguica />
            </div>
        </Link>
    );
}

function HeroFoto({ banner }) {
    return (
        <Link to={banner.link || "/"} className="lj-hero lj-hero--imagem" aria-label={`${banner.titulo}. Ver produtos`}>
            <picture>
                {banner.imagemMobile ? <source media="(max-width: 700px)" srcSet={banner.imagemMobile} /> : null}
                <img src={banner.imagem} alt={banner.titulo} />
            </picture>
        </Link>
    );
}

function HeroDesenho({ banner }) {
    if (banner.estilo === "laser") {
        return (
            <Link to={banner.link || "/"} className="lj-hero lj-hero--laser" aria-label={`${banner.titulo}. Ver produtos`}>
                <div className="lj-hero-deco" aria-hidden="true">
                    <span className="lj-blob is-a" />
                    <span className="lj-blob is-b" />
                    <span className="lj-float-heart is-h1" />
                    <span className="lj-float-heart is-h2" />
                    <span className="lj-float-heart is-h3" />
                    <span className="lj-star is-s1" />
                    <span className="lj-star is-s2" />
                    <span className="lj-star is-s3" />
                    <span className="lj-dash is-d1" />
                    <span className="lj-dash is-d2" />
                </div>
                <div className="lj-hero-stage">
                    <div className="lj-hero-side is-left">
                        <ArteCaneca />
                    </div>
                    <div className="lj-hero-copy">
                        <em>{banner.titulo}</em>
                        <strong>LASER</strong>
                        <b>com a sua marca</b>
                        <small>{banner.subtitulo}</small>
                        <span className="lj-hero-cta">Ver produtos <ChevronRight size={16} /></span>
                    </div>
                    <div className="lj-hero-side is-right">
                        <ArteChaveiro />
                        <ArteCanetas />
                    </div>
                </div>
            </Link>
        );
    }
    return (
        <Link to={banner.link || "/"} className="lj-hero lj-hero--copa" aria-label={`${banner.titulo}. Ver produtos`}>
            <div className="lj-hero-copa">
                <span>DISPONÍVEL</span>
                <h2>{banner.titulo}</h2>
                <p>{banner.subtitulo}</p>
            </div>
        </Link>
    );
}

function HeroSlider({ banners }) {
    const slides = useMemo(() => {
        const peso = (banner) => (banner.id === "caneca" || banner.estilo === "caneca" ? 0 : banner.estilo === "imagem" ? 1 : 2);
        return [...banners].filter((banner) => banner.ativo !== false).sort((a, b) => peso(a) - peso(b));
    }, [banners]);
    const [indice, setIndice] = useState(0);
    const seguro = slides[indice] ? indice : 0;

    useEffect(() => {
        if (slides.length < 2) {
            return undefined;
        }
        const timer = window.setInterval(() => {
            setIndice((atual) => (atual + 1) % slides.length);
        }, 8000);
        return () => window.clearInterval(timer);
    }, [slides.length, indice]);

    const banner = slides[seguro];
    if (!banner) {
        return null;
    }
    function ir(proximo) {
        setIndice((proximo + slides.length) % slides.length);
    }
    return (
        <div className="lj-hero-slider">
            {banner.estilo === "caneca" || banner.id === "caneca"
                ? <HeroCaneca banner={banner} />
                : banner.estilo === "imagem" && banner.imagem
                    ? <HeroFoto banner={banner} />
                    : <HeroDesenho banner={banner} />}
            {slides.length > 1 ? (
                <>
                    <button type="button" className="lj-hero-seta is-prev" onClick={() => ir(seguro - 1)} aria-label="Banner anterior">
                        <ChevronLeft size={20} />
                    </button>
                    <button type="button" className="lj-hero-seta is-next" onClick={() => ir(seguro + 1)} aria-label="Próximo banner">
                        <ChevronRight size={20} />
                    </button>
                    <div className="lj-hero-dots">
                        {slides.map((item, idx) => (
                            <button
                                key={item.id}
                                type="button"
                                className={idx === seguro ? "is-on" : ""}
                                onClick={() => setIndice(idx)}
                                aria-label={`${idx + 1} de ${slides.length}`}
                            />
                        ))}
                    </div>
                </>
            ) : null}
        </div>
    );
}

function VideoDestaque({ cfg, lista }) {
    const video = cfg.video || {};
    const yt = youtubeId(video.link);
    const produtos = video.produtos === false
        ? []
        : lista.filter((produto) => categoriaTem(produto, "Video produto")).slice(0, 8);
    const [ini, setIni] = useState(0);
    const passo = 4;
    const visiveis = produtos.slice(ini, ini + passo);

    useEffect(() => {
        if (video.produtosAuto === false || produtos.length <= passo) {
            return undefined;
        }
        const id = window.setInterval(() => {
            setIni((atual) => (atual + passo >= produtos.length ? 0 : atual + passo));
        }, 4000);
        return () => window.clearInterval(id);
    }, [video.produtosAuto, produtos.length]);

    if (!video.ativo || !yt) {
        return null;
    }
    return (
        <section className="lj-sec lj-video" data-bloco="video">
            <h2 className="lj-center">{video.titulo}</h2>
            <div className={`lj-video-grid${visiveis.length ? "" : " is-solo"}`}>
                <div className="lj-video-frame">
                    <iframe
                        title={video.titulo || "Vídeo em destaque"}
                        src={`https://www.youtube.com/embed/${yt}`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                    />
                </div>
                {visiveis.length ? (
                    <div className="lj-video-side">
                        <div className="lj-sec-head">
                            <h3>{video.produtosTxt || "Produtos no vídeo"}</h3>
                            {produtos.length > passo ? (
                                <div className="lj-arrows">
                                    <button type="button" disabled={ini <= 0} onClick={() => setIni((n) => Math.max(0, n - passo))} aria-label="Anterior">
                                        <ChevronLeft size={18} />
                                    </button>
                                    <button type="button" disabled={ini + passo >= produtos.length} onClick={() => setIni((n) => n + passo)} aria-label="Próximo">
                                        <ChevronRight size={18} />
                                    </button>
                                </div>
                            ) : null}
                        </div>
                        <div className="lj-video-prods">
                            {visiveis.map((p) => <LojaCard key={p.id} produto={p} cfg={cfg} compacto />)}
                        </div>
                    </div>
                ) : null}
            </div>
        </section>
    );
}

function linkVitrine(vitrine) {
    if (vitrine.grupo) {
        return `/c/${encodeURIComponent(vitrine.grupo)}`;
    }
    if (vitrine.busca) {
        const termo = String(vitrine.busca).split("|")[0];
        return `/busca?q=${encodeURIComponent(termo)}`;
    }
    return "/busca";
}

function Carrossel({ vitrine, produtos, cfg }) {
    const lista = cfg.listagem || {};
    const carrossel = lista.carrossel !== false;
    const [ini, setIni] = useState(0);
    const [mobile, setMobile] = useState(false);
    const passo = mobile
        ? (Number(lista.porLinhaMobile) === 1 ? 1 : 2)
        : Math.min(5, Math.max(3, Number(lista.porLinha) || Number(cfg.tema?.produtosLinha) || 5));
    const visiveis = carrossel ? produtos.slice(ini, ini + passo) : produtos;

    useEffect(() => {
        const mq = window.matchMedia("(max-width: 980px)");
        const sync = () => setMobile(mq.matches);
        sync();
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
    }, []);

    useEffect(() => {
        if (!carrossel || lista.carrosselAuto === false || produtos.length <= passo) {
            return undefined;
        }
        const id = window.setInterval(() => {
            setIni((atual) => (atual + passo >= produtos.length ? 0 : atual + 1));
        }, 4000);
        return () => window.clearInterval(id);
    }, [carrossel, lista.carrosselAuto, produtos.length, passo]);

    if (!produtos.length) {
        return null;
    }
    const destaque = vitrine.id === "destaques";
    return (
        <section className={`lj-sec${destaque ? " is-destaque" : ""}`} data-bloco={`vitrine:${vitrine.id}`}>
            <div className={`lj-sec-head${destaque ? " is-centro" : ""}`}>
                <h2>
                    {destaque ? <Star size={18} className="lj-estrela" /> : null}
                    {tituloVitrine(vitrine, lista)}
                </h2>
                <div className="lj-sec-tools">
                    {carrossel ? (
                        <div className="lj-arrows">
                            <button type="button" disabled={ini <= 0} onClick={() => setIni((n) => Math.max(0, n - 1))} aria-label="Anterior">
                                <ChevronLeft size={18} />
                            </button>
                            <button
                                type="button"
                                disabled={ini + passo >= produtos.length}
                                onClick={() => setIni((n) => Math.min(Math.max(produtos.length - passo, 0), n + 1))}
                                aria-label="Próximo"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    ) : null}
                    <Link to={linkVitrine(vitrine)} className="lj-ver-todos">Ver todos</Link>
                </div>
            </div>
            <div className="lj-track">
                {visiveis.map((p) => (
                    <LojaCard key={p.id} produto={p} cfg={cfg} />
                ))}
            </div>
        </section>
    );
}

export default function LojaHome() {
    const { cfg, pronto, revisao = 0 } = useOutletContext();
    const [lista, setLista] = useState([]);
    const [marcaIni, setMarcaIni] = useState(0);

    useEffect(() => {
        if (pronto) {
            setLista(catalogoVitrine());
        }
    }, [pronto, revisao]);

    const vitrines = useMemo(
        () => (cfg.vitrines || []).map((v) => ({ ...v, itens: filtrarVitrine(v, lista) })),
        [cfg.vitrines, lista]
    );
    const sequencia = useMemo(
        () => ordemDaPagina(cfg, "home").filter((id) => blocoAtivo(id, "home", cfg)),
        [cfg]
    );
    const marcas = useMemo(() => {
        const cadastro = marcasLoja().map((m) => m.nome).filter(Boolean);
        const destaque = cfg.marcasDestaque || [];
        return [...new Set([...destaque, ...cadastro])].slice(0, 40);
    }, [cfg.marcasDestaque, pronto]);
    const marcasVisiveis = marcas.slice(marcaIni, marcaIni + 5);

    useEffect(() => {
        if (cfg.tema?.marcasAuto === false || marcas.length <= 5) {
            return undefined;
        }
        const id = window.setInterval(() => {
            setMarcaIni((n) => (n + 6 > marcas.length ? 0 : n + 1));
        }, 4000);
        return () => window.clearInterval(id);
    }, [cfg.tema?.marcasAuto, marcas.length]);
    const t = cfg.textos || {};
    const banners = cfg.banners || [];
    const tituloCats = t.escolhaCategorias && t.escolhaCategorias !== "Escolha por categorias" ? t.escolhaCategorias : "";

    return (
        <>
            <HeroSlider banners={banners} />

            <ul className="lj-selos">
                {(cfg.selos || []).map((selo) => {
                    const Icon = ICONE_SELO[selo.icone] || Truck;
                    const corpo = (
                        <>
                            <Icon size={22} />
                            <span>
                                <strong>{selo.titulo}</strong>
                                {selo.texto}
                            </span>
                        </>
                    );
                    return (
                        <li key={selo.id}>
                            {selo.link ? <a href={selo.link}>{corpo}</a> : corpo}
                        </li>
                    );
                })}
            </ul>

            {sequencia.map((id) => {
                if (id === "categorias") {
                    const nomes = (nome) => String(nome || "").trim().split(/\s+/);
                    return (
                        <section key={id} className="lj-sec lj-sec-cats" data-bloco="categorias">
                            {tituloCats ? <h2 className="lj-center">{tituloCats}</h2> : null}
                            <div className="lj-cats-grid">
                                {(cfg.categoriasDestaque || []).map((cat) => {
                                    const partes = nomes(cat.nome);
                                    return (
                                        <Link
                                            key={cat.id}
                                            to={linkCategoria(cat)}
                                            className="lj-cat-tile"
                                            style={{ background: cat.cor }}
                                        >
                                            <span className="lj-cat-nome">
                                                {partes.length === 2 ? <>{partes[0]}<br />{partes[1]}</> : cat.nome}
                                            </span>
                                            {cat.icone ? <img src={cat.icone} alt="" className="lj-cat-ico" /> : <ArteCategoria id={cat.id} />}
                                        </Link>
                                    );
                                })}
                            </div>
                        </section>
                    );
                }
                if (id.startsWith("vitrine:")) {
                    const vitrine = vitrines.find((item) => item.id === id.slice(8));
                    return vitrine ? <Carrossel key={id} vitrine={vitrine} produtos={vitrine.itens} cfg={cfg} /> : null;
                }
                if (id === "video") {
                    return <VideoDestaque key={id} cfg={cfg} lista={lista} />;
                }
                if (id === "newsletter") {
                    return <CaixaNewsletter key={id} cfg={cfg} />;
                }
                if (id === "marcas") {
                    return (
                        <section key={id} className="lj-sec" data-bloco="marcas">
                            <div className="lj-sec-head">
                                <h2>{t.escolhaMarca || "Escolha pela marca"}</h2>
                                <div className="lj-arrows">
                                    <button type="button" disabled={marcaIni <= 0} onClick={() => setMarcaIni((n) => Math.max(0, n - 1))}>
                                        <ChevronLeft size={18} />
                                    </button>
                                    <button
                                        type="button"
                                        disabled={marcaIni + 5 >= marcas.length}
                                        onClick={() => setMarcaIni((n) => n + 1)}
                                    >
                                        <ChevronRight size={18} />
                                    </button>
                                </div>
                            </div>
                            <div className="lj-marcas">
                                {marcasVisiveis.map((nome) => (
                                    <Link key={nome} to={`/busca?q=${encodeURIComponent(nome)}`} className="lj-marca">
                                        {nome}
                                    </Link>
                                ))}
                            </div>
                        </section>
                    );
                }
                if (id === "instagram") {
                    return <FeedInstagram key={id} cfg={cfg} />;
                }
                if (id === "blog") {
                    return <FeedBlog key={id} cfg={cfg} />;
                }
                if (id === "depoimentos") {
                    return <LojaDepoimentos key={id} cfg={cfg} />;
                }
                return null;
            })}

            <div className="lj-minis">
                {(cfg.miniBanners || []).filter((banner) => banner.ativo && banner.imagem).map((banner) => (
                    <Link key={banner.id} to={banner.link || "/"} className="lj-mini" aria-label={banner.titulo}>
                        <img src={banner.imagem} alt={banner.titulo} />
                    </Link>
                ))}
            </div>
        </>
    );
}
