import { useMemo, useState } from "react";
import { Check, Clock, MessageCircle, Send } from "lucide-react";

import { gravarPerguntas, lerPerguntas } from "../../constants/perguntasEcommerce";

const FILTROS = [
    { id: "todas", label: "Todas" },
    { id: "aberta", label: "Não respondidas" },
    { id: "respondida", label: "Respondidas" }
];

function hora(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
        return "";
    }
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export default function CrmPerguntas() {
    const [lista, setLista] = useState(lerPerguntas);
    const [filtro, setFiltro] = useState("aberta");
    const [selId, setSelId] = useState(() => lerPerguntas().find((item) => item.status === "aberta")?.id || lerPerguntas()[0]?.id || "");
    const [rascunho, setRascunho] = useState("");

    const contagens = useMemo(() => ({
        todas: lista.length,
        aberta: lista.filter((item) => item.status === "aberta").length,
        respondida: lista.filter((item) => item.status === "respondida").length
    }), [lista]);

    const visiveis = useMemo(
        () => lista.filter((item) => filtro === "todas" || item.status === filtro),
        [lista, filtro]
    );

    const sel = lista.find((item) => item.id === selId) || visiveis[0] || null;

    function responder(evento) {
        evento.preventDefault();
        const texto = rascunho.trim();
        if (!texto || !sel) {
            return;
        }
        const proxima = lista.map((item) => (
            item.id === sel.id ? { ...item, resposta: texto, status: "respondida" } : item
        ));
        setLista(proxima);
        gravarPerguntas(proxima);
        setRascunho("");
    }

    return (
        <>
            <section className="crm-kpis" aria-label="Perguntas">
                <article>
                    <span className="crm-kpi-ico is-rosa"><MessageCircle size={18} /></span>
                    <div>
                        <strong>{contagens.aberta}</strong>
                        <small>Não respondidas</small>
                    </div>
                </article>
                <article>
                    <span className="crm-kpi-ico is-verde"><Check size={18} /></span>
                    <div>
                        <strong>{contagens.respondida}</strong>
                        <small>Respondidas</small>
                    </div>
                </article>
                <article>
                    <span className="crm-kpi-ico is-laranja"><Clock size={18} /></span>
                    <div>
                        <strong>{contagens.todas}</strong>
                        <small>Perguntas no CRM</small>
                    </div>
                </article>
                <article>
                    <span className="crm-kpi-ico is-rosa"><MessageCircle size={18} /></span>
                    <div>
                        <strong>{contagens.todas ? Math.round((contagens.respondida / contagens.todas) * 100) : 0}%</strong>
                        <small>Taxa de resposta</small>
                    </div>
                </article>
            </section>

            <div className="crm-inbox">
                <section className="crm-col crm-lista-col">
                    <header className="crm-col-title">
                        <h3>Perguntas</h3>
                    </header>
                    <div className="crm-status-tabs">
                        {FILTROS.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                className={filtro === item.id ? "is-on" : ""}
                                onClick={() => setFiltro(item.id)}
                            >
                                {item.label}
                                <em>{contagens[item.id] || 0}</em>
                            </button>
                        ))}
                    </div>
                    <div className="crm-lista">
                        {visiveis.length ? visiveis.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                className={`crm-item${sel?.id === item.id ? " is-on" : ""}`}
                                onClick={() => {
                                    setSelId(item.id);
                                    setRascunho(item.resposta || "");
                                }}
                            >
                                <span className={`crm-avatar is-${item.iniciais.toLowerCase()}`}>{item.iniciais}</span>
                                <span className="crm-item-body">
                                    <strong>{item.cliente}</strong>
                                    <em>{item.pergunta}</em>
                                </span>
                                <span className="crm-item-end">
                                    <small>{hora(item.em)}</small>
                                    {item.status === "respondida" ? <Check size={14} /> : null}
                                </span>
                            </button>
                        )) : (
                            <p className="crm-empty">Nenhuma pergunta neste filtro.</p>
                        )}
                    </div>
                </section>

                <section className="crm-col crm-chat-col">
                    {sel ? (
                        <>
                            <header className="crm-chat-head">
                                <div className="crm-chat-client">
                                    <span className={`crm-avatar is-${sel.iniciais.toLowerCase()}`}>{sel.iniciais}</span>
                                    <div>
                                        <strong>{sel.cliente}</strong>
                                        <span className="crm-chat-sub">
                                            {sel.produto}
                                            <em className="crm-mini-canal">{sel.canal}</em>
                                        </span>
                                    </div>
                                </div>
                            </header>
                            <div className="crm-chat">
                                <article className="crm-msg is-in">
                                    {sel.pergunta}
                                    <small>{hora(sel.em)}</small>
                                </article>
                                {sel.resposta ? (
                                    <article className="crm-msg is-out">
                                        {sel.resposta}
                                        <small>respondida</small>
                                    </article>
                                ) : null}
                            </div>
                            <form className="crm-composer" onSubmit={responder}>
                                <div className="crm-send">
                                    <input
                                        value={rascunho}
                                        onChange={(e) => setRascunho(e.target.value)}
                                        placeholder="Responder a pergunta..."
                                    />
                                    <button type="submit" className="crm-send-btn" aria-label="Responder">
                                        <Send size={16} />
                                    </button>
                                </div>
                            </form>
                        </>
                    ) : (
                        <p className="crm-empty">Escolha uma pergunta.</p>
                    )}
                </section>

                <aside className="crm-col crm-side">
                    {sel ? (
                        <div className="crm-info">
                            <h4>Anúncio</h4>
                            <dl>
                                <div><dt>Produto</dt><dd>{sel.produto}</dd></div>
                                <div><dt>SKU</dt><dd>{sel.sku}</dd></div>
                                <div><dt>Canal</dt><dd>{sel.canal}</dd></div>
                                <div><dt>Cliente</dt><dd>{sel.cliente}</dd></div>
                                <div><dt>Situação</dt><dd>{sel.status === "respondida" ? "Respondida" : "Não respondida"}</dd></div>
                            </dl>
                        </div>
                    ) : (
                        <p className="crm-empty">Selecione uma pergunta.</p>
                    )}
                </aside>
            </div>
        </>
    );
}
