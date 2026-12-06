import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, ChevronLeft, Info, ShoppingCart } from "lucide-react";

import ROTAS from "../../constants/rotas";
import { listarContasDoContato } from "../../services/contaReceber.service";
import { listarPedidosDoContato } from "../../services/pedidoVenda.service";

function comoData(valor) {
    if (!valor) {
        return null;
    }
    if (Array.isArray(valor)) {
        const [ano, mes = 1, dia = 1] = valor;
        return new Date(ano, mes - 1, dia);
    }
    const texto = String(valor);
    const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) {
        return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    }
    const data = new Date(valor);
    return Number.isNaN(data.getTime()) ? null : data;
}

function reais(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dataCurta(data) {
    if (!data) {
        return "—";
    }
    return data.toLocaleDateString("pt-BR");
}

function isoDia(data) {
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${data.getFullYear()}-${mes}-${dia}`;
}

function diaFechamento(valor) {
    const data = comoData(valor);
    return data ? data.getDate() : 0;
}

function dataFechamento(ano, mes, dia) {
    const base = new Date(ano, mes, 1);
    const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    return new Date(base.getFullYear(), base.getMonth(), Math.min(dia, ultimo), 23, 59, 59, 999);
}

function cicloQueContem(data, dia) {
    const nesteMes = dataFechamento(data.getFullYear(), data.getMonth(), dia);
    const fim = data <= nesteMes
        ? nesteMes
        : dataFechamento(data.getFullYear(), data.getMonth() + 1, dia);
    const anterior = dataFechamento(fim.getFullYear(), fim.getMonth() - 1, dia);
    const inicio = new Date(anterior);
    inicio.setDate(inicio.getDate() + 1);
    inicio.setHours(0, 0, 0, 0);
    return { inicio, fim };
}

function proximoFechamento(dia, hoje = new Date()) {
    const neste = dataFechamento(hoje.getFullYear(), hoje.getMonth(), dia);
    if (hoje <= neste) {
        return neste;
    }
    return dataFechamento(hoje.getFullYear(), hoje.getMonth() + 1, dia);
}

function paga(conta) {
    const status = String(conta?.status || "").toUpperCase();
    return status === "RECEBIDO" || status === "PAGO";
}

function contaDesteContato(conta, id, nome) {
    if (conta?.clienteId && String(conta.clienteId) !== String(id)) {
        return false;
    }
    const descricao = String(conta?.descricao || "").trim();
    const prefixo = descricao.split(/\s+[—-]\s+/)[0].trim().toLowerCase();
    const nomeNormal = String(nome || "").trim().toLowerCase();
    if (nomeNormal && prefixo && prefixo !== nomeNormal && !nomeNormal.startsWith(prefixo) && !prefixo.startsWith(nomeNormal)) {
        return false;
    }
    return true;
}

function rotaPedido(pedido) {
    const chave = pedido?.numero || pedido?.id || "";
    return `${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(chave)}`;
}

export default function PainelFaturasContato({ contatoId, nome, fechamento, onFechamento }) {
    const [pedidos, setPedidos] = useState([]);
    const [contas, setContas] = useState([]);
    const [carregando, setCarregando] = useState(Boolean(contatoId));
    const [escolhida, setEscolhida] = useState("");
    const dia = diaFechamento(fechamento);

    useEffect(() => {
        if (!contatoId) {
            setPedidos([]);
            setContas([]);
            setCarregando(false);
            return undefined;
        }
        let vivo = true;
        setCarregando(true);
        Promise.all([
            listarPedidosDoContato(contatoId, nome).catch(() => []),
            listarContasDoContato(contatoId, nome).catch(() => [])
        ]).then(([listaPedidos, listaContas]) => {
            if (!vivo) {
                return;
            }
            const id = String(contatoId);
            const nomeNormal = String(nome || "").trim().toLowerCase();
            setPedidos((listaPedidos || []).filter((pedido) => (
                String(pedido.clienteId || "") === id
                || (nomeNormal && String(pedido.cliente || "").trim().toLowerCase() === nomeNormal)
            )));
            setContas((listaContas || []).filter((conta) => contaDesteContato(conta, id, nomeNormal)));
        }).finally(() => {
            if (vivo) {
                setCarregando(false);
            }
        });
        return () => {
            vivo = false;
        };
    }, [contatoId, nome]);

    const faturas = useMemo(() => {
        if (!dia) {
            return [];
        }
        const hoje = new Date();
        const mapa = new Map();
        function garantir(ciclo) {
            const chave = isoDia(ciclo.fim);
            if (!mapa.has(chave)) {
                mapa.set(chave, { chave, inicio: ciclo.inicio, fim: ciclo.fim, pedidos: [], contas: [] });
            }
            return mapa.get(chave);
        }
        garantir(cicloQueContem(hoje, dia));
        pedidos.forEach((pedido) => {
            const data = comoData(pedido.data);
            if (data) {
                garantir(cicloQueContem(data, dia)).pedidos.push(pedido);
            }
        });
        contas.forEach((conta) => {
            const data = comoData(conta.vencimento) || comoData(conta.dataRecebimento);
            if (data) {
                garantir(cicloQueContem(data, dia)).contas.push(conta);
            }
        });
        return [...mapa.values()]
            .sort((a, b) => b.fim - a.fim)
            .slice(0, 24)
            .map((fatura) => {
                const compras = fatura.pedidos.reduce((total, pedido) => total + Number(pedido.valor || 0), 0);
                const aberto = fatura.contas
                    .filter((conta) => !paga(conta))
                    .reduce((total, conta) => total + Number(conta.valorAtualizado ?? conta.valor ?? 0), 0);
                const aberta = hoje <= fatura.fim;
                let status = "Aberta";
                if (!aberta && aberto > 0) {
                    status = "Em aberto";
                } else if (!aberta && (compras > 0 || fatura.contas.length)) {
                    status = "Paga";
                } else if (!aberta) {
                    status = "Fechada";
                }
                return { ...fatura, compras, aberto, status };
            });
    }, [contas, dia, pedidos]);

    const atual = faturas.find((fatura) => fatura.chave === escolhida) || null;

    return (
        <div className="nct-fin nct-fat">
            <section className="nct-card nct-fat-fecha">
                <div className="nct-fat-fecha-titulo">
                    <span className="nct-ico"><Calendar size={18} /></span>
                    <div>
                        <h3>Fechamento da fatura</h3>
                        <p>Escolha a data em que a fatura deste cliente fecha. As compras até esse dia entram na fatura do mês.</p>
                    </div>
                </div>
                <label className="nct-fat-fecha-data">
                    Data de fechamento
                    <input
                        type="date"
                        value={fechamento || ""}
                        onChange={(e) => onFechamento(e.target.value)}
                    />
                </label>
                <p className="nct-fat-fecha-dica">
                    <Info size={16} />
                    <span>
                        {dia ? (
                            <>Fecha todo dia {dia}.<br />Próximo fechamento: <strong>{dataCurta(proximoFechamento(dia))}</strong>.</>
                        ) : (
                            "Defina a data para montar as faturas deste contato."
                        )}
                    </span>
                </p>
            </section>

            <section className="nct-card">
                <header>
                    <span className="nct-fat-head">
                        <span className="nct-ico"><ShoppingCart size={16} /></span>
                        <h3>Faturas</h3>
                    </span>
                </header>
                {carregando ? <p className="nct-vazio">Carregando faturas...</p> : null}
                {!dia ? <p className="nct-vazio">Escolha a data de fechamento para agrupar as compras em faturas.</p> : null}
                {dia && !carregando && !faturas.length ? (
                    <p className="nct-vazio">Nenhuma fatura neste fechamento.</p>
                ) : null}
                {faturas.length && !atual ? (
                    <table className="nct-fin-tabela">
                        <thead>
                            <tr>
                                <th>Período</th>
                                <th>Fechamento</th>
                                <th>Compras</th>
                                <th>Em aberto</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {faturas.map((fatura) => (
                                <tr
                                    key={fatura.chave}
                                    className="nct-fat-linha"
                                    tabIndex={0}
                                    onClick={() => setEscolhida(fatura.chave)}
                                    onKeyDown={(evento) => {
                                        if (evento.key === "Enter" || evento.key === " ") {
                                            evento.preventDefault();
                                            setEscolhida(fatura.chave);
                                        }
                                    }}
                                >
                                    <td>{dataCurta(fatura.inicio)} a {dataCurta(fatura.fim)}</td>
                                    <td>{dataCurta(fatura.fim)}</td>
                                    <td>{reais(fatura.compras)}</td>
                                    <td>{reais(fatura.aberto)}</td>
                                    <td>
                                        <span className={`nct-fat-status is-${fatura.status === "Paga" ? "pago" : fatura.status === "Aberta" ? "aberto" : "atraso"}`}>
                                            <i />
                                            {fatura.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : null}
                {atual ? (
                    <div className="nct-fat-abre">
                        <button type="button" className="nct-fat-voltar" onClick={() => setEscolhida("")}>
                            <ChevronLeft size={16} />
                            Voltar às faturas
                        </button>
                        <div className="nct-fat-abre-topo">
                            <div>
                                <h3>Fatura de {dataCurta(atual.inicio)} a {dataCurta(atual.fim)}</h3>
                                <p>Fechamento em {dataCurta(atual.fim)}</p>
                            </div>
                            <span className={`nct-fat-status is-${atual.status === "Paga" ? "pago" : atual.status === "Aberta" ? "aberto" : "atraso"}`}>
                                <i />
                                {atual.status}
                            </span>
                        </div>
                        <div className="nct-fat-abre-totais">
                            <span><small>Compras</small><strong>{reais(atual.compras)}</strong></span>
                            <span><small>Em aberto</small><strong>{reais(atual.aberto)}</strong></span>
                            <span><small>Pedidos</small><strong>{atual.pedidos.length}</strong></span>
                        </div>
                        {atual.pedidos.length ? (
                            <table className="nct-fin-tabela">
                                <thead>
                                    <tr>
                                        <th>Data</th>
                                        <th>Pedido</th>
                                        <th>Pagamento</th>
                                        <th>Valor</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {atual.pedidos.map((pedido) => (
                                        <tr key={pedido.id || pedido.numero}>
                                            <td>{dataCurta(comoData(pedido.data))}</td>
                                            <td>
                                                <Link to={rotaPedido(pedido)}>{pedido.numero || "Abrir pedido"}</Link>
                                            </td>
                                            <td>{pedido.formaPagamento || "—"}</td>
                                            <td>{reais(pedido.valor)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="nct-fat-vazio">
                                <span className="nct-ico"><ShoppingCart size={18} /></span>
                                <p>Nenhuma compra neste fechamento.</p>
                            </div>
                        )}
                    </div>
                ) : null}
            </section>
        </div>
    );
}
