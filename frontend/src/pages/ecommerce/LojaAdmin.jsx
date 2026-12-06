import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    ChevronLeft,
    Download,
    ExternalLink,
    Info,
    Plus,
    Trash2,
    Upload
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import {
    ENVIOS_RODAPE,
    LOJA_PADRAO,
    LOJA_SECOES,
    gerarApiKey,
    gravarArquivosLoja,
    gravarLoja,
    lerArquivosLoja,
    lerAssinantesNewsletter,
    lerClientesLoja,
    lerLoja,
    youtubeId,
    carregarInstagram
} from "../../constants/loja";
import { FaFacebook, FaInstagram, FaPinterest, FaYoutube } from "react-icons/fa";
import { FaTiktok, FaXTwitter } from "react-icons/fa6";
import { blocosVisiveis, ordemDaPagina, reordenarVisiveis } from "../../constants/ordemLoja";
import LogoMarca from "../loja/LogoMarca";
import Modulo from "../shared/Modulo";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/integracoes.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/loja-admin.css";

const REDES_CAMPOS = [
    { id: "facebook", nome: "Facebook", Icon: FaFacebook, placeholder: "facebook.com/" },
    { id: "twitter", nome: "X", Icon: FaXTwitter, placeholder: "twitter.com/" },
    { id: "pinterest", nome: "Pinterest", Icon: FaPinterest, placeholder: "pinterest.com/" },
    {
        id: "instagram",
        nome: "Instagram",
        Icon: FaInstagram,
        placeholder: "instagram.com/lojatemdetudovr",
        dica: "Informe o perfil do Instagram da loja. Pode ser só o usuário ou o endereço completo."
    },
    { id: "youtube", nome: "YouTube", Icon: FaYoutube, placeholder: "youtube.com/" },
    { id: "tiktok", nome: "TikTok", Icon: FaTiktok, placeholder: "tiktok.com/@" }
];

const TODAS = [...LOJA_SECOES.personalize, ...LOJA_SECOES.configuracoes];

function baixarArquivo(url, nome) {
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
}

function CardImagem({ titulo, dicas = [], acao, preview, padrao, onFile, onRemover, onBaixar }) {
    const inputRef = useRef(null);
    return (
        <article className="lja-midia">
            <header>
                <h3>
                    {titulo}
                    <span className="lja-tip" tabIndex={0}>
                        <Info size={14} />
                        <em className="lja-tip-box">
                            {dicas.map((texto) => <p key={texto}>{texto}</p>)}
                        </em>
                    </span>
                </h3>
                <button type="button" className="lja-ghost" onClick={() => inputRef.current?.click()}>
                    <Upload size={14} /> {acao}
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp,.png,.jpg,.jpeg,.svg,.webp,.ico"
                    hidden
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                            onFile(file);
                        }
                    }}
                />
            </header>
            <div className="lja-midia-stage">
                {preview ? (
                    <img src={preview} alt="" />
                ) : padrao}
                <div className="lja-midia-tools">
                    <button type="button" aria-label="Excluir" onClick={onRemover} disabled={!preview}>
                        <Trash2 size={16} />
                    </button>
                    <button type="button" aria-label="Baixar" onClick={onBaixar} disabled={!preview && !padrao}>
                        <Download size={16} />
                    </button>
                </div>
            </div>
        </article>
    );
}

function Campo({ label, hint, children }) {
    return (
        <label className="lja-campo">
            <span>{label}</span>
            {children}
            {hint ? <em>{hint}</em> : null}
        </label>
    );
}

function Check({ label, checked, onChange }) {
    return (
        <label className="lja-check">
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
            {label}
        </label>
    );
}

