import { NOTAS_SERVICO_KEY } from "../constants/notasServico";

function lerLocal() {
    try {
        const bruto = localStorage.getItem(NOTAS_SERVICO_KEY);
        if (!bruto) return [];
        const lista = JSON.parse(bruto);
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

function gravarLocal(lista) {
    try {
        localStorage.setItem(NOTAS_SERVICO_KEY, JSON.stringify(lista));
    } catch {
        /* ignore */
    }
}

export async function listarNotasServico({ q = "", situacao = "", limit = 500 } = {}) {
    let itens = lerLocal();
    const termo = String(q || "").trim().toLowerCase();
    if (termo) {
        itens = itens.filter((n) =>
            [n.numero, n.numeroNfse, n.cliente, n.descricao, n.rps, String(n.valor)]
                .join(" ")
                .toLowerCase()
                .includes(termo)
        );
    }
    if (situacao && situacao !== "todas") {
        itens = itens.filter((n) => String(n.situacao || "").toUpperCase() === String(situacao).toUpperCase());
    }
    return { itens: itens.slice(0, limit), total: itens.length };
}

export async function criarNotaServico(payload) {
    const lista = lerLocal();
    const id = Date.now();
    const numero = payload.numero || String(lista.length + 1).padStart(4, "0");
    const item = {
        ...payload,
        id,
        numero,
        situacao: payload.situacao || "PENDENTE",
        criadoEm: new Date().toISOString()
    };
    lista.unshift(item);
    gravarLocal(lista);
    return item;
}

export async function atualizarNotaServico(id, payload) {
    const lista = lerLocal();
    const idx = lista.findIndex((n) => Number(n.id) === Number(id));
    if (idx < 0) throw new Error("Nota não encontrada");
    lista[idx] = { ...lista[idx], ...payload, id: lista[idx].id };
    gravarLocal(lista);
    return lista[idx];
}

export async function excluirNotaServico(id) {
    const lista = lerLocal().filter((n) => Number(n.id) !== Number(id));
    gravarLocal(lista);
    return { ok: true };
}
