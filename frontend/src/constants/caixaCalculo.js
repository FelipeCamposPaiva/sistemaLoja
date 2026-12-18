export function centavos(valor) {
    if (typeof valor === "number" && Number.isFinite(valor)) {
        return Math.round(Number((valor * 100).toFixed(6)));
    }
    const texto = String(valor ?? "").trim().replace("R$", "").replace(/\s/g, "");
    if (!texto) {
        return 0;
    }
    const normalizado = texto.includes(",")
        ? texto.replace(/\./g, "").replace(",", ".")
        : texto;
    const numero = Number(normalizado);
    if (!Number.isFinite(numero)) {
        return 0;
    }
    return Math.round(Number((numero * 100).toFixed(6)));
}

export function deCentavos(valor) {
    return (Number(valor) || 0) / 100;
}

export function moedaCaixa(valor) {
    return deCentavos(centavos(valor)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function valorCaixa(valor) {
    return deCentavos(centavos(valor)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function periodoCaixaLista(tipo, de, ate) {
    if (tipo === "30") {
        const hoje = isoLocal();
        return { de: somarDias(hoje, -30), ate: hoje };
    }
    if (tipo === "sem-comp") {
        return { de: "", ate: "" };
    }
    return periodoCaixa(tipo, de, ate);
}

export function diaAnterior(iso) {
    return iso ? somarDias(iso, -1) : "";
}

export function partesLancamento(item) {
    const bruto = String(item?.descricao || "").trim();
    const partes = bruto.split("|").map((parte) => parte.trim()).filter(Boolean);
    const historico = partes[0] || bruto;
    const cliente = String(item?.clienteNome || "").trim() || (partes.length > 1 ? partes[1] : "");
    return { historico, cliente };
}

export function isoLocal(data = new Date()) {
    const y = data.getFullYear();
    const m = String(data.getMonth() + 1).padStart(2, "0");
    const d = String(data.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function somarDias(iso, dias) {
    const data = new Date(`${iso}T12:00:00`);
    data.setDate(data.getDate() + dias);
    return isoLocal(data);
}

export function periodoCaixa(tipo, de, ate) {
    const hoje = isoLocal();
    if (tipo === "sem") {
        return { de: "", ate: "" };
    }
    if (tipo === "dia") {
        return { de: hoje, ate: hoje };
    }
    if (tipo === "semana") {
        const data = new Date(`${hoje}T12:00:00`);
        const dia = data.getDay();
        const inicio = somarDias(hoje, dia === 0 ? -6 : 1 - dia);
        return { de: inicio, ate: hoje };
    }
    if (tipo === "mes") {
        return { de: `${hoje.slice(0, 8)}01`, ate: hoje };
    }
    if (tipo === "intervalo") {
        return { de: de || hoje, ate: ate || hoje };
    }
    return { de: somarDias(hoje, -29), ate: hoje };
}

export function dataBr(valor) {
    const texto = String(valor || "");
    if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
        const [y, m, d] = texto.slice(0, 10).split("-");
        return `${d}/${m}/${y}`;
    }
    return texto || "—";
}

export function competenciaBr(valor) {
    const texto = String(valor || "");
    if (/^\d{4}-\d{2}/.test(texto)) {
        return `${texto.slice(5, 7)}/${texto.slice(0, 4)}`;
    }
    return texto || "—";
}
