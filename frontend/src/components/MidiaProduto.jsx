import { useEffect, useState } from "react";
import { Film, ImagePlus, Info, Link2, Play, ShoppingBag, Star, Upload } from "lucide-react";

import { urlMidia } from "../services/produtoMidia.service";

const CANAIS = [
    { id: "mercado-livre", nome: "Mercado Livre", classe: "is-ml" },
    { id: "shopee", nome: "Shopee", classe: "is-sp" }
];

const MAX_FOTOS = 12;
const MAX_FOTO = 5 * 1024 * 1024;
const MAX_VIDEO = 50 * 1024 * 1024;

function chavePendente(arquivo) {
    return `p:${arquivo.name}:${arquivo.size}:${arquivo.lastModified}`;
}

function montarOrdem(atual, fotos, pendentes) {
    const entradas = [
        ...fotos.map((item) => ({ chave: `s:${item.id}`, tipo: "salva", item })),
        ...pendentes.map((arquivo) => ({ chave: chavePendente(arquivo), tipo: "pendente", arquivo }))
    ];
    const mapa = new Map(entradas.map((item) => [item.chave, item]));
    const previas = (atual || []).map((item) => mapa.get(item.chave)).filter(Boolean);
    const conhecidas = new Set(previas.map((item) => item.chave));
    return [...previas, ...entradas.filter((item) => !conhecidas.has(item.chave))];
}

