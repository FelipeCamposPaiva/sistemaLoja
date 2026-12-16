import api from "./api";

export async function listarContratosServico({ q, situacao, limit = 200 } = {}) {
    const { data } = await api.get("/contratos-servico", {
        params: {
            q: q || undefined,
            situacao: situacao || undefined,
            limit
        }
    });
    return {
        total: Number(data?.total || 0),
        itens: Array.isArray(data?.itens) ? data.itens : []
    };
}

export async function criarContratoServico(payload) {
    const { data } = await api.post("/contratos-servico", payload);
    return data;
}

export async function atualizarContratoServico(id, payload) {
    const { data } = await api.put(`/contratos-servico/${id}`, payload);
    return data;
}
