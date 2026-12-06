import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Clock, Lightbulb, ShoppingBag, ShoppingCart, Wallet } from "lucide-react";

import { formatarLimite } from "../../constants/mascarasContato";
import ROTAS from "../../constants/rotas";
import { listarContasDoContato } from "../../services/contaReceber.service";
import { listarPedidosDoContato } from "../../services/pedidoVenda.service";

const PERIODOS = [
    { id: "30", nome: "Últimos 30 dias" },
    { id: "3", nome: "Últimos 3 meses" },
    { id: "6", nome: "Últimos 6 meses" },
    { id: "12", nome: "Últimos 12 meses" },
    { id: "mes", nome: "Este mês" },
    { id: "ano", nome: "Este ano" },
    { id: "tudo", nome: "Todo o período" },
    { id: "personalizado", nome: "Personalizar período" }
];

function periodoPadrao() {
    return { modo: "12", de: "", ate: "" };
}

function isoDia(data) {
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${data.getFullYear()}-${mes}-${dia}`;
}

const FECHADOS = new Set(["CANCELADO", "ENTREGUE", "CONCLUIDO", "FATURADO", "ENVIADO"]);

function comoData(valor) {
    if (!valor) {
        return null;
    }
    if (Array.isArray(valor)) {
        const [ano, mes = 1, dia = 1] = valor;
        return new Date(ano, mes - 1, dia);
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

function dataHora(data) {
    if (!data) {
        return "—";
    }
    const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `${data.toLocaleDateString("pt-BR")} ${hora}`;
}

function normalizarNome(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

function nomeCitado(descricao) {
    const primeiro = String(descricao || "").trim().split(/\s+[—–]\s+/)[0].trim();
    if (!primeiro || primeiro.length < 3 || (primeiro.match(/\d/g) || []).length > 2) {
        return "";
    }
    return primeiro;
}

function contaDesteContato(conta, id, nome) {
    const citado = normalizarNome(nomeCitado(conta?.descricao));
    const alvo = normalizarNome(nome);
    if (citado && alvo) {
        return citado === alvo;
    }
    return String(conta?.clienteId || conta?.cliente_id || "") === String(id || "");
}

function partesConta(descricao) {
    const partes = String(descricao || "").split(/\s+[—–]\s+/).map((parte) => parte.trim()).filter(Boolean);
    const documento = partes.length >= 2 && /^[\d./-]+$/.test(partes[1]) ? partes[1] : "";
    const historico = partes.length >= 3 ? partes.slice(2).join(" — ") : "";
    const venda = (historico.match(/pedido de venda n[ºo°.]?\s*(\d+)/i) || [])[1] || "";
    const parcela = historico.match(/parcela\s+(\d+)\s*\/\s*(\d+)/i);
    let texto = "Conta a receber";
    if (parcela) {
        texto = `Parcela ${parcela[1]}/${parcela[2]}`;
    } else if (/pedido de venda/i.test(historico)) {
        texto = "Recebimento do pedido";
    } else if (historico) {
        texto = historico;
    }
    return { documento, venda, descricao: texto };
}

function haDias(data) {
    if (!data) {
        return "";
    }
    const dias = Math.max(0, Math.round((Date.now() - data.getTime()) / 86400000));
    if (dias === 0) {
        return "hoje";
    }
    if (dias === 1) {
        return "há 1 dia";
    }
    return `há ${dias} dias`;
}

function mesAno(data) {
    const meses = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    return `${meses[data.getMonth()]}/${String(data.getFullYear()).slice(2)}`;
}

function inicioMes(data) {
    return new Date(data.getFullYear(), data.getMonth(), 1);
}

function intervaloDe(periodo) {
    const hoje = new Date();
    hoje.setHours(23, 59, 59, 999);
    const inicio = new Date();
    inicio.setHours(0, 0, 0, 0);
    if (periodo.modo === "personalizado") {
        return {
            de: periodo.de ? new Date(`${periodo.de}T00:00:00`) : null,
            ate: periodo.ate ? new Date(`${periodo.ate}T23:59:59`) : null
        };
    }
    if (periodo.modo === "tudo") {
        return { de: null, ate: null };
    }
    if (periodo.modo === "mes") {
        return { de: new Date(inicio.getFullYear(), inicio.getMonth(), 1), ate: hoje };
    }
    if (periodo.modo === "ano") {
        return { de: new Date(inicio.getFullYear(), 0, 1), ate: hoje };
    }
    if (periodo.modo === "30") {
        const de = new Date(inicio);
        de.setDate(de.getDate() - 29);
        return { de, ate: hoje };
    }
    const meses = Number(periodo.modo) || 12;
    return {
        de: new Date(inicio.getFullYear(), inicio.getMonth() - (meses - 1), 1),
        ate: hoje
    };
}

function dentroDe(data, faixa) {
    if (!data) {
        return false;
    }
    if (faixa.de && data < faixa.de) {
        return false;
    }
    if (faixa.ate && data > faixa.ate) {
        return false;
    }
    return true;
}

function mesesDaFaixa(faixa, datas) {
    let de = faixa.de ? inicioMes(faixa.de) : null;
    let ate = faixa.ate ? inicioMes(faixa.ate) : inicioMes(new Date());
    if (!de) {
        const antigos = datas.filter(Boolean).sort((a, b) => a - b);
        de = antigos.length ? inicioMes(antigos[0]) : new Date(ate.getFullYear(), ate.getMonth() - 11, 1);
    }
    if (de > ate) {
        const troca = de;
        de = ate;
        ate = troca;
    }
    const meses = [];
    const cursor = new Date(de);
    while (cursor <= ate && meses.length < 36) {
        meses.push(new Date(cursor));
        cursor.setMonth(cursor.getMonth() + 1);
    }
    return meses;
}

function rotuloPeriodo(prefixo, periodo) {
    if (periodo.modo === "personalizado") {
        const de = dataCurta(periodo.de ? new Date(`${periodo.de}T12:00:00`) : null);
        const ate = dataCurta(periodo.ate ? new Date(`${periodo.ate}T12:00:00`) : null);
        if (periodo.de && periodo.ate) {
            return `${prefixo} de ${de} a ${ate}`;
        }
        if (periodo.de) {
            return `${prefixo} a partir de ${de}`;
        }
        if (periodo.ate) {
            return `${prefixo} até ${ate}`;
        }
        return `${prefixo} no período`;
    }
    const item = PERIODOS.find((opcao) => opcao.id === periodo.modo);
    if (periodo.modo === "tudo") {
        return `${prefixo} em todo o período`;
    }
    if (periodo.modo === "mes") {
        return `${prefixo} deste mês`;
    }
    if (periodo.modo === "ano") {
        return `${prefixo} deste ano`;
    }
    if (periodo.modo === "30") {
        return `${prefixo} nos últimos 30 dias`;
    }
    return `${prefixo} nos últimos ${item?.id || 12} meses`;
}

function SeletorPeriodo({ periodo, onChange }) {
    function mudarModo(modo) {
        if (modo !== "personalizado") {
            onChange({ ...periodo, modo });
            return;
        }
        const hoje = new Date();
        const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1);
        onChange({
            modo,
            de: periodo.de || isoDia(inicio),
            ate: periodo.ate || isoDia(hoje)
        });
    }

    return (
        <div className="nct-fin-periodo">
            <select value={periodo.modo} onChange={(e) => mudarModo(e.target.value)}>
                {PERIODOS.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
            </select>
            {periodo.modo === "personalizado" ? (
                <>
                    <label>
                        De
                        <input
                            type="date"
                            value={periodo.de}
                            max={periodo.ate || undefined}
                            onChange={(e) => onChange({ ...periodo, de: e.target.value })}
                        />
                    </label>
                    <label>
                        Até
                        <input
                            type="date"
                            value={periodo.ate}
                            min={periodo.de || undefined}
                            onChange={(e) => onChange({ ...periodo, ate: e.target.value })}
                        />
                    </label>
                </>
            ) : null}
        </div>
    );
}

function statusConta(conta) {
    return String(conta?.status || "ABERTO").toUpperCase();
}

function paga(conta) {
    const status = statusConta(conta);
    return status === "RECEBIDO" || status === "PAGO";
}

function atrasada(conta, hoje) {
    if (paga(conta)) {
        return false;
    }
    const vencimento = comoData(conta?.vencimento);
    return Boolean(vencimento && vencimento < hoje);
}

function valorConta(conta) {
    return Number(conta?.valorAtualizado ?? conta?.valor ?? 0);
}

export default function PainelFinanceiroContato({ contatoId, nome, limite, onLimite }) {
    const [pedidos, setPedidos] = useState([]);
    const [contas, setContas] = useState([]);
    const [periodoCompras, setPeriodoCompras] = useState(periodoPadrao);
    const [periodoPagamentos, setPeriodoPagamentos] = useState(periodoPadrao);
    const [carregando, setCarregando] = useState(Boolean(contatoId));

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
            setContas((listaContas || []).filter((conta) => contaDesteContato(conta, id, nomeNormal ? nome : "")));
        }).finally(() => {
            if (vivo) {
                setCarregando(false);
            }
        });
        return () => {
            vivo = false;
        };
    }, [contatoId, nome]);

    const painel = useMemo(() => {
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const trinta = new Date(hoje);
        trinta.setDate(trinta.getDate() - 30);
        const sessenta = new Date(hoje);
        sessenta.setDate(sessenta.getDate() - 60);

        const compras30 = pedidos.filter((pedido) => {
            const data = comoData(pedido.data);
            return data && data >= trinta;
        });
        const comprasAntes = pedidos.filter((pedido) => {
            const data = comoData(pedido.data);
            return data && data >= sessenta && data < trinta;
        });
        const soma = (lista) => lista.reduce((total, pedido) => total + Number(pedido.valor || 0), 0);
        const atual = soma(compras30);
        const anterior = soma(comprasAntes);
        const variacao = anterior > 0 ? Math.round(((atual - anterior) / anterior) * 100) : (atual > 0 ? 100 : 0);

        const abertos = pedidos.filter((pedido) => !FECHADOS.has(String(pedido.status || "").toUpperCase()));
        const atrasados = contas.filter((conta) => atrasada(conta, hoje));
        const ultima = pedidos
            .map((pedido) => comoData(pedido.data))
            .filter(Boolean)
            .sort((a, b) => b - a)[0] || null;

        const faixaCompras = intervaloDe(periodoCompras);
        const barras = mesesDaFaixa(
            faixaCompras,
            pedidos.map((pedido) => comoData(pedido.data))
        ).map((mes) => {
            const fim = new Date(mes.getFullYear(), mes.getMonth() + 1, 1);
            const valor = pedidos
                .filter((pedido) => {
                    const data = comoData(pedido.data);
                    return data && data >= mes && data < fim && dentroDe(data, faixaCompras);
                })
                .reduce((total, pedido) => total + Number(pedido.valor || 0), 0);
            return { rotulo: mesAno(mes), valor };
        });

        const faixaPagamentos = intervaloDe(periodoPagamentos);
        const janela = contas.filter((conta) => (
            dentroDe(comoData(conta.dataRecebimento) || comoData(conta.vencimento), faixaPagamentos)
        ));
        const pagos = janela.filter(paga).reduce((total, conta) => total + valorConta(conta), 0);
        const atrasoValor = janela.filter((conta) => atrasada(conta, hoje)).reduce((total, conta) => total + valorConta(conta), 0);
        const abertoValor = janela
            .filter((conta) => !paga(conta) && !atrasada(conta, hoje))
            .reduce((total, conta) => total + valorConta(conta), 0);
        const totalSituacao = pagos + atrasoValor + abertoValor;

        const contasDoCliente = contas.filter((conta) => contaDesteContato(conta, contatoId, nome));
        const vendasCitadas = new Set();
        const pagamentos = contasDoCliente.map((conta) => {
            const partes = partesConta(conta.descricao);
            if (partes.venda) {
                vendasCitadas.add(partes.venda);
            }
            const recebida = paga(conta);
            let status = "Em aberto";
            if (recebida) {
                status = "Pago";
            } else if (atrasada(conta, hoje)) {
                status = "Atrasado";
            }
            return {
                id: `rec-${conta.id}`,
                data: comoData(conta.dataRecebimento) || comoData(conta.vencimento),
                tipo: recebida ? "Pagamento" : "Cobrança",
                documento: partes.documento || `REC-${String(conta.id || "").padStart(6, "0")}`,
                descricao: partes.descricao,
                venda: partes.venda || "—",
                valor: recebida ? Number(conta.valorPago || conta.valor || 0) : valorConta(conta),
                status
            };
        });
        const vendas = pedidos
            .filter((pedido) => Number(pedido.valor || 0) > 0)
            .filter((pedido) => !vendasCitadas.has(String(pedido.numero || "").replace(/\D/g, "")))
            .map((pedido) => {
                const numero = String(pedido.numero || pedido.id || "");
                const ligadas = contasDoCliente.filter((conta) => numero && String(conta.descricao || "").includes(numero));
                let status = "Em aberto";
                if (ligadas.some((conta) => atrasada(conta, hoje))) {
                    status = "Atrasado";
                } else if (ligadas.length && ligadas.every(paga)) {
                    status = "Pago";
                } else if (FECHADOS.has(String(pedido.status || "").toUpperCase())) {
                    status = "Pago";
                }
                return {
                    id: `ped-${pedido.id}`,
                    data: comoData(pedido.data),
                    tipo: "Venda",
                    documento: numero,
                    descricao: "Pedido de venda",
                    venda: numero || "—",
                    valor: Number(pedido.valor || 0),
                    status
                };
            });
        const movimentos = [...vendas, ...pagamentos]
            .filter((item) => dentroDe(item.data, faixaPagamentos))
            .sort((a, b) => (b.data?.getTime() || 0) - (a.data?.getTime() || 0));

        return {
            atual,
            variacao,
            abertos: abertos.length,
            abertosValor: soma(abertos),
            atrasados: atrasados.length,
            atrasadosValor: atrasados.reduce((total, conta) => total + valorConta(conta), 0),
            ultima,
            barras,
            pagos,
            atrasoValor,
            abertoValor,
            totalSituacao,
            movimentos
        };
    }, [pedidos, contas, periodoCompras, periodoPagamentos, contatoId, nome]);

    const topo = Math.max(...painel.barras.map((item) => item.valor), 1);
    const total = painel.totalSituacao || 1;
    const pct = (valor) => Math.round((valor / total) * 100);
    const pagosPct = painel.totalSituacao ? pct(painel.pagos) : 0;
    const abertoPct = painel.totalSituacao ? pct(painel.abertoValor) : 0;
    const atrasoPct = painel.totalSituacao ? Math.max(0, 100 - pagosPct - abertoPct) : 0;

    return (
        <div className="nct-fin">
            <div className="nct-fin-kpis">
                <article>
                    <span className="nct-fin-ico is-rosa"><Wallet size={16} /></span>
                    <small>Limite de crédito</small>
                    <strong>{reais(Number(String(limite || "0").replace(/\./g, "").replace(",", ".")) || 0)}</strong>
                </article>
                <article>
                    <span className="nct-fin-ico is-verde"><ShoppingCart size={16} /></span>
                    <small>Total de compras (30 dias)</small>
                    <strong>{carregando ? "…" : reais(painel.atual)}</strong>
                    <em className={painel.variacao < 0 ? "is-baixa" : ""}>
                        {carregando ? "Buscando compras deste contato" : `${painel.variacao > 0 ? "+" : ""}${painel.variacao}% vs. 30 dias anteriores`}
                    </em>
                </article>
                <article>
                    <span className="nct-fin-ico is-roxo"><ShoppingBag size={16} /></span>
                    <small>Pedidos em aberto</small>
                    <strong>{carregando ? "…" : painel.abertos}</strong>
                    <em>{carregando ? "…" : reais(painel.abertosValor)}</em>
                </article>
                <article>
                    <span className="nct-fin-ico is-laranja"><Clock size={16} /></span>
                    <small>Atrasados</small>
                    <strong>{carregando ? "…" : painel.atrasados}</strong>
                    <em>{carregando ? "…" : reais(painel.atrasadosValor)}</em>
                </article>
                <article>
                    <span className="nct-fin-ico is-azul"><Calendar size={16} /></span>
                    <small>Última compra</small>
                    <strong>{carregando ? "…" : dataCurta(painel.ultima)}</strong>
                    <em>{carregando ? "…" : (haDias(painel.ultima) || "Sem compras")}</em>
                </article>
            </div>

            <div className="nct-fin-graficos">
                <section className="nct-card">
                    <header>
                        <h3>{rotuloPeriodo("Compras", periodoCompras)}</h3>
                        <SeletorPeriodo periodo={periodoCompras} onChange={setPeriodoCompras} />
                    </header>
                    <div className="nct-fin-barras" style={{ gridTemplateColumns: `repeat(${painel.barras.length}, 1fr)` }}>
                        {painel.barras.map((item) => (
                            <div key={item.rotulo}>
                                <i style={{ height: `${Math.max(4, (item.valor / topo) * 100)}%` }} title={reais(item.valor)} />
                                <span>{item.rotulo}</span>
                            </div>
                        ))}
                    </div>
                </section>
                <section className="nct-card">
                    <header>
                        <h3>{rotuloPeriodo("Pagamentos", periodoPagamentos)}</h3>
                        <SeletorPeriodo periodo={periodoPagamentos} onChange={setPeriodoPagamentos} />
                    </header>
                    <div className="nct-fin-dona">
                        <div
                            className="nct-fin-anel"
                            style={{
                                background: painel.totalSituacao
                                    ? `conic-gradient(#22c55e 0 ${pagosPct}%, #eab308 ${pagosPct}% ${pagosPct + abertoPct}%, #f43f5e ${pagosPct + abertoPct}% 100%)`
                                    : "#f6d7e6"
                            }}
                        >
                            <span>
                                <strong>{painel.totalSituacao ? `${pagosPct}%` : "—"}</strong>
                                <small>{painel.totalSituacao ? "pagos" : "sem dados"}</small>
                            </span>
                        </div>
                        <ul>
                            {[
                                { classe: "is-pago", nome: "Pagos", pct: pagosPct, valor: painel.pagos },
                                { classe: "is-aberto", nome: "Em aberto", pct: abertoPct, valor: painel.abertoValor },
                                { classe: "is-atraso", nome: "Atrasados", pct: atrasoPct, valor: painel.atrasoValor }
                            ].map((item) => (
                                <li key={item.nome}>
                                    <i className={item.classe} />
                                    <div>
                                        <b>{item.nome}</b>
                                        <small>{item.pct}%</small>
                                    </div>
                                    <span>{reais(item.valor)}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <p className="nct-fin-soma">
                        <span>Total no período</span>
                        <strong>{reais(painel.totalSituacao)}</strong>
                    </p>
                </section>
            </div>

            <section className="nct-card nct-fin-limite">
                <header>
                    <span className="nct-fin-ico is-rosa"><Wallet size={16} /></span>
                    <div>
                        <h3>Limite de crédito</h3>
                        <p>Defina o limite de crédito deste cliente. Para não limitar o crédito, deixe o campo zerado.</p>
                    </div>
                </header>
                <div>
                    <label>
                        Limite de crédito
                        <span className="nct-fin-moeda">
                            <em>R$</em>
                            <input
                                value={limite ?? "0,00"}
                                onChange={(e) => onLimite(e.target.value)}
                                onBlur={(e) => onLimite(formatarLimite(e.target.value))}
                            />
                        </span>
                    </label>
                    <p className="nct-fin-dica">
                        <Lightbulb size={16} />
                        Esse limite será utilizado para controle de pedidos, vendas e condições de pagamento.
                    </p>
                </div>
            </section>

            <section className="nct-card">
                <header>
                    <h3>Últimas movimentações financeiras</h3>
                    <Link to={contatoId ? `${ROTAS.CONTAS_RECEBER}?contato=${contatoId}` : ROTAS.CONTAS_RECEBER}>Ver todas</Link>
                </header>
                {carregando ? <p className="nct-vazio">Carregando movimentações...</p> : null}
                {!carregando && !painel.movimentos.length ? (
                    <p className="nct-vazio">
                        {contatoId ? "Nenhuma compra ou cobrança deste contato ainda." : "As movimentações aparecem depois que o contato for salvo."}
                    </p>
                ) : null}
                {painel.movimentos.length ? (
                    <table className="nct-fin-tabela">
                        <thead>
                            <tr>
                                <th>Data e hora</th>
                                <th>Tipo</th>
                                <th>Documento</th>
                                <th>Descrição</th>
                                <th>Nº da venda</th>
                                <th>Valor</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {painel.movimentos.map((item) => (
                                <tr key={item.id}>
                                    <td>{dataHora(item.data)}</td>
                                    <td>{item.tipo}</td>
                                    <td>{item.documento}</td>
                                    <td>{item.descricao}</td>
                                    <td>{item.venda || "—"}</td>
                                    <td>{reais(item.valor)}</td>
                                    <td><span className={`nct-fin-status is-${item.status === "Pago" ? "pago" : item.status === "Atrasado" ? "atraso" : "aberto"}`}>{item.status}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : null}
            </section>
        </div>
    );
}
