import { produtosLoja } from "./catalogoLoja";
import { urlMidia } from "../services/produtoMidia.service";

export const LOJA_CFG_KEY = "erp-loja-cfg-v2";
export const LOJA_CARRINHO_KEY = "erp-loja-carrinho-v1";
export const LOJA_CLIENTES_KEY = "erp-loja-clientes-v1";
export const LOJA_CLIENTE_KEY = "erp-loja-cliente-v1";
export const LOJA_ARQUIVOS_KEY = "erp-loja-arquivos-v1";
export const LOJA_DESEJOS_KEY = "erp-loja-desejos-v1";
export const LOJA_NEWS_KEY = "erp-loja-newsletter-v1";
export const LOJA_PEDIDOS_EVT = "erp-loja-pedido";

export const LOJA_SECOES = {
    personalize: [
        { id: "logo", nome: "Logo" },
        { id: "visual", nome: "Visual da loja" },
        { id: "banners", nome: "Banners" },
        { id: "html", nome: "Incluir código HTML" },
        { id: "css", nome: "Editar CSS" },
        { id: "redes", nome: "Redes Sociais" },
        { id: "selos", nome: "Selos" },
        { id: "paginas", nome: "Páginas de conteúdo" },
        { id: "email", nome: "Editor de e-mail" },
        { id: "video", nome: "Vídeo em destaque" },
        { id: "blog", nome: "Blog" },
        { id: "rodape", nome: "Rodapé" },
        { id: "pagina", nome: "Página do produto" },
        { id: "ordenar", nome: "Ordenar itens" }
    ],
    configuracoes: [
        { id: "gerais", nome: "Gerais" },
        { id: "dados", nome: "Dados da loja" },
        { id: "atendimento", nome: "Atendimento e WhatsApp" },
        { id: "usuarios", nome: "Usuários" },
        { id: "pagamentos", nome: "Formas de pagamento" },
        { id: "envios", nome: "Formas de envio" },
        { id: "dominio", nome: "Domínio próprio" },
        { id: "api", nome: "Chave para API" },
        { id: "arquivos", nome: "Gerenciador de arquivos" }
    ]
};

