import api from "./api";

export async function listarNotasFiscais({ ano, mes, q, status, modelo, limit = 2000, offset = 0 } = {}) {
    const { data } = await api.get("/notas-fiscais", {
        params: {
            ano: ano || undefined,
            mes: mes || undefined,
            q: q || undefined,
            status: status && status !== "todas" ? status : undefined,
            modelo: modelo || undefined,
            limit,
            offset
        }
    });
    return {
        total: Number(data?.total || 0),
        limit: Number(data?.limit || limit),
        modelo: data?.modelo || modelo || null,
        ultimo: data?.ultimo || null,
        itens: Array.isArray(data?.itens) ? data.itens : []
    };
}

export async function detalharNotaFiscal(id) {
    const { data } = await api.get(`/notas-fiscais/${id}`);
    return data;
}

/** Emite NF-e em homologação a partir do pedido (PDV/venda). */
export async function emitirNfeHomologPedido(pedidoId) {
    const { data } = await api.post(`/fiscal/nfe/homologacao/pedido/${pedidoId}`);
    return data;
}

/** Emite NFC-e (mod. 65) em homologação a partir do pedido — QR 3.0. */
export async function emitirNfceHomologPedido(pedidoId) {
    const { data } = await api.post(`/fiscal/nfe/homologacao/nfce/pedido/${pedidoId}`);
    return data;
}
