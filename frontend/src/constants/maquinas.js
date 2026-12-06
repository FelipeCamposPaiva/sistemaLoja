import { sementeBloqueada } from "./dadosApagados";

export const MAQUINAS_KEY = "erp-maquinas-v1";

export const GRUPOS_TIPO = [
    {
        grupo: "Impressão",
        itens: ["Impressora", "Impressora fotográfica", "Plotter", "Impressora 3D", "Impressora 3D FDM"]
    },
    {
        grupo: "Peças e suprimentos",
        itens: ["Peça de impressora", "Cabeça de impressão", "Sistema de tinta", "Cartucho / tanque", "Placa ou fonte", "Outra peça"]
    },
    {
        grupo: "Acabamento",
        itens: ["Laser", "Prensa", "Corte", "Plastificadora", "Encadernadora", "Dobradeira", "Laminadora"]
    },
    {
        grupo: "Apoio",
        itens: ["Scanner", "Computador / RIP", "Outro"]
    }
];

export const TIPOS_MAQUINA = GRUPOS_TIPO.flatMap((grupo) => grupo.itens);

export function perfilTipo(tipo) {
    const nome = String(tipo || "");
    if (/3d/i.test(nome) && /fdm|filamento/i.test(nome)) {
        return { consumo: true, peca: false, energia: true, unidade: "g", rotulo: "filamento", titulo: "Consumo de filamento" };
    }
    if (/3d/i.test(nome)) {
        return { consumo: true, peca: false, energia: true, unidade: "kg", rotulo: "resina", titulo: "Consumo de material (resina)" };
    }
    if (/^(impressora|plotter)/i.test(nome) || nome === "Sistema de tinta" || nome === "Cartucho / tanque") {
        return { consumo: true, peca: false, energia: true, unidade: "ml", rotulo: "tinta", titulo: "Consumo de tinta" };
    }
    if (/peça|peca|cabeça|cabeca|placa|outra peça/i.test(nome)) {
        return { consumo: false, peca: true, energia: false, unidade: "un", rotulo: "peça", titulo: "Peça de equipamento" };
    }
    return { consumo: false, peca: false, energia: true, unidade: "un", rotulo: "material", titulo: "Consumo" };
}

export const STATUS_MAQUINA = [
    { id: "operacao", label: "Em Operação" },
    { id: "manutencao", label: "Em Manutenção" },
    { id: "inativa", label: "Inativa" }
];

export const LOCAIS_MAQUINA = [
    "Produção (AL)",
    "Produção (STG)"
];

