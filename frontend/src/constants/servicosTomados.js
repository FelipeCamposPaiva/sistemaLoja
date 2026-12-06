export const CHAVE_NOTAS = "erp-servicos-tomados";

export const SITUACOES = [
    { id: "pendente", nome: "Pendente" },
    { id: "lancada", nome: "Lançada" },
    { id: "cancelada", nome: "Cancelada" }
];

export const TIPOS_PESSOA_NOTA = [
    { id: "PJ", nome: "Jurídica" },
    { id: "PF", nome: "Física" },
    { id: "PFE", nome: "Estrangeira" },
    { id: "PJE", nome: "Jurídica estrangeira" }
];

export const NATUREZAS_CREDITO = [
    { id: "01", nome: "01 - Aquisição de bens para revenda" },
    { id: "02", nome: "02 - Aquisição de bens utilizados como insumo" },
    { id: "03", nome: "03 - Aquisição de serviços utilizados como insumo" },
    { id: "04", nome: "04 - Energia elétrica e térmica, inclusive sob a forma de vapor" },
    { id: "05", nome: "05 - Aluguéis de prédios" },
    { id: "06", nome: "06 - Aluguéis de máquinas e equipamentos" },
    { id: "07", nome: "07 - Armazenagem de mercadoria e frete na operação de venda" },
    { id: "08", nome: "08 - Contraprestações de arrendamento mercantil" },
    { id: "09", nome: "09 - Máquinas e equipamentos — crédito sobre depreciação" },
    { id: "10", nome: "10 - Máquinas e equipamentos — crédito sobre o valor de aquisição" },
    { id: "11", nome: "11 - Amortização e depreciação de edificações e benfeitorias" },
    { id: "12", nome: "12 - Devolução de vendas sujeitas à incidência não cumulativa" },
    { id: "13", nome: "13 - Outras operações com direito a crédito" },
    { id: "14", nome: "14 - Transporte de cargas — subcontratação" },
    { id: "15", nome: "15 - Atividade imobiliária — custo incorrido" },
    { id: "16", nome: "16 - Atividade imobiliária — custo orçado" },
    { id: "17", nome: "17 - Limpeza, conservação e manutenção" },
    { id: "18", nome: "18 - Estoque de abertura de bens" }
];

export const ORIGENS_CREDITO = [
    { id: "0", nome: "0 - Operação no mercado interno" },
    { id: "1", nome: "1 - Operação de importação" }
];

export const CST_PIS_COFINS = [
    { id: "50", nome: "50 - Crédito vinculado a receita tributada no mercado interno" },
    { id: "51", nome: "51 - Crédito vinculado a receita não tributada no mercado interno" },
    { id: "52", nome: "52 - Crédito vinculado a receita de exportação" },
    { id: "53", nome: "53 - Crédito vinculado a receitas tributadas e não tributadas" },
    { id: "54", nome: "54 - Crédito vinculado a receitas tributadas e de exportação" },
    { id: "55", nome: "55 - Crédito vinculado a receitas não tributadas e de exportação" },
    { id: "56", nome: "56 - Crédito vinculado a receitas tributadas, não tributadas e de exportação" },
    { id: "60", nome: "60 - Crédito presumido — receita tributada no mercado interno" },
    { id: "61", nome: "61 - Crédito presumido — receita não tributada no mercado interno" },
    { id: "62", nome: "62 - Crédito presumido — receita de exportação" },
    { id: "63", nome: "63 - Crédito presumido — receitas tributadas e não tributadas" },
    { id: "64", nome: "64 - Crédito presumido — receitas tributadas e de exportação" },
    { id: "65", nome: "65 - Crédito presumido — receitas não tributadas e de exportação" },
    { id: "66", nome: "66 - Crédito presumido — receitas tributadas, não tributadas e de exportação" },
    { id: "70", nome: "70 - Aquisição sem direito a crédito" },
    { id: "71", nome: "71 - Aquisição com isenção" },
    { id: "72", nome: "72 - Aquisição com suspensão" },
    { id: "73", nome: "73 - Aquisição a alíquota zero" },
    { id: "74", nome: "74 - Aquisição sem incidência da contribuição" },
    { id: "75", nome: "75 - Aquisição por substituição tributária" },
    { id: "98", nome: "98 - Outras operações de entrada" },
    { id: "99", nome: "99 - Outras operações" }
];

