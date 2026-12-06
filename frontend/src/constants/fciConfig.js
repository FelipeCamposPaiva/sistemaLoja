const CHAVE_CONFIG = "erp-fci-config";

export function lerConfigFci() {
    try {
        const bruto = JSON.parse(localStorage.getItem(CHAVE_CONFIG) || "null");
        if (bruto && typeof bruto.vincularNota === "boolean") {
            return bruto;
        }
    } catch {
        /* padrão */
    }
    return { vincularNota: true };
}

export function gravarConfigFci(config) {
    localStorage.setItem(CHAVE_CONFIG, JSON.stringify(config));
}
