import { sementeBloqueada } from "./dadosApagados";

export const SERVICOS_KEY = "erp-servicos-cadastro-v1";

export const UNIDADES_SERVICO = ["UN", "HR", "M2", "ML", "SV", "KG", "CX"];

const BASE = [
    { codigo: "SRV-001", descricao: "IMPRESSÃO DIGITAL A4", unidade: "UN", preco: 1.5 },
    { codigo: "SRV-002", descricao: "IMPRESSÃO DIGITAL A3", unidade: "UN", preco: 3 },
    { codigo: "SRV-003", descricao: "BANNER EM LONA", unidade: "M2", preco: 45 },
    { codigo: "SRV-004", descricao: "ADESIVO EM VINIL", unidade: "M2", preco: 55 },
    { codigo: "SRV-005", descricao: "PLASTIFICAÇÃO", unidade: "UN", preco: 4 },
    { codigo: "SRV-006", descricao: "ENCADERNAÇÃO ESPIRAL", unidade: "UN", preco: 12 },
    { codigo: "SRV-007", descricao: "CRIAÇÃO DE ARTE", unidade: "HR", preco: 80, listaServico: "17.06" },
    { codigo: "SRV-008", descricao: "PLOTAGEM E RECORTE", unidade: "ML", preco: 18 },
    { codigo: "SRV-009", descricao: "INSTALAÇÃO DE COMUNICAÇÃO VISUAL", unidade: "SV", preco: 150, status: "inativo" }
];

export function rotuloStatus(status) {
    if (status === "inativo") {
        return "Inativo";
    }
    if (status === "excluido") {
        return "Excluído";
    }
    return "Ativo";
}

export function moedaServico(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function servicosSemente() {
    return BASE.map((item, indice) => ({
        id: indice + 1,
        codigo: item.codigo,
        descricao: item.descricao,
        unidade: item.unidade,
        preco: item.preco,
        status: item.status || "ativo",
        excluido: false,
        listaServico: item.listaServico || "13.04",
        iss: item.iss ?? 5,
        cnae: item.cnae || "1813-0/01",
        nbs: item.nbs || "",
        observacoes: item.observacoes || "",
        criadoEm: new Date().toISOString()
    }));
}

export function listarServicosCadastro() {
    if (sementeBloqueada(SERVICOS_KEY)) {
        return [];
    }
    try {
        const bruto = JSON.parse(localStorage.getItem(SERVICOS_KEY) || "null");
        if (Array.isArray(bruto)) {
            return bruto;
        }
    } catch {
        /* seed */
    }
    const seed = servicosSemente();
    gravarServicosCadastro(seed);
    return seed;
}

export function gravarServicosCadastro(lista) {
    localStorage.setItem(SERVICOS_KEY, JSON.stringify(lista));
    return lista;
}

function codigoNovo(lista) {
    const nums = lista.map((item) => Number(String(item.codigo || "").replace(/\D/g, "")) || 0);
    const proximo = Math.max(0, ...nums) + 1;
    return `SRV-${String(proximo).padStart(3, "0")}`;
}

export function salvarServicoCadastro(servico) {
    const lista = listarServicosCadastro();
    const id = servico.id || Date.now();
    const preco = Number(String(servico.preco ?? 0).replace(",", "."));
    const iss = Number(String(servico.iss ?? 0).replace(",", "."));
    const item = {
        ...servico,
        id,
        codigo: String(servico.codigo || "").trim() || codigoNovo(lista),
        descricao: String(servico.descricao || "").trim(),
        unidade: servico.unidade || "UN",
        preco: Number.isFinite(preco) ? preco : 0,
        iss: Number.isFinite(iss) ? iss : 0,
        listaServico: String(servico.listaServico || "").trim(),
        cnae: String(servico.cnae || "").trim(),
        nbs: String(servico.nbs || "").trim(),
        observacoes: String(servico.observacoes || "").trim(),
        custo: Number.isFinite(Number(String(servico.custo ?? 0).replace(",", ".")))
            ? Number(String(servico.custo ?? 0).replace(",", "."))
            : 0,
        gerarOp: servico.gerarOp === "sim" ? "sim" : "nao",
        componentes: (Array.isArray(servico.componentes) ? servico.componentes : [])
            .filter((item) => String(item?.sku || "").trim())
            .map((item) => ({
                sku: String(item.sku || "").trim(),
                nome: String(item.nome || "").trim(),
                quantidade: Number(String(item.quantidade ?? 1).replace(",", ".")) || 1
            })),
        status: servico.status || "ativo",
        excluido: Boolean(servico.excluido),
        atualizadoEm: new Date().toISOString(),
        criadoEm: servico.criadoEm || new Date().toISOString()
    };
    const idx = lista.findIndex((atual) => String(atual.id) === String(id));
    const proxima = idx >= 0
        ? lista.map((atual, i) => (i === idx ? { ...atual, ...item } : atual))
        : [item, ...lista];
    gravarServicosCadastro(proxima);
    return item;
}

export function excluirServicoCadastro(id) {
    const lista = listarServicosCadastro().map((item) => (
        String(item.id) === String(id)
            ? { ...item, excluido: true, status: "excluido", atualizadoEm: new Date().toISOString() }
            : item
    ));
    gravarServicosCadastro(lista);
}

export function restaurarServicoCadastro(id) {
    const lista = listarServicosCadastro().map((item) => (
        String(item.id) === String(id)
            ? { ...item, excluido: false, status: "inativo", atualizadoEm: new Date().toISOString() }
            : item
    ));
    gravarServicosCadastro(lista);
}