export const PERIODOS = [
    { id: "todos", nome: "Todos" },
    { id: "hoje", nome: "Hoje" },
    { id: "7", nome: "Últimos 7 dias" },
    { id: "30", nome: "Últimos 30 dias" },
    { id: "mes", nome: "Este mês" },
    { id: "ano", nome: "Este ano" },
    { id: "personalizado", nome: "Personalizado" }
];

export const CAMPOS_DATA = [
    { id: "emissao", nome: "data de emissão" },
    { id: "execucao", nome: "data de execução" }
];

export function dataHoje() {
    const hoje = new Date();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");
    return `${hoje.getFullYear()}-${mes}-${dia}`;
}

export function dataBr(iso) {
    const texto = String(iso || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
        return "—";
    }
    const [ano, mes, dia] = texto.split("-");
    return `${dia}/${mes}/${ano}`;
}

export function somarDias(iso, dias) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))
        ? new Date(`${String(iso).slice(0, 10)}T12:00:00`)
        : new Date();
    base.setDate(base.getDate() + Number(dias || 0));
    const mes = String(base.getMonth() + 1).padStart(2, "0");
    const dia = String(base.getDate()).padStart(2, "0");
    return `${base.getFullYear()}-${mes}-${dia}`;
}

export function parseMoeda(texto) {
    const bruto = String(texto ?? "").trim();
    if (!bruto) {
        return 0;
    }
    const limpo = bruto.replace(/[^\d,.-]/g, "");
    if (!limpo) {
        return 0;
    }
    const numero = limpo.includes(",")
        ? Number(limpo.replace(/\./g, "").replace(",", "."))
        : Number(limpo);
    return Number.isFinite(numero) ? numero : 0;
}

