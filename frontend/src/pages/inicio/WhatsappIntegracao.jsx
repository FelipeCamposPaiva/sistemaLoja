import { Fragment, forwardRef, useCallback, useEffect, useImperativeHandle, useState } from "react";
import { Link } from "react-router-dom";
import {
    BookOpen,
    Check,
    Copy,
    ExternalLink,
    Eye,
    EyeOff,
    Info,
    KeyRound,
    Lock,
    QrCode,
    RefreshCw,
    Wifi
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";

import { marcarIntegracaoWhatsapp } from "../../constants/crm";
import api from "../../services/api";
import {
    desconectarWhatsapp,
    qrCodeWhatsapp,
    salvarCredenciaisZapi,
    statusWhatsapp
} from "../../services/whatsapp.service";

function imagemQr(valor) {
    const texto = String(valor || "");
    if (!texto) {
        return "";
    }
    if (texto.startsWith("data:") || texto.startsWith("http")) {
        return texto;
    }
    return `data:image/png;base64,${texto}`;
}

function urlWebhook() {
    return `${window.location.origin}/api/whatsapp/webhook`;
}

function horaCurta(data) {
    if (!data) {
        return "—";
    }
    return data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function CampoSenha({ label, value, onChange, placeholder, visivel, onToggle, extra }) {
    return (
        <label className="wa-field">
            <span>{label}</span>
            <span className="wa-secret">
                <input
                    type={visivel ? "text" : "password"}
                    autoComplete="off"
                    value={value}
                    placeholder={placeholder}
                    onChange={onChange}
                />
                <button type="button" onClick={onToggle} aria-label={visivel ? `ocultar ${label}` : `mostrar ${label}`}>
                    {visivel ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
                {extra}
            </span>
        </label>
    );
}

const WhatsappIntegracao = forwardRef(function WhatsappIntegracao({ nome, onNome, onBusy, onPersistir }, ref) {
    const [zapi, setZapi] = useState({ instanceId: "", token: "", clientToken: "" });
    const [status, setStatus] = useState({ conectado: false, configurado: false });
    const [qr, setQr] = useState("");
    const [aviso, setAviso] = useState("");
    const [segredos, setSegredos] = useState({ token: false, clientToken: false });
    const [sincronizado, setSincronizado] = useState(null);
    const [webhookLocal, setWebhookLocal] = useState("");
    const [atualizando, setAtualizando] = useState(false);

    const atualizar = useCallback(async () => {
        const st = await statusWhatsapp();
        const conectado = Boolean(st.conectado);
        const configurado = Boolean(st.configurado);
        setStatus({ conectado, configurado, mensagem: st.mensagem || "" });
        setSincronizado(new Date());
        if (st.instanceId) {
            setZapi((atual) => (atual.instanceId ? atual : { ...atual, instanceId: st.instanceId }));
        }
        if (conectado) {
            setQr("");
            marcarIntegracaoWhatsapp(true);
            return;
        }
        if (!configurado) {
            setQr("");
            return;
        }
        const codigo = await qrCodeWhatsapp();
        if (codigo?.imagem) {
            setQr(imagemQr(codigo.imagem));
        }
    }, []);

    useEffect(() => {
        let vivo = true;
        atualizar().catch(() => {
            if (vivo) {
                setAviso("Não foi possível falar com o backend. Confira se a API está no ar.");
            }
        });
        const timer = window.setInterval(() => {
            atualizar().catch(() => {});
        }, 8000);
        return () => {
            vivo = false;
            window.clearInterval(timer);
        };
    }, [atualizar]);

    async function salvar() {
        const instanceId = zapi.instanceId.trim();
        const token = zapi.token.trim();
        const clientToken = zapi.clientToken.trim();
        onPersistir?.();
        if (!instanceId || !token || !clientToken) {
            if (status.configurado) {
                setAviso(status.conectado
                    ? "Nome salvo. O aparelho já está conectado."
                    : "Nome salvo. Escaneie o QR no celular para concluir.");
                return true;
            }
            setAviso("Preencha Instance ID, Token e Client-Token.");
            return false;
        }
        onBusy?.(true);
        setAviso("");
        try {
            const resp = await salvarCredenciaisZapi({ instanceId, token, clientToken });
            if (!resp?.ok) {
                setAviso(resp?.mensagem || "Não foi possível salvar as credenciais.");
                return false;
            }
            setZapi((atual) => ({ ...atual, instanceId, token: "", clientToken: "" }));
            setStatus((atual) => ({ ...atual, configurado: true }));
            const codigo = await qrCodeWhatsapp();
            if (codigo?.imagem) {
                setQr(imagemQr(codigo.imagem));
                setAviso("Credenciais salvas. Escaneie o QR no WhatsApp do celular.");
            } else if (codigo?.conectado) {
                setStatus((atual) => ({ ...atual, conectado: true, configurado: true }));
                setQr("");
                marcarIntegracaoWhatsapp(true);
                setAviso("Credenciais salvas. O aparelho já está conectado.");
            } else {
                setAviso(codigo?.mensagem || "Credenciais salvas. O QR ainda não ficou disponível.");
            }
            return true;
        } catch {
            setAviso("Falha ao salvar. Confira Instance ID, Token e Client-Token.");
            return false;
        } finally {
            onBusy?.(false);
        }
    }

    useImperativeHandle(ref, () => ({ salvar }), [onBusy, onPersistir, status.configurado, status.conectado, zapi]);

    async function desconectar() {
        onBusy?.(true);
        setAviso("");
        try {
            await desconectarWhatsapp();
            setStatus((atual) => ({ ...atual, conectado: false }));
            const codigo = await qrCodeWhatsapp();
            if (codigo?.imagem) {
                setQr(imagemQr(codigo.imagem));
            }
            setAviso("Aparelho desconectado. Escaneie o QR para conectar de novo.");
        } catch {
            setAviso("Não foi possível desconectar agora.");
        } finally {
            onBusy?.(false);
        }
    }

    async function copiar(texto, ok) {
        try {
            await navigator.clipboard.writeText(texto);
            setAviso(ok);
        } catch {
            setAviso(texto);
        }
    }

    async function atualizarQr() {
        if (!status.configurado) {
            setAviso("Salve as credenciais para gerar o QR Code.");
            return;
        }
        setAtualizando(true);
        try {
            const codigo = await qrCodeWhatsapp();
            if (codigo?.conectado) {
                setStatus((atual) => ({ ...atual, conectado: true }));
                setQr("");
                marcarIntegracaoWhatsapp(true);
                setAviso("O aparelho já está conectado.");
            } else if (codigo?.imagem) {
                setQr(imagemQr(codigo.imagem));
                setAviso("QR atualizado. Escaneie no WhatsApp do celular.");
            } else {
                setAviso(codigo?.mensagem || "A Z-API ainda não devolveu o QR.");
            }
        } catch {
            setAviso("Não foi possível atualizar o QR agora.");
        } finally {
            setAtualizando(false);
        }
    }

    async function verificar() {
        setAtualizando(true);
        setAviso("");
        try {
            await atualizar();
            setAviso("Status consultado na Z-API.");
        } catch {
            setAviso("Não foi possível verificar a conexão.");
        } finally {
            setAtualizando(false);
        }
    }

    async function testarWebhook() {
        setAtualizando(true);
        try {
            await api.post("/whatsapp/webhook", {});
            setWebhookLocal("Teste local ok");
            setAviso("O ERP recebeu o teste. A Z-API só entrega mensagens se essa URL for pública em HTTPS.");
        } catch {
            setWebhookLocal("");
            setAviso("O webhook local não respondeu. Confira se a API está no ar.");
        } finally {
            setAtualizando(false);
        }
    }

    const passo = status.conectado ? 3 : (status.configurado ? 2 : 1);
    const selo = status.conectado
        ? { texto: "Conectado", classe: "is-on" }
        : (status.configurado ? { texto: "Aguardando QR", classe: "is-wait" } : { texto: "Desconectado", classe: "is-off" });
    const apiRotulo = status.conectado
        ? "Conectada"
        : (status.configurado ? "Aguardando o QR" : "Não conectada");
    const local = /localhost|127\.0\.0\.1/.test(window.location.hostname);

    return (
        <div className="wa-page">
            <header className="wa-head">
                <span className="wa-logo" aria-hidden="true">
                    <FaWhatsapp size={28} />
                </span>
                <div>
                    <h1>
                        Integração com WhatsApp Business
                        <em className={selo.classe}>{selo.texto}</em>
                    </h1>
                    <p>Conecte sua conta do WhatsApp via Z-API e centralize os atendimentos no ERP.</p>
                </div>
            </header>

            <div className="wa-stepper" role="list" aria-label="Etapas da conexão">
                {[
                    { n: 1, nome: "Credenciais", icon: KeyRound },
                    { n: 2, nome: "Conexão", icon: QrCode },
                    { n: 3, nome: "Teste", icon: Check }
                ].map((item, indice) => {
                    const Icon = item.icon;
                    const classe = passo === item.n ? "is-on" : (passo > item.n ? "is-done" : "");
                    return (
                        <Fragment key={item.n}>
                            {indice ? <span className="wa-step-line" /> : null}
                            <div role="listitem" className={classe}>
                                <span className="wa-step-bullet">
                                    {passo > item.n ? <Check size={14} /> : <Icon size={14} />}
                                </span>
                                {item.n}. {item.nome}
                            </div>
                        </Fragment>
                    );
                })}
            </div>

            <div className="wa-grid">
                <div className="wa-col">
                    <article className="wa-card">
                        <header>
                            <span className="wa-card-icon"><KeyRound size={16} /></span>
                            <div>
                                <h2>
                                    <a href="https://developer.z-api.io" target="_blank" rel="noopener noreferrer">
                                        Credenciais da Z-API
                                        <ExternalLink size={14} />
                                    </a>
                                </h2>
                                <p>Informe os dados da sua instância na Z-API para ativar a integração.</p>
                            </div>
                        </header>
                        <label className="wa-field">
                            <span>Nome da integração</span>
                            <input value={nome} onChange={(e) => onNome(e.target.value)} />
                        </label>
                        <label className="wa-field">
                            <span>Instance ID</span>
                            <input
                                value={zapi.instanceId}
                                autoComplete="off"
                                placeholder="Digite o Instance ID da sua instância na Z-API"
                                onChange={(e) => setZapi((atual) => ({ ...atual, instanceId: e.target.value }))}
                            />
                        </label>
                        <CampoSenha
                            label="Token"
                            value={zapi.token}
                            placeholder={status.configurado ? "Já salvo no servidor — preencha só para trocar" : ""}
                            visivel={segredos.token}
                            onToggle={() => setSegredos((atual) => ({ ...atual, token: !atual.token }))}
                            onChange={(e) => setZapi((atual) => ({ ...atual, token: e.target.value }))}
                        />
                        <CampoSenha
                            label="Client-Token"
                            value={zapi.clientToken}
                            placeholder={status.configurado ? "Já salvo no servidor — preencha só para trocar" : ""}
                            visivel={segredos.clientToken}
                            onToggle={() => setSegredos((atual) => ({ ...atual, clientToken: !atual.clientToken }))}
                            onChange={(e) => setZapi((atual) => ({ ...atual, clientToken: e.target.value }))}
                            extra={(
                                <button
                                    type="button"
                                    aria-label="copiar Client-Token"
                                    onClick={() => (zapi.clientToken
                                        ? copiar(zapi.clientToken, "Client-Token copiado.")
                                        : setAviso("O Client-Token salvo no servidor não volta para a tela."))}
                                >
                                    <Copy size={16} />
                                </button>
                            )}
                        />
                        <footer>
                            <p><Lock size={14} /> Credenciais armazenadas com segurança.</p>
                            <button type="button" className="wa-btn" onClick={salvar}>Salvar credenciais</button>
                        </footer>
                        {aviso ? <p className="wa-aviso">{aviso}</p> : null}
                    </article>

                    <article className="wa-card">
                        <header>
                            <span className="wa-card-icon"><Wifi size={16} /></span>
                            <div>
                                <h2>Configuração do Webhook</h2>
                                <p>Configure o endereço de recebimento das mensagens da Z-API.</p>
                            </div>
                        </header>
                        <label className="wa-field">
                            <span>URL do Webhook</span>
                            <span className="wa-secret">
                                <input readOnly value={urlWebhook()} />
                                <button type="button" aria-label="copiar webhook" onClick={() => copiar(urlWebhook(), "URL do webhook copiada.")}>
                                    <Copy size={16} />
                                </button>
                            </span>
                        </label>
                        {local ? (
                            <p className="wa-note">
                                <Info size={16} />
                                <span>Para ambientes locais (localhost), é necessário utilizar um túnel público HTTPS (ex: ngrok, Cloudflare Tunnel ou similar).</span>
                            </p>
                        ) : null}
                        <div className="wa-card-actions">
                            <button type="button" className="wa-btn wa-btn-ghost" disabled={atualizando} onClick={testarWebhook}>
                                Testar webhook
                            </button>
                        </div>
                    </article>
                </div>

                <div className="wa-col">
                    <article className="wa-card">
                        <header>
                            <span className="wa-card-icon"><QrCode size={16} /></span>
                            <div>
                                <h2>QR Code de Conexão</h2>
                                <p>Escaneie o QR Code com o WhatsApp do número que deseja integrar.</p>
                            </div>
                        </header>
                        <div className="wa-qr-row">
                            <div className="wa-qr-box">
                                {qr && !status.conectado ? (
                                    <img src={qr} alt="QR Code para conectar o WhatsApp" />
                                ) : (
                                    <QrCode size={72} />
                                )}
                            </div>
                            <div>
                                {status.conectado ? (
                                    <>
                                        <strong>Aparelho conectado</strong>
                                        <p>As mensagens deste WhatsApp entram no CRM.</p>
                                        <Link to="/crm">abrir o CRM</Link>
                                        <button type="button" className="wa-btn wa-btn-line" onClick={desconectar}>Desconectar</button>
                                    </>
                                ) : (
                                    <>
                                        <p>{status.configurado
                                            ? "Abra o WhatsApp, toque em Aparelhos conectados e leia este QR."
                                            : "Salve as credenciais para gerar o QR Code."}</p>
                                        <em className={status.configurado ? "is-wait" : ""}>
                                            {status.configurado ? "Aguardando leitura" : "Aguardando configuração"}
                                        </em>
                                        <button type="button" className="wa-btn wa-btn-line" disabled={atualizando} onClick={atualizarQr}>
                                            <RefreshCw size={14} /> Atualizar QR Code
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </article>

                    <article className="wa-card">
                        <header>
                            <span className="wa-card-icon"><Wifi size={16} /></span>
                            <div>
                                <h2>Status da Integração</h2>
                            </div>
                            <button type="button" className="wa-btn wa-btn-line" disabled={atualizando} onClick={verificar}>
                                <Wifi size={14} /> Verificar conexão
                            </button>
                        </header>
                        <ul className="wa-status">
                            <li>
                                <i className={status.conectado ? "is-on" : (status.configurado ? "is-wait" : "is-off")} />
                                API: {apiRotulo}
                            </li>
                            <li>
                                <i className={webhookLocal ? "is-on" : "is-off"} />
                                Webhook: {webhookLocal || "Não verificado"}
                            </li>
                            <li>
                                <i className={sincronizado ? "is-on" : "is-off"} />
                                Última sincronização: {horaCurta(sincronizado)}
                            </li>
                        </ul>
                    </article>

                    <article className="wa-card">
                        <header>
                            <span className="wa-card-icon"><BookOpen size={16} /></span>
                            <div>
                                <h2>Como conectar</h2>
                            </div>
                        </header>
                        <ol className="wa-howto">
                            <li>
                                <span>1</span>
                                <div>
                                    <strong>Criar instância na Z-API</strong>
                                    <p>
                                        Acesse{" "}
                                        <a href="https://developer.z-api.io" target="_blank" rel="noopener noreferrer">developer.z-api.io</a>
                                        {" "}e crie uma nova instância.
                                    </p>
                                </div>
                            </li>
                            <li>
                                <span>2</span>
                                <div>
                                    <strong>Preencher as credenciais</strong>
                                    <p>Copie o Instance ID, Token e Client-Token e salve no ERP.</p>
                                </div>
                            </li>
                            <li>
                                <span>3</span>
                                <div>
                                    <strong>Escanear o QR Code</strong>
                                    <p>Após salvar, gere o QR Code e escaneie com o WhatsApp do número desejado.</p>
                                </div>
                            </li>
                        </ol>
                    </article>
                </div>
            </div>
        </div>
    );
});

export default WhatsappIntegracao;
