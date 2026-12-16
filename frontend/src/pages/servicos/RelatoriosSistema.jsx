import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FileText } from "lucide-react";

import ROTAS from "../../constants/rotas";
import {
    GRUPOS_RELATORIOS_SERVICOS,
    OUTROS_RELATORIOS,
    RELATORIOS_SISTEMA_ID_SERVICOS,
    relatoriosDoGrupo
} from "../../constants/relatoriosSistema";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/relatorios-sistema.css";

export default function RelatoriosSistema() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const id = Number(params.get("id") || RELATORIOS_SISTEMA_ID_SERVICOS);
    const raiz = useRef(null);
    const [grupo, setGrupo] = useState(GRUPOS_RELATORIOS_SERVICOS[0].id);
    const [outrosAberto, setOutrosAberto] = useState(false);

    useEffect(() => {
        if (id !== RELATORIOS_SISTEMA_ID_SERVICOS) {
            navigate(`/relatorios_sistema?id=${RELATORIOS_SISTEMA_ID_SERVICOS}`, { replace: true });
        }
    }, [id, navigate]);

    useEffect(() => {
        function fechar(e) {
            if (!raiz.current?.contains(e.target)) setOutrosAberto(false);
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    function selecionarGrupo(idGrupo) {
        setGrupo(idGrupo);
        window.requestAnimationFrame(() => {
            document.getElementById(`grupo-${idGrupo}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    }

    return (
        <div className="rls-page" ref={raiz}>
            <div className="rls-main">
                <div className="rls-topo">
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <span>›</span>
                        <Link to="/contratos#list">serviços</Link>
                        <span>›</span>
                        <span>relatórios</span>
                    </nav>
                    <div className="rls-acoes">
                        <div className={`rls-outros${outrosAberto ? " is-on" : ""}`}>
                            <button
                                type="button"
                                className="rls-btn rls-btn-primary"
                                aria-expanded={outrosAberto}
                                onClick={() => setOutrosAberto((v) => !v)}
                            >
                                <FileText size={15} />
                                outros relatórios
                            </button>
                            {outrosAberto ? (
                                <ul className="rls-outros-menu" role="menu">
                                    {OUTROS_RELATORIOS.map((item) => (
                                        <li key={item.rota}>
                                            <Link
                                                to={item.rota}
                                                role="menuitem"
                                                onClick={() => setOutrosAberto(false)}
                                            >
                                                {item.nome}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </div>
                    </div>
                </div>

                <header className="rls-head">
                    <h1>Relatórios de Serviços</h1>
                    <p>Gere e analise relatórios para acompanhar o desempenho de suas operações</p>
                </header>

                <div className="rls-body">
                    <aside className="rls-grupos" aria-label="Grupos de relatórios">
                        {GRUPOS_RELATORIOS_SERVICOS.map((g) => (
                            <button
                                key={g.id}
                                type="button"
                                className={grupo === g.id ? "is-active" : ""}
                                onClick={() => selecionarGrupo(g.id)}
                            >
                                {g.nome}
                            </button>
                        ))}
                    </aside>

                    <div className="rls-lista">
                        {GRUPOS_RELATORIOS_SERVICOS.map((g) => {
                            const itens = relatoriosDoGrupo(g.id);
                            if (!itens.length) return null;
                            return (
                                <section
                                    key={g.id}
                                    id={`grupo-${g.id}`}
                                    className={`rls-grupo${grupo === g.id ? " is-focus" : ""}`}
                                >
                                    <h3 className="rls-grupo-titulo">{g.nome}</h3>
                                    <div className="rls-list-group">
                                        {itens.map((r) => (
                                            <Link key={r.id} to={r.rota} className="rls-report">
                                                <span className="rls-report-heading">{r.nome}</span>
                                                <span className="rls-report-text">{r.descricao}</span>
                                            </Link>
                                        ))}
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
