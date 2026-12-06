import { sementeBloqueada } from "./dadosApagados";
import { capitalizarNome } from "./mascarasContato";

export const CAT_KEY = "erp-categorias-produtos-v2";

export const CAT_ICONES = [
    { id: "folder", cor: "#f59e0b" },
    { id: "book", cor: "#eab308" },
    { id: "pen", cor: "#f97316" },
    { id: "pencil", cor: "#ec4899" },
    { id: "gift", cor: "#14b8a6" },
    { id: "box", cor: "#22c55e" },
    { id: "game", cor: "#8b5cf6" },
    { id: "spark", cor: "#ec4899" },
    { id: "monitor", cor: "#64748b" },
    { id: "wrench", cor: "#a855f7" }
];

function atributosDe(parcial) {
    if (!Array.isArray(parcial?.atributos)) {
        return [];
    }
    return parcial.atributos
        .map((item) => ({
            nome: String(item?.nome || "").trim(),
            valor: String(item?.valor || "").trim(),
            campo: String(item?.campo || "")
        }))
        .filter((item) => item.nome);
}

function cat(parcial) {
    const nome = capitalizarNome(String(parcial.nome || "").trim());
    return {
        id: String(parcial.id),
        nome,
        paiId: parcial.paiId || null,
        descricao: parcial.descricao || "",
        ativo: parcial.ativo !== false,
        ordem: Number(parcial.ordem) || 1,
        cor: parcial.cor || "#f59e0b",
        icone: parcial.icone || "folder",
        imagem: parcial.imagem || "",
        grupo: parcial.grupo || nome,
        filtro: parcial.filtro || "",
        seoTitulo: parcial.seoTitulo || "",
        seoDescricao: parcial.seoDescricao || "",
        atributos: atributosDe(parcial),
        estenderFilhas: parcial.estenderFilhas === true
    };
}

