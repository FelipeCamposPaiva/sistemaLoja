import api, { resource } from "./api";

const caixa = resource("/caixa");

export async function listarCaixa(filtros = {}) {
    const { data } = await api.get("/caixa", { params: filtros });
    return Array.isArray(data) ? data : [];
}

/** Movimentos do dia (YYYY-MM-DD). Evita puxar o histórico inteiro. */
export async function listarCaixaDia(data) {
    return listarCaixa(data ? { data } : {});
}

export async function buscarMovimento(id) {
    const { data } = await api.get(`/caixa/${id}`);
    return data;
}

export async function resumoCaixa(filtros = {}) {
    const { data } = await api.get("/caixa/resumo", { params: filtros });
    return data || {};
}

export async function listarContasCaixa() {
    const { data } = await api.get("/caixa/contas");
    return Array.isArray(data) ? data : ["Caixa"];
}

export async function listarSaldosContasCaixa() {
    const { data } = await api.get("/caixa/saldos");
    return Array.isArray(data) ? data : [];
}

export async function salvarMovimento(movimento) {
    return caixa.create(movimento);
}

export async function atualizarMovimento(id, movimento) {
    return caixa.update(id, movimento);
}

export async function excluirMovimento(id) {
    await caixa.remove(id);
}

export async function transferirCaixa(payload) {
    const { data } = await api.post("/caixa/transferir", payload);
    return data;
}

export async function importarCaixa(linhas) {
    const { data } = await api.post("/caixa/importar", linhas);
    return data;
}

export async function buscarFechamentoCaixa() {
    const { data } = await api.get("/caixa/fechamento");
    return data || {};
}

export async function salvarFechamentoCaixa(dataFechamento) {
    const { data } = await api.put("/caixa/fechamento", { data: dataFechamento });
    return data;
}

export async function listarBloqueiosCaixa() {
    const { data } = await api.get("/caixa/bloqueios");
    return Array.isArray(data) ? data : [];
}

export async function registrarVendaCaixa({ valor, descricao, referenciaId }) {
    return salvarMovimento({
        tipo: "ENTRADA",
        origem: "PDV",
        valor,
        descricao,
        referenciaId: referenciaId || null,
        conta: "Caixa"
    });
}

export async function registrarOsCaixa({ valor, descricao, referenciaId }) {
    return salvarMovimento({
        tipo: "ENTRADA",
        origem: "OS",
        valor,
        descricao,
        referenciaId: referenciaId || null,
        conta: "Caixa"
    });
}