function PaginaProduto({ cfg, patch }) {
    const pg = cfg.pagina || {};
    const calc = cfg.calculadoraM2 || {};
    const perso = cfg.personalizador || {};
    const setPg = (extra) => patch({ pagina: { ...pg, ...extra } });
    const setCalc = (extra) => patch({ calculadoraM2: { ...calc, ...extra } });
    const setPerso = (extra) => patch({ personalizador: { ...perso, ...extra } });
    function copiar(texto) {
        navigator.clipboard?.writeText(texto);
    }
    return (
        <div className="lja-stack">
            <Campo label="Modelo das fotos" hint="1 miniaturas, 2 duas lado a lado, 3 todas abertas. O modelo 3 pede imagens sem corte quadrado.">
                <select value={pg.fotosModelo || 1} onChange={(e) => setPg({ fotosModelo: Number(e.target.value) })}>
                    <option value={1}>Padrão com miniaturas</option>
                    <option value={2}>Duas imagens lado a lado</option>
                    <option value={3}>Todas as imagens abertas</option>
                </select>
            </Campo>
            <Campo label="Largura da foto (px)">
                <input type="number" value={pg.imagem || 600} onChange={(e) => setPg({ imagem: Number(e.target.value) })} />
            </Campo>
            <Campo label="Altura das miniaturas (px)">
                <input type="number" value={pg.fotosAltura || 140} onChange={(e) => setPg({ fotosAltura: Number(e.target.value) })} />
            </Campo>
            <Check label="compartilhamento" checked={pg.compartilhar !== false} onChange={(v) => setPg({ compartilhar: v })} />
            <Check label="calculadora de frete" checked={pg.frete !== false} onChange={(v) => setPg({ frete: v })} />
            <Check label="resumo flutuante" checked={pg.resumoFlutuante !== false} onChange={(v) => setPg({ resumoFlutuante: v })} />
            <Campo label="Texto de disponibilidade" hint="Vazio esconde a frase.">
                <input value={cfg.textos?.disponivel ?? ""} onChange={(e) => patch({ textos: { ...cfg.textos, disponivel: e.target.value } })} />
            </Campo>
            <Campo label="Título da descrição">
                <input value={cfg.textos?.descricao || ""} onChange={(e) => patch({ textos: { ...cfg.textos, descricao: e.target.value } })} />
            </Campo>
            <Campo label="Descrição">
                <select value={pg.descricaoModo || 1} onChange={(e) => setPg({ descricaoModo: Number(e.target.value) })}>
                    <option value={1}>Padrão</option>
                    <option value={2}>Compacta fechada</option>
                    <option value={3}>Compacta aberta</option>
                </select>
            </Campo>
            <Check label="descrição curta" checked={pg.descricaoCurta !== false} onChange={(v) => setPg({ descricaoCurta: v })} />
            <Campo label="Criador de descrição curta" hint="Cole o resultado no código-fonte, no fim da descrição.">
                <textarea id="lja-curta" rows={3} />
                <button type="button" onClick={() => copiar(`<div class="descricao-curta">${document.getElementById("lja-curta")?.value || ""}</div>`)}>Copiar descrição curta</button>
            </Campo>
            <Check label="miniaturas nas variações" checked={pg.variacaoMiniatura !== false} onChange={(v) => setPg({ variacaoMiniatura: v })} />
            <Check label="nome da opção selecionada" checked={pg.variacaoNome !== false} onChange={(v) => setPg({ variacaoNome: v })} />
            <Campo label="Seleção automática">
                <select value={pg.variacaoAuto || 1} onChange={(e) => setPg({ variacaoAuto: Number(e.target.value) })}>
                    <option value={1}>Primeira opção</option>
                    <option value={2}>Última opção</option>
                </select>
            </Campo>
            <Campo label="Texto de variação não selecionada">
                <input value={pg.variacaoTxt || ""} onChange={(e) => setPg({ variacaoTxt: e.target.value })} />
            </Campo>
            <Check label="pagamento compacto" checked={pg.pagamentoCompacto !== false} onChange={(v) => setPg({ pagamentoCompacto: v })} />
            <Campo label="Texto do botão de pagamento">
                <input value={pg.pagamentoTxt || ""} onChange={(e) => setPg({ pagamentoTxt: e.target.value })} />
            </Campo>
            <Check label="destacar pagamento à vista" checked={pg.aVista !== false} onChange={(v) => setPg({ aVista: v })} />
            <Campo label="Modo do pagamento à vista">
                <select value={pg.aVistaModo || 1} onChange={(e) => setPg({ aVistaModo: Number(e.target.value) })}>
                    <option value={1}>Automático</option>
                    <option value={2}>Manual</option>
                </select>
            </Campo>
            <Check label="personalizador" checked={perso.ativo !== false} onChange={(v) => setPerso({ ativo: v })} />
            <Campo label="Bandeira da listagem" hint="Vazio esconde a bandeira.">
                <input value={perso.bandeira || ""} onChange={(e) => setPerso({ bandeira: e.target.value })} />
            </Campo>
            <Campo label="Botão da listagem">
                <input value={perso.botao || ""} onChange={(e) => setPerso({ botao: e.target.value })} />
            </Campo>
            <Campo label="Observações do personalizador" hint="Vazio esconde a caixa.">
                <input value={perso.observacao || ""} onChange={(e) => setPerso({ observacao: e.target.value })} />
            </Campo>
            <Check label="tabela de medidas" checked={pg.tabela !== false} onChange={(v) => setPg({ tabela: v })} />
            <Campo label="Título do botão da tabela">
                <input value={pg.tabelaNome || ""} onChange={(e) => setPg({ tabelaNome: e.target.value })} />
            </Campo>
            <Campo label="Gerar tabela individual" hint="Cole o resultado no fim do código-fonte da descrição.">
                <input id="lja-tabela" placeholder="URL da imagem" />
                <button type="button" onClick={() => copiar(`<div class="tabela-medidas-produto"><img src="${document.getElementById("lja-tabela")?.value || ""}" alt="Tabela de medidas"></div>`)}>Gerar tabela</button>
            </Campo>
            <Check label="validade" checked={pg.validade === true} onChange={(v) => setPg({ validade: v })} />
            <Check label="pré-venda" checked={pg.prevenda !== false} onChange={(v) => setPg({ prevenda: v })} />
            <Campo label="Aviso após o lançamento">
                <input value={pg.prevendaTxt3 || ""} onChange={(e) => setPg({ prevendaTxt3: e.target.value })} />
            </Campo>
            <Check label="calculadora m²" checked={calc.ativo !== false} onChange={(v) => setCalc({ ativo: v })} />
            <Campo label="Palavra-chave da calculadora">
                <input value={calc.palavra || ""} onChange={(e) => setCalc({ palavra: e.target.value })} />
            </Campo>
            <Campo label="Nome do objeto">
                <input value={calc.objeto || ""} onChange={(e) => setCalc({ objeto: e.target.value })} />
            </Campo>
            <Campo label="Identificador ao lado do preço">
                <input value={calc.txt || ""} onChange={(e) => setCalc({ txt: e.target.value })} />
            </Campo>
            <Check label="botão comprar em link externo" checked={pg.linkExterno !== false} onChange={(v) => setPg({ linkExterno: v })} />
        </div>
    );
}

function VerificarInstagram({ token }) {
    const [estado, setEstado] = useState(null);
    const [ocupado, setOcupado] = useState(false);

    async function verificar() {
        setOcupado(true);
        try {
            setEstado(await carregarInstagram(token));
        } catch {
            setEstado({ ok: false, erro: "Não foi possível consultar o Instagram agora." });
        }
        setOcupado(false);
    }

    return (
        <div className="lja-stack">
            <button type="button" className="lja-ghost" onClick={verificar} disabled={ocupado}>
                {ocupado ? "Verificando..." : "Verificar"}
            </button>
            {estado?.ok ? <p className="lja-hint">Token válido. @{estado.username || "instagram"} · {(estado.posts || []).length} posts recentes.</p> : null}
            {estado && estado.ok === false ? <p className="lja-hint">{estado.erro}</p> : null}
            {estado?.ok && estado.posts?.length ? (
                <div className="lja-insta-prev">
                    {estado.posts.slice(0, 4).map((post) => <img key={post.id || post.link} src={post.imagem} alt="" />)}
                </div>
            ) : null}
        </div>
    );
}

