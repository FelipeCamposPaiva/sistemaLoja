/** Abas Olist `/ordem_servicos#list` (scrape 2026-12-14). */
export const SITUACOES = [
    { id: "todas", label: "todas" },
    { id: "em-aberto", label: "em aberto", status: ["EM_ABERTO"], cor: "#F0C400" },
    { id: "criacao-arte", label: "em criação da arte", status: ["ARTE", "AJUSTE_ARTE", "EM_ANDAMENTO", "PRODUCAO", "APROVADO"], cor: "#F97316" },
    { id: "conferencia", label: "conferência", status: ["CONFERENCIA", "ACABAMENTO"], cor: "#FB7185" },
    { id: "aguardando-aprovacao", label: "aguardando aprovação", status: ["AGUARDANDO_APROVACAO", "ORCAMENTO", "NAO_APROVADA"], cor: "#FF2F92" },
    { id: "concluido", label: "concluído", status: ["CONCLUIDO", "PRONTO", "SERVICO_CONCLUIDO"], cor: "#C4B5FD" },
    { id: "finalizado", label: "finalizado", status: ["FINALIZADA"], cor: "#3B82F6" },
    { id: "enviado", label: "enviado", status: ["ENVIADO", "ENTREGUE"], cor: "#22C55E" },
    { id: "cancelada", label: "cancelada", status: ["CANCELADA", "CANCELADO"], cor: "#EF4444" }
];

export const ABAS_PRIMARIAS = ["todas", "em-aberto", "criacao-arte", "conferencia", "aguardando-aprovacao"];
export const ABAS_MAIS = ["concluido", "finalizado", "enviado", "cancelada"];

/** Menu topo “mais ações” — espelho Olist (captura 2026-12-14). */
export const ACOES_MENU_OS = [
    { id: "imprimir-relatorio", nome: "imprimir relatório", icone: "print", sepAfter: true },
    { id: "exportar", nome: "exportar ordens de serviço para planilha", icone: "upload" },
    { id: "importar", nome: "importar ordens de serviço de uma planilha", icone: "download" }
];

/**
 * Menu três pontos da linha — espelho Olist `/ordem_servicos` (captura 2026-12-14).
 * `sepAfter` desenha <hr> depois do item; `swatches` exibe bolinhas de situação.
 */
export const ACOES_LINHA_OS = [
    { id: "gerar-nf", nome: "gerar nota fiscal", icone: "nf" },
    { id: "gerar-nfs", nome: "gerar nota de serviço", icone: "nfs", sepAfter: true },
    { id: "lancar-estoque", nome: "lançar estoque", icone: "estoque" },
    { id: "lancar-contas", nome: "lançar contas", icone: "contas", sepAfter: true },
    { id: "clonar", nome: "clonar ordem de serviço", icone: "clonar" },
    { id: "compartilhar", nome: "compartilhar", icone: "share" },
    { id: "imprimir", nome: "imprimir", icone: "print" },
    { id: "pdf", nome: "salvar em PDF", icone: "pdf" },
    { id: "imprimir-tecnico", nome: "imprimir para o técnico", icone: "print", sepAfter: true },
    { id: "alterar-situacao", nome: "alterar situação", icone: "situacao", swatches: true, sepAfter: true },
    { id: "marcadores", nome: "marcadores", icone: "tag", sepAfter: true },
    { id: "finalizar", nome: "finalizar", icone: "check" },
    { id: "excluir", nome: "excluir", icone: "trash", perigo: true }
];

