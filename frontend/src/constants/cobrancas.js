/** Espelho Olist `/cobrancas#list` (scrape 2026-12-14). */

export const COBRANCAS_KEY = "erp-cobrancas-servico-v1";

export const MESES = [
    { id: 1, nome: "Janeiro" },
    { id: 2, nome: "Fevereiro" },
    { id: 3, nome: "Março" },
    { id: 4, nome: "Abril" },
    { id: 5, nome: "Maio" },
    { id: 6, nome: "Junho" },
    { id: 7, nome: "Julho" },
    { id: 8, nome: "Agosto" },
    { id: 9, nome: "Setembro" },
    { id: 10, nome: "Outubro" },
    { id: 11, nome: "Novembro" },
    { id: 12, nome: "Dezembro" }
];

export const STATUS_COBRANCA = [
    { id: "todas", nome: "todas" },
    { id: "ABERTA", nome: "abertas", cor: "#F0C400" },
    { id: "PAGA", nome: "pagas", cor: "#48D98B" },
    { id: "CANCELADA", nome: "canceladas", cor: "#A0A0A0" }
];

export const COLUNAS_COBRANCAS = [
    { id: "cliente", label: "Cliente" },
    { id: "contrato", label: "Contrato" },
    { id: "vencimento", label: "Vencimento" },
    { id: "valor", label: "Valor" },
    { id: "situacao", label: "Situação" },
    { id: "forma", label: "Forma" }
];

export const ACOES_TOPO_COBRANCAS = [
    { id: "enviar-boletos", nome: "enviar boletos do mês" },
    { id: "gerar-periodo", nome: "gerar cobranças do período", primary: true },
    { id: "mais", nome: "mais ações", menu: true }
];

/** Menu "mais ações" (COBRANCAS-ACOES.json). */
export const ACOES_MENU_COBRANCAS = [
    { id: "enviar-boletos-email", nome: "enviar boletos deste mês por e-mail" },
    { id: "excluir-faturamento", nome: "Excluir faturamento do mês", perigo: true },
    { id: "gerar-nota", nome: "Gerar nota" },
    { id: "imprimir-boletos", nome: "Imprimir boletos" },
    { id: "excluir-cobrancas", nome: "Excluir cobranças", perigo: true }
];

export const ACOES_LINHA_COBRANCAS = [
    { id: "detalhes", nome: "Detalhes" },
    { id: "gerar-nota", nome: "Gerar nota" },
    { id: "imprimir-boleto", nome: "Imprimir boleto" },
    { id: "excluir", nome: "Excluir", perigo: true }
];

export const FORMAS_RECEBIMENTO = [
    { id: "", nome: "Todas" },
    { id: "boleto", nome: "Boleto" },
    { id: "pix", nome: "PIX" },
    { id: "cartao", nome: "Cartão" },
    { id: "transferencia", nome: "Transferência" }
];

export function cobrancaVazia() {
    const hoje = new Date();
    return {
        id: null,
        cliente: "",
        clienteId: null,
        contrato: "",
        contratoId: null,
        competencia: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`,
        vencimento: "",
        valor: "",
        situacao: "ABERTA",
        forma: "boleto",
        meio: "",
        gateway: "",
        observacoes: ""
    };
}

export function situacaoCobrancaLabel(sit) {
    const key = String(sit || "").toUpperCase();
    if (key === "ABERTA") return "Aberta";
    if (key === "PAGA") return "Paga";
    if (key === "CANCELADA") return "Cancelada";
    const f = STATUS_COBRANCA.find((x) => x.id === key);
    return f?.nome || sit || "—";
}

export function nomeMes(mes) {
    return MESES.find((m) => m.id === Number(mes))?.nome || String(mes);
}
