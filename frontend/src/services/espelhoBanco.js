import { API_URL } from "./api";

const IGNORAR = new Set([
    "erp-dados-apagados-v1",
    "erp-pedidos-venda-seeded",
    "erp-sessao-ok",
    "erp-menu-fixo",
    "erp-menu-ordem",
    "erp-agenda-config-v1",
    "erp-manut-nome",
    "erp-avisos-lidos",
    "erp-index-widgets",
    "erp-nf-estoque-modo-data",
    "erp-dash-expedicao",
    "erp-unidade-atual"
]);

let instalado = false;
let aplicandoRemoto = false;
let montado = false;
let timer = null;
const fila = new Map();

function deveEspelhar(chave) {
    if (!chave || typeof chave !== "string" || !chave.startsWith("erp-")) {
        return false;
    }
    if (chave.length > 80 || IGNORAR.has(chave) || chave.includes("coluna")) {
        return false;
    }
    return /^[A-Za-z0-9_.:-]+$/.test(chave);
}

function tokenAtual() {
    try {
        return localStorage.getItem("token") || "";
    } catch {
        return "";
    }
}

async function enviar(chave, payload) {
    const token = tokenAtual();
    if (!token || payload == null) {
        return "sem-token";
    }
    const resposta = await fetch(`${API_URL}/documentos/${encodeURIComponent(chave)}`, {
        method: "PUT",
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            "Content-Type": "text/plain;charset=UTF-8",
            "X-Silencioso": "1"
        },
        body: payload
    });
    if (resposta.status === 401 || resposta.status === 403) {
        return "auth";
    }
    return resposta.ok ? "ok" : "erro";
}

async function enviarFila() {
    timer = null;
    if (!fila.size || !tokenAtual()) {
        return;
    }
    const lote = [...fila.entries()];
    fila.clear();
    for (const [chave, payload] of lote) {
        try {
            const resultado = await enviar(chave, payload);
            if (resultado === "erro") {
                fila.set(chave, payload);
            }
        } catch {
            fila.set(chave, payload);
        }
    }
    if (fila.size && tokenAtual()) {
        timer = setTimeout(enviarFila, 8000);
    }
}

function agendar(chave, payload) {
    fila.set(chave, payload);
    if (timer) {
        clearTimeout(timer);
    }
    timer = setTimeout(enviarFila, 350);
}

export function instalarEspelhoBanco() {
    if (instalado || typeof localStorage === "undefined") {
        return;
    }
    instalado = true;
    const nativo = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (chave, valor) => {
        const texto = valor == null ? "" : String(valor);
        nativo(chave, texto);
        if (aplicandoRemoto || !deveEspelhar(chave)) {
            return;
        }
        agendar(chave, texto);
    };
}

export function marcarEspelhoMontado() {
    montado = true;
}

export async function puxarEspelhoBanco() {
    const token = tokenAtual();
    if (!token) {
        return false;
    }
    let lista = [];
    try {
        const resposta = await fetch(`${API_URL}/documentos`, {
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
                "X-Silencioso": "1"
            }
        });
        if (!resposta.ok) {
            return false;
        }
        lista = await resposta.json();
    } catch {
        return false;
    }
    if (!Array.isArray(lista)) {
        return false;
    }
    const remotas = new Set();
    let mudou = false;
    aplicandoRemoto = true;
    try {
        lista.forEach((doc) => {
            if (!doc?.chave || !deveEspelhar(doc.chave) || doc.payload == null) {
                return;
            }
            remotas.add(doc.chave);
            const atual = localStorage.getItem(doc.chave);
            if (atual !== doc.payload) {
                localStorage.setItem(doc.chave, doc.payload);
                mudou = true;
            }
        });
    } finally {
        aplicandoRemoto = false;
    }
    for (let i = 0; i < localStorage.length; i += 1) {
        const chave = localStorage.key(i);
        if (deveEspelhar(chave) && !remotas.has(chave)) {
            const valor = localStorage.getItem(chave);
            if (valor != null) {
                agendar(chave, valor);
            }
        }
    }
    if (fila.size) {
        await enviarFila();
    }
    if (mudou && montado) {
        window.location.reload();
    }
    return mudou;
}
