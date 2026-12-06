import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Tag } from "lucide-react";

import { brl, fimOferta, precoVenda, produtosBaixou, urlProduto, visualProdutoLoja } from "../../constants/loja";

export function CronometroOferta({ ofertas }) {
    const diario = Number(ofertas?.timer) === 2;
    const fim = fimOferta(ofertas);
    const [agora, setAgora] = useState(() => Date.now());

    useEffect(() => {
        if (!fim) {
            return undefined;
        }
        const id = window.setInterval(() => setAgora(Date.now()), diario ? 40 : 1000);
        return () => window.clearInterval(id);
    }, [fim, diario]);

    const resta = fim - agora;
    if (!fim || resta <= 0) {
        return null;
    }
    const total = Math.floor(resta / 1000);
    const dias = Math.floor(total / 86400);
    const horas = Math.floor((total % 86400) / 3600);
    const minutos = Math.floor((total % 3600) / 60);
    const segundos = total % 60;
    const relogio = [horas, minutos, segundos].map((n) => String(n).padStart(2, "0")).join(":");
    const ms = String(resta % 1000).padStart(3, "0");
    return (
        <span className="lj-oferta-timer">
            {diario ? `${relogio}.${ms}` : (dias > 0 ? `${dias}d ${relogio}` : relogio)}
        </span>
    );
}

export function TarjaOferta({ ofertas, desconto, estoque }) {
    if (ofertas?.ativo === false) {
        return null;
    }
    return (
        <div className="lj-oferta-box">
            <Tag size={16} />
            <div>
                <strong>{ofertas?.texto || "Ofertas"}</strong>
                <span>{ofertas?.subtitulo || "Por tempo limitado"}</span>
            </div>
            <CronometroOferta ofertas={ofertas} />
            {desconto ? <em>{desconto}% OFF</em> : null}
            {estoque != null ? <em>Restam {estoque}</em> : null}
        </div>
    );
}

export function BotaoBaixou({ cfg }) {
    const { pathname } = useLocation();
    const [aberto, setAberto] = useState(false);
    const ofertas = cfg.ofertas || {};
    const pagina = pathname === "/"
        || pathname.startsWith("/busca")
        || pathname.startsWith("/c/")
        || pathname.startsWith("/p/");
    const itens = pagina && ofertas.baixou !== false ? produtosBaixou() : [];
    if (!itens.length) {
        return null;
    }
    return (
        <aside className={`lj-baixou${ofertas.baixouMobile !== false ? " is-mobile" : ""}`}>
            {aberto ? (
                <div className="lj-baixou-painel">
                    <strong>Baixou!</strong>
                    {itens.map((produto) => {
                        const visual = visualProdutoLoja(produto);
                        return (
                            <Link key={produto.id} to={urlProduto(produto)} onClick={() => setAberto(false)}>
                                {visual.img ? <img src={visual.img} alt="" /> : <span>{visual.emoji}</span>}
                                <em>
                                    <b>{produto.nome}</b>
                                    <s>{brl(produto.preco)}</s>
                                    {brl(precoVenda(produto))}
                                </em>
                            </Link>
                        );
                    })}
                </div>
            ) : null}
            <button type="button" className="lj-baixou-btn" onClick={() => setAberto((v) => !v)}>
                Baixou!
            </button>
        </aside>
    );
}
