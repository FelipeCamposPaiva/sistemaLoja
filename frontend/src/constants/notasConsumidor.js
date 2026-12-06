import { sementeBloqueada } from "./dadosApagados";

export const NFCE_KEY = "erp-nfce-v1";

export const ABAS_NFCE = [
    { id: "todas", nome: "todas" },
    { id: "pendente", nome: "pendentes" },
    { id: "emitida", nome: "emitidas" },
    { id: "cancelada", nome: "canceladas" }
];

export const MESES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const SINAIS = ["amarelo", "rosa", "verde"];

function dataNoMes(dia, mesesAtras = 0) {
    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() - mesesAtras);
    const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    const diaOk = Math.min(dia, ultimo);
    const mes = String(base.getMonth() + 1).padStart(2, "0");
    return `${base.getFullYear()}-${mes}-${String(diaOk).padStart(2, "0")}`;
}

function nota(parcial) {
    return {
        fantasia: "",
        uf: "RJ",
        marcadores: ["1ª venda"],
        venda: true,
        estoque: true,
        contas: true,
        erro: false,
        sinal: "verde",
        ...parcial
    };
}

export const NFCE_INICIAIS = [
    nota({ id: 12, numero: "020704", dataEmissao: dataNoMes(31), cliente: "SUELI FERREIRA", valor: 55, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 11, numero: "020672", dataEmissao: dataNoMes(31), cliente: "Consumidor final", valor: 41.9, status: "pendente", erro: true, sinal: "rosa" }),
    nota({ id: 10, numero: "020650", dataEmissao: dataNoMes(31), cliente: "Consumidor final", valor: 118.5, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 9, numero: "020644", dataEmissao: dataNoMes(29), cliente: "Consumidor final", valor: 32, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 8, numero: "020370", dataEmissao: dataNoMes(29), cliente: "ROSA CHRISTINA ENCAIUMA MIRANDA", valor: 7.9, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 7, numero: "020228", dataEmissao: dataNoMes(29), cliente: "Consumidor final", valor: 0.25, status: "pendente", erro: true, sinal: "rosa" }),
    nota({ id: 6, numero: "020199", dataEmissao: dataNoMes(29), cliente: "Consumidor final", valor: 3.9, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 5, numero: "020000", dataEmissao: dataNoMes(29), cliente: "Consumidor final", valor: 5, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 4, numero: "019799", dataEmissao: dataNoMes(29), cliente: "ELEN LACERDA CLARO", fantasia: "Elen", valor: 30, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 3, numero: "019794", dataEmissao: dataNoMes(29), cliente: "Consumidor final", valor: 5, status: "pendente", erro: true, sinal: "rosa" }),
    nota({ id: 2, numero: "019740", dataEmissao: dataNoMes(29), cliente: "Consumidor final", valor: 16.8, status: "pendente", erro: true, sinal: "rosa" }),
    nota({ id: 1, numero: "019719", dataEmissao: dataNoMes(29), cliente: "Consumidor final", valor: 7, status: "pendente", erro: true, sinal: "amarelo" }),
    nota({ id: 20, numero: "020801", dataEmissao: dataNoMes(20), cliente: "Consumidor final", valor: 24.9, status: "emitida", sinal: "verde" }),
    nota({ id: 19, numero: "020755", dataEmissao: dataNoMes(18), cliente: "MARIA APARECIDA SOUZA", valor: 89, status: "emitida", sinal: "verde" }),
    nota({ id: 18, numero: "020710", dataEmissao: dataNoMes(12), cliente: "Consumidor final", valor: 15.5, status: "emitida", sinal: "verde" }),
    nota({ id: 17, numero: "020640", dataEmissao: dataNoMes(8), cliente: "Consumidor final", valor: 6.5, status: "emitida", sinal: "amarelo" }),
    nota({ id: 16, numero: "020510", dataEmissao: dataNoMes(4), cliente: "JOAO PEDRO ALVES", fantasia: "JP", valor: 42, status: "cancelada", erro: true, sinal: "rosa", venda: true, estoque: false, contas: false }),
    nota({ id: 15, numero: "020488", dataEmissao: dataNoMes(2), cliente: "Consumidor final", valor: 9.9, status: "cancelada", sinal: "rosa", venda: false, estoque: false, contas: false }),
    nota({ id: 14, numero: "019500", dataEmissao: dataNoMes(31, 1), cliente: "Consumidor final", valor: 22, status: "emitida", sinal: "verde" }),
    nota({ id: 13, numero: "019420", dataEmissao: dataNoMes(18, 1), cliente: "Consumidor final", valor: 13.4, status: "pendente", erro: true, sinal: "amarelo" })
];

export function mesAtual() {
    const agora = new Date();
    return { mes: agora.getMonth(), ano: agora.getFullYear(), modo: "mes" };
}

export function lerNfce() {
    if (sementeBloqueada(NFCE_KEY)) {
        return [];
    }
    try {
        const bruto = localStorage.getItem(NFCE_KEY);
        if (bruto) {
            const lista = JSON.parse(bruto);
            if (Array.isArray(lista) && lista.length) {
                return lista;
            }
        }
    } catch {
        /* ignore */
    }
    return NFCE_INICIAIS.map((item) => ({
        ...item,
        marcadores: [...(item.marcadores || [])]
    }));
}

export function gravarNfce(lista) {
    localStorage.setItem(NFCE_KEY, JSON.stringify(lista));
}

export function proximoNumero(lista) {
    const maior = lista.reduce((max, item) => Math.max(max, Number(item.numero) || 0), 0);
    return String(maior + 1).padStart(6, "0");
}

export function proximoIdNfce(lista) {
    return lista.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
}

export function formatarMoedaNfce(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatarDataNfce(iso) {
    if (!iso) {
        return "—";
    }
    const [ano, mes, dia] = String(iso).slice(0, 10).split("-");
    if (!dia) {
        return iso;
    }
    return `${dia}/${mes}/${ano}`;
}

export function notaNoPeriodo(iso, periodo) {
    if (!periodo || periodo.modo === "todos" || !iso) {
        return true;
    }
    const [ano, mes] = String(iso).slice(0, 10).split("-").map(Number);
    return ano === periodo.ano && mes === periodo.mes + 1;
}

export function sinalValido(sinal) {
    return SINAIS.includes(sinal) ? sinal : "amarelo";
}
