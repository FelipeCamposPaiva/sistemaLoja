import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Coins, FileText, Info, Package, Search, ShoppingCart, X } from "lucide-react";

import { dataPedidoBr, moedaPedido, notaFiscalPedido, statusListaPedido } from "../../constants/pedidosVenda";
import ROTAS from "../../constants/rotas";
import { carregarPainelVendasContato } from "../../services/pedidoVenda.service";

const ABAS = [
    { id: "notas", nome: "Notas fiscais", Icon: FileText },
    { id: "vendas", nome: "Vendas", Icon: ShoppingCart },
    { id: "produtos", nome: "Produtos", Icon: Package }
];

function numeroBr(valor, casas) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: casas,
        maximumFractionDigits: casas
    });
}

function qtdeBr(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 3
    });
}

function rotaPedido(numero) {
    return `${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(numero || "")}`;
}

function comparar(a, b) {
    if (typeof a === "number" && typeof b === "number") {
        return a - b;
    }
    return String(a ?? "").localeCompare(String(b ?? ""), "pt-BR", { numeric: true, sensitivity: "base" });
}

function ordenarLista(lista, ordem, valorDe) {
    const fator = ordem.direcao === "asc" ? 1 : -1;
    return [...lista].sort((a, b) => comparar(valorDe(a), valorDe(b)) * fator);
}

function Cabecalho({ campo, ordem, onOrdem, children, textual = false }) {
    const ativo = ordem.campo === campo;
    return (
        <th>
            <button
                type="button"
                className={ativo ? "is-on" : ""}
                onClick={() => onOrdem(campo, textual)}
            >
                {children}
                <i aria-hidden="true">{ativo && ordem.direcao === "asc" ? "▲" : "▼"}</i>
            </button>
        </th>
    );
}

function Situacao({ pedido }) {
    const situacao = statusListaPedido(pedido);
    return (
        <span className={`nct-uv-sit is-${situacao.tom}`}>
            <i />
            {situacao.label}
        </span>
    );
}