export const MAQUINAS_INICIAIS = [
    { id: 638291504, nome: "Impressora 3D de resina Creality HALOT-MAGE S 14K", detalhe: "Impressora 3D de resina", tipo: "Impressora 3D", modelo: "HALOT-MAGE S 14K", marca: "Creality", localizacao: "Produção (STG)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291505, nome: "Impressora fotográfica Epson EcoTank L1800", detalhe: "Impressora fotográfica tanque de tinta", tipo: "Impressora fotográfica", modelo: "L1800", marca: "Epson", localizacao: "Produção (AL)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291506, nome: "Impressora multifuncional Epson EcoTank L3150", detalhe: "Multifuncional tanque de tinta", tipo: "Impressora", modelo: "L3150", marca: "Epson", localizacao: "Produção (STG)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291507, nome: "Impressora multifuncional Epson WorkForce Pro WF-C5710", detalhe: "Multifuncional jato de tinta corporativa", tipo: "Impressora", modelo: "WF-C5710", marca: "Epson", localizacao: "Produção (AL)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291508, nome: "Guilhotina manual — corte informado de 300 mm", detalhe: "Guilhotina de papel", tipo: "Corte", modelo: "Capacidade informada: 15 folhas; base 255 × 295 mm", marca: "", localizacao: "Produção (AL)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291509, nome: "Plotter Epson SureColor T3170 com sistema bulk ink", detalhe: "Plotter de impressão de grande formato", tipo: "Plotter", modelo: "SureColor T3170", marca: "Epson", localizacao: "Produção (AL)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291510, nome: "Prensa térmica plana 38 × 38 cm", detalhe: "Prensa térmica", tipo: "Prensa", modelo: "Área/plato informado: 38 × 38 cm", marca: "", localizacao: "Produção (AL)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291511, nome: "Máquina de corte e gravação a laser SCULPFUN S30 Ultra 33W", detalhe: "Gravadora e cortadora a laser de diodo", tipo: "Laser", modelo: "S30 Ultra 33W", marca: "SCULPFUN", localizacao: "Produção (STG)", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291512, nome: "Impressora multifuncional Epson WorkForce Pro WF-C5810", detalhe: "Multifuncional jato de tinta corporativa", tipo: "Impressora", modelo: "WF-C5810", marca: "Epson", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291513, nome: "Impressora multifuncional Epson EcoTank L3150", detalhe: "Multifuncional tanque de tinta", tipo: "Impressora", modelo: "L3150", marca: "Epson", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291514, nome: "Impressora multifuncional Epson EcoTank L3150", detalhe: "Multifuncional tanque de tinta", tipo: "Impressora", modelo: "L3150", marca: "Epson", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291515, nome: "Impressora multifuncional Canon MegaTank G3110", detalhe: "Multifuncional tanque de tinta", tipo: "Impressora", modelo: "G3110", marca: "Canon", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291516, nome: "Impressora multifuncional Epson EcoTank L3250", detalhe: "Multifuncional tanque de tinta", tipo: "Impressora", modelo: "L3250", marca: "Epson", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291517, nome: "Plotter de recorte Silhouette Cameo 3", detalhe: "Plotter de recorte", tipo: "Corte", modelo: "Cameo 3", marca: "Silhouette", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291518, nome: "Cadastro sem nome", detalhe: "Registro 638291518 — identificar o equipamento", tipo: "Outro", modelo: "", marca: "", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291519, nome: "Cadastro sem nome", detalhe: "Registro 638291519 — identificar o equipamento", tipo: "Outro", modelo: "", marca: "", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null },
    { id: 638291520, nome: "Cadastro sem nome", detalhe: "Registro 638291520 — identificar o equipamento", tipo: "Outro", modelo: "", marca: "", localizacao: "", status: "inativa", proxManutencao: "", horasUso: null }
];

export function rotuloStatus(id) {
    return STATUS_MAQUINA.find((s) => s.id === id)?.label || "Em Operação";
}

const AMOSTRA_DEMO = new Set([
    "Epson WorkForce 5710",
    "Epson L3150",
    "Epson L1800",
    "Plotter T3150",
    "Creality MAGE S 14K",
    "Sonic Touch 33W",
    "Prensa Térmica",
    "Guilhotina"
]);

export function lerMaquinas() {
    if (sementeBloqueada(MAQUINAS_KEY)) {
        return [];
    }
    try {
        const bruto = JSON.parse(localStorage.getItem(MAQUINAS_KEY) || "null");
        const demo = Array.isArray(bruto) && bruto.length && bruto.every((m) => AMOSTRA_DEMO.has(m?.nome));
        if (Array.isArray(bruto) && bruto.length && !demo) {
            return bruto;
        }
    } catch {
        /* ignore */
    }
    return MAQUINAS_INICIAIS.map((m) => ({ ...m }));
}

export function gravarMaquinas(lista) {
    localStorage.setItem(MAQUINAS_KEY, JSON.stringify(lista));
    return lista;
}

export function upsertMaquina(lista, maquina) {
    const id = maquina.id || Math.max(0, ...lista.map((m) => Number(m.id) || 0)) + 1;
    const item = { ...maquina, id, horasUso: Number(maquina.horasUso || 0) };
    const idx = lista.findIndex((m) => String(m.id) === String(id));
    const nova = idx >= 0
        ? lista.map((m, i) => (i === idx ? { ...m, ...item } : m))
        : [item, ...lista];
    return { lista: gravarMaquinas(nova), item };
}

export function removerMaquina(lista, id) {
    return gravarMaquinas(lista.filter((m) => String(m.id) !== String(id)));
}
