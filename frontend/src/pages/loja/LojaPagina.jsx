import { useEffect } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";

import { separarBlog } from "../../constants/blogLoja";
import { CapaBlog, PostBlog } from "./LojaBlog";

export default function LojaPagina() {
    const { cfg } = useOutletContext();
    const { slug } = useParams();
    const pagina = (cfg.paginas || []).find((p) => p.slug === slug);
    const partes = separarBlog(cfg.paginas, cfg.blog);
    const ehCapa = partes.capa?.slug === slug;
    const ehPost = partes.posts.some((post) => post.slug === slug);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [slug]);

    if (!pagina) {
        return (
            <section className="lj-sec">
                <h1>Página não encontrada</h1>
                <Link to="/">Voltar</Link>
            </section>
        );
    }

    if (ehCapa) {
        return <CapaBlog cfg={cfg} />;
    }

    if (ehPost) {
        return (
            <section className="lj-sec lj-pagina">
                <PostBlog post={pagina} cfg={cfg} />
            </section>
        );
    }

    return (
        <section className="lj-sec lj-pagina">
            <h1>{pagina.titulo}</h1>
            <div dangerouslySetInnerHTML={{ __html: pagina.html }} />
        </section>
    );
}
