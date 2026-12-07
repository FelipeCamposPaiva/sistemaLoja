import { resource } from "./api";

const contas = resource("/contas-receber");

export async function listarContasReceber(filtros = {}) {
    const params = {};
    if (filtros.desde) {
        params.desde = filtros.desde;
    }
    if (filtros.ate) {
        params.ate = filtros.ate;
    }
    if (filtros.status) {
        params.status = filtros.status;
    }
    if (filtros.limit != null) {
        params.limit = filtros.limit;
    }
    if (filtros.clienteId != null) {
        params.clienteId = filtros.clienteId;
    }
    if (filtros.clienteNome) {
        params.clienteNome = filtros.clienteNome;
    }
    const dados = await contas.list({ params });
    return Array.isArray(dados) ? dados : [];
}

export async function listarContasDoContato(clienteId, nome) {
    const dados = await contas.list({
        params: {
            clienteId,
            clienteNome: nome || undefined
        }
    });
    return Array.isArray(dados) ? dados : [];
}

export async function salvarContaReceber(conta) {
    return contas.create(conta);
}

export async function receberConta(id, valor) {
    const { default: api } = await import("./api");
    const { data } = await api.put(`/contas-receber/${id}/receber`, valor != null ? { valor } : {});
    return data;
}

export async function receberContasLote(ids) {
    const { default: api } = await import("./api");
    const { data } = await api.put("/contas-receber/receber-lote", ids);
    return {
        ok: Number(data?.ok || 0),
        erros: Number(data?.erros || 0),
        mensagens: data?.mensagens || []
    };
}

export async function excluirContaReceber(id) {
    await contas.remove(id);
}

export async function agruparParcelarReceber(pedido) {
    const { default: api } = await import("./api");
    const { data } = await api.post("/contas-receber/agrupar-parcelar", pedido);
    return data;
}

export async function boletoContaReceber(id) {
    const { default: api } = await import("./api");
    const { data } = await api.get(`/contas-receber/${id}/boleto`);
    return data;
}
