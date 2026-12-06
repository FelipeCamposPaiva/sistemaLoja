const HOME = [
    "categorias",
    "vitrine:destaques",
    "vitrine:lancamentos",
    "vitrine:mais-vendidos",
    "vitrine:brinquedo",
    "vitrine:copa",
    "video",
    "newsletter",
    "marcas",
    "instagram",
    "blog",
    "depoimentos"
];

const PRODUTO = ["descricao", "avaliacoes", "recomendados", "compre-junto"];

const CATEGORIA = ["descricao", "banner", "newsletter", "listagem"];

const NOMES = {
    categorias: "Vitrines categorias",
    video: "Vídeo destaque",
    newsletter: "Newsletter",
    marcas: "Carrossel de marcas",
    instagram: "Feed do instagram",
    blog: "Feed do blog",
    depoimentos: "Depoimentos",
    descricao: "Descrição",
    avaliacoes: "Comentários/Avaliações",
    recomendados: "Produtos recomendados",
    "compre-junto": "Compre junto",
    banner: "Banner vitrine",
    listagem: "Listagem de produtos"
};

const VITRINE_NOME = {
    destaques: "Vitrine destaque",
    lancamentos: "Vitrine lançamentos",
    "mais-vendidos": "Vitrine mais vendidos",
    ofertas: "Vitrine ofertas"
};

export const ORDEM_PADRAO = { home: HOME, produto: PRODUTO, categoria: CATEGORIA };

function idsConhecidos(cfg, pagina) {
    if (pagina === "home") {
        const vitrines = (cfg.vitrines || []).map((vitrine) => `vitrine:${vitrine.id}`);
        return ["categorias", ...vitrines, "video", "newsletter", "marcas", "instagram", "blog", "depoimentos"];
    }
    if (pagina === "produto") {
        return PRODUTO;
    }
    return CATEGORIA;
}

export function ordemDaPagina(cfg, pagina) {
    const conhecidos = idsConhecidos(cfg, pagina);
    const salva = cfg.ordem?.[pagina];
    const base = Array.isArray(salva) && salva.length ? salva : ORDEM_PADRAO[pagina];
    const atual = base.filter((id) => conhecidos.includes(id));
    const faltam = conhecidos.filter((id) => !atual.includes(id));
    return [...atual, ...faltam];
}

export function nomeBloco(id, cfg) {
    if (id.startsWith("vitrine:")) {
        const chave = id.slice(8);
        if (VITRINE_NOME[chave]) {
            return VITRINE_NOME[chave];
        }
        const vitrine = (cfg.vitrines || []).find((item) => item.id === chave);
        return `Vitrine ${vitrine?.titulo || chave}`;
    }
    if (id === "descricao") {
        return cfg ? "Descrição" : "Descrição";
    }
    return NOMES[id] || id;
}

export function nomeBlocoPagina(id, pagina) {
    if (pagina === "categoria" && id === "descricao") {
        return "Descrição da categoria";
    }
    if (pagina === "produto" && id === "descricao") {
        return "Descrição do produto";
    }
    return NOMES[id] || id;
}

export function blocoAtivo(id, pagina, cfg) {
    if (pagina === "home") {
        if (id === "categorias") {
            return (cfg.categoriasDestaque || []).length > 0;
        }
        if (id.startsWith("vitrine:")) {
            return (cfg.vitrines || []).some((vitrine) => vitrine.id === id.slice(8));
        }
        if (id === "video") {
            return cfg.video?.ativo !== false && String(cfg.video?.link || "").trim().length > 0;
        }
        if (id === "newsletter") {
            return cfg.newsletter?.ativo !== false;
        }
        if (id === "marcas") {
            return true;
        }
        if (id === "instagram") {
            return cfg.redes?.instaF !== false && cfg.redes?.instaV !== 0 && cfg.redes?.instaV !== false;
        }
        if (id === "blog") {
            return cfg.blog?.ativo === true && cfg.blog?.feed !== false;
        }
        if (id === "depoimentos") {
            return cfg.tema?.depoimentos !== false && (cfg.depoimentos || []).length > 0;
        }
        return false;
    }
    if (pagina === "produto") {
        if (id === "descricao" || id === "recomendados") {
            return true;
        }
        if (id === "avaliacoes") {
            return cfg.avaliacoes?.ativo === true;
        }
        if (id === "compre-junto") {
            return cfg.compreJunto?.ativo === true;
        }
        return false;
    }
    if (id === "newsletter") {
        return cfg.newsletter?.ativo !== false;
    }
    return id === "descricao" || id === "banner" || id === "listagem";
}

export function blocosVisiveis(cfg, pagina) {
    return ordemDaPagina(cfg, pagina)
        .filter((id) => blocoAtivo(id, pagina, cfg))
        .map((id) => ({
            id,
            nome: id.startsWith("vitrine:") ? nomeBloco(id, cfg) : nomeBlocoPagina(id, pagina)
        }));
}

export function reordenarVisiveis(completa, visiveis, origem, destino) {
    if (!origem || origem === destino) {
        return completa;
    }
    const fila = [...visiveis];
    const de = fila.indexOf(origem);
    const para = fila.indexOf(destino);
    if (de < 0 || para < 0) {
        return completa;
    }
    fila.splice(de, 1);
    fila.splice(para, 0, origem);
    const restantes = [...fila];
    return completa.map((id) => (visiveis.includes(id) ? restantes.shift() : id));
}
