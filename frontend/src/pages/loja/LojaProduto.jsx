import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Heart, Minus, Plus } from "lucide-react";
import { FaFacebook, FaWhatsapp } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";

import {
    addCarrinho,
    brl,
    catalogoVitrine,
    ehMetroQuadrado,
    ehPersonalizado,
    lerDesejos,
    linkWhatsAppProduto,
    precoPix,
    precoVenda,
    produtoEmOferta,
    produtoPorId,
    rotuloDesconto,
    toggleDesejo,
    visualProdutoLoja
} from "../../constants/loja";
import {
    abasDaDescricao,
    aindaVale,
    dataMarcada,
    diasAte,
    eixosProduto,
    escolhaInicial,
    fotosDoProduto,
    guardarArquivoPersonalizacao,
    htmlSeguro,
    lerMarcadores
} from "../../constants/produtoLoja";
import { blocoAtivo, ordemDaPagina } from "../../constants/ordemLoja";
import { emPromocao, pctOff } from "../../constants/precoPromocional";
import LojaCard from "./LojaCard";
import LojaGaleria from "./LojaGaleria";
import { TarjaOferta } from "./LojaPromocoes";
import "../../styles/pages/loja-produto.css";

function Contagem({ ate }) {
    const [agora, setAgora] = useState(Date.now());
    useEffect(() => {
        const id = setInterval(() => setAgora(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);
    const diff = Math.max(0, ate.getTime() - agora);
    const dias = Math.floor(diff / 86400000);
    const horas = Math.floor((diff % 86400000) / 3600000);
    const min = Math.floor((diff % 3600000) / 60000);
    const seg = Math.floor((diff % 60000) / 1000);
    return <strong className="lj-pg-conta">{dias}d {String(horas).padStart(2, "0")}h {String(min).padStart(2, "0")}m {String(seg).padStart(2, "0")}s</strong>;
}

export default function LojaProduto() {
    const { cfg } = useOutletContext();
    const { id } = useParams();
    const navigate = useNavigate();
    const produto = produtoPorId(id);
    const pg = cfg.pagina || {};
    const calc = cfg.calculadoraM2 || {};
    const persoCfg = cfg.personalizador || {};
    const eixos = eixosProduto(produto || {});
    const [qtd, setQtd] = useState(1);
    const [fav, setFav] = useState(() => lerDesejos().includes(String(id)));
    const [altura, setAltura] = useState("");
    const [largura, setLargura] = useState("");
    const [escolha, setEscolha] = useState(() => escolhaInicial(eixos, pg.variacaoAuto));
    const [avisoVar, setAvisoVar] = useState("");
    const [campos, setCampos] = useState({});
    const [arquivos, setArquivos] = useState({});
    const [erroPerso, setErroPerso] = useState("");
    const [cep, setCep] = useState("");
    const [frete, setFrete] = useState(null);
    const [pagos, setPagos] = useState(pg.pagamentoCompacto === false);
    const [descAberta, setDescAberta] = useState(Number(pg.descricaoModo) !== 2);
    const [aba, setAba] = useState(0);
    const [tabelaAberta, setTabelaAberta] = useState(false);
    const visual = visualProdutoLoja(produto || {});
    const t = cfg.textos || {};
    const relacionados = useMemo(() => {
        if (!produto) {
            return [];
        }
        return catalogoVitrine()
            .filter((p) => p.id !== produto.id && p.grupo === produto.grupo)
            .slice(0, 5);
    }, [produto]);

    if (!produto) {
        return (
            <section className="lj-sec">
                <h1>Produto não encontrado</h1>
                <Link to="/">Voltar à loja</Link>
            </section>
        );
    }

    const precoBase = precoVenda(produto);
    const precoVar = Object.values(escolha).reduce((acc, opcao) => (opcao?.preco > 0 ? Number(opcao.preco) : acc), 0);
    const preco = precoVar > 0 ? precoVar : precoBase;
    const promo = emPromocao(produto);
    const off = promo ? Math.round(pctOff(produto.preco, produto.precoPromocional) || Number(produto.descontoPercentual) || 0) : 0;
    const pix = precoPix({ ...produto, preco, precoPromocional: precoVar > 0 ? preco : produto.precoPromocional }, cfg);
    const m2 = calc.ativo !== false && ehMetroQuadrado(produto, cfg);
    const perso = persoCfg.ativo !== false && ehPersonalizado(produto, cfg);
    const peca = Math.max(0.01, Number(calc.altura || 1) * Number(calc.largura || 1));
    const areaCliente = Number(altura || 0) * Number(largura || 0);
    const qtdPecas = areaCliente > 0 ? Math.max(1, Math.ceil(areaCliente / peca)) : 1;
    const qtdFinal = m2 ? qtdPecas : qtd;
    const total = preco * qtdFinal;
    const marcadores = lerMarcadores(produto.descricao || "");
    const abas = abasDaDescricao(marcadores.corpo);
    const dataValidade = dataMarcada(marcadores.validade);
    const dataLancamento = dataMarcada(marcadores.lancamento);
    const mostraValidade = pg.validade === true && aindaVale(dataValidade);
    const mostraPrevenda = pg.prevenda !== false && aindaVale(dataLancamento);
    const linkExterno = pg.linkExterno !== false ? marcadores.link : "";
    const vistaManual = Number(pg.aVistaModo) === 2;
    const descontoVista = vistaManual ? Number(pg.aVistaDesc || 0) : Number(cfg.pix?.desconto || 0);
    const textoVista = vistaManual ? (pg.aVistaTxt || "no pix") : (t.pixTxt || "no pix");
    const valorVista = vistaManual ? Math.round(preco * (1 - descontoVista / 100) * 100) / 100 : pix;
    const destacaVista = pg.aVista !== false && descontoVista > 0 && (vistaManual || cfg.pix?.ativo);
    const disponibilidade = String(t.disponivel ?? "Disponível").trim();
    const nomeBaixo = String(produto.nome || "").toLowerCase();
    const escolhidos = Object.values(escolha).map((opcao) => String(opcao?.nome || "").toLowerCase());
    const camposPerso = perso
        ? (persoCfg.campos || []).filter((campo) => {
            const palavra = String(campo.palavra || "").trim().toLowerCase();
            if (palavra && !nomeBaixo.includes(palavra)) {
                return false;
            }
            const filtros = (campo.variacoes || []).map((item) => String(item || "").trim().toLowerCase()).filter(Boolean);
            if (!filtros.length) {
                return true;
            }
            return filtros.some((filtro) => escolhidos.includes(filtro));
        })
        : [];
    const tabelaPalavra = (pg.tabelas || []).find((item) => {
        const palavra = String(item.palavra || "").trim().toLowerCase();
        return palavra && item.imagem && nomeBaixo.includes(palavra);
    });
    const tabelaHtml = pg.tabelaProduto !== false ? marcadores.tabela : "";
    const mostraTabela = pg.tabela !== false && (tabelaPalavra || tabelaHtml);
    const envios = (cfg.envios || []).filter((envio) => envio.ativo !== false);
    const formas = (cfg.pagamentos || []).filter((forma) => forma.ativo !== false && forma.id !== "pix");

    function adicionar() {
        if (eixos.length && eixos.some((_, indice) => !escolha[indice])) {
            setAvisoVar(pg.variacaoTxt || "Primeiro você deve escolher uma opção.");
            return;
        }
        const faltando = camposPerso.find((campo, indice) => {
            const preso = (campo.variacoes || []).some((item) => String(item || "").trim());
            if (!campo.obrigatorio || preso || Number(campo.tipo) === 2) {
                return false;
            }
            return !String(campos[indice] || "").trim();
        });
        if (faltando) {
            setErroPerso(`Preencha ${faltando.titulo}.`);
            return;
        }
        if (linkExterno) {
            window.location.href = linkExterno;
            return;
        }
        const texto = camposPerso.map((campo, indice) => {
            if (Number(campo.tipo) === 2) {
                return arquivos[indice] ? `${campo.titulo}: ${arquivos[indice]}` : "";
            }
            const valor = String(campos[indice] || "").trim();
            return valor ? `${campo.titulo}: ${valor}` : "";
        }).filter(Boolean).join(" | ");
        const variacao = Object.values(escolha).map((opcao) => opcao?.nome).filter(Boolean).join(" / ");
        addCarrinho(produto, qtdFinal, {
            preco,
            personalizacao: [variacao, texto].filter(Boolean).join(" · "),
            medidas: m2 ? `${altura || 0}m x ${largura || 0}m = ${qtdFinal} ${calc.objeto || "m²"}` : ""
        });
        if (cfg.tema?.carrinhoLateral === false) {
            navigate("/carrinho");
        }
    }

    function calcularFrete(evento) {
        evento.preventDefault();
        const digitos = cep.replace(/\D/g, "");
        if (digitos.length !== 8) {
            setFrete({ erro: "Informe um CEP com 8 números." });
            return;
        }
        setFrete({ cep: digitos, envios });
    }

    const blocoPreco = (
        <p className="lj-produto-preco">
            {promo ? <s className="lj-preco-de">{brl(produto.preco)}</s> : null}
            {brl(preco)}
            {m2 ? <small> / {calc.txt || "m²"}</small> : null}
            {off ? <em className="lj-off">{off}% OFF</em> : null}
        </p>
    );
    const blocoVista = destacaVista ? (
        <p className="lj-pix lj-pg-vista">
            <span className="lj-pg-pix">PIX</span>
            {brl(valorVista)} {textoVista}
            {descontoVista ? <small> ({descontoVista}%)</small> : null}
        </p>
    ) : null;

    return (
        <section className="lj-sec lj-produto">
            <div className="lj-produto-grid">
                <LojaGaleria
                    fotos={fotosDoProduto(produto)}
                    visual={visual}
                    modelo={pg.fotosModelo}
                    largura={pg.imagem}
                    alturaMini={pg.fotosAltura}
                />
                <div>
                    {pg.compartilhar !== false ? (
                        <div className="lj-pg-share">
                            <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><FaFacebook /></a>
                            <a href={`https://wa.me/?text=${encodeURIComponent(`${produto.nome} ${window.location.href}`)}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><FaWhatsapp /></a>
                            <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(produto.nome)}`} target="_blank" rel="noopener noreferrer" aria-label="X"><FaXTwitter /></a>
                        </div>
                    ) : null}
                    <p className="lj-muted">
                        {t.codigo || "Cód"} {produto.sku || produto.id} · {produto.grupo}
                        {produto.marca ? ` · ${produto.marca}` : ""}
                    </p>
                    <h1>{produto.nome}</h1>
                    {pg.descricaoCurta !== false && marcadores.curta ? (
                        <div className="lj-pg-curta" dangerouslySetInnerHTML={{ __html: htmlSeguro(marcadores.curta) }} />
                    ) : null}
                    {mostraPrevenda ? (
                        <div className="lj-pg-prevenda">
                            <strong>{pg.prevendaTxt || "Pré-Venda"}</strong>
                            <span>{pg.prevendaTxt2 || "Lançamento:"} {marcadores.lancamento}</span>
                            {pg.prevendaContagem !== false ? <Contagem ate={dataLancamento} /> : null}
                            {pg.prevendaTxt3 ? <p>{pg.prevendaTxt3}</p> : null}
                        </div>
                    ) : null}
                    {destacaVista ? blocoVista : null}
                    {blocoPreco}
                    {destacaVista ? null : blocoVista}
                    {produtoEmOferta(produto, cfg) && Number(cfg.ofertas?.pagina) >= 1 ? (
                        <TarjaOferta
                            ofertas={cfg.ofertas}
                            desconto={Number(cfg.ofertas?.pagina) >= 2 && off ? off : 0}
                            estoque={Number(cfg.ofertas?.pagina) >= 2 && cfg.gerais?.mostrarEstoque ? produto.estoque : null}
                        />
                    ) : null}
                    {cfg.checkout?.progressivo !== false && (Number(cfg.checkout?.progressivoOnde) !== 1 || /desconto progressivo/i.test(`${produto.nome} ${produto.grupo} ${produto.categoria}`) || String(produto.nome || "").toLowerCase().includes(String(cfg.checkout?.progressivoPalavra || "").toLowerCase())) ? (
                        <div className="lj-cupom">
                            {cfg.checkout.progressivoNome ? <strong>{cfg.checkout.progressivoNome}</strong> : null}
                            {Number(cfg.checkout?.progressivoOnde) === 1 ? <Link to="/c/Desconto%20progressivo">Ver categoria</Link> : null}
                            {(cfg.checkout.niveis || []).map((nivel) => (
                                <span key={nivel.codigo}>
                                    {Number(cfg.checkout.progressivoQuando) === 2 ? `${brl(nivel.minimo)}+` : `${nivel.minimo}+ un.`} = {nivel.codigo} {rotuloDesconto(nivel.desconto, Number(cfg.checkout.progressivoTipo) === 2)}
                                </span>
                            ))}
                        </div>
                    ) : null}
                    <p className="lj-muted">
                        {disponibilidade ? <span>{disponibilidade}</span> : null}
                        {cfg.gerais.mostrarEstoque && !(produtoEmOferta(produto, cfg) && Number(cfg.ofertas?.estoque) === 2)
                            ? <span>{disponibilidade ? " · " : ""}Estoque: {produto.estoque}</span>
                            : null}
                        {mostraValidade ? (
                            <span>
                                {" · "}{pg.validadeTxt || "Validade:"} {marcadores.validade}
                                {diasAte(dataValidade) <= Number(pg.validadeDias || 30) ? ` · ${pg.validadeAviso || "Perto do vencimento"}` : ""}
                            </span>
                        ) : null}
                    </p>

                    {eixos.length ? (
                        <div className="lj-pg-vars">
                            {eixos.map((eixo, indice) => (
                                <div key={eixo.nome}>
                                    <strong>
                                        {eixo.nome}
                                        {pg.variacaoNome !== false && escolha[indice]?.nome ? `: ${escolha[indice].nome}` : ""}
                                    </strong>
                                    <div className="lj-pg-opcoes">
                                        {eixo.opcoes.map((opcao) => (
                                            <button
                                                key={opcao.nome}
                                                type="button"
                                                className={escolha[indice]?.nome === opcao.nome ? "is-on" : ""}
                                                onClick={() => {
                                                    setEscolha((atual) => ({ ...atual, [indice]: opcao }));
                                                    setAvisoVar("");
                                                }}
                                            >
                                                {pg.variacaoMiniatura !== false && opcao.imagem
                                                    ? <img src={opcao.imagem} alt={opcao.nome} />
                                                    : opcao.nome}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                            {avisoVar ? <p className="lj-pg-aviso">{avisoVar}</p> : null}
                        </div>
                    ) : null}

                    {m2 ? (
                        <div className="lj-box lj-calc">
                            <h3>Calculadora {calc.txt || "m²"}</h3>
                            <p>{calc.duvida || "Informe as medidas em metros."}</p>
                            <div className="lj-calc-grid">
                                <label>
                                    {calc.alturaTxt || "Altura (m)"}
                                    <input type="number" min="0.01" step="0.01" value={altura} placeholder="1,50" onChange={(e) => setAltura(e.target.value)} />
                                </label>
                                <label>
                                    {calc.larguraTxt || "Largura (m)"}
                                    <input type="number" min="0.01" step="0.01" value={largura} placeholder="0,70" onChange={(e) => setLargura(e.target.value)} />
                                </label>
                            </div>
                            <p className="lj-calc-result">{qtdFinal} {calc.objeto || "Metro Quadrado"} · {brl(total)}</p>
                            {/^https?:\/\//i.test(String(calc.link || "")) ? <a href={calc.link}>Dúvidas sobre as medidas</a> : null}
                        </div>
                    ) : (
                        <div className="lj-card-acoes">
                            <div className="lj-qty">
                                <button type="button" onClick={() => setQtd((n) => Math.max(1, n - 1))}><Minus size={12} /></button>
                                <span>{qtd}</span>
                                <button type="button" onClick={() => setQtd((n) => n + 1)}><Plus size={12} /></button>
                            </div>
                            {linkExterno ? (
                                <a className="lj-add" href={linkExterno}>{perso && persoCfg.botao ? persoCfg.botao : (t.adicionar || "Adicionar")}</a>
                            ) : (
                                <button type="button" className="lj-add" onClick={adicionar}>{perso && persoCfg.botao ? persoCfg.botao : (t.adicionar || "Adicionar")}</button>
                            )}
                        </div>
                    )}

                    {camposPerso.length ? (
                        <div className="lj-box lj-perso">
                            {persoCfg.observacao ? <p>{persoCfg.observacao}</p> : null}
                            {camposPerso.map((campo, indice) => (
                                <label key={`${campo.titulo}-${indice}`}>
                                    {campo.titulo}
                                    {Number(campo.tipo) === 2 ? (
                                        <input
                                            type="file"
                                            accept={String(campo.formatos || "JPG, PNG, PDF").split(",").flatMap((item) => {
                                                const ext = item.trim().toLowerCase();
                                                if (!ext) return [];
                                                return ext === "jpg" ? [".jpg", ".jpeg"] : [`.${ext}`];
                                            }).join(",")}
                                            onChange={(e) => {
                                                const arquivo = e.target.files?.[0];
                                                setArquivos((atual) => ({ ...atual, [indice]: arquivo?.name || "" }));
                                                guardarArquivoPersonalizacao(arquivo);
                                            }}
                                        />
                                    ) : (
                                        <input
                                            value={campos[indice] || ""}
                                            maxLength={Number(campo.limite) || 300}
                                            placeholder={campo.placeholder || ""}
                                            onChange={(e) => setCampos((atual) => ({ ...atual, [indice]: e.target.value }))}
                                        />
                                    )}
                                    {campo.aux ? <small>{campo.aux}</small> : null}
                                    {Number(campo.tipo) === 2 ? <small>{campo.placeholder || campo.formatos}</small> : null}
                                </label>
                            ))}
                            {erroPerso ? <p className="lj-pg-aviso">{erroPerso}</p> : null}
                        </div>
                    ) : null}

                    {m2 || camposPerso.length ? (
                        linkExterno ? (
                            <a className="lj-add" href={linkExterno}>{perso && persoCfg.botao ? persoCfg.botao : (t.adicionar || "Adicionar")}</a>
                        ) : (
                            <button type="button" className="lj-add" onClick={adicionar}>{perso && persoCfg.botao ? persoCfg.botao : (t.adicionar || "Adicionar")}</button>
                        )
                    ) : null}

                    {mostraTabela ? (
                        <button type="button" className="lj-pg-medidas" onClick={() => setTabelaAberta(true)}>
                            {pg.tabelaNome || "Tabela de medidas"}
                        </button>
                    ) : null}

                    {pg.frete !== false ? (
                        <form className="lj-pg-frete" onSubmit={calcularFrete}>
                            <label>
                                Calcular frete
                                <input value={cep} inputMode="numeric" placeholder="00000-000" onChange={(e) => setCep(e.target.value)} />
                            </label>
                            <button type="button" className="lj-add" onClick={calcularFrete}>Calcular</button>
                            {frete?.erro ? <p className="lj-pg-aviso">{frete.erro}</p> : null}
                            {frete?.envios ? (
                                <ul>
                                    {frete.envios.map((envio) => <li key={envio.id}>{envio.nome} — valor confirmado no checkout</li>)}
                                </ul>
                            ) : null}
                        </form>
                    ) : null}

                    {formas.length ? (
                        <div className="lj-pg-pagos">
                            {pg.pagamentoCompacto !== false && !pagos ? (
                                <button type="button" onClick={() => setPagos(true)}>{pg.pagamentoTxt || "mais formas de pagamento"}</button>
                            ) : (
                                <ul>{formas.map((forma) => <li key={forma.id}>{forma.nome}</li>)}</ul>
                            )}
                        </div>
                    ) : null}

                    {cfg.tema?.desejos !== false ? (
                        <div className="lj-produto-extra">
                            <button
                                type="button"
                                className={`lj-wish${fav ? " is-on" : ""}`}
                                onClick={() => {
                                    toggleDesejo(produto.id);
                                    setFav(lerDesejos().includes(String(produto.id)));
                                }}
                            >
                                <Heart size={16} fill={fav ? "currentColor" : "none"} /> {t.desejosAdd || "Adicionar aos desejos"}
                            </button>
                        </div>
                    ) : null}
                    {(cfg.listagem?.whatsapp !== false && cfg.listagem?.whatsappProduto !== false) ? (
                        <a className="lj-wa" href={linkWhatsAppProduto(produto, cfg)} target="_blank" rel="noopener noreferrer">
                            {cfg.listagem?.whatsappTxt || t.comprarWhatsapp || "Comprar pelo whatsapp"} <FaWhatsapp />
                        </a>
                    ) : null}
                </div>
            </div>
            {ordemDaPagina(cfg, "produto").filter((item) => blocoAtivo(item, "produto", cfg)).map((item) => {
                if (item === "descricao" && marcadores.corpo) {
                    return (
                        <DescricaoProduto
                            key={item}
                            titulo={t.descricao || "Descrição do Produto"}
                            corpo={marcadores.corpo}
                            abas={abas}
                            modo={Number(pg.descricaoModo) || 1}
                            aberta={descAberta}
                            aba={aba}
                            onAba={setAba}
                            onToggle={() => setDescAberta((atual) => !atual)}
                        />
                    );
                }
                if (item === "avaliacoes") {
                    return <AvaliacoesProduto key={item} produtoId={produto.id} />;
                }
                if (item === "recomendados" && relacionados.length) {
                    return (
                        <div key={item} className="lj-rel" data-bloco="recomendados">
                            <h2>{t.relacionados || "Aproveite e compre também"}</h2>
                            <div className="lj-track">
                                {relacionados.map((p) => <LojaCard key={p.id} produto={p} cfg={cfg} />)}
                            </div>
                        </div>
                    );
                }
                if (item === "compre-junto") {
                    const juntos = (cfg.compreJunto?.ids || []).map((codigo) => produtoPorId(codigo)).filter(Boolean);
                    if (!juntos.length) {
                        return null;
                    }
                    return (
                        <div key={item} className="lj-rel" data-bloco="compre-junto">
                            <h2>Compre junto</h2>
                            <div className="lj-track">
                                {juntos.map((p) => <LojaCard key={p.id} produto={p} cfg={cfg} />)}
                            </div>
                        </div>
                    );
                }
                return null;
            })}
            {pg.resumoFlutuante !== false ? (
                <div className="lj-pg-flutua">
                    <div>
                        <strong>{produto.nome}</strong>
                        <span>{brl(destacaVista ? valorVista * qtdFinal : total)}</span>
                    </div>
                    <button type="button" onClick={adicionar}>{perso && persoCfg.botao ? persoCfg.botao : (t.adicionar || "Adicionar")}</button>
                </div>
            ) : null}
            {tabelaAberta ? (
                <div className="lj-pg-zoom" onClick={() => setTabelaAberta(false)}>
                    <div className="lj-pg-tabela" onClick={(evento) => evento.stopPropagation()}>
                        <h3>{pg.tabelaNome || "Tabela de medidas"}</h3>
                        {tabelaPalavra?.imagem ? <img src={tabelaPalavra.imagem} alt="" /> : null}
                        {tabelaHtml ? <div dangerouslySetInnerHTML={{ __html: htmlSeguro(tabelaHtml) }} /> : null}
                        <button type="button" onClick={() => setTabelaAberta(false)}>Fechar</button>
                    </div>
                </div>
            ) : null}
        </section>
    );
}

function AvaliacoesProduto({ produtoId }) {
    const chave = "erp-loja-avaliacoes-v1";
    const [lista, setLista] = useState(() => {
        try {
            const todas = JSON.parse(localStorage.getItem(chave) || "{}");
            return Array.isArray(todas[produtoId]) ? todas[produtoId] : [];
        } catch {
            return [];
        }
    });
    const [nome, setNome] = useState("");
    const [texto, setTexto] = useState("");
    function publicar(evento) {
        evento.preventDefault();
        if (!nome.trim() || !texto.trim()) {
            return;
        }
        const item = { nome: nome.trim(), texto: texto.trim() };
        const proxima = [item, ...lista].slice(0, 20);
        setLista(proxima);
        const todas = JSON.parse(localStorage.getItem(chave) || "{}");
        todas[produtoId] = proxima;
        localStorage.setItem(chave, JSON.stringify(todas));
        setNome("");
        setTexto("");
    }
    return (
        <section className="lj-sec" data-bloco="avaliacoes">
            <h2>Comentários/Avaliações</h2>
            {lista.map((item, indice) => (
                <p key={`${item.nome}-${indice}`}><strong>{item.nome}.</strong> {item.texto}</p>
            ))}
            <form className="lj-pg-frete" onSubmit={publicar}>
                <input value={nome} placeholder="Seu nome" onChange={(e) => setNome(e.target.value)} />
                <input value={texto} placeholder="Seu comentário" onChange={(e) => setTexto(e.target.value)} />
                <button type="submit" className="lj-add">Publicar</button>
            </form>
        </section>
    );
}

function DescricaoProduto({ titulo, corpo, abas, modo, aberta, aba, onAba, onToggle }) {
    const conteudo = abas ? (
        <div>
            {abas.intro ? <div dangerouslySetInnerHTML={{ __html: htmlSeguro(abas.intro) }} /> : null}
            <div className="lj-pg-abas">
                {abas.abas.map((item, indice) => (
                    <button key={item.titulo} type="button" className={indice === aba ? "is-on" : ""} onClick={() => onAba(indice)}>{item.titulo}</button>
                ))}
            </div>
            <div dangerouslySetInnerHTML={{ __html: htmlSeguro(abas.abas[aba]?.corpo || "") }} />
        </div>
    ) : (
        /<[a-z][\s\S]*>/i.test(corpo) ? <div dangerouslySetInnerHTML={{ __html: htmlSeguro(corpo) }} /> : <p>{corpo}</p>
    );
    return (
        <div className={`lj-desc${modo > 1 && !aberta ? " is-fechada" : ""}`} data-bloco="descricao">
            <h2>{titulo}</h2>
            {modo === 1 || aberta ? conteudo : null}
            {modo > 1 ? (
                <button type="button" className="lj-pg-mais" onClick={onToggle}>{aberta ? "Ver menos" : "Ver mais"}</button>
            ) : null}
        </div>
    );
}