export default function MidiaProduto({
    fotos = [],
    videos = [],
    anuncios = [],
    pendentesFoto = [],
    pendentesVideo = [],
    canais = [],
    onFotos,
    onVideos,
    onCanais,
    onRemoverSalvo,
    onOrdenarSalvas,
    onPrincipalNova,
    urlVideo,
    onUrlVideo
}) {
    const [erro, setErro] = useState("");
    const [urlAviso, setUrlAviso] = useState("");
    const [sobre, setSobre] = useState("");
    const [ordem, setOrdem] = useState(() => montarOrdem([], fotos, pendentesFoto));
    const [selecionadas, setSelecionadas] = useState([]);
    const [arrastando, setArrastando] = useState("");
    const [previews, setPreviews] = useState({});
    const total = ordem.length;

    useEffect(() => {
        setOrdem((atual) => {
            const proxima = montarOrdem(atual, fotos, pendentesFoto);
            const iguais = proxima.length === atual.length && proxima.every((item, indice) => item.chave === atual[indice]?.chave);
            return iguais ? atual : proxima;
        });
    }, [fotos, pendentesFoto]);

    useEffect(() => {
        const urls = {};
        pendentesFoto.forEach((arquivo) => {
            urls[chavePendente(arquivo)] = URL.createObjectURL(arquivo);
        });
        setPreviews(urls);
        return () => {
            Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
        };
    }, [pendentesFoto]);

    function publicar(lista) {
        setOrdem(lista);
        onOrdenarSalvas?.(lista.filter((item) => item.tipo === "salva").map((item) => item.item));
        onFotos?.(lista.filter((item) => item.tipo === "pendente").map((item) => item.arquivo));
        onPrincipalNova?.(lista[0]?.tipo === "pendente");
        setSelecionadas((atual) => atual.filter((chave) => lista.some((item) => item.chave === chave)));
    }

    function escolherFotos(lista) {
        const arquivos = [...lista].filter((arquivo) => arquivo.type.startsWith("image/"));
        if (!arquivos.length) {
            setErro("Selecione imagens JPG, PNG ou WEBP.");
            return;
        }
        const grandes = arquivos.filter((arquivo) => arquivo.size > MAX_FOTO);
        if (grandes.length) {
            setErro("Cada imagem pode ter no máximo 5 MB.");
            return;
        }
        const espaco = MAX_FOTOS - total;
        if (espaco <= 0) {
            setErro("Este produto já tem 12 imagens.");
            return;
        }
        const aceitas = arquivos.slice(0, espaco);
        setErro(aceitas.length < arquivos.length ? `Só dá para adicionar mais ${espaco} imagem(ns).` : "");
        onFotos?.([...pendentesFoto, ...aceitas]);
    }

    function escolherVideos(lista) {
        const arquivo = [...lista].find((item) => item.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(item.name));
        if (!arquivo) {
            setErro("Selecione um vídeo MP4, WEBM ou MOV.");
            return;
        }
        if (arquivo.size > MAX_VIDEO) {
            setErro("O vídeo pode ter no máximo 50 MB.");
            return;
        }
        setErro("");
        onVideos?.([arquivo]);
    }

    function confirmarUrl() {
        const url = String(urlVideo || "").trim();
        if (!/^https?:\/\//i.test(url)) {
            setUrlAviso("");
            setErro("Informe uma URL pública, começando com http:// ou https://.");
            return;
        }
        setErro("");
        setUrlAviso("URL pronta. O vídeo entra ao salvar o produto.");
        onUrlVideo?.(url);
    }

    function alternarCanal(id, marcado) {
        if (marcado) {
            onCanais?.([...new Set([...canais, id])]);
            return;
        }
        onCanais?.(canais.filter((canal) => canal !== id));
    }

    function destacar(chave) {
        const indice = ordem.findIndex((item) => item.chave === chave);
        if (indice <= 0) {
            return;
        }
        const lista = [...ordem];
        const [item] = lista.splice(indice, 1);
        lista.unshift(item);
        publicar(lista);
    }

    function soltar(chave) {
        if (!arrastando || arrastando === chave) {
            setArrastando("");
            return;
        }
        const lista = [...ordem];
        const de = lista.findIndex((item) => item.chave === arrastando);
        const para = lista.findIndex((item) => item.chave === chave);
        if (de < 0 || para < 0) {
            return;
        }
        const [item] = lista.splice(de, 1);
        lista.splice(para, 0, item);
        setArrastando("");
        publicar(lista);
    }

    async function removerSelecionadas() {
        const marcas = new Set(selecionadas);
        if (!marcas.size) {
            return;
        }
        const ficam = ordem.filter((item) => !marcas.has(item.chave));
        const salvas = ordem.filter((item) => item.tipo === "salva" && marcas.has(item.chave));
        for (const item of salvas) {
            await onRemoverSalvo?.(item.item);
        }
        publicar(ficam);
        setSelecionadas([]);
    }

    return (
        <section className="prd-midia">
            <header className="prd-midia-topo">
                <div>
                    <h3><ImagePlus size={18} /> Imagens e anexos</h3>
                    <p>Facilite o gerenciamento de imagens dos seus produtos. Defina, reordene e compartilhe a imagem principal e os anúncios.</p>
                </div>
                <aside className="prd-midia-dica">
                    <strong><Info size={14} /> Dica</strong>
                    <p>Utilize imagens de boa qualidade e fundo limpo para melhorar a apresentação do seu produto nos marketplaces.</p>
                </aside>
            </header>

            <div className="prd-midia-box">
                <h4>Fotos e vídeos do anúncio</h4>
                <p>Cadastre as fotos e o vídeo no produto. Ao salvar, o ERP envia automaticamente para Mercado Livre e Shopee — sem upload separado no marketplace.</p>
                {erro ? <p className="prd-midia-erro">{erro}</p> : null}
                <div className="prd-midia-grid">
                    <label
                        className={`prd-midia-drop is-foto${sobre === "foto" ? " is-sobre" : ""}`}
                        onDragOver={(evento) => {
                            evento.preventDefault();
                            setSobre("foto");
                        }}
                        onDragLeave={() => setSobre("")}
                        onDrop={(evento) => {
                            evento.preventDefault();
                            setSobre("");
                            escolherFotos(evento.dataTransfer.files);
                        }}
                    >
                        <span className="prd-midia-ico"><ImagePlus size={22} /></span>
                        <strong>Adicionar fotos</strong>
                        <small>Arraste e solte as imagens aqui ou clique para selecionar</small>
                        <em>JPG, PNG, WEBP · máximo 12 por vez · até 5 MB cada</em>
                        <span className="prd-midia-btn"><Upload size={14} /> Selecionar imagens</span>
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(evento) => {
                            escolherFotos(evento.target.files || []);
                            evento.target.value = "";
                        }} />
                    </label>
                    <label
                        className={`prd-midia-drop is-video${sobre === "video" ? " is-sobre" : ""}`}
                        onDragOver={(evento) => {
                            evento.preventDefault();
                            setSobre("video");
                        }}
                        onDragLeave={() => setSobre("")}
                        onDrop={(evento) => {
                            evento.preventDefault();
                            setSobre("");
                            escolherVideos(evento.dataTransfer.files);
                        }}
                    >
                        <span className="prd-midia-ico"><Film size={22} /></span>
                        <strong>Adicionar vídeo</strong>
                        <small>Arraste e solte o vídeo aqui ou clique para selecionar</small>
                        <em>MP4, WEBM ou MOV · até 50 MB · duração recomendada: até 60 segundos</em>
                        <span className="prd-midia-btn"><Upload size={14} /> Selecionar vídeo</span>
                        <input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" hidden onChange={(evento) => {
                            escolherVideos(evento.target.files || []);
                            evento.target.value = "";
                        }} />
                    </label>
                </div>
                {pendentesVideo[0] ? (
                    <p className="prd-midia-ok">
                        Vídeo selecionado: {pendentesVideo[0].name}
                        <button type="button" onClick={() => onVideos?.([])}>remover</button>
                    </p>
                ) : null}
                <div className="prd-midia-ou" aria-hidden="true"><span>ou</span></div>
                <div className="prd-midia-url">
                    <span>URL do vídeo (YouTube ou arquivo público)</span>
                    <div>
                        <Play size={16} />
                        <input
                            value={urlVideo || ""}
                            onChange={(evento) => {
                                setUrlAviso("");
                                onUrlVideo?.(evento.target.value);
                            }}
                            placeholder="https://www.youtube.com/watch?v=..."
                        />
                        <button type="button" onClick={confirmarUrl}><Link2 size={14} /> Adicionar vídeo por URL</button>
                    </div>
                    {urlAviso ? <small>{urlAviso}</small> : null}
                </div>
            </div>

            <div className="prd-midia-baixo">
                <div>
                    <div className="prd-midia-galeria-topo">
                        <strong>Imagens adicionadas <em>{total}/{MAX_FOTOS}</em></strong>
                    </div>
                    <ul className="prd-midia-lista">
                        {ordem.map((item, indice) => {
                            const src = item.tipo === "salva" ? urlMidia(item.item.url) : previews[item.chave];
                            const marcada = selecionadas.includes(item.chave);
                            return (
                                <li
                                    key={item.chave}
                                    className={`${marcada ? "is-on" : ""} ${arrastando === item.chave ? "is-drag" : ""}`}
                                    draggable
                                    onDragStart={() => setArrastando(item.chave)}
                                    onDragOver={(evento) => evento.preventDefault()}
                                    onDrop={() => soltar(item.chave)}
                                    onDragEnd={() => setArrastando("")}
                                >
                                    <button type="button" className="prd-midia-thumb" onClick={() => setSelecionadas((atual) => (
                                        atual.includes(item.chave) ? atual.filter((chave) => chave !== item.chave) : [...atual, item.chave]
                                    ))}>
                                        {src ? <img src={src} alt="" /> : null}
                                        <i>{indice + 1}</i>
                                    </button>
                                    {indice === 0 ? (
                                        <em className="prd-midia-principal"><Star size={11} /> Principal</em>
                                    ) : (
                                        <button type="button" className="prd-midia-estrela" aria-label="Definir como principal" onClick={() => destacar(item.chave)}>
                                            <Star size={12} />
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                        {videos.map((item) => (
                            <li key={`v-${item.id}`} className="is-video">
                                <button type="button" className="prd-midia-thumb" aria-label="Remover vídeo" onClick={() => onRemoverSalvo?.(item)}>
                                    {item.url && !/^https?:/i.test(item.url) ? <video src={urlMidia(item.url)} muted /> : <Film size={18} />}
                                </button>
                            </li>
                        ))}
                        {total < MAX_FOTOS ? (
                            <li>
                                <label className="prd-midia-mais">
                                    <ImagePlus size={16} />
                                    Adicionar mais fotos
                                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(evento) => {
                                        escolherFotos(evento.target.files || []);
                                        evento.target.value = "";
                                    }} />
                                </label>
                            </li>
                        ) : null}
                    </ul>
                </div>
                <aside>
                    <div className="prd-midia-acoes">
                        <p><Star size={14} /> Defina a imagem principal arrastando para a primeira posição ou clicando no ícone de destaque.</p>
                        <button type="button" onClick={removerSelecionadas} disabled={!selecionadas.length}>Remover selecionadas</button>
                    </div>
                    <fieldset className="prd-midia-canais">
                        <legend><ShoppingBag size={15} /> Publicar em</legend>
                        <p>Selecione onde essas imagens serão enviadas</p>
                        {CANAIS.map((canal) => (
                            <label key={canal.id} className={canal.classe}>
                                <input
                                    type="checkbox"
                                    checked={canais.includes(canal.id)}
                                    onChange={(evento) => alternarCanal(canal.id, evento.target.checked)}
                                />
                                <ShoppingBag size={15} />
                                {canal.nome}
                            </label>
                        ))}
                    </fieldset>
                </aside>
            </div>

            {anuncios.length ? (
                <ul className="prd-midia-anuncios">
                    {anuncios.map((anuncio) => (
                        <li key={anuncio.id || anuncio.codigo}>
                            <strong>{anuncio.canal === "shopee" ? "Shopee" : "Mercado Livre"}</strong>
                            <span>{anuncio.codigo} · {anuncio.status}</span>
                            <small>{anuncio.videoEnviado ? "vídeo enviado" : "sem vídeo"} · {anuncio.mensagem}</small>
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    );
}
