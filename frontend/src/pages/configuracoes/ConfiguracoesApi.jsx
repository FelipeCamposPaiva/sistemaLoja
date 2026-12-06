import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

import ROTAS from "../../constants/rotas";
import { get, put } from "../../services/api";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/empresa.css";
import "../../styles/pages/envio-documentos.css";
import "../../styles/pages/configuracoes-api.css";

const PADRAO = {
    forcarBalanco: true,
    syncAnuncios: true
};

const OPCOES = [
    {
        id: "forcarBalanco",
        nome: "Forçar criação de novo registro de balanço de estoque quando preço e quantidade são iguais a da última atualização",
        ajuda: "Configuração somente utilizada para registros de balanço de estoque."
    },
    {
        id: "syncAnuncios",
        nome: "Sincronizar estoque de anúncios automaticamente ao gerar balanço via API",
        ajuda: "Quando desabilitado, o estoque dos anúncios não será atualizado ao criar um balanço de estoque pela API."
    }
];

function paraBool(valor, padrao) {
    if (valor === true || valor === "1" || valor === "true") return true;
    if (valor === false || valor === "0" || valor === "false") return false;
    return padrao;
}

export default function ConfiguracoesApi() {
    const navigate = useNavigate();
    const [form, setForm] = useState(PADRAO);
    const [aviso, setAviso] = useState("");
    const [erro, setErro] = useState("");

    useEffect(() => {
        get("/config/parametros/api", { aviso: false })
            .then((r) => {
                const m = r.data || {};
                setForm({
                    forcarBalanco: paraBool(m.forcar_balanco, PADRAO.forcarBalanco),
                    syncAnuncios: paraBool(m.sync_anuncios, PADRAO.syncAnuncios)
                });
            })
            .catch(() => {
                /* seeds podem não existir ainda */
            });
    }, []);

    function voltar() {
        navigate(ROTAS.CONFIGURACOES);
    }

    async function salvar(evento) {
        evento.preventDefault();
        setErro("");
        try {
            await put("/config/parametros/api", {
                forcar_balanco: form.forcarBalanco,
                sync_anuncios: form.syncAnuncios
            }, { aviso: false });
            setAviso("Configurações de API salvas no servidor.");
        } catch {
            setErro("Falha ao salvar configurações.");
        }
    }

    return (
        <form className="emp-page capi-page" onSubmit={salvar}>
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
                    <span>configurações de API</span>
                </nav>
            </div>
            <h2>Configurações de API</h2>
            {aviso ? <p className="emp-ok">{aviso}</p> : null}
            {erro ? <p className="emp-erro">{erro}</p> : null}
            <div className="wh-opcoes">
                {OPCOES.map((opcao) => (
                    <label key={opcao.id} className="env-opcao">
                        <input
                            type="checkbox"
                            role="switch"
                            checked={form[opcao.id]}
                            onChange={(evento) => {
                                setForm((atual) => ({ ...atual, [opcao.id]: evento.target.checked }));
                                setAviso("");
                            }}
                        />
                        <span>
                            {opcao.nome}
                            {opcao.ajuda ? <small className="capi-ajuda">{opcao.ajuda}</small> : null}
                        </span>
                    </label>
                ))}
            </div>
            <div className="emp-acoes">
                <button type="submit" className="emp-salvar">salvar</button>
                <button type="button" className="emp-cancelar" onClick={voltar}>cancelar</button>
            </div>
        </form>
    );
}