/** Ordem das bolinhas em “alterar situação” (Olist; tips = original-title singular). */
export const CORES_SITUACAO_MENU = [
    { id: "em-aberto", status: "EM_ABERTO", cor: "#F0C400", tip: "Em aberto", light: true },
    { id: "criacao-arte", status: "ARTE", cor: "#F97316", tip: "Em criação da arte" },
    { id: "conferencia", status: "CONFERENCIA", cor: "#FB7185", tip: "Conferência" },
    { id: "aguardando-aprovacao", status: "AGUARDANDO_APROVACAO", cor: "#FF2F92", tip: "Aguardando aprovação" },
    { id: "concluido", status: "CONCLUIDO", cor: "#C4B5FD", tip: "Concluído", light: true },
    { id: "finalizado", status: "FINALIZADA", cor: "#3B82F6", tip: "Finalizado" },
    { id: "enviado", status: "ENVIADO", cor: "#22C55E", tip: "Enviado" },
    { id: "cancelada", status: "CANCELADA", cor: "#EF4444", tip: "Cancelada" }
];

/**
 * Barra de seleção em massa — atalhos + menu “mais ações…” (Olist captura 2026-12-14).
 * `destaque: true` = botão azul na barra.
 */
export const ACOES_MASSA_DESTAQUE = [
    { id: "finalizar", nome: "finalizar", icone: "check", destaque: true },
    { id: "imprimir", nome: "imprimir", icone: "print" },
    { id: "gerar-nf", nome: "gerar nota fiscal", icone: "nf" },
    { id: "excluir", nome: "excluir", icone: "trash", perigo: true }
];

/** Itens do dropdown “mais ações…” (ordem Olist; `sep` = divisor). */
export const ACOES_MASSA_MENU = [
    { id: "finalizar", nome: "finalizar", icone: "check" },
    { id: "imprimir", nome: "imprimir", icone: "print" },
    { id: "gerar-nf", nome: "gerar nota fiscal", icone: "nf" },
    { id: "excluir", nome: "excluir ordens de serviço", icone: "trash", perigo: true },
    { id: "lancar-contas", nome: "lançar contas", icone: "contas" },
    { id: "lancar-estoque", nome: "lançar estoque", icone: "estoque" },
    { id: "sep" },
    { id: "marcadores", nome: "alterar marcadores", icone: "tag" },
    { id: "alterar-situacao", nome: "alterar situação", icone: "situacao" }
];

/** @deprecated use ACOES_MASSA_DESTAQUE + ACOES_MASSA_MENU */
export const ACOES_MASSA_OS = [
    ...ACOES_MASSA_DESTAQUE,
    { id: "lancar-contas", nome: "lançar contas" },
    { id: "lancar-estoque", nome: "lançar estoque" },
    { id: "marcadores", nome: "alterar marcadores" },
    { id: "alterar-situacao", nome: "alterar situação" }
];

/** Colunas listagem — espelho Olist “Informações visíveis”. */
export const COLUNAS_OS = [
    { id: "numero", label: "Número", sortable: true },
    { id: "data", label: "Data", sortable: true },
    { id: "prevista", label: "Data Prevista", sortable: true },
    { id: "conclusao", label: "Data de conclusão", sortable: true },
    { id: "cliente", label: "Cliente", sortable: true },
    { id: "fantasia", label: "Nome Fantasia", sortable: true },
    { id: "total", label: "Total", sortable: true },
    { id: "equipamento", label: "Equipamento", sortable: true },
    { id: "marcadores", label: "Marcadores", sortable: false },
    { id: "integracoes", label: "Integrações", sortable: false },
    { id: "situacao", label: "Situação", sortable: false },
    { id: "tecnicos", label: "Técnicos", sortable: true, ocultoConfig: true },
    { id: "setor", label: "Setor", sortable: true, ocultoConfig: true }
];

export const COLUNAS_CONFIG_OS = COLUNAS_OS.filter((c) => !c.ocultoConfig);

export const FILTROS_OS_VAZIO = () => ({
    cliente: "",
    numero: "",
    serie: "",
    dataAberturaDe: "",
    dataAberturaAte: "",
    dataPrevistaDe: "",
    dataPrevistaAte: "",
    dataConclusaoDe: "",
    dataConclusaoAte: "",
    situacao: "",
    equipamento: "",
    tecnico: "",
    marcador: ""
});

