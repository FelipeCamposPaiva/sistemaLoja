import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
    CalendarDays,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleX,
    ClipboardList,
    Copy,
    Factory,
    Mail,
    Pencil,
    Tag,
    Undo2,
    Columns3,
    CreditCard,
    Download,
    FileSpreadsheet,
    FileText,
    Filter,
    Info,
    Share2,
    MapPin,
    MoreHorizontal,
    MoreVertical,
    Package,
    Printer,
    RefreshCw,
    ScanLine,
    Search,
    ShoppingCart,
    SlidersHorizontal,
    Store,
    Trash2,
    Upload,
    UserRound,
    Warehouse,
    X
} from "lucide-react";

import {
    ABAS_EXPEDICAO,
    ABAS_PEDIDO,
    ABAS_PEDIDO_MAIS,
    ABAS_SEPARACAO,
    COLUNAS_PEDIDO,
    COLUNAS_PEDIDO_PADRAO,
    ORIGENS_PEDIDO,
    STATUS_PEDIDO_VENDA,
    abaSituacaoPedido,
    corSituacaoPedido,
    dataPedidoBr,
    formaPagamentoPedido,
    moedaPedido,
    notaFiscalPedido,
    passaAbaPedido,
    rotuloStatusPedido
} from "../../constants/pedidosVenda";
import { CONTRIBUINTES, ehPessoaFisica, usaCnpj } from "../../constants/contatos";
import { ehDevolucao } from "../../constants/devolucoes";
import { MESES, isoDate, osVazia } from "../../constants/ordensServico";
import ROTAS, { rotaContato } from "../../constants/rotas";
import EquipeVenda from "../../components/EquipeVenda";
import { registrarComissaoVenda } from "../../constants/comissoes";
import { rotuloNatureza, sugerirNatureza } from "../../constants/naturezasOperacao";
import { linhaVendedor, nomesEquipe, PCT_COMISSAO_PADRAO } from "../../constants/vendaVendedores";
import { listarClientes } from "../../services/clientes.service";
import { listarContasDoContato } from "../../services/contaReceber.service";
import { listarNaturezasOperacao } from "../../services/naturezaOperacao.service";
import { salvarOS } from "../../services/os.service";
import { rotaOrdemDoPedido } from "../../services/producao.service";
import { listarProdutos } from "../../services/produto.service";
import { ouvirPrecos } from "../../constants/precoPromocional";
import ImportadorMassa from "../cadastros/ImportadorMassa";
import {
    buscarPedidosPorNumero,
    carregarPainelVendasContato,
    excluirPedidoVenda,
    lancarEstoquePedido,
    lancarEstoquePedidos,
    lancarContasPedido,
    receberPedido,
    financeiroPedido,
    estornarContasPedido,
    estornarEstoquePedido,
    cancelarPedidoVenda,
    listarPedidosDoContato,
    listarPedidosVenda,
    marcarFlagsPedido,
    salvarPedidoVenda,
    atualizarPedidoVenda,
    importarPedidosLote
} from "../../services/pedidoVenda.service";
import {
    exportarPlanilhaPedidos,
    lerArquivoPedido,
    lerPlanilhaPedidos,
    mesclarLeiturasPedidos
} from "../../services/pedidoVendaImport.service";
import { DEPOSITOS } from "../../services/estoqueLocais";
import { centavos, parcelasCentavos } from "../../constants/vendaCalculo";
import { emitirNfeHomologPedido, emitirNfceHomologPedido } from "../../services/notasFiscais.service";
import PedidoVendaForm from "./PedidoVendaForm";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/produtos.css";
import "../../styles/pages/os.css";
import "../../styles/pages/pedidos-venda.css";

const COLUNAS_KEY = "erp-pv-colunas-v4";
const HOJE = new Date();
const POR_PAGINA = 50;
const FORMAS_PAGAMENTO = ["Dinheiro", "PIX", "Cartão de débito", "Cartão de crédito", "Transferência", "Boleto", "Cheque", "Crediário"];
const ORDEM_CHIPS = ["todas", "em-aberto", "aprovado", "preparando", "faturado", "pronto", "enviado", "entregue", "nao-entregue", "cancelado", "dados-incompletos"];

