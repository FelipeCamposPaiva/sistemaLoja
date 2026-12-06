import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

import { apagarCadastrosLocais } from "../../constants/dadosApagados";
import ROTAS from "../../constants/rotas";
import { apagarTodosOsDados } from "../../services/apagarDados.service";
import { motivoErro, mostrarErro, mostrarSucesso } from "../../components/avisoErro";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/empresa.css";
import "../../styles/pages/preferencias.css";

const FRASE = "APAGAR TUDO";

export default function ApagarDados() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const [frase, setFrase] = useState("");
    const [ciente, setCiente] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [aviso, setAviso] = useState(params.get("ok") === "1" ? "Todos os dados cadastrados foram apagados." : "");
    const pronto = ciente && frase.trim() === FRASE && !ocupado;

    function voltar() {
        navigate(ROTAS.CONFIGURACOES);
    }

    async function apagar(evento) {
        evento.preventDefault();
        if (!pronto) {
            return;
        }
        setOcupado(true);
        setAviso("");
        try {
            await apagarTodosOsDados(FRASE);
            apagarCadastrosLocais();
            mostrarSucesso("Todos os dados cadastrados foram apagados.");
            window.location.assign("/preferencias_apagar_dados?ok=1");
        } catch (erro) {
            mostrarErro(motivoErro(erro) || "Não foi possível apagar os dados.");
            setAviso("");
            setOcupado(false);
        }
    }

    return (
        <form className="emp-page pref-apagar" onSubmit={apagar}>
            <div className="emp-top">
                <button type="button" className="emp-voltar" onClick={voltar}>
                    <ChevronLeft size={16} />
                    voltar
                </button>
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to={ROTAS.INDICE}>início</Link>
                    <span>›</span>
                    <Link to={ROTAS.CONFIGURACOES}>configurações</Link>
                    <span>›</span>
                    <span>apagar dados</span>
                </nav>
            </div>
            <h2>Apagar todos os dados cadastrados</h2>
            {aviso ? <p className="emp-ok">{aviso}</p> : null}
            <div className="pref-apagar-aviso">
                <p>Esta ação esvazia o sistema. Não dá para desfazer.</p>
                <ul>
                    <li>Clientes, fornecedores, produtos, serviços, marcas e categorias</li>
                    <li>Vendas, orçamentos, ordens de serviço, compras e notas</li>
                    <li>Financeiro, estoque, máquinas, produção e agenda</li>
                    <li>Arquivos enviados (fotos, documentos e anexos)</li>
                </ul>
                <p>O login de acesso permanece. Os demais cadastros somem deste navegador e do banco.</p>
            </div>
            <label className="pref-apagar-ciente">
                <input
                    type="checkbox"
                    checked={ciente}
                    onChange={(evento) => setCiente(evento.target.checked)}
                />
                Entendo que todos os dados já cadastrados serão apagados.
            </label>
            <label className="emp-campo">
                <span>Digite {FRASE} para confirmar</span>
                <input
                    value={frase}
                    onChange={(evento) => setFrase(evento.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                />
            </label>
            <div className="emp-acoes">
                <button type="submit" className="pref-apagar-botao" disabled={!pronto}>
                    {ocupado ? "apagando..." : "apagar todos os dados"}
                </button>
                <button type="button" className="emp-cancelar" onClick={voltar}>cancelar</button>
            </div>
        </form>
    );
}
