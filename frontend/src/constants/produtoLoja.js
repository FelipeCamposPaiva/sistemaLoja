import { LOJA_ARQUIVOS_KEY } from "./loja";

export function fotosDoProduto(produto) {
    const lista = [];
    const empilhar = (url) => {
        const limpo = String(url || "").trim();
        if (limpo && !lista.includes(limpo)) {
            lista.push(limpo);
        }
    };
    empilhar(produto?.imagem);
    (produto?.fotos || produto?.imagens || []).forEach((foto) => empilhar(foto?.url || foto?.src || foto));
    return lista;
}

export function eixosProduto(produto) {
    const brutos = [
        ...(Array.isArray(produto?.variacoes) ? produto.variacoes : []),
        ...(Array.isArray(produto?.grade) ? produto.grade : []),
        ...(Array.isArray(produto?.eixos) ? produto.eixos : [])
    ];
    if (!brutos.length) {
        return [];
    }
    if (brutos.every((item) => typeof item === "string")) {
        return [{ nome: "Opção", opcoes: brutos.map((nome) => ({ nome, imagem: "" })) }];
    }
    return brutos.map((item) => {
        if (typeof item === "string") {
            return { nome: "Opção", opcoes: [{ nome: item, imagem: "" }] };
        }
        const valores = item.valores || item.opcoes || [];
        return {
            nome: item.nome || item.rotulo || "Opção",
            opcoes: valores
                .map((valor) => (typeof valor === "string"
                    ? { nome: valor, imagem: "" }
                    : { nome: valor?.nome || valor?.rotulo || "", imagem: valor?.imagem || valor?.url || "", preco: valor?.preco }))
                .filter((opcao) => opcao.nome)
        };
    }).filter((eixo) => eixo.opcoes.length);
}

export function escolhaInicial(eixos, modo) {
    const escolha = {};
    eixos.forEach((eixo, indice) => {
        const opcao = Number(modo) === 2 ? eixo.opcoes[eixo.opcoes.length - 1] : eixo.opcoes[0];
        if (opcao) {
            escolha[indice] = opcao;
        }
    });
    return escolha;
}

export function lerMarcadores(html) {
    const texto = String(html || "");
    const curta = texto.match(/<div class="descricao-curta">([\s\S]*?)<\/div>/i);
    const tabela = texto.match(/<div class="tabela-medidas-produto">([\s\S]*?)<\/div>/i);
    const validade = texto.match(/-validade:\s*([^-]+)-/i);
    const lancamento = texto.match(/-lancamento:\s*([^-]+)-/i);
    const link = texto.match(/-link:\s*(https?:\/\/[^-]+)-/i);
    const corpo = texto
        .replace(/<div class="descricao-curta">[\s\S]*?<\/div>/gi, "")
        .replace(/<div class="tabela-medidas-produto">[\s\S]*?<\/div>/gi, "")
        .replace(/-validade:\s*[^-]+-/gi, "")
        .replace(/-lancamento:\s*[^-]+-/gi, "")
        .replace(/-link:\s*[^-]+-/gi, "")
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
        .trim();
    return {
        curta: curta ? curta[1].replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "").trim() : "",
        tabela: tabela ? tabela[1].replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "").trim() : "",
        validade: validade ? validade[1].trim() : "",
        lancamento: lancamento ? lancamento[1].trim() : "",
        link: link ? link[1].trim() : "",
        corpo
    };
}

export function abasDaDescricao(html) {
    const texto = String(html || "");
    if (!/<h4[\s>]/i.test(texto)) {
        return null;
    }
    const pedacos = texto.split(/<h4[^>]*>/i);
    const abas = [];
    pedacos.slice(1).forEach((pedaco) => {
        const corte = pedaco.split(/<\/h4>/i);
        const titulo = String(corte[0] || "").replace(/<[^>]+>/g, "").trim();
        const corpo = String(corte.slice(1).join("</h4>") || "").trim();
        if (titulo) {
            abas.push({ titulo, corpo });
        }
    });
    if (!abas.length) {
        return null;
    }
    return { intro: pedacos[0].trim(), abas };
}

export function dataMarcada(texto) {
    const match = String(texto || "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) {
        return null;
    }
    const data = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
    return Number.isNaN(data.getTime()) ? null : data;
}

export function aindaVale(data) {
    if (!data) {
        return false;
    }
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const alvo = new Date(data);
    alvo.setHours(0, 0, 0, 0);
    return alvo > hoje;
}

export function diasAte(data) {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const alvo = new Date(data);
    alvo.setHours(0, 0, 0, 0);
    return Math.round((alvo.getTime() - hoje.getTime()) / 86400000);
}

export function htmlSeguro(html) {
    return String(html || "").replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
}

export function guardarArquivoPersonalizacao(arquivo) {
    if (!arquivo || arquivo.size > 800000) {
        return;
    }
    const leitor = new FileReader();
    leitor.onload = () => {
        try {
            const lista = JSON.parse(localStorage.getItem(LOJA_ARQUIVOS_KEY) || "[]");
            const agora = Date.now();
            const vivos = (Array.isArray(lista) ? lista : []).filter((item) => item.exp > agora).slice(-20);
            vivos.push({
                nome: arquivo.name,
                exp: agora + 30 * 86400000,
                dados: String(leitor.result || "")
            });
            localStorage.setItem(LOJA_ARQUIVOS_KEY, JSON.stringify(vivos));
        } catch {
            /* o comentário do pedido guarda o nome mesmo se o arquivo não couber */
        }
    };
    leitor.readAsDataURL(arquivo);
}
