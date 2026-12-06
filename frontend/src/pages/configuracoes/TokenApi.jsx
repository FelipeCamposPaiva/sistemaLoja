import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ChevronLeft } from "lucide-react";

import ROTAS from "../../constants/rotas";
import { get, post, remove } from "../../services/api";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/empresa.css";
import "../../styles/pages/token-api.css";

export default function TokenApi() {
    const navigate = useNavigate();
    const [token, setToken] = useState("");
    const [prefixo, setPrefixo] = useState("");
    const [aviso, setAviso] = useState("");
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(true);

    async function carregar() {
        setCarregando(true);
        setErro("");
        try {
            const lista = await get("/config/api-tokens", { aviso: false }).then((r) => r.data);
            const ativo = (lista || []).find((t) => t.ativo && !t.revogadoEm);
            setPrefixo(ativo?.tokenPrefixo || "");
            if (!token && ativo?.tokenPrefixo) {
                setToken("");
            }
        } catch (e) {
            setErro("Não foi possível carregar tokens da API.");
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    async function gerar() {
        setErro("");
        try {
            const criado = await post("/config/api-tokens", { nome: "Token principal" }, { aviso: false }).then((r) => r.data);
            setToken(criado.tokenPlain || "");
            setPrefixo(criado.tokenPrefixo || "");
            setAviso(criado.tokenPlain
                ? "Novo token gerado. Copie agora — ele não será exibido de novo."
                : "Token gerado.");
        } catch {
            setErro("Falha ao gerar token.");
        }
    }

    async function removerToken() {
        setErro("");
        try {
            await remove("/config/api-tokens", { aviso: false });
            setToken("");
            setPrefixo("");
            setAviso("Token removido.");
            await carregar();
        } catch {
            setErro("Falha ao remover token.");
        }
    }

    return (
        <div className="emp-page tok-page">
            <div className="emp-top">
                <button type="button" className="emp-voltar" onClick={() => navigate(ROTAS.CONFIGURACOES)}>
                    <ChevronLeft size={16} />
                    voltar
                </button>
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to={ROTAS.INDICE}>início</Link>
                    <span>›</span>
                    <Link to={ROTAS.CONFIGURACOES}>configurações</Link>
                    <span>›</span>
                    <span>token API</span>
                </nav>
            </div>
            <h2>Token API</h2>
            <p className="tok-sub">Interface de programação de aplicativos</p>
            {aviso ? <p className="emp-ok">{aviso}</p> : null}
            {erro ? <p className="emp-erro">{erro}</p> : null}
            <label className="tok-campo">
                Token
                <input
                    readOnly
                    value={token || (prefixo ? `${prefixo}…` : "")}
                    placeholder={carregando ? "carregando…" : "nenhum token ativo"}
                    aria-label="Token"
                />
            </label>
            <p className="tok-ajuda">
                O Token é o identificador único de sua conta no Sistema ERP e permite operações nesta conta através das{" "}
                <Link to={ROTAS.APLICATIVOS_API}>APIs</Link>. Use no header{" "}
                <code>Authorization: Bearer &lt;token&gt;</code>.
            </p>
            <aside className="tok-alerta">
                <AlertTriangle size={18} />
                <div>
                    <strong>Atenção</strong> O Token é o identificador único de sua conta neste ERP.
                    <p>Compartilhando seu Token de API com serviços de terceiros, estes terão acesso aos dados presentes em sua conta neste ERP por meio da API.</p>
                    <p>Consulte as políticas e os termos desses terceiros antes de enviar informações ou compartilhar seu Token de API.</p>
                </div>
            </aside>
            <div className="emp-acoes">
                <button type="button" className="emp-salvar" onClick={gerar}>gerar token API</button>
                <button type="button" className="tok-remover" onClick={removerToken} disabled={!token && !prefixo}>
                    remover token API
                </button>
            </div>
        </div>
    );
}