export function round2(valor) {
    return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

export function textoMoeda(valor) {
    return round2(valor).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

export function formularioVazio() {
    const hoje = dataHoje();
    return {
        numero: "",
        serie: "",
        situacao: "",
        dataEmissao: hoje,
        dataExecucao: hoje,
        contatoId: null,
        nome: "",
        tipoPessoa: "PJ",
        contribuinte: "0",
        cnpj: "",
        ie: "",
        cep: "",
        municipio: "",
        uf: "",
        endereco: "",
        bairro: "",
        numeroEndereco: "",
        complemento: "",
        fone: "",
        email: "",
        im: "",
        descricao: "",
        valor: "",
        naturezaCredito: "",
        origemCredito: "",
        baseIr: "",
        aliqIr: "",
        baseInss: "",
        aliqInss: "",
        baseIss: "",
        aliqIss: "",
        aliqPis: "",
        aliqCofins: "",
        aliqCsll: "",
        cstPis: "",
        basePisCred: "",
        aliqPisCred: "",
        cstCofins: "",
        baseCofinsCred: "",
        aliqCofinsCred: "",
        condicao: "",
        categoria: "",
        observacoes: "",
        marcadores: "",
        parcelas: []
    };
}

function imposto(baseTexto, aliqTexto, basePadrao) {
    const ativo = String(aliqTexto ?? "").trim() !== "";
    if (!ativo) {
        return { ativo: false, valor: 0 };
    }
    const base = String(baseTexto ?? "").trim() ? parseMoeda(baseTexto) : Number(basePadrao) || 0;
    return { ativo: true, valor: round2((base * parseMoeda(aliqTexto)) / 100) };
}

export function calcularImpostos(form) {
    const valor = parseMoeda(form?.valor);
    const ir = imposto(form?.baseIr, form?.aliqIr, valor);
    const inss = imposto(form?.baseInss, form?.aliqInss, valor);
    const iss = imposto(form?.baseIss, form?.aliqIss, valor);
    const pis = imposto("", form?.aliqPis, valor);
    const cofins = imposto("", form?.aliqCofins, valor);
    const csll = imposto("", form?.aliqCsll, valor);
    const pisCred = imposto(form?.basePisCred, form?.aliqPisCred, valor);
    const cofinsCred = imposto(form?.baseCofinsCred, form?.aliqCofinsCred, valor);
    const retido = round2(ir.valor + inss.valor + iss.valor + pis.valor + cofins.valor + csll.valor);
    return {
        valor,
        ir,
        inss,
        iss,
        pis,
        cofins,
        csll,
        pisCred,
        cofinsCred,
        total: valor,
        retido,
        liquido: round2(valor - retido)
    };
}

export function prazosDaCondicao(texto) {
    const bruto = String(texto || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!bruto) {
        return { erro: "Informe a condição. Exemplos: 30 60, 3x ou 15+2x." };
    }
    if (bruto === "0" || bruto === "a vista" || bruto === "à vista" || bruto === "avista") {
        return { prazos: [0] };
    }
    const composto = bruto.match(/^(\d+)\s*\+\s*(\d+)\s*x$/);
    if (composto) {
        const primeiro = Number(composto[1]);
        const extras = Number(composto[2]);
        if (extras < 1 || extras > 48) {
            return { erro: "Use de 1 a 48 parcelas." };
        }
        const prazos = [primeiro];
        for (let i = 1; i <= extras; i += 1) {
            prazos.push(primeiro + i * 30);
        }
        return { prazos };
    }
    const vezes = bruto.match(/^(\d+)\s*x$/);
    if (vezes) {
        const quantidade = Number(vezes[1]);
        if (quantidade < 1 || quantidade > 48) {
            return { erro: "Use de 1 a 48 parcelas." };
        }
        return { prazos: Array.from({ length: quantidade }, (_, indice) => (indice + 1) * 30) };
    }
    const partes = bruto.split(/[\s,;]+/).filter(Boolean);
    if (!partes.length || partes.some((parte) => !/^\d+$/.test(parte))) {
        return { erro: "Condição inválida. Exemplos: 30 60, 3x ou 15+2x." };
    }
    if (partes.length > 48) {
        return { erro: "Use no máximo 48 prazos." };
    }
    return { prazos: partes.map(Number) };
}

export function montarParcelas(condicao, liquido, dataBase) {
    const lido = prazosDaCondicao(condicao);
    if (lido.erro) {
        return lido;
    }
    const total = round2(liquido);
    if (total <= 0) {
        return { erro: "Informe o valor do serviço antes de gerar as parcelas." };
    }
    const quantidade = lido.prazos.length;
    const base = round2(total / quantidade);
    return {
        parcelas: lido.prazos.map((dias, indice) => {
            const valor = indice === quantidade - 1
                ? round2(total - base * (quantidade - 1))
                : base;
            return {
                numero: indice + 1,
                dias,
                vencimento: somarDias(dataBase, dias),
                valor: textoMoeda(valor)
            };
        })
    };
}

export function notaNoPeriodo(iso, periodo, de, ate) {
    if (!periodo || periodo === "todos") {
        return true;
    }
    const texto = String(iso || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
        return false;
    }
    const data = new Date(`${texto}T12:00:00`);
    const hoje = new Date();
    hoje.setHours(12, 0, 0, 0);
    if (periodo === "hoje") {
        return data.toDateString() === hoje.toDateString();
    }
    if (periodo === "7" || periodo === "30" || periodo === "90") {
        const limite = new Date(hoje);
        limite.setDate(limite.getDate() - Number(periodo));
        return data >= limite && data <= hoje;
    }
    if (periodo === "mes") {
        return data.getMonth() === hoje.getMonth() && data.getFullYear() === hoje.getFullYear();
    }
    if (periodo === "ano") {
        return data.getFullYear() === hoje.getFullYear();
    }
    if (periodo === "personalizado") {
        if (!de && !ate) {
            return true;
        }
        if (de && data < new Date(`${de}T12:00:00`)) {
            return false;
        }
        if (ate && data > new Date(`${ate}T12:00:00`)) {
            return false;
        }
        return true;
    }
    return true;
}

export function lerNotas() {
    try {
        const bruto = JSON.parse(localStorage.getItem(CHAVE_NOTAS) || "[]");
        return Array.isArray(bruto) ? bruto : [];
    } catch {
        return [];
    }
}

export function gravarNotas(lista) {
    localStorage.setItem(CHAVE_NOTAS, JSON.stringify(lista));
}

export function nomeSituacao(id) {
    return SITUACOES.find((item) => item.id === id)?.nome || "";
}
