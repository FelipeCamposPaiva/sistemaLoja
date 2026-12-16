import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Download, Info, Upload, X } from "lucide-react";

import ROTAS from "../../../constants/rotas";
import { importarOSLote } from "../../../services/os.service";
import {
    baixarLayoutOS,
    COLUNAS_LAYOUT_OS,
    EXEMPLO_LAYOUT_OS,
    lerPlanilhaOS
} from "../../../services/osImport.service";

import "../../../styles/layout/app-shell.css";
import "../../../styles/pages/indice.css";
import "../../../styles/pages/ferramentas.css";
import "../../../styles/pages/ordem-servicos.css";

const MAX_MB = 2;

export default function ImportadorOS() {
    const navigate = useNavigate();
    const fileRef = useRef(null);
    const [passo, setPasso] = useState("inicio");
    const [drawer, setDrawer] = useState(false);
    const [formato, setFormato] = useState("xls");
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);

    useEffect(() => {
        if (!drawer) return undefined;
        function tecla(ev) {
            if (ev.key === "Escape") setDrawer(false);
        }
        document.addEventListener("keydown", tecla);
        return () => document.removeEventListener("keydown", tecla);
    }, [drawer]);

    async function importarArquivo(arquivo) {
        if (!arquivo) return;
        if (arquivo.size > MAX_MB * 1024 * 1024) {
            setAviso(`O arquivo não deve ultrapassar ${MAX_MB}Mb.`);
            return;
        }
        setOcupado(true);
        setAviso("");
        try {
            const lido = await lerPlanilhaOS(arquivo);
            if (!lido.length) {
                setAviso("A planilha não tem ordens com número ou cliente.");
                return;
            }
            const resumo = await importarOSLote(lido);
            const falhas = resumo.erros ? `, ${resumo.erros} com erro` : "";
            setAviso(`${arquivo.name}: ${resumo.novos} novas, ${resumo.atualizados} atualizadas${falhas}.`);
            navigate(ROTAS.ORDEM_SERVICO);
        } catch (erro) {
            console.error(erro);
            setAviso("Não foi possível importar a planilha.");
        } finally {
            setOcupado(false);
            if (fileRef.current) fileRef.current.value = "";
        }
    }

    function baixarLayout() {
        baixarLayoutOS(formato);
        setDrawer(false);
    }

    return (
        <div className="os-page os-import-page">
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to="/index">início</Link>
                <span>»</span>
                <Link to="/ferramentas_geral?aba=importacoes">ferramentas</Link>
                <span>»</span>
                <span>importação de ordens de serviço</span>
            </nav>

            <div className="os-import-head">
                <h2>Importador de Ordens de Serviço</h2>
                {passo === "inicio" ? (
                    <button
                        type="button"
                        className="os-import-prosseguir"
                        disabled={ocupado}
                        onClick={() => setPasso("upload")}
                    >
                        prosseguir com a importação
                        <ArrowRight size={16} />
                    </button>
                ) : (
                    <div className="os-import-acoes">
                        <button
                            type="button"
                            className="os-import-prosseguir"
                            disabled={ocupado}
                            onClick={() => fileRef.current?.click()}
                        >
                            <Upload size={16} />
                            {ocupado ? "importando…" : "carregar arquivo"}
                        </button>
                        <button
                            type="button"
                            className="os-import-cancelar"
                            onClick={() => {
                                setPasso("inicio");
                                setAviso("");
                            }}
                        >
                            cancelar
                        </button>
                    </div>
                )}
            </div>

            {aviso ? <p className="prd-aviso">{aviso}</p> : null}

            <input
                ref={fileRef}
                type="file"
                hidden
                accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => importarArquivo(e.target.files?.[0])}
            />

            {passo === "upload" ? (
                <div className="os-import-avisos" role="note">
                    <Info size={18} aria-hidden />
                    <div>
                        <p>Selecione um arquivo no formato Excel (.xls ou .xlsx) ou texto (.csv).</p>
                        <p>
                            O arquivo deverá ser compatível com o{" "}
                            <button type="button" className="os-import-link" onClick={() => setDrawer(true)}>
                                layout
                            </button>{" "}
                            fornecido pela Olist.
                        </p>
                        <p>O tamanho do arquivo não deve ultrapassar {MAX_MB}Mb.</p>
                    </div>
                </div>
            ) : (
                <>
                    <p className="os-import-sub">Exemplo de planilha compatível com o Sistema ERP</p>
                    <div className="os-import-scroll">
                        <table className="os-import-table">
                            <thead>
                                <tr>
                                    {COLUNAS_LAYOUT_OS.map((col) => (
                                        <th key={col}>{col}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {EXEMPLO_LAYOUT_OS.map((linha, i) => (
                                    <tr key={i}>
                                        {COLUNAS_LAYOUT_OS.map((col, c) => (
                                            <td key={col}>{linha[c] ?? ""}</td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <button type="button" className="os-import-layout-link" onClick={() => setDrawer(true)}>
                        <Download size={15} />
                        download do arquivo de layout
                    </button>
                </>
            )}

            {drawer ? (
                <>
                    <button type="button" className="os-colunas-bg" aria-label="Fechar" onClick={() => setDrawer(false)} />
                    <aside className="os-layout-drawer" role="dialog" aria-labelledby="os-layout-titulo">
                        <header>
                            <strong id="os-layout-titulo">Download do layout</strong>
                            <button type="button" className="os-colunas-fechar" onClick={() => setDrawer(false)}>
                                fechar
                                <span aria-hidden="true"><X size={14} /></span>
                            </button>
                        </header>
                        <label className="os-filtro-campo">
                            <span>Formato do arquivo</span>
                            <select value={formato} onChange={(e) => setFormato(e.target.value)}>
                                <option value="xls">Excel (.xls)</option>
                                <option value="csv">Texto (.csv)</option>
                            </select>
                        </label>
                        <div className="os-filtro-acoes">
                            <button type="button" className="os-filtro-aplicar" onClick={baixarLayout}>
                                download
                            </button>
                            <button type="button" className="os-filtro-cancelar" onClick={() => setDrawer(false)}>
                                cancelar
                            </button>
                        </div>
                    </aside>
                </>
            ) : null}
        </div>
    );
}