export const ENVIOS_RODAPE = [
    { id: "01", nome: "Correios", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/correiosenvio.png" },
    { id: "03", nome: "Jadlog", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/jadlogenvio.png" },
    { id: "04", nome: "Loggi", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/loggienvio.png" },
    { id: "05", nome: "J&T", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/jtenvio.png" },
    { id: "06", nome: "Azul Cargo", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/cargoenvio.png" },
    { id: "07", nome: "LATAM Cargo", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/latamenvio.png" },
    { id: "08", nome: "Buslog", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/buslogenvio.png" },
    { id: "09", nome: "Entrega expressa", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/expressaenvio.png" },
    { id: "10", nome: "Transportadora", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/transportadoraenvio.png" },
    { id: "11", nome: "Retirar na loja", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/retireenvio.png" },
    { id: "12", nome: "Envio digital", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/digitalenvio.png" },
    { id: "13", nome: "Agendamento", imagem: "https://cdn.awsli.com.br/1929/1929647/arquivos/agendamentoenvio.png" }
];

export function enviosDoRodape(cfg) {
    const rodape = cfg?.rodape || {};
    if (rodape.envio === false) {
        return [];
    }
    const porId = Object.fromEntries(ENVIOS_RODAPE.map((item) => [item.id, item]));
    const lista = (Array.isArray(rodape.envioCodigos) ? rodape.envioCodigos : [])
        .map((id) => porId[String(id).padStart(2, "0")] || porId[String(id)])
        .filter(Boolean);
    if (String(rodape.envioImagem || "").trim()) {
        lista.push({ id: "personalizada", nome: "Personalizada", imagem: rodape.envioImagem });
    }
    return lista;
}

export const LOJA_PADRAO = {
    dados: {
        nome: "Tem de Tudo",
        razao: "Tem de Tudo Papelaria, Presentes, Personalizados e Gráfica LTDA",
        cnpj: "",
        email: "atendimento@temdetudovr.com.br",
        telefone: "(24) 98157-7578",
        whatsapp: "5524981285708",
        whatsappVenda: "552433431575",
        whatsappLaser: "5524981352920",
        endereco: "Av. Visc. do Rio Branco, N. 392 - Água Limpa",
        cidade: "Volta Redonda",
        uf: "RJ",
        cep: "27250-250",
        horario: "Seg a Sex, das 8h30 às 18h30",
        horarioSab: "Sáb, das 8h30 às 12h30",
        horarioExtra: "",
        dominio: "www.temdetudovr.com.br"
    },
    visual: {
        corPrimaria: "#7b2bd6",
        corFundo: "#ffffff",
        corTexto: "#201f1f",
        corPreco: "#7b2bd6",
        corMenu: "#ffffff",
        corMenuTxt: "#6d28d9",
        corIcone: "#7b2bd6",
        corWhatsapp: "#25d366",
        corBusca: "#f4f2f7",
        corBuscaTxt: "#a39aab",
        corTarja: "#7b2bd6",
        corTitulo: "#5b21b6",
        corSuporte: "#10cf2d",
        fonte: "Anek Latin"
    },
    logo: {
        url: "",
        icone: "",
        texto: "TEM DE TUDO VR"
    },
    gerais: {
        tituloSite: "Tem de Tudo VR",
        descricao: "Papelaria, presentes, personalizados e gráfica em Volta Redonda.",
        produtosPorPagina: 20,
        mostrarEstoque: false,
        vitrineAtiva: true
    },
    htmlExtra: "",
    cssExtra: "",
    redes: {
        facebook: "https://www.facebook.com/papelariatemdetudo",
        twitter: "",
        pinterest: "",
        instagram: "https://www.instagram.com/lojatemdetudovr",
        youtube: "https://www.youtube.com/watch?v=WdcjqZoLnrM",
        tiktok: "",
        instaF: true,
        instaR: true,
        instaV: 1,
        instaQ: 1,
        instaM: 1,
        instaT: "",
        facebookBox: true
    },
    email: {
        remetente: "Tem de Tudo <atendimento@temdetudovr.com.br>",
        assuntoBoasVindas: "Bem-vindo à Tem de Tudo",
        htmlBoasVindas: "<p>Olá {{nome}},</p><p>Sua conta na Tem de Tudo foi criada. Aproveite os lançamentos e a personalização a laser.</p>"
    },
    dominioProprio: {
        host: "www.temdetudovr.com.br",
        ssl: true
    },
    apiKey: "",
    banners: [
        {
            id: "caneca",
            titulo: "Personalize sua Caneca",
            subtitulo: "Do seu jeito • Com sua foto • Com sua frase",
            estilo: "caneca",
            link: "/busca?q=caneca",
            ativo: true
        },
        {
            id: "papelaria-full",
            titulo: "Papelaria",
            subtitulo: "Agenda, papel e mais",
            estilo: "imagem",
            imagem: "/loja/banners/papelaria/fullbanner1.png",
            imagemMobile: "/loja/banners/papelaria/fullbanner1mobile.png",
            link: "/c/PAPELARIA",
            ativo: true
        },
        {
            id: "escrita-full",
            titulo: "Escrita",
            subtitulo: "Canetas e mais",
            estilo: "imagem",
            imagem: "/loja/banners/papelaria/fullbanner2.png",
            imagemMobile: "/loja/banners/papelaria/fullbanner2mobile.png",
            link: "/busca?q=caneta",
            ativo: true
        },
        {
            id: "laser",
            titulo: "Personalização a LASER",
            subtitulo: "Canetas, copos e chaveiros personalizados do seu jeito!",
            estilo: "laser",
            link: "/c/PERSONALIZADO",
            ativo: true
        },
        {
            id: "copa",
            titulo: "Queridinhos 2026",
            subtitulo: "Álbum oficial da Copa do Mundo FIFA 2026",
            estilo: "copa",
            link: "/busca?q=copa",
            ativo: true
        }
    ],
    miniBanners: [
        {
            id: "organizacao",
            titulo: "Organização",
            imagem: "/loja/banners/papelaria/minibanner1.png",
            link: "/c/UTILIDADES",
            ativo: true
        },
        {
            id: "cadernos",
            titulo: "Cadernos",
            imagem: "/loja/banners/papelaria/minibanner2.png",
            link: "/busca?q=caderno",
            ativo: true
        }
    ],
    vitrines: [
        { id: "destaques", titulo: "Destaques da Loja", tipo: "preco", grupo: "PERSONALIZADO", busca: "" },
        { id: "lancamentos", titulo: "Lançamentos", tipo: "preco", grupo: "", busca: "" },
        { id: "mais-vendidos", titulo: "Mais Vendidos", tipo: "estoque", grupo: "", busca: "" },
        { id: "brinquedo", titulo: "Brinquedo", tipo: "grupo", grupo: "BRINQUEDO", busca: "" },
        { id: "copa", titulo: "Copa do Mundo 2026", tipo: "busca", grupo: "", busca: "copa do mundo|fifa|album oficial|figurin" }
    ],
    categoriasDestaque: [
        { id: "papelaria-fofa", nome: "Papelaria Fofa", grupo: "PAPELARIA", cor: "#ff4f93" },
        { id: "plotagem", nome: "Plotagem", busca: "plotagem", cor: "#f5c400" },
        { id: "polaroid", nome: "Polaroid", busca: "polaroid", cor: "#7a3ff2" },
        { id: "adesivos", nome: "Adesivos", busca: "adesivo", cor: "#2fce73" }
    ],
    selos: [
        { id: "frete", titulo: "Frete Econômico", texto: "para todo o Brasil", icone: "truck", link: "" },
        { id: "parcela", titulo: "Parcelamentos em", texto: "até 12x no cartão", icone: "card", link: "" },
        { id: "seguro", titulo: "Compra Garantida", texto: "loja 100% Segura", icone: "lock", link: "" },
        { id: "producao", titulo: "Produção Própria", texto: "Personalização de qualidade", icone: "gear", link: "" }
    ],
    textos: {
        todasCategorias: "Todas as categorias",
        escolhaCategorias: "",
        escolhaMarca: "Escolha pela marca",
        desejos: "Desejos",
        adicionar: "Adicionar",
        comprarWhatsapp: "Comprar pelo whatsapp",
        relacionados: "Aproveite e compre também",
        depoimentos: "Quem já comprou e recomenda",
        instagram: "Gostou? Segue a gente",
        fale: "Enviar mensagem",
        wpTitulo: "Estamos no whatsapp",
        telTitulo: "Dúvidas Sobre o Pagamento",
        mailTitulo: "Assunto: Site",
        freteGratis: "FRETE GRÁTIS",
        pixTxt: "no pix",
        desejosAdd: "Adicionar aos desejos",
        disponivel: "Disponível",
        codigo: "Cód",
        descricao: "Descrição do Produto",
        rodapeSobre: "Sobre nós",
        rodapePaginas: "Institucional",
        rodapeSocial: "Redes Sociais",
        rodapePagamento: "Formas de Pagamento",
        rodapeSelos: "Selos de Segurança",
        rodapeEnvio: "Formas de envio",
        marcasSingular: "Marca",
        marcasPlural: "Marcas"
    },
    tema: {
        desejos: true,
        desejosIcone: "1",
        topoFlutuante: true,
        carrinhoLateral: true,
        carrinhoIcone: "4",
        instagram: true,
        produtosLinha: 5,
        produtosLinhaMobile: 2,
        logoDesktop: 260,
        logoMobile: 29,
        suporte: 2,
        suporteLado: "esquerdo",
        suporteAltura: 20,
        suporteDistancia: 20,
        fale: true,
        rastreio: 1,
        infoDestaque: false,
        infoDestaqueIcone: "presente",
        infoDestaqueTxt: "Novo por aqui? Use o cupom",
        infoDestaqueTxt2: "BEMVINDO",
        infoDestaqueLink: "",
        marcasAuto: true,
        notificacao: true,
        notificacaoD: 1,
        depoimentos: true,
        depoimentosAuto: true,
        barraMobile: true,
        barraItens: ["01", "02", "04", "05", "07"]
    },
    listagem: {
        imagemQuadrada: true,
        variacoes: true,
        linhasTitulo: 3,
        fixarBotao: true,
        textoBotao: "Adicionar",
        carrossel: true,
        carrosselAuto: true,
        porLinha: 5,
        porLinhaMobile: 2,
        esconderPreco: false,
        esconderParcelado: false,
        esconderAvista: false,
        whatsapp: true,
        whatsappTxt: "Comprar pelo whatsapp",
        whatsappMsg: "",
        whatsappLista: true,
        whatsappProduto: true,
        bandeiras: true,
        esconderFrete: true,
        esconderFreteGratis: true,
        faixas: [
            { palavra: "", titulo: "", descricao: "" },
            { palavra: "", titulo: "", descricao: "" },
            { palavra: "", titulo: "", descricao: "" }
        ],
        titulos: {
            destaques: "Destaques da Loja",
            lancamentos: "Lançamentos",
            vendidos: "Mais Vendidos"
        }
    },
    atendimento: [
        { id: "wp1", tipo: "whatsapp", numero: "+55 (24) 3343-1575", nome: "Elen/Nadia/Arthur", setor: "Venda", foto: "https://cdn.awsli.com.br/2821/2821873/arquivos/loja--gua-limpa.png", mensagem: "" },
        { id: "wp2", tipo: "whatsapp", numero: "+55 (24) 98128-5708", nome: "Gabriela", setor: "Venda", foto: "", mensagem: "" },
        { id: "wp3", tipo: "whatsapp", numero: "+55 (24) 98135-2920", nome: "Gabriel", setor: "Venda", foto: "", mensagem: "" },
        { id: "tel1", tipo: "telefone", numero: "+55 (24) 98157-7578", nome: "Dept. Financeiro", setor: "Financeiro", foto: "" },
        { id: "mail1", tipo: "email", numero: "atendimento@temdetudovr.com.br", nome: "Geral", setor: "", foto: "" }
    ],
    video: {
        ativo: true,
        titulo: "Queridinhos 2026",
        link: "https://www.youtube.com/watch?v=WdcjqZoLnrM",
        produtos: true,
        produtosTxt: "Produtos no vídeo",
        produtosAuto: true
    },
    blog: {
        ativo: false,
        data: true,
        resumo: true,
        comentarios: true,
        compartilhar: true,
        feed: false,
        feedTxt: "Últimas postagens",
        autor: false,
        autores: [
            { nome: "", foto: "", bio: "" },
            { nome: "", foto: "", bio: "" },
            { nome: "", foto: "", bio: "" }
        ]
    },
    newsletter: {
        ativo: true,
        titulo: "Fique por dentro!",
        texto: "Receba em seu e-mail novidades, promoções exclusivas, lançamentos e muito mais!",
        placeholder: "Digite seu e-mail",
        sucesso: "Tudo certo! Agora é só aproveitar 😉",
        popup: true,
        popupSegundos: 30,
        cupom: "",
        imagem: ""
    },
    rodape: {
        logo: "",
        endereco: "Av. Visc. do Rio Branco, N. 392 - Agua Limpa, Volta Redonda - RJ, 27250-250",
        envio: true,
        envioTxt: "Formas de envio",
        envioCodigos: ["11", "10", "01", "03", "08"],
        envioImagem: ""
    },
    pix: { ativo: true, desconto: 10 },
    cupons: [
        { qtd: 5, desconto: 10, codigo: "CUPOM10" },
        { qtd: 10, desconto: 15, codigo: "CUPOM20" },
        { qtd: 15, desconto: 20, codigo: "CUPOM30" }
    ],
    personalizador: {
        ativo: true,
        bandeira: "📝 Personalize seu Produto",
        botao: "COMPRAR",
        observacao: "Informe seu nome, WhatsApp, frase desejada e envie sua foto para personalização.",
        titulo: "Personalize seu Produto",
        ajuda: "Informe seu nome, WhatsApp, frase desejada e envie sua foto para personalização.",
        campos: [
            {
                tipo: 1,
                palavra: "personalizado",
                titulo: "Nome | WhatsApp | Frase",
                placeholder: "Ex.: Felipe | (24) 99999-9999 | Amo Você",
                linhas: 1,
                limite: 300,
                obrigatorio: true,
                aux: "",
                variacoes: ["", "", ""]
            },
            {
                tipo: 2,
                palavra: "personalizado",
                titulo: "📸 Envie sua Foto ou Arte",
                placeholder: "(JPG, PNG ou PDF)",
                formatos: "JPG, PNG, PDF",
                linhas: 1,
                limite: 300,
                obrigatorio: false,
                aux: "",
                variacoes: ["", "", ""]
            }
        ]
    },
    calculadoraM2: {
        ativo: true,
        palavra: "m²",
        objeto: "Metro Quadrado",
        txt: "m²",
        alturaTxt: "Altura (m)",
        altura: 1,
        larguraTxt: "Largura (m)",
        largura: 1,
        duvida: "Informe as medidas em metros. Ex.: 1,50 x 0,70",
        link: ""
    },
    pagina: {
        imagem: 600,
        fotosModelo: 1,
        fotosAltura: 140,
        compartilhar: true,
        resumoFlutuante: true,
        frete: true,
        variacaoMiniatura: true,
        variacaoNome: true,
        variacaoAuto: 1,
        variacaoTxt: "Primeiro você deve escolher uma opção.",
        descricaoModo: 1,
        descricaoCurta: true,
        pagamentoCompacto: true,
        pagamentoTxt: "mais formas de pagamento",
        aVista: true,
        aVistaModo: 1,
        aVistaIcone: "1",
        aVistaTxt: "no pix",
        aVistaDesc: 10,
        tabela: true,
        tabelaProduto: true,
        tabelaNome: "Tabela de medidas",
        tabelas: [
            { imagem: "", palavra: "" },
            { imagem: "", palavra: "" },
            { imagem: "", palavra: "" }
        ],
        validade: false,
        validadeTxt: "Validade:",
        validadeAviso: "Perto do vencimento",
        validadeDias: 30,
        prevenda: true,
        prevendaTxt: "Pré-Venda",
        prevendaTxt2: "Lançamento:",
        prevendaTxt3: "Pré-venda com previsão de envio para 2ª quinzena de Maio/26.",
        prevendaContagem: true,
        linkExterno: true
    },
    ordem: {
        home: [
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
        ],
        produto: ["descricao", "avaliacoes", "recomendados", "compre-junto"],
        categoria: ["descricao", "banner", "newsletter", "listagem"]
    },
    paginas: [
        {
            slug: "quem-somos",
            titulo: "Quem Somos",
            html: "<p>Na Tem de Tudo você encontra o que precisa em papelaria, presentes, personalizados e gráfica. Atendemos Volta Redonda e enviamos para todo o Brasil.</p>"
        },
        {
            slug: "privacidade",
            titulo: "Política de privacidade",
            html: "<p>Os dados informados no site são usados para processar pedidos, emitir nota e falar com você sobre a compra.</p>"
        },
        {
            slug: "trocas",
            titulo: "Política de Trocas e Devoluções",
            html: "<p>Trocas em até 7 dias para produtos com defeito de fabricação, com nota fiscal. Personalizados sob medida não têm troca por arrependimento.</p>"
        },
        {
            slug: "frete",
            titulo: "Meios de Pagamento e de Frete",
            html: "<p>Aceitamos Pix, cartão e boleto. Enviamos pelos Correios, Jadlog e Buslog, além de retirada na loja.</p>"
        }
    ],
    pagamentos: [
        { id: "pix", nome: "Pix", ativo: true },
        { id: "credito", nome: "Cartão de crédito", ativo: true },
        { id: "debito", nome: "Cartão de débito", ativo: true },
        { id: "boleto", nome: "Boleto", ativo: false },
        { id: "whatsapp", nome: "Combinar no WhatsApp", ativo: true }
    ],
    envios: [
        { id: "retirada", nome: "Retirar na loja", ativo: true },
        { id: "jadlog", nome: "Jadlog", ativo: true },
        { id: "buslog", nome: "Buslog", ativo: true },
        { id: "correios", nome: "Correios", ativo: true }
    ],
    depoimentos: [
        { nome: "Pedro Henrique", cidade: "São Paulo/SP", texto: "O produto chegou perfeitamente.", nota: 5, avatar: "https://bit.ly/3vdhy0T", link: "" },
        { nome: "Aparecida Souza", cidade: "", texto: "O nome já diz tudo, vai lá e constate, tudo o que vc precisa vc acha ☺️ Atendimento top", nota: 5, avatar: "https://cdn.awsli.com.br/2821/2821873/arquivos/unnamed.png", link: "https://maps.app.goo.gl/8JJbFC5nNMagx6yJ" },
        { nome: "ItsDeyvison", cidade: "", texto: "Ótimo atendimento 👏🏻👏🏻👏🏻 …", nota: 5, avatar: "https://cdn.awsli.com.br/2821/2821873/arquivos/unnamed--1-.png", link: "https://maps.app.goo.gl/vR9UPPteFjQAUQew" }
    ],
    marcasDestaque: ["ACP", "Alfacell", "TEM DE TUDO", "JOCAR OFFICE", "LETRON"],
    menu: {
        quantidade: 8,
        modelo: 1,
        abertura: 4,
        produtos: true,
        todas: true,
        todasTxt: "Todas as categorias",
        icones: true,
        iconeTamanho: 20,
        iconesLista: [
            "https://cdn.awsli.com.br/2821/2821873/arquivos/papelaria.png",
            "https://cdn.awsli.com.br/2821/2821873/arquivos/presentes.png",
            "https://cdn.awsli.com.br/2821/2821873/arquivos/organizacao.png",
            "",
            "",
            "",
            "",
            "",
            "",
            ""
        ],
        paginas: [
            { nome: "Institucional", link: "/p/quem-somos" },
            { nome: "", link: "" },
            { nome: "", link: "" }
        ],
        rapido: true
    },
    checkout: {
        quemCompra: 1,
        pularEmail: true,
        semSenha: true,
        mensagem: true,
        alertaAntigo: false,
        alertaTxt: "FRETE GRÁTIS",
        freteAlerta: 1,
        freteAviso: 1,
        freteFixo: 1,
        freteMinimo: 1000,
        freteLateral: 1,
        cupomAuto: false,
        cupomQuando: 3,
        cupomMinimo: 300,
        cupomCodigo: "",
        cupomBeneficio: "",
        progressivo: true,
        progressivoNome: "",
        progressivoOnde: 2,
        progressivoPalavra: "#Desconto",
        progressivoQuando: 1,
        progressivoTipo: 2,
        niveis: [
            { minimo: 5, desconto: 10, codigo: "CUPOM10" },
            { minimo: 10, desconto: 15, codigo: "CUPOM20" },
            { minimo: 15, desconto: 20, codigo: "CUPOM30" }
        ],
        embalagem: false,
        embalagemId: "",
        embalagemValor: 15,
        agendar: false,
        agendarEnvio: "",
        agendarPeriodos: ["03", "07"],
        agendarSem: [6, 0],
        agendarInicio: 8,
        agendarFim: 18,
        agendarBloqueio: "2025-08-10",
        expressa: false,
        expressaEnvio: "",
        expressaDias: [1, 2, 3],
        expressaInicio: 8,
        expressaFim: 18,
        expressaTempo: 3
    },
    ofertas: {
        ativo: true,
        texto: "Ofertas",
        subtitulo: "Por tempo limitado",
        icone: "1",
        categoriaId: "23632850",
        menu: 0,
        listagem: 1,
        pagina: 2,
        estoque: 2,
        timer: 1,
        data: "10/08/2025",
        baixou: true,
        baixouMobile: true
    }
};

const VISUAL_DERIVA = {
    corPrimaria: "#ff2f92",
    corMenu: "#ffffff",
    corMenuTxt: "#4a4453",
    corIcone: "#7c3aed"
};

const VISUAL_LILAS = {
    corPrimaria: "#f394bd",
    corMenu: "#ecd6fc",
    corMenuTxt: "#8632c1",
    corIcone: "#8632c1"
};

const VISUAL_ROXO = {
    corPrimaria: "#7b2bd6",
    corMenu: "#7b2bd6",
    corMenuTxt: "#ffffff",
    corIcone: "#7b2bd6"
};

const CATS_ANTIGAS = {
    papelaria: "Papelaria",
    escrita: "Escrita",
    cadernos: "Cadernos",
    presentes: "Presentes",
    organizacao: "Organização",
    novidades: "Novidades"
};

const ORDEM_VITRINE = ["destaques", "lancamentos", "mais-vendidos"];

function paletaPadrao(visual, salvo) {
    const troca = (chave, antigo) => (!salvo[chave] || salvo[chave] === antigo ? LOJA_PADRAO.visual[chave] : visual[chave]);
    return {
        ...visual,
        corPrimaria: LOJA_PADRAO.visual.corPrimaria,
        corMenu: LOJA_PADRAO.visual.corMenu,
        corMenuTxt: LOJA_PADRAO.visual.corMenuTxt,
        corIcone: LOJA_PADRAO.visual.corIcone,
        corPreco: troca("corPreco", "#9e6d9a"),
        corTarja: troca("corTarja", "#9e6d9a"),
        corTitulo: troca("corTitulo", "#767676"),
        corBusca: troca("corBusca", "#f6f6f6"),
        corBuscaTxt: troca("corBuscaTxt", "#bebebe"),
        corWhatsapp: troca("corWhatsapp", "#5ed979")
    };
}

function visualLoja(bruto) {
    const salvo = bruto?.visual || {};
    const visual = { ...LOJA_PADRAO.visual, ...salvo };
    const bate = (mapa) => Object.entries(mapa).every(([chave, cor]) => !salvo[chave] || salvo[chave] === cor);
    if (bate(VISUAL_DERIVA) || bate(VISUAL_LILAS) || bate(VISUAL_ROXO)) {
        return paletaPadrao(visual, salvo);
    }
    return visual;
}

export function ordenarVitrines(lista) {
    const itens = [...(lista || [])];
    const conhecidos = ORDEM_VITRINE.map((id) => itens.find((v) => v.id === id)).filter(Boolean);
    const resto = itens.filter((v) => !ORDEM_VITRINE.includes(v.id));
    return [...conhecidos, ...resto];
}

function selosLoja(bruto) {
    const lista = Array.isArray(bruto?.selos) ? bruto.selos : null;
    if (!lista) {
        return LOJA_PADRAO.selos.map((selo) => ({ ...selo }));
    }
    const limpa = lista.filter((selo) => selo.id !== "personalizado");
    const ids = new Set(limpa.map((selo) => selo.id));
    const conhecidos = new Set(["frete", "parcela", "seguro", "producao", "envio"]);
    const soPadrao = limpa.length > 0 && limpa.length <= 5 && limpa.every((selo) => conhecidos.has(selo.id));
    if (soPadrao) {
        return LOJA_PADRAO.selos.map((padrao) => {
            const salvo = limpa.find((selo) => selo.id === padrao.id);
            if (!salvo) {
                return { ...padrao };
            }
            const tituloVelho = salvo.id === "parcela" && (salvo.titulo === "Parcelamento em" || salvo.titulo === "Parcelamentos em");
            return {
                ...padrao,
                ...salvo,
                titulo: tituloVelho ? padrao.titulo : (salvo.titulo || padrao.titulo),
                texto: salvo.texto || padrao.texto,
                icone: padrao.icone
            };
        });
    }
    return [...limpa, ...LOJA_PADRAO.selos.filter((selo) => !ids.has(selo.id)).map((selo) => ({ ...selo }))];
}

function bannersLoja(bruto) {
    const lista = Array.isArray(bruto?.banners) ? bruto.banners : LOJA_PADRAO.banners;
    const ids = new Set(lista.map((banner) => banner.id));
    const faltam = LOJA_PADRAO.banners.filter((banner) => !ids.has(banner.id) && (banner.estilo === "imagem" || banner.id === "caneca"));
    return [...faltam, ...lista.map((banner) => {
        if (banner.id === "laser" && banner.subtitulo === "Canetas, copos e chaveiros com a sua marca") {
            const padrao = LOJA_PADRAO.banners.find((item) => item.id === "laser");
            return { ...banner, subtitulo: padrao.subtitulo };
        }
        return banner;
    })];
}

function atendimentoLoja(bruto) {
    const lista = Array.isArray(bruto?.atendimento) ? bruto.atendimento : LOJA_PADRAO.atendimento;
    const temEmail = lista.some((contato) => contato.tipo === "email" && String(contato.numero || "").trim());
    if (temEmail) {
        return lista;
    }
    return [...lista, ...LOJA_PADRAO.atendimento.filter((contato) => contato.tipo === "email")];
}

function categoriasLoja(bruto) {
    const salvas = Array.isArray(bruto?.categoriasDestaque) ? bruto.categoriasDestaque : [];
    const idsAntigos = Object.keys(CATS_ANTIGAS);
    const conjuntoAntigo = salvas.length === idsAntigos.length
        && idsAntigos.every((id) => salvas.some((cat) => cat.id === id && cat.nome === CATS_ANTIGAS[id]));
    if (!salvas.length || conjuntoAntigo) {
        return LOJA_PADRAO.categoriasDestaque.map((cat) => ({ ...cat }));
    }
    const porId = new Map(salvas.map((cat) => [cat.id, cat]));
    const base = LOJA_PADRAO.categoriasDestaque.map((padrao) => {
        const salvo = porId.get(padrao.id);
        if (!salvo) {
            return padrao;
        }
        const iconeVelho = !salvo.icone || String(salvo.icone).includes("awsli.com");
        return { ...padrao, ...salvo, icone: iconeVelho ? padrao.icone : salvo.icone };
    });
    const extras = salvas.filter((cat) => cat.id !== "personalizado" && !CATS_ANTIGAS[cat.id] && !LOJA_PADRAO.categoriasDestaque.some((item) => item.id === cat.id));
    return [...base, ...extras];
}

function newsletterLoja(bruto) {
    const salvo = bruto?.newsletter || {};
    const texto = String(salvo.texto || "");
    const placeholder = String(salvo.placeholder || "");
    return {
        ...LOJA_PADRAO.newsletter,
        ...salvo,
        texto: !texto || texto === "Novidades, promoções e lançamentos direto no seu e-mail"
            ? LOJA_PADRAO.newsletter.texto
            : texto,
        placeholder: !placeholder || placeholder === "Digite seu email"
            ? LOJA_PADRAO.newsletter.placeholder
            : placeholder
    };
}

export function lerLoja() {
    try {
        const bruto = JSON.parse(localStorage.getItem(LOJA_CFG_KEY) || "null");
        if (!bruto || typeof bruto !== "object") {
            return structuredClone(LOJA_PADRAO);
        }
        return {
            ...structuredClone(LOJA_PADRAO),
            ...bruto,
            dados: { ...LOJA_PADRAO.dados, ...(bruto.dados || {}) },
            visual: visualLoja(bruto),
            logo: { ...LOJA_PADRAO.logo, ...(bruto.logo || {}) },
            gerais: { ...LOJA_PADRAO.gerais, ...(bruto.gerais || {}) },
            redes: { ...LOJA_PADRAO.redes, ...(bruto.redes || {}) },
            email: { ...LOJA_PADRAO.email, ...(bruto.email || {}) },
            dominioProprio: { ...LOJA_PADRAO.dominioProprio, ...(bruto.dominioProprio || {}) },
            textos: { ...LOJA_PADRAO.textos, ...(bruto.textos || {}) },
            video: { ...LOJA_PADRAO.video, ...(bruto.video || {}) },
            blog: {
                ...LOJA_PADRAO.blog,
                ...(bruto.blog || {}),
                autores: [0, 1, 2].map((i) => ({
                    ...LOJA_PADRAO.blog.autores[i],
                    ...(Array.isArray(bruto.blog?.autores) ? bruto.blog.autores[i] : {})
                }))
            },
            newsletter: newsletterLoja(bruto),
            rodape: {
                ...LOJA_PADRAO.rodape,
                ...(bruto.rodape || {}),
                envioCodigos: Array.isArray(bruto.rodape?.envioCodigos) ? bruto.rodape.envioCodigos.map(String) : LOJA_PADRAO.rodape.envioCodigos
            },
            pix: { ...LOJA_PADRAO.pix, ...(bruto.pix || {}) },
            personalizador: {
                ...LOJA_PADRAO.personalizador,
                ...(bruto.personalizador || {}),
                campos: Array.isArray(bruto.personalizador?.campos) && bruto.personalizador.campos.length
                    ? bruto.personalizador.campos
                    : LOJA_PADRAO.personalizador.campos
            },
            pagina: {
                ...LOJA_PADRAO.pagina,
                ...(bruto.pagina || {}),
                tabelas: Array.isArray(bruto.pagina?.tabelas) && bruto.pagina.tabelas.length
                    ? bruto.pagina.tabelas
                    : LOJA_PADRAO.pagina.tabelas
            },
            ordem: {
                home: Array.isArray(bruto.ordem?.home) ? bruto.ordem.home : LOJA_PADRAO.ordem.home,
                produto: Array.isArray(bruto.ordem?.produto) ? bruto.ordem.produto : LOJA_PADRAO.ordem.produto,
                categoria: Array.isArray(bruto.ordem?.categoria) ? bruto.ordem.categoria : LOJA_PADRAO.ordem.categoria
            },
            calculadoraM2: { ...LOJA_PADRAO.calculadoraM2, ...(bruto.calculadoraM2 || {}) },
            tema: {
                ...LOJA_PADRAO.tema,
                ...(bruto.tema || {}),
                logoDesktop: !bruto.tema?.logoDesktop || Number(bruto.tema.logoDesktop) === 200
                    ? LOJA_PADRAO.tema.logoDesktop
                    : bruto.tema.logoDesktop
            },
            banners: bannersLoja(bruto),
            miniBanners: Array.isArray(bruto.miniBanners) ? bruto.miniBanners : LOJA_PADRAO.miniBanners,
            vitrines: Array.isArray(bruto.vitrines) ? bruto.vitrines : LOJA_PADRAO.vitrines,
            categoriasDestaque: categoriasLoja(bruto),
            selos: selosLoja(bruto),
            paginas: Array.isArray(bruto.paginas) ? bruto.paginas : LOJA_PADRAO.paginas,
            pagamentos: Array.isArray(bruto.pagamentos) ? bruto.pagamentos : LOJA_PADRAO.pagamentos,
            envios: Array.isArray(bruto.envios) ? bruto.envios : LOJA_PADRAO.envios,
            depoimentos: Array.isArray(bruto.depoimentos) ? bruto.depoimentos : LOJA_PADRAO.depoimentos,
            marcasDestaque: Array.isArray(bruto.marcasDestaque) ? bruto.marcasDestaque : LOJA_PADRAO.marcasDestaque,
            atendimento: atendimentoLoja(bruto),
            cupons: Array.isArray(bruto.cupons) ? bruto.cupons : LOJA_PADRAO.cupons,
            checkout: { ...LOJA_PADRAO.checkout, ...(bruto.checkout || {}), niveis: Array.isArray(bruto.checkout?.niveis) ? bruto.checkout.niveis : LOJA_PADRAO.checkout.niveis },
            menu: {
                ...LOJA_PADRAO.menu,
                ...(bruto.menu || {}),
                quantidade: !bruto.menu?.quantidade || Number(bruto.menu.quantidade) === 4 ? LOJA_PADRAO.menu.quantidade : bruto.menu.quantidade,
                iconesLista: Array.isArray(bruto.menu?.iconesLista) ? bruto.menu.iconesLista : LOJA_PADRAO.menu.iconesLista,
                paginas: (() => {
                    const lista = Array.isArray(bruto.menu?.paginas) ? bruto.menu.paginas : LOJA_PADRAO.menu.paginas;
                    const preenchidas = lista.filter((pagina) => pagina?.nome && pagina?.link);
                    return preenchidas.length ? lista : LOJA_PADRAO.menu.paginas;
                })()
            },
            listagem: {
                ...LOJA_PADRAO.listagem,
                ...(bruto.listagem || {}),
                faixas: Array.isArray(bruto.listagem?.faixas) ? bruto.listagem.faixas : LOJA_PADRAO.listagem.faixas,
                titulos: { ...LOJA_PADRAO.listagem.titulos, ...(bruto.listagem?.titulos || {}) }
            },
            ofertas: { ...LOJA_PADRAO.ofertas, ...(bruto.ofertas || {}) }
        };
    } catch {
        return structuredClone(LOJA_PADRAO);
    }
}

export function gravarLoja(cfg) {
    localStorage.setItem(LOJA_CFG_KEY, JSON.stringify(cfg));
    window.dispatchEvent(new Event("erp-loja-cfg"));
    return cfg;
}

export function lerAssinantesNewsletter() {
    try {
        const lista = JSON.parse(localStorage.getItem(LOJA_NEWS_KEY) || "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

export function assinarNewsletter(email) {
    const limpo = String(email || "").trim().toLowerCase();
    if (!limpo.includes("@") || !limpo.includes(".")) {
        return { ok: false };
    }
    const lista = lerAssinantesNewsletter();
    if (!lista.some((item) => item.email === limpo)) {
        lista.unshift({ email: limpo, em: new Date().toISOString() });
        localStorage.setItem(LOJA_NEWS_KEY, JSON.stringify(lista.slice(0, 500)));
    }
    return { ok: true };
}

export function gerarApiKey() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function gruposLoja() {
    try {
        const lista = JSON.parse(localStorage.getItem("erp-grupos-loja-v1") || "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

export function categoriaOculta(nome) {
    const raiz = String(nome || "")
        .split(">")[0]
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR");
    return raiz === "ocultar"
        || raiz === "notificacao"
        || raiz === "carrinho produto"
        || raiz === "desconto progressivo"
        || raiz === "ofertas"
        || raiz === "baixou"
        || raiz === "video produto";
}

export function gruposVisiveis(lista) {
    return (lista || gruposLoja()).filter((grupo) => !categoriaOculta(grupo?.nome || grupo));
}

export const RASTREIO_SITES = {
    2: "https://melhorrastreio.com.br/",
    3: "https://www.vaichegar.com.br/",
    4: "https://www.linkcorreios.com.br/",
    5: "https://www.muambator.com.br/",
    6: "http://www.rastreie.com/",
    7: "https://rastreae.com.br/",
    8: "https://t.17track.net/pt",
    9: "https://track.ebanx.com/"
};

export function marcasLoja() {
    try {
        const lista = JSON.parse(localStorage.getItem("erp-marcas-loja-v1") || "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

export function slugify(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80);
}

export function precoVenda(produto) {
    const promo = Number(produto?.precoPromocional || 0);
    const preco = Number(produto?.preco || 0);
    if (promo > 0 && promo < preco) {
        return promo;
    }
    return preco;
}

export function brl(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function normalizarTexto(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR")
        .trim();
}

export function catalogoVitrine() {
    return produtosLoja().filter((p) => {
        if (p.ativo === false || Number(p.preco) <= 0) {
            return false;
        }
        return normalizarTexto(p.nome) !== "embalagem para presente";
    });
}

export function produtoPorId(id) {
    const chave = String(id || "");
    return catalogoVitrine().find((p) => String(p.id) === chave || String(p.sku) === chave) || null;
}

export function urlProduto(produto) {
    return `/produto/${encodeURIComponent(produto.id)}/${slugify(produto.nome)}`;
}

export function variacoesProduto(produto) {
    const lista = [];
    const brutos = [
        ...(Array.isArray(produto?.variacoes) ? produto.variacoes : []),
        ...(Array.isArray(produto?.grade) ? produto.grade : []),
        ...(Array.isArray(produto?.eixos) ? produto.eixos : [])
    ];
    brutos.forEach((item) => {
        if (typeof item === "string") {
            lista.push(item);
            return;
        }
        if (Array.isArray(item?.valores)) {
            item.valores.forEach((valor) => lista.push(typeof valor === "string" ? valor : valor?.nome));
            return;
        }
        lista.push(item?.rotulo || item?.nome || item?.sku || "");
    });
    return [...new Set(lista.map((item) => String(item || "").trim()).filter(Boolean))].slice(0, 24);
}

export function produtoComVariacao(produto) {
    return variacoesProduto(produto).length > 0 || String(produto?.tipo || "").toLowerCase() === "variacoes";
}

export function bandeiraProduto(produto, listagem) {
    if (listagem?.bandeiras === false) {
        return null;
    }
    const nome = normalizarTexto(produto?.nome);
    return (listagem?.faixas || []).find((faixa) => {
        const palavra = normalizarTexto(faixa?.palavra);
        return palavra && nome.includes(palavra);
    }) || null;
}

export function tituloVitrine(vitrine, listagem) {
    const titulos = listagem?.titulos || {};
    if (vitrine?.id === "destaques") {
        if (!titulos.destaques || titulos.destaques === "Destaques") {
            return "Destaques da Loja";
        }
        return titulos.destaques;
    }
    if (vitrine?.id === "lancamentos" && titulos.lancamentos) {
        return titulos.lancamentos;
    }
    if (vitrine?.id === "mais-vendidos" && titulos.vendidos) {
        return titulos.vendidos;
    }
    return vitrine?.titulo || "";
}

export function visualProdutoLoja(produto) {
    const capa = produto?.imagem || produto?.fotos?.[0]?.url;
    if (capa) {
        return { bg: "#f3f4f6", img: urlMidia(capa), emoji: "" };
    }
    const t = `${produto?.nome || ""} ${produto?.grupo || ""}`.toUpperCase();
    if (/COPA|FIFA|ALBUM|ENVELOPE|FIGURIN/.test(t)) {
        return { bg: "#ecfdf5", emoji: "🏆" };
    }
    if (/NATURA|PERFUM|SABONETE|MAQUIAGEM/.test(t)) {
        return { bg: "#fce7f3", emoji: "🧴" };
    }
    if (/CANECA|COPO|XICARA|GARRAFA|SQUEEZE/.test(t)) {
        return { bg: "#fce7f3", emoji: "🥤" };
    }
    if (/CADERN|CANETA|LAPI|PAPELARIA|BORRACHA/.test(t)) {
        return { bg: "#fce7f3", emoji: "📒" };
    }
    if (/BRINQUEDO|BONECA|CARRO|MASCARA/.test(t)) {
        return { bg: "#fef3c7", emoji: "🧸" };
    }
    if (/PERSONALIZ|LASER|ADESIVO|PLOTAG/.test(t)) {
        return { bg: "#fce7f3", emoji: "✨" };
    }
    if (/CHAVEIRO/.test(t)) {
        return { bg: "#fef3c7", emoji: "🔑" };
    }
    if (/PRESENTE|KIT/.test(t)) {
        return { bg: "#fce7f3", emoji: "🎁" };
    }
    return { bg: "#f3e8ff", emoji: "🛍️" };
}

export function grupoCombina(produto, grupo) {
    const pedido = String(grupo || "").trim().toUpperCase();
    if (!pedido) {
        return true;
    }
    const atual = String(produto?.grupo || produto?.categoria || "").trim().toUpperCase();
    return atual === pedido || atual.startsWith(`${pedido} >`) || atual.startsWith(`${pedido}>`);
}

export function categoriaTem(produto, nome) {
    const alvo = normalizarTexto(nome);
    if (!alvo) {
        return false;
    }
    return `${produto?.grupo || ""} > ${produto?.categoria || ""}`
        .split(">")
        .some((parte) => normalizarTexto(parte) === alvo);
}

function partesCategoria(valor) {
    return String(valor || "").split(">").map((parte) => parte.trim()).filter(Boolean).slice(0, 3);
}

export function arvoreMenu() {
    const nos = new Map();
    function garantir(partes) {
        if (!partes.length || categoriaOculta(partes[0])) {
            return;
        }
        const chave = partes[0].toLocaleLowerCase("pt-BR");
        if (!nos.has(chave)) {
            nos.set(chave, { nome: partes[0], filhos: [] });
        }
        let atual = nos.get(chave);
        partes.slice(1).forEach((nome) => {
            const id = nome.toLocaleLowerCase("pt-BR");
            let filho = atual.filhos.find((item) => item.nome.toLocaleLowerCase("pt-BR") === id);
            if (!filho) {
                filho = { nome, filhos: [] };
                atual.filhos.push(filho);
            }
            atual = filho;
        });
    }
    gruposVisiveis().forEach((grupo) => garantir([grupo.nome]));
    catalogoVitrine().forEach((produto) => {
        garantir(partesCategoria(produto.grupo));
        const extra = partesCategoria(produto.categoria);
        if (extra.join(">") !== partesCategoria(produto.grupo).join(">")) {
            garantir(extra);
        }
    });
    const ordem = gruposVisiveis().map((grupo) => grupo.nome.toLocaleLowerCase("pt-BR"));
    return [...nos.values()].sort((a, b) => {
        const ia = ordem.indexOf(a.nome.toLocaleLowerCase("pt-BR"));
        const ib = ordem.indexOf(b.nome.toLocaleLowerCase("pt-BR"));
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
}

export function produtosMenuCategoria(nome, limite = 3) {
    return catalogoVitrine().filter((produto) => grupoCombina(produto, nome)).slice(0, limite);
}

export function filtrarVitrine(vitrine, lista) {
    const base = lista || catalogoVitrine();
    const busca = String(vitrine.busca || "").trim();
    let itens = base;
    if (vitrine.grupo) {
        itens = itens.filter((p) => grupoCombina(p, vitrine.grupo));
    }
    if (busca) {
        const rx = new RegExp(busca, "i");
        itens = itens.filter((p) => rx.test(`${p.nome} ${p.grupo} ${p.marca}`));
    }
    if (vitrine.tipo === "estoque") {
        itens = [...itens].sort((a, b) => Number(b.estoque || 0) - Number(a.estoque || 0));
    } else if (vitrine.tipo === "preco") {
        itens = [...itens].sort((a, b) => Number(b.preco || 0) - Number(a.preco || 0));
    }
    return itens.slice(0, 16);
}

export function buscarProdutosLoja(q, grupo) {
    const texto = String(q || "").trim().toLowerCase();
    return catalogoVitrine().filter((p) => {
        if (grupo && !grupoCombina(p, grupo) && !categoriaTem(p, grupo)) {
            return false;
        }
        if (!texto) {
            return true;
        }
        return `${p.nome} ${p.sku} ${p.marca} ${p.grupo}`.toLowerCase().includes(texto);
    });
}

export function lerCarrinho() {
    try {
        const lista = JSON.parse(localStorage.getItem(LOJA_CARRINHO_KEY) || "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

export function gravarCarrinho(itens) {
    localStorage.setItem(LOJA_CARRINHO_KEY, JSON.stringify(itens));
    window.dispatchEvent(new Event("erp-loja-carrinho"));
    return itens;
}

export function qtdCarrinho(itens) {
    return (itens || lerCarrinho()).reduce((acc, i) => acc + Number(i.qtd || 0), 0);
}

export function totalCarrinho(itens) {
    return (itens || lerCarrinho()).reduce((acc, i) => acc + Number(i.preco || 0) * Number(i.qtd || 0), 0);
}

export function addCarrinho(produto, qtd = 1, extra = {}) {
    const itens = lerCarrinho();
    const id = String(produto.id);
    const personalizacao = String(extra.personalizacao || "").trim();
    const medidas = String(extra.medidas || "").trim();
    const idx = itens.findIndex(
        (i) => String(i.id) === id && String(i.personalizacao || "") === personalizacao && String(i.medidas || "") === medidas
    );
    const quantidade = Math.max(0.01, Number(qtd) || 1);
    if (idx >= 0) {
        itens[idx] = { ...itens[idx], qtd: Number(itens[idx].qtd) + quantidade };
    } else {
        itens.push({
            linha: `${produto.id}-${Date.now()}`,
            id: produto.id,
            sku: produto.sku,
            nome: produto.nome,
            preco: extra.preco ?? precoVenda(produto),
            qtd: quantidade,
            personalizacao,
            medidas
        });
    }
    gravarCarrinho(itens);
    window.dispatchEvent(new CustomEvent("erp-loja-scart"));
    return itens;
}

export function setQtdCarrinho(id, qtd, linha) {
    const n = Math.max(0, Number(qtd) || 0);
    const itens = lerCarrinho()
        .map((i) => {
            const chave = linha ? String(i.linha || "") === String(linha) : String(i.id) === String(id);
            return chave ? { ...i, qtd: n } : i;
        })
        .filter((i) => i.qtd > 0);
    return gravarCarrinho(itens);
}

export function limparCarrinho() {
    return gravarCarrinho([]);
}

export function hrefRede(valor) {
    const v = String(valor || "").trim();
    if (!v) {
        return "";
    }
    if (/^https?:\/\//i.test(v)) {
        return v;
    }
    return `https://${v.replace(/^\/+/, "")}`;
}

export function usuarioInstagram(valor) {
    const href = hrefRede(valor);
    const m = href.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
    if (!m) {
        return "";
    }
    const nome = m[1].replace(/\/+$/, "");
    if (["p", "reel", "reels", "stories", "explore"].includes(nome.toLowerCase())) {
        return "";
    }
    return nome;
}

export function gradeInstagram(qtd) {
    const mapa = { 1: [4, 8], 2: [5, 10], 3: [6, 12] };
    return mapa[Number(qtd)] || mapa[1];
}

const INSTA_CACHE = "erp-insta-feed-v1";

export async function carregarInstagram(token) {
    const limpo = String(token || "").trim();
    if (!limpo) {
        return { ok: false, erro: "Cole o token do Instagram." };
    }
    const marca = `${limpo.length}:${limpo.slice(-8)}`;
    try {
        const guardado = JSON.parse(sessionStorage.getItem(INSTA_CACHE) || "null");
        if (guardado?.marca === marca && guardado.exp > Date.now() && guardado.dados) {
            return guardado.dados;
        }
    } catch {
        /* segue para a consulta */
    }
    const resposta = await fetch("/api/publico/vitrine/instagram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: limpo })
    });
    const dados = await resposta.json();
    if (dados?.ok) {
        sessionStorage.setItem(INSTA_CACHE, JSON.stringify({ marca, exp: Date.now() + 5 * 60 * 1000, dados }));
    }
    return dados;
}

export function foneWa(numero) {
    const d = String(numero || "").replace(/\D/g, "");
    if (d.length === 10 || d.length === 11) {
        return `55${d}`;
    }
    return d;
}

export function hrefContato(contato, assunto = "") {
    const valor = String(contato?.numero || "").trim();
    if (!valor) {
        return "";
    }
    if (contato.tipo === "whatsapp") {
        const base = `https://wa.me/${foneWa(valor)}`;
        return contato.mensagem ? `${base}?text=${encodeURIComponent(contato.mensagem)}` : base;
    }
    if (contato.tipo === "email") {
        const titulo = assunto || contato.assunto || "";
        return titulo ? `mailto:${valor}?subject=${encodeURIComponent(titulo)}` : `mailto:${valor}`;
    }
    if (contato.tipo === "skype") {
        return `skype:${valor}?chat`;
    }
    return `tel:${valor.replace(/[^\d+]/g, "")}`;
}

export function contatosLoja(cfg, tipo, limite = 3) {
    return (cfg?.atendimento || [])
        .filter((contato) => contato.tipo === tipo && String(contato.numero || "").trim())
        .slice(0, limite);
}

export function youtubeId(url) {
    const texto = String(url || "").trim();
    const m = texto.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : "";
}

export function precoPix(produto, cfg = lerLoja()) {
    const base = precoVenda(produto);
    const pct = Number(cfg.pix?.desconto || 0);
    if (!cfg.pix?.ativo || pct <= 0) {
        return base;
    }
    return Math.round(base * (1 - pct / 100) * 100) / 100;
}

export function ehMetroQuadrado(produto, cfg = lerLoja()) {
    const palavra = String(cfg.calculadoraM2?.palavra || "m²").trim();
    const nome = String(produto?.nome || "");
    if (!palavra) {
        return false;
    }
    if (nome.toLowerCase().includes(palavra.toLowerCase())) {
        return true;
    }
    return palavra === "m²" && /m2/i.test(nome);
}

export function ehPersonalizado(produto, cfg = lerLoja()) {
    const nome = String(produto?.nome || "").toLowerCase();
    const campos = cfg.personalizador?.campos || [];
    const palavras = campos.map((campo) => String(campo.palavra || "").trim().toLowerCase()).filter(Boolean);
    if (!palavras.length) {
        return false;
    }
    return palavras.some((palavra) => nome.includes(palavra));
}

export const PERIODOS_ENTREGA = {
    "01": "Manhã (8h às 12h)",
    "02": "Tarde (12h às 18h)",
    "03": "Comercial (8h às 18h)",
    "04": "Noite (18h às 21h)",
    "05": "8h às 10h",
    "06": "10h às 12h",
    "07": "12h às 14h",
    "08": "14h às 16h",
    "09": "16h às 18h",
    "10": "18h às 20h"
};

export const TEMPOS_EXPRESSA = {
    1: "15 minutos",
    2: "30 minutos",
    3: "45 minutos",
    4: "1 hora",
    5: "2 horas",
    6: "ainda hoje",
    7: "amanhã"
};

function produtoNaCampanha(item, cfg) {
    const ck = cfg.checkout || LOJA_PADRAO.checkout;
    if (Number(ck.progressivoOnde) !== 1) {
        return true;
    }
    const palavra = normalizarTexto(ck.progressivoPalavra);
    const texto = normalizarTexto(`${item.nome} ${item.grupo} ${item.categoria}`);
    return (palavra && texto.includes(palavra)) || texto.includes("desconto progressivo");
}

export function campanhaDoProduto(produto, cfg = lerLoja()) {
    const ck = cfg.checkout || LOJA_PADRAO.checkout;
    if (ck.progressivo === false || !produtoNaCampanha(produto, cfg)) {
        return null;
    }
    const selecionados = Number(ck.progressivoOnde) === 1;
    const nome = String(ck.progressivoNome || "").trim();
    if (!nome && !selecionados) {
        return null;
    }
    return {
        nome: nome || "Desconto progressivo",
        link: selecionados ? "/c/Desconto%20progressivo" : ""
    };
}

export function produtoEmOferta(produto, cfg = lerLoja()) {
    return cfg.ofertas?.ativo !== false && categoriaTem(produto, "Ofertas");
}

export function produtosOferta(cfg = lerLoja()) {
    if (cfg.ofertas?.ativo === false) {
        return [];
    }
    return catalogoVitrine().filter((produto) => categoriaTem(produto, "Ofertas")).slice(0, 25);
}

export function produtosBaixou() {
    return catalogoVitrine()
        .filter((produto) => categoriaTem(produto, "Baixou"))
        .slice(0, 25)
        .filter((produto) => Number(produto.precoPromocional) > 0 && Number(produto.precoPromocional) < Number(produto.preco))
        .slice(0, 3);
}

export function fimOferta(ofertas) {
    if (!ofertas || ofertas.ativo === false) {
        return 0;
    }
    if (Number(ofertas.timer) === 2) {
        const fim = new Date();
        fim.setHours(24, 0, 0, 0);
        return fim.getTime();
    }
    const [dia, mes, ano] = String(ofertas.data || "").split("/").map((parte) => Number(parte));
    if (!dia || !mes || !ano) {
        return 0;
    }
    const fim = new Date(ano, mes - 1, dia, 23, 59, 59).getTime();
    return fim > Date.now() ? fim : 0;
}

function itensDaCampanha(itens, cfg) {
    return (itens || []).filter((item) => !item.embalagem && produtoNaCampanha(item, cfg));
}

export function rotuloDesconto(valor, fixo) {
    return fixo ? brl(valor) : `${valor}%`;
}

export function cupomProgressivo(qtdItens, cfg = lerLoja(), bruto = 0) {
    const ck = cfg.checkout || LOJA_PADRAO.checkout;
    const fixo = Number(ck.progressivoTipo) === 2;
    if (ck.cupomAuto && ck.cupomCodigo && ck.progressivo === false) {
        const quando = Number(ck.cupomQuando) || 1;
        const minimo = Number(ck.cupomMinimo) || 0;
        const medeValor = quando === 3;
        const medida = medeValor ? bruto : qtdItens;
        const atingiu = quando === 1 || medida >= minimo;
        const atual = atingiu ? { minimo, desconto: 0, codigo: ck.cupomCodigo, beneficio: ck.cupomBeneficio } : null;
        const proximo = atingiu ? null : { minimo, desconto: 0, codigo: ck.cupomCodigo, beneficio: ck.cupomBeneficio };
        return { atual, proximo, fixo: false, automatico: true, medeValor };
    }
    if (ck.progressivo === false) {
        return { atual: null, proximo: null, fixo, automatico: false, medeValor: Number(ck.progressivoQuando) === 2 };
    }
    const medeValor = Number(ck.progressivoQuando) === 2;
    const medida = medeValor ? bruto : qtdItens;
    const faixas = [...(ck.niveis || [])].filter((faixa) => faixa.codigo).sort((a, b) => Number(a.minimo) - Number(b.minimo));
    const atual = [...faixas].reverse().find((faixa) => medida >= Number(faixa.minimo)) || null;
    const proximo = faixas.find((faixa) => medida < Number(faixa.minimo)) || null;
    return { atual, proximo, fixo, automatico: false, medeValor };
}

export function resumoCarrinho(itens, cfg = lerLoja()) {
    const lista = itens || lerCarrinho();
    const campanha = itensDaCampanha(lista, cfg);
    const qtd = qtdCarrinho(campanha);
    const base = totalCarrinho(campanha);
    const bruto = totalCarrinho(lista);
    const { atual, proximo, fixo, automatico, medeValor } = cupomProgressivo(qtd, cfg, base);
    const descontoBruto = atual
        ? (automatico ? 0 : (fixo ? Number(atual.desconto) : Math.round(base * Number(atual.desconto) / 100 * 100) / 100))
        : 0;
    const desconto = Math.min(base, Math.max(0, descontoBruto));
    const subtotal = Math.round((bruto - desconto) * 100) / 100;
    const pixPct = cfg.pix?.ativo ? Number(cfg.pix.desconto || 0) : 0;
    const pix = Math.round(subtotal * (1 - pixPct / 100) * 100) / 100;
    return { qtd, bruto, base, atual, proximo, desconto, subtotal, pix, pixPct, fixo, automatico, medeValor };
}

export function sugestaoCarrinho(itens = lerCarrinho()) {
    const ids = new Set((itens || []).map((item) => String(item.id)));
    const todos = catalogoVitrine().filter((produto) => /carrinho produto/i.test(normalizarTexto(`${produto.grupo} ${produto.categoria}`)));
    if (!todos.length || todos.length > 5) {
        return null;
    }
    const livres = todos.filter((produto) => !ids.has(String(produto.id)));
    if (!livres.length) {
        return null;
    }
    return livres[Math.floor(Math.random() * livres.length)];
}

export function envioExpressaDisponivel(envio, cfg = lerLoja(), agora = new Date()) {
    const ck = cfg.checkout || LOJA_PADRAO.checkout;
    if (ck.expressa === false || !ck.expressaEnvio) {
        return true;
    }
    if (normalizarTexto(envio?.nome || envio) !== normalizarTexto(ck.expressaEnvio)) {
        return true;
    }
    const dia = agora.getDay();
    const hora = agora.getHours();
    const dias = (ck.expressaDias || []).map(Number);
    return dias.includes(dia) && hora >= Number(ck.expressaInicio) && hora < Number(ck.expressaFim);
}

export function agendamentoVisivel(envio, cfg = lerLoja()) {
    const ck = cfg.checkout || LOJA_PADRAO.checkout;
    if (ck.agendar === false) {
        return false;
    }
    if (!ck.agendarEnvio) {
        return true;
    }
    return normalizarTexto(envio) === normalizarTexto(ck.agendarEnvio);
}

export function alertaFreteCarrinho(itens, cfg = lerLoja()) {
    const ck = cfg.checkout || LOJA_PADRAO.checkout;
    if (Number(ck.freteAlerta) < 2) {
        return null;
    }
    const bruto = totalCarrinho(itens || lerCarrinho());
    const meta = Number(ck.freteMinimo) || 0;
    return {
        falta: Math.max(0, Math.round((meta - bruto) * 100) / 100),
        meta,
        frete: Number(ck.freteFixo) || 0,
        aviso: Number(ck.freteAviso) >= 2,
        noLateral: Number(ck.freteLateral) >= 2
    };
}

export function lerDesejos() {
    try {
        const lista = JSON.parse(localStorage.getItem(LOJA_DESEJOS_KEY) || "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

export function gravarDesejos(ids) {
    localStorage.setItem(LOJA_DESEJOS_KEY, JSON.stringify(ids));
    window.dispatchEvent(new Event("erp-loja-desejos"));
    return ids;
}

export function toggleDesejo(id) {
    const chave = String(id);
    const atual = lerDesejos();
    const ids = atual.includes(chave) ? atual.filter((x) => x !== chave) : [chave, ...atual];
    return gravarDesejos(ids);
}

export function linkWhatsAppProduto(produto, cfg = lerLoja()) {
    const fone = foneWa(cfg.dados.whatsapp || cfg.atendimento?.find((a) => a.tipo === "whatsapp")?.numero);
    const origem = typeof window !== "undefined" ? window.location.origin : "";
    const link = `${origem}${urlProduto(produto)}`;
    const foto = visualProdutoLoja(produto).img || "";
    const fotoAbs = foto.startsWith("http") ? foto : (foto ? `${origem}${foto}` : "");
    const corpo = [
        "Olá! Quero comprar este produto:",
        produto?.nome || "",
        link,
        fotoAbs,
        String(produto?.descricao || "").trim()
    ].filter(Boolean).join("\n");
    const extra = String(cfg.listagem?.whatsappMsg || "").trim();
    const texto = extra ? `${extra}\n\n${corpo}` : corpo;
    return `https://wa.me/${fone}?text=${encodeURIComponent(texto)}`;
}

export function lerClientesLoja() {
    try {
        const lista = JSON.parse(localStorage.getItem(LOJA_CLIENTES_KEY) || "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

export function gravarClientesLoja(lista) {
    localStorage.setItem(LOJA_CLIENTES_KEY, JSON.stringify(lista));
    return lista;
}

export function clienteLojaAtual() {
    try {
        return JSON.parse(localStorage.getItem(LOJA_CLIENTE_KEY) || "null");
    } catch {
        return null;
    }
}

export function entrarClienteLoja(cliente) {
    localStorage.setItem(LOJA_CLIENTE_KEY, JSON.stringify(cliente));
    window.dispatchEvent(new Event("erp-loja-cliente"));
    return cliente;
}

export function sairClienteLoja() {
    localStorage.removeItem(LOJA_CLIENTE_KEY);
    window.dispatchEvent(new Event("erp-loja-cliente"));
}

export function cadastrarClienteLoja({ nome, email, senha, telefone }) {
    const lista = lerClientesLoja();
    if (lista.some((c) => String(c.email).toLowerCase() === String(email).toLowerCase())) {
        throw new Error("Já existe uma conta com este e-mail.");
    }
    const cliente = {
        id: `cli-${Date.now()}`,
        nome: String(nome || "").trim(),
        email: String(email || "").trim().toLowerCase(),
        senha: String(senha || ""),
        telefone: String(telefone || "").trim(),
        criadoEm: new Date().toISOString()
    };
    gravarClientesLoja([cliente, ...lista]);
    return entrarClienteLoja({ id: cliente.id, nome: cliente.nome, email: cliente.email, telefone: cliente.telefone });
}

export function autenticarClienteLoja(email, senha) {
    const cliente = lerClientesLoja().find(
        (c) => String(c.email).toLowerCase() === String(email).toLowerCase() && c.senha === senha
    );
    if (!cliente) {
        throw new Error("E-mail ou senha inválidos.");
    }
    return entrarClienteLoja({ id: cliente.id, nome: cliente.nome, email: cliente.email, telefone: cliente.telefone });
}

export function lerArquivosLoja() {
    try {
        const lista = JSON.parse(localStorage.getItem(LOJA_ARQUIVOS_KEY) || "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

export function gravarArquivosLoja(lista) {
    localStorage.setItem(LOJA_ARQUIVOS_KEY, JSON.stringify(lista));
    return lista;
}

export function proximoNumeroPedidoLoja() {
    const n = Number(localStorage.getItem("erp-loja-seq-pedido") || "1000") + 1;
    localStorage.setItem("erp-loja-seq-pedido", String(n));
    return `LJ-${n}`;
}
