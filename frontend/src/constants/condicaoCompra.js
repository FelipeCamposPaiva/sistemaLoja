import { listarContasDoContato } from "../services/contaReceber.service";
import { formaPagamentoPedido } from "./pedidosVenda";
import { listarPedidosDoContato, listarPedidosVenda } from "../services/pedidoVenda.service";

function moda(valores) {
    const contagem = new Map();
    valores.forEach((valor) => {
        const chave = String(valor || "").trim();
        if (!chave) {
            return;
        }
        contagem.set(chave, (contagem.get(chave) || 0) + 1);
    });
    let melhor = "";
    let vezes = 0;
    contagem.forEach((quantidade, chave) => {
        if (quantidade > vezes) {
            melhor = chave;
            vezes = quantidade;
        }
    });
    return melhor;
}

function parcelasDaDescricao(descricao) {
    const parcela = String(descricao || "").match(/parcela\s+\d+\s*\/\s*(\d+)/i);
    if (parcela) {
        return Number(parcela[1]);
    }
    const vezes = String(descricao || "").match(/(\d+)\s*x\b/i);
    return vezes ? Number(vezes[1]) : 0;
}

export function textoCondicaoCompra(pedidos, contas) {
    const forma = moda((pedidos || []).map((pedido) => formaPagamentoPedido(pedido)));
    const vistos = new Set();
    const quantidades = [];
    (contas || []).forEach((conta) => {
        const total = Number(conta?.parcelas) || parcelasDaDescricao(conta?.descricao);
        if (!total || total < 1) {
            return;
        }
        const chave = String(conta.grupoId || conta.grupo_id || `${conta.descricao || ""}|${total}`);
        if (vistos.has(chave)) {
            return;
        }
        vistos.add(chave);
        quantidades.push(String(total));
    });
    const parcelas = moda(quantidades);
    if (forma && parcelas) {
        return `${forma} · ${parcelas}x`;
    }
    return forma || (parcelas ? `${parcelas}x` : "");
}

export async function sugerirCondicaoCompra(contatoId, nome) {
    if (!contatoId) {
        return "";
    }
    const [resumo, contas] = await Promise.all([
        listarPedidosDoContato(contatoId, nome).catch(() => []),
        listarContasDoContato(contatoId, nome).catch(() => [])
    ]);
    let pedidos = resumo;
    if (!pedidos.some((pedido) => formaPagamentoPedido(pedido))) {
        const todos = await listarPedidosVenda().catch(() => []);
        const id = String(contatoId);
        const alvo = String(nome || "").trim().toLowerCase();
        const doContato = todos.filter((pedido) => (
            String(pedido.clienteId || "") === id
            || (alvo && String(pedido.cliente || "").trim().toLowerCase() === alvo)
        ));
        if (doContato.length) {
            pedidos = doContato;
        }
    }
    return textoCondicaoCompra(pedidos, contas);
}
