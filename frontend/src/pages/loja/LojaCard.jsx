import { Link } from "react-router-dom";
import { FaWhatsapp } from "react-icons/fa";
import { Heart, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import {
    addCarrinho,
    bandeiraProduto,
    ehPersonalizado,
    brl,
    campanhaDoProduto,
    lerDesejos,
    linkWhatsAppProduto,
    normalizarTexto,
    precoPix,
    precoVenda,
    produtoComVariacao,
    produtoEmOferta,
    toggleDesejo,
    urlProduto,
    variacoesProduto,
    visualProdutoLoja
} from "../../constants/loja";
import { emPromocao, pctOff } from "../../constants/precoPromocional";

export default function LojaCard({ produto, cfg, compacto }) {
    const [qtd, setQtd] = useState(1);
    const [fav, setFav] = useState(() => lerDesejos().includes(String(produto.id)));
    const visual = visualProdutoLoja(produto);
    const preco = precoVenda(produto);
    const promo = emPromocao(produto);
    const off = promo ? Math.round(pctOff(produto.preco, produto.precoPromocional) || Number(produto.descontoPercentual) || 0) : 0;
    const pix = precoPix(produto, cfg);
    const t = cfg.textos || {};
    const lista = cfg.listagem || {};
    const opcoes = lista.variacoes === false ? [] : variacoesProduto(produto);
    const temVariacao = produtoComVariacao(produto);
    const perso = cfg.personalizador?.ativo !== false && ehPersonalizado(produto, cfg);
    const soDetalhe = perso || temVariacao || normalizarTexto(lista.textoBotao) === "ir para o produto";
    const rotuloBotao = perso && cfg.personalizador?.botao
        ? cfg.personalizador.botao
        : (temVariacao ? "mais detalhes" : (lista.textoBotao || t.adicionar || "Adicionar"));
    const faixa = bandeiraProduto(produto, lista);
    const parcela = preco > 0 ? preco / 12 : 0;
    const oferta = produtoEmOferta(produto, cfg) && Number(cfg.ofertas?.listagem) >= 1;
    const campanha = campanhaDoProduto(produto, cfg);

    useEffect(() => {
        function sync() {
            setFav(lerDesejos().includes(String(produto.id)));
        }
        window.addEventListener("erp-loja-desejos", sync);
        return () => window.removeEventListener("erp-loja-desejos", sync);
    }, [produto.id]);

    return (
        <article className={`lj-card${compacto ? " is-compact" : ""}${lista.imagemQuadrada !== false ? " is-quadrada" : ""}${lista.fixarBotao !== false ? " is-fixo" : ""}`}>
            <Link to={urlProduto(produto)} className="lj-card-foto" style={{ background: visual.bg }}>
                {visual.img ? <img src={visual.img} alt="" /> : <span>{visual.emoji}</span>}
                {oferta ? <span className="lj-oferta-tarja">{cfg.ofertas?.texto || "Ofertas"}</span> : null}
                {faixa?.titulo ? (
                    <span className="lj-bandeira">
                        <b>{faixa.titulo}</b>
                        {faixa.descricao ? <small>{faixa.descricao}</small> : null}
                    </span>
                ) : null}
                {perso && cfg.personalizador?.bandeira ? (
                    <span className="lj-bandeira"><b>{cfg.personalizador.bandeira}</b></span>
                ) : null}
                {opcoes.length ? (
                    <span className="lj-vars">
                        {opcoes.map((opcao) => <em key={opcao}>{opcao}</em>)}
                    </span>
                ) : null}
                {cfg.tema?.desejos !== false ? (
                    <button
                        type="button"
                        className={`lj-heart${fav ? " is-on" : ""}`}
                        aria-label={t.desejos || "Desejos"}
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleDesejo(produto.id);
                        }}
                    >
                        <Heart size={16} fill={fav ? "currentColor" : "none"} />
                    </button>
                ) : null}
            </Link>
            {campanha ? (
                campanha.link
                    ? <Link to={campanha.link} className="lj-prog">{campanha.nome}</Link>
                    : <span className="lj-prog">{campanha.nome}</span>
            ) : null}
            <Link to={urlProduto(produto)} className="lj-card-nome" title={produto.nome}>
                {produto.nome}
            </Link>
            <div className="lj-card-preco">
                {lista.esconderPreco ? null : (
                    <>
                        {promo ? <s className="lj-preco-de">{brl(produto.preco)}</s> : null}
                        <strong>{brl(preco)}</strong>
                        {off ? <em className="lj-off">{off}% OFF</em> : null}
                    </>
                )}
                {lista.esconderParcelado || parcela <= 0 ? null : (
                    <small className="lj-parcela">12x de {brl(parcela)}</small>
                )}
                {lista.esconderAvista || !cfg.pix?.ativo ? null : (
                    <small>{brl(pix)} {t.pixTxt || "no pix"}</small>
                )}
            </div>
            {compacto ? null : (
                <div className="lj-card-rodape">
                    {soDetalhe ? (
                        <Link to={urlProduto(produto)} className="lj-add">{rotuloBotao}</Link>
                    ) : (
                        <div className="lj-card-acoes">
                            <div className="lj-qty">
                                <button type="button" onClick={() => setQtd((n) => Math.max(1, n - 1))} aria-label="Menos">
                                    <Minus size={12} />
                                </button>
                                <span>{qtd}</span>
                                <button type="button" onClick={() => setQtd((n) => n + 1)} aria-label="Mais">
                                    <Plus size={12} />
                                </button>
                            </div>
                            <button type="button" className="lj-add" onClick={() => addCarrinho(produto, qtd)}>
                                {rotuloBotao}
                            </button>
                        </div>
                    )}
                    {lista.whatsapp !== false && lista.whatsappLista !== false ? (
                        <a className="lj-wa" href={linkWhatsAppProduto(produto, cfg)} target="_blank" rel="noopener noreferrer">
                            {lista.whatsappTxt || t.comprarWhatsapp || "Comprar pelo whatsapp"} <FaWhatsapp />
                        </a>
                    ) : null}
                </div>
            )}
        </article>
    );
}