export function acoesLinhaPermitidas(os) {
    return ACOES_LINHA_OS.map((a) => {
        if (a.id === "lancar-estoque" && os?.estoqueLancado) {
            return { ...a, id: "estornar-estoque", nome: "estornar estoque", icone: "estornar" };
        }
        if (a.id === "lancar-contas" && os?.contasLancadas) {
            return { ...a, id: "estornar-contas", nome: "estornar contas", icone: "estornar", sepAfter: true };
        }
        return a;
    });
}

export const TIPOS_ITEM_OS = [
    { id: "servico", label: "Serviço" },
    { id: "peca", label: "Peça / produto" }
];

export const MESES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export const FORMAS_RECEBIMENTO = [
    "Dinheiro",
    "Pix",
    "Cartão de crédito",
    "Cartão de débito",
    "Boleto",
    "Crediário",
    "Transferência"
];

export const CATEGORIAS_PAGAMENTO = ["Receita", "Serviço", "Venda"];

export const LISTAS_PRECO = ["Padrão", "Atacado", "Promocional"];

/** Formas da inclusão `/ordem_servicos#add` (captura 2026-12-16). Cheque, Cashback e Vale-presente vêm desabilitadas. */
export const FORMAS_RECEBIMENTO_OS = [
    { nome: "Dinheiro" },
    { nome: "Cartão de crédito" },
    { nome: "Cartão de débito" },
    { nome: "Boleto" },
    { nome: "Cheque", desabilitada: true },
    { nome: "Depósito" },
    { nome: "Crediário" },
    { nome: "Vale-troca" },
    { nome: "Pix" },
    { nome: "Link de pagamento" },
    { nome: "Cashback", desabilitada: true },
    { nome: "Vale-presente", desabilitada: true },
    { nome: "Múltiplas" }
];

export const UFS_OS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "EX", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];

export const TIPOS_PESSOA_OS = [
    { id: "J", nome: "Jurídica" },
    { id: "F", nome: "Física" },
    { id: "E", nome: "Estrangeiro" },
    { id: "X", nome: "Estrangeiro no Brasil" }
];

export const CONTRIBUINTES_OS = [
    { id: "0", nome: "Não informado" },
    { id: "1", nome: "Contribuinte ICMS" },
    { id: "2", nome: "Contribuinte isento de Inscrição no cadastro de Contribuintes do ICMS" },
    { id: "9", nome: "Não Contribuinte, que pode ou não possuir Inscrição Estadual no Cadastro de Contribuintes do ICMS" }
];

export const BANDEIRAS_OS = ["Visa", "Mastercard", "Elo"];

export const OBSERVACOES_SERVICO_PADRAO = "Etiqueta\n• Tamanho:\n• Tipo:\n\nBanner\n• Tamanho:\n\nCaneca\n• Tipo:\n• Cor:\n\n";

export function contatoOsVazio() {
    return {
        tipoPessoa: "F",
        cpfCnpj: "",
        contribuinte: "0",
        ie: "",
        rg: "",
        nascimento: "",
        cep: "",
        cidade: "",
        uf: "",
        endereco: "",
        bairro: "",
        numero: "",
        complemento: "",
        telefone: "",
        celular: "",
        email: ""
    };
}

export function pagamentoOsVazio() {
    return {
        meio: "Banco",
        conta: "",
        gateway: "",
        bandeira: "",
        vencimento: "",
        condicao: "",
        parcelasCartao: "1",
        permiteBoletoPix: true,
        enviarNotificacoes: true
    };
}

export function numeroBr(valor, casas) {
    const n = Number(String(valor ?? "").replace(",", "."));
    const seguro = Number.isFinite(n) ? n : 0;
    return seguro.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function isoDeDataBr(texto) {
    const bruto = String(texto || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(bruto)) {
        return bruto;
    }
    const m = bruto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) {
        return "";
    }
    return `${m[3]}-${m[2]}-${m[1]}`;
}