const RAIZES = [
    { id: "50070", nome: "Papelaria", grupo: "PAPELARIA", cor: "#f59e0b", icone: "folder", ordem: 1, descricao: "Materiais de papelaria e escritório em geral." },
    { id: "96474", nome: "Artesanato", grupo: "ARTESANATO", cor: "#3b82f6", icone: "folder", ordem: 2, descricao: "Itens para artesanato e hobbies." },
    { id: "50084", nome: "Brinquedo", grupo: "BRINQUEDO", cor: "#8b5cf6", icone: "game", ordem: 3, descricao: "Brinquedos e jogos." },
    { id: "50623", nome: "PRESENTES", grupo: "PRESENTE", cor: "#14b8a6", icone: "gift", ordem: 4, descricao: "Presentes e lembranças." },
    { id: "50073", nome: "PERSONALIZADOS", grupo: "PERSONALIZADO", cor: "#ec4899", icone: "spark", ordem: 5, descricao: "Produtos com personalização a laser e gráfica." },
    { id: "embalagens", nome: "EMBALAGENS", grupo: "EMBALAGEM", cor: "#22c55e", icone: "box", ordem: 6, descricao: "Sacos, caixas e embalagens para presente." },
    { id: "73953", nome: "Serviços de Informática", grupo: "SERVIÇOS DE INFORMÁTICA", cor: "#94a3b8", icone: "monitor", ordem: 7, descricao: "Serviços e itens de informática." },
    { id: "50561", nome: "UTILIDADES", grupo: "UTILIDADES", cor: "#a855f7", icone: "wrench", ordem: 8, descricao: "Utilidades domésticas e do dia a dia." },
    { id: "91063", nome: "Aviamento", grupo: "AVIAMENTO", cor: "#fb7185", icone: "folder", ordem: 9 },
    { id: "89217", nome: "Bijuteria", grupo: "BIJUTERIA", cor: "#f472b6", icone: "spark", ordem: 10 },
    { id: "155225", nome: "CHAVEIRO", grupo: "CHAVEIRO", cor: "#38bdf8", icone: "folder", ordem: 11 },
    { id: "96573", nome: "Chip", grupo: "CHIP", cor: "#64748b", icone: "monitor", ordem: 12 },
    { id: "92838", nome: "CHUVA", grupo: "CHUVA", cor: "#60a5fa", icone: "folder", ordem: 13 },
    { id: "155184", nome: "COISAS DE CABELO", grupo: "COISAS DE CABELO", cor: "#f9a8d4", icone: "folder", ordem: 14 },
    { id: "90815", nome: "Cutelaria", grupo: "CUTELARIA", cor: "#78716c", icone: "wrench", ordem: 15 },
    { id: "50160", nome: "Eletrônico", grupo: "ELETRONICO", cor: "#64748b", icone: "monitor", ordem: 16 },
    { id: "98898", nome: "FESTA JUNINA", grupo: "FESTA JUNINA", cor: "#facc15", icone: "folder", ordem: 17 },
    { id: "72132", nome: "Inverno", grupo: "INVERNO", cor: "#818cf8", icone: "folder", ordem: 18 },
    { id: "155786", nome: "Maquiagem", grupo: "MAQUIAGEM", cor: "#f472b6", icone: "spark", ordem: 19 },
    { id: "92197", nome: "NATAL", grupo: "NATAL", cor: "#22c55e", icone: "gift", ordem: 20 },
    { id: "138894", nome: "PIERCING", grupo: "PIERCING", cor: "#a3a3a3", icone: "folder", ordem: 21 },
    { id: "50618", nome: "RECARGA", grupo: "RECARGA", cor: "#0ea5e9", icone: "monitor", ordem: 22 },
    { id: "98897", nome: "VERÃO", grupo: "Verão", cor: "#38bdf8", icone: "folder", ordem: 23 },
    { id: "acessorios", nome: "Acessórios", grupo: "ACESSORIO", cor: "#f59e0b", icone: "folder", ordem: 24 },
    { id: "acessorios-cabelo", nome: "Acessórios de Cabelo", grupo: "ACESSORIOS DE CABELO", cor: "#f9a8d4", icone: "folder", ordem: 25 },
    { id: "decoracao", nome: "Decoração", grupo: "DECORACAO", cor: "#fb7185", icone: "gift", ordem: 26 },
    { id: "doces", nome: "Doces", grupo: "DOCE", cor: "#f472b6", icone: "spark", ordem: 27 },
    { id: "comemoracao", nome: "Comemoração Sazonal", grupo: "COMEMORACAO SAZONAL", cor: "#facc15", icone: "gift", ordem: 28 },
    { id: "comunicacao-visual", nome: "Comunicação Visual", grupo: "COMUNICACAO VISUAL", cor: "#38bdf8", icone: "folder", ordem: 29 },
    { id: "grafica-rapida", nome: "Gráfica Rápida", grupo: "GRAFICA RAPIDA", cor: "#a855f7", icone: "pen", ordem: 30 }
];

const PAPELARIA_FILHOS = [
    { id: "cadernos", nome: "Cadernos", paiId: "50070", cor: "#eab308", icone: "book", ordem: 1, grupo: "PAPELARIA", filtro: "caderno", descricao: "Cadernos em geral." },
    { id: "cadernos-espiral", nome: "Cadernos Espiral", paiId: "cadernos", cor: "#eab308", icone: "book", ordem: 1, grupo: "PAPELARIA", filtro: "espiral" },
    { id: "cadernos-universitarios", nome: "Cadernos Universitários", paiId: "cadernos", cor: "#eab308", icone: "book", ordem: 2, grupo: "PAPELARIA", filtro: "universit" },
    { id: "cadernos-personalizados", nome: "Cadernos Personalizados", paiId: "cadernos", cor: "#eab308", icone: "book", ordem: 3, grupo: "PAPELARIA", filtro: "caderno.{0,24}personaliz|personaliz.{0,24}caderno" },
    { id: "canetas", nome: "Canetas", paiId: "50070", cor: "#f97316", icone: "pen", ordem: 2, grupo: "PAPELARIA", filtro: "caneta" },
    { id: "caneta-esferografica", nome: "Caneta Esferográfica", paiId: "canetas", cor: "#f97316", icone: "pen", ordem: 1, grupo: "PAPELARIA", filtro: "esferograf" },
    { id: "caneta-gel", nome: "Caneta Gel", paiId: "canetas", cor: "#f97316", icone: "pen", ordem: 2, grupo: "PAPELARIA", filtro: "caneta.{0,12}gel|\\bgel\\b" },
    { id: "caneta-marca-texto", nome: "Caneta Marca-Texto", paiId: "canetas", cor: "#f97316", icone: "pen", ordem: 3, grupo: "PAPELARIA", filtro: "marca.?texto|marca-texto" },
    { id: "lapis", nome: "Lápis", paiId: "50070", cor: "#ec4899", icone: "pencil", ordem: 3, grupo: "PAPELARIA", filtro: "l[aá]pis" }
];

