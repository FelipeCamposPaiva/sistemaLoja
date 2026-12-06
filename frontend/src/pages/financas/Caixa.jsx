import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Printer, Wallet } from "lucide-react";

import ROTAS from "../../constants/rotas";
import {
    excluirMovimento,
    listarCaixaDia,
    salvarMovimento
} from "../../services/caixa.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/os.css";
import "../../styles/pages/pedidos-venda.css";
import "../../styles/pages/financeiro.css";

function brl(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function dataLocalIso(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function dataHoraBr(iso) {
    if (!iso) {
        return "—";
    }
    return new Date(iso).toLocaleString("pt-BR");
}

export default function Caixa() {
    const [dia, setDia] = useState(dataLocalIso());
    const [movimentos, setMovimentos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [aviso, setAviso] = useState("");
    const [tipo, setTipo] = useState("ENTRADA");
    const [descricao, setDescricao] = useState("");
    const [valor, setValor] = useState("");

    async function carregar(data = dia) {
        try {
            setLoading(true);
            setAviso("");
            const dados = await listarCaixaDia(data);
            setMovimentos(Array.isArray(dados) ? dados : []);
        } catch (erro) {
            console.error("Erro ao carregar caixa:", erro);
            setAviso("Não foi possível carregar o caixa do dia.");
            setMovimentos([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        carregar(dia);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dia]);

    async function salvar() {
        if (!descricao.trim() || !valor) {
            setAviso("Informe descrição e valor.");
            return;
        }
        try {
            setAviso("");
            await salvarMovimento({
                tipo,
                descricao: descricao.trim(),
                valor: Number(valor),
                origem: "CAIXA",
                categoria: "Caixa do dia"
            });
            setDescricao("");
            setValor("");
            setTipo("ENTRADA");
            await carregar(dia);
        } catch (erro) {
            console.error("Erro ao salvar:", erro);
            setAviso("Falha ao salvar movimentação.");
        }
    }

    async function remover(id) {
        if (!window.confirm("Deseja excluir esta movimentação?")) {
            return;
        }
        try {
            await excluirMovimento(id);
            await carregar(dia);
        } catch (erro) {
            console.error("Erro ao excluir:", erro);
            setAviso("Falha ao excluir movimentação.");
        }
    }

    const totalEntradas = useMemo(
        () => movimentos
            .filter((m) => String(m.tipo || "").toUpperCase() === "ENTRADA")
            .reduce((total, item) => total + Number(item.valor || 0), 0),
        [movimentos]
    );

    const totalSaidas = useMemo(
        () => movimentos
            .filter((m) => String(m.tipo || "").toUpperCase() === "SAIDA")
            .reduce((total, item) => total + Number(item.valor || 0), 0),
        [movimentos]
    );

    const saldo = totalEntradas - totalSaidas;

    function imprimir() {
        const linhas = movimentos.map((m) => `
            <tr>
                <td>${m.id}</td>
                <td>${m.tipo || ""}</td>
                <td>${m.origem || ""}</td>
                <td>${m.descricao || ""}</td>
                <td>${brl(m.valor)}</td>
                <td>${dataHoraBr(m.dataMovimento)}</td>
            </tr>`).join("");
        const w = window.open("", "_blank");
        if (!w) {
            return;
        }
        w.document.write(`<!doctype html><html><head><title>Caixa ${dia}</title>
            <style>body{font-family:sans-serif;padding:24px}table{width:100%;border-collapse:collapse}
            th,td{border:1px solid #ddd;padding:6px;text-align:left}th{background:#f3f4f6}</style></head><body>
            <h1>Caixa do dia — ${dia}</h1>
            <p>Entradas ${brl(totalEntradas)} · Saídas ${brl(totalSaidas)} · Saldo ${brl(saldo)}</p>
            <table><thead><tr><th>ID</th><th>Tipo</th><th>Origem</th><th>Descrição</th><th>Valor</th><th>Data</th></tr></thead>
            <tbody>${linhas || "<tr><td colspan=6>Sem movimentos</td></tr>"}</tbody></table>
            </body></html>`);
        w.document.close();
        w.print();
    }

    return (
        <div className="fer-page">
            <div className="fer-main">
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to={ROTAS.INDICE}>início</Link>
                    <span>›</span>
                    <span>Finanças</span>
                    <span>›</span>
                    <strong>Caixa do dia</strong>
                </nav>

                <header className="fer-head">
                    <div>
                        <p className="fer-kicker"><Wallet size={16} /> Financeiro</p>
                        <h1>Caixa do dia</h1>
                        <p className="fer-sub">Entradas e saídas do caixa na data selecionada.</p>
                    </div>
                    <div className="fer-actions">
                        <label className="fer-field">
                            <span>Dia</span>
                            <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
                        </label>
                        <button type="button" className="fer-btn" onClick={() => carregar(dia)}>Atualizar</button>
                        <button type="button" className="fer-btn" onClick={imprimir}><Printer size={16} /> Imprimir</button>
                        <Link className="fer-btn is-primary" to={ROTAS.PDV}>Abrir PDV</Link>
                    </div>
                </header>

                {aviso ? <p className="fer-aviso" role="alert">{aviso}</p> : null}

                <div className="produtos-resumo">
                    <div className="card-resumo" style={{ borderTop: "5px solid #22c55e" }}>
                        <small>Entradas</small>
                        <h2>{brl(totalEntradas)}</h2>
                    </div>
                    <div className="card-resumo" style={{ borderTop: "5px solid #ef4444" }}>
                        <small>Saídas</small>
                        <h2>{brl(totalSaidas)}</h2>
                    </div>
                    <div className="card-resumo" style={{ borderTop: "5px solid #2563eb" }}>
                        <small>Saldo do dia</small>
                        <h2>{brl(saldo)}</h2>
                    </div>
                </div>

                <section className="ordens-card" style={{ marginTop: 16 }}>
                    <div className="grid-4" style={{ marginBottom: 8, gap: 12, display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
                        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                            <option value="ENTRADA">Entrada</option>
                            <option value="SAIDA">Saída</option>
                        </select>
                        <input
                            type="text"
                            placeholder="Descrição"
                            value={descricao}
                            onChange={(e) => setDescricao(e.target.value)}
                        />
                        <input
                            type="number"
                            step="0.01"
                            placeholder="Valor"
                            value={valor}
                            onChange={(e) => setValor(e.target.value)}
                        />
                        <button type="button" className="btn-primary fer-btn is-primary" onClick={salvar}>
                            Salvar movimentação
                        </button>
                    </div>
                </section>

                <section className="blc-bloco" style={{ marginTop: 16 }}>
                    <h3>Movimentos de {dia}</h3>
                    {loading ? (
                        <p className="fer-sub">Carregando…</p>
                    ) : (
                        <div className="os-scroll">
                            <table className="fer-table os-table">
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Tipo</th>
                                        <th>Origem</th>
                                        <th>Descrição</th>
                                        <th className="is-num">Valor</th>
                                        <th>Data</th>
                                        <th>Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {movimentos.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="ctt-vazio">Nenhuma movimentação neste dia.</td>
                                        </tr>
                                    ) : movimentos.map((movimento) => (
                                        <tr key={movimento.id}>
                                            <td className="prd-mono">{movimento.id}</td>
                                            <td>{String(movimento.tipo || "").toUpperCase() === "ENTRADA" ? "Entrada" : "Saída"}</td>
                                            <td>{movimento.origem || "—"}</td>
                                            <td>{movimento.descricao || "—"}</td>
                                            <td className="is-num">{brl(movimento.valor)}</td>
                                            <td>{dataHoraBr(movimento.dataMovimento)}</td>
                                            <td>
                                                <button type="button" className="fer-btn" onClick={() => remover(movimento.id)}>
                                                    Excluir
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