function OrdenarItens({ cfg, patch }) {
    const grupos = [
        ["home", "Ordenar itens da página inicial"],
        ["produto", "Ordenar itens da página do produto"],
        ["categoria", "Ordenar itens da página de categorias"]
    ];
    function mover(pagina, origem, destino) {
        const visiveis = blocosVisiveis(cfg, pagina).map((item) => item.id);
        const proxima = reordenarVisiveis(ordemDaPagina(cfg, pagina), visiveis, origem, destino);
        patch({ ordem: { ...cfg.ordem, [pagina]: proxima } });
    }
    return (
        <div className="lja-stack">
            <p className="lja-hint">Arraste para a ordem de exibição. Só aparecem blocos que já estão ativos na loja.</p>
            {grupos.map(([pagina, titulo]) => {
                const itens = blocosVisiveis(cfg, pagina);
                return (
                    <div key={pagina}>
                        <h3>{titulo}</h3>
                        <ul className="lja-ordem">
                            {itens.map((item, indice) => (
                                <li
                                    key={item.id}
                                    draggable
                                    onDragStart={(evento) => {
                                        evento.dataTransfer.setData("text/plain", item.id);
                                        evento.dataTransfer.effectAllowed = "move";
                                    }}
                                    onDragOver={(evento) => evento.preventDefault()}
                                    onDrop={(evento) => {
                                        evento.preventDefault();
                                        mover(pagina, evento.dataTransfer.getData("text/plain"), item.id);
                                    }}
                                >
                                    <span aria-hidden="true">⠿</span>
                                    {item.nome}
                                    <button type="button" disabled={indice === 0} onClick={() => mover(pagina, item.id, itens[indice - 1].id)}>subir</button>
                                    <button type="button" disabled={indice === itens.length - 1} onClick={() => mover(pagina, item.id, itens[indice + 1].id)}>descer</button>
                                </li>
                            ))}
                        </ul>
                    </div>
                );
            })}
        </div>
    );
}

