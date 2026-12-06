import { useEffect, useState } from "react";
import { FaInstagram } from "react-icons/fa";

import { carregarInstagram, gradeInstagram, hrefRede, usuarioInstagram } from "../../constants/loja";
import "../../styles/pages/loja-insta.css";

function feedLigado(cfg) {
    return cfg.tema?.instagram !== false && cfg.redes?.instaF !== false && hrefRede(cfg.redes?.instagram);
}

function vitrineLigada(cfg) {
    const modo = cfg.redes?.instaV;
    return feedLigado(cfg) && (modo === 1 || modo === 2 || modo === true || modo === "1" || modo === "2");
}

function rodapeLigado(cfg) {
    return feedLigado(cfg) && cfg.redes?.instaR !== false;
}

function useFeedInstagram(cfg, ligado) {
    const token = String(cfg.redes?.instaT || "").trim();
    const [dados, setDados] = useState(null);

    useEffect(() => {
        if (!ligado || !token) {
            setDados(null);
            return undefined;
        }
        let vivo = true;
        carregarInstagram(token)
            .then((res) => {
                if (vivo) {
                    setDados(res);
                }
            })
            .catch(() => {
                if (vivo) {
                    setDados({ ok: false });
                }
            });
        return () => {
            vivo = false;
        };
    }, [ligado, token]);

    return dados;
}

export function FeedInstagram({ cfg, rodape = false }) {
    const ligado = rodape ? rodapeLigado(cfg) : vitrineLigada(cfg);
    const dados = useFeedInstagram(cfg, ligado);
    if (!ligado) {
        return null;
    }
    const usuario = dados?.username || usuarioInstagram(cfg.redes.instagram);
    const visiveis = gradeInstagram(cfg.redes?.instaQ)[0];
    const posts = (dados?.ok ? dados.posts || [] : []).slice(0, visiveis);
    const href = hrefRede(cfg.redes.instagram);
    const destacado = Number(cfg.redes?.instaM) === 2 && dados?.ok;
    if (rodape && !posts.length) {
        return null;
    }

    return (
        <section className={rodape ? "lj-insta is-rodape" : "lj-sec lj-insta"}>
            {rodape ? null : <h2 className="lj-center">{cfg.textos?.instagram || "Gostou? Segue a gente"}</h2>}
            {destacado ? (
                <div className="lj-insta-perfil">
                    {dados.foto ? <img src={dados.foto} alt="" /> : <FaInstagram />}
                    <div>
                        <strong>{dados.nome || usuario}</strong>
                        <a href={href} target="_blank" rel="noopener noreferrer">@{usuario}</a>
                        {dados.seguidores ? <span>{dados.seguidores} seguidores</span> : null}
                    </div>
                    <a className="lj-insta-btn" href={href} target="_blank" rel="noopener noreferrer">Seguir</a>
                </div>
            ) : (
                <a className="lj-insta-user" href={href} target="_blank" rel="noopener noreferrer">@{usuario}</a>
            )}
            {posts.length ? (
                <ul className="lj-insta-grid">
                    {posts.map((post) => (
                        <li key={post.id || post.link}>
                            <a href={post.link || href} target="_blank" rel="noopener noreferrer">
                                <img src={post.imagem} alt="" />
                            </a>
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    );
}

export function FacebookBox({ cfg }) {
    const href = hrefRede(cfg.redes?.facebook);
    const ativo = cfg.redes?.facebookBox !== false && !!href;

    useEffect(() => {
        if (!ativo) {
            return undefined;
        }
        const existente = document.getElementById("fb-sdk");
        if (existente) {
            window.FB?.XFBML?.parse();
            return undefined;
        }
        const script = document.createElement("script");
        script.id = "fb-sdk";
        script.async = true;
        script.crossOrigin = "anonymous";
        script.src = "https://connect.facebook.net/pt_BR/sdk.js#xfbml=1&version=v20.0";
        script.onload = () => window.FB?.XFBML?.parse();
        document.body.appendChild(script);
        return undefined;
    }, [ativo]);

    if (!ativo) {
        return null;
    }

    return (
        <div className="lj-fb">
            <div
                className="fb-page"
                data-href={href}
                data-width="340"
                data-height="180"
                data-small-header="false"
                data-adapt-container-width="true"
                data-hide-cover="false"
                data-show-facepile="true"
            />
        </div>
    );
}
