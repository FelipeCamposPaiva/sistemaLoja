import { useEffect } from "react";
import { Link } from "react-router-dom";
import { FaFacebook, FaWhatsapp } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";

import { autorDoPost, corpoPost, dataPost, imagemPost, ordenarPosts, resumoPost, separarBlog } from "../../constants/blogLoja";

export function postsDoBlog(cfg) {
    return ordenarPosts(separarBlog(cfg.paginas, cfg.blog).posts);
}

export function CartaoPost({ post, cfg, resumo }) {
    const blog = cfg.blog || {};
    const foto = imagemPost(post.html);
    const data = blog.data === false ? "" : dataPost(post.html);
    const texto = blog.resumo === false ? "" : resumoPost(post.html);
    return (
        <article className="lj-post-card">
            <Link to={`/p/${post.slug}`}>
                {foto ? <img src={foto} alt="" /> : null}
                <strong>{post.titulo}</strong>
                {data ? <small>{data}</small> : null}
                {resumo && texto ? <p>{texto}</p> : null}
            </Link>
        </article>
    );
}

export function FeedBlog({ cfg }) {
    const blog = cfg.blog || {};
    const posts = postsDoBlog(cfg).slice(0, 4);
    if (blog.ativo === false || blog.feed === false || !posts.length) {
        return null;
    }
    return (
        <section className="lj-sec">
            <h2 className="lj-center">{blog.feedTxt || "Últimas postagens"}</h2>
            <div className="lj-posts">
                {posts.map((post) => <CartaoPost key={post.slug} post={post} cfg={cfg} resumo />)}
            </div>
        </section>
    );
}

export function ComentariosPost({ ativo, url }) {
    useEffect(() => {
        if (!ativo || !url) {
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
        document.body.appendChild(script);
        return undefined;
    }, [ativo, url]);

    if (!ativo) {
        return null;
    }
    return <div className="fb-comments" data-href={url} data-width="100%" data-numposts="5" />;
}

export function PostBlog({ post, cfg }) {
    const blog = cfg.blog || {};
    const foto = imagemPost(post.html);
    const data = blog.data === false ? "" : dataPost(post.html);
    const autor = autorDoPost(post.html, blog);
    const url = typeof window !== "undefined" ? window.location.href : "";
    const texto = encodeURIComponent(`${post.titulo} ${url}`);
    return (
        <article className="lj-post">
            {foto ? <img className="lj-post-capa" src={foto} alt="" /> : null}
            <h1>{post.titulo}</h1>
            {data ? <p className="lj-post-data">{data}</p> : null}
            <div className="lj-post-corpo" dangerouslySetInnerHTML={{ __html: corpoPost(post.html) }} />
            {autor?.nome ? (
                <aside className="lj-autor">
                    {autor.foto ? <img src={autor.foto} alt="" /> : null}
                    <div>
                        <strong>{autor.nome}</strong>
                        {autor.bio ? <p>{autor.bio}</p> : null}
                    </div>
                </aside>
            ) : null}
            {blog.compartilhar === false ? null : (
                <div className="lj-share">
                    <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no Facebook"><FaFacebook /></a>
                    <a href={`https://wa.me/?text=${texto}`} target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no WhatsApp"><FaWhatsapp /></a>
                    <a href={`https://twitter.com/intent/tweet?text=${texto}`} target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no X"><FaXTwitter /></a>
                </div>
            )}
            <ComentariosPost ativo={blog.comentarios !== false} url={url} />
        </article>
    );
}

export function CapaBlog({ cfg }) {
    const { capa, posts } = separarBlog(cfg.paginas, cfg.blog);
    const lista = ordenarPosts(posts);
    return (
        <section className="lj-sec lj-pagina">
            <h1>{capa?.titulo || "Blog"}</h1>
            {capa?.html ? <div dangerouslySetInnerHTML={{ __html: capa.html }} /> : null}
            <div className="lj-posts">
                {lista.map((post) => <CartaoPost key={post.slug} post={post} cfg={cfg} resumo={cfg.blog?.resumo !== false} />)}
            </div>
            {!lista.length ? <p className="lj-empty">Nenhum post publicado.</p> : null}
        </section>
    );
}
