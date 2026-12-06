export const FLAG_DADOS_APAGADOS = "erp-dados-apagados-v1";

const PRESERVAR = [
    "token",
    "usuario",
    "usuarioLogin",
    "theme",
    "sidebar",
    "menu",
    "auth",
    "app",
    "notifications",
    "erp-sessao-ok",
    "erp-menu-fixo",
    "erp-menu-ordem",
    "erp-agenda-config-v1"
];

export function dadosForamApagados() {
    try {
        return localStorage.getItem(FLAG_DADOS_APAGADOS) === "1";
    } catch {
        return false;
    }
}

export function sementeBloqueada(chave) {
    if (!dadosForamApagados()) {
        return false;
    }
    try {
        const bruto = JSON.parse(localStorage.getItem(chave) || "null");
        if (Array.isArray(bruto) && bruto.length > 0) {
            return false;
        }
        if (bruto && typeof bruto === "object" && !Array.isArray(bruto) && Object.keys(bruto).length > 0) {
            return false;
        }
    } catch {
        /* trata como vazio */
    }
    return true;
}

export function apagarCadastrosLocais() {
    const salvos = {};
    PRESERVAR.forEach((chave) => {
        try {
            const valor = localStorage.getItem(chave);
            if (valor != null) {
                salvos[chave] = valor;
            }
        } catch {
            /* ignore */
        }
    });
    localStorage.clear();
    Object.entries(salvos).forEach(([chave, valor]) => localStorage.setItem(chave, valor));
    localStorage.setItem(FLAG_DADOS_APAGADOS, "1");
    localStorage.setItem("erp-pedidos-venda-seeded", "1");
}

export async function sincronizarDadosApagados() {
    if (dadosForamApagados()) {
        return false;
    }
    let token = "";
    try {
        token = localStorage.getItem("token") || "";
    } catch {
        return false;
    }
    if (!token) {
        return false;
    }
    try {
        const { API_URL } = await import("../services/api");
        const resposta = await fetch(`${API_URL}/sistema/estado`, {
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`
            }
        });
        if (!resposta.ok) {
            return false;
        }
        const dados = await resposta.json();
        if (!dados?.dadosApagados) {
            return false;
        }
        apagarCadastrosLocais();
        return true;
    } catch {
        return false;
    }
}
