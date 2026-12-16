import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { EMPRESA_CONTA } from "../../../constants/conta";
import {
    dataBr,
    moeda,
    nomesTecnicos,
    rotuloSituacao,
    totalItem,
    totalLiquido,
    totalServicos
} from "../../../constants/ordensServico";

export const NOME_PDF_OS = "ERP Tem de Tudo - Ordens de serviço";
export const NOME_PDF_OS_MULTIPLA = "ERP Tem de Tudo - Ordens de serviço multipla";

function numBr(valor, casas = 2) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: casas,
        maximumFractionDigits: casas
    });
}

function contatoDaOS(os, contatos = []) {
    if (os?.clienteId) {
        const porId = contatos.find((c) => String(c.id) === String(os.clienteId));
        if (porId) {
            return porId;
        }
    }
    const nome = String(os?.cliente || "").trim().toLowerCase();
    if (!nome) {
        return null;
    }
    return contatos.find((c) => String(c.nome || "").trim().toLowerCase() === nome) || null;
}

function enderecoContato(c) {
    if (!c) {
        return [];
    }
    const linhas = [];
    const rua = [c.endereco, c.numero ? `N° ${c.numero}` : "", c.bairro ? `Bairro: ${c.bairro}` : ""]
        .filter(Boolean)
        .join(". ");
    if (rua) {
        linhas.push(rua);
    }
    const cid = [c.cep, c.municipio || c.cidade, c.uf].filter(Boolean).join(" - ");
    if (cid) {
        linhas.push(cid.includes(c.cep) ? cid : [c.cep, `${c.municipio || c.cidade || ""}${c.uf ? `, ${c.uf}` : ""}`].filter(Boolean).join(" - "));
    }
    if (c.uf && !linhas.some((l) => l.includes(c.uf))) {
        linhas.push(c.uf);
    }
    return linhas;
}

function telefonesContato(c, os) {
    const linhas = [];
    if (c?.celular) {
        linhas.push(`Celular: ${c.celular}`);
    }
    if (c?.telefone) {
        linhas.push(`Fone: ${c.telefone}`);
    }
    if (!linhas.length && os?.telefone) {
        linhas.push(`Fone: ${os.telefone}`);
    }
    return linhas;
}