export default function PainelUltimasVendas({ contatoId, nome, onFechar }) {
    const [aba, setAba] = useState("vendas");
    const [dados, setDados] = useState({ vendas: [], notas: [], produtos: [], produtosLimitados: false });
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [busca, setBusca] = useState("");
    const [ordens, setOrdens] = useState({
        notas: { campo: "data", direcao: "desc" },
        vendas: { campo: "data", direcao: "desc" },
        produtos: { campo: "data", direcao: "desc" }
    });

    useEffect(() => {
        let vivo = true;
        setCarregando(true);
        setErro("");
        carregarPainelVendasContato(contatoId, nome)
            .then((recebido) => {
                if (vivo) {
                    setDados(recebido);
                }
            })
            .catch(() => {
                if (vivo) {
                    setErro("Não foi possível carregar as vendas deste contato.");
                }
            })
            .finally(() => {
                if (vivo) {
                    setCarregando(false);
                }
            });
        return () => {
            vivo = false;
        };
    }, [contatoId, nome]);

    useEffect(() => {
        function tecla(evento) {
            if (evento.key === "Escape") {
                onFechar();
            }
        }
        document.addEventListener("keydown", tecla);
        return () => document.removeEventListener("keydown", tecla);
    }, [onFechar]);

    function mudarOrdem(abaId, campo, textual) {
        setOrdens((atual) => {
            const ordem = atual[abaId];
            const proxima = ordem.campo === campo
                ? { campo, direcao: ordem.direcao === "asc" ? "desc" : "asc" }
                : { campo, direcao: textual ? "asc" : "desc" };
            return { ...atual, [abaId]: proxima };
        });
    }

    const produtosFiltrados = useMemo(() => {
        const termo = busca.trim().toLocaleLowerCase("pt-BR");
        if (!termo) {
            return dados.produtos;
        }
        return dados.produtos.filter((item) => item.descricao.toLocaleLowerCase("pt-BR").includes(termo));
    }, [busca, dados.produtos]);

    const vendas = useMemo(() => ordenarLista(dados.vendas, ordens.vendas, (item) => {
        if (ordens.vendas.campo === "numero") return item.numero || "";
        if (ordens.vendas.campo === "total") return Number(item.valor || 0);
        if (ordens.vendas.campo === "situacao") return statusListaPedido(item).label;
        return new Date(item.data || 0).getTime() || 0;
    }), [dados.vendas, ordens.vendas]);

    const notas = useMemo(() => ordenarLista(dados.notas, ordens.notas, (item) => {
        if (ordens.notas.campo === "numero") return notaFiscalPedido(item);
        if (ordens.notas.campo === "total") return Number(item.valor || 0);
        if (ordens.notas.campo === "situacao") return statusListaPedido(item).label;
        return new Date(item.data || 0).getTime() || 0;
    }), [dados.notas, ordens.notas]);

    const produtos = useMemo(() => ordenarLista(produtosFiltrados, ordens.produtos, (item) => {
        if (ordens.produtos.campo === "descricao") return item.descricao;
        if (ordens.produtos.campo === "valor") return item.valor;
        if (ordens.produtos.campo === "quantidade") return item.quantidade;
        if (ordens.produtos.campo === "tipo") return item.tipo;
        if (ordens.produtos.campo === "numero") return item.numero || "";
        return new Date(item.data || 0).getTime() || 0;
    }), [produtosFiltrados, ordens.produtos]);

    function tabelaMovimento(linhas, abaId, nota) {
        return (
            <div className="nct-uv-tabela">
                <table>
                    <thead>
                        <tr>
                            <Cabecalho campo="numero" ordem={ordens[abaId]} onOrdem={(campo) => mudarOrdem(abaId, campo)}>Número</Cabecalho>
                            <Cabecalho campo="data" ordem={ordens[abaId]} onOrdem={(campo) => mudarOrdem(abaId, campo)}>Data</Cabecalho>
                            <Cabecalho campo="total" ordem={ordens[abaId]} onOrdem={(campo) => mudarOrdem(abaId, campo)}>Total</Cabecalho>
                            <Cabecalho campo="situacao" ordem={ordens[abaId]} onOrdem={(campo, textual) => mudarOrdem(abaId, campo, textual)} textual>Situação</Cabecalho>
                        </tr>
                    </thead>
                    <tbody>
                        {linhas.map((pedido) => {
                            const numero = nota ? notaFiscalPedido(pedido) : pedido.numero;
                            return (
                                <tr key={`${abaId}-${pedido.id || pedido.numero}-${numero}`}>
                                    <td>
                                        <Link to={rotaPedido(pedido.numero)}>{numero || "—"}</Link>
                                    </td>
                                    <td>{dataPedidoBr(pedido.data)}</td>
                                    <td className="is-num">{numeroBr(pedido.valor, 2)}</td>
                                    <td><Situacao pedido={pedido} /></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    }

    let corpo = null;
    if (carregando) {
        corpo = <p className="nct-uv-estado">Carregando as últimas movimentações...</p>;
    } else if (erro) {
        corpo = <p className="nct-uv-estado">{erro}</p>;
    } else if (aba === "produtos") {
        corpo = (
            <>
                <div className="nct-uv-filtro">
                    <p>Outros produtos</p>
                    <label>
                        <input
                            value={busca}
                            placeholder="Buscar pela descrição"
                            onChange={(evento) => setBusca(evento.target.value)}
                        />
                        <Search size={16} />
                    </label>
                    <small>Utilize as primeiras letras da descrição do produto.</small>
                </div>
                {produtos.length ? (
                    <div className="nct-uv-tabela">
                        <table>
                            <thead>
                                <tr>
                                    <Cabecalho campo="descricao" ordem={ordens.produtos} onOrdem={(campo, textual) => mudarOrdem("produtos", campo, textual)} textual>Descrição</Cabecalho>
                                    <Cabecalho campo="valor" ordem={ordens.produtos} onOrdem={(campo) => mudarOrdem("produtos", campo)}>Valor unitário</Cabecalho>
                                    <Cabecalho campo="quantidade" ordem={ordens.produtos} onOrdem={(campo) => mudarOrdem("produtos", campo)}>Qtde.</Cabecalho>
                                    <Cabecalho campo="data" ordem={ordens.produtos} onOrdem={(campo) => mudarOrdem("produtos", campo)}>Data</Cabecalho>
                                    <Cabecalho campo="tipo" ordem={ordens.produtos} onOrdem={(campo, textual) => mudarOrdem("produtos", campo, textual)} textual>Tipo</Cabecalho>
                                    <Cabecalho campo="numero" ordem={ordens.produtos} onOrdem={(campo) => mudarOrdem("produtos", campo)}>Número</Cabecalho>
                                </tr>
                            </thead>
                            <tbody>
                                {produtos.map((item, indice) => (
                                    <tr key={`${item.numero}-${item.descricao}-${indice}`}>
                                        <td title={item.descricao}>{item.descricao}</td>
                                        <td className="is-num">{numeroBr(item.valor, 2)}</td>
                                        <td className="is-num">{qtdeBr(item.quantidade)}</td>
                                        <td>{dataPedidoBr(item.data)}</td>
                                        <td>{item.tipo}</td>
                                        <td><Link to={rotaPedido(item.numero)}>{item.numero || "—"}</Link></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="nct-uv-estado">Nenhum produto encontrado para este contato.</p>
                )}
            </>
        );
    } else if (aba === "notas") {
        corpo = notas.length
            ? tabelaMovimento(notas, "notas", true)
            : <p className="nct-uv-estado">Nenhuma nota fiscal vinculada às vendas recentes.</p>;
    } else {
        corpo = vendas.length
            ? tabelaMovimento(vendas, "vendas", false)
            : <p className="nct-uv-estado">Nenhuma venda neste contato.</p>;
    }

    const linhasResumo = aba === "notas" ? notas : aba === "produtos" ? produtos : vendas;
    const valorResumo = aba === "produtos"
        ? produtos.reduce((soma, item) => soma + Number(item.valor || 0) * Number(item.quantidade || 0), 0)
        : linhasResumo.reduce((soma, item) => soma + Number(item.valor || 0), 0);
    const textoQuantidade = aba === "produtos"
        ? `${produtos.length} ${produtos.length === 1 ? "item" : "itens"}`
        : aba === "notas"
            ? `${notas.length} ${notas.length === 1 ? "nota" : "notas"}`
            : `${vendas.length} ${vendas.length === 1 ? "venda" : "vendas"}`;
    const notaRodape = aba === "produtos"
        ? (dados.produtosLimitados ? "Mostrando os itens das vendas mais recentes." : "Itens das vendas mais recentes deste contato.")
        : "São exibidos apenas os 10 últimos registros.";

    return createPortal(
        <div className="nct-uv" role="presentation" onClick={onFechar}>
            <section
                className="nct-uv-folha"
                role="dialog"
                aria-modal="true"
                aria-label="Últimas vendas"
                onClick={(evento) => evento.stopPropagation()}
            >
                <header className="nct-uv-topo">
                    <div className="nct-uv-marca">
                        <span className="nct-uv-ico" aria-hidden="true"><ShoppingCart size={20} /></span>
                        <div>
                            <h2>Últimas vendas</h2>
                            <p>Cliente: {nome || "—"}</p>
                        </div>
                    </div>
                    <button type="button" className="nct-uv-x" onClick={onFechar} aria-label="Fechar">
                        <X size={18} />
                    </button>
                </header>
                <div className="nct-uv-abas" role="tablist">
                    {ABAS.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={aba === item.id}
                            className={aba === item.id ? "is-on" : ""}
                            onClick={() => setAba(item.id)}
                        >
                            <item.Icon size={16} />
                            {item.nome}
                        </button>
                    ))}
                </div>
                <div className="nct-uv-corpo">
                    {!carregando && !erro && linhasResumo.length ? (
                        <div className="nct-uv-resumo">
                            <div>
                                <ShoppingCart size={18} />
                                <div>
                                    <small>{aba === "produtos" ? "Itens listados" : aba === "notas" ? "Notas fiscais" : "Total de vendas"}</small>
                                    <strong>{textoQuantidade}</strong>
                                </div>
                            </div>
                            <div>
                                <Coins size={18} />
                                <div>
                                    <small>Valor total</small>
                                    <strong>{moedaPedido(valorResumo)}</strong>
                                </div>
                            </div>
                        </div>
                    ) : null}
                    {corpo}
                </div>
                <footer>
                    <p><Info size={15} /> {notaRodape}</p>
                    <button type="button" onClick={onFechar}>Fechar</button>
                </footer>
            </section>
        </div>,
        document.body
    );
}
