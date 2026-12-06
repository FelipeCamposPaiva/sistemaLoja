import { sementeBloqueada } from "./dadosApagados";
import { formatarData, formatarMoeda } from "./notasEntrada";

export const NOTAS_FISCAIS_KEY = "erp-notas-fiscais-v1";
export const UF_EMPRESA = "RJ";

export const STATUS_NF = [
    { id: "todas", nome: "todas" },
    { id: "pendente", nome: "pendentes" },
    { id: "emitida", nome: "emitidas" },
    { id: "cancelada", nome: "canceladas" }
];

export const CAMPOS_DATA_NF = [
    { id: "emissao", nome: "data de emissão" },
    { id: "autorizacao", nome: "data de autorização" }
];

export const MESES_NF = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export const INTEGRACOES_NF = {
    V: { letra: "V", nome: "Venda", cor: "#16a34a" },
    E: { letra: "E", nome: "Estoque", cor: "#16a34a" },
    C: { letra: "C", nome: "Contas", cor: "#f59e0b" }
};

export { formatarData, formatarMoeda };

function nota(parcial) {
    return {
        serie: "1",
        uf: "",
        status: "pendente",
        marcadores: ["1ª venda"],
        integracoes: ["V", "E", "C"],
        erro: true,
        dataAutorizacao: "",
        ...parcial
    };
}

export const NOTAS_FISCAIS_INICIAIS = [
    nota({ id: 12, numero: "001192", dataEmissao: "2026-11-27", cliente: "MARIA DAS GRACAS OLIVEIRA", valor: 15 }),
    nota({ id: 11, numero: "001191", dataEmissao: "2026-11-27", cliente: "JOAO PEDRO ALVES", valor: 37.9 }),
    nota({ id: 10, numero: "001184", dataEmissao: "2026-11-25", cliente: "JESSICA POLI SUGIMOTO SHIRABE", valor: 10.3 }),
    nota({ id: 9, numero: "001183", dataEmissao: "2026-11-25", cliente: "PAPELARIA CENTRAL LTDA", valor: 54.4 }),
    nota({ id: 8, numero: "001172", dataEmissao: "2026-11-18", cliente: "ESCOLA HORIZONTE", uf: "RJ", valor: 34.9 }),
    nota({ id: 7, numero: "001157", dataEmissao: "2026-11-16", cliente: "LIVRARIA PONTO FINAL", uf: "RJ", valor: 250 }),
    nota({ id: 6, numero: "001156", dataEmissao: "2026-11-13", cliente: "FELIPE CAMPOS PAIVA", uf: "RJ", valor: 213 }),
    nota({ id: 5, numero: "001142", dataEmissao: "2026-11-10", cliente: "PREFEITURA MUNICIPAL DE VOLTA REDONDA", uf: "RJ", valor: 64.4 }),
    nota({ id: 4, numero: "001139", dataEmissao: "2026-11-10", cliente: "COMPRECANECAS LTDA", uf: "RJ", valor: 41.7 }),
    nota({ id: 3, numero: "001134", dataEmissao: "2026-11-09", cliente: "ELEN LACERDA CLARO", valor: 5.5 }),
    nota({ id: 2, numero: "001133", dataEmissao: "2026-11-07", cliente: "MARIA DAS GRACAS OLIVEIRA", uf: "RJ", valor: 52.8, erro: false }),
    nota({ id: 13, numero: "001120", dataEmissao: "2026-11-05", dataAutorizacao: "2026-11-05", cliente: "ESCOLA HORIZONTE", uf: "RJ", valor: 180, status: "emitida", marcadores: [], erro: false }),
    nota({ id: 14, numero: "001098", dataEmissao: "2026-11-03", dataAutorizacao: "2026-11-03", cliente: "PAPELARIA CENTRAL LTDA", uf: "RJ", valor: 96.5, status: "emitida", marcadores: [], erro: false, integracoes: ["V", "E"] }),
    nota({ id: 15, numero: "001080", dataEmissao: "2026-11-01", dataAutorizacao: "2026-11-02", cliente: "JOAO PEDRO ALVES", valor: 42, status: "emitida", marcadores: ["1ª venda"], erro: false }),
    nota({ id: 16, numero: "001070", dataEmissao: "2026-10-28", cliente: "LIVRARIA PONTO FINAL", uf: "RJ", valor: 30, status: "cancelada", marcadores: [], integracoes: [], erro: false }),
    nota({ id: 17, numero: "000998", dataEmissao: "2026-10-15", cliente: "JESSICA POLI SUGIMOTO SHIRABE", uf: "SP", valor: 12, status: "cancelada", marcadores: [], integracoes: [], erro: false })
];

export function lerNotasFiscais() {
    if (sementeBloqueada(NOTAS_FISCAIS_KEY)) {
        return [];
    }
    try {
        const bruto = localStorage.getItem(NOTAS_FISCAIS_KEY);
        if (bruto) {
            const lista = JSON.parse(bruto);
            if (Array.isArray(lista) && lista.length) {
                return lista;
            }
        }
    } catch {
        /* ignore */
    }
    return NOTAS_FISCAIS_INICIAIS.map((item) => ({
        ...item,
        marcadores: [...(item.marcadores || [])],
        integracoes: [...(item.integracoes || [])]
    }));
}

export function gravarNotasFiscais(lista) {
    localStorage.setItem(NOTAS_FISCAIS_KEY, JSON.stringify(lista));
}

export function mesAtual() {
    const agora = new Date();
    return { mes: agora.getMonth(), ano: agora.getFullYear() };
}

export function proximoNumeroNf(lista) {
    const maior = lista.reduce((max, item) => Math.max(max, Number(item.numero) || 0), 0);
    return String(maior + 1).padStart(6, "0");
}

export function dentroDoMes(iso, periodo) {
    if (!periodo) {
        return true;
    }
    if (!iso) {
        return false;
    }
    const [ano, mes] = String(iso).slice(0, 10).split("-");
    return Number(ano) === periodo.ano && Number(mes) === periodo.mes + 1;
}