function cabecalhoEmpresa(doc, empresa) {
    const e = {
        razao: empresa?.razao || EMPRESA_CONTA.razao,
        cnpj: empresa?.cnpj || EMPRESA_CONTA.cnpj,
        site: empresa?.site || "www.temdetudovr.com.br",
        telefone: empresa?.telefone || EMPRESA_CONTA.telefone,
        endereco: empresa?.endereco || EMPRESA_CONTA.endereco,
        cidade: empresa?.cidade || EMPRESA_CONTA.cidade,
        cep: empresa?.cep || EMPRESA_CONTA.cep,
        ie: empresa?.ie || empresa?.inscricaoEstadual || "14.373.66-7"
    };
    let y = 14;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(20);
    doc.text(String(e.razao).toUpperCase(), 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(40);
    [e.cnpj, e.site, e.telefone, e.endereco, e.cidade, e.cep, e.ie]
        .filter(Boolean)
        .forEach((linhaTxt) => {
            doc.text(String(linhaTxt), 14, y);
            y += 4.2;
        });
    return y + 4;
}

function garantirEspaco(doc, y, precisa = 40) {
    if (y + precisa < 280) {
        return y;
    }
    doc.addPage();
    return 16;
}

/**
 * Desenha uma OS no formato Olist “multipla” (documento completo).
 * @returns {number} y final
 */
function desenharOsDocumento(doc, os, opts = {}) {
    const contatos = opts.contatos || [];
    const empresa = opts.empresa || EMPRESA_CONTA;
    const tecnico = Boolean(opts.tecnico);
    const contato = contatoDaOS(os, contatos);

    let y = cabecalhoEmpresa(doc, empresa);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(20);
    doc.text(`Ordem de serviço Nº ${os.numero || os.id}`, 14, y);
    y += 8;

    doc.setFontSize(10);
    doc.text("Cliente", 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(String(os.cliente || "—"), 14, y);
    y += 5;

    const docsCli = contato?.cpfCnpj || os.cpfCnpj;
    if (docsCli) {
        doc.text(String(docsCli), 14, y);
        y += 4.5;
    }
    enderecoContato(contato).forEach((ln) => {
        const parts = doc.splitTextToSize(ln, 180);
        doc.text(parts, 14, y);
        y += parts.length * 4.2;
    });
    if (contato?.uf && !enderecoContato(contato).length) {
        doc.text(String(contato.uf), 14, y);
        y += 4.5;
    }
    telefonesContato(contato, os).forEach((ln) => {
        doc.text(ln, 14, y);
        y += 4.5;
    });
    y += 3;

    const meta = [
        ["Número da OS", os.numero || os.id],
        ["Data", dataBr(os.dataAbertura) || "—"],
        ["Data de finalização", dataBr(os.dataConclusao) || ""],
        ["Hora de finalização", os.hora || ""]
    ];
    meta.forEach(([rotulo, valor]) => {
        if (rotulo.startsWith("Hora") && !valor) {
            return;
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(60);
        doc.text(rotulo, 14, y);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(20);
        doc.setFontSize(10);
        doc.text(String(valor ?? ""), 55, y);
        y += 5;
    });
    y += 2;

    if (os.descricao) {
        y = garantirEspaco(doc, y, 24);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text("Descrição do serviço", 14, y);
        y += 5;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        const desc = doc.splitTextToSize(String(os.descricao), 182);
        doc.text(desc, 14, y);
        y += desc.length * 4.2 + 4;
    }

    const itens = Array.isArray(os.itens) ? os.itens : [];
    if (itens.length) {
        y = garantirEspaco(doc, y, 30);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(20);
        doc.text("Serviços", 14, y);
        y += 2;
        autoTable(doc, {
            startY: y,
            head: [["Item", "Cód", "Qtd", "Preço un", "Desconto %", "Valor total"]],
            body: itens.map((item) => {
                const qtd = Number(String(item.quantidade ?? 1).replace(",", ".")) || 0;
                const preco = Number(String(item.preco ?? 0).replace(",", ".")) || 0;
                const desc = Number(String(item.desconto ?? 0).replace(",", ".")) || 0;
                return [
                    item.descricao || item.nome || "—",
                    item.codigo || item.sku || "",
                    numBr(qtd, 4),
                    numBr(preco, 5),
                    numBr(desc, 2),
                    moeda(totalItem(item))
                ];
            }),
            styles: { fontSize: 8, cellPadding: 1.6, textColor: 20 },
            headStyles: { fillColor: [245, 245, 245], textColor: 40, fontStyle: "bold" },
            columnStyles: {
                2: { halign: "right" },
                3: { halign: "right" },
                4: { halign: "right" },
                5: { halign: "right" }
            },
            margin: { left: 14, right: 14 }
        });
        y = (doc.lastAutoTable?.finalY || y) + 6;
    }

    const totalServ = totalServicos(itens);
    const totalOs = Number(os.valor || 0) || totalLiquido({ ...os, itens });
    const descontoOs = Math.max(0, totalServ - totalOs);

    y = garantirEspaco(doc, y, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(60);
    const temDesconto = descontoOs > 0;
    if (temDesconto) {
        doc.text("Total serviços", 14, y);
        doc.text("Desconto", 80, y);
        doc.text("Total ordem de serviço", 130, y);
        y += 5;
        doc.setFont("helvetica", "normal");
        doc.setTextColor(20);
        doc.setFontSize(11);
        doc.text(moeda(totalServ || totalOs), 14, y);
        doc.text(moeda(descontoOs), 80, y);
        doc.text(moeda(totalOs), 130, y);
    } else {
        doc.text("Total serviços", 14, y);
        doc.text("Total ordem de serviço", 110, y);
        y += 5;
        doc.setFont("helvetica", "normal");
        doc.setTextColor(20);
        doc.setFontSize(11);
        doc.text(moeda(totalServ || totalOs), 14, y);
        doc.text(moeda(totalOs), 110, y);
    }
    y += 10;

    if (!tecnico) {
        const parcelas = Array.isArray(os.parcelas) && os.parcelas.length
            ? os.parcelas
            : [{ dias: "0", data: os.dataAbertura, valor: totalOs, forma: os.formaPagamento }];
        y = garantirEspaco(doc, y, 28);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(20);
        doc.text("Pagamento", 14, y);
        y += 2;
        autoTable(doc, {
            startY: y,
            head: [["Dias", "Data vencimento", "Forma", "Valor", "Observação"]],
            body: parcelas.map((p) => [
                String(p.dias ?? "0"),
                dataBr(p.data) || dataBr(os.dataAbertura) || "",
                p.forma || os.formaPagamento || "",
                moeda(p.valor ?? 0),
                p.observacao || p.obs || ""
            ]),
            styles: { fontSize: 8, cellPadding: 1.6 },
            headStyles: { fillColor: [245, 245, 245], textColor: 40, fontStyle: "bold" },
            margin: { left: 14, right: 14 }
        });
        y = (doc.lastAutoTable?.finalY || y) + 8;

        if (os.vendedor) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(20);
            doc.text(`Vendedor: ${os.vendedor}`, 14, y);
            y += 7;
        }
    }

    const tecnicos = nomesTecnicos(os);
    if (tecnicos) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(`Técnico(s): ${tecnicos}`, 14, y);
        y += 7;
    }

    y = garantirEspaco(doc, y, 36);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Considerações finais", 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    if (os.consideracoes) {
        const cons = doc.splitTextToSize(String(os.consideracoes), 182);
        doc.text(cons, 14, y);
        y += cons.length * 4.2 + 4;
    } else {
        y += 2;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Observações do serviço", 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    if (os.observacoes) {
        const obs = doc.splitTextToSize(String(os.observacoes), 182);
        doc.text(obs, 14, y);
        y += obs.length * 4.2 + 8;
    } else {
        y += 6;
    }

    y = garantirEspaco(doc, y, 36);
    doc.setDrawColor(120);
    doc.line(14, y, 95, y);
    doc.line(110, y, 196, y);
    y += 5;
    doc.setFontSize(8);
    doc.setTextColor(80);
    doc.text("Assinatura do técnico", 14, y);
    doc.text("Assinatura do cliente", 110, y);
    return y + 10;
}

/**
 * Nome do arquivo espelho Olist: ordem_servico_{id}.pdf
 */
export function nomeArquivoPdfOS(os) {
    const id = os?.olistId || os?.id || os?.numero || "os";
    return `ordem_servico_${id}.pdf`;
}

/**
 * Gera e baixa o PDF de uma OS (layout Olist).
 */
export function baixarPdfOS(os, opts = {}) {
    const empresa = opts.empresa || EMPRESA_CONTA;
    const fileName = opts.fileName || nomeArquivoPdfOS(os);
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    doc.setProperties({
        title: NOME_PDF_OS,
        subject: `Ordem de serviço ${os.numero || os.id}`,
        author: empresa?.razao || empresa?.empresa || "Tem de Tudo",
        creator: "ERP Tem de Tudo"
    });
    desenharOsDocumento(doc, os, opts);
    doc.save(fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
}

/**
 * PDF em massa Olist: várias OS completas num único arquivo “… multipla.pdf”.
 */
export function baixarPdfMultiplaOS(ordens, opts = {}) {
    const lista = Array.isArray(ordens) ? ordens.filter(Boolean) : [];
    if (!lista.length) {
        return;
    }
    const empresa = opts.empresa || EMPRESA_CONTA;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    doc.setProperties({
        title: NOME_PDF_OS,
        subject: "Ordens de serviço (múltiplas)",
        author: empresa?.razao || empresa?.empresa || "Tem de Tudo",
        creator: "ERP Tem de Tudo"
    });
    lista.forEach((os, idx) => {
        if (idx > 0) {
            doc.addPage();
        }
        desenharOsDocumento(doc, os, opts);
    });
    const nome = opts.fileName || NOME_PDF_OS_MULTIPLA;
    doc.save(nome.endsWith(".pdf") ? nome : `${nome}.pdf`);
}

/**
 * PDF da listagem (toolbar “imprimir relatório”).
 */
export function baixarPdfListaOS(ordens, opts = {}) {
    const empresa = opts.empresa?.razao || opts.empresa || EMPRESA_CONTA.razao || "Tem de Tudo";
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    doc.setProperties({
        title: NOME_PDF_OS,
        subject: "Listagem de ordens de serviço",
        author: String(empresa),
        creator: "ERP Tem de Tudo"
    });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(String(empresa), 14, 16);
    doc.setFontSize(12);
    doc.text("Últimas ordens de serviço", 14, 24);
    autoTable(doc, {
        startY: 30,
        head: [["Número", "Data", "Prevista", "Conclusão", "Cliente", "Situação", "Total"]],
        body: (ordens || []).map((os) => [
            os.numero || os.id,
            dataBr(os.dataAbertura) || "",
            dataBr(os.dataPrevisao) || "",
            dataBr(os.dataConclusao) || "",
            os.cliente || "—",
            rotuloSituacao(os.status),
            moeda(os.valor)
        ]),
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [32, 32, 32], textColor: 255 },
        margin: { left: 14, right: 14 }
    });
    doc.save(`${NOME_PDF_OS}.pdf`);
}
