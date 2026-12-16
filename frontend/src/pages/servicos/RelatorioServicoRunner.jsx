import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, Printer } from "lucide-react";

import ROTAS from "../../constants/rotas";
import { relatorioPorRota } from "../../constants/relatoriosSistema";
import { listarContratosServico } from "../../services/contratosServico.service";
import { listarNotasServico } from "../../services/notasServico.service";
import { listarOS } from "../../services/os.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/relatorios-sistema.css";

function moneyPlain(v) {
    return Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dataBr(iso) {
    if (!iso) return "—";
    const s = String(iso).slice(0, 10);
    const [y, m, d] = s.split("-");
    if (!y || !m || !d) return s;
    return `${d}/${m}/${y}`;
}

function mesAno(iso) {
    if (!iso) return "—";
    const s = String(iso).slice(0, 7);
    const [y, m] = s.split("-");
    return `${m}/${y}`;
}

export default function RelatorioServicoRunner() {
    const location = useLocation();
    const navigate = useNavigate();
    const def = useMemo(() => relatorioPorRota(location.pathname), [location.pathname]);

    const [de, setDe] = useState("");
    const [ate, setAte] = useState("");
    const [gerando, setGerando] = useState(false);
    const [aviso, setAviso] = useState("");
    const [colunas, setColunas] = useState([]);
    const [linhas, setLinhas] = useState([]);

    if (!def) {
        return (
            <div className="rls-page">
                <p className="rls-run-empty">Relatório não encontrado.</p>
                <Link className="rls-link" to="/relatorios_sistema?id=6">voltar aos relatórios</Link>
            </div>
        );
    }

    async function gerar() {
        setGerando(true);
        setAviso("");
        try {
            if (def.id.startsWith("contrato")) {
                const data = await listarContratosServico({ limit: 500 });
                let itens = (data.itens || []).map((c) => ({
                    ...c,
                    descricao: c.descricao || c.nome || "",
                    situacao: c.situacao || c.status || ""
                }));
                if (de) itens = itens.filter((c) => String(c.dataContrato || "").slice(0, 10) >= de);
                if (ate) itens = itens.filter((c) => String(c.dataContrato || "").slice(0, 10) <= ate);

                if (def.id === "contrato-inicio-termino-mes") {
                    const mapa = new Map();
                    for (const c of itens) {
                        const chave = mesAno(c.dataContrato);
                        const prev = mapa.get(chave) || { mes: chave, qtd: 0, valor: 0 };
                        prev.qtd += 1;
                        prev.valor += Number(c.valor || 0);
                        mapa.set(chave, prev);
                    }
                    setColunas(["Mês", "Quantidade", "Valor total"]);
                    setLinhas([...mapa.values()].sort((a, b) => String(a.mes).localeCompare(String(b.mes))).map((r) => [
                        r.mes,
                        String(r.qtd),
                        moneyPlain(r.valor)
                    ]));
                } else {
                    setColunas(["Descrição", "Cliente", "Data contrato", "Situação", "Valor"]);
                    setLinhas(itens.map((c) => [
                        c.descricao || "—",
                        c.cliente || "—",
                        dataBr(c.dataContrato),
                        c.situacao || "—",
                        moneyPlain(c.valor)
                    ]));
                }
            } else if (def.id === "notas-servico") {
                const data = await listarNotasServico({ limit: 500 });
                let itens = data.itens || [];
                if (de) itens = itens.filter((n) => String(n.dataEmissao || "").slice(0, 10) >= de);
                if (ate) itens = itens.filter((n) => String(n.dataEmissao || "").slice(0, 10) <= ate);
                setColunas(["Número", "Cliente", "Data emissão", "Situação", "Valor"]);
                setLinhas(itens.map((n) => [
                    n.numero || n.id || "—",
                    n.cliente || "—",
                    dataBr(n.dataEmissao),
                    n.situacao || "—",
                    moneyPlain(n.valor)
                ]));
            } else {
                const data = await listarOS();
                let itens = Array.isArray(data) ? data : [];
                if (de) itens = itens.filter((o) => String(o.dataAbertura || "").slice(0, 10) >= de);
                if (ate) itens = itens.filter((o) => String(o.dataAbertura || "").slice(0, 10) <= ate);
                setColunas(["Número", "Cliente", "Data", "Situação", "Total"]);
                setLinhas(itens.map((o) => [
                    o.numero || o.id || "—",
                    o.cliente || "—",
                    dataBr(o.dataAbertura),
                    o.status || o.situacao || "—",
                    moneyPlain(o.valor)
                ]));
            }
        } catch {
            setColunas([]);
            setLinhas([]);
            setAviso("Não foi possível gerar o relatório.");
        } finally {
            setGerando(false);
        }
    }

    function imprimir() {
        window.print();
    }

    return (
        <div className="rls-page rls-run">
            <div className="rls-topo">
                <div className="rls-form-crumb">
                    <button type="button" className="rls-btn" onClick={() => navigate("/relatorios_sistema?id=6")}>
                        <ChevronLeft size={16} />
                        voltar
                    </button>
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <span>›</span>
                        <Link to="/relatorios_sistema?id=6">relatorios</Link>
                        <span>›</span>
                        <span>{def.nome}</span>
                    </nav>
                </div>
                <div className="rls-acoes">
                    <button type="button" className="rls-btn" onClick={imprimir} disabled={!linhas.length}>
                        <Printer size={15} />
                        imprimir
                    </button>
                </div>
            </div>

            <header className="rls-head">
                <h1>{def.nome}</h1>
                <p>{def.descricao}</p>
            </header>

            {aviso ? <p className="rls-aviso">{aviso}</p> : null}

            <div className="rls-run-form">
                <div className="rls-run-grid">
                    <label className="rls-field">
                        <span>Período de</span>
                        <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
                    </label>
                    <label className="rls-field">
                        <span>até</span>
                        <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
                    </label>
                </div>
                <div className="rls-run-foot">
                    <button type="button" className="rls-btn rls-btn-primary" disabled={gerando} onClick={gerar}>
                        {gerando ? "gerando…" : "gerar relatório"}
                    </button>
                    <button
                        type="button"
                        className="rls-btn"
                        onClick={() => { setDe(""); setAte(""); setLinhas([]); setColunas([]); }}
                    >
                        limpar
                    </button>
                </div>
            </div>

            {colunas.length ? (
                <div className="rls-run-result">
                    {linhas.length ? (
                        <table>
                            <thead>
                                <tr>
                                    {colunas.map((c) => <th key={c}>{c}</th>)}
                                </tr>
                            </thead>
                            <tbody>
                                {linhas.map((row, i) => (
                                    <tr key={i}>
                                        {row.map((cell, j) => <td key={j}>{cell}</td>)}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="rls-run-empty">Nenhum registro no período informado.</p>
                    )}
                </div>
            ) : null}
        </div>
    );
}
