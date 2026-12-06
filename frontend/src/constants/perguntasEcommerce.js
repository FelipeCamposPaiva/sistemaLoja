import { sementeBloqueada } from "./dadosApagados";

export const PERGUNTAS_KEY = "erp-crm-perguntas-v1";

function hojeAs(h, m) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
}

export const PERGUNTAS_PADRAO = [
    {
        id: "pq-1",
        canal: "Mercado Livre",
        cliente: "Ana Beatriz Souza",
        iniciais: "AB",
        produto: "Caderno universitário 96 folhas",
        sku: "CAD-96",
        pergunta: "Tem esse caderno na cor rosa?",
        resposta: "",
        status: "aberta",
        em: hojeAs(14, 5)
    },
    {
        id: "pq-2",
        canal: "Shopee",
        cliente: "João Pedro Alves",
        iniciais: "JA",
        produto: "Caneca personalizada",
        sku: "CAN-01",
        pergunta: "Vocês fazem com a foto que eu enviar?",
        resposta: "",
        status: "aberta",
        em: hojeAs(13, 40)
    },
    {
        id: "pq-3",
        canal: "Loja virtual",
        cliente: "Escola Horizonte",
        iniciais: "EH",
        produto: "Cartão de visita 4x4",
        sku: "CV-1000",
        pergunta: "Qual o prazo para 1000 unidades com verniz local?",
        resposta: "O prazo é de 3 dias úteis depois da arte aprovada.",
        status: "respondida",
        em: hojeAs(11, 20)
    },
    {
        id: "pq-4",
        canal: "Mercado Livre",
        cliente: "Papelaria Central",
        iniciais: "PC",
        produto: "Banner lona 3x1,20",
        sku: "BAN-31",
        pergunta: "O banner já vai com ilhós?",
        resposta: "",
        status: "aberta",
        em: hojeAs(10, 15)
    },
    {
        id: "pq-5",
        canal: "Loja virtual",
        cliente: "Luciana Campos",
        iniciais: "LC",
        produto: "Kit festa personalizado",
        sku: "KIT-F",
        pergunta: "Entregam em Volta Redonda até sábado?",
        resposta: "Entregamos sim, para pedidos feitos até quinta às 16h.",
        status: "respondida",
        em: hojeAs(9, 5)
    }
];

export function lerPerguntas() {
    if (sementeBloqueada(PERGUNTAS_KEY)) {
        return [];
    }
    try {
        const bruto = JSON.parse(localStorage.getItem(PERGUNTAS_KEY) || "null");
        if (Array.isArray(bruto) && bruto.length) {
            return bruto;
        }
    } catch {
        /* ignore */
    }
    const seed = PERGUNTAS_PADRAO.map((item) => ({ ...item }));
    gravarPerguntas(seed);
    return seed;
}

export function gravarPerguntas(lista) {
    localStorage.setItem(PERGUNTAS_KEY, JSON.stringify(lista));
}
