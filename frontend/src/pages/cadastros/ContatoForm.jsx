import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
    Calendar,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleDollarSign,
    Clock,
    CreditCard,
    Briefcase,
    CloudUpload,
    Download,
    Eye,
    File,
    FileText,
    FolderOpen,
    History,
    Image as ImageIcon,
    Info,
    Link2,
    Mail,
    MapPin,
    Pencil,
    Printer,
    Receipt,
    Share2,
    UserPlus,
    MessageSquare,
    Paperclip,
    Percent,
    Phone,
    Plus,
    Search,
    ShoppingCart,
    Tag,
    Trash2,
    Upload,
    UserRound,
    Users,
    Wallet,
    X
} from "lucide-react";

import {
    CONDICOES_PAGAMENTO,
    CONTRIBUINTES,
    DIAS_PAGAMENTO,
    contatoVazio,
    LISTAS_PRECO_CONTATO,
    STATUS_CRM,
    documentoEstrangeiro,
    ehPessoaFisica,
    ESTADOS,
    normalizarTipoPessoa,
    TIPOS,
    TIPOS_PESSOA,
    usaCnpj
} from "../../constants/contatos";
import {
    capitalizarNome,
    formatarCep,
    formatarCnpj,
    formatarCpf,
    formatarIe,
    formatarIm
} from "../../constants/mascarasContato";
import {
    FINALIDADES,
    REGIMES_TRIBUTARIOS,
    rotuloNatureza,
    sugerirNatureza
} from "../../constants/naturezasOperacao";
import { dataHoraLog, listarAuditoria } from "../../services/auditoria.service";
import { listarNaturezasOperacao } from "../../services/naturezaOperacao.service";
import { municipiosPorUf } from "../../services/ibge.service";
import { buscarCep } from "../../services/cep.service";
import { consultarCnpjReceita, consultarCpfReceita } from "../../services/cnpj.service";
import {
    atualizarCliente,
    buscarClientePorChave,
    listarClientes,
    salvarCliente
} from "../../services/clientes.service";
import { listarVendedoresCadastro } from "../../constants/vendedoresCadastro";
import ROTAS, { rotaContato, rotaContatoEditar, rotaTornarTecnico, rotaTornarVendedor } from "../../constants/rotas";
import HistoricoAuditoria from "../../components/HistoricoAuditoria";
import { sugerirCondicaoCompra } from "../../constants/condicaoCompra";
import { imprimirFichaCadastral } from "./fichaCadastral";
import PainelFaturasContato from "./PainelFaturasContato";
import PainelFinanceiroContato from "./PainelFinanceiroContato";
import PainelUltimasVendas from "./PainelUltimasVendas";
import "../../styles/pages/auditoria.css";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/clientes.css";

const ABAS = [
    { id: "gerais", nome: "Dados gerais", Icon: UserRound },
    { id: "comp", nome: "Dados complementares", Icon: FileText },
    { id: "financeiro", nome: "Financeiro", Icon: Wallet },
    { id: "faturas", nome: "Faturas", Icon: Receipt },
    { id: "anexos", nome: "Anexos", Icon: Paperclip },
    { id: "obs", nome: "Observações", Icon: MessageSquare },
    { id: "historico", nome: "Histórico", Icon: Clock }
];

function textoUltimaAtualizacao(log) {
    if (!log?.criadoEm) {
        return "";
    }
    return dataHoraLog(log.criadoEm);
}

function dataHoraCadastro(valor) {
    if (!valor) {
        return "";
    }
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) {
        return "";
    }
    return data.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function tituloAtividade(acao) {
    return String(acao || "").toUpperCase() === "CRIAR" ? "Cadastro criado" : "Cadastro atualizado";
}

function motivoErro(erro, padrao) {
    const dados = erro?.response?.data;
    if (typeof dados === "string" && dados.trim()) {
        return dados.trim();
    }
    const texto = dados?.mensagem || dados?.message || dados?.error;
    if (typeof texto === "string" && texto.trim() && !/^internal server error$/i.test(texto.trim())) {
        return texto.trim();
    }
    if (erro?.code === "ECONNABORTED") {
        return "A consulta demorou demais e foi interrompida.";
    }
    if (erro?.message === "Network Error") {
        return "Sem conexão com o servidor.";
    }
    return padrao;
}

function soDigitos(valor) {
    return String(valor || "").replace(/\D/g, "");
}

async function mensagemDocumentoRepetido(contato, idAtual) {
    const digitos = soDigitos(contato.cpfCnpj);
    if (digitos.length < 11) {
        return "";
    }
    const lista = await listarClientes();
    const outro = (Array.isArray(lista) ? lista : []).find((item) => {
        if (idAtual && String(item.id) === String(idAtual)) {
            return false;
        }
        return soDigitos(item.cpfCnpj) === digitos;
    });
    if (!outro) {
        return "";
    }
    const rotulo = digitos.length > 11 ? "CNPJ" : "CPF";
    return `Este ${rotulo} já está cadastrado para ${outro.nome || "outro contato"}.`;
}

function rotuloTipoCapital(id) {
    const nome = TIPOS.find((t) => t.id === id)?.nome || id;
    return nome.charAt(0).toUpperCase() + nome.slice(1);
}

function tomStatusCrm(valor) {
    return STATUS_CRM.find((item) => item.id === valor) || null;
}

