function marcadorPost(html, classe) {
    const m = String(html || "").match(new RegExp(`<div class="${classe}">([\\s\\S]*?)</div>`, "i"));
    return m ? m[1].replace(/<[^>]+>/g, "").trim() : "";
}

export function htmlPost(html) {
    return String(html || "")
        .replace(/<div class="autor-post">[\s\S]*?<\/div>/gi, "")
        .replace(/<div class="data-post">[\s\S]*?<\/div>/gi, "")
        .trim();
}

export function imagemPost(html) {
    const m = htmlPost(html).match(/<img[^>]+src=["']([^"']+)["']/i);
    return m ? m[1] : "";
}

export function corpoPost(html) {
    return htmlPost(html).replace(/<img[^>]*>/i, "").trim();
}

export function resumoPost(html) {
    return htmlPost(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
}

export function dataPost(html) {
    return marcadorPost(html, "data-post");
}

function dataPostMs(html) {
    const [dia, mes, ano] = dataPost(html).split("/").map((parte) => Number(parte));
    if (!dia || !mes || !ano) {
        return 0;
    }
    return new Date(ano, mes - 1, dia).getTime();
}

export function autorDoPost(html, blog) {
    if (blog?.autor === false) {
        return null;
    }
    const nome = marcadorPost(html, "autor-post");
    if (!nome) {
        return null;
    }
    const cadastrado = (blog?.autores || []).find((autor) => String(autor.nome || "").trim() === nome);
    return cadastrado || { nome, foto: "", bio: "" };
}

export function separarBlog(paginas, blog) {
    const lista = Array.isArray(paginas) ? paginas : [];
    if (blog?.ativo === false) {
        return { conteudo: lista, capa: null, posts: [] };
    }
    const indice = lista.findIndex((pagina) => String(pagina?.titulo || "").trim() === "Blog");
    if (indice < 0) {
        return { conteudo: lista, capa: null, posts: [] };
    }
    return {
        conteudo: lista.slice(0, indice),
        capa: lista[indice],
        posts: lista.slice(indice + 1)
    };
}

export function ordenarPosts(posts) {
    return [...(posts || [])].reverse().sort((a, b) => dataPostMs(b.html) - dataPostMs(a.html));
}