const LEGADO_ABA = {
    EM_ABERTO: "em-aberto",
    ABERTA: "em-aberto",
    ABERTO: "em-aberto",
    ARTE: "criacao-arte",
    AJUSTE_ARTE: "criacao-arte",
    EM_ANDAMENTO: "criacao-arte",
    PRODUCAO: "criacao-arte",
    "PRODUÇÃO": "criacao-arte",
    APROVADO: "criacao-arte",
    APROVADA: "criacao-arte",
    ACABAMENTO: "conferencia",
    CONFERENCIA: "conferencia",
    ORCAMENTO: "aguardando-aprovacao",
    "ORÇAMENTO": "aguardando-aprovacao",
    ORCADA: "aguardando-aprovacao",
    NAO_APROVADA: "aguardando-aprovacao",
    "NÃO APROVADA": "aguardando-aprovacao",
    AGUARDANDO_APROVACAO: "aguardando-aprovacao",
    PRONTO: "concluido",
    SERVICO_CONCLUIDO: "concluido",
    CONCLUIDO: "concluido",
    FINALIZADA: "finalizado",
    FINALIZADO: "finalizado",
    ENTREGUE: "enviado",
    ENVIADO: "enviado",
    ENVIADA: "enviado",
    CANCELADA: "cancelada",
    CANCELADO: "cancelada"
};

export function codigoStatus(valor) {
    const bruto = String(valor || "EM_ABERTO")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "_");
    const mapa = {
        EM_ABERTO: "EM_ABERTO",
        ABERTA: "EM_ABERTO",
        ABERTO: "EM_ABERTO",
        ORCADA: "ORCAMENTO",
        ORCADAS: "ORCAMENTO",
        ORCAMENTO: "ORCAMENTO",
        APROVADA: "APROVADO",
        APROVADAS: "APROVADO",
        APROVADO: "APROVADO",
        NAO_APROVADA: "NAO_APROVADA",
        EM_ANDAMENTO: "ARTE",
        ARTE: "ARTE",
        AJUSTE_ARTE: "ARTE",
        EM_CRIACAO_DA_ARTE: "ARTE",
        CRIACAO_DA_ARTE: "ARTE",
        PRODUCAO: "ARTE",
        PRODUCAO_GRAFICA: "ARTE",
        ACABAMENTO: "CONFERENCIA",
        CONFERENCIA: "CONFERENCIA",
        AGUARDANDO_APROVACAO: "AGUARDANDO_APROVACAO",
        SERVICO_CONCLUIDO: "CONCLUIDO",
        PRONTO: "CONCLUIDO",
        CONCLUIDO: "CONCLUIDO",
        CONCUIDO: "CONCLUIDO",
        CANCELADA: "CANCELADA",
        CANCELADO: "CANCELADA",
        FINALIZADA: "FINALIZADA",
        FINALIZADO: "FINALIZADA",
        FINALIZADAS: "FINALIZADA",
        ENTREGUE: "ENVIADO",
        ENVIADO: "ENVIADO",
        ENVIADA: "ENVIADO"
    };
    return mapa[bruto] || bruto || "EM_ABERTO";
}

export function abaDaSituacao(status) {
    return LEGADO_ABA[codigoStatus(status)] || "em-aberto";
}

/** Setor do painel de produção = mesma situação da lista `/ordem_servicos#list`. */
const ABA_SETOR = {
    "em-aberto": "EM_ABERTO",
    "criacao-arte": "ARTE",
    conferencia: "CONFERENCIA",
    "aguardando-aprovacao": "AGUARDANDO_APROVACAO",
    concluido: "CONCLUIDO",
    finalizado: "FINALIZADA",
    enviado: "ENVIADO",
    cancelada: "CANCELADA"
};

export function setorDaSituacao(status) {
    return ABA_SETOR[abaDaSituacao(status)] || "EM_ABERTO";
}

export function situacaoMeta(status) {
    const aba = abaDaSituacao(status);
    return SITUACOES.find((s) => s.id === aba) || SITUACOES[1];
}