function SeletorLista({ id, value, onChange, opcoes, vazio = "Selecione", dicaVazio = "Sem forma padrão neste contato.", leitura = false }) {
    const [aberto, setAberto] = useState(false);
    const caixa = useRef(null);
    const atual = opcoes.find((item) => item.id === value) || null;
    const legado = value && !atual ? value : "";

    useEffect(() => {
        if (!aberto) {
            return undefined;
        }
        function fechar(evento) {
            if (caixa.current && !caixa.current.contains(evento.target)) {
                setAberto(false);
            }
        }
        function tecla(evento) {
            if (evento.key === "Escape") {
                setAberto(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        document.addEventListener("keydown", tecla);
        return () => {
            document.removeEventListener("mousedown", fechar);
            document.removeEventListener("keydown", tecla);
        };
    }, [aberto]);

    if (leitura) {
        const nome = atual?.nome || legado;
        return (
            <span id={id} className={nome ? "nct-leitura" : "nct-leitura is-vazio"}>
                {atual?.cor ? <i className="nct-leitura-ponto" style={{ background: atual.cor }} /> : null}
                {nome || "—"}
            </span>
        );
    }

    function escolher(proximo) {
        onChange(proximo);
        setAberto(false);
    }

    return (
        <div className={`nct-crm${aberto ? " is-open" : ""}`} ref={caixa}>
            <button
                type="button"
                id={id}
                className="nct-crm-btn"
                aria-haspopup="listbox"
                aria-expanded={aberto}
                onClick={() => setAberto((estado) => !estado)}
            >
                {atual ? (
                    <span>{atual.cor ? <i style={{ background: atual.cor }} /> : null}{atual.nome}</span>
                ) : (
                    <span className="is-vazio">{legado || vazio}</span>
                )}
                <ChevronDown size={16} />
            </button>
            {aberto ? (
                <ul className="nct-crm-lista" role="listbox">
                    <li>
                        <button type="button" className={value ? "" : "is-on"} onClick={() => escolher("")}>
                            <span><strong>{vazio}</strong><small>{dicaVazio}</small></span>
                        </button>
                    </li>
                    {legado ? (
                        <li>
                            <button type="button" className="is-on" onClick={() => escolher(legado)}>
                                <span><strong>{legado}</strong><small>Valor já gravado neste contato.</small></span>
                            </button>
                        </li>
                    ) : null}
                    {opcoes.map((item) => (
                        <li key={item.id}>
                            <button
                                type="button"
                                role="option"
                                aria-selected={value === item.id}
                                className={value === item.id ? "is-on" : ""}
                                onClick={() => escolher(item.id)}
                            >
                                {item.cor ? <i style={{ background: item.cor }} /> : null}
                                <span>
                                    <strong>{item.nome}</strong>
                                    {item.detalhe ? <small>{item.detalhe}</small> : null}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}

function SeletorStatusCrm(props) {
    return <SeletorLista {...props} opcoes={STATUS_CRM} />;
}

const PARCELAS_COMPRA = Array.from({ length: 12 }, (_, indice) => {
    const vezes = indice + 1;
    return {
        id: `${vezes}x`,
        nome: `${vezes}x`,
        detalhe: vezes === 1 ? "À vista, sem parcelar." : `${vezes} parcelas.`
    };
});

function partesCondicaoCompra(valor) {
    const texto = String(valor || "").trim();
    const comForma = texto.match(/^(.+?)\s*·\s*(\d+)\s*x$/i);
    if (comForma) {
        return { forma: comForma[1].trim(), parcelas: `${Number(comForma[2])}x` };
    }
    const soParcelas = texto.match(/^(\d+)\s*x$/i);
    if (soParcelas) {
        return { forma: "", parcelas: `${Number(soParcelas[1])}x` };
    }
    return { forma: texto, parcelas: "" };
}

function montarCondicaoCompra(forma, parcelas) {
    if (forma && parcelas) {
        return `${forma} · ${parcelas}`;
    }
    return forma || parcelas || "";
}

const FORMAS_COMPRA = [
    { id: "Dinheiro", nome: "Dinheiro", detalhe: "À vista, em espécie.", cor: "#15803d" },
    { id: "Crediário", nome: "Crediário", detalhe: "Compra na ficha, para pagar depois.", cor: "#c2410c" },
    { id: "Cartão de crédito", nome: "Cartão de crédito", detalhe: "Crédito na maquineta.", cor: "#7c3aed" },
    { id: "Cartão de débito", nome: "Cartão de débito", detalhe: "Débito na maquineta.", cor: "#2563eb" },
    { id: "Pix", nome: "Pix", detalhe: "Transferência instantânea.", cor: "#0f766e" },
    { id: "Múltiplas", nome: "Múltiplas", detalhe: "Mais de uma forma na mesma venda.", cor: "#9333ea" },
    { id: "Link de pagamento", nome: "Link de pagamento", detalhe: "Cobrança enviada por link.", cor: "#be185d" }
];

function SeletorCondicaoCompra({ id, value, onChange, leitura = false }) {
    const { forma, parcelas } = partesCondicaoCompra(value);
    if (leitura) {
        return <span id={id} className={value ? "nct-leitura" : "nct-leitura is-vazio"}>{value || "—"}</span>;
    }
    return (
        <div className="nct-compra">
            <SeletorLista
                id={id}
                value={forma}
                onChange={(proxima) => onChange(montarCondicaoCompra(proxima, parcelas))}
                opcoes={FORMAS_COMPRA}
                vazio="Forma"
                dicaVazio="Forma favorita nas compras da ficha."
            />
            <SeletorLista
                value={parcelas}
                onChange={(proxima) => onChange(montarCondicaoCompra(forma, proxima))}
                opcoes={PARCELAS_COMPRA}
                vazio="Parcelas"
                dicaVazio="Quantidade de parcelas."
            />
        </div>
    );
}

const LIMITE_ANEXO = 3 * 1024 * 1024;
const LIMITE_ANEXOS = 8 * 1024 * 1024;

function ehImagemAnexo(arquivo) {
    const tipo = String(arquivo?.tipo || "");
    const nome = String(arquivo?.nome || "");
    return tipo.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(nome);
}

function categoriaAnexo(arquivo) {
    return ehImagemAnexo(arquivo) ? "Imagem" : "Documento";
}

function conteudoAnexo(arquivo) {
    return arquivo?.conteudo || arquivo?.dataUrl || arquivo?.url || "";
}

function ehPdfAnexo(arquivo) {
    const tipo = String(arquivo?.tipo || "");
    const nome = String(arquivo?.nome || "");
    const href = conteudoAnexo(arquivo);
    return tipo === "application/pdf" || /\.pdf$/i.test(nome) || /^data:application\/pdf/i.test(href);
}

function blobDeDataUrl(href, tipoFallback) {
    const texto = String(href || "").trim();
    const match = /^data:([^;,]+)?((?:;[^,]*)*)?,(.*)$/s.exec(texto);
    if (!match) {
        return null;
    }
    const mime = match[1] || tipoFallback || "application/octet-stream";
    const base64 = /;base64/i.test(match[2] || "");
    try {
        const binario = base64 ? atob(match[3] || "") : decodeURIComponent(match[3] || "");
        const bytes = new Uint8Array(binario.length);
        for (let i = 0; i < binario.length; i += 1) {
            bytes[i] = binario.charCodeAt(i) & 255;
        }
        return new Blob([bytes], { type: mime });
    } catch {
        return null;
    }
}

function urlVisualAnexo(href, tipo) {
    if (!href) {
        return "";
    }
    if (href.startsWith("blob:") || /^https?:/i.test(href)) {
        return href;
    }
    const blob = blobDeDataUrl(href, tipo);
    return blob ? URL.createObjectURL(blob) : "";
}

function tamanhoAnexo(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) {
        return `${n} B`;
    }
    if (n < 1024 * 1024) {
        return `${Math.max(1, Math.round(n / 1024))} KB`;
    }
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function dataAnexo(valor) {
    if (!valor) {
        return "—";
    }
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) {
        return "—";
    }
    return data.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function arquivoAceito(file) {
    const nome = String(file?.name || "");
    const tipo = String(file?.type || "");
    return /\.(pdf|png|jpe?g|webp|gif|docx?)$/i.test(nome)
        || tipo.startsWith("image/")
        || tipo === "application/pdf"
        || tipo === "application/msword"
        || tipo === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
}

export default function ContatoForm({ chave, visualizando = false }) {
    const params = useParams();
    const { hash, pathname } = useLocation();
    const chaveUrl = decodeURIComponent(chave || params.id || String(hash || "").match(/^#\/?(?:edit|view)\/([^/?#]+)/)?.[1] || "");
    const navigate = useNavigate();
    const [form, setForm] = useState(() => contatoVazio());
    const [aba, setAba] = useState("gerais");
    const [rascunhoObs, setRascunhoObs] = useState("");
    const [tiposAbertos, setTiposAbertos] = useState(false);
    const [carregando, setCarregando] = useState(Boolean(chaveUrl));
    const id = form.id ? String(form.id) : "";
    const [naoEncontrado, setNaoEncontrado] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [naturezas, setNaturezas] = useState([]);
    const [cidades, setCidades] = useState([]);
    const [cidadesCobranca, setCidadesCobranca] = useState([]);
    const [cobrancaDif, setCobrancaDif] = useState(false);
    const [criandoTipo, setCriandoTipo] = useState(false);
    const [nomeTipo, setNomeTipo] = useState("");
    const [consultandoCnpj, setConsultandoCnpj] = useState(false);
    const [avisoCnpj, setAvisoCnpj] = useState("");
    const [avisoCep, setAvisoCep] = useState({ campo: "", texto: "" });
    const [avisoAnexo, setAvisoAnexo] = useState("");
    const [filtroAnexo, setFiltroAnexo] = useState("todos");
    const [arrastandoAnexo, setArrastandoAnexo] = useState(false);
    const [anexoAberto, setAnexoAberto] = useState(null);
    const [erroPopup, setErroPopup] = useState("");
    const [maisAberto, setMaisAberto] = useState(false);
    const [ultimasAbertas, setUltimasAbertas] = useState(false);
    const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null);
    const [logsAuditoria, setLogsAuditoria] = useState([]);
    const [buscandoCep, setBuscandoCep] = useState("");
    const cepTicket = useRef(0);
    const docTicket = useRef(0);
    const arquivoRef = useRef(null);
    const fotoRef = useRef(null);
    const paginaRef = useRef(null);
    const vendedores = useMemo(
        () => listarVendedoresCadastro()
            .filter((v) => !v.excluido && v.status !== "excluido")
            .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR")),
        []
    );

    useEffect(() => {
        if (!chaveUrl) {
            setForm({ ...contatoVazio(), dataCadastro: new Date().toISOString(), limiteCredito: "0,00" });
            setCobrancaDif(false);
            setCarregando(false);
            return undefined;
        }
        let vivo = true;
        setCarregando(true);
        buscarClientePorChave(chaveUrl)
            .then((contato) => {
                if (!vivo) {
                    return;
                }
                const desejada = visualizando ? rotaContato(contato) : rotaContatoEditar(contato);
                if (contato.id && `${pathname}${hash || ""}` !== desejada) {
                    navigate(desejada, { replace: true });
                }
                const tipo = normalizarTipoPessoa(contato.tipoPessoa) || "PF";
                setForm({
                        ...contato,
                        tipoPessoa: tipo,
                        cpfCnpj: documentoEstrangeiro(tipo)
                            ? contato.cpfCnpj
                            : usaCnpj(tipo)
                                ? formatarCnpj(contato.cpfCnpj)
                                : formatarCpf(contato.cpfCnpj),
                        ie: formatarIe(contato.ie, contato.uf),
                        inscricaoMunicipal: formatarIm(contato.inscricaoMunicipal),
                        cep: formatarCep(contato.cep)
                    });
                setCobrancaDif(Boolean(contato.cobrancaDif));
            })
            .catch((erro) => {
                if (!vivo) {
                    return;
                }
                const status = erro?.response?.status;
                if (status === 401 || status === 403) {
                    return;
                }
                setNaoEncontrado(true);
            })
            .finally(() => {
                if (vivo) {
                    setCarregando(false);
                }
            });
        return () => {
            vivo = false;
        };
    }, [chaveUrl, hash, navigate, pathname, visualizando]);

    useEffect(() => {
        listarNaturezasOperacao().then(setNaturezas).catch(() => setNaturezas([]));
    }, []);

    useEffect(() => {
        const raiz = paginaRef.current;
        if (!raiz) {
            return undefined;
        }
        raiz.querySelectorAll("input, select, textarea").forEach((campo) => {
            const filtro = campo.closest(".nct-fin-periodo, .nct-fin .nct-card > header");
            const travar = visualizando && !filtro && campo.type !== "hidden";
            if (campo.tagName === "SELECT" || campo.type === "checkbox" || campo.type === "radio" || campo.type === "file" || campo.type === "date") {
                campo.disabled = travar;
            } else {
                campo.readOnly = travar;
            }
            campo.tabIndex = travar ? -1 : 0;
        });
    }, [visualizando, aba, carregando, form]);

    useEffect(() => {
        if (!id || visualizando) {
            return undefined;
        }
        let vivo = true;
        sugerirCondicaoCompra(id, form.nome)
            .then((texto) => {
                if (!vivo || !texto) {
                    return;
                }
                setForm((atual) => (atual.condicaoCompra ? atual : { ...atual, condicaoCompra: texto }));
            })
            .catch(() => {});
        return () => {
            vivo = false;
        };
    }, [id, form.nome, visualizando]);

    useEffect(() => {
        if (!erroPopup) {
            return undefined;
        }
        const timer = setTimeout(() => setErroPopup(""), 8000);
        return () => clearTimeout(timer);
    }, [erroPopup]);

    useEffect(() => {
        if (!maisAberto) {
            return undefined;
        }
        function fechar(evento) {
            const alvo = evento.target;
            if (alvo instanceof Element && alvo.closest(".nct-mais")) {
                return;
            }
            setMaisAberto(false);
        }
        function tecla(evento) {
            if (evento.key === "Escape") {
                setMaisAberto(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        document.addEventListener("keydown", tecla);
        return () => {
            document.removeEventListener("mousedown", fechar);
            document.removeEventListener("keydown", tecla);
        };
    }, [maisAberto]);

    function mostrarErro(texto) {
        const msg = String(texto || "").trim();
        if (msg) {
            setErroPopup(msg);
        }
    }

    useEffect(() => {
        if (!id) {
            setUltimaAtualizacao(null);
            setLogsAuditoria([]);
            return undefined;
        }
        let vivo = true;
        listarAuditoria({ entidade: "CLIENTE", registroId: id })
            .then((lista) => {
                if (!vivo) {
                    return;
                }
                const logs = Array.isArray(lista) ? lista : [];
                setLogsAuditoria(logs);
                setUltimaAtualizacao(logs.length ? logs[0] : null);
            })
            .catch(() => {
                if (vivo) {
                    setUltimaAtualizacao(null);
                    setLogsAuditoria([]);
                }
            });
        return () => {
            vivo = false;
        };
    }, [id]);

    useEffect(() => {
        let vivo = true;
        if (!form.uf) {
            setCidades((atual) => (atual.length ? [] : atual));
            return undefined;
        }
        municipiosPorUf(form.uf)
            .then((nomes) => {
                if (vivo) {
                    setCidades(nomes);
                }
            })
            .catch(() => {
                if (vivo) {
                    setCidades([]);
                }
            });
        return () => {
            vivo = false;
        };
    }, [form.uf]);

    useEffect(() => {
        let vivo = true;
        if (!form.ufCobranca) {
            setCidadesCobranca((atual) => (atual.length ? [] : atual));
            return undefined;
        }
        municipiosPorUf(form.ufCobranca)
            .then((nomes) => {
                if (vivo) {
                    setCidadesCobranca(nomes);
                }
            })
            .catch(() => {
                if (vivo) {
                    setCidadesCobranca([]);
                }
            });
        return () => {
            vivo = false;
        };
    }, [form.ufCobranca]);

    useEffect(() => {
        if (!anexoAberto) {
            return undefined;
        }
        const url = anexoAberto.revogar ? anexoAberto.conteudo : "";
        function tecla(evento) {
            if (evento.key === "Escape") {
                setAnexoAberto(null);
            }
        }
        document.addEventListener("keydown", tecla);
        return () => {
            document.removeEventListener("keydown", tecla);
            if (url) {
                URL.revokeObjectURL(url);
            }
        };
    }, [anexoAberto]);

    if (naoEncontrado) {
        return (
            <div className="ctt-page">
                <p>Cadastro não encontrado.</p>
                <Link to="/contatos#/">voltar</Link>
            </div>
        );
    }

    if (carregando) {
        return (
            <div className="ctt-page">
                <p>Carregando cadastro...</p>
            </div>
        );
    }

    async function preencherCondicaoCompra() {
        const texto = await sugerirCondicaoCompra(id, form.nome).catch(() => "");
        if (texto) {
            setCampo("condicaoCompra", texto);
            return;
        }
        mostrarErro("Este contato ainda não tem compras para sugerir a condição.");
    }

    function setCampo(chave, valor) {
        if (visualizando) {
            return;
        }
        setForm((atual) => {
            const next = { ...atual, [chave]: valor };
            if (chave === "tipoPessoa" || chave === "contribuinte") {
                const icms = String(next.contribuinte) === "1";
                const pf = ehPessoaFisica(next.tipoPessoa);
                next.consumidorFinal = pf || !icms;
                next.finalidade = next.consumidorFinal ? "CONSUMO" : "REVENDA";
            }
            return next;
        });
    }

    function aoNome(chave, evento) {
        const campo = evento.target;
        const posicao = campo.selectionStart;
        const formatado = capitalizarNome(campo.value);
        setCampo(chave, formatado);
        requestAnimationFrame(() => {
            const ponto = Math.min(formatado.length, posicao ?? formatado.length);
            try {
                campo.setSelectionRange(ponto, ponto);
            } catch {
                /* campo pode ter sido recriado */
            }
        });
    }

    function toggleTipo(tipoId) {
        setForm((atual) => {
            const tipos = atual.tipos || [];
            return {
                ...atual,
                tipos: tipos.includes(tipoId)
                    ? tipos.filter((t) => t !== tipoId)
                    : [...tipos, tipoId]
            };
        });
    }

    function confirmarTipo() {
        const nome = nomeTipo.trim();
        if (!nome) {
            return;
        }
        const id = nome.toLowerCase();
        setForm((atual) => {
            const tipos = atual.tipos || [];
            if (tipos.includes(id)) {
                return atual;
            }
            return { ...atual, tipos: [...tipos, id] };
        });
        setNomeTipo("");
        setCriandoTipo(false);
    }

    async function salvar() {
        const pronto = {
            ...form,
            cobrancaDif,
            nome: capitalizarNome(form.nome),
            fantasia: capitalizarNome(form.fantasia),
            nomePai: capitalizarNome(form.nomePai),
            nomeMae: capitalizarNome(form.nomeMae)
        };
        if (!pronto.nome.trim()) {
            setAba("gerais");
            mostrarErro("Informe o nome do contato.");
            return;
        }
        try {
            const repetido = await mensagemDocumentoRepetido(pronto, id);
            if (repetido) {
                setAba("gerais");
                mostrarErro(repetido);
                return;
            }
        } catch {
            /* se a lista não carregar, o servidor ainda recusa o documento repetido */
        }
        setSalvando(true);
        try {
            const salvo = form.id
                ? await atualizarCliente(form.id, pronto)
                : await salvarCliente(pronto);
            navigate(rotaContato(salvo?.id ? salvo : pronto));
        } catch (erro) {
            mostrarErro(motivoErro(erro, "Não foi possível salvar o contato."));
        } finally {
            setSalvando(false);
        }
    }

    function lerArquivo(file) {
        return new Promise((resolve, reject) => {
            const leitor = new FileReader();
            leitor.onload = () => resolve({
                nome: file.name,
                tam: file.size,
                tipo: file.type,
                conteudo: String(leitor.result || "")
            });
            leitor.onerror = () => reject(new Error("leitura"));
            leitor.readAsDataURL(file);
        });
    }

    async function anexarArquivos(lista) {
        const arquivos = [...(lista || [])];
        if (!arquivos.length) {
            return;
        }
        const invalidos = arquivos.filter((file) => !arquivoAceito(file)).map((file) => file.name);
        const grandes = arquivos.filter((file) => arquivoAceito(file) && file.size > LIMITE_ANEXO).map((file) => file.name);
        const aceitos = arquivos.filter((file) => arquivoAceito(file) && file.size <= LIMITE_ANEXO);
        const avisos = [];
        if (invalidos.length) {
            avisos.push(`Formato não aceito: ${invalidos.join(", ")}. Use PDF, JPG, PNG, WEBP ou DOCX.`);
        }
        if (grandes.length) {
            avisos.push(`Cada arquivo pode ter até 3 MB: ${grandes.join(", ")}.`);
        }
        const avisoGrande = avisos.join(" ");
        setAvisoAnexo(avisoGrande);
        if (avisoGrande) {
            mostrarErro(avisoGrande);
        }
        if (!aceitos.length) {
            return;
        }
        try {
            const novos = (await Promise.all(aceitos.map(lerArquivo))).map((arquivo, indice) => ({
                ...arquivo,
                id: `${arquivo.nome}-${arquivo.tam}-${Date.now()}-${indice}`,
                enviadoEm: new Date().toISOString(),
                categoria: categoriaAnexo(arquivo)
            }));
            let estourou = false;
            setForm((atual) => {
                const usado = (atual.anexos || []).reduce((soma, item) => soma + (Number(item.tam) || 0), 0);
                const extras = [];
                let total = usado;
                novos.forEach((item) => {
                    if (total + (Number(item.tam) || 0) > LIMITE_ANEXOS) {
                        return;
                    }
                    total += Number(item.tam) || 0;
                    extras.push(item);
                });
                estourou = extras.length < novos.length;
                return { ...atual, anexos: [...(atual.anexos || []), ...extras] };
            });
            if (estourou) {
                const texto = "O contato já chegou no limite de 8 MB de anexos.";
                setAvisoAnexo(texto);
                mostrarErro(texto);
            }
        } catch {
            setAvisoAnexo("Não foi possível ler o arquivo.");
            mostrarErro("Não foi possível ler o arquivo.");
        }
    }

    function removerAnexo(indice) {
        if (visualizando) {
            return;
        }
        setForm((atual) => ({
            ...atual,
            anexos: (atual.anexos || []).filter((_, i) => i !== indice)
        }));
    }

    function baixarAnexo(arquivo) {
        const href = conteudoAnexo(arquivo);
        if (!href) {
            mostrarErro("Este arquivo não tem conteúdo para baixar.");
            return;
        }
        const url = urlVisualAnexo(href, arquivo?.tipo);
        if (!url) {
            mostrarErro("Não foi possível baixar este arquivo.");
            return;
        }
        const link = document.createElement("a");
        link.href = url;
        link.download = arquivo.nome || "anexo";
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (url.startsWith("blob:")) {
            window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        }
    }

    function verAnexo(arquivo) {
        const href = conteudoAnexo(arquivo);
        if (!href) {
            mostrarErro("Este arquivo não tem conteúdo para visualizar.");
            return;
        }
        if (ehImagemAnexo(arquivo)) {
            setAnexoAberto({ nome: arquivo.nome, conteudo: href, revogar: false, tipo: "imagem", arquivo });
            return;
        }
        if (ehPdfAnexo(arquivo)) {
            const url = urlVisualAnexo(href, arquivo?.tipo || "application/pdf");
            if (!url) {
                mostrarErro("Não foi possível abrir este PDF.");
                return;
            }
            setAnexoAberto({
                nome: arquivo.nome,
                conteudo: url,
                revogar: url.startsWith("blob:"),
                tipo: "pdf",
                arquivo
            });
            return;
        }
        setAnexoAberto({ nome: arquivo.nome, conteudo: "", revogar: false, tipo: "arquivo", arquivo });
    }

    function escolherFoto(file) {
        if (!file) {
            return;
        }
        if (!String(file.type || "").startsWith("image/")) {
            setAvisoAnexo("Selecione uma imagem para a foto de perfil.");
            mostrarErro("Selecione uma imagem para a foto de perfil.");
            return;
        }
        const url = URL.createObjectURL(file);
        const imagem = new Image();
        imagem.onload = () => {
            const max = 256;
            const escala = Math.min(1, max / Math.max(imagem.width, imagem.height));
            const tela = document.createElement("canvas");
            tela.width = Math.max(1, Math.round(imagem.width * escala));
            tela.height = Math.max(1, Math.round(imagem.height * escala));
            tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
            setCampo("foto", tela.toDataURL("image/jpeg", 0.85));
            URL.revokeObjectURL(url);
        };
        imagem.onerror = () => {
            URL.revokeObjectURL(url);
            setAvisoAnexo("Não foi possível ler a foto.");
            mostrarErro("Não foi possível ler a foto.");
        };
        imagem.src = url;
    }

    function addPessoa() {
        setForm((atual) => ({
            ...atual,
            pessoasContato: [...(atual.pessoasContato || []), { nome: "", setor: "", email: "", telefone: "", ramal: "" }]
        }));
    }

    function alterarPessoa(indice, chave, valor) {
        const next = [...(form.pessoasContato || [])];
        next[indice] = { ...next[indice], [chave]: valor };
        setCampo("pessoasContato", next);
    }

    function removerPessoa(indice) {
        setCampo("pessoasContato", (form.pessoasContato || []).filter((_, i) => i !== indice));
    }

    function adicionarObservacao() {
        const texto = rascunhoObs.trim().slice(0, 1000);
        if (!texto) {
            return;
        }
        let autor = "";
        try {
            const usuario = JSON.parse(localStorage.getItem("usuario") || "null");
            autor = usuario?.nome || usuario?.usuario || "";
        } catch {
            autor = "";
        }
        setForm((atual) => {
            const gravadas = Array.isArray(atual.historicoObservacoes) ? atual.historicoObservacoes : [];
            const base = gravadas.length
                ? gravadas
                : (atual.observacoes ? [{ id: "legado", texto: atual.observacoes, criadoEm: atual.dataCadastro || "", autor: "" }] : []);
            const historico = [{ id: String(Date.now()), texto, criadoEm: new Date().toISOString(), autor }, ...base];
            return {
                ...atual,
                historicoObservacoes: historico,
                observacoes: historico.map((item) => item.texto).join("\n\n")
            };
        });
        setRascunhoObs("");
    }

    function removerObservacao(idItem) {
        setForm((atual) => {
            const origem = (atual.historicoObservacoes || []).length
                ? atual.historicoObservacoes
                : (atual.observacoes ? [{ id: "legado", texto: atual.observacoes, criadoEm: atual.dataCadastro || "", autor: "" }] : []);
            const historico = origem.filter((item) => item.id !== idItem);
            return {
                ...atual,
                historicoObservacoes: historico,
                observacoes: historico.map((item) => item.texto).join("\n\n")
            };
        });
    }

    const tipoPessoa = normalizarTipoPessoa(form.tipoPessoa) || "PF";
    const ehEstrangeiro = documentoEstrangeiro(tipoPessoa);
    const digitosDoc = String(form.cpfCnpj || "").replace(/\D/g, "");
    const fisicaPeloDocumento = !ehEstrangeiro && digitosDoc.length > 0 && digitosDoc.length <= 11;
    const juridicaPeloDocumento = !ehEstrangeiro && digitosDoc.length > 11;
    const ehFisica = juridicaPeloDocumento ? false : fisicaPeloDocumento ? true : ehPessoaFisica(tipoPessoa);
    const ehCnpj = fisicaPeloDocumento ? false : juridicaPeloDocumento ? true : usaCnpj(tipoPessoa);

    async function completarCep(mascarado, cobranca) {
        const ticket = ++cepTicket.current;
        const chave = cobranca ? "cepCobranca" : "cep";
        setBuscandoCep(chave);
        setAvisoCep({ campo: "", texto: "" });
        try {
            const dados = await buscarCep(mascarado);
            if (ticket !== cepTicket.current) {
                return;
            }
            if (!dados) {
                const incompleto = String(mascarado || "").replace(/\D/g, "").length !== 8;
                const textoCep = incompleto ? "Informe os 8 dígitos do CEP." : "CEP não encontrado.";
                setAvisoCep({ campo: chave, texto: textoCep });
                mostrarErro(textoCep);
                return;
            }
            setForm((atual) => {
                const next = { ...atual, [chave]: dados.cep || mascarado };
                if (dados.endereco) {
                    next[cobranca ? "enderecoCobranca" : "endereco"] = dados.endereco;
                }
                if (dados.bairro) {
                    next[cobranca ? "bairroCobranca" : "bairro"] = dados.bairro;
                }
                if (dados.municipio) {
                    next[cobranca ? "municipioCobranca" : "municipio"] = dados.municipio;
                }
                if (dados.uf) {
                    next[cobranca ? "ufCobranca" : "uf"] = dados.uf;
                }
                if (dados.complemento) {
                    next[cobranca ? "complementoCobranca" : "complemento"] = dados.complemento;
                }
                if (!cobranca && next.ie) {
                    next.ie = formatarIe(next.ie, next.uf);
                }
                return next;
            });
        } catch {
            if (ticket === cepTicket.current) {
                setAvisoCep({ campo: chave, texto: "Não foi possível consultar o CEP." });
                mostrarErro("Não foi possível consultar o CEP.");
            }
        } finally {
            if (ticket === cepTicket.current) {
                setBuscandoCep("");
            }
        }
    }

    function aoCep(valor, cobranca) {
        const mascarado = formatarCep(valor);
        setCampo(cobranca ? "cepCobranca" : "cep", mascarado);
        if (mascarado.replace(/\D/g, "").length === 8) {
            completarCep(mascarado, cobranca);
        }
    }

    async function consultarReceita(documento) {
        const doc = documento ?? form.cpfCnpj;
        const ticket = ++docTicket.current;
        setConsultandoCnpj(true);
        setAvisoCnpj("");
        try {
            if (ehFisica) {
                const dados = await consultarCpfReceita(doc);
                if (ticket !== docTicket.current) {
                    return;
                }
                if (!dados || !dados.valido) {
                    setAvisoCnpj("CPF inválido.");
                    mostrarErro("CPF inválido.");
                    return;
                }
                if (dados.ufs.length === 1) {
                    setForm((atual) => (atual.uf ? atual : { ...atual, uf: dados.ufs[0] }));
                }
                const regiao = dados.ufs.length ? ` Região fiscal: ${dados.ufs.join(" ou ")}.` : "";
                setAvisoCnpj(`CPF válido.${regiao} Preencha o nome e o endereço.`);
                return;
            }
            const dados = await consultarCnpjReceita(doc);
            if (ticket !== docTicket.current) {
                return;
            }
            if (!dados) {
                setAvisoCnpj("CNPJ não encontrado na Receita Federal.");
                mostrarErro("CNPJ não encontrado na Receita Federal.");
                return;
            }
            setForm((atual) => ({
                ...atual,
                cpfCnpj: dados.cpfCnpj || atual.cpfCnpj,
                nome: dados.nome || atual.nome,
                fantasia: dados.fantasia || atual.fantasia,
                cep: dados.cep || atual.cep,
                endereco: dados.endereco || atual.endereco,
                numero: dados.numero || atual.numero,
                complemento: dados.complemento || atual.complemento,
                bairro: dados.bairro || atual.bairro,
                municipio: dados.municipio || atual.municipio,
                uf: dados.uf || atual.uf,
                telefone: atual.telefone || dados.telefone || "",
                ie: atual.ie ? formatarIe(atual.ie, dados.uf || atual.uf) : atual.ie
            }));
            setAvisoCnpj("Dados preenchidos com a consulta à Receita Federal.");
        } catch (erro) {
            if (ticket !== docTicket.current) {
                return;
            }
            const textoCnpj = motivoErro(erro, "Não foi possível consultar a Receita Federal.");
            setAvisoCnpj(textoCnpj);
            mostrarErro(textoCnpj);
        } finally {
            if (ticket === docTicket.current) {
                setConsultandoCnpj(false);
            }
        }
    }
    const sugestaoFiscal = sugerirNatureza(form, naturezas);
    const novo = !id;
    const titulo = novo ? "Novo Contato" : (form.nome || "Contato");
    const cidadesOpcoes = form.municipio && !cidades.includes(form.municipio)
        ? [form.municipio, ...cidades]
        : cidades;

    return (
        <div ref={paginaRef} className={`ctt-page ctt-form-page nct${visualizando ? " is-view" : ""}`}>
            {erroPopup ? (
                <div className="nct-erro" role="alert">
                    <div>
                        <strong>Erro</strong>
                        <p>{erroPopup}</p>
                    </div>
                    <button type="button" onClick={() => setErroPopup("")} aria-label="Fechar aviso">
                        <X size={16} />
                    </button>
                </div>
            ) : null}
            {ultimasAbertas && id ? (
                <PainelUltimasVendas
                    contatoId={id}
                    nome={form.nome}
                    onFechar={() => setUltimasAbertas(false)}
                />
            ) : null}
            <div className="nct-topo">
                <div className="nct-topo-esq">
                    <button type="button" className="nct-voltar" onClick={() => navigate("/contatos#/")}>
                        <ChevronLeft size={16} />
                        Voltar
                    </button>
                    <nav className="nct-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>Início</Link>
                        <ChevronRight size={14} />
                        <span>Cadastros</span>
                        <ChevronRight size={14} />
                        <Link to="/contatos#/">Clientes e Fornecedores</Link>
                        <ChevronRight size={14} />
                        <span className="is-current">{novo ? "Novo contato" : titulo}</span>
                    </nav>
                </div>
                {id ? (
                    <nav className="nct-acoes" aria-label="Ações do contato">
                        <button type="button" className="nct-acao" onClick={() => setUltimasAbertas(true)}>
                            <Info size={15} /> últimas vendas
                        </button>
                        <Link to={`/notas_fiscais?contato=${id}#list`}><FileText size={15} /> nota fiscal</Link>
                        <Link to={`${ROTAS.PEDIDO_VENDA}?contato=${id}&novo=1#add`}><ShoppingCart size={15} /> pedido</Link>
                        <Link to={`${ROTAS.ORCAMENTOS}?contatoNome=${encodeURIComponent(form.nome || "")}`}><Briefcase size={15} /> proposta</Link>
                        <Link to={`${ROTAS.CRM}?contato=${id}`}><UserPlus size={15} /> CRM</Link>
                        <button type="button" className="nct-editar" onClick={() => navigate(rotaContatoEditar(form))}>
                            <Pencil size={15} />
                            editar
                        </button>
                        <div className="nct-mais">
                            <button type="button" className="nct-mais-btn" aria-expanded={maisAberto} onClick={() => setMaisAberto((aberto) => !aberto)}>
                                mais ações
                                <ChevronDown size={15} />
                            </button>
                            {maisAberto ? (
                                <div className="nct-mais-menu" role="menu">
                                    <div className="nct-mais-grupo">
                                        <Link to={`${ROTAS.CRM}?contato=${id}`} onClick={() => setMaisAberto(false)}><UserPlus size={16} /> incluir assunto no CRM</Link>
                                        <Link to={`${ROTAS.ORCAMENTOS}?contatoNome=${encodeURIComponent(form.nome || "")}`} onClick={() => setMaisAberto(false)}><Briefcase size={16} /> fazer uma proposta</Link>
                                        <Link to={`${ROTAS.PEDIDO_VENDA}?contato=${id}&novo=1#add`} onClick={() => setMaisAberto(false)}><Mail size={16} /> criar um pedido de venda</Link>
                                        <Link to={`/notas_fiscais?contato=${id}#list`} onClick={() => setMaisAberto(false)}><FileText size={16} /> cadastrar uma nota fiscal</Link>
                                        <Link to={`${ROTAS.CONTAS_RECEBER}?contato=${id}`} onClick={() => setMaisAberto(false)}><History size={16} /> histórico de cashback</Link>
                                    </div>
                                    <div className="nct-mais-grupo">
                                        <Link to={rotaTornarVendedor(form)} onClick={() => setMaisAberto(false)}><UserRound size={16} /> tornar vendedor</Link>
                                        <Link to={rotaTornarTecnico(form)} onClick={() => setMaisAberto(false)}><Users size={16} /> tornar técnico</Link>
                                        <Link to={`/contatos?vincular=${encodeURIComponent(form.tinyId || id)}#/`} onClick={() => setMaisAberto(false)}><Link2 size={16} /> vincular a outro registro</Link>
                                        <button type="button" onClick={() => { setMaisAberto(false); if (!imprimirFichaCadastral(form)) mostrarErro("O navegador bloqueou a janela de impressão."); }}><Printer size={16} /> imprimir ficha cadastral</button>
                                        <button type="button" onClick={() => { setMaisAberto(false); navigate(`/contatos?envio=${id}#/`); }}><Share2 size={16} /> enviar cadastro para outras empresas</button>
                                    </div>
                                    <div className="nct-mais-grupo">
                                        <button type="button" onClick={() => { setMaisAberto(false); setUltimasAbertas(true); }}><Info size={16} /> consultar últimas vendas</button>
                                        <Link to={`${ROTAS.NOTAS_ENTRADA}?contato=${id}`} onClick={() => setMaisAberto(false)}><Info size={16} /> consultar últimas compras</Link>
                                        <Link to={`${ROTAS.ORDEM_SERVICO}?contato=${id}`} onClick={() => setMaisAberto(false)}><Info size={16} /> consultar últimos serviços</Link>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    </nav>
                ) : null}
            </div>

            <header className="nct-head">
                <div className="nct-title">
                    <button type="button" className="nct-avatar" onClick={() => { if (!visualizando) fotoRef.current?.click(); }} aria-label="Foto de perfil">
                        {form.foto ? <img src={form.foto} alt="" /> : <UserRound size={22} />}
                        {visualizando ? null : <span className="nct-plus"><Plus size={12} /></span>}
                    </button>
                    <input
                        ref={fotoRef}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                            escolherFoto(e.target.files?.[0]);
                            e.target.value = "";
                        }}
                    />
                    <div>
                        <h2>{titulo}</h2>
                        <p>
                            {visualizando
                                ? "Somente visualização."
                                : novo
                                    ? "Adicione um novo contato para cliente, fornecedor ou parceiro comercial da sua loja."
                                    : "Atualize os dados deste contato."}
                        </p>
                    </div>
                </div>
            </header>

            <div className="nct-tabs" role="tablist">
                {ABAS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={aba === item.id}
                        className={aba === item.id ? "is-active" : ""}
                        onClick={() => setAba(item.id)}
                    >
                        <item.Icon size={16} />
                        {item.nome}
                        {item.id === "anexos" && (form.anexos || []).length ? (
                            <em className="nct-aba-qtd">{form.anexos.length}</em>
                        ) : null}
                    </button>
                ))}
            </div>

            {aba === "gerais" ? (
                <>
                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><UserRound size={18} /></span>
                            <div>
                                <h3>Dados principais</h3>
                                <p>Informações básicas do contato.</p>
                            </div>
                        </header>
                        <div className="ctt-grid">
                            <label className="span-5">
                                <span>Nome <em>*</em></span>
                                <input value={form.nome} onChange={(e) => aoNome("nome", e)} onBlur={(e) => setCampo("nome", capitalizarNome(e.target.value))} placeholder="Nome ou razão social do contato" />
                            </label>
                            <label className="span-5">
                                Fantasia
                                <input value={form.fantasia} onChange={(e) => aoNome("fantasia", e)} onBlur={(e) => setCampo("fantasia", capitalizarNome(e.target.value))} placeholder="Nome fantasia (opcional)" />
                            </label>
                            <label className="span-2">
                                Código
                                <input value={form.id ? String(form.id) : ""} readOnly disabled placeholder="Automático" title="Sequência automática. Este código não pode ser alterado." />
                                <small>Sequencial e inalterável</small>
                            </label>
                            <label className="span-3">
                                Tipo de pessoa
                                <select value={tipoPessoa} onChange={(e) => { setCampo("tipoPessoa", e.target.value); setAvisoCnpj(""); }}>
                                    {TIPOS_PESSOA.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                                </select>
                            </label>
                            <label className="span-3">
                                <span>{ehEstrangeiro ? "Documento" : ehFisica ? "CPF" : "CNPJ"} {ehEstrangeiro ? null : <em>*</em>}</span>
                                <span className="nct-campo-acao">
                                    <input
                                        value={form.cpfCnpj}
                                        onChange={(e) => {
                                            const valor = ehEstrangeiro
                                                ? e.target.value
                                                : ehCnpj
                                                    ? formatarCnpj(e.target.value)
                                                    : formatarCpf(e.target.value);
                                            setCampo("cpfCnpj", valor);
                                            setAvisoCnpj("");
                                            const digitos = valor.replace(/\D/g, "");
                                            if (ehFisica && digitos.length === 11) {
                                                consultarReceita(valor);
                                            }
                                        }}
                                        placeholder={ehEstrangeiro ? "Documento" : ehFisica ? "000.000.000-00" : "00.000.000/0000-00"}
                                    />
                                    {ehEstrangeiro ? null : (
                                        <button type="button" className="nct-consulta" onClick={() => consultarReceita()} disabled={consultandoCnpj}>
                                            {consultandoCnpj ? "Consultando..." : "Receita Federal"}
                                        </button>
                                    )}
                                </span>
                                {avisoCnpj ? <small>{avisoCnpj}</small> : null}
                            </label>
                            <label className="span-3">
                                {ehFisica ? "RG" : "Inscrição Estadual"}
                                <input
                                    value={ehFisica ? form.rg : form.ie}
                                    onChange={(e) => setCampo(ehFisica ? "rg" : "ie", ehFisica ? e.target.value : formatarIe(e.target.value, form.uf))}
                                    placeholder={ehFisica ? "Digite o RG" : "Digite a inscrição estadual (opcional)"}
                                />
                            </label>
                            <label className="span-3">
                                Contribuinte
                                <select value={form.contribuinte} onChange={(e) => setCampo("contribuinte", e.target.value)}>
                                    {CONTRIBUINTES.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                                </select>
                            </label>
                            {ehFisica ? null : (
                                <label className="span-4">
                                    Inscrição Municipal
                                    <input value={form.inscricaoMunicipal || ""} onChange={(e) => setCampo("inscricaoMunicipal", formatarIm(e.target.value))} placeholder="Digite a inscrição municipal (opcional)" />
                                </label>
                            )}
                        </div>
                    </section>

                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><Percent size={18} /></span>
                            <div>
                                <h3>Fiscal — natureza de operação</h3>
                                <p>Defina a natureza e as informações fiscais utilizadas na venda.</p>
                            </div>
                        </header>
                        <div className="ctt-grid">
                            <label className="span-3">
                                Consumidor final
                                <select
                                    value={form.consumidorFinal ? "1" : "0"}
                                    onChange={(e) => setCampo("consumidorFinal", e.target.value === "1")}
                                >
                                    <option value="1">Sim</option>
                                    <option value="0">Não</option>
                                </select>
                            </label>
                            <label className="span-3">
                                Finalidade
                                <select value={form.finalidade} onChange={(e) => setCampo("finalidade", e.target.value)}>
                                    {FINALIDADES.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                                </select>
                            </label>
                            <label className="span-3">
                                Regime tributário
                                <select value={form.regimeTributario} onChange={(e) => setCampo("regimeTributario", e.target.value)}>
                                    {REGIMES_TRIBUTARIOS.map((t) => <option key={t.id || "nao"} value={t.id}>{t.nome}</option>)}
                                </select>
                            </label>
                            <label className="span-3">
                                Natureza padrão
                                <select value={form.naturezaOperacaoId || ""} onChange={(e) => setCampo("naturezaOperacaoId", e.target.value)}>
                                    <option value="">Automática (pelas características)</option>
                                    {naturezas.map((n) => (
                                        <option key={n.id || n.codigo} value={n.id}>{n.nome} ({n.cfopInterno}/{n.cfopInterestadual})</option>
                                    ))}
                                </select>
                            </label>
                            <p className="span-12 nct-hint">
                                {sugestaoFiscal.origem === "CADASTRO" ? "Cadastro: " : "Automática: "}
                                {rotuloNatureza(sugestaoFiscal)}
                                {sugestaoFiscal.motivo ? ` — ${sugestaoFiscal.motivo}` : ""}
                            </p>
                        </div>
                    </section>

                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><Tag size={18} /></span>
                            <div>
                                <h3>Tipo de contato</h3>
                                <p>Selecione os tipos de contato deste registro. É possível adicionar mais de um.</p>
                            </div>
                        </header>
                        <div className="nct-tipos-row">
                            <div className="ctt-tipos nct-tipos">
                                <button type="button" className="nct-select" onClick={() => setTiposAbertos((v) => !v)}>
                                    <span>{(form.tipos || []).length ? `${form.tipos.length} selecionada(s)` : "Selecione os tipos de contato"}</span>
                                    <ChevronDown size={16} />
                                </button>
                                {tiposAbertos ? (
                                    <div className="ctt-menu ctt-tipos-menu nct-tipos-menu">
                                        {TIPOS.map((t) => (
                                            <label key={t.id} className={(form.tipos || []).includes(t.id) ? "is-sel" : ""}>
                                                <input type="checkbox" checked={(form.tipos || []).includes(t.id)} onChange={() => toggleTipo(t.id)} />
                                                {rotuloTipoCapital(t.id)}
                                            </label>
                                        ))}
                                        {(form.tipos || []).filter((id) => !TIPOS.some((t) => t.id === id)).map((id) => (
                                            <label key={id} className="is-sel">
                                                <input type="checkbox" checked onChange={() => toggleTipo(id)} />
                                                {rotuloTipoCapital(id)}
                                            </label>
                                        ))}
                                        {criandoTipo ? (
                                            <label className="nct-novo-tipo">
                                                Novo tipo
                                                <input
                                                    value={nomeTipo}
                                                    autoFocus
                                                    placeholder="Nome do tipo"
                                                    onChange={(e) => setNomeTipo(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter") {
                                                            e.preventDefault();
                                                            confirmarTipo();
                                                        }
                                                    }}
                                                />
                                            </label>
                                        ) : (
                                            <button type="button" className="ctt-link" onClick={() => setCriandoTipo(true)}>+ Criar novo tipo de contato</button>
                                        )}
                                    </div>
                                ) : null}
                            </div>
                            <div className="ctt-tags">
                                {(form.tipos || []).map((t) => (
                                    <span key={t}>
                                        {rotuloTipoCapital(t)}
                                        <button type="button" onClick={() => toggleTipo(t)} aria-label={`Remover ${rotuloTipoCapital(t)}`}><X size={12} /></button>
                                    </span>
                                ))}
                            </div>
                        </div>
                    </section>

                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico nct-ico-pin"><MapPin size={18} /></span>
                            <div>
                                <h3>Endereço</h3>
                            </div>
                            <label className="nct-switch">
                                <span>Possui endereço de cobrança diferente do endereço principal?</span>
                                <input type="checkbox" checked={cobrancaDif} onChange={(e) => setCobrancaDif(e.target.checked)} />
                                <i />
                            </label>
                        </header>
                        <div className="ctt-grid">
                            <label className="span-3">
                                CEP
                                <span className="nct-cep">
                                    <input value={form.cep} onChange={(e) => aoCep(e.target.value, false)} placeholder="00000-000" />
                                    <button
                                        type="button"
                                        className="nct-lupa"
                                        aria-label="Buscar CEP"
                                        disabled={buscandoCep === "cep"}
                                        onClick={() => completarCep(form.cep, false)}
                                    >
                                        <Search size={16} />
                                    </button>
                                </span>
                                {buscandoCep === "cep" ? <small>Buscando endereço...</small> : null}
                                {avisoCep.campo === "cep" ? <small>{avisoCep.texto}</small> : null}
                            </label>
                            <label className="span-6">
                                Município
                                <select
                                    value={form.municipio}
                                    disabled={!form.uf}
                                    onChange={(e) => setCampo("municipio", e.target.value)}
                                >
                                    <option value="">{form.uf ? "Selecione o município" : "Selecione a UF"}</option>
                                    {cidadesOpcoes.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
                                </select>
                            </label>
                            <label className="span-3">
                                UF
                                <select
                                    value={form.uf}
                                    onChange={(e) => {
                                        setCampo("uf", e.target.value);
                                        setCampo("municipio", "");
                                    }}
                                >
                                    <option value="">{visualizando ? "—" : "Selecione"}</option>
                                    {ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                                </select>
                            </label>
                            <label className="span-6">
                                Endereço
                                <input value={form.endereco} onChange={(e) => setCampo("endereco", e.target.value)} placeholder="Digite o endereço" />
                            </label>
                            <label className="span-2">
                                Número
                                <input value={form.numero} onChange={(e) => setCampo("numero", e.target.value)} placeholder="Nº" />
                            </label>
                            <label className="span-4">
                                Complemento
                                <input value={form.complemento} onChange={(e) => setCampo("complemento", e.target.value)} placeholder="Complemento (opcional)" />
                            </label>
                            <label className="span-6">
                                Bairro
                                <input value={form.bairro} onChange={(e) => setCampo("bairro", e.target.value)} placeholder="Digite o bairro" />
                            </label>
                            {cobrancaDif ? (
                                <>
                                    <h4 className="span-12 nct-end-titulo">Endereço de cobrança</h4>
                                    <label className="span-3">
                                        CEP
                                        <span className="nct-cep">
                                            <input value={form.cepCobranca || ""} onChange={(e) => aoCep(e.target.value, true)} placeholder="00000-000" />
                                            <button
                                                type="button"
                                                className="nct-lupa"
                                                aria-label="Buscar CEP de cobrança"
                                                disabled={buscandoCep === "cepCobranca"}
                                                onClick={() => completarCep(form.cepCobranca, true)}
                                            >
                                                <Search size={16} />
                                            </button>
                                        </span>
                                        {buscandoCep === "cepCobranca" ? <small>Buscando endereço...</small> : null}
                                        {avisoCep.campo === "cepCobranca" ? <small>{avisoCep.texto}</small> : null}
                                    </label>
                                    <label className="span-6">
                                        Município
                                        <select
                                            value={form.municipioCobranca || ""}
                                            disabled={!form.ufCobranca}
                                            onChange={(e) => setCampo("municipioCobranca", e.target.value)}
                                        >
                                            <option value="">{form.ufCobranca ? "Selecione o município" : "Selecione a UF"}</option>
                                            {(form.municipioCobranca && !cidadesCobranca.includes(form.municipioCobranca)
                                                ? [form.municipioCobranca, ...cidadesCobranca]
                                                : cidadesCobranca
                                            ).map((nome) => <option key={nome} value={nome}>{nome}</option>)}
                                        </select>
                                    </label>
                                    <label className="span-3">
                                        UF
                                        <select
                                            value={form.ufCobranca || ""}
                                            onChange={(e) => {
                                                setCampo("ufCobranca", e.target.value);
                                                setCampo("municipioCobranca", "");
                                            }}
                                        >
                                            <option value="">{visualizando ? "—" : "Selecione"}</option>
                                            {ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                                        </select>
                                    </label>
                                    <label className="span-6">
                                        Endereço
                                        <input value={form.enderecoCobranca || ""} onChange={(e) => setCampo("enderecoCobranca", e.target.value)} placeholder="Digite o endereço" />
                                    </label>
                                    <label className="span-2">
                                        Número
                                        <input value={form.numeroCobranca || ""} onChange={(e) => setCampo("numeroCobranca", e.target.value)} placeholder="Nº" />
                                    </label>
                                    <label className="span-4">
                                        Complemento
                                        <input value={form.complementoCobranca || ""} onChange={(e) => setCampo("complementoCobranca", e.target.value)} placeholder="Complemento (opcional)" />
                                    </label>
                                    <label className="span-6">
                                        Bairro
                                        <input value={form.bairroCobranca || ""} onChange={(e) => setCampo("bairroCobranca", e.target.value)} placeholder="Digite o bairro" />
                                    </label>
                                </>
                            ) : null}
                        </div>
                    </section>

                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico nct-ico-phone"><Phone size={18} /></span>
                            <div>
                                <h3>Contato</h3>
                            </div>
                        </header>
                        <div className="ctt-grid">
                            <label className="span-4">
                                Telefone
                                <input value={form.telefone} onChange={(e) => setCampo("telefone", e.target.value)} placeholder="(00) 0000-0000" />
                            </label>
                            <label className="span-4">
                                Telefone adicional
                                <input value={form.telefone2} onChange={(e) => setCampo("telefone2", e.target.value)} placeholder="(00) 0000-0000" />
                            </label>
                            <label className="span-4">
                                Celular
                                <input value={form.celular} onChange={(e) => setCampo("celular", e.target.value)} placeholder="(00) 00000-0000" />
                            </label>
                            <label className="span-4">
                                Website
                                <input value={form.website} onChange={(e) => setCampo("website", e.target.value)} placeholder="https://site/" />
                            </label>
                            <label className="span-4">
                                E-mail
                                <input value={form.email} onChange={(e) => setCampo("email", e.target.value)} placeholder="email@exemplo.com" />
                            </label>
                            <label className="span-4">
                                E-mail para envio de NFe
                                <input value={form.emailNfe} onChange={(e) => setCampo("emailNfe", e.target.value)} placeholder="email@exemplo.com" />
                            </label>
                            <label className="span-12">
                                Observações do contato
                                <textarea rows={3} value={form.observacoes} onChange={(e) => setCampo("observacoes", e.target.value)} placeholder="Observações do contato" />
                            </label>
                        </div>
                    </section>

                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><Users size={18} /></span>
                            <div>
                                <h3>Pessoas de contato</h3>
                                <p>Cadastre as pessoas de contato associadas a este cliente/fornecedor.</p>
                            </div>
                            <button type="button" className="nct-add" onClick={addPessoa}>
                                <Plus size={14} />
                                Adicionar contato
                            </button>
                        </header>
                        {(form.pessoasContato || []).length ? (
                            <div className="nct-pessoas">
                                <div className="nct-pessoas-cab">
                                    <span>Nome</span>
                                    <span>Setor</span>
                                    <span>Email</span>
                                    <span>Telefone</span>
                                    <span>Ramal</span>
                                    <span />
                                </div>
                                {(form.pessoasContato || []).map((p, i) => (
                                    <div className="nct-pessoas-linha" key={i}>
                                        <input
                                            value={p.nome || ""}
                                            placeholder="Nome"
                                            aria-label="Nome"
                                            onChange={(e) => alterarPessoa(i, "nome", e.target.value)}
                                        />
                                        <input
                                            value={p.setor || ""}
                                            placeholder="Setor"
                                            aria-label="Setor"
                                            onChange={(e) => alterarPessoa(i, "setor", e.target.value)}
                                        />
                                        <input
                                            type="email"
                                            value={p.email || ""}
                                            placeholder="Email"
                                            aria-label="Email"
                                            onChange={(e) => alterarPessoa(i, "email", e.target.value)}
                                        />
                                        <input
                                            value={p.telefone || ""}
                                            placeholder="Telefone"
                                            aria-label="Telefone"
                                            inputMode="tel"
                                            onChange={(e) => alterarPessoa(i, "telefone", e.target.value)}
                                        />
                                        <input
                                            value={p.ramal || ""}
                                            placeholder="Ramal"
                                            aria-label="Ramal"
                                            onChange={(e) => alterarPessoa(i, "ramal", e.target.value)}
                                        />
                                        <button type="button" className="nct-pessoa-remover" onClick={() => removerPessoa(i)} aria-label="Remover pessoa de contato">
                                            <X size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : null}
                        <p className="nct-pessoas-dica">
                            <span className="nct-pessoas-dica-ico"><Info size={14} /></span>
                            <span><strong>Dica:</strong> Ao clicar em “+ Adicionar contato”, uma nova linha será incluída para o cadastro de outra pessoa de contato.</span>
                        </p>
                    </section>
                </>
            ) : null}

            {aba === "comp" && ehFisica ? (
                <>
                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><UserRound size={18} /></span>
                            <div>
                                <h3>Informações pessoais e fiscais</h3>
                                <p>Dados adicionais para identificação e tributação.</p>
                            </div>
                        </header>
                        <div className="ctt-grid">
                            <label className="span-4">
                                Estado Civil
                                <select value={form.estadoCivil || ""} onChange={(e) => setCampo("estadoCivil", e.target.value)}>
                                    <option value="">{visualizando ? "—" : "Selecione"}</option>
                                    <option>Solteiro(a)</option>
                                    <option>Casado(a)</option>
                                    <option>Divorciado(a)</option>
                                    <option>Viúvo(a)</option>
                                    <option>União estável</option>
                                    {form.estadoCivil && !["Solteiro(a)", "Casado(a)", "Divorciado(a)", "Viúvo(a)", "União estável"].includes(form.estadoCivil) ? (
                                        <option>{form.estadoCivil}</option>
                                    ) : null}
                                </select>
                            </label>
                            <label className="span-4">
                                Profissão
                                <input value={form.profissao || ""} onChange={(e) => setCampo("profissao", e.target.value)} placeholder="Digite a profissão" />
                            </label>
                            <label className="span-4">
                                Sexo
                                <select value={form.sexo || ""} onChange={(e) => setCampo("sexo", e.target.value)}>
                                    <option value="">{visualizando ? "—" : "Selecione"}</option>
                                    <option>Feminino</option>
                                    <option>Masculino</option>
                                    <option>Outro</option>
                                </select>
                            </label>
                            <label className="span-3">
                                Data de nascimento
                                <input type="date" value={form.nascimento || ""} onChange={(e) => setCampo("nascimento", e.target.value)} />
                            </label>
                            <label className="span-3">
                                Naturalidade
                                <input value={form.naturalidade || ""} onChange={(e) => setCampo("naturalidade", e.target.value)} placeholder="Digite a naturalidade" />
                            </label>
                            <label className="span-3">
                                Nome do pai
                                <input value={form.nomePai || ""} onChange={(e) => aoNome("nomePai", e)} onBlur={(e) => setCampo("nomePai", capitalizarNome(e.target.value))} placeholder="Digite o nome do pai" />
                            </label>
                            <label className="span-3">
                                CPF do pai
                                <input value={form.cpfPai || ""} onChange={(e) => setCampo("cpfPai", formatarCpf(e.target.value))} placeholder="000.000.000-00" />
                            </label>
                            <label className="span-6">
                                Nome da mãe
                                <input value={form.nomeMae || ""} onChange={(e) => aoNome("nomeMae", e)} onBlur={(e) => setCampo("nomeMae", capitalizarNome(e.target.value))} placeholder="Digite o nome da mãe" />
                            </label>
                            <label className="span-6">
                                CPF da mãe
                                <input value={form.cpfMae || ""} onChange={(e) => setCampo("cpfMae", formatarCpf(e.target.value))} placeholder="000.000.000-00" />
                            </label>
                        </div>
                    </section>
                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><ShoppingCart size={18} /></span>
                            <div>
                                <h3>Informações de relacionamento</h3>
                                <p>Dados comerciais e de gestão do relacionamento.</p>
                            </div>
                        </header>
                        <div className="ctt-grid">
                            <label className="span-3">
                                Status no CRM
                                <SeletorStatusCrm leitura={visualizando} value={form.statusCrm} onChange={(valor) => setCampo("statusCrm", valor)} />
                                <small>Estágio deste contato no relacionamento: lead, prospect, cliente ou inativo.</small>
                            </label>
                            <label className="span-3">
                                Vendedor
                                <select
                                    value={form.vendedorId ? String(form.vendedorId) : ""}
                                    onChange={(e) => {
                                        const vend = vendedores.find((v) => String(v.id) === e.target.value);
                                        setForm((atual) => ({
                                            ...atual,
                                            vendedorId: vend ? vend.id : "",
                                            vendedor: vend ? vend.nome : ""
                                        }));
                                    }}
                                >
                                    <option value="">{visualizando ? "—" : "Selecione"}</option>
                                    {form.vendedor && !vendedores.some((v) => String(v.id) === String(form.vendedorId)) ? (
                                        <option value={form.vendedorId || form.vendedor}>{form.vendedor}</option>
                                    ) : null}
                                    {vendedores.map((v) => (
                                        <option key={v.id} value={v.id}>{v.nome}</option>
                                    ))}
                                </select>
                                <small>Vendedor padrão para este cliente</small>
                            </label>
                            <label className="span-3">
                                Condição de pagamento
                                <SeletorLista
                                    leitura={visualizando}
                                    value={form.condicaoPagamento || ""}
                                    onChange={(valor) => setCampo("condicaoPagamento", valor)}
                                    opcoes={CONDICOES_PAGAMENTO}
                                />
                                <small>Forma padrão deste contato, a mesma do PDV.</small>
                            </label>
                            <div className="span-3 nct-campo">
                                <span>Condição de compra</span>
                                <SeletorCondicaoCompra
                                    leitura={visualizando}
                                    value={form.condicaoCompra || ""}
                                    onChange={(valor) => setCampo("condicaoCompra", valor)}
                                />
                                <small>
                                    Forma favorita e parcelas, pelas compras na ficha.
                                    {visualizando ? null : (
                                        <button type="button" className="nct-compra-atualizar" onClick={preencherCondicaoCompra}>atualizar</button>
                                    )}
                                </small>
                            </div>
                            <label className="span-3">
                                Dia do pagamento
                                <select value={form.diaPagamento || ""} onChange={(e) => setCampo("diaPagamento", e.target.value)}>
                                    <option value="">{visualizando ? "—" : "Selecione"}</option>
                                    {DIAS_PAGAMENTO.map((dia) => (
                                        <option key={dia.id} value={dia.id}>{dia.nome}</option>
                                    ))}
                                </select>
                                <small>Dia do mês em que o cliente costuma pagar</small>
                            </label>
                        </div>
                    </section>
                    <div className="nct-comp-rodape">
                        <section className="nct-card">
                            <header className="nct-card-head">
                                <span className="nct-ico"><Calendar size={18} /></span>
                                <div>
                                    <h3>Datas importantes</h3>
                                </div>
                            </header>
                            <div className="ctt-grid">
                                <label className="span-6">
                                    Data de criação
                                    <span className="nct-data">
                                        <input
                                            value={form.dataCadastro
                                                ? new Date(form.dataCadastro).toLocaleString("pt-BR", {
                                                    day: "2-digit",
                                                    month: "2-digit",
                                                    year: "numeric",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                    second: "2-digit"
                                                })
                                                : ""}
                                            disabled
                                        />
                                        <Calendar size={14} />
                                    </span>
                                </label>
                                <label className="span-6">
                                    Última atualização
                                    <span className="nct-data">
                                        <input value={textoUltimaAtualizacao(ultimaAtualizacao)} disabled />
                                        <Calendar size={14} />
                                    </span>
                                    <small>
                                        {id
                                            ? (ultimaAtualizacao?.usuarioNome || ultimaAtualizacao?.usuarioLogin || "Sem registro de quem alterou")
                                            : "Disponível após salvar"}
                                    </small>
                                </label>
                            </div>
                        </section>
                        <section className="nct-card">
                            <header className="nct-card-head">
                                <span className="nct-ico"><Tag size={18} /></span>
                                <div>
                                    <h3>Informações comerciais</h3>
                                </div>
                            </header>
                            <label>
                                Lista de preço
                                <select value={form.listaPreco} onChange={(e) => setCampo("listaPreco", e.target.value)}>
                                    <option value="">{visualizando ? "—" : "Selecione"}</option>
                                    {LISTAS_PRECO_CONTATO.map((lista) => <option key={lista.id} value={lista.id}>{lista.nome}</option>)}
                                </select>
                                <small>Lista de preços padrão para este cliente</small>
                            </label>
                        </section>
                    </div>
                </>
            ) : null}

            {aba === "comp" && !ehFisica ? (
                <div className="nct-pj">
                    <div className="nct-pj-main">
                        <section className="nct-card">
                            <header className="nct-card-head">
                                <span className="nct-ico"><FileText size={18} /></span>
                                <div>
                                    <h3>Informações fiscais e tributárias</h3>
                                    <p>Dados relacionados ao regime tributário e inscrição.</p>
                                </div>
                            </header>
                            <div className="ctt-grid">
                                <label className="span-6">
                                    <span className="nct-rotulo">
                                        Código do regime tributário
                                        <Info size={14} title="Regime tributário usado na emissão fiscal deste cliente." />
                                    </span>
                                    <select value={form.regimeTributario} onChange={(e) => setCampo("regimeTributario", e.target.value)} title="Regime tributário usado na emissão fiscal deste cliente.">
                                        {REGIMES_TRIBUTARIOS.map((t) => <option key={t.id || "nao"} value={t.id}>{t.nome}</option>)}
                                    </select>
                                </label>
                                <label className="span-6">
                                    <span className="nct-rotulo">
                                        Inscrição Suframa
                                        <Info size={14} title="Inscrição na Suframa, quando o cliente possuir." />
                                    </span>
                                    <input value={form.inscricaoSuframa || ""} onChange={(e) => setCampo("inscricaoSuframa", e.target.value)} title="Inscrição na Suframa, quando o cliente possuir." />
                                </label>
                            </div>
                        </section>
                        <section className="nct-card">
                            <header className="nct-card-head">
                                <span className="nct-ico"><Users size={18} /></span>
                                <div>
                                    <h3>Dados de relacionamento</h3>
                                    <p>Informações de relacionamento comercial deste cliente.</p>
                                </div>
                            </header>
                            <div className="ctt-grid">
                                <label className="span-6">
                                    Data de fundação
                                    <input type="date" value={form.fundacao || ""} onChange={(e) => setCampo("fundacao", e.target.value)} />
                                </label>
                                <label className="span-6">
                                    Status no CRM
                                    <SeletorStatusCrm id="pj-crm" leitura={visualizando} value={form.statusCrm} onChange={(valor) => setCampo("statusCrm", valor)} />
                                    <small>Estágio deste contato no relacionamento: lead, prospect, cliente ou inativo.</small>
                                </label>
                                <label className="span-6">
                                    Vendedor
                                    <select
                                        id="pj-vendedor"
                                        value={form.vendedorId ? String(form.vendedorId) : ""}
                                        onChange={(e) => {
                                            const vend = vendedores.find((v) => String(v.id) === e.target.value);
                                            setForm((atual) => ({
                                                ...atual,
                                                vendedorId: vend ? vend.id : "",
                                                vendedor: vend ? vend.nome : ""
                                            }));
                                        }}
                                    >
                                        <option value="">{visualizando ? "—" : "Selecione"}</option>
                                        {form.vendedor && !vendedores.some((v) => String(v.id) === String(form.vendedorId)) ? (
                                            <option value={form.vendedorId || form.vendedor}>{form.vendedor}</option>
                                        ) : null}
                                        {vendedores.map((v) => (
                                            <option key={v.id} value={v.id}>{v.nome}</option>
                                        ))}
                                    </select>
                                    <small>Vendedor padrão para este cliente</small>
                                </label>
                                <label className="span-6">
                                    Condição de pagamento
                                    <SeletorLista
                                        id="pj-condicao"
                                        leitura={visualizando}
                                        value={form.condicaoPagamento || ""}
                                        onChange={(valor) => setCampo("condicaoPagamento", valor)}
                                        opcoes={CONDICOES_PAGAMENTO}
                                    />
                                    <small>Forma padrão deste contato, a mesma do PDV.</small>
                                </label>
                                <div className="span-6 nct-campo">
                                    <span>Condição de compra</span>
                                    <SeletorCondicaoCompra
                                        id="pj-compra"
                                        leitura={visualizando}
                                        value={form.condicaoCompra || ""}
                                        onChange={(valor) => setCampo("condicaoCompra", valor)}
                                    />
                                    <small>
                                        Forma favorita e parcelas, pelas compras na ficha.
                                        {visualizando ? null : (
                                            <button type="button" className="nct-compra-atualizar" onClick={preencherCondicaoCompra}>atualizar</button>
                                        )}
                                    </small>
                                </div>
                            </div>
                        </section>
                        <section className="nct-card">
                            <header className="nct-card-head">
                                <span className="nct-ico"><Tag size={18} /></span>
                                <div>
                                    <h3>Informações comerciais e controle</h3>
                                    <p>Defina o dia de pagamento, lista de preço e acompanhe as datas do cadastro.</p>
                                </div>
                            </header>
                            <div className="ctt-grid">
                                <label className="span-6">
                                    <span className="nct-rotulo">
                                        Dia do pagamento
                                        <Info size={14} title="Dia do mês em que o cliente costuma pagar." />
                                    </span>
                                    <select value={form.diaPagamento || ""} onChange={(e) => setCampo("diaPagamento", e.target.value)} title="Dia do mês em que o cliente costuma pagar">
                                        <option value="">{visualizando ? "—" : "Selecione"}</option>
                                        {DIAS_PAGAMENTO.map((dia) => (
                                            <option key={dia.id} value={dia.id}>{dia.nome}</option>
                                        ))}
                                    </select>
                                    <small>Dia do mês em que o cliente costuma pagar</small>
                                </label>
                                <label className="span-6">
                                    Lista de preço
                                    <select id="pj-lista" value={form.listaPreco} onChange={(e) => setCampo("listaPreco", e.target.value)}>
                                        <option value="">{visualizando ? "—" : "Selecione"}</option>
                                        {LISTAS_PRECO_CONTATO.map((lista) => <option key={lista.id} value={lista.id}>{lista.nome}</option>)}
                                    </select>
                                </label>
                                <label className="span-6">
                                    Data de criação
                                    <input value={dataHoraCadastro(form.dataCadastro)} disabled />
                                </label>
                                <label className="span-6">
                                    <span className="nct-rotulo">
                                        Última atualização
                                        <Info size={14} title="Data, hora e usuário da última alteração deste cadastro." />
                                    </span>
                                    <input value={textoUltimaAtualizacao(ultimaAtualizacao)} disabled title="Data e hora da última alteração deste cadastro." />
                                    <small>
                                        {id
                                            ? (ultimaAtualizacao?.usuarioNome || ultimaAtualizacao?.usuarioLogin || "Sem registro de quem alterou")
                                            : "Disponível após salvar"}
                                    </small>
                                </label>
                            </div>
                        </section>
                    </div>
                    <aside className="nct-pj-side">
                        <section className="nct-card">
                            <header className="nct-card-head">
                                <span className="nct-ico"><FileText size={18} /></span>
                                <div>
                                    <h3>Resumo do cadastro</h3>
                                    <p>Visão geral das principais informações preenchidas.</p>
                                </div>
                            </header>
                            <ul className="nct-pj-resumo">
                                <li>
                                    <button type="button" onClick={() => document.getElementById("pj-crm")?.focus()}>
                                        <span className="nct-ico is-rosa"><UserRound size={15} /></span>
                                        <span>Status no CRM</span>
                                        <b
                                            className={form.statusCrm ? "is-crm" : "is-vazio"}
                                            style={tomStatusCrm(form.statusCrm) ? { background: tomStatusCrm(form.statusCrm).fundo, color: tomStatusCrm(form.statusCrm).cor } : undefined}
                                        >
                                            {form.statusCrm || "Selecione"}
                                        </b>
                                        <ChevronRight size={16} />
                                    </button>
                                </li>
                                <li>
                                    <button type="button" onClick={() => document.getElementById("pj-vendedor")?.focus()}>
                                        <span className="nct-ico is-verde"><CircleDollarSign size={15} /></span>
                                        <span>Vendedor</span>
                                        <b className={form.vendedor ? "" : "is-vazio"}>{form.vendedor || "Selecione"}</b>
                                        <ChevronRight size={16} />
                                    </button>
                                </li>
                                <li>
                                    <button type="button" onClick={() => document.getElementById("pj-condicao")?.focus()}>
                                        <span className="nct-ico is-azul"><CreditCard size={15} /></span>
                                        <span>Condição de pagamento</span>
                                        <b
                                            className={form.condicaoPagamento ? "" : "is-vazio"}
                                            style={CONDICOES_PAGAMENTO.find((item) => item.id === form.condicaoPagamento)
                                                ? { color: CONDICOES_PAGAMENTO.find((item) => item.id === form.condicaoPagamento).cor }
                                                : undefined}
                                        >
                                            {form.condicaoPagamento || "Selecione"}
                                        </b>
                                        <ChevronRight size={16} />
                                    </button>
                                </li>
                                <li>
                                    <button type="button" onClick={() => document.getElementById("pj-compra")?.focus()}>
                                        <span className="nct-ico is-rosa"><ShoppingCart size={15} /></span>
                                        <span>Condição de compra</span>
                                        <b className={form.condicaoCompra ? "" : "is-vazio"}>{form.condicaoCompra || "Pelas compras"}</b>
                                        <ChevronRight size={16} />
                                    </button>
                                </li>
                                <li>
                                    <button type="button" onClick={() => document.getElementById("pj-lista")?.focus()}>
                                        <span className="nct-ico is-roxo"><Tag size={15} /></span>
                                        <span>Lista de preço</span>
                                        <b className={form.listaPreco ? "" : "is-vazio"}>{form.listaPreco || "Selecione"}</b>
                                        <ChevronRight size={16} />
                                    </button>
                                </li>
                            </ul>
                        </section>
                        <section className="nct-card">
                            <header className="nct-card-head">
                                <span className="nct-ico"><Clock size={18} /></span>
                                <div>
                                    <h3>Atividade recente</h3>
                                    <p>Últimas atualizações realizadas neste cadastro.</p>
                                </div>
                            </header>
                            <ol className="nct-pj-tempo">
                                {(logsAuditoria.length ? logsAuditoria.slice(0, 4) : [{ id: "novo", acao: "CRIAR", criadoEm: form.dataCadastro }]).map((log) => (
                                    <li key={log.id || log.criadoEm}>
                                        <span className="nct-ico"><Calendar size={14} /></span>
                                        <span>
                                            <strong>{tituloAtividade(log.acao)}</strong>
                                            <small>{log.criadoEm && log.id !== "novo" ? dataHoraLog(log.criadoEm) : dataHoraCadastro(form.dataCadastro)}</small>
                                        </span>
                                        <em>{log.usuarioNome || log.usuarioLogin || (id ? "Sem registro" : "Disponível após salvar")}</em>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    </aside>
                </div>
            ) : null}

            {id || form.id ? (
                <div style={{ display: aba === "financeiro" ? "block" : "none" }}>
                    <PainelFinanceiroContato
                        contatoId={id || form.id}
                        nome={form.nome}
                        limite={form.limiteCredito}
                        onLimite={(valor) => setCampo("limiteCredito", valor)}
                    />
                </div>
            ) : aba === "financeiro" ? (
                <PainelFinanceiroContato
                    contatoId=""
                    nome={form.nome}
                    limite={form.limiteCredito}
                    onLimite={(valor) => setCampo("limiteCredito", valor)}
                />
            ) : null}

            {aba === "faturas" ? (
                <PainelFaturasContato
                    contatoId={id || form.id}
                    nome={form.nome}
                    fechamento={form.fechamentoFatura || ""}
                    onFechamento={(valor) => setCampo("fechamentoFatura", valor)}
                />
            ) : null}

            {aba === "anexos" ? (
                <section className="nct-card nct-anexos-card">
                    <header className="nct-card-head">
                        <span className="nct-ico"><FolderOpen size={18} /></span>
                        <div>
                            <h3>Documentos e anexos</h3>
                            <p>{visualizando ? "Arquivos vinculados a este contato." : "Arquivos vinculados a este contato. Salve o cadastro para gravar os envios."}</p>
                        </div>
                        {visualizando ? null : (
                            <button type="button" className="nct-anexo-enviar" onClick={() => arquivoRef.current?.click()}>
                                <Upload size={16} />
                                Enviar arquivo
                            </button>
                        )}
                    </header>
                    <input
                        ref={arquivoRef}
                        type="file"
                        multiple
                        hidden
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,image/*,application/pdf"
                        onChange={(e) => {
                            anexarArquivos(e.target.files);
                            e.target.value = "";
                        }}
                    />
                    {visualizando ? (
                        <p className="nct-anexo-nota">Para enviar ou remover arquivos, clique em Editar.</p>
                    ) : (
                        <button
                            type="button"
                            className={`nct-drop${arrastandoAnexo ? " is-on" : ""}`}
                            onClick={() => arquivoRef.current?.click()}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setArrastandoAnexo(true);
                            }}
                            onDragLeave={() => setArrastandoAnexo(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setArrastandoAnexo(false);
                                anexarArquivos(e.dataTransfer.files);
                            }}
                        >
                            <CloudUpload size={36} />
                            <strong>Arraste arquivos aqui ou clique para selecionar</strong>
                            <span>PDF, JPG, PNG, WEBP ou DOCX · até 3 MB por arquivo</span>
                        </button>
                    )}
                    {avisoAnexo ? <p className="nct-anexo-erro">{avisoAnexo}</p> : null}
                    <div className="nct-anexo-barra">
                        <strong>Arquivos anexados</strong>
                        <div className="nct-anexo-filtros" role="tablist">
                            {[
                                ["todos", "Todos"],
                                ["documento", "Documentos"],
                                ["imagem", "Imagens"]
                            ].map(([idFiltro, rotulo]) => {
                                const qtd = (form.anexos || []).filter((item) => {
                                    if (idFiltro === "imagem") return categoriaAnexo(item) === "Imagem";
                                    if (idFiltro === "documento") return categoriaAnexo(item) !== "Imagem";
                                    return true;
                                }).length;
                                return (
                                    <button
                                        key={idFiltro}
                                        type="button"
                                        className={filtroAnexo === idFiltro ? "is-on" : ""}
                                        onClick={() => setFiltroAnexo(idFiltro)}
                                    >
                                        {idFiltro === "imagem" ? <ImageIcon size={14} /> : idFiltro === "documento" ? <File size={14} /> : null}
                                        {rotulo}
                                        <em>{qtd}</em>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    {(form.anexos || []).length ? (
                        <div className="nct-anexo-tabela">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Arquivo</th>
                                        <th>Categoria</th>
                                        <th>Data de envio</th>
                                        <th>Tamanho</th>
                                        <th>Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(form.anexos || []).map((arquivo, indice) => ({ arquivo, indice }))
                                        .filter(({ arquivo }) => {
                                            if (filtroAnexo === "imagem") return categoriaAnexo(arquivo) === "Imagem";
                                            if (filtroAnexo === "documento") return categoriaAnexo(arquivo) !== "Imagem";
                                            return true;
                                        })
                                        .map(({ arquivo, indice }) => {
                                            const imagem = ehImagemAnexo(arquivo);
                                            const href = conteudoAnexo(arquivo);
                                            return (
                                                <tr key={arquivo.id || `${arquivo.nome}-${indice}`}>
                                                    <td>
                                                        <span className="nct-anexo-nome">
                                                            {imagem && href ? <img src={href} alt="" /> : <File size={18} />}
                                                            <span>{arquivo.nome || "Arquivo"}</span>
                                                        </span>
                                                    </td>
                                                    <td>{arquivo.categoria || categoriaAnexo(arquivo)}</td>
                                                    <td>{dataAnexo(arquivo.enviadoEm)}</td>
                                                    <td>{arquivo.tam ? tamanhoAnexo(arquivo.tam) : "—"}</td>
                                                    <td>
                                                        <span className="nct-anexo-acoes">
                                                            <button type="button" onClick={() => verAnexo(arquivo)} disabled={!href} aria-label={`Ver ${arquivo.nome}`}>
                                                                <Eye size={15} />
                                                            </button>
                                                            <button type="button" onClick={() => baixarAnexo(arquivo)} disabled={!href} aria-label={`Baixar ${arquivo.nome}`}>
                                                                <Download size={15} />
                                                            </button>
                                                            {visualizando ? null : (
                                                                <button type="button" onClick={() => removerAnexo(indice)} aria-label={`Remover ${arquivo.nome}`}>
                                                                    <Trash2 size={15} />
                                                                </button>
                                                            )}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                </tbody>
                            </table>
                            {(form.anexos || []).some((arquivo) => (
                                filtroAnexo === "imagem" ? categoriaAnexo(arquivo) === "Imagem"
                                    : filtroAnexo === "documento" ? categoriaAnexo(arquivo) !== "Imagem"
                                        : true
                            )) ? null : (
                                <p className="nct-anexo-vazio">Nenhum arquivo nesta categoria.</p>
                            )}
                        </div>
                    ) : (
                        <div className="nct-anexo-vazio">
                            <FolderOpen size={36} />
                            <strong>Nenhum arquivo anexado</strong>
                            <p>Os documentos enviados ficam disponíveis aqui.</p>
                        </div>
                    )}
                    {anexoAberto ? (
                        <div className="nct-anexo-luz" role="dialog" aria-modal="true" aria-label={anexoAberto.nome || "Anexo"} onClick={() => setAnexoAberto(null)}>
                            {anexoAberto.tipo === "pdf" ? (
                                <div className="nct-anexo-folha" onClick={(evento) => evento.stopPropagation()}>
                                    <header>
                                        <strong>{anexoAberto.nome || "Documento"}</strong>
                                        <button type="button" onClick={() => baixarAnexo(anexoAberto.arquivo)}>
                                            <Download size={15} /> Baixar
                                        </button>
                                        <button type="button" onClick={() => setAnexoAberto(null)} aria-label="Fechar">
                                            <X size={16} />
                                        </button>
                                    </header>
                                    <iframe title={anexoAberto.nome || "Documento"} src={anexoAberto.conteudo} />
                                </div>
                            ) : anexoAberto.tipo === "arquivo" ? (
                                <div className="nct-anexo-folha is-curta" onClick={(evento) => evento.stopPropagation()}>
                                    <File size={28} />
                                    <strong>{anexoAberto.nome || "Arquivo"}</strong>
                                    <p>Este formato abre no programa do computador.</p>
                                    <button type="button" onClick={() => baixarAnexo(anexoAberto.arquivo)}>
                                        <Download size={15} /> Baixar arquivo
                                    </button>
                                </div>
                            ) : (
                                <img src={anexoAberto.conteudo} alt={anexoAberto.nome || ""} onClick={(evento) => evento.stopPropagation()} />
                            )}
                        </div>
                    ) : null}
                </section>
            ) : null}

            {aba === "obs" ? (
                <>
                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><MessageSquare size={18} /></span>
                            <div>
                                <h3>Observações do contato</h3>
                                <p>Registre informações importantes para consulta da equipe.</p>
                            </div>
                        </header>
                        <div className="nct-obs">
                            <textarea
                                rows={5}
                                maxLength={1000}
                                value={rascunhoObs}
                                placeholder="Digite uma observação sobre este cliente ou fornecedor..."
                                onChange={(e) => setRascunhoObs(e.target.value.slice(0, 1000))}
                            />
                            <div className="nct-obs-rodape">
                                <span>{rascunhoObs.length} / 1.000 caracteres</span>
                                {visualizando ? null : (
                                    <div>
                                        <button type="button" className="nct-obs-limpar" onClick={() => setRascunhoObs("")} disabled={!rascunhoObs}>
                                            <X size={14} /> Limpar
                                        </button>
                                        <button type="button" className="nct-obs-add" onClick={adicionarObservacao} disabled={!rascunhoObs.trim()}>
                                            <Plus size={14} /> Adicionar observação
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>
                    <section className="nct-card">
                        <header className="nct-card-head">
                            <span className="nct-ico"><FileText size={18} /></span>
                            <div>
                                <h3>Histórico de observações</h3>
                            </div>
                        </header>
                        {((form.historicoObservacoes || []).length || form.observacoes) ? (
                            <ul className="nct-obs-lista">
                                {((form.historicoObservacoes || []).length
                                    ? form.historicoObservacoes
                                    : [{ id: "legado", texto: form.observacoes, criadoEm: form.dataCadastro || "", autor: "" }]
                                ).map((item) => (
                                    <li key={item.id}>
                                        <p>{item.texto}</p>
                                        <small>
                                            {item.criadoEm ? dataHoraCadastro(item.criadoEm) : "Sem data"}
                                            {item.autor ? ` · ${item.autor}` : ""}
                                        </small>
                                        {visualizando ? null : (
                                            <button type="button" onClick={() => removerObservacao(item.id)}>Remover</button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="nct-obs-vazio">
                                <FileText size={42} />
                                <strong>Nenhuma observação registrada</strong>
                                <p>As observações adicionadas aparecerão aqui.</p>
                            </div>
                        )}
                    </section>
                </>
            ) : null}

            {aba === "historico" ? (
                <section className="nct-card">
                    <HistoricoAuditoria entidade="CLIENTE" registroId={id} />
                </section>
            ) : null}

            {visualizando ? null : (
                <footer className="nct-footer">
                    <button type="button" className="nct-cancel" onClick={() => navigate(id ? rotaContato(form) : "/contatos#/")}>
                        <X size={14} />
                        Cancelar
                    </button>
                    <button type="button" className="nct-save" onClick={salvar} disabled={salvando}>
                        {salvando ? "Salvando..." : "Salvar contato"}
                    </button>
                </footer>
            )}
        </div>
    );
}
