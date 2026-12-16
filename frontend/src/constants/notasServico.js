/** Espelho Olist `/notas_servico#list` + `#add` (scrape 2026-12-14). */

export const NOTAS_SERVICO_KEY = "erp-notas-servico-v1";

export const STATUS_NFS = [
    { id: "todas", nome: "todas" },
    { id: "PENDENTE", nome: "pendentes", cor: "#F0C400" },
    { id: "EMITIDA", nome: "emitidas", cor: "#48D98B" },
    { id: "CANCELADA", nome: "canceladas", cor: "#A0A0A0" }
];

export const PERIODOS_NFS = [
    { id: "sem", nome: "por período" },
    { id: "7", nome: "Últimos 7 dias" },
    { id: "30", nome: "Últimos 30 dias" },
    { id: "90", nome: "Últimos 90 dias" }
];

/** Colunas listagem (especificação Tem de Tudo / Olist). */
export const COLUNAS_NOTAS_SERVICO = [
    { id: "numero", label: "Número" },
    { id: "cliente", label: "Cliente" },
    { id: "dataEmissao", label: "Data de emissão" },
    { id: "competencia", label: "Competência" },
    { id: "valor", label: "Valor" },
    { id: "situacao", label: "Situação" }
];

/** Ações topo (featured-action). */
export const ACOES_TOPO_NFS = [
    { id: "imprimir", nome: "Imprimir" },
    { id: "enviar-pendentes", nome: "Enviar pendentes" },
    { id: "incluir", nome: "Incluir nota fiscal", primary: true }
];

/** Menu / context actions (NOTAS-SERVICO-ACOES.json). */
export const ACOES_MENU_NFS = [
    { id: "enviar-pendentes", nome: "Enviar NFS-es pendentes" },
    { id: "imprimir-relatorio", nome: "Imprimir relatório" },
    { id: "clonar", nome: "Clonar nota" },
    { id: "emitir-cobranca", nome: "Emitir cobrança" },
    { id: "estornar-contas", nome: "Estornar contas" },
    { id: "lancar-contas", nome: "Lançar contas" },
    { id: "enviar-nfse", nome: "Enviar NFS-e" },
    { id: "compartilhar", nome: "Compartilhar" },
    { id: "marcar-enviada", nome: "Marcar como enviada" },
    { id: "cancelar-nfse", nome: "Cancelar NFS-e", perigo: true },
    { id: "marcar-cancelada", nome: "Marcar NFS-e como cancelada no Sistema ERP", perigo: true },
    { id: "consultar-nfse", nome: "Consultar NFS-e" },
    { id: "imprimir-rps", nome: "Imprimir RPS" },
    { id: "imprimir-nfse", nome: "Imprimir NFSe" },
    { id: "marcadores", nome: "Marcadores" },
    { id: "obter-xml", nome: "Obter XML da NFS-e" },
    { id: "baixar-xmls", nome: "Baixar XMLs NFSe" },
    { id: "enviar-email", nome: "Enviar NFSe por e-mail" },
    { id: "alterar-marcadores", nome: "Alterar marcadores" },
    { id: "excluir", nome: "Excluir notas", perigo: true }
];

export const ACOES_LINHA_NFS = [
    { id: "visualizar", nome: "Visualizar" },
    { id: "editar", nome: "Editar" },
    { id: "imprimir-nfse", nome: "Imprimir" },
    { id: "cancelar-nfse", nome: "Cancelar", perigo: true }
];

export function notaServicoVazia() {
    const hoje = new Date().toISOString().slice(0, 10);
    return {
        id: null,
        numero: "",
        serie: "1",
        numeroDps: "",
        numeroNfse: "",
        dataEmissao: hoje,
        idExterno: "",
        situacao: "PENDENTE",
        cliente: "",
        clienteId: null,
        tomadorNaoIdentificado: false,
        tipoPessoa: "F",
        cpfCnpj: "",
        ie: "",
        im: "",
        crt: "",
        cep: "",
        municipio: "",
        uf: "",
        bairro: "",
        endereco: "",
        numeroEndereco: "",
        complemento: "",
        email: "",
        fone: "",
        descricao: "",
        valor: "",
        codigoTributacaoNacional: "",
        codigoTributacaoMunicipio: "",
        nbs: "",
        naturezaOperacao: "",
        localPrestacaoDiferente: false,
        localPrestacao: "",
        ir: "",
        valorIr: "",
        iss: "",
        valorIss: "",
        inss: "",
        valorInss: "",
        issRetido: false,
        rps: "",
        competencia: "",
        marcadores: [],
        observacoes: ""
    };
}

export function competenciaDe(iso) {
    if (!iso) return "—";
    const s = String(iso).slice(0, 7);
    const [y, m] = s.split("-");
    if (!y || !m) return s;
    return `${m}/${y}`;
}

export function situacaoNfsLabel(sit) {
    const key = String(sit || "").toUpperCase();
    if (key === "PENDENTE") return "Pendente";
    if (key === "EMITIDA") return "Emitida";
    if (key === "CANCELADA") return "Cancelada";
    const f = STATUS_NFS.find((x) => x.id === key);
    return f?.nome || sit || "—";
}