export default function LojaAdmin() {
    const { secao = "logo" } = useParams();
    const navigate = useNavigate();
    const [cfg, setCfg] = useState(lerLoja);
    const [aviso, setAviso] = useState("");
    const [clientes] = useState(lerClientesLoja);
    const [arquivos, setArquivos] = useState(lerArquivosLoja);
    const [assinantes] = useState(lerAssinantesNewsletter);
    const atual = TODAS.find((s) => s.id === secao) || (secao === "newsletter" ? { id: "newsletter", nome: "Newsletter" } : null);

    if (!atual) {
        return <Modulo />;
    }

    function patch(parte) {
        setCfg((atualCfg) => ({ ...atualCfg, ...parte }));
    }

    function salvar() {
        gravarLoja(cfg);
        setAviso("Alterações publicadas na vitrine.");
    }

    function restaurar() {
        const padrao = structuredClone(LOJA_PADRAO);
        setCfg(padrao);
        gravarLoja(padrao);
        setAviso("Visual padrão da Tem de Tudo restaurado.");
    }

    return (
        <div className={secao === "redes" ? "lja-page lja-page-redes" : "lja-page"}>
            <nav className="dash-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>início</Link>
                <span>›</span>
                <span>loja virtual</span>
                <span>›</span>
                <span>{atual.nome.toLowerCase()}</span>
            </nav>
            <div className="lja-head">
                <div>
                    <button type="button" className="int-voltar" onClick={() => navigate("/loja-admin")}>
                        <ChevronLeft size={16} /> voltar
                    </button>
                    {secao === "redes" ? (
                        <div className="lja-head-row">
                            <h2>Redes sociais</h2>
                            <span className="lja-como lja-tip" tabIndex={0}>
                                <Info size={16} /> Como configurar
                                <em className="lja-tip-box">
                                    <p>Preencha o endereço de cada rede social da loja.</p>
                                    <p>Clique em Salvar alterações para publicar os ícones no rodapé da vitrine.</p>
                                </em>
                            </span>
                        </div>
                    ) : (
                        <>
                            <h2>{secao === "logo" ? "Alterar logo e ícone da loja" : atual.nome}</h2>
                            <p className="idx-sub">
                                {secao === "logo"
                                    ? "A logo aparece no topo da vitrine. O ícone é o favicon da aba do navegador."
                                    : "O que você salvar aqui aparece na vitrine pública, antes do login do ERP."}
                            </p>
                        </>
                    )}
                </div>
                {secao === "redes" ? null : (
                    <div className="lja-head-actions">
                        <a className="lja-ver" href="/" target="_blank" rel="noreferrer">
                            <ExternalLink size={16} /> ver loja
                        </a>
                        <button type="button" className="lja-ghost" onClick={restaurar}>restaurar padrão</button>
                        <button type="button" className="lja-save" onClick={salvar}>salvar</button>
                    </div>
                )}
            </div>
            {aviso ? <p className="int-aviso">{aviso}</p> : null}

            <div className="lja-body">
                <section className={secao === "redes" ? "lja-main lja-main-solto" : "lja-main"}>
                    {secao === "newsletter" ? (
                        <div className="lja-stack">
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.newsletter?.ativo !== false} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, ativo: e.target.checked } })} />
                                newsletter ativa
                            </label>
                            <Campo label="Título">
                                <input value={cfg.newsletter?.titulo || ""} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, titulo: e.target.value } })} />
                            </Campo>
                            <Campo label="Texto">
                                <input value={cfg.newsletter?.texto || ""} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, texto: e.target.value } })} />
                            </Campo>
                            <Campo label="Placeholder do e-mail">
                                <input value={cfg.newsletter?.placeholder || ""} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, placeholder: e.target.value } })} />
                            </Campo>
                            <Campo label="Mensagem de sucesso">
                                <input value={cfg.newsletter?.sucesso || ""} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, sucesso: e.target.value } })} />
                            </Campo>
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.newsletter?.popup !== false} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, popup: e.target.checked } })} />
                                ativar caixa de captação de e-mails no popup
                            </label>
                            <Campo label="Cupom newsletter automático" hint="O tema só exibe este código depois do cadastro. O cupom precisa já existir em Cupons de desconto.">
                                <input value={cfg.newsletter?.cupom || ""} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, cupom: e.target.value } })} />
                            </Campo>
                            <Campo label="Imagem do popup" hint="500×360 PNG. Aparece só no desktop.">
                                <input value={cfg.newsletter?.imagem || ""} onChange={(e) => patch({ newsletter: { ...cfg.newsletter, imagem: e.target.value } })} />
                                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = "";
                                    if (!file) {
                                        return;
                                    }
                                    const leitor = new FileReader();
                                    leitor.onload = () => patch({ newsletter: { ...cfg.newsletter, imagem: String(leitor.result || "") } });
                                    leitor.readAsDataURL(file);
                                }} />
                            </Campo>
                            <p className="lja-hint">{assinantes.length} e-mail(s) captado(s).</p>
                            {assinantes.slice(0, 20).map((item) => <p key={item.email}>{item.email}</p>)}
                        </div>
                    ) : null}

                    {secao === "logo" ? (
                        <div className="lja-midias">
                            <CardImagem
                                titulo="Logo"
                                dicas={[
                                    "Tamanho mínimo recomendado: 200 x 200px.",
                                    "A logo será mostrada no topo da sua loja, em todas as páginas."
                                ]}
                                acao="Alterar logo"
                                preview={cfg.logo.url}
                                padrao={<LogoMarca url="" nome={cfg.dados.nome} />}
                                onFile={(file) => {
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                        const proximo = { ...cfg, logo: { ...cfg.logo, url: String(reader.result || "") } };
                                        setCfg(proximo);
                                        gravarLoja(proximo);
                                        setAviso("Logo publicada na vitrine.");
                                    };
                                    reader.readAsDataURL(file);
                                }}
                                onRemover={() => {
                                    const proximo = { ...cfg, logo: { ...cfg.logo, url: "" } };
                                    setCfg(proximo);
                                    gravarLoja(proximo);
                                    setAviso("Logo removida. Usamos o wordmark padrão.");
                                }}
                                onBaixar={() => baixarArquivo(cfg.logo.url || "/src/assets/logo/logo.svg", "logo-tem-de-tudo")}
                            />
                            <CardImagem
                                titulo="Ícone da página (Favicon)"
                                dicas={[
                                    "É recomendado o envio de um ícone no formato .ico para que seja suportado em todos os navegadores.",
                                    "O ícone, ou favicon, será mostrado no navegador do seu cliente ao lado do endereço da loja ou na aba, ao lado do título."
                                ]}
                                acao="Alterar ícone"
                                preview={cfg.logo.icone}
                                padrao={<img src="/favicon.svg" alt="" />}
                                onFile={(file) => {
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                        const proximo = { ...cfg, logo: { ...cfg.logo, icone: String(reader.result || "") } };
                                        setCfg(proximo);
                                        gravarLoja(proximo);
                                        setAviso("Favicon publicado na vitrine.");
                                    };
                                    reader.readAsDataURL(file);
                                }}
                                onRemover={() => {
                                    const proximo = { ...cfg, logo: { ...cfg.logo, icone: "" } };
                                    setCfg(proximo);
                                    gravarLoja(proximo);
                                    setAviso("Favicon restaurado.");
                                }}
                                onBaixar={() => baixarArquivo(cfg.logo.icone || "/favicon.svg", "favicon-tem-de-tudo")}
                            />
                        </div>
                    ) : null}

                    {secao === "visual" ? (
                        <div className="lja-grid2">
                            {[
                                ["corPrimaria", "Cor primária / botões"],
                                ["corPreco", "Cor do preço"],
                                ["corFundo", "Fundo"],
                                ["corTexto", "Texto"],
                                ["corMenu", "Menu"],
                                ["corMenuTxt", "Texto do menu"],
                                ["corIcone", "Ícones do cabeçalho"],
                                ["corWhatsapp", "Botão WhatsApp"]
                            ].map(([k, label]) => (
                                <Campo key={k} label={label}>
                                    <input
                                        type="color"
                                        value={cfg.visual[k] || "#000000"}
                                        onChange={(e) => patch({ visual: { ...cfg.visual, [k]: e.target.value } })}
                                    />
                                </Campo>
                            ))}
                            <Campo label="Fonte">
                                <input value={cfg.visual.fonte || ""} onChange={(e) => patch({ visual: { ...cfg.visual, fonte: e.target.value } })} />
                            </Campo>
                        </div>
                    ) : null}

                    {secao === "banners" ? (
                        <div className="lja-stack">
                            {cfg.banners.map((banner, idx) => (
                                <article key={banner.id} className="lja-card">
                                    <Campo label="Título">
                                        <input value={banner.titulo} onChange={(e) => {
                                            const banners = cfg.banners.map((b, i) => (i === idx ? { ...b, titulo: e.target.value } : b));
                                            patch({ banners });
                                        }} />
                                    </Campo>
                                    <Campo label="Subtítulo">
                                        <input value={banner.subtitulo} onChange={(e) => {
                                            const banners = cfg.banners.map((b, i) => (i === idx ? { ...b, subtitulo: e.target.value } : b));
                                            patch({ banners });
                                        }} />
                                    </Campo>
                                    <Campo label="Link">
                                        <input value={banner.link} onChange={(e) => {
                                            const banners = cfg.banners.map((b, i) => (i === idx ? { ...b, link: e.target.value } : b));
                                            patch({ banners });
                                        }} />
                                    </Campo>
                                    <label className="lja-check">
                                        <input
                                            type="checkbox"
                                            checked={banner.ativo}
                                            onChange={(e) => {
                                                const banners = cfg.banners.map((b, i) => (i === idx ? { ...b, ativo: e.target.checked } : b));
                                                patch({ banners });
                                            }}
                                        />
                                        ativo na home
                                    </label>
                                </article>
                            ))}
                        </div>
                    ) : null}

                    {secao === "html" ? (
                        <Campo label="HTML extra (rodapé / pixels)" hint="Entra no final da vitrine. Use com cuidado.">
                            <textarea rows={12} value={cfg.htmlExtra} onChange={(e) => patch({ htmlExtra: e.target.value })} />
                        </Campo>
                    ) : null}

                    {secao === "css" ? (
                        <Campo label="CSS da vitrine" hint="Aplicado só no site público, não no ERP.">
                            <textarea rows={14} value={cfg.cssExtra} onChange={(e) => patch({ cssExtra: e.target.value })} />
                        </Campo>
                    ) : null}

                    {secao === "redes" ? (
                        <>
                            <article className="lja-links">
                                <h3>
                                    Links
                                    <span className="lja-tip" tabIndex={0}>
                                        <Info size={14} />
                                        <em className="lja-tip-box">
                                            <p>Preencha os campos abaixo com os dados das Redes Sociais da sua empresa para deixá-las disponíveis na loja virtual.</p>
                                        </em>
                                    </span>
                                </h3>
                                <div className="lja-links-grid">
                                    {REDES_CAMPOS.map((rede) => (
                                        <label key={rede.id} className="lja-rede">
                                            <span>
                                                {rede.nome}
                                                {rede.dica ? (
                                                    <span className="lja-tip" tabIndex={0}>
                                                        <Info size={13} />
                                                        <em className="lja-tip-box"><p>{rede.dica}</p></em>
                                                    </span>
                                                ) : null}
                                            </span>
                                            <span className="lja-rede-in">
                                                <rede.Icon aria-hidden />
                                                <input
                                                    value={cfg.redes[rede.id] || ""}
                                                    placeholder={rede.placeholder}
                                                    onChange={(e) => patch({ redes: { ...cfg.redes, [rede.id]: e.target.value } })}
                                                />
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </article>
                            <article className="lja-links">
                                <h3>Feed do Instagram</h3>
                                <div className="lja-stack">
                                    <label className="lja-check">
                                        <input type="checkbox" checked={cfg.redes.instaV === 1 || cfg.redes.instaV === 2 || cfg.redes.instaV === true} onChange={(e) => patch({ redes: { ...cfg.redes, instaV: e.target.checked ? 1 : 0 } })} />
                                        feed na vitrine
                                    </label>
                                    <label className="lja-check">
                                        <input type="checkbox" checked={cfg.redes.instaR !== false} onChange={(e) => patch({ redes: { ...cfg.redes, instaR: e.target.checked } })} />
                                        feed no rodapé
                                    </label>
                                    <Campo label="Título">
                                        <input value={cfg.textos?.instagram || ""} onChange={(e) => patch({ textos: { ...cfg.textos, instagram: e.target.value } })} />
                                    </Campo>
                                    <Campo label="Modelo do título">
                                        <select value={Number(cfg.redes.instaM) === 2 ? "2" : "1"} onChange={(e) => patch({ redes: { ...cfg.redes, instaM: Number(e.target.value) } })}>
                                            <option value="1">Título padrão — só o @</option>
                                            <option value="2">Título destacado — foto, nome, seguidores e seguir</option>
                                        </select>
                                    </Campo>
                                    <Campo label="Quantidade de posts">
                                        <select value={String(cfg.redes.instaQ || 1)} onChange={(e) => patch({ redes: { ...cfg.redes, instaQ: Number(e.target.value) } })}>
                                            <option value="1">4 posts</option>
                                            <option value="2">5 posts</option>
                                            <option value="3">6 posts</option>
                                        </select>
                                    </Campo>
                                    <Campo label="Token Feed do instagram" hint="O token dura 60 dias e só lê o perfil. Renove repetindo a geração a partir do passo 7 e cole o novo aqui. Sem o Instagram cadastrado acima, o feed não aparece.">
                                        <input value={cfg.redes.instaT || ""} onChange={(e) => patch({ redes: { ...cfg.redes, instaT: e.target.value } })} />
                                    </Campo>
                                    <VerificarInstagram token={cfg.redes.instaT || ""} />
                                    <label className="lja-check">
                                        <input type="checkbox" checked={cfg.redes.facebookBox !== false} onChange={(e) => patch({ redes: { ...cfg.redes, facebookBox: e.target.checked } })} />
                                        Facebook Box
                                    </label>
                                    <p className="lja-hint">O Facebook Box usa a página cadastrada acima e vem da API do Facebook. Ele mostra curtidas, foto e capa. Sem a página no campo Facebook, a caixa não entra na loja.</p>
                                </div>
                            </article>
                            <div className="lja-foot-acoes">
                                <button
                                    type="button"
                                    className="lja-cancel"
                                    onClick={() => {
                                        patch({ redes: { ...lerLoja().redes } });
                                        setAviso("");
                                    }}
                                >
                                    Cancelar
                                </button>
                                <button type="button" className="lja-save-li" onClick={salvar}>
                                    Salvar alterações
                                </button>
                            </div>
                        </>
                    ) : null}

                    {secao === "selos" ? (
                        <div className="lja-stack">
                            {cfg.selos.map((selo, idx) => (
                                <article key={selo.id} className="lja-card">
                                    <Campo label="Título">
                                        <input value={selo.titulo} onChange={(e) => {
                                            const selos = cfg.selos.map((s, i) => (i === idx ? { ...s, titulo: e.target.value } : s));
                                            patch({ selos });
                                        }} />
                                    </Campo>
                                    <Campo label="Texto">
                                        <input value={selo.texto} onChange={(e) => {
                                            const selos = cfg.selos.map((s, i) => (i === idx ? { ...s, texto: e.target.value } : s));
                                            patch({ selos });
                                        }} />
                                    </Campo>
                                </article>
                            ))}
                        </div>
                    ) : null}

                    {secao === "paginas" ? (
                        <div className="lja-stack">
                            <p className="lja-hint">A página com o título exatamente Blog reúne os posts. Páginas acima dela continuam institucionais. Páginas abaixo dela são posts. Use subir e descer para ordenar. No final do HTML do post, a data entra como &lt;div class="data-post"&gt;05/02/2021&lt;/div&gt; e o autor como &lt;div class="autor-post"&gt;Nome exato&lt;/div&gt;.</p>
                            {cfg.paginas.map((pagina, idx) => (
                                <article key={pagina.slug} className="lja-card">
                                    <Campo label="Título">
                                        <input value={pagina.titulo} onChange={(e) => {
                                            const paginas = cfg.paginas.map((p, i) => (i === idx ? { ...p, titulo: e.target.value } : p));
                                            patch({ paginas });
                                        }} />
                                    </Campo>
                                    <Campo label="Slug">
                                        <input value={pagina.slug} onChange={(e) => {
                                            const paginas = cfg.paginas.map((p, i) => (i === idx ? { ...p, slug: e.target.value } : p));
                                            patch({ paginas });
                                        }} />
                                    </Campo>
                                    <Campo label="Conteúdo HTML">
                                        <textarea rows={5} value={pagina.html} onChange={(e) => {
                                            const paginas = cfg.paginas.map((p, i) => (i === idx ? { ...p, html: e.target.value } : p));
                                            patch({ paginas });
                                        }} />
                                    </Campo>
                                    <a href={`/p/${pagina.slug}`} target="_blank" rel="noreferrer">abrir na vitrine</a>
                                    <div className="lja-row">
                                        <button type="button" className="lja-ghost" disabled={idx === 0} onClick={() => {
                                            const paginas = [...cfg.paginas];
                                            [paginas[idx - 1], paginas[idx]] = [paginas[idx], paginas[idx - 1]];
                                            patch({ paginas });
                                        }}>subir</button>
                                        <button type="button" className="lja-ghost" disabled={idx === cfg.paginas.length - 1} onClick={() => {
                                            const paginas = [...cfg.paginas];
                                            [paginas[idx + 1], paginas[idx]] = [paginas[idx], paginas[idx + 1]];
                                            patch({ paginas });
                                        }}>descer</button>
                                    </div>
                                </article>
                            ))}
                            <button
                                type="button"
                                className="lja-ghost"
                                onClick={() => patch({
                                    paginas: [...cfg.paginas, { slug: `pagina-${cfg.paginas.length + 1}`, titulo: "Nova página", html: "<p></p>" }]
                                })}
                            >
                                <Plus size={14} /> nova página
                            </button>
                        </div>
                    ) : null}

                    {secao === "email" ? (
                        <div className="lja-stack">
                            <Campo label="Remetente">
                                <input value={cfg.email.remetente} onChange={(e) => patch({ email: { ...cfg.email, remetente: e.target.value } })} />
                            </Campo>
                            <Campo label="Assunto de boas-vindas">
                                <input value={cfg.email.assuntoBoasVindas} onChange={(e) => patch({ email: { ...cfg.email, assuntoBoasVindas: e.target.value } })} />
                            </Campo>
                            <Campo label="HTML" hint="Use {{nome}} para o cliente.">
                                <textarea rows={8} value={cfg.email.htmlBoasVindas} onChange={(e) => patch({ email: { ...cfg.email, htmlBoasVindas: e.target.value } })} />
                            </Campo>
                        </div>
                    ) : null}

                    {secao === "video" ? (
                        <div className="lja-stack">
                            <label className="lja-check">
                                <input
                                    type="checkbox"
                                    checked={!!cfg.video?.ativo}
                                    onChange={(e) => patch({ video: { ...cfg.video, ativo: e.target.checked } })}
                                />
                                vídeo em destaque na home
                            </label>
                            <Campo label="Título">
                                <input value={cfg.video?.titulo || ""} onChange={(e) => patch({ video: { ...cfg.video, titulo: e.target.value } })} />
                            </Campo>
                            <Campo label="Link do vídeo no youtube">
                                <input value={cfg.video?.link || ""} onChange={(e) => patch({ video: { ...cfg.video, link: e.target.value } })} />
                                {youtubeId(cfg.video?.link) ? (
                                    <img
                                        className="lja-yt"
                                        src={`https://img.youtube.com/vi/${youtubeId(cfg.video.link)}/hqdefault.jpg`}
                                        alt=""
                                    />
                                ) : null}
                            </Campo>
                            <Campo label="Texto dos produtos no vídeo" hint="Até 8 produtos da categoria Video produto.">
                                <input value={cfg.video?.produtosTxt || ""} onChange={(e) => patch({ video: { ...cfg.video, produtosTxt: e.target.value } })} />
                            </Campo>
                        </div>
                    ) : null}

                    {secao === "blog" ? (
                        <div className="lja-stack">
                            <label className="lja-check">
                                <input type="checkbox" checked={!!cfg.blog?.ativo} onChange={(e) => patch({ blog: { ...cfg.blog, ativo: e.target.checked } })} />
                                blog ativo
                            </label>
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.blog?.feed !== false} onChange={(e) => patch({ blog: { ...cfg.blog, feed: e.target.checked } })} />
                                feed na página inicial
                            </label>
                            <Campo label="Título do feed">
                                <input value={cfg.blog?.feedTxt || ""} onChange={(e) => patch({ blog: { ...cfg.blog, feedTxt: e.target.value } })} />
                            </Campo>
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.blog?.data !== false} onChange={(e) => patch({ blog: { ...cfg.blog, data: e.target.checked } })} />
                                mostrar data
                            </label>
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.blog?.resumo !== false} onChange={(e) => patch({ blog: { ...cfg.blog, resumo: e.target.checked } })} />
                                mostrar resumo
                            </label>
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.blog?.comentarios !== false} onChange={(e) => patch({ blog: { ...cfg.blog, comentarios: e.target.checked } })} />
                                comentários do Facebook
                            </label>
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.blog?.compartilhar !== false} onChange={(e) => patch({ blog: { ...cfg.blog, compartilhar: e.target.checked } })} />
                                botões de compartilhamento
                            </label>
                            <label className="lja-check">
                                <input type="checkbox" checked={!!cfg.blog?.autor} onChange={(e) => patch({ blog: { ...cfg.blog, autor: e.target.checked } })} />
                                mostrar autor
                            </label>
                            {(cfg.blog?.autores || []).slice(0, 3).map((autor, idx) => (
                                <article key={idx} className="lja-card">
                                    <Campo label={`Autor ${idx + 1}`}>
                                        <input value={autor.nome || ""} onChange={(e) => {
                                            const autores = (cfg.blog.autores || []).map((item, i) => (i === idx ? { ...item, nome: e.target.value } : item));
                                            patch({ blog: { ...cfg.blog, autores } });
                                        }} />
                                    </Campo>
                                    <Campo label="Foto (100×100 PNG)">
                                        <input value={autor.foto || ""} onChange={(e) => {
                                            const autores = (cfg.blog.autores || []).map((item, i) => (i === idx ? { ...item, foto: e.target.value } : item));
                                            patch({ blog: { ...cfg.blog, autores } });
                                        }} />
                                    </Campo>
                                    <Campo label="Bio">
                                        <textarea rows={3} value={autor.bio || ""} onChange={(e) => {
                                            const autores = (cfg.blog.autores || []).map((item, i) => (i === idx ? { ...item, bio: e.target.value } : item));
                                            patch({ blog: { ...cfg.blog, autores } });
                                        }} />
                                    </Campo>
                                </article>
                            ))}
                        </div>
                    ) : null}

                    {secao === "rodape" ? (
                        <div className="lja-stack">
                            <Campo label="Logo do rodapé" hint="Deixe vazio para usar o logo principal. Ele só aparece com a descrição da loja preenchida em Gerais.">
                                <input value={cfg.rodape?.logo || ""} onChange={(e) => patch({ rodape: { ...cfg.rodape, logo: e.target.value } })} />
                            </Campo>
                            <Campo label="Endereço no rodapé" hint="Fica abaixo da descrição da loja e abre o mapa.">
                                <input value={cfg.rodape?.endereco || ""} onChange={(e) => patch({ rodape: { ...cfg.rodape, endereco: e.target.value } })} />
                            </Campo>
                            {[
                                ["rodapeSobre", "Título Sobre"],
                                ["rodapePaginas", "Título Institucional"],
                                ["rodapeSocial", "Título Redes sociais"],
                                ["rodapePagamento", "Título Pagamento"],
                                ["rodapeSelos", "Título Selos"]
                            ].map(([chave, rotulo]) => (
                                <Campo key={chave} label={rotulo}>
                                    <input value={cfg.textos?.[chave] || ""} onChange={(e) => patch({ textos: { ...cfg.textos, [chave]: e.target.value } })} />
                                </Campo>
                            ))}
                            <label className="lja-check">
                                <input type="checkbox" checked={cfg.rodape?.envio !== false} onChange={(e) => patch({ rodape: { ...cfg.rodape, envio: e.target.checked } })} />
                                exibir formas de envio
                            </label>
                            <Campo label="Título das formas de envio">
                                <input value={cfg.rodape?.envioTxt || ""} onChange={(e) => patch({ rodape: { ...cfg.rodape, envioTxt: e.target.value } })} />
                            </Campo>
                            <p className="lja-hint">As imagens só ilustram o rodapé. O cadastro real das formas de envio continua na plataforma. Deixe a lista vazia e envie uma imagem própria para montar o bloco do seu jeito.</p>
                            {(cfg.rodape?.envioCodigos || []).map((codigo, idx) => {
                                const item = ENVIOS_RODAPE.find((envio) => envio.id === codigo);
                                const codigos = cfg.rodape.envioCodigos;
                                return (
                                    <div key={`${codigo}-${idx}`} className="lja-row">
                                        {item ? <img src={item.imagem} alt="" height={24} /> : null}
                                        <span>{item?.nome || codigo}</span>
                                        <button type="button" className="lja-ghost" disabled={idx === 0} onClick={() => {
                                            const lista = [...codigos];
                                            [lista[idx - 1], lista[idx]] = [lista[idx], lista[idx - 1]];
                                            patch({ rodape: { ...cfg.rodape, envioCodigos: lista } });
                                        }}>subir</button>
                                        <button type="button" className="lja-ghost" disabled={idx === codigos.length - 1} onClick={() => {
                                            const lista = [...codigos];
                                            [lista[idx + 1], lista[idx]] = [lista[idx], lista[idx + 1]];
                                            patch({ rodape: { ...cfg.rodape, envioCodigos: lista } });
                                        }}>descer</button>
                                        <button type="button" className="lja-ghost" onClick={() => patch({ rodape: { ...cfg.rodape, envioCodigos: codigos.filter((_, i) => i !== idx) } })}>tirar</button>
                                    </div>
                                );
                            })}
                            <Campo label="Incluir forma de envio">
                                <select value="" onChange={(e) => {
                                    if (!e.target.value) {
                                        return;
                                    }
                                    patch({ rodape: { ...cfg.rodape, envioCodigos: [...(cfg.rodape?.envioCodigos || []), e.target.value] } });
                                }}>
                                    <option value="">escolher</option>
                                    {ENVIOS_RODAPE.filter((envio) => !(cfg.rodape?.envioCodigos || []).includes(envio.id)).map((envio) => (
                                        <option key={envio.id} value={envio.id}>{envio.nome}</option>
                                    ))}
                                </select>
                            </Campo>
                            <Campo label="Imagem personalizada" hint="Entra no final da faixa. Sozinha, substitui a montagem do tema.">
                                <input value={cfg.rodape?.envioImagem || ""} onChange={(e) => patch({ rodape: { ...cfg.rodape, envioImagem: e.target.value } })} />
                            </Campo>
                        </div>
                    ) : null}

                    {secao === "pagina" ? <PaginaProduto cfg={cfg} patch={patch} /> : null}
                    {secao === "ordenar" ? <OrdenarItens cfg={cfg} patch={patch} /> : null}

                    {secao === "gerais" ? (
                        <div className="lja-stack">
                            <Campo label="Título do site">
                                <input value={cfg.gerais.tituloSite} onChange={(e) => patch({ gerais: { ...cfg.gerais, tituloSite: e.target.value } })} />
                            </Campo>
                            <Campo label="Descrição" hint="Obrigatória para o logo aparecer no rodapé e para a loja ser indexada.">
                                <input value={cfg.gerais.descricao} onChange={(e) => patch({ gerais: { ...cfg.gerais, descricao: e.target.value } })} />
                            </Campo>
                            <Campo label="Produtos por página">
                                <input
                                    type="number"
                                    min="8"
                                    max="60"
                                    value={cfg.gerais.produtosPorPagina}
                                    onChange={(e) => patch({ gerais: { ...cfg.gerais, produtosPorPagina: Number(e.target.value) } })}
                                />
                            </Campo>
                            <label className="lja-check">
                                <input
                                    type="checkbox"
                                    checked={cfg.gerais.mostrarEstoque}
                                    onChange={(e) => patch({ gerais: { ...cfg.gerais, mostrarEstoque: e.target.checked } })}
                                />
                                mostrar estoque na vitrine
                            </label>
                            <label className="lja-check">
                                <input
                                    type="checkbox"
                                    checked={cfg.gerais.vitrineAtiva}
                                    onChange={(e) => patch({ gerais: { ...cfg.gerais, vitrineAtiva: e.target.checked } })}
                                />
                                vitrine no ar (antes do login)
                            </label>
                        </div>
                    ) : null}

                    {secao === "dados" ? (
                        <div className="lja-grid2">
                            {Object.entries({
                                nome: "Nome fantasia",
                                razao: "Razão social",
                                cnpj: "CNPJ",
                                email: "E-mail",
                                telefone: "Telefone",
                                whatsapp: "WhatsApp (DDI+DDD+número)",
                                endereco: "Endereço",
                                cidade: "Cidade",
                                uf: "UF",
                                cep: "CEP",
                                horario: "Horário",
                                horarioSab: "Sábado",
                                horarioExtra: "Horário extra",
                                dominio: "Domínio público"
                            }).map(([k, label]) => (
                                <Campo key={k} label={label}>
                                    <input value={cfg.dados[k] || ""} onChange={(e) => patch({ dados: { ...cfg.dados, [k]: e.target.value } })} />
                                </Campo>
                            ))}
                        </div>
                    ) : null}

                    {secao === "atendimento" ? (
                        <div className="lja-stack">
                            {(cfg.atendimento || []).map((contato, idx) => (
                                <article key={contato.id} className="lja-card">
                                    <Campo label="Tipo">
                                        <select
                                            value={contato.tipo}
                                            onChange={(e) => {
                                                const atendimento = cfg.atendimento.map((c, i) => (i === idx ? { ...c, tipo: e.target.value } : c));
                                                patch({ atendimento });
                                            }}
                                        >
                                            <option value="whatsapp">WhatsApp</option>
                                            <option value="telefone">Telefone</option>
                                            <option value="email">E-mail</option>
                                            <option value="skype">Skype</option>
                                        </select>
                                    </Campo>
                                    <Campo label="Número">
                                        <input
                                            value={contato.numero}
                                            onChange={(e) => {
                                                const atendimento = cfg.atendimento.map((c, i) => (i === idx ? { ...c, numero: e.target.value } : c));
                                                patch({ atendimento });
                                            }}
                                        />
                                    </Campo>
                                    <Campo label="Nome">
                                        <input
                                            value={contato.nome}
                                            onChange={(e) => {
                                                const atendimento = cfg.atendimento.map((c, i) => (i === idx ? { ...c, nome: e.target.value } : c));
                                                patch({ atendimento });
                                            }}
                                        />
                                    </Campo>
                                    <Campo label="Setor">
                                        <input
                                            value={contato.setor || ""}
                                            onChange={(e) => {
                                                const atendimento = cfg.atendimento.map((c, i) => (i === idx ? { ...c, setor: e.target.value } : c));
                                                patch({ atendimento });
                                            }}
                                        />
                                    </Campo>
                                    <Campo label="Mensagem do WhatsApp">
                                        <input
                                            value={contato.mensagem || ""}
                                            onChange={(e) => {
                                                const atendimento = cfg.atendimento.map((c, i) => (i === idx ? { ...c, mensagem: e.target.value } : c));
                                                patch({ atendimento });
                                            }}
                                        />
                                    </Campo>
                                    <Campo label="Foto (URL)">
                                        <input
                                            value={contato.foto || ""}
                                            onChange={(e) => {
                                                const atendimento = cfg.atendimento.map((c, i) => (i === idx ? { ...c, foto: e.target.value } : c));
                                                patch({ atendimento });
                                            }}
                                        />
                                    </Campo>
                                </article>
                            ))}
                            <button
                                type="button"
                                className="lja-ghost"
                                onClick={() => patch({
                                    atendimento: [...(cfg.atendimento || []), {
                                        id: `wp-${Date.now()}`,
                                        tipo: "whatsapp",
                                        numero: "",
                                        nome: "",
                                        setor: "Venda",
                                        foto: ""
                                    }]
                                })}
                            >
                                <Plus size={14} /> novo contato
                            </button>
                            <Campo label="Pix (%)">
                                <input
                                    type="number"
                                    min="0"
                                    max="90"
                                    value={cfg.pix?.desconto || 0}
                                    onChange={(e) => patch({ pix: { ...cfg.pix, ativo: true, desconto: Number(e.target.value) } })}
                                />
                            </Campo>
                        </div>
                    ) : null}

                    {secao === "usuarios" ? (
                        <div>
                            <p className="idx-sub">Clientes que se cadastraram na vitrine. Colaboradores do ERP continuam em Equipe.</p>
                            <table className="fer-table">
                                <thead>
                                    <tr><th>Nome</th><th>E-mail</th><th>Telefone</th></tr>
                                </thead>
                                <tbody>
                                    {clientes.map((c) => (
                                        <tr key={c.id}><td>{c.nome}</td><td>{c.email}</td><td>{c.telefone}</td></tr>
                                    ))}
                                    {!clientes.length ? <tr><td colSpan={3}>Nenhum cadastro na vitrine ainda.</td></tr> : null}
                                </tbody>
                            </table>
                            <p><Link to="/funcionarios">abrir usuários do ERP</Link></p>
                        </div>
                    ) : null}

                    {secao === "pagamentos" || secao === "envios" ? (
                        <div className="lja-stack">
                            {(secao === "pagamentos" ? cfg.pagamentos : cfg.envios).map((item, idx) => (
                                <label key={item.id} className="lja-check">
                                    <input
                                        type="checkbox"
                                        checked={item.ativo}
                                        onChange={(e) => {
                                            const lista = (secao === "pagamentos" ? cfg.pagamentos : cfg.envios)
                                                .map((x, i) => (i === idx ? { ...x, ativo: e.target.checked } : x));
                                            patch(secao === "pagamentos" ? { pagamentos: lista } : { envios: lista });
                                        }}
                                    />
                                    {item.nome}
                                </label>
                            ))}
                        </div>
                    ) : null}

                    {secao === "dominio" ? (
                        <div className="lja-stack">
                            <Campo label="Domínio próprio" hint="A vitrine hoje roda neste ERP. O domínio lembra o endereço público da loja.">
                                <input
                                    value={cfg.dominioProprio.host}
                                    onChange={(e) => patch({ dominioProprio: { ...cfg.dominioProprio, host: e.target.value } })}
                                />
                            </Campo>
                            <label className="lja-check">
                                <input
                                    type="checkbox"
                                    checked={cfg.dominioProprio.ssl}
                                    onChange={(e) => patch({ dominioProprio: { ...cfg.dominioProprio, ssl: e.target.checked } })}
                                />
                                HTTPS
                            </label>
                            <p className="idx-sub">Endereço atual desta instalação: {window.location.origin}</p>
                        </div>
                    ) : null}

                    {secao === "api" ? (
                        <div className="lja-stack">
                            <Campo label="Chave da API da loja" hint="Use para integrar a vitrine a outros sistemas.">
                                <input value={cfg.apiKey} readOnly />
                            </Campo>
                            <button
                                type="button"
                                className="lja-ghost"
                                onClick={() => patch({ apiKey: gerarApiKey() })}
                            >
                                gerar nova chave
                            </button>
                        </div>
                    ) : null}

                    {secao === "arquivos" ? (
                        <div className="lja-stack">
                            <Campo label="Enviar arquivo" hint="Fica no navegador para usar em logo, banners e páginas.">
                                <input
                                    type="file"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) {
                                            return;
                                        }
                                        const reader = new FileReader();
                                        reader.onload = () => {
                                            const lista = [{
                                                id: `arq-${Date.now()}`,
                                                nome: file.name,
                                                tipo: file.type,
                                                url: String(reader.result || "")
                                            }, ...arquivos];
                                            setArquivos(lista);
                                            gravarArquivosLoja(lista);
                                        };
                                        reader.readAsDataURL(file);
                                    }}
                                />
                            </Campo>
                            <ul className="lja-files">
                                {arquivos.map((arq) => (
                                    <li key={arq.id}>
                                        <span>{arq.nome}</span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const lista = arquivos.filter((a) => a.id !== arq.id);
                                                setArquivos(lista);
                                                gravarArquivosLoja(lista);
                                            }}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}

                    {secao !== "logo" && secao !== "redes" ? (
                    <div className="int-save">
                        <span>Publica na vitrine em /</span>
                        <button type="button" className="lja-save" onClick={salvar}>salvar alterações</button>
                    </div>
                    ) : null}
                </section>
            </div>
        </div>
    );
}
