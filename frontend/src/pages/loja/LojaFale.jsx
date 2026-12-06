import { useState } from "react";
import { useOutletContext } from "react-router-dom";

import { contatosLoja } from "../../constants/loja";

export function FormularioFale({ cfg, compacto = false }) {
    const [nome, setNome] = useState("");
    const [email, setEmail] = useState("");
    const [telefone, setTelefone] = useState("");
    const [mensagem, setMensagem] = useState("");
    const [enviado, setEnviado] = useState(false);
    const destino = contatosLoja(cfg, "email")[0]?.numero || cfg.dados?.email || "";
    const assunto = cfg.textos?.mailTitulo || "Assunto: Site";

    function enviar(e) {
        e.preventDefault();
        if (!nome.trim() || !email.trim() || !mensagem.trim()) {
            return;
        }
        const corpo = `Nome: ${nome.trim()}\nE-mail: ${email.trim()}\nTelefone: ${telefone.trim()}\n\n${mensagem.trim()}`;
        try {
            const chave = "erp-loja-fale-v1";
            const atual = JSON.parse(localStorage.getItem(chave) || "[]");
            atual.unshift({ nome: nome.trim(), email: email.trim(), telefone: telefone.trim(), mensagem: mensagem.trim(), em: new Date().toISOString() });
            localStorage.setItem(chave, JSON.stringify(atual.slice(0, 50)));
        } catch {
            /* o envio por e-mail segue mesmo se o navegador bloquear o armazenamento */
        }
        if (destino) {
            window.location.href = `mailto:${destino}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
        }
        setEnviado(true);
    }

    if (enviado) {
        return (
            <div className={`lj-fale-form${compacto ? " is-compacto" : ""}`}>
                <h2>{cfg.textos?.fale || "Enviar mensagem"}</h2>
                <p>Mensagem pronta. Seu programa de e-mail abre para {destino || "a loja"}.</p>
            </div>
        );
    }

    return (
        <form className={`lj-fale-form${compacto ? " is-compacto" : ""}`} onSubmit={enviar}>
            <h2>{cfg.textos?.fale || "Enviar mensagem"}</h2>
            <p>Escreva para a loja. O contato usado é {destino || "o e-mail cadastrado"}.</p>
            <label htmlFor="lj-fale-nome">Nome</label>
            <input id="lj-fale-nome" value={nome} onChange={(e) => setNome(e.target.value)} required autoComplete="name" />
            <label htmlFor="lj-fale-email">E-mail</label>
            <input id="lj-fale-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <label htmlFor="lj-fale-tel">Telefone</label>
            <input id="lj-fale-tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} autoComplete="tel" />
            <label htmlFor="lj-fale-msg">Mensagem</label>
            <textarea id="lj-fale-msg" rows={5} value={mensagem} onChange={(e) => setMensagem(e.target.value)} required />
            <button type="submit" className="is-send">{cfg.textos?.fale || "Enviar mensagem"}</button>
        </form>
    );
}

export default function LojaFale() {
    const { cfg } = useOutletContext();
    return (
        <section className="lj-sec lj-fale-pagina">
            <FormularioFale cfg={cfg} />
        </section>
    );
}
