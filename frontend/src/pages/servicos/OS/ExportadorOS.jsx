import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";

import { isoDate } from "../../../constants/ordensServico";
import ROTAS from "../../../constants/rotas";
import { listarOS } from "../../../services/os.service";
import { exportarPlanilhaOS } from "../../../services/osImport.service";

import "../../../styles/layout/app-shell.css";
import "../../../styles/pages/indice.css";
import "../../../styles/pages/ferramentas.css";
import "../../../styles/pages/os.css";
import "../../../styles/pages/ordem-servicos.css";

const HOJE = new Date();

export default function ExportadorOS() {
    const navigate = useNavigate();
    const [formato, setFormato] = useState("xls");
    const [mes, setMes] = useState(HOJE.getMonth());
    const [ano, setAno] = useState(HOJE.getFullYear());
    const [lista, setLista] = useState([]);
    const [aviso, setAviso] = useState("");
    const [baixando, setBaixando] = useState(false);

    useEffect(() => {
        listarOS()
            .then(setLista)
            .catch(() => setAviso("Não foi possível ler as ordens de serviço."));
    }, []);

    const filtradas = useMemo(() => (
        lista.filter((os) => {
            const iso = isoDate(os.dataAbertura);
            if (!iso) return false;
            const d = new Date(`${iso}T12:00:00`);
            return d.getMonth() === mes && d.getFullYear() === ano;
        })
    ), [lista, mes, ano]);

    function mudarMes(delta) {
        const d = new Date(ano, mes + delta, 1);
        setMes(d.getMonth());
        setAno(d.getFullYear());
    }

    function mudarAno(delta) {
        setAno((a) => a + delta);
    }

    function baixar() {
        setBaixando(true);
        try {
            exportarPlanilhaOS(filtradas, formato);
            setAviso(`${filtradas.length} ordem(ns) exportada(s) · ${String(mes + 1).padStart(2, "0")}/${ano}`);
        } catch {
            setAviso("Não foi possível gerar o arquivo.");
        } finally {
            setBaixando(false);
        }
    }

    return (
        <div className="os-page os-export-page">
            <nav className="dash-crumb" aria-label="Trilha">
                <button type="button" className="os-export-voltar" onClick={() => navigate(ROTAS.ORDEM_SERVICO)}>
                    <ChevronLeft size={16} /> voltar
                </button>
                <Link to="/index">início</Link>
                <span>»</span>
                <span>serviços</span>
                <span>»</span>
                <span>exportação</span>
            </nav>

            <h2>Exportação de Ordens de Serviço</h2>
            {aviso ? <p className="prd-aviso">{aviso}</p> : null}

            <div className="os-export-ops" role="radiogroup" aria-label="Formato de exportação">
                <label className={formato === "xls" ? "is-on" : ""}>
                    <input
                        type="radio"
                        name="fmt-os"
                        checked={formato === "xls"}
                        onChange={() => setFormato("xls")}
                    />
                    Exportar no formato Excel (.xls)
                </label>
                <label className={formato === "csv" ? "is-on" : ""}>
                    <input
                        type="radio"
                        name="fmt-os"
                        checked={formato === "csv"}
                        onChange={() => setFormato("csv")}
                    />
                    Exportar no formato texto (.csv)
                </label>
            </div>

            <p className="os-export-label">Período</p>
            <div className="os-export-periodo">
                <div className="os-export-spin" aria-label="Mês">
                    <button type="button" onClick={() => mudarMes(-1)} aria-label="Mês anterior">
                        <ChevronLeft size={16} />
                    </button>
                    <strong>{String(mes + 1).padStart(2, "0")}</strong>
                    <button type="button" onClick={() => mudarMes(1)} aria-label="Próximo mês">
                        <ChevronRight size={16} />
                    </button>
                </div>
                <div className="os-export-spin" aria-label="Ano">
                    <button type="button" onClick={() => mudarAno(-1)} aria-label="Ano anterior">
                        <ChevronLeft size={16} />
                    </button>
                    <strong>{ano}</strong>
                    <button type="button" onClick={() => mudarAno(1)} aria-label="Próximo ano">
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            <button
                type="button"
                className="os-export-download"
                onClick={baixar}
                disabled={baixando}
            >
                <Download size={16} />
                download
            </button>

            <p className="os-export-hint">
                {filtradas.length} ordem(ns) em {String(mes + 1).padStart(2, "0")}/{ano}
                {lista.length ? ` · ${lista.length} no cadastro` : ""}
            </p>
        </div>
    );
}
