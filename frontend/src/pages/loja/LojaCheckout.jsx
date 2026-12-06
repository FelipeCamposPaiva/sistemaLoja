import { useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

import {
    agendamentoVisivel,
    brl,
    clienteLojaAtual,
    envioExpressaDisponivel,
    lerCarrinho,
    limparCarrinho,
    PERIODOS_ENTREGA,
    resumoCarrinho,
    rotuloDesconto,
    TEMPOS_EXPRESSA
} from "../../constants/loja";
import api from "../../services/api";

export default function LojaCheckout() {
    const { cfg } = useOutletContext();
    const navigate = useNavigate();
    const cliente = clienteLojaAtual();
    const itens = lerCarrinho();
    const ck = cfg.checkout || {};
    const pagamentos = (cfg.pagamentos || []).filter((p) => p.ativo);
    const envios = (cfg.envios || []).filter((p) => p.ativo && envioExpressaDisponivel(p, cfg));
    const pessoaTravada = Number(ck.quemCompra) === 2 ? "pj" : Number(ck.quemCompra) === 3 ? "pf" : "";
    const [etapaEmail, setEtapaEmail] = useState(ck.pularEmail === false);
    const [form, setForm] = useState({
        nome: cliente?.nome || "",
        email: cliente?.email || "",
        telefone: cliente?.telefone || "",
        cidade: cfg.dados.cidade,
        uf: cfg.dados.uf,
        pessoa: pessoaTravada || "pf",
        pagamento: pagamentos[0]?.nome || "Pix",
        envio: envios[0]?.nome || "Retirar na loja",
        mensagem: "",
        entregaData: "",
        entregaPeriodo: ck.agendarPeriodos?.[0] || "03",
        embalagem: false
    });
    const [erro, setErro] = useState("");
    const [ok, setOk] = useState("");
    const [salvando, setSalvando] = useState(false);
    const embalagemItem = ck.embalagem ? {
        id: ck.embalagemId || "embalagem",
        sku: ck.embalagemId || "embalagem",
        nome: "Embalagem para presente",
        preco: Number(ck.embalagemValor) || 0,
        qtd: 1,
        embalagem: true
    } : null;
    const itensPedido = form.embalagem && embalagemItem ? [...itens, embalagemItem] : itens;
    const resumo = resumoCarrinho(itensPedido, cfg);
    const agenda = agendamentoVisivel(form.envio, cfg);
    const expressaNome = ck.expressa && ck.expressaEnvio && String(form.envio).toLocaleLowerCase("pt-BR") === String(ck.expressaEnvio).toLocaleLowerCase("pt-BR");

    if (!itens.length && !ok) {
        return (
            <section className="lj-sec">
                <h1>Checkout</h1>
                <p>Seu carrinho está vazio.</p>
                <Link to="/">Voltar à loja</Link>
            </section>
        );
    }

    async function enviar(e) {
        e.preventDefault();
        setErro("");
        if (!form.nome.trim()) {
            setErro("Informe seu nome.");
            return;
        }
        if (agenda) {
            const data = new Date(`${form.entregaData}T12:00:00`);
            const hoje = new Date();
            hoje.setHours(12, 0, 0, 0);
            const min = new Date(hoje);
            min.setDate(min.getDate() + Number(ck.agendarInicio || 0));
            const max = new Date(hoje);
            max.setDate(max.getDate() + Number(ck.agendarFim || 0));
            const bloqueada = !form.entregaData
                || Number.isNaN(data.getTime())
                || data < min
                || data > max
                || (ck.agendarSem || []).map(Number).includes(data.getDay())
                || form.entregaData === ck.agendarBloqueio;
            if (bloqueada) {
                setErro("Essa data não está disponível para entrega.");
                return;
            }
        }
        setSalvando(true);
        try {
            const extras = itens
                .filter((i) => i.personalizacao || i.medidas)
                .map((i) => `${i.nome}: ${[i.personalizacao, i.medidas].filter(Boolean).join(" · ")}`)
                .join(" | ");
            const pessoa = form.pessoa === "pj" ? "Pessoa jurídica" : "Pessoa física";
            const periodo = PERIODOS_ENTREGA[form.entregaPeriodo] || form.entregaPeriodo;
            const { data } = await api.post("/publico/vitrine/pedido", {
                nome: form.nome.trim(),
                email: form.email.trim(),
                telefone: form.telefone.trim(),
                cidade: form.cidade,
                uf: form.uf,
                pagamento: form.pagamento,
                envio: form.envio,
                observacoes: [
                    pessoa,
                    resumo.atual ? `Cupom ${resumo.atual.codigo} ${resumo.automatico ? (resumo.atual.beneficio || "") : rotuloDesconto(resumo.atual.desconto, resumo.fixo)}` : "",
                    agenda ? `Entrega ${form.entregaData} · ${periodo}` : "",
                    form.embalagem ? "Embalagem para presente" : "",
                    form.mensagem.trim(),
                    extras
                ].filter(Boolean).join(" · "),
                itens: itensPedido.map((i) => ({
                    id: i.id,
                    sku: i.sku,
                    qtd: i.qtd
                }))
            }, { aviso: false });
            limparCarrinho();
            setOk(data?.numero || "");
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Não foi possível gravar o pedido no sistema. Tente de novo.");
        } finally {
            setSalvando(false);
        }
    }

    if (ok) {
        return (
            <section className="lj-sec lj-center">
                <h1>Pedido {ok} recebido</h1>
                <p>Ele já aparece em Pedidos de Venda no ERP.</p>
                <button type="button" className="lj-add" onClick={() => navigate("/")}>Continuar comprando</button>
            </section>
        );
    }

    if (etapaEmail) {
        return (
            <section className="lj-sec lj-check">
                <h1>Finalizar compra</h1>
                <form
                    className="lj-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!form.email.includes("@")) {
                            setErro("Informe um e-mail válido.");
                            return;
                        }
                        setErro("");
                        setEtapaEmail(false);
                    }}
                >
                    {erro ? <p className="lj-erro">{erro}</p> : null}
                    <label>E-mail<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
                    <button type="submit" className="lj-add">Continuar</button>
                </form>
            </section>
        );
    }

    return (
        <section className="lj-sec lj-check">
            <h1>Finalizar compra</h1>
            <form onSubmit={enviar} className="lj-form">
                {erro ? <p className="lj-erro">{erro}</p> : null}
                <label>Nome<input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
                <label>
                    Cadastro
                    <select
                        value={form.pessoa}
                        disabled={Boolean(pessoaTravada)}
                        onChange={(e) => setForm({ ...form, pessoa: e.target.value })}
                    >
                        {pessoaTravada !== "pj" ? <option value="pf">Pessoa física</option> : null}
                        {pessoaTravada !== "pf" ? <option value="pj">Pessoa jurídica</option> : null}
                    </select>
                </label>
                <label>E-mail<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
                <label>Telefone<input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></label>
                <label>Cidade<input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} /></label>
                <label>UF<input value={form.uf} onChange={(e) => setForm({ ...form, uf: e.target.value })} /></label>
                <label>
                    Pagamento
                    <select value={form.pagamento} onChange={(e) => setForm({ ...form, pagamento: e.target.value })}>
                        {pagamentos.map((p) => <option key={p.id}>{p.nome}</option>)}
                    </select>
                </label>
                <label>
                    Envio
                    <select value={form.envio} onChange={(e) => setForm({ ...form, envio: e.target.value })}>
                        {envios.map((p) => <option key={p.id}>{p.nome}</option>)}
                    </select>
                </label>
                {expressaNome ? <p className="lj-muted">Entrega expressa em {TEMPOS_EXPRESSA[ck.expressaTempo] || "45 minutos"}.</p> : null}
                {agenda ? (
                    <>
                        <label>
                            Data da entrega
                            <input type="date" value={form.entregaData} onChange={(e) => setForm({ ...form, entregaData: e.target.value })} required />
                        </label>
                        <label>
                            Período
                            <select value={form.entregaPeriodo} onChange={(e) => setForm({ ...form, entregaPeriodo: e.target.value })}>
                                {(ck.agendarPeriodos || []).map((codigo) => (
                                    <option key={codigo} value={codigo}>{PERIODOS_ENTREGA[codigo] || codigo}</option>
                                ))}
                            </select>
                        </label>
                    </>
                ) : null}
                {ck.embalagem ? (
                    <label className="lj-check-emb">
                        <input type="checkbox" checked={form.embalagem} onChange={(e) => setForm({ ...form, embalagem: e.target.checked })} />
                        Embalagem para presente · {brl(ck.embalagemValor)}
                    </label>
                ) : null}
                {ck.mensagem !== false ? (
                    <label>
                        Mensagem
                        <textarea rows={3} value={form.mensagem} onChange={(e) => setForm({ ...form, mensagem: e.target.value })} placeholder="Observações do pedido" />
                    </label>
                ) : null}
                <p>Subtotal {brl(resumo.bruto)}</p>
                {resumo.desconto ? <p>Cupom {resumo.atual.codigo} -{brl(resumo.desconto)}</p> : null}
                <p>Total <strong>{brl(/pix/i.test(form.pagamento) ? resumo.pix : resumo.subtotal)}</strong></p>
                {cfg.pix?.ativo && !/pix/i.test(form.pagamento) ? (
                    <p className="lj-pix">{brl(resumo.pix)} {cfg.textos?.pixTxt || "no pix"}</p>
                ) : null}
                <button type="submit" className="lj-add" disabled={salvando}>
                    {salvando ? "Enviando..." : "Confirmar pedido"}
                </button>
            </form>
        </section>
    );
}
