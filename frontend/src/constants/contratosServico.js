/** Espelho Olist `/contratos#list` + `#add` (scrape 2026-12-14). */

export const CONTRATOS_KEY = "erp-contratos-servico-v1";

/** Abas de situação — indicadores coloridos (spec /contratos#list). */
export const STATUS_CONTRATO = [
    { id: "todos", nome: "todos", olist: "" },
    { id: "ATIVO", nome: "ativos", olist: "A", cor: "#22c55e" },
    { id: "ATRASO", nome: "ativos c/ contas em atraso", olist: "", cor: "#ef4444" },
    { id: "DEMONSTRACAO", nome: "demonstração", olist: "D", cor: "#7dd3fc" },
    { id: "INATIVO", nome: "inativos", olist: "I", cor: "#eab308" },
    { id: "ISENTO", nome: "isentos", olist: "S", cor: "#3b82f6" },
    { id: "BAIXADO", nome: "baixados", olist: "B", cor: "#a0a0a0" },
    { id: "ENCERRADO", nome: "encerrados", olist: "E", cor: "#b91c1c" }
];

export const PERIODICIDADES = [
    { id: "MENSAL", nome: "Mensal", olist: "1" },
    { id: "BIMESTRAL", nome: "Bimestral", olist: "2" },
    { id: "TRIMESTRAL", nome: "Trimestral", olist: "3" },
    { id: "SEMESTRAL", nome: "Semestral", olist: "6" },
    { id: "ANUAL", nome: "Anual", olist: "12" }
];

export const MES_VENCIMENTO = [
    { id: "C", nome: "No mês corrente" },
    { id: "S", nome: "No mês seguinte" },
    { id: "P", nome: "Em dois meses" }
];

export const SITUACOES_FORM = [
    { id: "ATIVO", nome: "Ativo", olist: "A" },
    { id: "INATIVO", nome: "Inativo", olist: "I" },
    { id: "DEMONSTRACAO", nome: "Demonstração", olist: "D" },
    { id: "BAIXADO", nome: "Baixado", olist: "B" },
    { id: "ISENTO", nome: "Isento", olist: "S" },
    { id: "ENCERRADO", nome: "Encerrado", olist: "E" }
];

/** Colunas listagem Olist `/contratos#list` (ordem da spec). */
export const COLUNAS_CONTRATOS = [
    { id: "descricao", label: "Descrição", sortable: true },
    { id: "cliente", label: "Cliente", sortable: true },
    { id: "dataContrato", label: "Data contrato", sortable: true },
    { id: "diaVencimento", label: "Dia vencimento", sortable: true },
    { id: "ultimoPagamento", label: "Último pagamento", sortable: true },
    { id: "contasAberto", label: "Nº contas em aberto", sortable: true },
    { id: "valor", label: "Valor", sortable: true },
    { id: "marcadores", label: "Marcadores", sortable: false }
];

export const POR_PAGINA_OPCOES = [25, 50, 100];

/** Ações do topo / menu (mapa Olist). */
export const ACOES_TOPO = [
    { id: "imprimir", nome: "imprimir" },
    { id: "incluir", nome: "incluir contrato", primary: true },
    { id: "acoes", nome: "mais ações", menu: true }
];

/** Menu "Ações" Olist (scrape CONTRATOS-ACOES.json). */
export const ACOES_MENU = [
    { id: "imprimir-relatorio", nome: "Imprimir relatório", className: "act-relatorio" },
    { id: "relatorio-inicio-termino", nome: "Relatório de início e término de contratos", className: "act-relatorio-inicio-termino" },
    { id: "relatorio-inicio-termino-mes", nome: "Relatório de início e término de contratos agrupados por mês", className: "act-relatorio-inicio-termino-mes" },
    { id: "valores-adicionais", nome: "Valores adicionais" },
    { id: "ver-cobrancas", nome: "Ver cobranças" },
    { id: "marcadores", nome: "Marcadores" },
    { id: "excluir", nome: "Excluir contratos", className: "act-excluir", perigo: true },
    { id: "alterar-marcadores", nome: "Alterar marcadores" }
];

/** Menu três pontos da linha (spec §6). */
export const ACOES_LINHA = [
    { id: "visualizar", nome: "Visualizar contrato" },
    { id: "editar", nome: "Editar contrato" },
    { id: "duplicar", nome: "Duplicar contrato" },
    { id: "imprimir", nome: "Imprimir contrato" },
    { id: "gerar-contas", nome: "Gerar contas a receber" },
    { id: "encerrar", nome: "Encerrar contrato" },
    { id: "excluir", nome: "Excluir contrato", perigo: true }
];

export function contratoVazio() {
    const hoje = new Date().toISOString().slice(0, 10);
    return {
        id: null,
        descricao: "",
        situacao: "ATIVO",
        dataContrato: hoje,
        valor: "",
        diaVencimento: "",
        mesVencimento: "C",
        periodicidade: "MENSAL",
        emitirNf: false,
        clienteId: null,
        contatoId: null,
        cliente: "",
        observacoes: "",
        categoria: "",
        formaRecebimento: "",
        percentualIss: "",
        issRetido: false,
        listaServico: "",
        codigoNbs: "",
        naturezaOperacao: "",
        cfop: "",
        cnae: "",
        textoNota: "",
        dataRenovacao: "",
        duracaoEstimada: "",
        tipoManutencao: "",
        reajuste: "",
        desconto: "",
        carencia: "",
        descricaoDetalhada: "",
        vendedor: "",
        marcadores: []
    };
}

export function situacaoLabel(situacao) {
    const key = String(situacao || "").toUpperCase();
    const f = SITUACOES_FORM.find((x) => x.id === key);
    if (f) return f.nome;
    const s = STATUS_CONTRATO.find((x) => x.id === key);
    return s?.nome || situacao || "—";
}