function idCat(pai, nome) {
    return `${pai}-${nome}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 90);
}

function arvore(paiId, grupo, nos) {
    const saida = [];
    function walk(pai, itens) {
        itens.forEach((item, indice) => {
            const nome = Array.isArray(item) ? item[0] : item;
            const filhos = Array.isArray(item) ? item[1] : null;
            const id = idCat(pai, nome);
            saida.push({ id, nome, paiId: pai, grupo, ordem: indice + 1, icone: "folder", cor: "#f59e0b" });
            if (filhos?.length) {
                walk(id, filhos);
            }
        });
    }
    walk(paiId, nos);
    return saida;
}

const ARVORES = [
    ...arvore("acessorios", "ACESSORIO", [
        "Bolsa", "Bolsa de Costas", "Bolsa de Lado", "Necessaire", "Carteira Feminina", "Carteira Masculina", "Gargantilha", "Pochete", "Porta Moedas"
    ]),
    ...arvore("acessorios-cabelo", "ACESSORIOS DE CABELO", [
        "Boné",
        ["Buchinha", ["Buchinha Avulsa", "Kit Buchinha"]],
        "Grampo",
        "Kit Elástico e Piranha",
        "Laço de Cabelo",
        "Meia Seda para Cabelo",
        "Molinha de Cabelo",
        ["Pregadeira", ["Bico de Pato", "Kit Miçanga", "Kit Mini Piranha", "Piranha Colorida", "Piranha Metal", "Piranha Plastica"]],
        "Presilhas / Tic Tac",
        ["Silicone", ["Bolsinha Pintinho", "Embalagem Bonitinha", "Fino no Saquinho", "Grosso na Caixa", "Grosso no Necessaire", "Grosso no Saquinho", "Tubo"]],
        ["Tiara/Arco", ["Faixa de Pano", "Tiara Laço", "Tiara Lisa", "Tiara Personagem", "Tiara Pompon"]],
        "Touca de Cetim",
        "Touca Descartavel",
        "Touca Redinha"
    ]),
    ...arvore("96474", "ARTESANATO", [
        "Barbante",
        ["Bastão de Cola Quente", ["Fina", "Grossa"]],
        ["Cola", ["EVA", "Jeans", "Madeira", "Pano", "Cola Silicone", "Fitilho", "Furador de EVA", "Glitter"]],
        ["Isopor", ["Bola de Isopor", "Placa de Isopor"]],
        "Marcadores",
        "Material para Desenho",
        "Perfuradores",
        "Pincel Escolar",
        "Plástico Adesivo",
        "Tesoura",
        ["Tinta", ["Dimensional", "PVA", "Tecido", "Verniz"]]
    ]),
    ...arvore("91063", "AVIAMENTO", ["Agulha", "Elástico", "Linha", "Viés"]),
    ...arvore("89217", "BIJUTERIA", [
        "Brinco",
        ["Cordão", ["Cordão da Amizade", "Kit cordão + brinco"]],
        ["Piercing", ["Rolinha de Piercing", "Língua", "Mamilo", "Nariz", "Orelha", "Queixo/Boca", "Septo", "Sombrancelha", "Tragus", "Transversal", "Umbigo"]],
        "Pulseira/Bracelete"
    ]),
    ...arvore("50084", "BRINQUEDO", [
        "Carinha", "Cartinha", "Dinossauro", "Faz de Conta / Profissões", "Instrumento Musical", "Ioiô", "Jogo", "Mola Maluca", "Ônibus", "Outros", "Panelinha", "Pedagógicos", "Pintura e Colorir", "Pipa", "Skate/bicicleta/patins de dedo", "Slime",
        ["Super Herói", ["Boneco", "Máscara"]]
    ]),
    ...arvore("96573", "CHIP", ["Claro", "Tim", "Vivo"]),
    ...arvore("90815", "CUTELARIA", ["Acetona", "Alicate", "Cortador de Unha", "Kit Unha", "Lixa de Unha", "Pinça", "Tesoura de Unha"]),
    ...arvore("decoracao", "DECORACAO", ["Balão", "Bandeirinha"]),
    ...arvore("50160", "ELETRONICO", [
        "Acessórios",
        ["Bateria", ["9V", "CR2016", "CR2025", "CR2032", "GL", "LR1130/AG10/LR54", "LR41/AG3/LR736", "LR44"]],
        ["Cabos", [
            ["Tipo C", ["USB C para USB C", "USB para USB C"]],
            ["Tipo Iphone", ["USB C para Iphone", "USB para Iphone"]],
            "Tipo V8"
        ]],
        "Caixa de Som",
        ["Carregadores", ["Carregador Portátil", "Para Carro", "Tipo C", "Tipo Iphone", "Tipo V8"]],
        "Cartão de Memória",
        ["Fones de Ouvido", [
            "Bluetooth",
            ["Com Fio", ["P2", "TIPO C", "Tipo Iphone"]],
            ["Headset", ["Bluetooth", "Com Fio"]]
        ]],
        "Maquina de Cortar Cabelo",
        ["Mouse", ["Com Fio", "Sem Fio"]],
        "Pen Drive",
        ["Pilha", ["Comum", "Palito"]],
        "Suporte de Celular"
    ]),
    ...arvore("72132", "INVERNO", ["Cachecol", "Luva", "Meia", "Meia Calça", "Touca"]),
    ...arvore("155786", "MAQUIAGEM", ["Cílios Postiço", "Cola de Cílios", "Cola de Unha Postiça", "Maquiagem Infantil", "Pincel", "Unha Postiça"]),
    ...arvore("73953", "SERVIÇOS DE INFORMÁTICA", ["Digitação", "Encadernação", "Foto", "Impressão", "Plastificação", "Xerox"])
];

export const CAT_PADRAO = [...RAIZES, ...PAPELARIA_FILHOS, ...ARVORES].map(cat);

export function novaCategoria(paiId = null, ordem = 1) {
    return cat({
        id: "",
        nome: "",
        paiId,
        ordem,
        descricao: "",
        ativo: true
    });
}

const NOMES_LISTA = {
    "50070": "Papelaria",
    "96474": "Artesanato",
    "50084": "Brinquedo",
    "91063": "Aviamento",
    "89217": "Bijuteria",
    "96573": "Chip",
    "90815": "Cutelaria",
    "50160": "Eletrônico",
    "72132": "Inverno",
    "155786": "Maquiagem"
};

function ajustarLegado(item) {
    const nome = item?.nome;
    const nomeLista = NOMES_LISTA[item?.id];
    if (nomeLista && nome === String(nome || "").toUpperCase()) {
        return { ...item, nome: nomeLista, ativo: true };
    }
    if (item?.id === "73953" && nome === "INFORMÁTICA") {
        return { ...item, nome: "Serviços de Informática", ativo: true };
    }
    if (item?.id === "50160" && item.ativo === false) {
        return { ...item, ativo: true };
    }
    return item;
}

export function lerCategorias() {
    if (sementeBloqueada(CAT_KEY)) {
        return [];
    }
    const padrao = CAT_PADRAO.map((item) => ({ ...item }));
    try {
        const bruto = JSON.parse(localStorage.getItem(CAT_KEY) || "null");
        if (Array.isArray(bruto) && bruto.length) {
            const salvas = bruto.map((item) => cat(ajustarLegado(item)));
            const ids = new Set(salvas.map((item) => item.id));
            const extras = padrao.filter((item) => !ids.has(item.id));
            const lista = extras.length ? [...salvas, ...extras] : salvas;
            const mudou = salvas.some((item, indice) => {
                const original = bruto[indice] || {};
                return item.nome !== original.nome || item.ativo !== (original.ativo !== false);
            });
            if (mudou) {
                gravarCategorias(salvas);
            }
            return lista;
        }
    } catch {
        /* seed */
    }
    gravarCategorias(padrao);
    return padrao;
}

export function gravarCategorias(lista) {
    localStorage.setItem(CAT_KEY, JSON.stringify(lista));
    return lista;
}

export function chaveGrupo(nome) {
    return String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/S\s*$/g, "")
        .trim();
}

export function produtoNaCategoria(produto, categoria) {
    const grupoProd = chaveGrupo(produto?.grupo || produto?.categoria);
    const grupoCat = chaveGrupo(categoria?.grupo || categoria?.nome);
    const noGrupo = grupoProd === grupoCat
        || (grupoCat && grupoProd.includes(grupoCat))
        || (grupoProd && grupoCat.includes(grupoProd));
    if (categoria?.filtro) {
        try {
            return noGrupo && new RegExp(categoria.filtro, "i").test(produto?.nome || "");
        } catch {
            return noGrupo;
        }
    }
    return noGrupo;
}

export function filhosDe(lista, paiId) {
    const chave = paiId || null;
    return lista
        .filter((item) => String(item.paiId || "") === String(chave || ""))
        .sort((a, b) => (a.ordem - b.ordem) || a.nome.localeCompare(b.nome, "pt"));
}

export function mapaContagem(lista, produtos) {
    const memo = {};
    function qtd(categoria) {
        if (memo[categoria.id] != null) {
            return memo[categoria.id];
        }
        const filhos = filhosDe(lista, categoria.id);
        if (categoria.filtro) {
            memo[categoria.id] = produtos.filter((p) => produtoNaCategoria(p, categoria)).length;
            return memo[categoria.id];
        }
        if (filhos.length) {
            memo[categoria.id] = filhos.reduce((soma, filho) => soma + qtd(filho), 0);
            return memo[categoria.id];
        }
        memo[categoria.id] = produtos.filter((p) => produtoNaCategoria(p, categoria)).length;
        return memo[categoria.id];
    }
    lista.forEach(qtd);
    return memo;
}

export function ehRaiz(categoria) {
    return !categoria?.paiId;
}

export function resumoCategorias(lista, produtos) {
    const raizes = lista.filter(ehRaiz);
    const subs = lista.filter((c) => !ehRaiz(c));
    const counts = mapaContagem(lista, produtos);
    const vinculados = raizes.reduce((soma, c) => soma + (counts[c.id] || 0), 0);
    return {
        total: raizes.length,
        subcategorias: subs.length,
        vinculados,
        ativas: raizes.filter((c) => c.ativo !== false).length,
        inativas: raizes.filter((c) => c.ativo === false).length,
        counts
    };
}

export function caminhoDa(lista, id) {
    const porId = new Map(lista.map((c) => [String(c.id), c]));
    const nomes = [];
    let atual = porId.get(String(id));
    const visto = new Set();
    while (atual && !visto.has(atual.id)) {
        visto.add(atual.id);
        nomes.unshift(atual.nome);
        atual = atual.paiId ? porId.get(String(atual.paiId)) : null;
    }
    return nomes;
}

export function importarLinhas(texto, atuais) {
    const linhas = String(texto || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const saida = atuais.map((c) => ({ ...c }));
    const porNome = new Map(saida.map((c) => [c.nome.toUpperCase(), c]));
    linhas.forEach((linha, idx) => {
        if (idx === 0 && /nome/i.test(linha) && /pai|status/i.test(linha)) {
            return;
        }
        const partes = linha.split(/[;,\t]/).map((p) => p.trim());
        const nome = partes[0];
        if (!nome) {
            return;
        }
        const paiNome = partes[1] || "";
        const ativo = !/inativ/i.test(partes[2] || "ativo");
        if (porNome.has(nome.toUpperCase())) {
            return;
        }
        const pai = paiNome ? porNome.get(paiNome.toUpperCase()) : null;
        const nova = cat({
            id: `imp-${Date.now()}-${idx}`,
            nome,
            paiId: pai?.id || null,
            ativo,
            ordem: saida.length + 1,
            grupo: pai?.grupo || nome
        });
        saida.push(nova);
        porNome.set(nome.toUpperCase(), nova);
    });
    return saida;
}

function csvCampo(valor) {
    const texto = String(valor ?? "");
    if (/[;"\n\r]/.test(texto)) {
        return `"${texto.replaceAll("\"", "\"\"")}"`;
    }
    return texto;
}

