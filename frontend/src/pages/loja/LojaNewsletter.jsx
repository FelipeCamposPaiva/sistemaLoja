import { useEffect, useState } from "react";
import { Bell, Mail, Percent, Send, Star, X } from "lucide-react";

import { assinarNewsletter } from "../../constants/loja";
import "../../styles/pages/loja-news.css";

const POPUP_KEY = "erp-loja-news-popup";
const ARTE_NEWS = "/loja/newsletter-envelope.png";
const TEXTO_PADRAO = "Receba em seu e-mail novidades, promoções exclusivas, lançamentos e muito mais!";

const BENEFICIOS = [
    { Icon: Percent, titulo: "Promoções", linha: "Exclusivas" },
    { Icon: Bell, titulo: "Lançamentos", linha: "em 1ª mão" },
    { Icon: Star, titulo: "Novidades", linha: "da Loja" }
];

function useAssinatura() {
    const [email, setEmail] = useState("");
    const [feito, setFeito] = useState(false);
    const [erro, setErro] = useState("");

    function enviar(evento) {
        evento.preventDefault();
        const resultado = assinarNewsletter(email);
        if (!resultado.ok) {
            setErro("Informe um e-mail válido.");
            return;
        }
        setErro("");
        setFeito(true);
    }

    return { email, setEmail, feito, erro, enviar };
}

function TextoNews({ texto }) {
    const base = String(texto || "").trim();
    if (base && base !== TEXTO_PADRAO) {
        return <p>{base}</p>;
    }
    return (
        <p>
            Receba em seu e-mail <strong>novidades</strong>, <strong>promoções exclusivas</strong>, <strong>lançamentos</strong> e muito mais!
        </p>
    );
}

export function CaixaNewsletter({ cfg, categoria }) {
    const news = cfg.newsletter || {};
    const { email, setEmail, feito, erro, enviar } = useAssinatura();
    if (news.ativo === false) {
        return null;
    }
    const cupom = String(news.cupom || "").trim();

    return (
        <section className={categoria ? "lj-news lj-news-cat" : "lj-news"}>
            <strong><Mail size={16} /> {news.titulo || "Fique por dentro!"}</strong>
            {feito ? (
                cupom ? (
                    <p className="lj-news-cupom"><span>Seu cupom:</span> <strong>{cupom}</strong></p>
                ) : (
                    <p>{news.sucesso || "Tudo certo! Agora é só aproveitar 😉"}</p>
                )
            ) : (
                <>
                    <TextoNews texto={news.texto} />
                    <form onSubmit={enviar}>
                        <input
                            type="email"
                            name="email"
                            value={email}
                            placeholder={news.placeholder || "Digite seu e-mail"}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                        <button type="submit" aria-label="Assinar"><Send size={16} /></button>
                    </form>
                    {erro ? <small>{erro}</small> : null}
                </>
            )}
        </section>
    );
}

export function PopupNewsletter({ cfg }) {
    const news = cfg.newsletter || {};
    const [aberto, setAberto] = useState(false);
    const imagem = String(news.imagem || "").trim();
    const { email, setEmail, feito, erro, enviar } = useAssinatura();
    const cupom = String(news.cupom || "").trim();

    useEffect(() => {
        if (news.ativo === false || news.popup === false) {
            return undefined;
        }
        const ate = Number(localStorage.getItem(POPUP_KEY) || 0);
        if (ate > Date.now()) {
            return undefined;
        }
        const espera = Math.max(0, Number(news.popupSegundos) || 30) * 1000;
        const timer = window.setTimeout(() => setAberto(true), espera);
        return () => window.clearTimeout(timer);
    }, [news.ativo, news.popup, news.popupSegundos]);

    function fechar() {
        localStorage.setItem(POPUP_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
        setAberto(false);
    }

    if (!aberto) {
        return null;
    }

    return (
        <div className="lj-news-overlay" role="presentation" onClick={fechar}>
            <div
                className={imagem ? "lj-news-pop is-img" : "lj-news-pop"}
                role="dialog"
                aria-modal="true"
                aria-label={news.titulo || "Newsletter"}
                onClick={(evento) => evento.stopPropagation()}
            >
                <button type="button" className="lj-news-x" onClick={fechar} aria-label="Fechar"><X size={18} /></button>
                <div className="lj-news-arte">
                    <img className={imagem ? "" : "is-marca"} src={imagem || ARTE_NEWS} alt="" />
                </div>
                <div className="lj-news-corpo">
                    <h2>
                        <span className="lj-news-brilho" aria-hidden="true">✦</span>
                        {news.titulo || "Fique por dentro!"}
                        <span className="lj-news-brilho" aria-hidden="true">✦</span>
                    </h2>
                    {feito ? (
                        cupom ? (
                            <p className="lj-news-cupom"><span>Seu cupom:</span> <strong>{cupom}</strong></p>
                        ) : (
                            <p>{news.sucesso || "Tudo certo! Agora é só aproveitar 😉"}</p>
                        )
                    ) : (
                        <>
                            <TextoNews texto={news.texto} />
                            <form className="lj-news-campo" onSubmit={enviar}>
                                <Mail size={18} />
                                <input
                                    type="email"
                                    name="email"
                                    value={email}
                                    placeholder={news.placeholder || "Digite seu e-mail"}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    aria-label="E-mail"
                                />
                                <button type="submit" aria-label="Assinar"><Send size={18} /></button>
                            </form>
                            {erro ? <small>{erro}</small> : null}
                        </>
                    )}
                    <div className="lj-news-bens">
                        {BENEFICIOS.map((item) => (
                            <div key={item.titulo} className="lj-news-ben">
                                <item.Icon size={22} strokeWidth={2.1} />
                                <strong>{item.titulo}</strong>
                                <span>{item.linha}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
