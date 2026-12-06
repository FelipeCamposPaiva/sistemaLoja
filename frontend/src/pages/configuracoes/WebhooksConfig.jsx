import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

import ROTAS from "../../constants/rotas";
import { get, put } from "../../services/api";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/empresa.css";
import "../../styles/pages/envio-documentos.css";
import "../../styles/pages/webhooks.css";

const PADRAO = {
    vendas: false,
    pedidosEnviados: false,
    estoque: false,
    notasAutorizadas: false,
    url: ""
};

const OPCOES = [
    { id: "vendas", nome: "Receber notificações de vendas" },
    { id: "pedidosEnviados", nome: "Receber notificações de pedidos enviados" },
    { id: "estoque", nome: "Receber notificações de lançamentos de estoque" },
    { id: "notasAutorizadas", nome: "Receber notificações de notas fiscais autorizadas" }
];

export default function WebhooksConfig() {
    const navigate = useNavigate();
    const [form, setForm] = useState(PADRAO);
    const [aviso, setAviso] = useState("");
    const [erro, setErro] = useState("");

    useEffect(() => {
        get("/config/webhooks", { aviso: false })
            .then((r) => {
                const lista = r.data || [];
                const wh = lista[0];
                if (!wh) return;
                setForm({
                    vendas: !!wh.eventoVendas,
                    pedidosEnviados: !!wh.eventoPedidosEnviados,
                    estoque: !!wh.eventoEstoque,
                    notasAutorizadas: !!wh.eventoNotasAutorizadas,
                    url: wh.url || ""
                });
            })
            .catch(() => setErro("Não foi possível carregar webhooks."));
    }, []);

    function voltar() {
        navigate(ROTAS.CONFIGURACOES);
    }

    async function salvar(evento) {
        evento.preventDefault();
        setErro("");
        try {
            await put("/config/webhooks/eventos", form, { aviso: false });
            setAviso("Webhooks salvos no servidor.");
        } catch {
            setErro("Falha ao salvar webhooks.");
        }
    }

    return (
        <form className="emp-page wh-page" onSubmit={salvar}>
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
                    <span>webhooks</span>
                </nav>
            </div>
            <h2>Webhooks</h2>
            {aviso ? <p className="emp-ok">{aviso}</p> : null}
            {erro ? <p className="emp-erro">{erro}</p> : null}
            <label className="tok-campo" style={{ display: "block", marginBottom: "1rem" }}>
                URL de destino
                <input
                    value={form.url}
                    onChange={(e) => {
                        setForm((atual) => ({ ...atual, url: e.target.value }));
                        setAviso("");
                    }}
                    placeholder="https://seu-endpoint/webhook"
                />
            </label>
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
                        {opcao.nome}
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