function baixarCsv(nome, linhas) {
    const blob = new Blob([`\uFEFF${linhas.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = nome;
    link.click();
    URL.revokeObjectURL(url);
}

export function exportarCategoriasCsv(lista, raizes) {
    const linhas = ["Descrição;Caminho;Categoria pai;Situação"];
    function walk(item) {
        const caminho = caminhoDa(lista, item.id).join(" > ");
        const pai = item.paiId ? lista.find((atual) => String(atual.id) === String(item.paiId)) : null;
        linhas.push([
            item.nome,
            caminho,
            pai?.nome || "",
            item.ativo === false ? "Inativo" : "Ativo"
        ].map(csvCampo).join(";"));
        filhosDe(lista, item.id).forEach(walk);
    }
    (raizes || lista.filter((item) => !item.paiId)).forEach(walk);
    baixarCsv("categorias-produtos.csv", linhas);
    return linhas.length - 1;
}

export function baixarModeloCategorias() {
    baixarCsv("modelo-categorias.csv", [
        "Descrição;Caminho;Categoria pai;Situação",
        "Acessórios;Acessórios;;Ativo",
        "Bolsa;Acessórios > Bolsa;Acessórios;Ativo",
        "Bolsa de Costas;Acessórios > Bolsa de Costas;Acessórios;Ativo"
    ]);
}

function partesCsv(linha) {
    const partes = [];
    let atual = "";
    let aspas = false;
    for (let i = 0; i < linha.length; i += 1) {
        const char = linha[i];
        if (char === "\"") {
            if (aspas && linha[i + 1] === "\"") {
                atual += "\"";
                i += 1;
            } else {
                aspas = !aspas;
            }
        } else if ((char === ";" || char === "\t") && !aspas) {
            partes.push(atual.trim());
            atual = "";
        } else {
            atual += char;
        }
    }
    partes.push(atual.trim());
    return partes;
}

export function importarPlanilhaCategorias(texto, atuais) {
    const linhas = String(texto || "").replace(/^\uFEFF/, "").split(/\r?\n/).map((linha) => linha.trim()).filter(Boolean);
    if (!linhas.length) {
        return { lista: atuais, incluidas: 0 };
    }
    const cabecalho = partesCsv(linhas[0]).map((item) => item.toLowerCase());
    const temCabecalho = cabecalho.some((item) => /descri|caminho|nome|pai|situa|status/.test(item));
    const indice = (teste) => cabecalho.findIndex((item) => teste.test(item));
    const colNome = temCabecalho ? indice(/descri|^nome/) : 0;
    const colCaminho = temCabecalho ? indice(/caminho/) : -1;
    const colPai = temCabecalho ? indice(/pai|grupo/) : 1;
    const colSituacao = temCabecalho ? indice(/situa|status|ativo/) : 2;
    const saida = atuais.map((item) => ({ ...item }));
    let incluidas = 0;
    let seq = 0;

    function acharFilho(paiId, nome) {
        const alvo = nome.toLocaleLowerCase("pt-BR");
        return saida.find((item) => String(item.paiId || "") === String(paiId || "") && item.nome.toLocaleLowerCase("pt-BR") === alvo);
    }

    function garantir(paiId, nome, ativo) {
        const existe = acharFilho(paiId, nome);
        if (existe) {
            if (ativo === false) {
                existe.ativo = false;
            }
            return existe;
        }
        const pai = paiId ? saida.find((item) => String(item.id) === String(paiId)) : null;
        seq += 1;
        const nova = cat({
            id: `imp-${Date.now()}-${seq}`,
            nome,
            paiId: paiId || null,
            ativo: ativo !== false,
            ordem: saida.length + 1,
            grupo: pai?.grupo || nome
        });
        saida.push(nova);
        incluidas += 1;
        return nova;
    }

    linhas.slice(temCabecalho ? 1 : 0).forEach((linha) => {
        const partes = partesCsv(linha);
        const situacao = colSituacao >= 0 ? partes[colSituacao] || "" : "";
        const ativo = !/inativ/i.test(situacao);
        const caminho = colCaminho >= 0 ? partes[colCaminho] || "" : "";
        if (caminho) {
            const nomes = caminho.split(/\s*>\s*/).map((item) => item.trim()).filter(Boolean);
            let paiId = null;
            nomes.forEach((nome) => {
                paiId = garantir(paiId, nome, ativo).id;
            });
            return;
        }
        const nome = partes[colNome >= 0 ? colNome : 0] || "";
        if (!nome) {
            return;
        }
        const paiNome = colPai >= 0 ? partes[colPai] || "" : "";
        const pai = paiNome
            ? saida.find((item) => item.nome.toLocaleLowerCase("pt-BR") === paiNome.toLocaleLowerCase("pt-BR"))
            : null;
        garantir(pai?.id || null, nome, ativo);
    });
    return { lista: saida, incluidas };
}
