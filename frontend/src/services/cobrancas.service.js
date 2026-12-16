import { COBRANCAS_KEY } from "../constants/cobrancas";

function lerLocal() {
    try {
        const bruto = localStorage.getItem(COBRANCAS_KEY);
        if (!bruto) return [];
        const lista = JSON.parse(bruto);
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

function gravarLocal(lista) {
    try {
        localStorage.setItem(COBRANCAS_KEY, JSON.stringify(lista));
    } catch {
        /* ignore */
    }
}

export async function listarCobrancas({ competencia = "", q = "", situacao = "", limit = 500 } = {}) {
    let itens = lerLocal();
    if (competencia) {
        itens = itens.filter((c) => String(c.competencia || "").startsWith(competencia));
    }
    const termo = String(q || "").trim().toLowerCase();
    if (termo) {
        itens = itens.filter((c) =>
            [c.cliente, c.contrato, String(c.valor), c.forma].join(" ").toLowerCase().includes(termo)
        );
    }
    if (situacao && situacao !== "todas") {
        itens = itens.filter((c) => String(c.situacao || "").toUpperCase() === String(situacao).toUpperCase());
    }
    return { itens: itens.slice(0, limit), total: itens.length };
}

export async function criarCobranca(payload) {
    const lista = lerLocal();
    const item = {
        ...payload,
        id: Date.now() + Math.floor(Math.random() * 1000),
        situacao: payload.situacao || "ABERTA",
        criadoEm: new Date().toISOString()
    };
    lista.unshift(item);
    gravarLocal(lista);
    return item;
}

export async function criarCobrancasLote(itens) {
    const lista = lerLocal();
    const novos = itens.map((payload, i) => ({
        ...payload,
        id: Date.now() + i,
        situacao: payload.situacao || "ABERTA",
        criadoEm: new Date().toISOString()
    }));
    gravarLocal([...novos, ...lista]);
    return { itens: novos, total: novos.length };
}

export async function atualizarCobranca(id, payload) {
    const lista = lerLocal();
    const idx = lista.findIndex((c) => Number(c.id) === Number(id));
    if (idx < 0) throw new Error("Cobrança não encontrada");
    lista[idx] = { ...lista[idx], ...payload, id: lista[idx].id };
    gravarLocal(lista);
    return lista[idx];
}

export async function excluirCobranca(id) {
    gravarLocal(lerLocal().filter((c) => Number(c.id) !== Number(id)));
    return { ok: true };
}

export async function excluirCobrancasCompetencia(competencia) {
    gravarLocal(lerLocal().filter((c) => !String(c.competencia || "").startsWith(competencia)));
    return { ok: true };
}
