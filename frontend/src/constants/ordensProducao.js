/** Situações da listagem Olist `/ordens_producao#list`. */
export const SITUACOES_OP = [
    { id: "todas", label: "todas" },
    { id: "em-aberto", label: "em aberto", status: "EM_ABERTO", cor: "#F0C400", formulario: "pendente" },
    { id: "em-andamento", label: "em andamento", status: "EM_ANDAMENTO", cor: "#3B82F6", formulario: "em andamento" },
    { id: "finalizada", label: "finalizada", status: "FINALIZADA", cor: "#22C55E", formulario: "finalizada" },
    { id: "cancelada", label: "cancelada", status: "CANCELADA", cor: "#E5E5E5", formulario: "cancelada" }
];

export const ACOES_LINHA_OP = [
    { id: "estoque", nome: "lançar estoque" },
    { id: "detalhe", nome: "imprimir detalhe" },
    { id: "estrutura", nome: "imprimir estrutura" },
    { id: "etiquetas", nome: "imprimir etiquetas dos produtos" },
    { id: "necessidade", nome: "imprimir necessidade materiais" },
    { id: "tarefas", nome: "visualizar tarefas" },
    { id: "ocorrencias", nome: "ocorrências" },
    { id: "situacao", nome: "alterar situação" },
    { id: "clonar", nome: "clonar" },
    { id: "marcadores", nome: "marcadores" }
];

export const ACOES_MASSA_OP = [
    { id: "imprimir", nome: "imprimir" },
    { id: "estoque", nome: "lançar estoque" },
    { id: "marcadores", nome: "alterar marcadores" },
    { id: "situacao", nome: "alterar situação" },
    { id: "etiquetas", nome: "imprimir etiquetas dos produtos" },
    { id: "excluir", nome: "excluir ordens de produção", perigo: true },
    { id: "necessidade", nome: "imprimir necessidade materiais" }
];

export function faixaOp(status) {
    const valor = String(status || "").toUpperCase();
    if (valor.includes("CANCEL")) {
        return "cancelada";
    }
    if (valor === "FINALIZADA" || valor === "PRONTO" || valor === "ENTREGUE") {
        return "finalizada";
    }
    if (valor === "EM_ANDAMENTO" || valor === "PRODUCAO" || valor === "ACABAMENTO" || valor === "ARTE") {
        return "em-andamento";
    }
    return "em-aberto";
}

export function situacaoOp(status) {
    const faixa = faixaOp(status);
    return SITUACOES_OP.find((item) => item.id === faixa) || SITUACOES_OP[1];
}

export function dataBrOp(iso) {
    if (!iso) {
        return "";
    }
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return d && m && y ? `${d}/${m}/${y}` : String(iso);
}

export function isoDeBrOp(valor) {
    const texto = String(valor || "").trim();
    const br = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (br) {
        return `${br[3]}-${br[2]}-${br[1]}`;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
        return texto.slice(0, 10);
    }
    return "";
}

export function qtdOp(valor) {
    const n = typeof valor === "number" ? valor : numeroOp(valor);
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

export function numeroOp(valor) {
    const texto = String(valor ?? "").trim();
    if (!texto) {
        return 0;
    }
    if (texto.includes(",")) {
        return Number(texto.replace(/\./g, "").replace(",", ".")) || 0;
    }
    return Number(texto) || 0;
}

export function hojeIsoOp() {
    const agora = new Date();
    const m = String(agora.getMonth() + 1).padStart(2, "0");
    const d = String(agora.getDate()).padStart(2, "0");
    return `${agora.getFullYear()}-${m}-${d}`;
}

export function mesAtualOp() {
    return hojeIsoOp().slice(0, 7);
}
