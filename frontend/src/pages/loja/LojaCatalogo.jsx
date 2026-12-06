import { useMemo } from "react";
import { useOutletContext, useParams, useSearchParams } from "react-router-dom";

import { buscarProdutosLoja, normalizarTexto, produtosOferta } from "../../constants/loja";
import { blocoAtivo, ordemDaPagina } from "../../constants/ordemLoja";
import LojaCard from "./LojaCard";
import { CaixaNewsletter } from "./LojaNewsletter";
import { TarjaOferta } from "./LojaPromocoes";

export default function LojaCatalogo() {
    const { cfg, pronto } = useOutletContext();
    const { grupo } = useParams();
    const [params] = useSearchParams();
    const q = params.get("q") || "";
    const categoria = grupo ? decodeURIComponent(grupo) : "";

    const ehOfertas = normalizarTexto(categoria) === "ofertas" && cfg.ofertas?.ativo !== false;
    const produtos = useMemo(() => {
        if (!pronto) {
            return [];
        }
        if (ehOfertas) {
            return produtosOferta(cfg);
        }
        return buscarProdutosLoja(q, categoria);
    }, [pronto, q, categoria, ehOfertas, cfg]);

    const titulo = ehOfertas
        ? (cfg.ofertas?.texto || "Ofertas")
        : (categoria || (q ? `Resultados para “${q}”` : "Todos os produtos"));

    const info = (Array.isArray(cfg.categoriasInfo) ? cfg.categoriasInfo : [])
        .find((item) => normalizarTexto(item.nome) === normalizarTexto(categoria)) || {};
    const sequencia = categoria
        ? ordemDaPagina(cfg, "categoria").filter((id) => blocoAtivo(id, "categoria", cfg))
        : [q && cfg.newsletter?.ativo !== false ? "newsletter" : "", "listagem"].filter(Boolean);
    const grade = (
        <div className="lj-grid" data-bloco="listagem">
            {produtos.slice(0, ehOfertas ? 25 : (cfg.gerais.produtosPorPagina || 20)).map((p) => (
                <LojaCard key={p.id} produto={p} cfg={cfg} />
            ))}
        </div>
    );

    return (
        <section className="lj-sec lj-catalogo">
            {ehOfertas ? <TarjaOferta ofertas={cfg.ofertas} /> : null}
            <h1>{titulo}</h1>
            <p className="lj-muted">{produtos.length} produto(s)</p>
            {sequencia.map((id) => {
                if (id === "descricao" && info.descricao) {
                    return <div key={id} className="lj-pg-curta" data-bloco="descricao" dangerouslySetInnerHTML={{ __html: String(info.descricao).replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "") }} />;
                }
                if (id === "banner" && info.banner) {
                    return <img key={id} className="lj-cat-banner" data-bloco="banner" src={info.banner} alt="" />;
                }
                if (id === "newsletter") {
                    return <CaixaNewsletter key={id} cfg={cfg} categoria />;
                }
                if (id === "listagem") {
                    return <div key={id}>{grade}{!produtos.length && pronto ? <p className="lj-empty">Nenhum produto encontrado nesta busca.</p> : null}</div>;
                }
                return null;
            })}
        </section>
    );
}
