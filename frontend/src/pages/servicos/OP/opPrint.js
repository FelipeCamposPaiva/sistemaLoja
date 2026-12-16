import { EMPRESA_CONTA } from "../../../constants/conta";
import { dataBrOp, qtdOp, situacaoOp } from "../../../constants/ordensProducao";

function esc(valor) {
    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function cabecalho() {
    return `
        <header class="op-print-empresa">
            <div class="op-print-marca">T</div>
            <div>
                <strong>${esc(EMPRESA_CONTA.razao)} - ${esc(EMPRESA_CONTA.telefone)}</strong>
                <span>${esc(EMPRESA_CONTA.endereco)}</span>
                <span>${esc(EMPRESA_CONTA.cep)} - ${esc(EMPRESA_CONTA.cidade)}</span>
                <span>CNPJ: ${esc(EMPRESA_CONTA.cnpj)} - IE: 14.373.80-7</span>
            </div>
        </header>
    `;
}

function linhasComposicao(ordem) {
    return (ordem.composicao || []).filter((linha) => linha.produto || linha.sku);
}

function linhasEtapas(ordem) {
    return (ordem.etapas || []).filter((linha) => linha.nome || linha.etapa || linha.inicio || linha.fim);
}

function totalLinha(linha, quantidadeOp) {
    const base = Number(String(linha.quantidade ?? "").replace(",", ".")) || 0;
    return base * (Number(quantidadeOp) || 0);
}

function quando(valor) {
    const texto = String(valor || "").replace(" ", "T");
    if (!texto) {
        return "";
    }
    const [data, hora] = texto.split("T");
    const br = dataBrOp(data);
    return hora ? `${br} ${hora.slice(0, 5)}` : br;
}

export function htmlListaOp(ordens, titulo) {
    const total = ordens.reduce((acc, item) => acc + (Number(item.quantidade) || 0), 0);
    const linhas = ordens.map((item) => `
        <tr>
            <td>${esc(item.numero || item.id)}</td>
            <td>${esc(item.pedido || "")}</td>
            <td>${esc(dataBrOp(item.data))}</td>
            <td>${esc(dataBrOp(item.dataPrevista))}</td>
            <td>${esc(item.produto)}</td>
            <td>${esc(situacaoOp(item.status).formulario === "pendente" ? "Pendente" : situacaoOp(item.status).label)}</td>
            <td class="num">${esc(qtdOp(item.quantidade))}</td>
        </tr>
    `).join("");
    return `
        ${cabecalho()}
        <h1>${esc(titulo)}</h1>
        <table>
            <thead>
                <tr>
                    <th>Nº da OP</th><th>Pedidos</th><th>Data Início</th><th>Data Prevista</th>
                    <th>Produto</th><th>Situação</th><th>Quantidade</th>
                </tr>
            </thead>
            <tbody>${linhas}</tbody>
        </table>
        <p class="total">Quantidade total <strong>${esc(qtdOp(total))}</strong></p>
    `;
}

export function htmlDetalheOp(ordem) {
    const composicao = linhasComposicao(ordem).map((linha) => `
        <tr>
            <td>${esc(linha.produto)}</td>
            <td>${esc(linha.sku || "")}</td>
            <td>${esc(qtdOp(linha.quantidade))} ${esc(linha.unidade || "")}</td>
            <td>${esc(qtdOp(totalLinha(linha, ordem.quantidade)))} ${esc(linha.unidade || "")}</td>
        </tr>
    `).join("");
    const etapas = linhasEtapas(ordem).map((linha) => `
        <tr>
            <td>${esc(linha.nome || linha.etapa || "")}</td>
            <td>${esc(quando(linha.inicio))}</td>
            <td>${esc(quando(linha.fim))}</td>
            <td>${esc(situacaoOp(linha.situacao).formulario === "pendente" ? "Pendente" : situacaoOp(linha.situacao).formulario)}</td>
        </tr>
    `).join("");
    return `
        ${cabecalho()}
        <h1>Ordem de Produção Nº ${esc(ordem.numero || ordem.id)}</h1>
        <table class="meta">
            <tr><th>Produto</th><td colspan="3">${esc(ordem.produto)}</td><th>Data início</th><td>${esc(dataBrOp(ordem.data))}</td></tr>
            <tr><th>Código (SKU)</th><td>${esc(ordem.sku || "")}</td><th>Quantidade</th><td>${esc(qtdOp(ordem.quantidade))}</td><th>Data prevista</th><td>${esc(dataBrOp(ordem.dataPrevista))}</td></tr>
        </table>
        <h2>Composição</h2>
        <table>
            <thead><tr><th>Produto</th><th>Código (SKU)</th><th>Quantidade estrutura</th><th>Quantidade Total</th></tr></thead>
            <tbody>${composicao || `<tr><td colspan="4">Sem composição.</td></tr>`}</tbody>
        </table>
        <h2>Etapas</h2>
        <table>
            <thead><tr><th>Etapa</th><th>Data início</th><th>Data Fim</th><th>Situação</th></tr></thead>
            <tbody>${etapas || `<tr><td colspan="4">Sem etapas.</td></tr>`}</tbody>
        </table>
        ${ordem.observacao ? `<p>${esc(ordem.observacao)}</p>` : ""}
    `;
}

export function htmlEstruturaOp(ordem) {
    const linhas = linhasComposicao(ordem).map((linha) => `
        <tr>
            <td>${esc(linha.produto)}</td>
            <td>${esc(linha.sku || "")}</td>
            <td>${esc(linha.unidade || "")}</td>
            <td class="num">${esc(qtdOp(linha.quantidade))}</td>
            <td class="num">${esc(qtdOp(totalLinha(linha, ordem.quantidade)))}</td>
        </tr>
    `).join("");
    return `
        ${cabecalho()}
        <h1>Ordem de Produção Nº ${esc(ordem.numero || ordem.id)} - Estrutura do Produto</h1>
        <table class="meta">
            <tr><th>Código (SKU)</th><td>${esc(ordem.sku || "")}</td><th>Produto</th><td>${esc(ordem.produto)}</td></tr>
        </table>
        <table>
            <thead><tr><th>Produto</th><th>Código (SKU)</th><th>Unidade</th><th>Quantidade</th><th>Quantidade Total</th></tr></thead>
            <tbody>${linhas || `<tr><td colspan="5">Sem estrutura.</td></tr>`}</tbody>
        </table>
    `;
}

export function htmlNecessidadeOp(ordens, saldos) {
    return ordens.map((ordem) => {
        const linhas = linhasComposicao(ordem).map((linha) => {
            const chave = String(linha.sku || linha.produto || "");
            const saldo = saldos[chave];
            return `
                <tr>
                    <td>${esc(linha.produto)}</td>
                    <td>${esc(linha.sku || "")}</td>
                    <td>${esc(linha.unidade || "")}</td>
                    <td class="num">${esc(qtdOp(totalLinha(linha, ordem.quantidade)))}</td>
                    <td class="num">${saldo == null ? "" : esc(qtdOp(saldo))}</td>
                    <td>${esc(linha.localizacao || "")}</td>
                </tr>
            `;
        }).join("");
        return `
            ${cabecalho()}
            <h1>Necessidade de materiais Nº ${esc(ordem.numero || ordem.id)}</h1>
            <table class="meta">
                <tr><th>Código (SKU)</th><td>${esc(ordem.sku || "")}</td><th>Produto</th><td>${esc(ordem.produto)}</td></tr>
            </table>
            <h2>Matérias-primas</h2>
            <table>
                <thead><tr><th>Produto</th><th>Código (SKU)</th><th>Unidade</th><th>Quantidade</th><th>Estoque Atual</th><th>Localização</th></tr></thead>
                <tbody>${linhas || `<tr><td colspan="6">Sem matérias-primas.</td></tr>`}</tbody>
            </table>
        `;
    }).join("<hr />");
}

export function htmlEtiquetasOp(itens, ignorar) {
    const etiquetas = [];
    itens.forEach((item) => {
        const qtd = Math.max(0, Math.round(Number(item.quantidade) || 0));
        for (let i = 0; i < qtd; i += 1) {
            etiquetas.push(`
                <div class="op-etiqueta">
                    <strong>${esc(item.produto)}</strong>
                    <span>${esc(item.sku || "")}</span>
                    <span>OP ${esc(item.numero || "")}</span>
                </div>
            `);
        }
    });
    const vazias = Array.from({ length: Math.max(0, Number(ignorar) || 0) }, () => `<div class="op-etiqueta is-vazia"></div>`);
    return `<div class="op-etiquetas">${vazias.join("")}${etiquetas.join("")}</div>`;
}