function tituloAba(label) {
    const texto = String(label || "");
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function janelaPaginas(atual, total) {
    if (total <= 6) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (atual <= 3) {
        return [1, 2, 3, 4, 5, "…", total];
    }
    if (atual >= total - 2) {
        return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
    }
    return [1, "…", atual - 1, atual, atual + 1, "…", total];
}

const VISTAS = {
    pedidos: {
        titulo: "Pedidos de venda",
        crumb: "pedidos de venda",
        abas: ABAS_PEDIDO,
        extra: ABAS_PEDIDO_MAIS,
        abaPadrao: "todas"
    },
    separacao: {
        titulo: "Separação",
        crumb: "separação",
        abas: ABAS_SEPARACAO,
        abaPadrao: "sep-pendente"
    },
    expedicao: {
        titulo: "Expedição",
        crumb: "expedição",
        abas: ABAS_EXPEDICAO,
        abaPadrao: "exp-pendente"
    }
};

function periodoPadrao() {
    const fim = new Date(HOJE);
    const inicio = new Date(HOJE);
    inicio.setDate(inicio.getDate() - 29);
    return {
        modo: "intervalo",
        campo: "venda",
        mes: HOJE.getMonth(),
        ano: HOJE.getFullYear(),
        dia: isoDate(HOJE),
        de: isoDate(inicio),
        ate: isoDate(fim)
    };
}

function periodoUltimos30(periodo) {
    const padrao = periodoPadrao();
    return periodo?.modo === "intervalo" && periodo.de === padrao.de && periodo.ate === padrao.ate;
}

function dataCampoPedido(pedido, campo) {
    if (campo === "faturamento" && (pedido.status === "FATURADO" || pedido.status === "ENTREGUE")) {
        return pedido.data;
    }
    return pedido.data;
}

function passaPeriodo(pedido, periodo) {
    if (periodo.modo === "nenhum") {
        return true;
    }
    const iso = isoDate(dataCampoPedido(pedido, periodo.campo));
    if (!iso) {
        return false;
    }
    if (periodo.modo === "mes") {
        const d = new Date(`${iso}T12:00:00`);
        return d.getMonth() === periodo.mes && d.getFullYear() === periodo.ano;
    }
    if (periodo.modo === "dia") {
        return iso === periodo.dia;
    }
    if (periodo.modo === "intervalo") {
        return iso >= periodo.de && iso <= periodo.ate;
    }
    return true;
}

function rotuloPeriodo(periodo) {
    if (periodo.modo === "nenhum") {
        return "por período";
    }
    if (periodo.modo === "dia") {
        const [y, m, d] = (periodo.dia || "").split("-");
        return d && m && y ? `${d}/${m}/${y}` : "do dia";
    }
    if (periodo.modo === "intervalo") {
        return periodoUltimos30(periodo) ? "Últimos 30 dias" : "intervalo";
    }
    return MESES[periodo.mes] || "mês";
}

function mudarMes(periodo, delta) {
    const d = new Date(periodo.ano, periodo.mes + delta, 1);
    return { ...periodo, mes: d.getMonth(), ano: d.getFullYear() };
}

function periodoParaRascunho(periodo) {
    if (periodo.modo === "mes") {
        const inicio = new Date(periodo.ano, periodo.mes, 1);
        const fim = new Date(periodo.ano, periodo.mes + 1, 0);
        return { ...periodo, de: isoDate(inicio), ate: isoDate(fim) };
    }
    if (periodo.modo === "dia") {
        return { ...periodo, de: periodo.dia || "", ate: periodo.dia || "" };
    }
    return { ...periodo };
}

function mudarDia(periodo, delta) {
    const d = new Date(`${periodo.dia || isoDate(HOJE)}T12:00:00`);
    d.setDate(d.getDate() + delta);
    return { ...periodo, dia: isoDate(d) };
}

function colunasSalvas() {
    try {
        const bruto = JSON.parse(localStorage.getItem(COLUNAS_KEY) || "null");
        if (Array.isArray(bruto) && bruto.length) {
            return bruto;
        }
    } catch {
        /* ignore */
    }
    return COLUNAS_PEDIDO_PADRAO;
}

function rotuloSeparacao(valor) {
    if (valor === "SEPARANDO") {
        return "Separando";
    }
    if (valor === "SEPARADO") {
        return "Separado";
    }
    return "Aguardando";
}

function rotuloEmbalagem(valor, separacao) {
    if (valor === "EMBALADO") {
        return "Embalado";
    }
    if (separacao === "SEPARADO" || valor === "AGUARDANDO") {
        return "Aguardando";
    }
    return "—";
}

function rotuloExpedicao(valor) {
    return valor === "DESPACHADO" ? "Despachado" : "Pendente";
}

function clienteDoPedido(pedido, clientes) {
    if (pedido?.clienteId) {
        const porId = clientes.find((item) => String(item.id) === String(pedido.clienteId));
        if (porId) {
            return porId;
        }
    }
    const nome = String(pedido?.cliente || "").trim().toLowerCase();
    if (!nome || nome === "consumidor final") {
        return null;
    }
    return clientes.find((item) => String(item.nome || "").trim().toLowerCase() === nome) || null;
}

function documentoCliente(pedido, clientes) {
    return pedido.documento || clienteDoPedido(pedido, clientes)?.cpfCnpj || "";
}

function fantasiaPedido(pedido, clientes) {
    return pedido.fantasia || clienteDoPedido(pedido, clientes)?.fantasia || "";
}

function ufPedido(pedido, clientes) {
    return pedido.uf || clienteDoPedido(pedido, clientes)?.uf || "";
}

function cidadePedido(pedido, clientes) {
    return pedido.cidade || clienteDoPedido(pedido, clientes)?.municipio || "";
}

function pedidoIncompleto(pedido, clientes) {
    return !pedido.clienteId || !documentoCliente(pedido, clientes) || !ufPedido(pedido, clientes) || !cidadePedido(pedido, clientes) || !(pedido.itens || []).length;
}

function marcarIncompleto(pedido, clientes) {
    return { ...pedido, dadosIncompletos: pedidoIncompleto(pedido, clientes) };
}

function pedidoCombinaBusca(pedido, termo, clientes) {
    if (!termo) {
        return true;
    }
    const doc = documentoCliente(pedido, clientes);
    const itensTxt = (pedido.itens || []).map((item) => `${item.sku || ""} ${item.descricao || ""} ${item.gtin || item.codigoBarras || ""}`).join(" ");
    const texto = [pedido.numero, pedido.cliente, fantasiaPedido(pedido, clientes), pedido.vendedor, pedido.origem, pedido.status, pedido.cfop, pedido.naturezaOperacao, pedido.marcadores, pedido.rastreio, cidadePedido(pedido, clientes), doc, pedido.notaFiscal, notaFiscalPedido(pedido), formaPagamentoPedido(pedido), itensTxt]
        .join(" ")
        .toLowerCase();
    const digitos = termo.replace(/\D/g, "");
    return texto.includes(termo) || (digitos.length >= 3 && String(doc || "").replace(/\D/g, "").includes(digitos));
}

function statusPagamento(pedido) {
    if (pedido.situacaoFinanceira) {
        return pedido.situacaoFinanceira;
    }
    if (pedido.pagamento) {
        return pedido.pagamento;
    }
    return pedido.contasLancadas ? "recebido" : "aguardando recebimento";
}

function origemEcommerce(origem) {
    return origem && origem !== "Loja" && origem !== "PDV";
}

function dataHoraPedido(valor) {
    if (!valor) {
        return { curto: "", cheio: "" };
    }
    const d = new Date(valor);
    if (Number.isNaN(d.getTime())) {
        const data = dataPedidoBr(valor);
        const cheio = data === "—" ? "" : data;
        return { curto: cheio.replace(/\/\d{4}$/, ""), cheio };
    }
    const data = d.toLocaleDateString("pt-BR");
    const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return {
        curto: `${data.slice(0, 5)} ${hora}`,
        cheio: `${data} ${hora}`
    };
}

function dataCurta(valor) {
    const cheio = valor ? dataPedidoBr(valor) : "";
    if (!cheio || cheio === "—") {
        return { curto: "", cheio: "" };
    }
    return { curto: cheio.replace(/\/\d{4}$/, ""), cheio };
}

const ROTULO_CURTO = {
    numero: "Venda",
    ecommerce: "E-comm.",
    nf: "NF",
    data: "Data",
    previsto: "Previsto",
    despacho: "Despacho",
    cliente: "Cliente",
    fantasia: "Fantasia",
    uf: "UF",
    cidade: "Cidade",
    vendedor: "Vendedor",
    documento: "Doc.",
    pagamento: "Pag.",
    envio: "Envio",
    rastreio: "Rastreio",
    marcadores: "Marc.",
    integracoes: "Int.",
    andamento: "Sit."
};

function numeroEcommercePedido(pedido) {
    const venda = String(pedido?.numero || "").trim();
    const olist = String(pedido?.olistId || "").trim();
    if (olist && olist !== venda) {
        return olist;
    }
    const extra = String(pedido?.numeroPedido || "").trim();
    if (extra && extra !== venda) {
        return extra;
    }
    return "";
}

function rotuloAndamentoPedido(pedido) {
    const aba = abaSituacaoPedido(pedido);
    const item = ABAS_PEDIDO.find((a) => a.id === aba);
    return item ? tituloAba(item.label) : rotuloStatusPedido(pedido.status);
}

function corAndamentoPedido(pedido) {
    const aba = abaSituacaoPedido(pedido);
    const item = ABAS_PEDIDO.find((a) => a.id === aba);
    return item?.cor || "#eab308";
}

function textoCelula(valor) {
    const texto = String(valor || "").trim();
    return texto || "—";
}

function produtoDoPedido(pedido, produtos) {
    const item = (pedido.itens || [])[0];
    if (!item) {
        return null;
    }
    const sku = String(item.sku || "").toLowerCase();
    const desc = String(item.descricao || "").trim().toLowerCase();
    return (sku && produtos.find((p) => String(p.sku || "").toLowerCase() === sku))
        || (desc && produtos.find((p) => String(p.nome || "").trim().toLowerCase() === desc))
        || null;
}

function rotaProdutoPedido(pedido, produtos) {
    const produto = produtoDoPedido(pedido, produtos);
    const id = String(produto?.origemId || produto?.id || "").trim();
    return id ? `${ROTAS.PRODUTOS}#edit/${encodeURIComponent(id)}` : "";
}

function rotaContatoPedido(pedido, clientes) {
    const contato = clienteDoPedido(pedido, clientes);
    return contato?.id ? rotaContato(contato) : "";
}

function rotaAndamentoPedido(pedido) {
    const aba = abaSituacaoPedido(pedido);
    if (aba === "preparando") {
        return `${ROTAS.SEPARACAO}/${pedido.id}`;
    }
    if (aba === "pronto") {
        return `${ROTAS.EXPEDICAO}?filtro=fila&q=${encodeURIComponent(pedido.numero || "")}`;
    }
    if (aba === "enviado" || aba === "entregue" || aba === "nao-entregue") {
        return `${ROTAS.EXPEDICAO}?q=${encodeURIComponent(pedido.numero || "")}`;
    }
    return rotaEditarPedido(pedido);
}

function rotaRastreio(codigo) {
    const limpo = String(codigo || "").replace(/\s/g, "");
    if (limpo.length < 8) {
        return "";
    }
    return `https://rastreamento.correios.com.br/app/index.php?objetos=${encodeURIComponent(limpo)}`;
}

function fotoItem(pedido, produtos) {
    const item = (pedido.itens || [])[0];
    if (item?.foto || item?.imagem) {
        return { src: item.foto || item.imagem, emoji: "", bg: "" };
    }
    const produto = produtoDoPedido(pedido, produtos);
    const src = produto?.imagem || produto?.fotos?.[0]?.url || "";
    if (src) {
        return { src, emoji: "", bg: "" };
    }
    const nome = produto?.nome || item?.descricao || item?.sku || pedido.numero || "?";
    const t = `${nome} ${produto?.grupo || ""}`.toUpperCase();
    if (/CADERN|CANETA|LAPI|PAPELARIA|BORRACHA|COLA/.test(t)) {
        return { src: "", emoji: "📒", bg: "#e8ddd0" };
    }
    return {
        src: "",
        emoji: String(nome).charAt(0).toUpperCase(),
        bg: ["#dbeafe", "#fce7f3", "#dcfce7", "#fef3c7", "#e0e7ff"][Math.abs(Number(pedido.id) || 0) % 5]
    };
}

function filtrosVazios() {
    return {
        origem: "",
        estoque: "",
        contas: "",
        vendedor: "",
        marcador: "",
        envio: "",
        sku: "",
        cidade: "",
        pagamento: "",
        formaPagamento: "",
        entrega: ""
    };
}

function abasDaVista(meta) {
    return [...(meta.abas || []), ...(meta.extra || [])];
}

function chavePedido(pedido) {
    return String(pedido?.olistId || pedido?.numero || pedido?.id || "");
}

function rotaEditarPedido(pedido) {
    return `${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(chavePedido(pedido))}`;
}

function acharPedido(lista, chave) {
    const k = String(chave || "");
    return (lista || []).find((p) => String(p.numero) === k)
        || (lista || []).find((p) => String(p.id) === k)
        || (lista || []).find((p) => String(p.olistId || "") === k)
        || null;
}

function qtdItem(item) {
    const qtd = Number(item?.quantidade ?? item?.qtd ?? 1);
    return Number.isFinite(qtd) && qtd > 0 ? qtd : 1;
}

function dinheiroItem(valor) {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
}

function linhasDoPedido(pedido) {
    const itens = pedido?.itens || [];
    return itens.map((item, indice) => {
        const qtd = qtdItem(item);
        const direto = item.valorUnitario ?? item.preco ?? item.precoUnitario ?? item.valor;
        let precoUn = Number(direto);
        if (!Number.isFinite(precoUn)) {
            precoUn = itens.length === 1 ? dinheiroItem(pedido.valor) / qtd : 0;
        }
        const desc = dinheiroItem(item.desconto ?? item.percentualDesconto);
        const total = Number.isFinite(Number(item.total ?? item.valorTotal))
            ? Number(item.total ?? item.valorTotal)
            : qtd * precoUn * (1 - desc / 100);
        return {
            n: indice + 1,
            descricao: item.descricao || item.nome || "—",
            sku: item.sku || "—",
            qtd,
            un: item.unidade || item.un || "UN",
            lista: dinheiroItem(item.precoLista ?? item.precoTabela ?? precoUn),
            desc,
            precoUn,
            total,
            peso: dinheiroItem(item.peso ?? item.pesoBruto),
            icms: dinheiroItem(item.icms),
            icmsSt: dinheiroItem(item.icmsSt),
            pis: dinheiroItem(item.pis),
            cofins: dinheiroItem(item.cofins),
            ipi: dinheiroItem(item.ipi)
        };
    });
}

function numQtd(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function numPeso(valor) {
    return `${Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg`;
}

function dataCliente(valor) {
    const texto = String(valor || "");
    const partes = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : "—";
}

function cepCliente(valor) {
    const digitos = String(valor || "").replace(/\D/g, "");
    if (digitos.length !== 8) {
        return valor || "—";
    }
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}-${digitos.slice(5)}`;
}

function rotuloContribuinte(codigo) {
    const item = CONTRIBUINTES.find((opcao) => opcao.id === String(codigo || "0"));
    if (!item || item.id === "0") {
        return "Não informado";
    }
    return item.nome.replace(/^\d+\s*-\s*/, "");
}

function saldoConta(conta) {
    const status = String(conta?.status || "").toUpperCase();
    if (status === "RECEBIDO" || status === "PAGO" || status === "QUITADO") {
        return 0;
    }
    return Number(conta?.valorAtualizado ?? conta?.valor ?? 0);
}

function UltimasVendasPedido({ pedido, aberto, onFechar }) {
    const [abaPainel, setAbaPainel] = useState("produtos");
    const [busca, setBusca] = useState("");
    const [produtos, setProdutos] = useState([]);
    const [contas, setContas] = useState([]);
    const [carregando, setCarregando] = useState(false);

    useEffect(() => {
        if (!aberto) {
            return undefined;
        }
        let vivo = true;
        setCarregando(true);
        Promise.all([
            carregarPainelVendasContato(pedido.clienteId, pedido.cliente).catch(() => ({ produtos: [] })),
            listarContasDoContato(pedido.clienteId, pedido.cliente).catch(() => [])
        ]).then(([painel, financeiro]) => {
            if (!vivo) {
                return;
            }
            setProdutos((painel.produtos || []).filter((item) => String(item.numero) !== String(pedido.numero)));
            setContas(Array.isArray(financeiro) ? financeiro : []);
        }).finally(() => {
            if (vivo) {
                setCarregando(false);
            }
        });
        return () => {
            vivo = false;
        };
    }, [aberto, pedido]);

    if (!aberto) {
        return null;
    }
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    const visiveis = termo
        ? produtos.filter((item) => String(item.descricao || "").toLocaleLowerCase("pt-BR").startsWith(termo))
        : produtos;

    return (
        <div className="pv-ultimas" role="presentation" onClick={onFechar}>
            <aside className="pv-ultimas-painel" role="dialog" aria-label="Últimas vendas para este cliente" onClick={(evento) => evento.stopPropagation()}>
                <header>
                    <h2>Últimas vendas para este cliente</h2>
                    <button type="button" onClick={onFechar}>fechar <X size={14} /></button>
                </header>
                <div className="pv-ficha-abas" role="tablist">
                    <button type="button" className={abaPainel === "produtos" ? "is-on" : ""} onClick={() => setAbaPainel("produtos")}>produtos</button>
                    <button type="button" className={abaPainel === "financeiro" ? "is-on" : ""} onClick={() => setAbaPainel("financeiro")}>financeiro</button>
                </div>
                {abaPainel === "produtos" ? (
                    <>
                        <p className="pv-ultimas-sub">Outros produtos</p>
                        <label className="pv-ultimas-busca">
                            <Search size={15} />
                            <input value={busca} onChange={(evento) => setBusca(evento.target.value)} placeholder="Utilize as primeiras letras da descrição do produto." />
                        </label>
                        <div className="pv-ultimas-tabela">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Descrição</th>
                                        <th className="is-num">Valor un.</th>
                                        <th className="is-num">Qtde.</th>
                                        <th>Data</th>
                                        <th>Tipo</th>
                                        <th>Número</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {carregando ? <tr><td colSpan={6}>Carregando vendas...</td></tr> : visiveis.length === 0 ? (
                                        <tr><td colSpan={6}>{termo ? "Nenhum produto começa com esse texto." : "Nenhum outro produto vendido para este cliente."}</td></tr>
                                    ) : visiveis.map((item, indice) => (
                                        <tr key={`${item.numero}-${item.descricao}-${indice}`}>
                                            <td>{item.descricao}</td>
                                            <td className="is-num">{moedaPedido(item.valor)}</td>
                                            <td className="is-num">{numQtd(item.quantidade)}</td>
                                            <td>{dataPedidoBr(item.data)}</td>
                                            <td>{item.tipo || "Venda"}</td>
                                            <td><Link to={`${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(item.numero)}`} onClick={onFechar}>{item.numero}</Link></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                ) : (
                    <div className="pv-ultimas-tabela">
                        <table>
                            <thead>
                                <tr>
                                    <th>Histórico</th>
                                    <th>Vencimento</th>
                                    <th className="is-num">Saldo</th>
                                </tr>
                            </thead>
                            <tbody>
                                {carregando ? <tr><td colSpan={3}>Carregando financeiro...</td></tr> : contas.length === 0 ? (
                                    <tr><td colSpan={3}>Nenhum lançamento financeiro deste cliente.</td></tr>
                                ) : contas.map((conta) => {
                                    const saldo = saldoConta(conta);
                                    return (
                                        <tr key={conta.id}>
                                            <td>{conta.descricao || "Conta a receber"}</td>
                                            <td>{dataPedidoBr(conta.vencimento)}</td>
                                            <td className="is-num">{moedaPedido(saldo)} <i className={saldo > 0 ? "is-aberto" : ""} /></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                <footer>
                    <button type="button" onClick={onFechar}>fechar</button>
                </footer>
            </aside>
        </div>
    );
}

function FichaClientePedido({ contato, rota }) {
    if (!contato) {
        return (
            <section className="pv-ficha-cliente">
                <h2>Dados do cliente</h2>
                <p>Este cliente não está no cadastro.</p>
            </section>
        );
    }
    const fisica = ehPessoaFisica(contato.tipoPessoa);
    const valor = (texto) => texto || "—";
    return (
        <section className="pv-ficha-cliente">
            <h2>Dados do cliente</h2>
            <div>
                <span>Tipo de pessoa<strong>{fisica ? "Física" : usaCnpj(contato.tipoPessoa) ? "Jurídica" : valor(contato.tipoPessoa)}</strong></span>
                <span>{fisica ? "CPF" : "CNPJ"}<strong>{valor(contato.cpfCnpj)}</strong></span>
                <span>Contribuinte<strong>{rotuloContribuinte(contato.contribuinte)}</strong></span>
                <span>{fisica ? "RG" : "Inscrição estadual"}<strong>{valor(fisica ? contato.rg : contato.ie)}</strong></span>
                {fisica ? <span>Data nascimento<strong>{dataCliente(contato.nascimento)}</strong></span> : null}
                <span>CEP<strong>{cepCliente(contato.cep)}</strong></span>
                <span>Cidade<strong>{valor(contato.municipio || contato.cidade)}</strong></span>
                <span>UF<strong>{valor(contato.uf)}</strong></span>
                <span className="is-largo">Endereço<strong>{valor(contato.endereco)}</strong></span>
                <span>Bairro<strong>{valor(contato.bairro)}</strong></span>
                <span>Número<strong>{valor(contato.numero)}</strong></span>
                <span>Complemento<strong>{valor(contato.complemento)}</strong></span>
                <span>Celular<strong>{valor(contato.celular || contato.telefone)}</strong></span>
            </div>
            {rota ? <Link to={rota}>abrir cadastro</Link> : null}
        </section>
    );
}

function PedidoEditar({ chave }) {
    const navigate = useNavigate();
    const [pedido, setPedido] = useState(null);
    const [clientes, setClientes] = useState([]);
    const [primeiraVenda, setPrimeiraVenda] = useState(false);
    const [loading, setLoading] = useState(true);
    const [trabalhando, setTrabalhando] = useState(false);
    const [aviso, setAviso] = useState("");
    const [aba, setAba] = useState("itens");
    const [abaPag, setAbaPag] = useState("pagamento");
    const [menu, setMenu] = useState(false);
    const [fichaCliente, setFichaCliente] = useState(false);
    const [ultimas, setUltimas] = useState(false);
    const [financeiro, setFinanceiro] = useState(null);
    const [valorReceber, setValorReceber] = useState("");
    const [form, setForm] = useState({
        clienteId: "",
        cliente: "",
        origem: "Loja",
        valor: "",
        status: "EM_ABERTO",
        vendedor: ""
    });

    useEffect(() => {
        let vivo = true;
        Promise.all([
            buscarPedidosPorNumero([chave]).catch(() => []),
            listarClientes().catch(() => [])
        ]).then(async ([diretos, cadastro]) => {
            if (!vivo) {
                return;
            }
            let achado = acharPedido(diretos, chave);
            if (!achado) {
                const lista = await listarPedidosVenda().catch(() => []);
                if (!vivo) {
                    return;
                }
                achado = acharPedido(lista, chave);
            }
            setPedido(achado);
            setClientes(Array.isArray(cadastro) ? cadastro : []);
            if (achado) {
                const canonica = chavePedido(achado);
                if (canonica && String(chave || "") !== canonica) {
                    navigate(rotaEditarPedido(achado), { replace: true });
                }
                setForm({
                    clienteId: achado.clienteId || "",
                    cliente: achado.cliente || "",
                    origem: achado.origem || "Loja",
                    valor: achado.valor ?? "",
                    status: achado.status || "EM_ABERTO",
                    vendedor: achado.vendedor || ""
                });
            }
        }).finally(() => {
            if (vivo) {
                setLoading(false);
            }
        });
        return () => {
            vivo = false;
        };
    }, [chave]);

    useEffect(() => {
        if (!pedido?.id) {
            setFinanceiro(null);
            return;
        }
        financeiroPedido(pedido.id).then(setFinanceiro).catch(() => setFinanceiro(null));
    }, [pedido?.id, pedido?.contasLancadas, pedido?.valorRecebido]);

    useEffect(() => {
        if (!pedido?.clienteId && !pedido?.cliente) {
            setPrimeiraVenda(false);
            return;
        }
        let vivo = true;
        listarPedidosDoContato(pedido.clienteId, pedido.cliente).then((lista) => {
            if (!vivo) {
                return;
            }
            const outras = (lista || []).filter((item) => String(item.numero) !== String(pedido.numero));
            setPrimeiraVenda(outras.length === 0);
        }).catch(() => {
            if (vivo) {
                setPrimeiraVenda(false);
            }
        });
        return () => {
            vivo = false;
        };
    }, [pedido]);

    async function salvar() {
        if (!pedido || notaFiscalPedido(pedido)) {
            return;
        }
        setTrabalhando(true);
        try {
            const cliente = clientes.find((c) => String(c.id) === String(form.clienteId));
            const salvo = await atualizarPedidoVenda(pedido.id, {
                ...pedido,
                clienteId: form.clienteId || pedido.clienteId,
                cliente: cliente?.nome || form.cliente,
                origem: form.origem,
                valor: Number(form.valor || 0),
                status: form.status,
                vendedor: form.vendedor
            });
            setPedido(salvo);
            setAviso("Pedido salvo.");
        } catch {
            setAviso("Não foi possível salvar o pedido.");
        } finally {
            setTrabalhando(false);
        }
    }

    function copiarLink() {
        const url = `${window.location.origin}${rotaEditarPedido(pedido)}`;
        setMenu(false);
        navigator.clipboard?.writeText(url).then(() => setAviso("Link do pedido copiado.")).catch(() => setAviso(url));
    }

    function editarAlgunsDados() {
        setMenu(false);
        if (notaFiscalPedido(pedido)) {
            setAviso("Edição desabilitada. Não é possível editar pedidos de venda que possuem nota fiscal gerada.");
            return;
        }
        document.querySelector(".pv-ficha-dados select, .pv-ficha-dados input")?.focus();
    }

    async function gerarOs() {
        setTrabalhando(true);
        setMenu(false);
        try {
            if (pedido.osId) {
                navigate({ pathname: ROTAS.ORDEM_SERVICO, hash: `edit/${pedido.osId}` });
                return;
            }
            const salvo = await salvarOS({
                ...osVazia(),
                clienteId: pedido.clienteId || "",
                cliente: pedido.cliente,
                descricao: (pedido.itens || []).map((item) => `${item.quantidade || 1} × ${item.descricao || item.sku || "item"}`).join("; ") || `Pedido ${pedido.numero}`,
                valor: Number(pedido.valor || 0),
                status: "EM_ABERTO",
                vendedor: pedido.vendedor || "",
                observacoes: `Gerada a partir do pedido ${pedido.numero}`,
                itens: pedido.itens || [],
                origemVenda: true,
                pedidoVendaId: pedido.id || null,
                pedidoNumero: String(pedido.numero || ""),
                vendaTinyId: String(pedido.olistId || "")
            });
            const historico = [...(pedido.historico || []), {
                quando: new Date().toISOString(),
                tipo: "os",
                texto: `Ordem de serviço ${salvo.numero || salvo.id} vinculada`,
                usuario: "operador"
            }];
            await atualizarPedidoVenda(pedido.id, {
                ...pedido,
                osId: salvo.id,
                osNumero: String(salvo.numero || salvo.id),
                historico
            });
            navigate({ pathname: ROTAS.ORDEM_SERVICO, hash: `edit/${salvo.id}` });
        } catch {
            setAviso("Não foi possível gerar a ordem de serviço.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function emitirCobranca() {
        setMenu(false);
        if (!pedido.contasLancadas) {
            await lancarContasPedido(pedido.id, {
                formaPagamento: pedido.formaPagamento,
                condicaoPagamento: pedido.condicaoPagamento,
                parcelas: pedido.parcelas,
                pagamentos: pedido.pagamentos
            });
            setAviso(`Cobrança lançada em ${pedido.numero}.`);
        }
        navigate(ROTAS.CONTAS_RECEBER);
    }

    async function clonarVenda() {
        setTrabalhando(true);
        setMenu(false);
        try {
            const salvo = await salvarPedidoVenda({
                ...pedido,
                id: undefined,
                numero: undefined,
                status: "EM_ABERTO",
                estoqueLancado: false,
                contasLancadas: false,
                separacao: "PENDENTE",
                expedicao: "PENDENTE",
                notaFiscal: "",
                olistId: "",
                data: new Date().toISOString()
            });
            setAviso(`Pedido ${salvo.numero} clonado.`);
            navigate(rotaEditarPedido(salvo));
        } catch {
            setAviso("Não foi possível clonar o pedido.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function excluirVenda() {
        setMenu(false);
        if (!window.confirm(`Excluir o pedido ${pedido.numero}?`)) {
            return;
        }
        setTrabalhando(true);
        try {
            await excluirPedidoVenda(pedido.id);
            navigate(`${ROTAS.PEDIDO_VENDA}#list`);
        } catch {
            setAviso("Não foi possível excluir o pedido.");
            setTrabalhando(false);
        }
    }

    async function enviarSeparacao() {
        setMenu(false);
        await mudarFlag({ separacao: "SEPARANDO" }, `Pedido ${pedido.numero} enviado para separação.`);
        navigate(`${ROTAS.SEPARACAO}/${pedido.id}`);
    }

    async function mandarExpedicao() {
        setTrabalhando(true);
        setMenu(false);
        try {
            const salvo = await atualizarPedidoVenda(pedido.id, {
                ...pedido,
                separacao: "SEPARADO",
                embalagem: "EMBALADO",
                expedicao: "PENDENTE"
            });
            setPedido(salvo);
            setAviso(`Pedido ${pedido.numero} enviado para expedição.`);
            navigate(ROTAS.EXPEDICAO);
        } catch {
            setAviso("Não foi possível enviar para expedição.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function estornarContasFicha() {
        setTrabalhando(true);
        setMenu(false);
        try {
            await estornarContasPedido(pedido.id);
            setPedido((atual) => ({ ...atual, contasLancadas: false, situacaoFinanceira: "estornado", pagamento: "estornado" }));
            setAviso(`Contas estornadas em ${pedido.numero}.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível estornar as contas.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function estornarEstoqueFicha() {
        setTrabalhando(true);
        setMenu(false);
        try {
            const resumo = await estornarEstoquePedido(pedido.id);
            if (resumo?.pedido) {
                setPedido(resumo.pedido);
            }
            setAviso(`Estoque estornado em ${pedido.numero}.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível estornar o estoque.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function lancarContasFicha() {
        setTrabalhando(true);
        setMenu(false);
        try {
            await lancarContasPedido(pedido.id, {
                formaPagamento: pedido.formaPagamento,
                condicaoPagamento: pedido.condicaoPagamento,
                parcelas: pedido.parcelas,
                intervaloDias: pedido.intervaloDias,
                primeiroVencimento: pedido.primeiroVencimento,
                valorRecebido: pedido.valorRecebido,
                pagamentos: pedido.pagamentos
            });
            const dados = await financeiroPedido(pedido.id);
            setFinanceiro(dados);
            setPedido((atual) => ({ ...atual, contasLancadas: true, situacaoFinanceira: dados.situacao, valorRecebido: dados.valorPago }));
            setAviso(`Contas lançadas em ${pedido.numero}.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível lançar as contas.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function lancarEstoqueFicha() {
        setTrabalhando(true);
        setMenu(false);
        try {
            const resumo = await lancarEstoquePedido(pedido.id);
            if (resumo?.pedido) {
                setPedido(resumo.pedido);
            }
            setAviso(resumo?.mensagem || `Estoque lançado em ${pedido.numero}.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível lançar o estoque.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function cancelarFicha() {
        if (!window.confirm(`Cancelar o pedido ${pedido.numero}? Estoque e contas serão estornados.`)) {
            return;
        }
        setTrabalhando(true);
        setMenu(false);
        try {
            const resumo = await cancelarPedidoVenda(pedido.id);
            const dados = await financeiroPedido(pedido.id);
            setFinanceiro(dados);
            setPedido(resumo?.pedido ? { ...pedido, ...resumo.pedido, status: "CANCELADO" } : { ...pedido, status: "CANCELADO", contasLancadas: false, estoqueLancado: false });
            setForm((atual) => ({ ...atual, status: "CANCELADO" }));
            setAviso(`Pedido ${pedido.numero} cancelado.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível cancelar o pedido.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function gravarEntrega(parcial) {
        setTrabalhando(true);
        try {
            const historico = [...(pedido.historico || []), {
                quando: new Date().toISOString(),
                tipo: "entrega",
                texto: "Entrega atualizada",
                usuario: "operador"
            }];
            const situacao = parcial.situacaoEntrega || pedido.situacaoEntrega;
            const itens = (pedido.itens || []).map((item) => ({
                ...item,
                quantidadeEntregue: situacao === "entregue" || situacao === "retirado"
                    ? Number(item.quantidade || 0)
                    : situacao === "pendente"
                        ? 0
                        : Number(item.quantidadeEntregue || 0)
            }));
            const salvo = await atualizarPedidoVenda(pedido.id, { ...pedido, ...parcial, itens, historico });
            setPedido(salvo);
            setAviso("Entrega atualizada.");
        } catch {
            setAviso("Não foi possível atualizar a entrega.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function mudarFlag(flags, mensagem) {
        setTrabalhando(true);
        setMenu(false);
        try {
            const salvo = await marcarFlagsPedido(pedido.id, flags);
            setPedido({ ...pedido, ...salvo });
            setAviso(mensagem);
        } catch {
            setAviso("Não foi possível atualizar o pedido.");
        } finally {
            setTrabalhando(false);
        }
    }

    if (loading) {
        return (
            <div className="os-page">
                <p>Carregando pedido...</p>
            </div>
        );
    }

    if (!pedido) {
        return (
            <div className="os-page pv-page">
                <p>Pedido {chave} não encontrado.</p>
                <Link to={`${ROTAS.PEDIDO_VENDA}#list`}>voltar à lista</Link>
            </div>
        );
    }

    const bloqueado = Boolean(notaFiscalPedido(pedido));
    const linhas = linhasDoPedido(pedido);
    const contato = clienteDoPedido(pedido, clientes);
    const rotaCliente = contato?.id ? rotaContato(contato) : "";
    const listaPreco = contato?.listaPreco || "Padrão";
    const pctComissao = Number(pedido.vendedores?.[0]?.pct ?? pedido.poolPct ?? PCT_COMISSAO_PADRAO);
    const somaQtd = linhas.reduce((acc, item) => acc + item.qtd, 0);
    const peso = linhas.reduce((acc, item) => acc + item.peso * item.qtd, 0);
    const totalProdutos = linhas.reduce((acc, item) => acc + item.total, 0) || Number(pedido.valor || 0);
    const impostos = linhas.reduce((acc, item) => ({
        ipi: acc.ipi + item.ipi,
        icms: acc.icms + item.icms,
        pis: acc.pis + item.pis,
        cofins: acc.cofins + item.cofins
    }), { ipi: 0, icms: 0, pis: 0, cofins: 0 });
    const quando = dataHoraPedido(pedido.data);
    const pagamento = formaPagamentoPedido(pedido) || (pedido.contasLancadas ? "Recebido" : "Aguardando recebimento");
    const natureza = pedido.naturezaOperacao || (pedido.cfop ? `CFOP ${pedido.cfop}` : "—");
    const canal = form.origem || pedido.origem;
    const intermediador = canal && !["Loja", "PDV", "Olist"].includes(canal) ? canal : "Sem intermediador";
    const formaRecebimento = formaPagamentoPedido(pedido) || "Não definida";
    const condicaoPagamento = String(pedido.condicaoPagamento || contato?.condicaoPagamento || "").trim();
    const diasCondicao = /^\d+$/.test(condicaoPagamento) ? Number(condicaoPagamento) : null;
    const parcelasFicha = (financeiro?.titulos || []).length
        ? financeiro.titulos.map((titulo, indice) => ({
            n: titulo.parcela || indice + 1,
            data: titulo.vencimento,
            valor: titulo.valor
        }))
        : parcelasCentavos(centavos(pedido.valor || 0), pedido.condicaoPagamento === "À vista" ? 1 : (pedido.parcelas || 1)).map((valor, indice) => {
            const base = pedido.primeiroVencimento ? new Date(`${pedido.primeiroVencimento}T12:00:00`) : (pedido.data ? new Date(pedido.data) : null);
            if (base && !Number.isNaN(base.getTime()) && indice > 0) {
                base.setDate(base.getDate() + indice * Number(pedido.intervaloDias || 30));
            }
            return { n: indice + 1, data: base, valor: valor / 100 };
        });
    const saldoPendente = pedido.status === "CANCELADO"
        ? 0
        : financeiro?.titulos?.some((titulo) => String(titulo.status || "").toUpperCase() !== "CANCELADO")
            ? Number(financeiro.saldo || 0)
            : Math.max(0, Number(pedido.valor || 0) - Number(financeiro?.valorPago || pedido.valorRecebido || 0));
    const dataParcela = (() => {
        if (!pedido.data) {
            return null;
        }
        const base = new Date(pedido.data);
        if (Number.isNaN(base.getTime()) || diasCondicao == null) {
            return base;
        }
        const data = new Date(base.getTime());
        data.setDate(data.getDate() + diasCondicao);
        return data;
    })();
    const deposito = pedido.deposito || DEPOSITOS.find((item) => item.codigo === "AL")?.nome || "—";
    const enviarExpedicao = pedido.expedicao && pedido.expedicao !== "PENDENTE" ? "Sim" : "Não";
    const pagamentosIntegrados = Array.isArray(pedido.pagamentosIntegrados) ? pedido.pagamentosIntegrados : [];

    return (
        <div className="os-page pv-page pv-ficha">
            <header className="pv-ficha-topo">
                <div className="pv-ficha-volta">
                    <Link to={`${ROTAS.PEDIDO_VENDA}#list`}>‹ voltar</Link>
                    <nav className="pv2-crumb" aria-label="Trilha">
                        <Link to="/index">início</Link>
                        <span>›</span>
                        <Link to="/dashboard#/vendas">vendas</Link>
                        <span>›</span>
                        <Link to={`${ROTAS.PEDIDO_VENDA}#list`} aria-current="page">pedidos de venda</Link>
                    </nav>
                </div>
                <div className="pv-ficha-acoes">
                    {!bloqueado ? (
                        <button type="button" className="pv2-incluir" disabled={trabalhando} onClick={salvar}>salvar</button>
                    ) : null}
                    <button type="button" className="pv2-acao" onClick={copiarLink}>
                        <Share2 size={15} /> compartilhar
                    </button>
                    <div className="ctt-drop">
                        <button type="button" className={`pv2-mais${menu ? " is-on" : ""}`} aria-expanded={menu} onClick={() => setMenu((atual) => !atual)}>
                            mais ações <MoreHorizontal size={16} />
                        </button>
                        {menu ? (
                            <div className="ctt-menu pv-topo-mais pv-ficha-menu">
                                <button type="button" onClick={editarAlgunsDados}><Pencil size={15} /> editar alguns dados</button>
                                <button type="button" disabled={trabalhando} onClick={gerarOs}><ClipboardList size={15} /> gerar ordem de serviço</button>
                                <button type="button" disabled={trabalhando} onClick={emitirCobranca}><CreditCard size={15} /> emitir cobrança</button>
                                <button type="button" disabled={trabalhando} onClick={() => (pedido.contasLancadas
                                    ? estornarContasFicha()
                                    : (setMenu(false), setAviso("Este pedido não tem contas lançadas.")))}><Undo2 size={15} /> estornar contas</button>
                                <button type="button" disabled={trabalhando} onClick={() => (pedido.estoqueLancado
                                    ? estornarEstoqueFicha()
                                    : (setMenu(false), setAviso("Este pedido não tem estoque lançado.")))}><Warehouse size={15} /> estornar estoque</button>
                                {!pedido.contasLancadas ? (
                                    <button type="button" disabled={trabalhando} onClick={lancarContasFicha}><Check size={15} /> lançar contas</button>
                                ) : null}
                                {!pedido.estoqueLancado ? (
                                    <button type="button" disabled={trabalhando} onClick={lancarEstoqueFicha}><Warehouse size={15} /> lançar estoque</button>
                                ) : null}
                                <button type="button" disabled={trabalhando} onClick={cancelarFicha}><CircleX size={15} /> cancelar venda</button>
                                <button type="button" onClick={() => navigate(`${ROTAS.PEDIDO_VENDA}#editar/${pedido.numero}`)}><Pencil size={15} /> editar pedido</button>
                                <button type="button" onClick={() => navigate(ROTAS.ORDENS_COMPRA)}><Package size={15} /> gerar ordem de compra</button>
                                <hr />
                                <button type="button" onClick={copiarLink}><Share2 size={15} /> compartilhar</button>
                                <button type="button" disabled={trabalhando} onClick={clonarVenda}><Copy size={15} /> clonar venda</button>
                                <button type="button" onClick={() => navigate(`${ROTAS.DEVOLUCOES}?pedido=${pedido.id}`)}><Undo2 size={15} /> devolver produtos</button>
                                <button type="button" disabled={trabalhando} onClick={excluirVenda}><Trash2 size={15} /> excluir venda</button>
                                <hr />
                                <button type="button" onClick={() => { window.print(); setMenu(false); }}><Tag size={15} /> imprimir etiqueta com um clique</button>
                                <button type="button" onClick={() => { window.print(); setMenu(false); }}><Printer size={15} /> imprimir</button>
                                <button type="button" onClick={() => { window.print(); setMenu(false); }}><FileText size={15} /> salvar em PDF</button>
                                <button type="button" onClick={() => { setMenu(false); setAviso(notaFiscalPedido(pedido) ? "Abra a nota para imprimir o DANFE." : "Este pedido não tem nota fiscal para o DANFE."); if (notaFiscalPedido(pedido)) navigate(ROTAS.NOTAS_FISCAIS); }}><FileText size={15} /> imprimir DANFE</button>
                                <button type="button" onClick={() => { setMenu(false); setAviso("Não há carnê lançado neste pedido."); }}><FileText size={15} /> imprimir carnê</button>
                                <hr />
                                <button type="button" onClick={() => { window.print(); setMenu(false); }}><Printer size={15} /> imprimir pedido para produção</button>
                                <button type="button" onClick={() => navigate(rotaOrdemDoPedido(pedido))}><Factory size={15} /> gerar ordem de produção</button>
                                <button type="button" onClick={() => { setMenu(false); setAviso("A cotação de frete não está disponível neste pedido."); }}><Package size={15} /> cotar fretes</button>
                                <button type="button" disabled={trabalhando} onClick={enviarSeparacao}><Package size={15} /> enviar para separação</button>
                                <button type="button" disabled={trabalhando} onClick={mandarExpedicao}><Package size={15} /> enviar para expedição</button>
                                <button type="button" onClick={() => { setMenu(false); setAviso(pedido.rastreio ? `O envio do rastreio por e-mail não está disponível. Código: ${pedido.rastreio}` : "Este pedido não tem código de rastreio."); }}><Mail size={15} /> enviar código de rastreio por e-mail</button>
                                <button type="button" onClick={() => navigate(ROTAS.MULTI_EMPRESAS)}><Store size={15} /> enviar pedido para empresas</button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </header>

            <h1>Pedido de Venda</h1>
            <div className="pv-ficha-selos">
                <em className={origemEcommerce(pedido.origem) ? "is-on" : ""} title="E-commerce">E</em>
                <em className={pedido.contasLancadas ? "is-on" : ""} title="Contas a receber">C</em>
                <em className={bloqueado ? "is-on" : ""} title="Nota fiscal">N</em>
                <em className={pedido.estoqueLancado ? "is-on" : ""} title="Estoque">S</em>
                <span className="pv-ficha-status" style={{ background: corSituacaoPedido(pedido) }}>{rotuloStatusPedido(pedido.status)}</span>
                <em className={pedido.contasLancadas ? "is-on" : ""} title={pagamento}>$</em>
            </div>
            {bloqueado ? (
                <p className="pv-ficha-trava"><Info size={16} /> Edição desabilitada. Não é possível editar pedidos de venda que possuem nota fiscal gerada.</p>
            ) : null}
            {aviso ? <p className="pv2-aviso">{aviso}</p> : null}

            <section className="pv-ficha-dados">
                <div>
                    <span>Natureza da operação</span>
                    <strong>{natureza}</strong>
                </div>
                <div>
                    <span>Número</span>
                    <strong>{pedido.numero}</strong>
                </div>
                <div>
                    <span>Cliente</span>
                    {bloqueado ? <strong>{pedido.cliente}</strong> : (
                        <select value={form.clienteId || ""} onChange={(e) => {
                            const c = clientes.find((item) => String(item.id) === e.target.value);
                            setForm((a) => ({ ...a, clienteId: e.target.value, cliente: c?.nome || a.cliente }));
                        }}>
                            <option value="">{form.cliente || "Selecione o cliente"}</option>
                            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                        </select>
                    )}
                    <p>
                        <button type="button" className={fichaCliente ? "is-on" : ""} aria-expanded={fichaCliente} onClick={() => setFichaCliente((atual) => !atual)}>dados do cliente</button>
                        <button type="button" className={ultimas ? "is-on" : ""} aria-expanded={ultimas} onClick={() => setUltimas(true)}>ver últimas vendas</button>
                    </p>
                </div>
                <div>
                    <span>Vendedor</span>
                    {bloqueado ? <strong>{pedido.vendedor || "—"}</strong> : (
                        <input value={form.vendedor} onChange={(e) => setForm((a) => ({ ...a, vendedor: e.target.value }))} />
                    )}
                </div>
                <div>
                    <span>Lista de preço</span>
                    <strong>{listaPreco}</strong>
                </div>
                {!bloqueado ? (
                    <div>
                        <span>Situação</span>
                        <select value={form.status} onChange={(e) => setForm((a) => ({ ...a, status: e.target.value }))}>
                            {STATUS_PEDIDO_VENDA.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                    </div>
                ) : null}
            </section>

            {fichaCliente ? <FichaClientePedido contato={contato} rota={rotaCliente} /> : null}
            <UltimasVendasPedido pedido={pedido} aberto={ultimas} onFechar={() => setUltimas(false)} />

            <div className="pv-ficha-abas" role="tablist">
                {[
                    ["itens", "Itens de produtos ou serviços"],
                    ["comissoes", "Comissões"],
                    ["impostos", "Impostos"]
                ].map(([id, nome]) => (
                    <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? "is-on" : ""} onClick={() => setAba(id)}>{nome}</button>
                ))}
            </div>

            {aba === "itens" ? (
                <div className="pv-ficha-tabela">
                    <table>
                        <thead>
                            <tr>
                                <th>Nº</th>
                                <th>Descrição</th>
                                <th>Código (SKU)</th>
                                <th className="is-num">Qtde</th>
                                <th>UN</th>
                                <th className="is-num">Preço lista</th>
                                <th className="is-num">Desc</th>
                                <th className="is-num">Preço un</th>
                                <th className="is-num">Preço total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {linhas.length === 0 ? (
                                <tr><td colSpan={9}>Nenhum item neste pedido.</td></tr>
                            ) : linhas.map((item) => (
                                <tr key={`${item.sku}-${item.n}`}>
                                    <td>{item.n}</td>
                                    <td>{item.descricao}</td>
                                    <td>{item.sku}</td>
                                    <td className="is-num">{numQtd(item.qtd)}</td>
                                    <td>{item.un}</td>
                                    <td className="is-num">{moedaPedido(item.lista)}</td>
                                    <td className="is-num">{item.desc.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                    <td className="is-num">{moedaPedido(item.precoUn)}</td>
                                    <td className="is-num">{moedaPedido(item.total)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : null}

            {aba === "comissoes" ? (
                <div className="pv-ficha-tabela">
                    <table>
                        <thead>
                            <tr>
                                <th>Nº</th>
                                <th>Descrição</th>
                                <th>Código (SKU)</th>
                                <th className="is-num">Base</th>
                                <th className="is-num">Valor desconto</th>
                                <th className="is-num">%</th>
                                <th className="is-num">Valor comissão</th>
                            </tr>
                        </thead>
                        <tbody>
                            {linhas.length === 0 ? (
                                <tr><td colSpan={7}>Nenhum item para comissão.</td></tr>
                            ) : linhas.map((item) => {
                                const desconto = item.lista * item.qtd * (item.desc / 100);
                                return (
                                    <tr key={`c-${item.sku}-${item.n}`}>
                                        <td>{item.n}</td>
                                        <td>{item.descricao}</td>
                                        <td>{item.sku}</td>
                                        <td className="is-num">{moedaPedido(item.total)}</td>
                                        <td className="is-num">{desconto.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}</td>
                                        <td className="is-num">{Number(pctComissao).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                        <td className="is-num">{moedaPedido(item.total * pctComissao / 100)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : null}

            {aba === "impostos" ? (
                <div className="pv-ficha-tabela">
                    <table>
                        <thead>
                            <tr>
                                <th>Nº</th>
                                <th>Descrição</th>
                                <th>Código (SKU)</th>
                                <th className="is-num">ICMS R$</th>
                                <th className="is-num">ICMS ST R$</th>
                                <th className="is-num">PIS R$</th>
                                <th className="is-num">COFINS R$</th>
                                <th className="is-num">IPI R$</th>
                            </tr>
                        </thead>
                        <tbody>
                            {linhas.length === 0 ? (
                                <tr><td colSpan={8}>Nenhum item para imposto.</td></tr>
                            ) : linhas.map((item) => (
                                <tr key={`i-${item.sku}-${item.n}`}>
                                    <td>{item.n}</td>
                                    <td>{item.descricao}</td>
                                    <td>{item.sku}</td>
                                    <td className="is-num">{moedaPedido(item.icms)}</td>
                                    <td className="is-num">{moedaPedido(item.icmsSt)}</td>
                                    <td className="is-num">{moedaPedido(item.pis)}</td>
                                    <td className="is-num">{moedaPedido(item.cofins)}</td>
                                    <td className="is-num">{moedaPedido(item.ipi)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : null}

            {aba === "itens" ? (
                <>
                    <section className="pv-ficha-totais">
                        <h2>Totais</h2>
                        <div>
                            <span>Nº de itens<strong>{linhas.length}</strong></span>
                            <span>Soma das qtdes<strong>{numQtd(somaQtd)}</strong></span>
                            <span>Peso bruto<strong>{numPeso(peso)}</strong></span>
                            <span>Peso líquido<strong>{numPeso(peso)}</strong></span>
                            <span>Total produtos<strong>{moedaPedido(totalProdutos)}</strong></span>
                            <span>Valor IPI<strong>{moedaPedido(impostos.ipi)}</strong></span>
                            <span>Valor ICMS ST + FCP ST<strong>{moedaPedido(0)}</strong></span>
                            <span>Valor ICMS + FCP<strong>{moedaPedido(impostos.icms)}</strong></span>
                            <span>Valor PIS<strong>{moedaPedido(impostos.pis)}</strong></span>
                            <span>Valor COFINS<strong>{moedaPedido(impostos.cofins)}</strong></span>
                            <span>Difal não contribuinte<strong>{moedaPedido(0)}</strong></span>
                            <span>Total da venda<strong>{moedaPedido(pedido.valor || totalProdutos)}</strong></span>
                        </div>
                    </section>
                    <section className="pv-ficha-detalhe">
                        <h2>Detalhes da venda</h2>
                        <p>Cadastrado em {quando.cheio || "—"}{pedido.status === "FATURADO" && quando.cheio ? ` · Faturado em ${quando.cheio}` : ""}</p>
                        <div>
                            <span>Data da venda<strong>{dataPedidoBr(pedido.data)}</strong></span>
                            <span>Intermediador<strong>{intermediador}</strong></span>
                            <span>Desconto<strong>{moedaPedido(pedido.desconto || 0)}</strong></span>
                            <span>Frete pago pelo cliente<strong>{moedaPedido(pedido.freteCliente || 0)}</strong></span>
                            <span>Frete pago pela empresa<strong>{moedaPedido(pedido.freteEmpresa || 0)}</strong></span>
                            <span>Despesas<strong>{moedaPedido(pedido.despesas || 0)}</strong></span>
                        </div>
                    </section>
                    <div className="pv-ficha-abas" role="tablist">
                        <button type="button" className={abaPag === "pagamento" ? "is-on" : ""} onClick={() => setAbaPag("pagamento")}>Pagamento</button>
                        <button type="button" className={abaPag === "integrado" ? "is-on" : ""} onClick={() => setAbaPag("integrado")}>Pagamento integrado</button>
                    </div>
                    <section className="pv-ficha-pag">
                        {abaPag === "pagamento" ? (
                            <>
                                <h2>Pagamento</h2>
                                <div className="pv-ficha-pag-meta">
                                    <span>Forma de recebimento<strong>{formaRecebimento}</strong></span>
                                    <span>Categoria<strong>Receita</strong></span>
                                    <span>Condição de pagamento<strong>{condicaoPagamento || "—"}</strong></span>
                                </div>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Nº</th>
                                            <th>Dias</th>
                                            <th>Data</th>
                                            <th className="is-num">Valor</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {parcelasFicha.map((parcela) => (
                                            <tr key={parcela.n}>
                                                <td>{parcela.n}</td>
                                                <td>{diasCondicao == null ? "—" : diasCondicao}</td>
                                                <td>{parcela.data ? dataPedidoBr(String(parcela.data).length === 10 ? `${parcela.data}T12:00:00` : parcela.data) : "—"}</td>
                                                <td className="is-num">{moedaPedido(parcela.valor)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </>
                        ) : (
                            <>
                                <h2>Pagamento integrado</h2>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Nº</th>
                                            <th>Meio de pagamento</th>
                                            <th className="is-num">Valor</th>
                                            <th>CNPJ do intermediador</th>
                                            <th>Código de autenticação</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pagamentosIntegrados.length === 0 ? (
                                            <tr><td colSpan={5}>Nenhum pagamento integrado neste pedido.</td></tr>
                                        ) : pagamentosIntegrados.map((item, indice) => (
                                            <tr key={item.codigo || indice}>
                                                <td>{indice + 1}</td>
                                                <td>{item.meio || item.forma || "—"}</td>
                                                <td className="is-num">{moedaPedido(item.valor)}</td>
                                                <td>{item.cnpj || "—"}</td>
                                                <td>{item.autenticacao || item.codigo || "—"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </>
                        )}
                    </section>
                    <section className="pv-ficha-extra">
                        <h2>Transportador / Volumes</h2>
                        <div>
                            <span>Forma de envio<strong>{pedido.formaEnvio || "Não definida"}</strong></span>
                            <span>Enviar para expedição<strong>{enviarExpedicao}</strong></span>
                        </div>
                    </section>
                    <section className="pv-ficha-extra">
                        <h2>Dados adicionais</h2>
                        <span>Depósito<strong>{deposito}</strong></span>
                        <span>Observações<strong>{pedido.observacoes || "—"}</strong></span>
                        <span>Observações internas<strong>{pedido.observacoesInternas || "—"}</strong></span>
                        {primeiraVenda ? <em>1ª venda</em> : null}
                    </section>
                    <section className="pv-ficha-extra">
                        <h2>Contas a receber e caixa</h2>
                        <span>Situação financeira<strong>{financeiro?.situacao || pedido.situacaoFinanceira || "não lançado"}</strong></span>
                        <span>Valor recebido<strong>{moedaPedido(financeiro?.valorPago || pedido.valorRecebido || 0)}</strong></span>
                        <span>Saldo pendente<strong>{moedaPedido(saldoPendente)}</strong></span>
                        <span>Nota fiscal<strong>{pedido.notaFiscal ? `${pedido.notaFiscal} · ${pedido.situacaoNf || "vinculada"}` : "sem nota"}</strong></span>
                        <span>Ordem de serviço<strong>{pedido.osNumero || pedido.osId ? (pedido.osNumero || pedido.osId) : "sem OS"}</strong></span>
                        {(financeiro?.titulos || []).map((titulo) => (
                            <span key={titulo.id}>Título {titulo.parcela || titulo.id}<strong>{moedaPedido(titulo.valor)} · {titulo.status} · {titulo.vencimento || ""}</strong></span>
                        ))}
                        <label>
                            Receber
                            <input value={valorReceber} onChange={(e) => setValorReceber(e.target.value)} placeholder="0,00" disabled={pedido.status === "CANCELADO"} />
                        </label>
                        <button type="button" disabled={trabalhando || pedido.status === "CANCELADO"} onClick={async () => {
                            setTrabalhando(true);
                            try {
                                const dados = await receberPedido(pedido.id, { valor: valorReceber, forma: pedido.formaPagamento, chave: `${pedido.id}-${Date.now()}` });
                                setFinanceiro(dados);
                                setPedido((atual) => ({ ...atual, contasLancadas: true, situacaoFinanceira: dados.situacao, valorRecebido: dados.valorPago }));
                                setValorReceber("");
                                setAviso("Recebimento registrado.");
                            } catch (erro) {
                                setAviso(erro?.response?.data?.mensagem || "Não foi possível registrar o recebimento.");
                            } finally {
                                setTrabalhando(false);
                            }
                        }}>registrar recebimento</button>
                    </section>
                    <section className="pv-ficha-extra">
                        <h2>Entrega</h2>
                        <label>
                            Situação
                            <select value={pedido.situacaoEntrega || "pendente"} disabled={trabalhando || pedido.status === "CANCELADO"} onChange={(e) => gravarEntrega({ situacaoEntrega: e.target.value })}>
                                <option value="pendente">Pendente</option>
                                <option value="parcial">Parcial</option>
                                <option value="entregue">Entregue</option>
                                <option value="retirado">Retirado</option>
                            </select>
                        </label>
                        <span>Tipo<strong>{pedido.entrega?.tipo || pedido.formaEnvio || "—"}</strong></span>
                        <label>
                            Responsável
                            <input defaultValue={pedido.entrega?.responsavel || ""} disabled={trabalhando || pedido.status === "CANCELADO"} onBlur={(e) => gravarEntrega({ entrega: { ...(pedido.entrega || {}), responsavel: e.target.value } })} />
                        </label>
                        <label>
                            Prevista
                            <input type="date" value={String(pedido.previsto || pedido.entrega?.previsto || "").slice(0, 10)} disabled={trabalhando || pedido.status === "CANCELADO"} onChange={(e) => gravarEntrega({ previsto: e.target.value, entrega: { ...(pedido.entrega || {}), previsto: e.target.value } })} />
                        </label>
                        <label>
                            Efetiva
                            <input type="date" value={String(pedido.entrega?.efetiva || "").slice(0, 10)} disabled={trabalhando || pedido.status === "CANCELADO"} onChange={(e) => gravarEntrega({ entrega: { ...(pedido.entrega || {}), efetiva: e.target.value } })} />
                        </label>
                        <span>Itens<strong>{(pedido.itens || []).map((item) => `${item.descricao || item.sku}: ${item.quantidadeEntregue || 0}/${item.quantidade || 0}`).join(" · ") || "—"}</strong></span>
                    </section>
                    <section className="pv-ficha-extra">
                        <h2>Histórico</h2>
                        {(pedido.historico || []).length === 0 && !(financeiro?.caixa || []).length ? <span>Sem alterações registradas.</span> : null}
                        {(pedido.historico || []).map((item, indice) => (
                            <span key={`${item.quando}-${indice}`}>{item.quando}<strong>{item.texto}</strong></span>
                        ))}
                        {(financeiro?.caixa || []).map((mov) => (
                            <span key={`cx-${mov.id}`}>{mov.dataMovimento}<strong>{mov.tipo} {moedaPedido(mov.valor)}</strong></span>
                        ))}
                    </section>
                </>
            ) : null}
        </div>
    );
}

export default function PedidoVenda() {
    const { hash, pathname, search } = useLocation();
    if (pathname === "/vendas" && (!hash || hash === "#")) {
        return <Navigate to={{ pathname: "/vendas", search, hash: "list" }} replace />;
    }
    if (hash === "#add" || hash === "#/add") {
        return <PedidoVendaForm />;
    }
    const formulario = String(hash).match(/^#editar\/([^/?#]+)/);
    if (formulario) {
        return <PedidoVendaForm chave={decodeURIComponent(formulario[1])} />;
    }
    const editar = String(hash).match(/^#edit\/([^/?#]+)/);
    if (editar) {
        return <PedidoEditar chave={decodeURIComponent(editar[1])} />;
    }
    return <ListaPedidos vista="pedidos" />;
}

export function ListaPedidos({ vista = "pedidos" }) {
    const meta = VISTAS[vista] || VISTAS.pedidos;
    const raiz = useRef(null);
    const navigate = useNavigate();
    const { search, pathname, hash } = useLocation();
    const [params] = useSearchParams();
    const abaUrl = params.get("filtro") || new URLSearchParams(search).get("filtro");
    const abasTodas = abasDaVista(meta);
    const [lista, setLista] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busca, setBusca] = useState(() => params.get("q") || "");

    useEffect(() => {
        const q = params.get("q");
        if (q) {
            setBusca(q);
        }
    }, [params]);
    const [aba, setAba] = useState(abaUrl && abasTodas.some((a) => a.id === abaUrl) ? abaUrl : meta.abaPadrao);
    const [aberto, setAberto] = useState(null);
    const [marcados, setMarcados] = useState([]);
    const [aviso, setAviso] = useState("");
    const [trabalhando, setTrabalhando] = useState(false);
    const novoAberto = hash === "#add" || hash === "#/add";
    const [filtros, setFiltros] = useState(filtrosVazios);
    const [rascunho, setRascunho] = useState(filtrosVazios);
    const [periodo, setPeriodo] = useState(periodoPadrao);
    const [rascunhoPeriodo, setRascunhoPeriodo] = useState(periodoPadrao);
    const [rascunhoAba, setRascunhoAba] = useState(aba);
    const [colunas, setColunas] = useState(colunasSalvas);
    const [rascunhoColunas, setRascunhoColunas] = useState(colunasSalvas);
    const [pagina, setPagina] = useState(1);
    const [porPaginaLista, setPorPaginaLista] = useState(20);
    const [ordem, setOrdem] = useState({ campo: "data", dir: "desc" });
    const formVazio = {
        cliente: "",
        clienteId: "",
        origem: "Loja",
        vendedor: "",
        equipe: [],
        poolPct: PCT_COMISSAO_PADRAO,
        valor: "",
        sku: "",
        naturezaOperacaoId: "",
        naturezaOperacao: "",
        cfop: "",
        formaPagamento: ""
    };
    const [form, setForm] = useState(formVazio);
    const contatoUrl = params.get("contato");
    const skuUrl = params.get("sku");
    const querNovo = params.get("novo") === "1";

    function abrirIncluir() {
        setAberto(null);
        navigate({ pathname, search, hash: "add" });
    }

    function fecharIncluir() {
        const next = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
        next.delete("novo");
        navigate({
            pathname,
            search: next.toString() ? `?${next.toString()}` : "",
            hash: "list"
        }, { replace: true });
    }
    const [clientes, setClientes] = useState([]);
    const [produtos, setProdutos] = useState([]);
    const [naturezas, setNaturezas] = useState([]);
    const planilhaRef = useRef(null);
    const periodoInicial = useRef(false);
    const [importando, setImportando] = useState(false);
    const [importadorMassa, setImportadorMassa] = useState(false);
    const olist = vista === "pedidos";

    function filtrosApiPeriodo(periodoAtual) {
        if (!periodoAtual || periodoAtual.modo === "nenhum") {
            return { limit: 1500 };
        }
        const faixa = periodoParaRascunho(periodoAtual);
        return {
            desde: faixa.de || undefined,
            ate: faixa.ate || undefined,
            limit: 8000
        };
    }

    async function carregar(periodoAtual = periodo) {
        setLoading(true);
        try {
            const dados = await listarPedidosVenda(filtrosApiPeriodo(periodoAtual));
            setLista(dados);
            if (olist && !periodoInicial.current) {
                periodoInicial.current = true;
                const padrao = periodoPadrao();
                const temNoMes = dados.some((pedido) => passaPeriodo(pedido, padrao));
                if (!temNoMes && dados.length) {
                    const iso = dados.reduce((max, pedido) => {
                        const dia = isoDate(pedido.data);
                        return dia > max ? dia : max;
                    }, "");
                    if (iso) {
                        const data = new Date(`${iso}T12:00:00`);
                        setPeriodo({ ...padrao, mes: data.getMonth(), ano: data.getFullYear() });
                    }
                }
            }
            setAviso("");
        } catch (erro) {
            console.error(erro);
            setLista([]);
            setAviso("Não foi possível ler os pedidos de venda.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        carregar(periodo);
    }, [periodo.modo, periodo.mes, periodo.ano, periodo.dia, periodo.de, periodo.ate, olist]);

    useEffect(() => {
        listarClientes().then(setClientes).catch(() => setClientes([]));
        listarProdutos().then(setProdutos).catch(() => setProdutos([]));
        listarNaturezasOperacao().then(setNaturezas).catch(() => setNaturezas([]));
        return ouvirPrecos(() => {
            listarProdutos().then(setProdutos).catch(() => {});
        });
    }, []);

    useEffect(() => {
        if (!contatoUrl) {
            return undefined;
        }
        let vivo = true;
        listarClientes().then((cadastro) => {
            if (!vivo) {
                return;
            }
            const contato = (Array.isArray(cadastro) ? cadastro : []).find((item) => String(item.id) === String(contatoUrl));
            if (!contato) {
                return;
            }
            setBusca(contato.nome || "");
            if (querNovo && hash !== "#add" && hash !== "#/add") {
                navigate({ pathname, search, hash: "add" }, { replace: true });
            }
            const sugestao = sugerirNatureza(contato, naturezas);
            const vendedorContato = contato.vendedor
                ? [linhaVendedor({ funcId: contato.vendedorId || contato.vendedor, nome: contato.vendedor })]
                : [];
            setForm((atual) => ({
                ...atual,
                clienteId: contato.id,
                cliente: contato.nome || "",
                naturezaOperacaoId: sugestao.naturezaId || "",
                naturezaOperacao: sugestao.nome || "",
                cfop: sugestao.cfop || "",
                vendedor: contato.vendedor || atual.vendedor,
                equipe: vendedorContato.length ? vendedorContato : atual.equipe
            }));
        }).catch(() => {});
        return () => {
            vivo = false;
        };
    }, [contatoUrl, naturezas, querNovo, hash, pathname, search, navigate]);

    useEffect(() => {
        if (!skuUrl) {
            return;
        }
        setForm((atual) => (atual.sku ? atual : { ...atual, sku: skuUrl }));
    }, [skuUrl]);

    useEffect(() => {
        function fechar(ev) {
            if (raiz.current && !raiz.current.contains(ev.target)) {
                setAberto(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    const filtrados = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista.filter((pedido) => {
            if (ehDevolucao(pedido)) {
                return false;
            }
            const p = marcarIncompleto(pedido, clientes);
            if (!passaAbaPedido(p, aba)) {
                return false;
            }
            if (olist && !passaPeriodo(p, periodo)) {
                return false;
            }
            if (filtros.origem && p.origem !== filtros.origem) {
                return false;
            }
            if (filtros.estoque === "nao" && p.estoqueLancado) {
                return false;
            }
            if (filtros.estoque === "sim" && !p.estoqueLancado) {
                return false;
            }
            if (filtros.contas === "nao" && p.contasLancadas) {
                return false;
            }
            if (filtros.contas === "sim" && !p.contasLancadas) {
                return false;
            }
            if (filtros.vendedor && String(p.vendedor || "").toLowerCase() !== filtros.vendedor.toLowerCase()) {
                return false;
            }
            if (filtros.marcador && !String(p.marcadores || "").toLowerCase().includes(filtros.marcador.toLowerCase())) {
                return false;
            }
            if (filtros.envio && String(p.formaEnvio || "") !== filtros.envio) {
                return false;
            }
            if (filtros.cidade && cidadePedido(p, clientes).toLowerCase() !== filtros.cidade.toLowerCase()) {
                return false;
            }
            if (filtros.pagamento === "não lançado") {
                if (p.contasLancadas || statusPagamento(p) === "recebido" || statusPagamento(p) === "parcial") {
                    return false;
                }
            } else if (filtros.pagamento && statusPagamento(p) !== filtros.pagamento) {
                return false;
            }
            if (filtros.formaPagamento && String(p.formaPagamento || "") !== filtros.formaPagamento) {
                return false;
            }
            if (filtros.entrega && String(p.situacaoEntrega || "pendente") !== filtros.entrega) {
                return false;
            }
            if (filtros.sku) {
                const sku = filtros.sku.toLowerCase();
                const hit = (p.itens || []).some((item) => String(item.sku || item.descricao || "").toLowerCase().includes(sku));
                if (!hit) {
                    return false;
                }
            }
            return pedidoCombinaBusca(p, termo, clientes);
        }).sort((a, b) => {
            const dir = ordem.dir === "asc" ? 1 : -1;
            const valor = (pedido) => {
                if (ordem.campo === "total") return Number(pedido.valor || 0);
                if (ordem.campo === "numero") return Number(pedido.numero) || String(pedido.numero || "");
                if (ordem.campo === "cliente") return String(pedido.cliente || "").toLowerCase();
                if (ordem.campo === "data") return new Date(pedido.data || 0).getTime();
                return String(pedido[ordem.campo] || "").toLowerCase();
            };
            const va = valor(a);
            const vb = valor(b);
            if (va < vb) return -1 * dir;
            if (va > vb) return 1 * dir;
            return 0;
        });
    }, [lista, busca, aba, filtros, periodo, olist, clientes, ordem]);

    const contagens = useMemo(() => {
        const base = lista.filter((p) => {
            if (ehDevolucao(p)) {
                return false;
            }
            if (olist && !passaPeriodo(p, periodo)) {
                return false;
            }
            if (filtros.origem && p.origem !== filtros.origem) {
                return false;
            }
            return pedidoCombinaBusca(p, busca.trim().toLowerCase(), clientes);
        });
        const mapa = {};
        abasTodas.forEach((item) => {
            mapa[item.id] = base.filter((p) => passaAbaPedido(marcarIncompleto(p, clientes), item.id)).length;
        });
        return mapa;
    }, [lista, busca, filtros.origem, periodo, olist, abasTodas, clientes]);


    const porPagina = olist ? porPaginaLista : POR_PAGINA;
    const paginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
    const paginaAtual = Math.min(pagina, paginas);
    const visiveis = filtrados.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);

    useEffect(() => {
        setPagina(1);
    }, [aba, busca, filtros, periodo, porPaginaLista]);

    function escolherAba(id) {
        setAba(id);
        setMarcados([]);
        const next = new URLSearchParams(params);
        if (id === meta.abaPadrao) {
            next.delete("filtro");
        } else {
            next.set("filtro", id);
        }
        navigate({
            pathname,
            search: next.toString() ? `?${next.toString()}` : "",
            hash: hash || "list"
        }, { replace: true });
    }

    function limparLista() {
        setFiltros(filtrosVazios());
        setRascunho(filtrosVazios());
        setBusca("");
        setPeriodo(periodoPadrao());
        setRascunhoPeriodo(periodoPadrao());
        setRascunhoAba(meta.abaPadrao);
        escolherAba(meta.abaPadrao);
        setAberto(null);
    }

    function toggleMarca(id) {
        setMarcados((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));
    }

    function marcarPagina() {
        const ids = visiveis.map((p) => p.id);
        const todos = ids.length > 0 && ids.every((id) => marcados.includes(id));
        setMarcados(todos ? marcados.filter((id) => !ids.includes(id)) : [...new Set([...marcados, ...ids])]);
    }

    function visivel(id) {
        return colunas.includes(id);
    }

    function falar(msg) {
        setAviso(msg);
        setAberto(null);
    }

    async function gerarNfeHomolog(pedido) {
        if (!pedido?.id) {
            falar("Pedido sem id.");
            return;
        }
        if (notaFiscalPedido(pedido)) {
            falar(`Pedido ${pedido.numero} já possui nota fiscal.`);
            return;
        }
        setTrabalhando(true);
        setAberto(null);
        try {
            const ret = await emitirNfeHomologPedido(pedido.id);
            if (ret?.ok) {
                await atualizarPedidoVenda(pedido.id, {
                    ...pedido,
                    notaFiscal: String(ret.numero || ret.id || ""),
                    situacaoNf: String(ret.cStat) === "100" ? "autorizada" : "rejeitada"
                });
                await carregar();
                setAviso(`NF-e homolog ${ret.numero} ${String(ret.cStat) === "100" ? "autorizada" : "não autorizada"} (cStat ${ret.cStat}) — pedido ${pedido.numero}.`);
                navigate(ROTAS.NOTAS_FISCAIS);
            } else {
                setAviso(ret?.mensagem || `Falha ao emitir NF-e do pedido ${pedido.numero}.`);
            }
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || erro?.message || "Não foi possível emitir a NF-e.");
        } finally {
            setTrabalhando(false);
        }
    }

    async function gerarNfceHomolog(pedido) {
        if (!pedido?.id) {
            falar("Pedido sem id.");
            return;
        }
        if (notaFiscalPedido(pedido)) {
            falar(`Pedido ${pedido.numero} já possui nota fiscal.`);
            return;
        }
        setTrabalhando(true);
        setAberto(null);
        try {
            const ret = await emitirNfceHomologPedido(pedido.id);
            if (ret?.ok) {
                await atualizarPedidoVenda(pedido.id, {
                    ...pedido,
                    notaFiscal: String(ret.numero || ret.id || ""),
                    situacaoNf: String(ret.cStat) === "100" ? "autorizada" : "rejeitada"
                });
                await carregar();
                setAviso(`NFC-e homolog ${ret.numero} ${String(ret.cStat) === "100" ? "autorizada" : "não autorizada"} (cStat ${ret.cStat}) — pedido ${pedido.numero}.`);
                navigate(ROTAS.NOTAS_FISCAIS_CONSUMIDOR);
            } else {
                setAviso(ret?.mensagem || `Falha ao emitir NFC-e do pedido ${pedido.numero}.`);
            }
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || erro?.message || "Não foi possível emitir a NFC-e.");
        } finally {
            setTrabalhando(false);
        }
    }

    function exportarPlanilha(formato = "xls", origem) {
        const base = origem || (filtrados.length ? filtrados : lista);
        exportarPlanilhaPedidos(base, formato);
        falar(formato === "csv" ? "CSV de pedidos exportado." : "Planilha de pedidos exportada.");
        setAberto(null);
    }

    async function importarExcel(arquivo) {
        if (!arquivo) {
            return;
        }
        setImportando(true);
        try {
            const itens = await lerPlanilhaPedidos(arquivo);
            if (!itens.length) {
                setAviso("A planilha não tem pedidos com número ou cliente.");
                return;
            }
            const resumo = await importarPedidosLote(itens);
            await carregar();
            const falhas = resumo.erros ? `, ${resumo.erros} com erro` : "";
            setAviso(`${arquivo.name}: ${resumo.novos} novos, ${resumo.atualizados} atualizados${falhas}.`);
        } catch (erro) {
            console.error(erro);
            setAviso(erro?.response?.data?.mensagem || erro?.message || "Não foi possível importar a planilha.");
        } finally {
            setImportando(false);
            setAberto(null);
            if (planilhaRef.current) {
                planilhaRef.current.value = "";
            }
        }
    }

    async function lancarSelecionados() {
        const ids = filtrados.filter((p) => marcados.includes(p.id) && !p.estoqueLancado).map((p) => p.id);
        if (!ids.length) {
            setAviso("Selecione pedidos com estoque ainda não lançado.");
            return;
        }
        setTrabalhando(true);
        try {
            const resumo = await lancarEstoquePedidos(ids);
            await carregar();
            setMarcados([]);
            const extra = (resumo.mensagens || []).slice(0, 3).join(" ");
            setAviso(`${resumo.ok} estoque(s) lançado(s)${resumo.erros ? `, ${resumo.erros} com erro.` : "."}${extra ? ` ${extra}` : ""}`);
        } finally {
            setTrabalhando(false);
        }
    }

    async function cortarFretePedido(pedido) {
        const frete = Number(pedido?.freteCliente || 0);
        if (!pedido?.id) {
            falar("Pedido sem id.");
            return;
        }
        if (!frete) {
            falar(`Pedido ${pedido.numero} não tem frete para cortar.`);
            return;
        }
        if (!window.confirm(`Remover o frete de ${moedaPedido(frete)} do pedido ${pedido.numero}?`)) {
            return;
        }
        setTrabalhando(true);
        try {
            await atualizarPedidoVenda(pedido.id, {
                ...pedido,
                freteCliente: 0,
                valor: Math.max(0, Number(pedido.valor || 0) - frete),
                historico: [...(pedido.historico || []), {
                    quando: new Date().toISOString(),
                    tipo: "frete",
                    texto: "Frete cortado",
                    usuario: "operador"
                }]
            });
            await carregar();
            falar(`Frete cortado no pedido ${pedido.numero}.`);
        } catch {
            falar("Não foi possível cortar o frete.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function cortarFretesSelecionados() {
        if (!selecionados.length) {
            falar("Selecione os pedidos.");
            return;
        }
        if (!window.confirm(`Remover o frete de ${selecionados.length} pedido(s) selecionado(s)?`)) {
            return;
        }
        setTrabalhando(true);
        let ok = 0;
        try {
            for (const pedido of selecionados) {
                const frete = Number(pedido.freteCliente || 0);
                if (!frete) {
                    continue;
                }
                await atualizarPedidoVenda(pedido.id, {
                    ...pedido,
                    freteCliente: 0,
                    valor: Math.max(0, Number(pedido.valor || 0) - frete)
                });
                ok += 1;
            }
            await carregar();
            setMarcados([]);
            falar(ok ? `Frete cortado em ${ok} pedido(s).` : "Nenhum pedido selecionado tinha frete.");
        } catch {
            falar("Não foi possível cortar os fretes.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function gerarNfceSelecionados() {
        const alvos = selecionados.filter((pedido) => !notaFiscalPedido(pedido));
        if (!alvos.length) {
            falar("Selecione pedidos sem nota fiscal.");
            return;
        }
        if (!window.confirm(`Emitir NFC-e de homologação para ${alvos.length} pedido(s)?`)) {
            return;
        }
        setTrabalhando(true);
        let ok = 0;
        let erros = 0;
        try {
            for (const pedido of alvos) {
                const ret = await emitirNfceHomologPedido(pedido.id);
                if (ret?.ok) {
                    await atualizarPedidoVenda(pedido.id, {
                        ...pedido,
                        notaFiscal: String(ret.numero || ret.id || ""),
                        situacaoNf: String(ret.cStat) === "100" ? "autorizada" : "rejeitada"
                    });
                    ok += 1;
                } else {
                    erros += 1;
                }
            }
            await carregar();
            setMarcados([]);
            falar(`${ok} NFC-e emitida(s)${erros ? `, ${erros} com falha` : ""}.`);
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function lancarUm(pedido) {
        setTrabalhando(true);
        try {
            const resumo = await lancarEstoquePedido(pedido.id);
            await carregar();
            setAviso(resumo.ok ? `Estoque lançado em ${pedido.numero}.` : resumo.mensagem || "Não foi possível lançar o estoque.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function lancarContasSelecionados() {
        const alvos = filtrados.filter((p) => marcados.includes(p.id) && !p.contasLancadas);
        if (!alvos.length) {
            setAviso("Selecione pedidos sem contas lançadas.");
            return;
        }
        setTrabalhando(true);
        try {
            for (const pedido of alvos) {
                await lancarContasPedido(pedido.id, {
                    formaPagamento: pedido.formaPagamento,
                    condicaoPagamento: pedido.condicaoPagamento,
                    parcelas: pedido.parcelas,
                    pagamentos: pedido.pagamentos
                });
            }
            await carregar();
            setMarcados([]);
            setAviso("Contas lançadas.");
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível lançar as contas.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function lancarContas(pedido) {
        setTrabalhando(true);
        try {
            await lancarContasPedido(pedido.id, {
                formaPagamento: pedido.formaPagamento,
                condicaoPagamento: pedido.condicaoPagamento,
                parcelas: pedido.parcelas,
                intervaloDias: pedido.intervaloDias,
                primeiroVencimento: pedido.primeiroVencimento,
                valorRecebido: pedido.valorRecebido,
                pagamentos: pedido.pagamentos
            });
            await carregar();
            setAviso(`Contas lançadas em ${pedido.numero}.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível lançar as contas.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function estornarContas(pedido) {
        if (!window.confirm(`Estornar as contas do pedido ${pedido.numero}?`)) {
            return;
        }
        setTrabalhando(true);
        try {
            await estornarContasPedido(pedido.id);
            await carregar();
            setAviso(`Contas estornadas em ${pedido.numero}.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível estornar as contas.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function estornarEstoque(pedido) {
        if (!window.confirm(`Estornar o estoque do pedido ${pedido.numero}?`)) {
            return;
        }
        setTrabalhando(true);
        try {
            await estornarEstoquePedido(pedido.id);
            await carregar();
            setAviso(`Estoque estornado em ${pedido.numero}.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível estornar o estoque.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function cancelarPedido(pedido) {
        if (!window.confirm(`Cancelar o pedido ${pedido.numero}? Estoque e contas serão estornados.`)) {
            return;
        }
        setTrabalhando(true);
        try {
            await cancelarPedidoVenda(pedido.id);
            await carregar();
            setAviso(`Pedido ${pedido.numero} cancelado.`);
        } catch (erro) {
            setAviso(erro?.response?.data?.mensagem || "Não foi possível cancelar o pedido.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function mudarFlag(pedido, flags, mensagem) {
        setTrabalhando(true);
        try {
            await marcarFlagsPedido(pedido.id, flags);
            await carregar();
            if (mensagem) {
                setAviso(mensagem);
            }
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function aplicarFlagsSelecionados(flags, mensagem) {
        const ids = filtrados.filter((p) => marcados.includes(p.id)).map((p) => p.id);
        if (!ids.length) {
            setAviso("Selecione ao menos um pedido.");
            return;
        }
        setTrabalhando(true);
        try {
            for (const id of ids) {
                await marcarFlagsPedido(id, flags);
            }
            await carregar();
            setMarcados([]);
            setAviso(mensagem);
            setAberto(null);
        } finally {
            setTrabalhando(false);
        }
    }

    async function enviarParaExpedicao(pedidos, mensagem) {
        const alvos = (Array.isArray(pedidos) ? pedidos : [pedidos]).filter((pedido) => pedido?.id);
        if (!alvos.length) {
            setAviso("Selecione ao menos um pedido.");
            return;
        }
        setTrabalhando(true);
        try {
            for (const pedido of alvos) {
                await atualizarPedidoVenda(pedido.id, {
                    ...pedido,
                    separacao: "SEPARADO",
                    embalagem: "EMBALADO",
                    expedicao: "PENDENTE"
                });
            }
            await carregar();
            setMarcados([]);
            setAviso(mensagem);
            setAberto(null);
        } finally {
            setTrabalhando(false);
        }
    }

    async function gerarOsPedido(pedido) {
        setTrabalhando(true);
        try {
            if (pedido.osId) {
                navigate({ pathname: ROTAS.ORDEM_SERVICO, hash: `edit/${pedido.osId}` });
                return;
            }
            const salvo = await salvarOS({
                ...osVazia(),
                clienteId: pedido.clienteId || "",
                cliente: pedido.cliente,
                descricao: (pedido.itens || []).map((item) => `${item.quantidade || 1} × ${item.descricao || item.sku || "item"}`).join("; ") || `Pedido ${pedido.numero}`,
                valor: Number(pedido.valor || 0),
                status: "EM_ABERTO",
                vendedor: pedido.vendedor || "",
                observacoes: `Gerada a partir do pedido ${pedido.numero}`,
                itens: pedido.itens || [],
                origemVenda: true,
                pedidoVendaId: pedido.id || null,
                pedidoNumero: String(pedido.numero || ""),
                vendaTinyId: String(pedido.olistId || "")
            });
            const historico = [...(pedido.historico || []), {
                quando: new Date().toISOString(),
                tipo: "os",
                texto: `Ordem de serviço ${salvo.numero || salvo.id} vinculada`,
                usuario: "operador"
            }];
            await atualizarPedidoVenda(pedido.id, {
                ...pedido,
                osId: salvo.id,
                osNumero: String(salvo.numero || salvo.id),
                historico
            });
            setAviso(`OS ${salvo.numero || salvo.id} gerada`);
            navigate({ pathname: ROTAS.ORDEM_SERVICO, hash: `edit/${salvo.id}` });
        } catch {
            setAviso("Não foi possível gerar a OS.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    async function clonarPedido(pedido) {
        setTrabalhando(true);
        try {
            const salvo = await salvarPedidoVenda({
                ...pedido,
                id: undefined,
                numero: undefined,
                status: "EM_ABERTO",
                estoqueLancado: false,
                contasLancadas: false,
                separacao: "PENDENTE",
                expedicao: "PENDENTE",
                data: new Date().toISOString()
            });
            await carregar();
            setAviso(`Pedido ${salvo.numero} clonado.`);
        } catch {
            setAviso("Não foi possível clonar o pedido.");
        } finally {
            setTrabalhando(false);
            setAberto(null);
        }
    }

    function escolherClientePedido(id) {
        const c = clientes.find((item) => String(item.id) === String(id));
        if (!c) {
            setForm((a) => ({
                ...a,
                clienteId: "",
                cliente: "",
                naturezaOperacaoId: "",
                naturezaOperacao: "",
                cfop: ""
            }));
            return;
        }
        const sugestao = sugerirNatureza(c, naturezas);
        const vendedorContato = c.vendedor
            ? [linhaVendedor({ funcId: c.vendedorId || c.vendedor, nome: c.vendedor })]
            : [];
        setForm((a) => ({
            ...a,
            clienteId: c.id,
            cliente: c.nome,
            naturezaOperacaoId: sugestao.naturezaId || "",
            naturezaOperacao: sugestao.nome || "",
            cfop: sugestao.cfop || "",
            vendedor: c.vendedor || a.vendedor,
            equipe: vendedorContato.length ? vendedorContato : a.equipe
        }));
    }

    async function criarPedido() {
        if (!form.clienteId && !form.cliente.trim()) {
            setAviso("Informe o cliente.");
            return;
        }
        setTrabalhando(true);
        try {
            const salvo = await salvarPedidoVenda({
                clienteId: form.clienteId || null,
                cliente: form.cliente.trim(),
                origem: form.origem,
                vendedor: nomesEquipe(form.equipe) || form.vendedor.trim() || "Loja",
                vendedores: form.equipe,
                poolPct: form.poolPct,
                valor: Number(form.valor || 0),
                status: "APROVADO",
                estoqueLancado: false,
                contasLancadas: false,
                separacao: "PENDENTE",
                expedicao: "PENDENTE",
                marcadores: "1ª venda",
                naturezaOperacaoId: form.naturezaOperacaoId || null,
                naturezaOperacao: form.naturezaOperacao,
                cfop: form.cfop,
                formaPagamento: form.formaPagamento,
                pagamento: form.formaPagamento ? "aguardando recebimento" : "",
                data: new Date().toISOString(),
                itens: form.sku.trim() ? [{ sku: form.sku.trim(), descricao: form.sku.trim(), quantidade: 1 }] : []
            });
            registrarComissaoVenda({
                equipe: form.equipe,
                pedido: salvo.numero,
                cliente: form.cliente.trim(),
                valorVenda: Number(form.valor || 0),
                origem: "Pedido",
                poolPct: form.poolPct
            });
            setForm(formVazio);
            await carregar();
            setAba("estoque-nao");
            setMarcados([]);
            const next = new URLSearchParams(params);
            next.delete("novo");
            next.set("filtro", "estoque-nao");
            navigate({
                pathname,
                search: `?${next.toString()}`,
                hash: "list"
            }, { replace: true });
            setAviso("Pedido incluído com estoque ainda não lançado.");
        } finally {
            setTrabalhando(false);
        }
    }

    const mesPadrao = periodoPadrao();
    const precisaLimpar = Boolean(
        busca
        || aba !== meta.abaPadrao
        || filtros.origem || filtros.estoque || filtros.contas || filtros.vendedor || filtros.marcador || filtros.envio || filtros.sku || filtros.cidade || filtros.pagamento
        || filtros.formaPagamento || filtros.entrega
        || periodo.modo !== mesPadrao.modo
        || periodo.de !== mesPadrao.de
        || periodo.ate !== mesPadrao.ate
    );
    const selecionados = filtrados.filter((p) => marcados.includes(p.id));
    const pendentesEstoque = selecionados.filter((p) => !p.estoqueLancado);
    const totalLista = filtrados.reduce((acc, p) => acc + Number(p.valor || 0), 0);
    const vendedores = [...new Set(lista.map((p) => p.vendedor).filter(Boolean))];
    const marcadores = [...new Set(lista.flatMap((p) => String(p.marcadores || "").split(/[,;]/).map((t) => t.trim()).filter(Boolean)))];
    const cidades = [...new Set(lista.map((p) => cidadePedido(p, clientes)).filter(Boolean))];
    const chips = ORDEM_CHIPS.map((id) => meta.abas.find((item) => item.id === id)).filter(Boolean);
    const inicioPagina = filtrados.length ? (paginaAtual - 1) * porPagina + 1 : 0;
    const fimPagina = Math.min(paginaAtual * porPagina, filtrados.length);

    function menuLinha(pedido) {
        return (
            <div className="ctt-menu is-row pv-menu-olist">
                <p className="pv-menu-tit">Nº {pedido.numero} · {pedido.cliente}</p>
                <button type="button" onClick={() => navigate(rotaEditarPedido(pedido))}>editar alguns dados</button>
                <button type="button" disabled={trabalhando} onClick={() => gerarNfeHomolog(pedido)}>gerar nota fiscal (homolog)</button>
                <button type="button" disabled={trabalhando} onClick={() => gerarNfceHomolog(pedido)}>gerar NFC-e (homolog)</button>
                <button type="button" onClick={() => navigate(ROTAS.NFS)}>gerar nota de serviço</button>
                <button type="button" disabled={trabalhando} onClick={() => gerarOsPedido(pedido)}>gerar ordem de serviço</button>
                {pedido.contasLancadas ? (
                    <button type="button" disabled={trabalhando} onClick={() => estornarContas(pedido)}>estornar contas</button>
                ) : (
                    <button type="button" disabled={trabalhando} onClick={() => lancarContas(pedido)}>lançar contas</button>
                )}
                {pedido.estoqueLancado ? (
                    <button type="button" disabled={trabalhando} onClick={() => estornarEstoque(pedido)}>estornar estoque</button>
                ) : (
                    <button type="button" disabled={trabalhando} onClick={() => lancarUm(pedido)}>lançar estoque</button>
                )}
                <button type="button" onClick={() => navigate(`${ROTAS.PEDIDO_VENDA}#editar/${pedido.numero}`)}>editar pedido</button>
                <button type="button" disabled={trabalhando} onClick={() => cancelarPedido(pedido)}>cancelar venda</button>
                <button type="button" onClick={() => navigate(ROTAS.ORDENS_COMPRA)}>gerar ordem de compra</button>
                <button type="button" onClick={() => {
                    const url = `${window.location.origin}${rotaEditarPedido(pedido)}`;
                    navigator.clipboard?.writeText(url).then(() => falar("Link do pedido copiado.")).catch(() => falar(url));
                }}>compartilhar</button>
                <button type="button" disabled={trabalhando} onClick={() => clonarPedido(pedido)}>clonar venda</button>
                <button type="button" onClick={() => navigate(`${ROTAS.DEVOLUCOES}?pedido=${pedido.id}`)}>devolver produtos</button>
                <button type="button" onClick={() => window.print()}>imprimir etiqueta com clique</button>
                <button type="button" onClick={() => window.print()}>imprimir</button>
                <button type="button" onClick={() => window.print()}>salvar em PDF</button>
                <button type="button" onClick={() => window.print()}>imprimir carnê</button>
                <button type="button" onClick={() => window.print()}>imprimir pedido para produção</button>
                <button type="button" onClick={() => navigate(rotaOrdemDoPedido(pedido))}>gerar ordem de produção</button>
                <button type="button" disabled={trabalhando} onClick={() => cortarFretePedido(pedido)}>cortar fretes</button>
                <button type="button" onClick={() => navigate(`${ROTAS.SEPARACAO}/${pedido.id}`)}>bipar pedido</button>
                {pedido.separacao !== "SEPARADO" ? (
                    <button type="button" onClick={() => mudarFlag(pedido, { separacao: pedido.separacao === "SEPARANDO" ? "SEPARADO" : "SEPARANDO" }, `Separação atualizada em ${pedido.numero}.`)}>
                        {pedido.separacao === "SEPARANDO" ? "marcar separado" : "enviar para separação"}
                    </button>
                ) : null}
                {pedido.expedicao !== "DESPACHADO" ? (
                    <button type="button" onClick={() => enviarParaExpedicao(pedido, `Pedido ${pedido.numero} na fila de coleta.`)}>enviar para expedição</button>
                ) : null}
                <button type="button" onClick={() => {
                    const url = rotaRastreio(pedido.rastreio);
                    if (url) {
                        window.open(url, "_blank", "noopener");
                        return;
                    }
                    falar("Informe o código de rastreio no pedido.");
                }}>enviar código de rastreio</button>
                <button type="button" onClick={() => falar("Ocorrências do pedido.")}>ocorrências</button>
                <button type="button" onClick={() => mudarFlag(pedido, { status: "FATURADO" }, `Situação de ${pedido.numero} alterada.`)}>alterar situação</button>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="os-page pv2">
                <p>Carregando pedidos de venda...</p>
            </div>
        );
    }

    if (olist) {
        const mesAtivo = periodo.modo === "mes";
        return (
            <div className="os-page pv-page pv2 has-pager" ref={raiz}>
                <nav className="pv2-crumb">
                    <Link to="/index">Início</Link>
                    <span>›</span>
                    <Link to="/dashboard#/vendas">Vendas</Link>
                    <span>›</span>
                    <Link to="/vendas#list" aria-current="page">Pedidos de venda</Link>
                </nav>

                <header className="pv2-head">
                    <div>
                        <h1><ShoppingCart size={26} /> Pedidos de venda</h1>
                        <p>Gerencie e acompanhe todos os pedidos de venda da sua empresa.</p>
                        {aviso ? <p className="pv2-aviso">{aviso}</p> : null}
                    </div>
                    <div className="pv2-tools">
                        <div className="pv2-actions">
                            <button type="button" className="pv2-acao" onClick={() => { setAberto(null); window.print(); }}>
                                <Printer size={15} /> imprimir
                            </button>
                            <button type="button" className="pv2-acao" onClick={() => navigate(ROTAS.INTEGRACOES)}>
                                <Download size={15} /> receber do e-commerce
                            </button>
                            <button type="button" className="pv2-incluir" onClick={abrirIncluir}>
                                incluir pedido
                            </button>
                            <div className="ctt-drop">
                                <button
                                    type="button"
                                    className={`pv2-mais${aberto === "topo-mais" ? " is-on" : ""}`}
                                    aria-expanded={aberto === "topo-mais"}
                                    onClick={() => setAberto(aberto === "topo-mais" ? null : "topo-mais")}
                                >
                                    mais ações
                                    <MoreHorizontal size={16} />
                                </button>
                                {aberto === "topo-mais" ? (
                                    <div className="ctt-menu pv-topo-mais">
                                        <button type="button" onClick={() => { navigate(ROTAS.INTEGRACOES); setAberto(null); }}>
                                            <Download size={15} /> receber pedidos do e-commerce
                                        </button>
                                        <button type="button" onClick={() => { navigate(ROTAS.INTEGRACOES); setAberto(null); }}>
                                            <Upload size={15} /> importar pedidos do e-commerce
                                        </button>
                                        <button type="button" onClick={() => { navigate(ROTAS.INTEGRACOES); setAberto(null); }}>
                                            <RefreshCw size={15} /> atualizar situação de envio dos pedidos
                                        </button>
                                        <button type="button" onClick={() => { navigate(ROTAS.MULTI_EMPRESAS); setAberto(null); }}>
                                            <Store size={15} /> consultar pedidos multiempresa
                                        </button>
                                        <hr />
                                        <button type="button" onClick={() => { window.print(); setAberto(null); }}>
                                            <Printer size={15} /> imprimir relatório
                                        </button>
                                        <hr />
                                        <button type="button" onClick={() => exportarPlanilha("xls")}>
                                            <FileSpreadsheet size={15} /> exportar pedidos para planilha
                                        </button>
                                        <button type="button" disabled={importando} onClick={() => { planilhaRef.current?.click(); setAberto(null); }}>
                                            <FileSpreadsheet size={15} /> {importando ? "importando planilha…" : "importar pedidos de uma planilha"}
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>
                </header>

                <input
                    ref={planilhaRef}
                    type="file"
                    accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    hidden
                    onChange={(e) => importarExcel(e.target.files?.[0])}
                />

                <div className="pv2-barra">
                <div className="pv2-busca">
                    <input
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape") {
                                setBusca("");
                            }
                        }}
                        placeholder="Pesquise por cliente, nº do pedido, CPF/CNPJ ou produto..."
                        aria-label="Pesquisar pedidos"
                        autoComplete="off"
                    />
                    {busca ? (
                        <button type="button" className="pv2-busca-limpar" onClick={() => setBusca("")} aria-label="Limpar busca">
                            <X size={14} />
                        </button>
                    ) : null}
                    <Search size={16} />
                </div>
                <div className="pv2-filters">
                            <div className="ctt-drop">
                                <button
                                    type="button"
                                    className={`pv2-ghost${mesAtivo ? " is-on" : ""}`}
                                    onClick={() => {
                                        setRascunhoPeriodo(periodo);
                                        setAberto(aberto === "mes" ? null : "mes");
                                    }}
                                >
                                    <CalendarDays size={15} />
                                    {periodo.modo === "mes" ? `${MESES[periodo.mes]} ${periodo.ano}` : rotuloPeriodo(periodo)}
                                </button>
                                {aberto === "mes" ? (
                                    <div className="ctt-menu ctt-menu-form os-periodo">
                                        <div className="pv-periodo-tabs">
                                            <button type="button" className={rascunhoPeriodo.campo === "venda" ? "is-on" : ""} onClick={() => setRascunhoPeriodo((a) => ({ ...a, campo: "venda" }))}>data venda</button>
                                            <button type="button" className={rascunhoPeriodo.campo === "faturamento" ? "is-on" : ""} onClick={() => setRascunhoPeriodo((a) => ({ ...a, campo: "faturamento" }))}>data faturamento</button>
                                        </div>
                                        <div className="os-periodo-modos">
                                            {[
                                                ["nenhum", "sem filtro"],
                                                ["dia", "do dia"],
                                                ["mes", "do mês"],
                                                ["intervalo", "do intervalo"]
                                            ].map(([id, nome]) => (
                                                <button key={id} type="button" className={rascunhoPeriodo.modo === id ? "is-on" : ""} onClick={() => setRascunhoPeriodo((a) => ({ ...a, modo: id }))}>{nome}</button>
                                            ))}
                                        </div>
                                        {rascunhoPeriodo.modo === "mes" ? (
                                            <div className="os-mes-nav">
                                                <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarMes(a, -1))}>‹</button>
                                                <strong>{MESES[rascunhoPeriodo.mes]} {rascunhoPeriodo.ano}</strong>
                                                <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarMes(a, 1))}>›</button>
                                            </div>
                                        ) : null}
                                        {rascunhoPeriodo.modo === "dia" ? (
                                            <div className="os-mes-nav">
                                                <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarDia(a, -1))}>‹</button>
                                                <input type="date" value={rascunhoPeriodo.dia} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, dia: e.target.value }))} />
                                                <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarDia(a, 1))}>›</button>
                                            </div>
                                        ) : null}
                                        {rascunhoPeriodo.modo === "intervalo" ? (
                                            <div className="os-intervalo">
                                                <input type="date" value={rascunhoPeriodo.de} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, de: e.target.value }))} />
                                                <input type="date" value={rascunhoPeriodo.ate} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, ate: e.target.value }))} />
                                            </div>
                                        ) : null}
                                        <div className="ctt-menu-acoes">
                                            <button type="button" className="pv2-cta" onClick={() => { setPeriodo(rascunhoPeriodo); setAberto(null); }}>aplicar</button>
                                            <button type="button" className="pv2-ghost" onClick={() => setAberto(null)}>cancelar</button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                            <div className="ctt-drop">
                                <button
                                    type="button"
                                    className={`pv2-ghost pv2-filtros-btn${aberto === "filtros" ? " is-on" : ""}`}
                                    onClick={() => {
                                        const abrindo = aberto !== "filtros";
                                        if (abrindo) {
                                            setRascunho(filtros);
                                            setRascunhoPeriodo(periodoParaRascunho(periodo));
                                            setRascunhoAba(aba);
                                        }
                                        setAberto(abrindo ? "filtros" : null);
                                    }}
                                >
                                    <SlidersHorizontal size={15} /> Filtros
                                </button>
                                {aberto === "filtros" ? (
                                    <div className="ctt-menu pv2-filtros-painel">
                                        <header className="pv2-filtros-topo">
                                            <span className="pv2-filtros-icone" aria-hidden="true"><Filter size={18} /></span>
                                            <div>
                                                <strong>Filtros de pedidos</strong>
                                                <p>Filtre e encontre os pedidos que deseja visualizar.</p>
                                            </div>
                                            <button
                                                type="button"
                                                className="pv2-filtros-limpar"
                                                onClick={() => {
                                                    setRascunho(filtrosVazios());
                                                    setRascunhoPeriodo({ ...periodoPadrao(), modo: "nenhum", de: "", ate: "" });
                                                    setRascunhoAba(meta.abaPadrao);
                                                }}
                                            >
                                                <Trash2 size={14} /> Limpar todos
                                            </button>
                                        </header>
                                        <div className="pv2-filtros-grade">
                                            <label>
                                                <span><UserRound size={15} /> Vendedor</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.vendedor} onChange={(e) => setRascunho((a) => ({ ...a, vendedor: e.target.value }))}>
                                                        <option value="">Nome do vendedor</option>
                                                        {vendedores.map((v) => <option key={v} value={v}>{v}</option>)}
                                                    </select>
                                                    <small>Selecione um vendedor</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><Store size={15} /> E-commerce</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.origem} onChange={(e) => setRascunho((a) => ({ ...a, origem: e.target.value }))}>
                                                        <option value="">Selecione</option>
                                                        {ORIGENS_PEDIDO.map((origem) => <option key={origem} value={origem}>{origem}</option>)}
                                                    </select>
                                                    <small>Todos os marketplaces</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><FileText size={15} /> Recebimento</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.pagamento} onChange={(e) => setRascunho((a) => ({ ...a, pagamento: e.target.value }))}>
                                                        <option value="">Todos</option>
                                                        <option value="não lançado">Não lançado</option>
                                                        <option value="aguardando recebimento">Aguardando recebimento</option>
                                                        <option value="parcial">Parcial</option>
                                                        <option value="recebido">Recebido</option>
                                                        <option value="inadimplente">Inadimplente</option>
                                                    </select>
                                                    <small>Status de recebimento</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><CreditCard size={15} /> Forma de pagamento</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.formaPagamento} onChange={(e) => setRascunho((a) => ({ ...a, formaPagamento: e.target.value }))}>
                                                        <option value="">Todas</option>
                                                        {FORMAS_PAGAMENTO.map((forma) => <option key={forma} value={forma}>{forma}</option>)}
                                                    </select>
                                                    <small>Forma usada no pedido</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><Package size={15} /> Entrega</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.entrega} onChange={(e) => setRascunho((a) => ({ ...a, entrega: e.target.value }))}>
                                                        <option value="">Todas</option>
                                                        <option value="pendente">Pendente</option>
                                                        <option value="parcial">Parcial</option>
                                                        <option value="entregue">Entregue</option>
                                                        <option value="retirado">Retirado</option>
                                                    </select>
                                                    <small>Situação da entrega</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><Package size={15} /> Estoque</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.estoque} onChange={(e) => setRascunho((a) => ({ ...a, estoque: e.target.value }))}>
                                                        <option value="">Todos</option>
                                                        <option value="nao">Estoque não lançado</option>
                                                        <option value="sim">Estoque lançado</option>
                                                    </select>
                                                    <small>Situação do estoque</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><CreditCard size={15} /> Contas a receber</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.contas} onChange={(e) => setRascunho((a) => ({ ...a, contas: e.target.value }))}>
                                                        <option value="">Todas</option>
                                                        <option value="nao">Contas não lançadas</option>
                                                        <option value="sim">Contas lançadas</option>
                                                    </select>
                                                    <small>Status de contas</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><MapPin size={15} /> Cidade</span>
                                                <span className="pv2-filtros-caixa">
                                                    <select value={rascunho.cidade} onChange={(e) => setRascunho((a) => ({ ...a, cidade: e.target.value }))}>
                                                        <option value="">Qualquer cidade</option>
                                                        {cidades.map((c) => <option key={c} value={c}>{c}</option>)}
                                                    </select>
                                                    <small>Filtrar por cidade</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><Search size={15} /> Produto</span>
                                                <span className="pv2-filtros-caixa">
                                                    <input value={rascunho.sku} onChange={(e) => setRascunho((a) => ({ ...a, sku: e.target.value }))} placeholder="Nome ou SKU" />
                                                    <small>Busque por nome, código (SKU) ou GTIN</small>
                                                </span>
                                            </label>
                                            <label>
                                                <span><CalendarDays size={15} /> Período</span>
                                                <span className="pv2-filtros-caixa pv2-filtros-periodo">
                                                    <CalendarDays size={15} />
                                                    <input
                                                        type="date"
                                                        value={rascunhoPeriodo.modo === "nenhum" ? "" : (rascunhoPeriodo.de || "")}
                                                        aria-label="Data inicial"
                                                        onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, modo: "intervalo", de: e.target.value, ate: a.ate || e.target.value }))}
                                                    />
                                                    <em>–</em>
                                                    <input
                                                        type="date"
                                                        value={rascunhoPeriodo.modo === "nenhum" ? "" : (rascunhoPeriodo.ate || "")}
                                                        aria-label="Data final"
                                                        onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, modo: "intervalo", ate: e.target.value, de: a.de || e.target.value }))}
                                                    />
                                                    <button
                                                        type="button"
                                                        aria-label="Limpar período"
                                                        onClick={() => setRascunhoPeriodo((a) => ({ ...a, modo: "nenhum", de: "", ate: "" }))}
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                    <small>Selecione o período dos pedidos</small>
                                                </span>
                                            </label>
                                            <fieldset className="pv2-filtros-status">
                                                <legend><ClipboardList size={15} /> Status do pedido</legend>
                                                <div>
                                                    {ABAS_PEDIDO.filter((item) => item.id !== "todas").map((item) => (
                                                        <label key={item.id}>
                                                            <input
                                                                type="checkbox"
                                                                checked={rascunhoAba === item.id}
                                                                onChange={() => setRascunhoAba(rascunhoAba === item.id ? meta.abaPadrao : item.id)}
                                                            />
                                                            <i style={{ background: item.cor }} />
                                                            {tituloAba(item.label)}
                                                        </label>
                                                    ))}
                                                </div>
                                            </fieldset>
                                        </div>
                                        <footer className="pv2-filtros-rodape">
                                            <button type="button" className="ctt-cancelar" onClick={() => setAberto(null)}>Cancelar</button>
                                            <button
                                                type="button"
                                                className="ctt-aplicar"
                                                onClick={() => {
                                                    setFiltros(rascunho);
                                                    setPeriodo(rascunhoPeriodo);
                                                    escolherAba(rascunhoAba || meta.abaPadrao);
                                                    setAberto(null);
                                                }}
                                            >
                                                <Search size={15} /> Aplicar filtros
                                            </button>
                                        </footer>
                                    </div>
                                ) : null}
                            </div>
                            {precisaLimpar ? (
                                <button type="button" className="pv2-limpar" onClick={limparLista}>
                                    Limpar filtros
                                </button>
                            ) : null}
                        </div>
                </div>

                <div className="pv2-chips-linha">
                    <div className="pv2-chips">
                        {chips.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                className={aba === item.id ? "is-on" : ""}
                                onClick={() => escolherAba(item.id)}
                            >
                                {item.cor ? <i style={{ background: item.cor }} /> : null}
                                {tituloAba(item.label)}
                                <b>{contagens[item.id] || 0}</b>
                            </button>
                        ))}
                    </div>
                    <div className="ctt-cols">
                        <button
                            type="button"
                            className={`ctt-cols-btn${aberto === "colunas" ? " is-on" : ""}`}
                            title="Configurar informações visíveis"
                            aria-label="Configurar informações visíveis"
                            onClick={() => {
                                if (aberto === "colunas") {
                                    setAberto(null);
                                    return;
                                }
                                setRascunhoColunas(colunas);
                                setAberto("colunas");
                            }}
                        >
                            <SlidersHorizontal size={16} />
                        </button>
                        {aberto === "colunas" ? (
                            <div className="ctt-cols-painel" onMouseDown={(e) => e.stopPropagation()}>
                                <header>
                                    <strong>Informações visíveis</strong>
                                    <button type="button" onClick={() => setAberto(null)}>
                                        fechar <X size={14} />
                                    </button>
                                </header>
                                <p>Selecione abaixo quais informações deseja que estejam visíveis</p>
                                <label className="ctt-cols-todas">
                                    <input
                                        type="checkbox"
                                        checked={rascunhoColunas.length === COLUNAS_PEDIDO.length}
                                        onChange={(e) => setRascunhoColunas(e.target.checked ? COLUNAS_PEDIDO.map((c) => c.id) : [])}
                                    />
                                    Colunas
                                </label>
                                <ul>
                                    {COLUNAS_PEDIDO.map((c) => {
                                        const ligada = rascunhoColunas.includes(c.id);
                                        return (
                                            <li key={c.id}>
                                                <span>{c.label}</span>
                                                <button
                                                    type="button"
                                                    className={`ctt-switch${ligada ? " is-on" : ""}`}
                                                    role="switch"
                                                    aria-checked={ligada}
                                                    aria-label={c.label}
                                                    onClick={() => setRascunhoColunas((atual) => (
                                                        ligada ? atual.filter((id) => id !== c.id) : [...atual, c.id]
                                                    ))}
                                                >
                                                    <i />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                                <div className="ctt-menu-acoes">
                                    <button
                                        type="button"
                                        className="idx-pill int-add"
                                        onClick={() => {
                                            const ordem = COLUNAS_PEDIDO.map((c) => c.id);
                                            const next = ordem.filter((id) => rascunhoColunas.includes(id));
                                            const gravar = next.length ? next : [...COLUNAS_PEDIDO_PADRAO];
                                            setColunas(gravar);
                                            localStorage.setItem(COLUNAS_KEY, JSON.stringify(gravar));
                                            setAberto(null);
                                        }}
                                    >
                                        aplicar
                                    </button>
                                    <button type="button" className="ctt-ghost" onClick={() => setAberto(null)}>
                                        cancelar
                                    </button>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                <section className="pv2-card">
                    <div className="pv2-scroll">
                        <table className="pv2-table">
                            <thead>
                                <tr>
                                    <th className="pv2-check pv2-c-check">
                                        <input
                                            type="checkbox"
                                            checked={visiveis.length > 0 && visiveis.every((p) => marcados.includes(p.id))}
                                            onChange={marcarPagina}
                                            aria-label="Selecionar todos"
                                        />
                                    </th>
                                    {COLUNAS_PEDIDO.filter((coluna) => visivel(coluna.id)).map((coluna) => (
                                        <th key={coluna.id} className={`pv2-c-${coluna.id}`} title={coluna.label} aria-label={coluna.label}>
                                            <button type="button" className="pv2-ordem" onClick={() => setOrdem((atual) => ({ campo: coluna.id, dir: atual.campo === coluna.id && atual.dir === "desc" ? "asc" : "desc" }))}>
                                                {coluna.id === "foto" ? "" : (ROTULO_CURTO[coluna.id] || coluna.label)}
                                            </button>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {visiveis.length === 0 ? (
                                    <tr>
                                        <td colSpan={1 + COLUNAS_PEDIDO.filter((c) => visivel(c.id)).length} className="pv2-vazio">
                                            <strong>Nenhum pedido encontrado com estes filtros.</strong>
                                            {precisaLimpar ? (
                                                <button type="button" className="pv2-limpar" onClick={limparLista}>
                                                    <CircleX size={16} /> Limpar filtros
                                                </button>
                                            ) : null}
                                        </td>
                                    </tr>
                                ) : visiveis.map((pedido) => {
                                    const cidade = cidadePedido(pedido, clientes);
                                    const uf = ufPedido(pedido, clientes);
                                    const documento = documentoCliente(pedido, clientes);
                                    const fantasia = fantasiaPedido(pedido, clientes);
                                    const foto = fotoItem(pedido, produtos);
                                    const pagamento = statusPagamento(pedido);
                                    const quando = dataHoraPedido(pedido.data);
                                    const previsto = dataCurta(pedido.previsto);
                                    const despacho = dataCurta(pedido.dataLimiteDespacho);
                                    const ecommerce = numeroEcommercePedido(pedido);
                                    const nf = notaFiscalPedido(pedido);
                                    const contato = rotaContatoPedido(pedido, clientes);
                                    const produtoRota = rotaProdutoPedido(pedido, produtos);
                                    const rastreioUrl = rotaRastreio(pedido.rastreio);
                                    const nomeCliente = textoCelula(pedido.cliente);
                                    return (
                                        <tr key={pedido.id} className={marcados.includes(pedido.id) ? "is-sel" : ""}>
                                            <td className="pv2-check pv2-c-check" onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    checked={marcados.includes(pedido.id)}
                                                    onChange={() => toggleMarca(pedido.id)}
                                                    aria-label={`Selecionar ${pedido.numero}`}
                                                />
                                            </td>
                                            {visivel("foto") ? (
                                                <td className="pv2-c-foto">
                                                    {produtoRota ? (
                                                        <Link to={produtoRota} title="Abrir produto">
                                                            {foto.src ? <img className="pv-thumb" src={foto.src} alt="" /> : <span className="pv-thumb" style={{ background: foto.bg }}>{foto.emoji}</span>}
                                                        </Link>
                                                    ) : (
                                                        foto.src ? <img className="pv-thumb" src={foto.src} alt="" /> : <span className="pv-thumb" style={{ background: foto.bg }}>{foto.emoji}</span>
                                                    )}
                                                </td>
                                            ) : null}
                                            {visivel("numero") ? <td className="pv2-c-numero"><Link className="pv2-num" to={rotaEditarPedido(pedido)}>{textoCelula(pedido.numero)}</Link></td> : null}
                                            {visivel("data") ? <td className="pv2-c-data" title={quando.cheio || undefined}>{quando.curto || "—"}</td> : null}
                                            {visivel("previsto") ? <td className="pv2-c-previsto" title={previsto.cheio || undefined}>{previsto.curto || "—"}</td> : null}
                                            {visivel("despacho") ? <td className="pv2-c-despacho" title={despacho.cheio || undefined}>{despacho.curto || "—"}</td> : null}
                                            {visivel("cliente") ? <td className="pv2-c-cliente">
                                                <span className="pv2-cli">
                                                    <span className="ctt-row-menu" onClick={(e) => e.stopPropagation()}>
                                                        <button
                                                            type="button"
                                                            aria-label={`Ações de ${pedido.numero}`}
                                                            onClick={() => setAberto(aberto === pedido.id ? null : pedido.id)}
                                                        >
                                                            <MoreVertical size={14} />
                                                        </button>
                                                        {aberto === pedido.id ? menuLinha(pedido) : null}
                                                    </span>
                                                    <Link to={contato || rotaEditarPedido(pedido)} title={contato ? "Abrir cadastro do cliente" : nomeCliente}>{nomeCliente}</Link>
                                                </span>
                                            </td> : null}
                                            {visivel("documento") ? (
                                                <td className="pv2-c-documento" title={documento || undefined}>
                                                    {documento && contato ? <Link to={contato}>{documento}</Link> : textoCelula(documento)}
                                                </td>
                                            ) : null}
                                            {visivel("total") ? <td className="pv2-c-total is-num">{moedaPedido(pedido.valor)}</td> : null}
                                            {visivel("ecommerce") ? (
                                                <td className="pv2-c-ecommerce" title={ecommerce || undefined}>
                                                    {ecommerce || "—"}
                                                </td>
                                            ) : null}
                                            {visivel("rastreio") ? (
                                                <td className="pv2-c-rastreio" title={pedido.rastreio || undefined}>
                                                    {pedido.rastreio && rastreioUrl ? <a href={rastreioUrl} target="_blank" rel="noreferrer">{pedido.rastreio}</a> : textoCelula(pedido.rastreio)}
                                                </td>
                                            ) : null}
                                            {visivel("marcadores") ? <td className="pv2-c-marcadores" title={pedido.marcadores || undefined}>{pedido.marcadores || "—"}</td> : null}
                                            {visivel("integracoes") ? (
                                                <td className="pv2-c-integracoes">
                                                    <span className="os-int" title="E = e-commerce · C = contas a receber">
                                                        <em className={origemEcommerce(pedido.origem) ? "is-on pv-int-e" : "pv-int-e"} title="E-commerce">E</em>
                                                        <Link to={ROTAS.CONTAS_RECEBER} title="Contas a receber"><em className={pedido.contasLancadas ? "is-on" : ""}>C</em></Link>
                                                    </span>
                                                </td>
                                            ) : null}
                                            {visivel("nf") ? (
                                                <td className="pv2-c-nf" title={nf || undefined}>
                                                    {nf ? <Link to={ROTAS.NOTAS_FISCAIS}>{nf}</Link> : "—"}
                                                </td>
                                            ) : null}
                                            {visivel("fantasia") ? (
                                                <td className="pv2-c-fantasia" title={fantasia || undefined}>
                                                    {fantasia && contato ? <Link to={contato}>{fantasia}</Link> : textoCelula(fantasia)}
                                                </td>
                                            ) : null}
                                            {visivel("uf") ? <td className="pv2-c-uf">{textoCelula(uf)}</td> : null}
                                            {visivel("cidade") ? (
                                                <td className="pv2-c-cidade">
                                                    {cidade ? (
                                                        <button type="button" className="pv2-atalho" title="Filtrar por esta cidade" onClick={() => setFiltros((atual) => ({ ...atual, cidade }))}>{cidade}</button>
                                                    ) : "—"}
                                                </td>
                                            ) : null}
                                            {visivel("vendedor") ? (
                                                <td className="pv2-c-vendedor">
                                                    {pedido.vendedor ? (
                                                        <button type="button" className="pv2-atalho" title="Filtrar por este vendedor" onClick={() => setFiltros((atual) => ({ ...atual, vendedor: pedido.vendedor }))}>{pedido.vendedor}</button>
                                                    ) : "—"}
                                                </td>
                                            ) : null}
                                            {visivel("pagamento") ? (
                                                <td className="pv2-c-pagamento">
                                                    <Link to={ROTAS.CONTAS_RECEBER} title={tituloAba(pagamento)} aria-label={tituloAba(pagamento)}>
                                                        <span className="pv2-dot" style={{ background: pagamento === "recebido" ? "#22c55e" : pagamento === "parcial" ? "#38bdf8" : "#facc15" }} />
                                                    </Link>
                                                </td>
                                            ) : null}
                                            {visivel("formaPagamento") ? <td>{textoCelula(pedido.formaPagamento)}</td> : null}
                                            {visivel("condicao") ? <td>{textoCelula(pedido.condicaoPagamento)}</td> : null}
                                            {visivel("origem") ? <td>{textoCelula(pedido.origem)}</td> : null}
                                            {visivel("entrega") ? <td>{textoCelula(pedido.situacaoEntrega || "pendente")}</td> : null}
                                            {visivel("situacaoNf") ? <td>{textoCelula(pedido.situacaoNf || (nf ? "vinculada" : "sem nota"))}</td> : null}
                                            {visivel("envio") ? <td className="pv2-c-envio" title={pedido.formaEnvio || undefined}>{textoCelula(pedido.formaEnvio)}</td> : null}
                                            {visivel("andamento") ? (
                                                <td className="pv2-c-andamento">
                                                    <Link to={rotaAndamentoPedido(pedido)} title={rotuloAndamentoPedido(pedido)} aria-label={rotuloAndamentoPedido(pedido)}>
                                                        <span className="pv2-dot" style={{ background: corAndamentoPedido(pedido) }} />
                                                    </Link>
                                                </td>
                                            ) : null}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    {marcados.length ? (
                        <div className="ctt-lote">
                            <div className="ctt-lote-esq">
                                <span className="ctt-lote-qtd">
                                    <strong>{String(marcados.length).padStart(2, "0")}</strong>
                                    <span>de {filtrados.length} pedidos</span>
                                    <button type="button" className="ctt-lote-limpar" aria-label="Limpar seleção" onClick={() => { setMarcados([]); setAberto(null); }}>
                                        <X size={14} />
                                    </button>
                                </span>
                                <button type="button" className="ctt-lote-primario" onClick={() => navigate(ROTAS.NOTAS_FISCAIS)}>
                                    <FileText size={15} /> gerar notas fiscais
                                </button>
                                <button type="button" className="ctt-lote-sec" disabled={trabalhando} onClick={() => aplicarFlagsSelecionados({ separacao: "SEPARANDO" }, "Pedidos enviados para separação.")}>
                                    <Package size={15} /> enviar para separação
                                </button>
                                <button type="button" className="ctt-lote-sec" onClick={() => window.print()}>
                                    <Printer size={15} /> imprimir
                                </button>
                            </div>
                            <div className="ctt-drop">
                                <button type="button" className={`ctt-lote-mais${aberto === "bulk-mais" ? " is-on" : ""}`} onClick={() => setAberto(aberto === "bulk-mais" ? null : "bulk-mais")}>
                                    mais ações <MoreHorizontal size={16} />
                                </button>
                                {aberto === "bulk-mais" ? (
                                    <div className="ctt-menu ctt-menu-up">
                                        <button type="button" onClick={() => navigate(ROTAS.NOTAS_FISCAIS)}><FileText size={15} /> gerar notas fiscais</button>
                                        <button type="button" onClick={() => window.print()}><Printer size={15} /> imprimir pedidos</button>
                                        <button type="button" disabled={trabalhando} onClick={lancarSelecionados}><Warehouse size={15} /> lançar estoque</button>
                                        <button type="button" disabled={trabalhando} onClick={() => lancarContasSelecionados()}><Check size={15} /> lançar contas</button>
                                        <button type="button" disabled={trabalhando} onClick={() => enviarParaExpedicao(selecionados, "Pedidos na fila de coleta da expedição.")}><Package size={15} /> enviar para expedição</button>
                                        <button type="button" onClick={() => exportarPlanilha("xls", selecionados)}><FileSpreadsheet size={15} /> exportar selecionados</button>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    ) : null}
                    <footer className="ctt-foot pv2-foot">
                        <p>Mostrando {inicioPagina} a {fimPagina} de {filtrados.length} registros</p>
                        <p className="pv-totais">{marcados.length ? `${marcados.length} selecionados` : `${filtrados.length} quantidade`} · {moedaPedido(marcados.length ? selecionados.reduce((acc, p) => acc + Number(p.valor || 0), 0) : totalLista)}</p>
                        <nav className="ctt-pag" aria-label="Páginas">
                            <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} aria-label="Anterior">
                                <ChevronLeft size={16} />
                            </button>
                            {janelaPaginas(paginaAtual, paginas).map((n, i) => (
                                n === "…"
                                    ? <span key={`e${i}`} className="pv2-ellipsis">…</span>
                                    : (
                                        <button key={n} type="button" className={n === paginaAtual ? "is-active" : ""} onClick={() => setPagina(n)}>
                                            {String(n).padStart(2, "0")}
                                        </button>
                                    )
                            ))}
                            <button type="button" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)} aria-label="Próxima">
                                <ChevronRight size={16} />
                            </button>
                        </nav>
                        <label className="erp-pager-size">
                            <select value={porPaginaLista} onChange={(e) => setPorPaginaLista(Number(e.target.value))} aria-label="Itens por página">
                                {[10, 20, 50].map((n) => (
                                    <option key={n} value={n}>{n} por página</option>
                                ))}
                            </select>
                        </label>
                    </footer>
                </section>

                {novoAberto ? (
                    <div className="pv-modal-bg" onClick={fecharIncluir}>
                        <div className="pv-modal" onClick={(e) => e.stopPropagation()}>
                            <h3>Incluir pedido</h3>
                            <label>
                                Cliente
                                <select value={form.clienteId || ""} onChange={(e) => escolherClientePedido(e.target.value)}>
                                    <option value="">Selecione o cliente</option>
                                    {clientes.map((c) => (
                                        <option key={c.id} value={c.id}>{c.nome}</option>
                                    ))}
                                </select>
                                {(() => {
                                    const escolhido = clientes.find((c) => String(c.id) === String(form.clienteId));
                                    if (!escolhido) {
                                        return null;
                                    }
                                    const extras = [escolhido.condicaoPagamento, escolhido.condicaoCompra, escolhido.listaPreco].filter(Boolean);
                                    return extras.length ? <small>Cadastro: {extras.join(" · ")}</small> : null;
                                })()}
                            </label>
                            <label>
                                Origem
                                <select value={form.origem} onChange={(e) => setForm((a) => ({ ...a, origem: e.target.value }))}>
                                    {ORIGENS_PEDIDO.map((origem) => (
                                        <option key={origem} value={origem}>{origem}</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Pagamento
                                <select value={form.formaPagamento} onChange={(e) => setForm((a) => ({ ...a, formaPagamento: e.target.value }))}>
                                    <option value="">Selecione</option>
                                    {FORMAS_PAGAMENTO.map((forma) => (
                                        <option key={forma} value={forma}>{forma}</option>
                                    ))}
                                </select>
                            </label>
                            <EquipeVenda
                                equipe={form.equipe}
                                onChange={(equipe) => setForm((a) => ({ ...a, equipe }))}
                                valorVenda={form.valor}
                                poolPct={form.poolPct}
                                onPoolPct={(poolPct) => setForm((a) => ({ ...a, poolPct }))}
                            />
                            <label>
                                Valor
                                <input type="number" step="0.01" value={form.valor} onChange={(e) => setForm((a) => ({ ...a, valor: e.target.value }))} />
                            </label>
                            <div className="ctt-menu-acoes">
                                <button type="button" className="pv2-cta" disabled={trabalhando} onClick={criarPedido}>salvar</button>
                                <button type="button" className="pv2-ghost" onClick={fecharIncluir}>cancelar</button>
                            </div>
                        </div>
                    </div>
                ) : null}

                <ImportadorMassa
                    aberto={importadorMassa}
                    ocupado={importando}
                    onFechar={() => setImportadorMassa(false)}
                    titulo="Importar pedidos de venda"
                    descricao="Selecione várias planilhas de pedidos do Olist (.xls/.xlsx/.csv) de uma vez."
                    dica="Vários Excel: pedidos_venda_1-503.xls, pedidos_venda_504-1000.xls…"
                    aceitos=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    permitirXml={false}
                    rotuloItem="pedidos"
                    lerExcel={lerArquivoPedido}
                    mesclar={mesclarLeiturasPedidos}
                    importarLote={importarPedidosLote}
                    onConcluido={async (mensagem) => {
                        setAviso(mensagem);
                        await carregar();
                    }}
                />
            </div>
        );
    }

    return (
        <div className="os-page pv-page" ref={raiz}>
            <nav className="dash-crumb">
                <Link to="/index">início</Link>
                <span>›</span>
                <span>vendas</span>
                <span>›</span>
                <span>{meta.crumb}</span>
            </nav>

            <div className="fer-head">
                <div>
                    <h2>{meta.titulo}</h2>
                    {aviso ? <p className="prd-aviso">{aviso}</p> : null}
                </div>
                <div className="os-topo-acoes">
                    {olist ? (
                        <>
                            <button type="button" className="os-ghost" onClick={() => window.print()}>
                                <Printer size={14} /> imprimir
                            </button>
                            <button type="button" className="os-ghost" onClick={() => navigate(ROTAS.INTEGRACOES)}>
                                receber do e-commerce
                            </button>
                        </>
                    ) : null}
                    {vista === "pedidos" ? (
                        <button type="button" className="prd-btn prd-btn-primary" onClick={abrirIncluir}>
                            incluir pedido
                        </button>
                    ) : null}
                    {olist ? (
                        <div className="ctt-drop">
                            <button type="button" className="os-ghost" onClick={() => setAberto(aberto === "topo-mais" ? null : "topo-mais")}>
                                mais ações <ChevronDown size={14} />
                            </button>
                            {aberto === "topo-mais" ? (
                                <div className="ctt-menu pv-topo-mais">
                                    <button type="button" onClick={() => { navigate(ROTAS.INTEGRACOES); setAberto(null); }}>
                                        <Download size={14} /> receber pedidos do e-commerce
                                    </button>
                                    <button type="button" onClick={() => { setImportadorMassa(true); setAberto(null); }}>
                                        <Upload size={14} /> importar pedido do e-commerce
                                    </button>
                                    <button type="button" onClick={() => { navigate(ROTAS.INTEGRACOES); setAberto(null); }}>
                                        <RefreshCw size={14} /> atualizar situação de envio dos pedidos
                                    </button>
                                    <button type="button" onClick={() => { navigate(ROTAS.INTEGRACOES); setAberto(null); }}>
                                        <Search size={14} /> consultar pedidos.com/aliexpress
                                    </button>
                                    <button type="button" onClick={() => window.print()}>
                                        <Printer size={14} /> imprimir relatório
                                    </button>
                                    <button type="button" disabled={importando} onClick={() => { planilhaRef.current?.click(); setAberto(null); }}>
                                        <FileSpreadsheet size={14} /> {importando ? "importando planilha…" : "importar pedidos de uma planilha"}
                                    </button>
                                    <button type="button" disabled={importando} onClick={() => { setImportadorMassa(true); setAberto(null); }}>
                                        <FileSpreadsheet size={14} /> importar em massa (vários Excel)
                                    </button>
                                    <button type="button" onClick={exportarPlanilha}>
                                        <FileSpreadsheet size={14} /> exportar pedidos para planilha
                                    </button>
                                    <button type="button" onClick={() => { navigate("/ferramentas/importar/vendas"); setAberto(null); }}>
                                        <FileSpreadsheet size={14} /> baixar layout / ver exemplo
                                    </button>
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                    {vista !== "pedidos" ? (
                        <Link className="os-ghost" to={`${ROTAS.PEDIDO_VENDA}?filtro=estoque-nao#list`}>pedidos com estoque não lançado</Link>
                    ) : null}
                </div>
            </div>

            <input
                ref={planilhaRef}
                type="file"
                accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                hidden
                onChange={(e) => importarExcel(e.target.files?.[0])}
            />

            <div className="os-toolbar">
                <label className="fer-search">
                    <Search size={15} />
                    <input
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Pesquise por cliente ou número"
                    />
                </label>
                {olist ? (
                    <div className="ctt-drop">
                        <button
                            type="button"
                            className={`os-chip${periodo.modo !== "nenhum" ? " is-on" : ""}`}
                            onClick={() => {
                                setRascunhoPeriodo(periodo);
                                setAberto(aberto === "mes" ? null : "mes");
                            }}
                        >
                            <CalendarDays size={14} />
                            {rotuloPeriodo(periodo)}
                        </button>
                        {aberto === "mes" ? (
                            <div className="ctt-menu ctt-menu-form os-periodo">
                                <div className="pv-periodo-tabs">
                                    <button type="button" className={rascunhoPeriodo.campo === "venda" ? "is-on" : ""} onClick={() => setRascunhoPeriodo((a) => ({ ...a, campo: "venda" }))}>data venda</button>
                                    <button type="button" className={rascunhoPeriodo.campo === "faturamento" ? "is-on" : ""} onClick={() => setRascunhoPeriodo((a) => ({ ...a, campo: "faturamento" }))}>data faturamento</button>
                                </div>
                                <p>Período</p>
                                <div className="os-periodo-modos">
                                    {[
                                        ["nenhum", "sem filtro"],
                                        ["dia", "do dia"],
                                        ["mes", "do mês"],
                                        ["intervalo", "do intervalo"]
                                    ].map(([id, nome]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            className={rascunhoPeriodo.modo === id ? "is-on" : ""}
                                            onClick={() => setRascunhoPeriodo((a) => ({ ...a, modo: id }))}
                                        >
                                            {nome}
                                        </button>
                                    ))}
                                </div>
                                {rascunhoPeriodo.modo === "mes" ? (
                                    <div className="os-mes-nav">
                                        <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarMes(a, -1))}>‹</button>
                                        <strong>{String(rascunhoPeriodo.mes + 1).padStart(2, "0")} / {rascunhoPeriodo.ano}</strong>
                                        <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarMes(a, 1))}>›</button>
                                    </div>
                                ) : null}
                                {rascunhoPeriodo.modo === "dia" ? (
                                    <div className="os-mes-nav">
                                        <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarDia(a, -1))}>‹</button>
                                        <input type="date" value={rascunhoPeriodo.dia} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, dia: e.target.value }))} />
                                        <button type="button" onClick={() => setRascunhoPeriodo((a) => mudarDia(a, 1))}>›</button>
                                    </div>
                                ) : null}
                                {rascunhoPeriodo.modo === "intervalo" ? (
                                    <div className="os-intervalo">
                                        <input type="date" value={rascunhoPeriodo.de} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, de: e.target.value }))} />
                                        <input type="date" value={rascunhoPeriodo.ate} onChange={(e) => setRascunhoPeriodo((a) => ({ ...a, ate: e.target.value }))} />
                                    </div>
                                ) : null}
                                <div className="ctt-menu-acoes">
                                    <button type="button" className="prd-btn prd-btn-primary" onClick={() => { setPeriodo(rascunhoPeriodo); setAberto(null); }}>aplicar</button>
                                    <button type="button" className="prd-btn" onClick={() => setAberto(null)}>cancelar</button>
                                </div>
                            </div>
                        ) : null}
                    </div>
                ) : null}
                <div className="ctt-drop">
                    <button
                        type="button"
                        className={`os-chip${Object.values(filtros).some(Boolean) ? " is-on" : ""}`}
                        onClick={() => {
                            setRascunho(filtros);
                            setAberto(aberto === "filtros" ? null : "filtros");
                        }}
                    >
                        <SlidersHorizontal size={14} />
                        filtros
                    </button>
                    {aberto === "filtros" ? (
                        <div className="ctt-menu ctt-menu-form">
                            <label>
                                Vendedor
                                <select value={rascunho.vendedor} onChange={(e) => setRascunho((a) => ({ ...a, vendedor: e.target.value }))}>
                                    <option value="">Nome do vendedor</option>
                                    {vendedores.map((v) => (
                                        <option key={v} value={v}>{v}</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Marcador
                                <select value={rascunho.marcador} onChange={(e) => setRascunho((a) => ({ ...a, marcador: e.target.value }))}>
                                    <option value="">Sem filtro por marcador</option>
                                    {marcadores.map((m) => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                E-commerce
                                <select value={rascunho.origem} onChange={(e) => setRascunho((a) => ({ ...a, origem: e.target.value }))}>
                                    <option value="">Selecione</option>
                                    {ORIGENS_PEDIDO.map((origem) => (
                                        <option key={origem} value={origem}>{origem}</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Forma de recebimento da venda
                                <select value={rascunho.pagamento} onChange={(e) => setRascunho((a) => ({ ...a, pagamento: e.target.value }))}>
                                    <option value="">Todas</option>
                                    <option value="não lançado">não lançado</option>
                                    <option value="aguardando recebimento">aguardando recebimento</option>
                                    <option value="parcial">parcial</option>
                                    <option value="recebido">recebido</option>
                                    <option value="inadimplente">inadimplente</option>
                                </select>
                            </label>
                            <label>
                                Forma de pagamento
                                <select value={rascunho.formaPagamento} onChange={(e) => setRascunho((a) => ({ ...a, formaPagamento: e.target.value }))}>
                                    <option value="">Todas</option>
                                    <option>Dinheiro</option>
                                    <option>PIX</option>
                                    <option>Cartão de débito</option>
                                    <option>Cartão de crédito</option>
                                    <option>Transferência</option>
                                    <option>Boleto</option>
                                    <option>Cheque</option>
                                    <option>Crediário</option>
                                </select>
                            </label>
                            <label>
                                Situação da entrega
                                <select value={rascunho.entrega} onChange={(e) => setRascunho((a) => ({ ...a, entrega: e.target.value }))}>
                                    <option value="">Todas</option>
                                    <option value="pendente">Pendente</option>
                                    <option value="parcial">Parcial</option>
                                    <option value="entregue">Entregue</option>
                                    <option value="retirado">Retirado</option>
                                </select>
                            </label>
                            <label>
                                Forma de envio
                                <select value={rascunho.envio} onChange={(e) => setRascunho((a) => ({ ...a, envio: e.target.value }))}>
                                    <option value="">Todas</option>
                                    <option value="Correios">Correios</option>
                                    <option value="Transportadora">Transportadora</option>
                                    <option value="Retirada">Retirada</option>
                                </select>
                            </label>
                            <label>
                                Produto
                                <input value={rascunho.sku} onChange={(e) => setRascunho((a) => ({ ...a, sku: e.target.value }))} placeholder="Nome ou SKU" />
                            </label>
                            <label>
                                Estoque
                                <select value={rascunho.estoque} onChange={(e) => setRascunho((a) => ({ ...a, estoque: e.target.value }))}>
                                    <option value="">Todos</option>
                                    <option value="nao">Estoque não lançado</option>
                                    <option value="sim">Estoque lançado</option>
                                </select>
                            </label>
                            <label>
                                Contas a receber
                                <select value={rascunho.contas} onChange={(e) => setRascunho((a) => ({ ...a, contas: e.target.value }))}>
                                    <option value="">Todas</option>
                                    <option value="nao">Contas não lançadas</option>
                                    <option value="sim">Contas lançadas</option>
                                </select>
                            </label>
                            <label>
                                Cidade
                                <select value={rascunho.cidade} onChange={(e) => setRascunho((a) => ({ ...a, cidade: e.target.value }))}>
                                    <option value="">Qualquer cidade</option>
                                    {cidades.map((c) => (
                                        <option key={c} value={c}>{c}</option>
                                    ))}
                                </select>
                            </label>
                            <div className="ctt-menu-acoes">
                                <button type="button" className="prd-btn prd-btn-primary" onClick={() => { setFiltros(rascunho); setAberto(null); }}>aplicar</button>
                                <button type="button" className="prd-btn" onClick={() => setAberto(null)}>cancelar</button>
                            </div>
                        </div>
                    ) : null}
                </div>
                <button
                    type="button"
                    className="idx-text"
                    disabled={!precisaLimpar}
                    onClick={() => {
                        setFiltros(filtrosVazios());
                        setBusca("");
                        setPeriodo({ ...periodoPadrao(), modo: "nenhum" });
                        escolherAba(meta.abaPadrao);
                    }}
                >
                    limpar filtros
                </button>
            </div>

            {olist ? (
                <div className="pv-antecipa">
                    <span>Confira os valores da sua antecipação imediata</span>
                    <button type="button" className="os-ghost" onClick={() => falar("Antecipação imediata ainda não está habilitada.")}>
                        antecipação imediata
                    </button>
                </div>
            ) : null}

            <div className="os-tabs">
                {meta.abas.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={aba === item.id ? "is-active" : ""}
                        onClick={() => escolherAba(item.id)}
                    >
                        <span>
                            {item.cor ? <i style={{ background: item.cor }} /> : null}
                            {item.label}
                        </span>
                        <strong>{String(contagens[item.id] || 0).padStart(2, "0")}</strong>
                    </button>
                ))}
                {meta.extra?.length ? (
                    <div className="ctt-drop pv-tabs-mais">
                        <button type="button" className={meta.extra.some((a) => a.id === aba) ? "is-active" : ""} onClick={() => setAberto(aberto === "mais-abas" ? null : "mais-abas")}>
                            <span>mais …</span>
                        </button>
                        {aberto === "mais-abas" ? (
                            <div className="ctt-menu">
                                {meta.extra.map((item) => (
                                    <button key={item.id} type="button" onClick={() => escolherAba(item.id)}>
                                        {item.label} ({String(contagens[item.id] || 0).padStart(2, "0")})
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                ) : null}
                {olist ? (
                    <button
                        type="button"
                        className="os-cols-btn"
                        onClick={() => {
                            setRascunhoColunas(colunas);
                            setAberto(aberto === "colunas" ? null : "colunas");
                        }}
                    >
                        <Columns3 size={16} />
                    </button>
                ) : null}
            </div>

            {aberto === "colunas" ? (
                <div className="ctt-menu ctt-menu-form pv-colunas">
                    <label className="pv-check">
                        <input
                            type="checkbox"
                            checked={rascunhoColunas.length === COLUNAS_PEDIDO.length}
                            onChange={(e) => setRascunhoColunas(e.target.checked ? COLUNAS_PEDIDO.map((c) => c.id) : [...COLUNAS_PEDIDO_PADRAO])}
                        />
                        todas as colunas
                    </label>
                    {COLUNAS_PEDIDO.map((c) => (
                        <label key={c.id} className="pv-check">
                            <input
                                type="checkbox"
                                checked={rascunhoColunas.includes(c.id)}
                                onChange={(e) => setRascunhoColunas((atual) => (e.target.checked ? [...atual, c.id] : atual.filter((id) => id !== c.id)))}
                            />
                            {c.label}
                        </label>
                    ))}
                    <div className="ctt-menu-acoes">
                        <button
                            type="button"
                            className="prd-btn prd-btn-primary"
                            onClick={() => {
                                const next = rascunhoColunas.length ? rascunhoColunas : COLUNAS_PEDIDO_PADRAO;
                                setColunas(next);
                                localStorage.setItem(COLUNAS_KEY, JSON.stringify(next));
                                setAberto(null);
                            }}
                        >
                            aplicar
                        </button>
                        <button type="button" className="prd-btn" onClick={() => setAberto(null)}>cancelar</button>
                    </div>
                </div>
            ) : null}

            <div className="os-scroll">
                <table className="fer-table os-table">
                    <thead>
                        <tr>
                            <th className="ctt-check">
                                <input
                                    type="checkbox"
                                    checked={visiveis.length > 0 && visiveis.every((p) => marcados.includes(p.id))}
                                    onChange={marcarPagina}
                                    aria-label="Selecionar todos"
                                />
                            </th>
                            <th />
                            {olist && visivel("foto") ? <th /> : null}
                            {olist ? COLUNAS_PEDIDO.filter((c) => c.id !== "foto" && visivel(c.id)).map((c) => (
                                <th key={c.id} className={c.id === "total" ? "is-num" : ""}>{c.label}</th>
                            )) : (
                                <>
                                    <th>Nº</th>
                                    <th>Data</th>
                                    <th>Cliente</th>
                                    <th>CFOP</th>
                                    <th>Origem</th>
                                    <th>Vendedores</th>
                                    <th className="is-num">Total</th>
                                    <th>Estoque</th>
                                    <th>Contas</th>
                                    {vista !== "expedicao" ? <th>Separação</th> : null}
                                    {vista === "separacao" ? <th>Embalagem</th> : null}
                                    {vista !== "separacao" ? <th>Expedição</th> : null}
                                    {vista === "separacao" ? <th /> : null}
                                    <th>Status</th>
                                </>
                            )}
                            {olist ? <th /> : null}
                        </tr>
                    </thead>
                    <tbody>
                        {visiveis.length === 0 ? (
                            <tr>
                                <td colSpan={20} className="ctt-vazio">
                                    Nenhum pedido encontrado com este filtro.
                                </td>
                            </tr>
                        ) : visiveis.map((pedido) => (
                            <tr key={pedido.id} className={marcados.includes(pedido.id) ? "is-sel" : ""}>
                                <td className="ctt-check">
                                    <input
                                        type="checkbox"
                                        checked={marcados.includes(pedido.id)}
                                        onChange={() => toggleMarca(pedido.id)}
                                    />
                                </td>
                                <td className="os-row-menu">
                                    <button type="button" onClick={() => setAberto(aberto === pedido.id ? null : pedido.id)} aria-label="Ações">
                                        <MoreHorizontal size={16} />
                                    </button>
                                    {aberto === pedido.id ? (olist ? menuLinha(pedido) : (
                                        <div className="ctt-menu is-row">
                                            <button type="button" onClick={() => navigate(rotaEditarPedido(pedido))}>editar alguns dados</button>
                                            {!pedido.estoqueLancado ? (
                                                <button type="button" onClick={() => lancarUm(pedido)}>lançar estoque</button>
                                            ) : null}
                                            {!pedido.contasLancadas ? (
                                                <button type="button" onClick={() => mudarFlag(pedido, { contasLancadas: true }, `Contas lançadas em ${pedido.numero}.`)}>marcar contas lançadas</button>
                                            ) : null}
                                            <button type="button" onClick={() => navigate(`${ROTAS.SEPARACAO}/${pedido.id}`)}>bipar pedido</button>
                                            {pedido.separacao !== "SEPARADO" ? (
                                                <button type="button" onClick={() => mudarFlag(pedido, { separacao: pedido.separacao === "SEPARANDO" ? "SEPARADO" : "SEPARANDO" })}>
                                                    {pedido.separacao === "SEPARANDO" ? "marcar separado" : "iniciar separação"}
                                                </button>
                                            ) : null}
                                            {pedido.expedicao !== "DESPACHADO" ? (
                                                <button type="button" onClick={() => mudarFlag(pedido, { expedicao: "DESPACHADO" }, `Pedido ${pedido.numero} despachado.`)}>marcar despachado</button>
                                            ) : null}
                                        </div>
                                    )) : null}
                                </td>
                                {olist && visivel("foto") ? (
                                    <td>
                                        {(() => {
                                            const foto = fotoItem(pedido, produtos);
                                            return foto.src ? (
                                                <img className="pv-thumb" src={foto.src} alt="" />
                                            ) : (
                                                <span className="pv-thumb is-empty" style={{ background: foto.bg }}>{foto.emoji}</span>
                                            );
                                        })()}
                                    </td>
                                ) : null}
                                {olist ? (
                                    <>
                                        {visivel("numero") ? <td><Link className="os-num" to={rotaEditarPedido(pedido)}>{pedido.numero}</Link></td> : null}
                                        {visivel("data") ? <td>{dataPedidoBr(pedido.data)}</td> : null}
                                        {visivel("previsto") ? <td>{pedido.previsto ? dataPedidoBr(pedido.previsto) : ""}</td> : null}
                                        {visivel("despacho") ? <td>{pedido.dataLimiteDespacho ? dataPedidoBr(pedido.dataLimiteDespacho) : ""}</td> : null}
                                        {visivel("cliente") ? <td><Link className="os-cli" to={rotaEditarPedido(pedido)}>{pedido.cliente}</Link></td> : null}
                                        {visivel("fantasia") ? <td>{fantasiaPedido(pedido, clientes)}</td> : null}
                                        {visivel("uf") ? <td>{ufPedido(pedido, clientes)}</td> : null}
                                        {visivel("cidade") ? <td>{cidadePedido(pedido, clientes)}</td> : null}
                                        {visivel("documento") ? <td>{documentoCliente(pedido, clientes) || ""}</td> : null}
                                        {visivel("pagamento") ? (
                                            <td>
                                                <span className={`pv-pag${pedido.contasLancadas ? " is-ok" : ""}`}>
                                                    {statusPagamento(pedido)}
                                                </span>
                                            </td>
                                        ) : null}
                                        {visivel("total") ? <td className="is-num">{moedaPedido(pedido.valor)}</td> : null}
                                        {visivel("npedido") ? <td><Link className="os-num" to={rotaEditarPedido(pedido)}>{pedido.numeroPedido || pedido.numero}</Link></td> : null}
                                        {visivel("nf") ? <td>{pedido.notaFiscal || ""}</td> : null}
                                        {visivel("envio") ? <td>{pedido.formaEnvio || ""}</td> : null}
                                        {visivel("rastreio") ? <td>{pedido.rastreio || ""}</td> : null}
                                        {visivel("marcadores") ? (
                                            <td>
                                                {pedido.marcadores ? <span className="pv-tag">{pedido.marcadores}</span> : null}
                                            </td>
                                        ) : null}
                                        {visivel("integracoes") ? (
                                            <td>
                                                <span className="os-int" title="E = e-commerce · C = contas">
                                                    <em className={origemEcommerce(pedido.origem) ? "is-on pv-int-e" : "pv-int-e"}>E</em>
                                                    <em className={pedido.contasLancadas ? "is-on" : ""}>C</em>
                                                </span>
                                            </td>
                                        ) : null}
                                        <td>
                                            <span className="os-dot" style={{ background: corSituacaoPedido(pedido) }} title={rotuloStatusPedido(pedido.status)} />
                                        </td>
                                    </>
                                ) : (
                                    <>
                                        <td><Link className="os-num" to={rotaEditarPedido(pedido)}>{pedido.numero}</Link></td>
                                        <td>{dataPedidoBr(pedido.data)}</td>
                                        <td><Link className="os-cli" to={rotaEditarPedido(pedido)}>{pedido.cliente}</Link></td>
                                        <td>{pedido.cfop ? `CFOP ${pedido.cfop}` : "—"}</td>
                                        <td>{pedido.origem}</td>
                                        <td title={pedido.vendedor}>{pedido.vendedor || "—"}</td>
                                        <td className="is-num">{moedaPedido(pedido.valor)}</td>
                                        <td>
                                            <span className={`pv-flag${pedido.estoqueLancado ? " is-ok" : " is-off"}`}>
                                                {pedido.estoqueLancado ? "Lançado" : "Não lançado"}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="os-int" title="C = contas · V = estoque">
                                                <em className={pedido.contasLancadas ? "is-on" : ""}>C</em>
                                                <em className={pedido.estoqueLancado ? "is-on" : ""}>V</em>
                                            </span>
                                        </td>
                                        {vista !== "expedicao" ? <td>{rotuloSeparacao(pedido.separacao)}</td> : null}
                                        {vista === "separacao" ? <td>{rotuloEmbalagem(pedido.embalagem, pedido.separacao)}</td> : null}
                                        {vista !== "separacao" ? <td>{rotuloExpedicao(pedido.expedicao)}</td> : null}
                                        {vista === "separacao" ? (
                                            <td>
                                                <button type="button" className="prd-btn" onClick={() => navigate(`${ROTAS.SEPARACAO}/${pedido.id}`)}>
                                                    <ScanLine size={14} /> bipar
                                                </button>
                                            </td>
                                        ) : null}
                                        <td>{rotuloStatusPedido(pedido.status)}</td>
                                    </>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {olist ? (
                <div className="pv-foot">
                    <div className="pv-pags">
                        {Array.from({ length: paginas }, (_, i) => i + 1).slice(0, 8).map((n) => (
                            <button key={n} type="button" className={n === paginaAtual ? "is-on" : ""} onClick={() => setPagina(n)}>
                                {String(n).padStart(2, "0")}
                            </button>
                        ))}
                    </div>
                    <div className="pv-totais">
                        <span>{marcados.length ? `${marcados.length} selecionados` : `${filtrados.length} quantidade`}</span>
                        <strong>{moedaPedido(marcados.length ? selecionados.reduce((acc, p) => acc + Number(p.valor || 0), 0) : totalLista)}</strong>
                    </div>
                </div>
            ) : null}

            {olist || marcados.length > 0 ? (
                <div className="os-bulk">
                    <span className="os-bulk-n">{String(marcados.length).padStart(2, "0")}</span>
                    {olist ? (
                        <>
                            <button type="button" onClick={() => navigate(ROTAS.NFS)}>
                                <FileText size={14} /> gerar notas fiscais
                            </button>
                            <button type="button" onClick={() => navigate(ROTAS.INTEGRACOES)}>sincronizar situação</button>
                            <button type="button" disabled={trabalhando} onClick={cortarFretesSelecionados}>cortar fretes</button>
                            <button type="button" onClick={() => window.print()}>imprimir etiqueta</button>
                            <button type="button" disabled={trabalhando} onClick={() => aplicarFlagsSelecionados({ separacao: "SEPARANDO" }, "Pedidos enviados para separação.")}>enviar para separação</button>
                            <button type="button" disabled={trabalhando} onClick={() => enviarParaExpedicao(selecionados, "Pedidos na fila de coleta da expedição.")}>enviar para expedição</button>
                            <div className="ctt-drop">
                                <button type="button" className="os-bulk-pri" onClick={() => setAberto(aberto === "bulk-mais" ? null : "bulk-mais")}>
                                    mais ações <ChevronDown size={14} />
                                </button>
                                {aberto === "bulk-mais" ? (
                                    <div className="ctt-menu pv-bulk-mais">
                                        <button type="button" onClick={() => navigate(ROTAS.NFS)}>gerar notas fiscais em lote</button>
                                        <button type="button" disabled={trabalhando} onClick={gerarNfceSelecionados}>gerar notas consumidor (NFC-e)</button>
                                        <button type="button" onClick={() => navigate(ROTAS.NFS)}>gerar notas de serviço</button>
                                        <button type="button" onClick={() => navigate(ROTAS.INTEGRACOES)}>sincronização com e-commerce</button>
                                        <button type="button" onClick={() => window.print()}>imprimir pedidos</button>
                                        <button type="button" onClick={() => window.print()}>imprimir etiquetas</button>
                                        <button type="button" disabled={trabalhando} onClick={lancarSelecionados}>lançar estoque</button>
                                        <button type="button" disabled={trabalhando} onClick={() => lancarContasSelecionados()}>lançar contas</button>
                                        <button type="button" onClick={() => {
                                            const rotas = selecionados.map((pedido) => rotaOrdemDoPedido(pedido));
                                            if (!rotas.length) {
                                                falar("Selecione um pedido para gerar a ordem de produção.");
                                                return;
                                            }
                                            sessionStorage.setItem("erp-op-fila", JSON.stringify(rotas.slice(1)));
                                            navigate(rotas[0]);
                                        }}>gerar ordens de produção</button>
                                        <button type="button" onClick={() => falar("Marcadores atualizados.")}>alterar marcadores</button>
                                        <button type="button" onClick={() => aplicarFlagsSelecionados({ status: "FATURADO" }, "Situação alterada.")}>alterar situação</button>
                                    </div>
                                ) : null}
                            </div>
                        </>
                    ) : null}
                    {pendentesEstoque.length > 0 && !olist ? (
                        <button type="button" className="os-bulk-pri" disabled={trabalhando} onClick={lancarSelecionados}>
                            <Warehouse size={14} /> lançar estoque ({pendentesEstoque.length})
                        </button>
                    ) : null}
                    {vista === "separacao" && marcados.length === 1 ? (
                        <button type="button" onClick={() => navigate(`${ROTAS.SEPARACAO}/${marcados[0]}`)}>
                            <ScanLine size={14} /> bipar pedido
                        </button>
                    ) : null}
                    {vista === "separacao" ? (
                        <button type="button" disabled={trabalhando} onClick={() => aplicarFlagsSelecionados({ separacao: "SEPARADO" }, "Pedidos marcados como separados.")}>
                            <Package size={14} /> marcar separados
                        </button>
                    ) : null}
                    {vista === "expedicao" ? (
                        <button type="button" disabled={trabalhando} onClick={() => aplicarFlagsSelecionados({ expedicao: "DESPACHADO" }, "Pedidos marcados como despachados.")}>
                            <Check size={14} /> marcar despachados
                        </button>
                    ) : null}
                    <span className="os-bulk-tot">{moedaPedido(selecionados.reduce((acc, p) => acc + Number(p.valor || 0), 0))}</span>
                </div>
            ) : null}

            {novoAberto ? (
                <div className="pv-modal-bg" onClick={fecharIncluir}>
                    <div className="pv-modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Incluir pedido</h3>
                        <label>
                            Cliente
                            <select value={form.clienteId || ""} onChange={(e) => escolherClientePedido(e.target.value)}>
                                <option value="">Selecione o cliente</option>
                                {clientes.map((c) => (
                                    <option key={c.id} value={c.id}>{c.nome}</option>
                                ))}
                            </select>
                            {(() => {
                                const escolhido = clientes.find((c) => String(c.id) === String(form.clienteId));
                                if (!escolhido) {
                                    return null;
                                }
                                const extras = [escolhido.condicaoPagamento, escolhido.condicaoCompra, escolhido.listaPreco].filter(Boolean);
                                return extras.length ? <small>Cadastro: {extras.join(" · ")}</small> : null;
                            })()}
                        </label>
                        {form.cfop || form.naturezaOperacao ? (
                            <p className="prd-sub" style={{ margin: "0 0 8px" }}>
                                {rotuloNatureza({ cfop: form.cfop, nome: form.naturezaOperacao })}
                            </p>
                        ) : (
                            <p className="prd-sub" style={{ margin: "0 0 8px" }}>
                                A natureza e o CFOP entram automaticamente pelo cadastro fiscal do cliente.
                            </p>
                        )}
                        <label>
                            Origem
                            <select value={form.origem} onChange={(e) => setForm((a) => ({ ...a, origem: e.target.value }))}>
                                {ORIGENS_PEDIDO.map((origem) => (
                                    <option key={origem} value={origem}>{origem}</option>
                                ))}
                            </select>
                        </label>
                        <EquipeVenda
                            equipe={form.equipe}
                            onChange={(equipe) => setForm((a) => ({ ...a, equipe }))}
                            valorVenda={form.valor}
                            poolPct={form.poolPct}
                            onPoolPct={(poolPct) => setForm((a) => ({ ...a, poolPct }))}
                        />
                        <label>
                            Valor
                            <input type="number" step="0.01" value={form.valor} onChange={(e) => setForm((a) => ({ ...a, valor: e.target.value }))} />
                        </label>
                        <label>
                            Pagamento
                            <select value={form.formaPagamento} onChange={(e) => setForm((a) => ({ ...a, formaPagamento: e.target.value }))}>
                                <option value="">Selecione</option>
                                {FORMAS_PAGAMENTO.map((forma) => (
                                    <option key={forma} value={forma}>{forma}</option>
                                ))}
                            </select>
                        </label>
                        <label>
                            SKU do item (opcional)
                            <input value={form.sku} onChange={(e) => setForm((a) => ({ ...a, sku: e.target.value }))} placeholder="Para lançar estoque depois" />
                        </label>
                        <div className="ctt-menu-acoes">
                            <button type="button" className="prd-btn prd-btn-primary" disabled={trabalhando} onClick={criarPedido}>salvar</button>
                            <button type="button" className="prd-btn" onClick={fecharIncluir}>cancelar</button>
                        </div>
                    </div>
                </div>
            ) : null}

            {olist ? (
                <ImportadorMassa
                    aberto={importadorMassa}
                    ocupado={importando}
                    onFechar={() => setImportadorMassa(false)}
                    titulo="Importar pedidos de venda"
                    descricao="Selecione várias planilhas de pedidos do Olist (.xls/.xlsx/.csv) de uma vez."
                    dica="Vários Excel: pedidos_venda_1-503.xls, pedidos_venda_504-1000.xls…"
                    aceitos=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    permitirXml={false}
                    rotuloItem="pedidos"
                    lerExcel={lerArquivoPedido}
                    mesclar={mesclarLeiturasPedidos}
                    importarLote={importarPedidosLote}
                    onConcluido={async (mensagem) => {
                        setAviso(mensagem);
                        await carregar();
                    }}
                />
            ) : null}
        </div>
    );
}