export function rotuloSituacao(status) {
    const label = situacaoMeta(status).label;
    return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Exibição: primeira letra de cada palavra maiúscula, restante minúscula (pt-BR). */
export function tituloNome(texto) {
    const bruto = String(texto || "").trim();
    if (!bruto) {
        return "";
    }
    return bruto
        .toLocaleLowerCase("pt-BR")
        .replace(/(^|[\s'/.-])(\p{L})/gu, (_, sep, letra) => sep + letra.toLocaleUpperCase("pt-BR"));
}

export function itemServicoVazio() {
    return {
        produtoId: null,
        descricao: "",
        codigo: "",
        tipo: "servico",
        quantidade: "1",
        preco: "0",
        desconto: "0",
        orcar: false,
        ok: false
    };
}

export function parcelaVazia(dias = 30) {
    const data = new Date();
    data.setDate(data.getDate() + Number(dias || 0));
    return {
        dias: String(dias || 30),
        data: isoDate(data),
        valor: "0"
    };
}

export function osVazia() {
    const hoje = isoDate(new Date());
    return {
        id: null,
        numero: "",
        clienteId: "",
        cliente: "",
        fantasia: "",
        equipamento: "",
        numeroSerie: "",
        problema: "",
        maquinaId: null,
        marcadores: "",
        telefone: "",
        descricao: "",
        consideracoes: "",
        observacoesRecebimento: "",
        municipioDiferente: false,
        listaPreco: "Padrão",
        valor: 0,
        status: "EM_ABERTO",
        dataAbertura: hoje,
        dataInicio: hoje,
        dataPrevisao: "",
        dataConclusao: "",
        hora: "",
        desconto: "",
        observacoes: OBSERVACOES_SERVICO_PADRAO,
        observacoesInternas: "",
        orcar: false,
        orcado: false,
        vendedor: "",
        comissaoPct: "",
        valorComissao: "",
        localPrestacao: "",
        contatoOs: contatoOsVazio(),
        pagamentoOs: pagamentoOsVazio(),
        tecnicos: [],
        setorAtual: "EM_ABERTO",
        historicoWorkflow: [],
        formaPagamento: "",
        categoria: "",
        condicao: "",
        dadosAdicionais: "",
        itens: [],
        parcelas: [parcelaVazia(30)],
        anexos: [],
        contasLancadas: false,
        contasLancadasVenda: false,
        emailTitulo: "",
        estoqueLancado: false,
        nfsEmitida: false,
        origemVenda: false,
        vendaTinyId: "",
        pedidoVendaId: null,
        pedidoNumero: "",
        descontoAutomatico: true,
        naturezaOperacaoId: "",
        naturezaOperacao: "",
        naturezaCodigo: "",
        cfop: ""
    };
}

export function isoDate(valor) {
    if (!valor) {
        return "";
    }
    if (Array.isArray(valor) && valor.length >= 3) {
        const [y, m, d] = valor;
        return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
    const s = String(valor);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        return s.slice(0, 10);
    }
    const d = new Date(valor);
    if (Number.isNaN(d.getTime())) {
        return "";
    }
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
}

export function dataBr(valor) {
    const iso = isoDate(valor);
    if (!iso) {
        return "";
    }
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
}

export function moeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

export function totalItem(item) {
    const qtd = Number(String(item?.quantidade ?? 1).replace(",", ".")) || 0;
    const preco = Number(String(item?.preco ?? 0).replace(",", ".")) || 0;
    const desc = Number(String(item?.desconto ?? 0).replace(",", ".")) || 0;
    const bruto = qtd * preco;
    return Math.max(0, bruto - (bruto * desc) / 100);
}

export function totalServicos(itens) {
    return (itens || []).reduce((acc, item) => acc + totalItem(item), 0);
}

export function tipoItem(item) {
    const tipo = String(item?.tipo || "servico").toLowerCase();
    return tipo === "peca" || tipo === "produto" ? "peca" : "servico";
}

export function totalPorTipo(itens, tipo) {
    return (itens || [])
        .filter((item) => tipoItem(item) === tipo)
        .reduce((acc, item) => acc + totalItem(item), 0);
}

export function pctDescontoOS(os) {
    const bruto = totalServicos(os?.itens);
    const raw = String(os?.desconto ?? "0").trim();
    if (raw.endsWith("%")) {
        return Math.max(0, Number(raw.replace("%", "").replace(",", ".")) || 0);
    }
    const valor = Number(raw.replace(",", ".")) || 0;
    if (bruto <= 0) {
        return 0;
    }
    return Math.max(0, (valor / bruto) * 100);
}

export function totalLiquido(os) {
    const bruto = totalServicos(os.itens);
    const raw = String(os.desconto ?? "0").trim();
    if (raw.endsWith("%")) {
        const pct = Number(raw.replace("%", "").replace(",", ".")) || 0;
        return Math.max(0, bruto - (bruto * pct) / 100);
    }
    const desc = Number(raw.replace(",", ".")) || 0;
    return Math.max(0, bruto - desc);
}

export function nomesTecnicos(os) {
    return (os?.tecnicos || []).map((t) => t.nome).filter(Boolean).join(", ");
}

export function calcularComissoes(os, faixaFn) {
    const liquido = totalLiquido(os);
    const servicos = totalPorTipo(os.itens, "servico");
    const pecas = totalPorTipo(os.itens, "peca");
    const pctVendedor = Number(String(os.comissaoPct ?? 0).replace(",", ".")) || 0;
    const valorVendedor = (pecas > 0 ? pecas : liquido) * pctVendedor / 100;
    const faixa = faixaFn ? faixaFn(pctDescontoOS(os)) : { pct: 0, label: "" };
    const tecnicos = os.tecnicos || [];
    const baseTecnico = servicos > 0 ? servicos : 0;
    const pool = baseTecnico * (faixa.pct || 0) / 100;
    const pesos = tecnicos.map((t) => Number(t.pct) || 1);
    const somaPesos = pesos.reduce((acc, n) => acc + n, 0) || 1;
    const detalheTecnicos = tecnicos.map((t, i) => {
        const valor = pool * pesos[i] / somaPesos;
        return { ...t, pct: faixa.pct || 0, valor: Math.round(valor * 100) / 100 };
    });
    const valorTecnicos = detalheTecnicos.reduce((acc, t) => acc + t.valor, 0);
    return {
        servicos,
        pecas,
        liquido,
        pctDesconto: pctDescontoOS(os),
        faixa,
        valorVendedor: Math.round(valorVendedor * 100) / 100,
        valorTecnicos: Math.round(valorTecnicos * 100) / 100,
        tecnicos: detalheTecnicos
    };
}

function detalhesDe(raw) {
    if (!raw) {
        return {};
    }
    if (typeof raw === "object") {
        return raw;
    }
    try {
        return JSON.parse(raw) || {};
    } catch {
        return {};
    }
}

function itemOsDaApi(item) {
    const bruto = item && typeof item === "object" ? item : {};
    const preco = bruto.preco ?? bruto.valorUnitario ?? bruto.precounitario ?? "";
    const desconto = bruto.desconto ?? bruto.descontoItemServico ?? "0";
    return {
        ...itemServicoVazio(),
        ...bruto,
        descricao: bruto.descricao || "",
        codigo: bruto.codigo || bruto.sku || "",
        quantidade: bruto.quantidade != null && bruto.quantidade !== "" ? String(bruto.quantidade) : (bruto.qtdServico || "1"),
        preco: preco !== "" && preco != null ? String(preco) : "0",
        desconto: desconto !== "" && desconto != null ? String(desconto) : "0",
        orcar: bruto.orcar === true || bruto.orcar === "S",
        tipo: bruto.tipo === "P" || bruto.tipo === "peca" ? "peca" : "servico"
    };
}

export function osDaApi(raw) {
    const base = osVazia();
    const extra = detalhesDe(raw?.detalhes);
    const itens = Array.isArray(extra.itens) ? extra.itens.map(itemOsDaApi) : base.itens;
    const parcelas = Array.isArray(extra.parcelas) && extra.parcelas.length
        ? extra.parcelas
        : base.parcelas;
    return {
        ...base,
        ...extra,
        id: raw?.id,
        numero: raw?.numero ?? extra.numero ?? "",
        clienteId: raw?.clienteId || extra.clienteId || "",
        cliente: raw?.cliente || extra.cliente || "",
        fantasia: raw?.nomeFantasia || extra.fantasia || "",
        equipamento: raw?.equipamento || extra.equipamento || "",
        numeroSerie: extra.numeroSerie || extra.serie || "",
        problema: extra.problema || "",
        maquinaId: raw?.maquinaId || extra.maquinaId || null,
        marcadores: raw?.marcadores || extra.marcadores || "",
        telefone: raw?.telefone || extra.telefone || "",
        descricao: raw?.descricao || extra.descricao || "",
        consideracoes: extra.consideracoes || "",
        observacoesRecebimento: extra.observacoesRecebimento || "",
        municipioDiferente: Boolean(extra.municipioDiferente),
        listaPreco: extra.listaPreco || "Padrão",
        valor: Number(raw?.valor ?? extra.valor ?? 0),
        status: codigoStatus(raw?.status || extra.status || "EM_ABERTO"),
        olistId: extra.olistId || null,
        contatoOlistId: extra.contatoOlistId || null,
        origemVenda: Boolean(extra.origemVenda || extra.vendaTinyId || extra.pedidoNumero),
        vendaTinyId: extra.vendaTinyId || "",
        pedidoVendaId: extra.pedidoVendaId || null,
        pedidoNumero: extra.pedidoNumero || "",
        dataAbertura: isoDate(raw?.dataAbertura || extra.dataAbertura || extra.dataEntrada) || base.dataAbertura,
        dataInicio: isoDate(extra.dataInicio) || isoDate(raw?.dataAbertura || extra.dataAbertura) || base.dataInicio,
        dataPrevisao: isoDate(raw?.dataPrevisao || extra.dataPrevisao),
        dataConclusao: isoDate(raw?.dataConclusao || extra.dataConclusao),
        hora: extra.hora || "",
        desconto: extra.desconto != null && extra.desconto !== "" ? String(extra.desconto) : "",
        observacoes: raw?.observacoes || extra.observacoes || "",
        observacoesInternas: extra.observacoesInternas || "",
        orcar: Boolean(extra.orcar),
        orcado: Boolean(extra.orcado),
        vendedor: raw?.responsavel || extra.vendedor || "",
        comissaoPct: extra.comissaoPct != null && extra.comissaoPct !== "" ? String(extra.comissaoPct) : "",
        valorComissao: extra.valorComissao != null && extra.valorComissao !== "" ? String(extra.valorComissao) : "",
        localPrestacao: extra.localPrestacao || "",
        contatoOs: { ...contatoOsVazio(), ...(extra.contatoOs || {}) },
        pagamentoOs: { ...pagamentoOsVazio(), ...(extra.pagamentoOs || {}) },
        tecnicos: Array.isArray(extra.tecnicos) ? extra.tecnicos : [],
        setorAtual: setorDaSituacao(raw?.status || extra.status || extra.setorAtual || "EM_ABERTO"),
        historicoWorkflow: Array.isArray(extra.historicoWorkflow) ? extra.historicoWorkflow : [],
        formaPagamento: raw?.formaPagamento || extra.formaPagamento || "",
        categoria: raw?.categoria || extra.categoria || "",
        condicao: extra.condicao || extra.pagamentoOs?.condicao || "",
        dadosAdicionais: extra.dadosAdicionais || "",
        itens,
        parcelas,
        anexos: Array.isArray(extra.anexos) ? extra.anexos : [],
        contasLancadas: Boolean(extra.contasLancadas),
        contasLancadasVenda: Boolean(extra.contasLancadasVenda),
        emailTitulo: extra.emailTitulo || "",
        estoqueLancado: Boolean(extra.estoqueLancado),
        nfsEmitida: Boolean(extra.nfsEmitida),
        descontoAutomatico: extra.descontoAutomatico !== false
    };
}

export function osParaApi(os) {
    const dosItens = totalLiquido(os);
    const valor = dosItens > 0 ? dosItens : Number(os.valor || 0);
    const detalhes = {
        listaPreco: os.listaPreco || "Padrão",
        olistId: os.olistId || null,
        contatoOlistId: os.contatoOlistId || null,
        origemVenda: Boolean(os.origemVenda || os.vendaTinyId || os.pedidoNumero),
        vendaTinyId: os.vendaTinyId || "",
        pedidoVendaId: os.pedidoVendaId || null,
        pedidoNumero: os.pedidoNumero || "",
        consideracoes: os.consideracoes || "",
        observacoesRecebimento: os.observacoesRecebimento || "",
        numeroSerie: os.numeroSerie || "",
        problema: os.problema || "",
        municipioDiferente: Boolean(os.municipioDiferente),
        localPrestacao: os.localPrestacao || "",
        contatoOs: os.contatoOs || contatoOsVazio(),
        pagamentoOs: os.pagamentoOs || pagamentoOsVazio(),
        hora: os.hora || "",
        dataEntrada: os.dataAbertura || null,
        dataInicio: os.dataInicio || os.dataAbertura || null,
        desconto: String(os.desconto ?? "").trim(),
        observacoesInternas: os.observacoesInternas || "",
        comissaoPct: Number(String(os.comissaoPct ?? 0).replace(",", ".")) || 0,
        valorComissao: Number(String(os.valorComissao ?? 0).replace(",", ".")) || 0,
        tecnicos: os.tecnicos || [],
        setorAtual: setorDaSituacao(os.status || os.setorAtual || "EM_ABERTO"),
        historicoWorkflow: os.historicoWorkflow || [],
        condicao: os.condicao || "",
        dadosAdicionais: os.dadosAdicionais || "",
        orcar: Boolean(os.orcar),
        orcado: Boolean(os.orcado),
        itens: os.itens || [],
        parcelas: os.parcelas || [],
        anexos: (os.anexos || []).map((a) => ({ nome: a.nome, dataUrl: a.dataUrl })),
        contasLancadas: Boolean(os.contasLancadas),
        contasLancadasVenda: Boolean(os.contasLancadasVenda),
        emailTitulo: os.emailTitulo || "",
        estoqueLancado: Boolean(os.estoqueLancado),
        nfsEmitida: Boolean(os.nfsEmitida),
        descontoAutomatico: os.descontoAutomatico !== false,
        naturezaOperacaoId: os.naturezaOperacaoId || null,
        naturezaOperacao: os.naturezaOperacao || "",
        naturezaCodigo: os.naturezaCodigo || "",
        cfop: os.cfop || ""
    };
    return {
        id: os.id || null,
        numero: os.numero ? Number(os.numero) : null,
        clienteId: os.clienteId ? Number(os.clienteId) : null,
        cliente: os.cliente || null,
        nomeFantasia: os.fantasia || null,
        equipamento: os.equipamento || null,
        maquinaId: os.maquinaId ? Number(os.maquinaId) : null,
        marcadores: os.marcadores || null,
        telefone: os.telefone || null,
        descricao: os.descricao || null,
        valor,
        status: codigoStatus(os.status || "EM_ABERTO"),
        dataAbertura: os.dataAbertura || null,
        dataPrevisao: os.dataPrevisao || null,
        dataConclusao: os.dataConclusao || null,
        categoria: os.categoria || null,
        formaPagamento: os.formaPagamento || null,
        responsavel: os.vendedor || null,
        observacoes: os.observacoes || null,
        arquivoArte: os.anexos?.[0]?.nome || null,
        prioridade: ["ALTA", "MEDIA", "BAIXA"].includes(String(os.prioridade || "").toUpperCase())
            ? String(os.prioridade).toUpperCase()
            : "MEDIA",
        detalhes: JSON.stringify(detalhes)
    };
}

export function chaveOrigemVenda(os) {
    return String(os?.pedidoNumero || os?.vendaTinyId || "").trim();
}
