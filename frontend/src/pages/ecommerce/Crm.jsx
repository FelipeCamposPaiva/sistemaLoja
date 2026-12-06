import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    BellOff,
    BadgeDollarSign,
    BookOpen,
    Check,
    CheckCheck,
    ChevronDown,
    CalendarDays,
    Clock,
    Contact,
    Download,
    Factory,
    Filter,
    Eraser,
    Globe,
    Mail,
    MapPin,
    Mic,
    MoreVertical,
    Package,
    Paperclip,
    Phone,
    Plus,
    QrCode,
    Search,
    Send,
    ShoppingBag,
    ShoppingCart,
    Smartphone,
    Smile,
    Star,
    Trash2,
    Truck,
    User,
    UserPlus,
    X,
    Zap
} from "lucide-react";

import {
    FaInstagram,
    FaFacebook,
    FaTelegramPlane,
    FaWhatsapp,
    FaFacebookMessenger
} from "react-icons/fa";
import { SiShopee } from "react-icons/si";

import { lerContatos } from "../../constants/contatos";
import { CONTA_PREFS_EVT, lerConta, rotuloSetor } from "../../constants/conta";
import {
    TEMPLATES_WABA,
    STATUS_CONVERSA,
    contatosComWhatsApp,
    conversaDeContato,
    gravarAssuntos,
    gravarContaWaba,
    gravarInbox,
    lerAssuntos,
    lerContaWaba,
    lerInbox,
    linkWhatsApp,
    marcarIntegracaoWhatsapp,
    mesclarMensagensZapi,
    novoId
} from "../../constants/crm";
import { canalCrmAtivo, INTEGRACOES_EVT, lerMinhasIntegracoes } from "../../constants/integracoes";
import { lerLoja } from "../../constants/loja";
import ROTAS, { rotaContato } from "../../constants/rotas";
import {
    enviarWhatsapp,
    mensagensWhatsapp,
    statusWhatsapp
} from "../../services/whatsapp.service";
import { conversarChatGpt, statusChatGpt } from "../../services/ia.service";
import { buscarPedidosPorNumero } from "../../services/pedidoVenda.service";
import { salvarOrcamento } from "../../services/orcamento.service";
import { moedaPedido, rotuloStatusPedido } from "../../constants/pedidosVenda";

import useAuth from "../../hooks/useAuth.jsx";
import CrmPerguntas from "./CrmPerguntas";

import "../../styles/pages/indice.css";
import "../../styles/pages/crm.css";

function IconeMercadoLivre({ size = 15 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <text x="12" y="16" textAnchor="middle" fontSize="10" fontWeight="800" fill="currentColor">ML</text>
        </svg>
    );
}

const CANAIS_CRM = [
    { id: "whatsapp", nome: "WhatsApp", icone: FaWhatsapp, classe: "whatsapp" },
    { id: "instagram", nome: "Instagram", icone: FaInstagram, classe: "instagram" },
    { id: "facebook", nome: "Facebook", icone: FaFacebook, classe: "facebook" },
    { id: "telegram", nome: "Telegram", icone: FaTelegramPlane, classe: "telegram" },
    { id: "email", nome: "E-mail", icone: Mail, classe: "email" },
    { id: "chat-site", nome: "Chat Site", icone: Globe, classe: "chat-site" },
    { id: "mercado-livre", nome: "Mercado Livre", icone: IconeMercadoLivre, classe: "mercado-livre" },
    { id: "shopee", nome: "Shopee", icone: SiShopee, classe: "shopee" },
    { id: "telefone", nome: "Telefone", icone: Phone, classe: "telefone" },
    { id: "messenger", nome: "Messenger", icone: FaFacebookMessenger, classe: "messenger" },
    { id: "sms", nome: "SMS", icone: Smartphone, classe: "sms" }
];

function horaLista(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
        return "";
    }
    const hoje = new Date();
    const ontem = new Date();
    ontem.setDate(hoje.getDate() - 1);
    if (d.toDateString() === hoje.toDateString()) {
        return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    }
    if (d.toDateString() === ontem.toDateString()) {
        return "Ontem";
    }
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function horaMsg(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
        return "";
    }
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function rotuloDia(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
        return "";
    }
    const semana = d.toLocaleDateString("pt-BR", { weekday: "long" });
    const data = d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
    return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${data}`;
}

function classeTag(tag) {
    const nome = String(tag || "");
    if (/^Pedido\b/i.test(nome)) {
        return "azul";
    }
    const mapa = {
        Cliente: "rosa",
        "E-commerce": "roxo",
        "Orçamento": "verde",
        "Aguardando pagamento": "laranja",
        "Pós-venda": "azul",
        "Reclamação": "rosa",
        "Cliente recorrente": "lilas",
        "Dúvida": "lilas",
        Pedido: "azul",
        Escola: "lilas",
        Fornecedor: "laranja",
        Parceiro: "verde",
        Convite: "rosa",
        WhatsApp: "verde"
    };
    return mapa[nome] || "rosa";
}

function ultima(conversa) {
    return mensagensOrdenadas(conversa).at(-1);
}

function mensagensOrdenadas(conversa) {
    return [...(conversa?.mensagens || [])].sort((a, b) => String(a.em).localeCompare(String(b.em)));
}

function valorNumero(texto) {
    const limpo = String(texto || "").replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "");
    const numero = Number(limpo);
    return Number.isFinite(numero) ? numero : 0;
}

function duracaoCurta(minutos) {
    if (minutos === null) {
        return "—";
    }
    if (minutos < 60) {
        return `${minutos} min`;
    }
    return `${Math.max(1, Math.round(minutos / 60))} h`;
}

function moeda(valor) {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function minutosEntre(inicio, fim) {
    const a = new Date(inicio).getTime();
    const b = new Date(fim).getTime();
    if (Number.isNaN(a) || Number.isNaN(b) || b < a) {
        return null;
    }
    return Math.round((b - a) / 60000);
}

function paresResposta(lista) {
    const pares = [];
    lista.forEach((item) => {
        const msgs = mensagensOrdenadas(item);
        msgs.forEach((msg, indice) => {
            if (msg.de !== "cliente") {
                return;
            }
            const resposta = msgs.slice(indice + 1).find((proxima) => proxima.de === "loja");
            if (!resposta) {
                return;
            }
            const minutos = minutosEntre(msg.em, resposta.em);
            if (minutos !== null) {
                pares.push(minutos);
            }
        });
    });
    return pares;
}

function esperaMinutos(conversa) {
    const fim = ultima(conversa);
    if (!fim || fim.de !== "cliente" || conversa.status === "resolvida") {
        return 0;
    }
    return minutosEntre(fim.em, new Date().toISOString()) || 0;
}

function prioridadeDe(conversa) {
    const salva = PRIORIDADES.find((item) => item.id === conversa?.prioridade);
    if (salva) {
        return salva.nome;
    }
    if (!conversa || conversa.status === "resolvida") {
        return "Baixa";
    }
    if (esperaMinutos(conversa) >= 30) {
        return "Urgente";
    }
    if (esperaMinutos(conversa) >= SLA_MINUTOS || (conversa.naoLidas || 0) >= 2) {
        return "Alta";
    }
    if (conversa.status === "atendimento" || esperaMinutos(conversa) > 0) {
        return "Média";
    }
    return "Baixa";
}

function prioridadeClasse(conversa) {
    const prioridade = prioridadeDe(conversa);
    if (prioridade === "Urgente") {
        return "urgente";
    }
    if (prioridade === "Alta") {
        return "alta";
    }
    if (prioridade === "Média" || prioridade === "Normal") {
        return "media";
    }
    return "baixa";
}

function atrasada(conversa) {
    return esperaMinutos(conversa) >= SLA_MINUTOS;
}

function etiquetasPadrao(conversa) {
    const chips = (conversa?.tags || []).filter((tag) => tag && tag !== "Cliente");
    const pedido = conversa?.pedidos?.[0];
    if (pedido && !chips.some((tag) => /^Pedido\b/i.test(tag))) {
        chips.push(`Pedido #${pedido.id}`);
    }
    const intencao = intencaoDe(conversa);
    if (intencao && !chips.includes(intencao)) {
        chips.push(intencao);
    }
    return chips;
}

function intencaoDe(conversa) {
    const texto = mensagensOrdenadas(conversa).filter((msg) => msg.de === "cliente").map((msg) => msg.texto).join(" ").toLowerCase();
    if (/reclama|ruim|péssim|pessimo|atras/.test(texto)) {
        return "Reclamação";
    }
    if (/quero|comprar|fechar|pode separar|fecha/.test(texto)) {
        return "Perto de fechar";
    }
    if (/orçamento|orcamento|valor|preço|preco/.test(texto)) {
        return "Orçamento";
    }
    if (/prazo|entrega|quando/.test(texto)) {
        return "Prazo";
    }
    return "Dúvida";
}

function setorDe(conversa) {
    const texto = `${conversa?.nome || ""} ${(conversa?.tags || []).join(" ")}`.toLowerCase();
    if (/escola|banner|gráfica|grafica|cartão|cartao/.test(texto)) {
        return "Gráfica";
    }
    if ((conversa?.canal || "whatsapp") === "telefone") {
        return "Loja";
    }
    return "E-commerce";
}

function etapaDe(conversa) {
    if (conversa?.entrega === "entregue") {
        return "entrega";
    }
    if (conversa?.etapa) {
        return conversa.etapa;
    }
    const pedidos = conversa?.pedidos || [];
    if (pedidos.some((pedido) => pedido.situacao === "Pedido" || pedido.situacao === "Entregue")) {
        return conversa?.entrega ? "entrega" : "pedido";
    }
    if (pedidos.length) {
        return "orcamento";
    }
    if (conversa?.responsavel) {
        return "assumido";
    }
    return "contato";
}
function assuntoDe(conversa) {
    return (conversa?.tags || []).find((tag) => tag !== "Cliente") || "Atendimento";
}

function resumoConversa(conversa) {
    const cliente = [...mensagensOrdenadas(conversa)].reverse().find((msg) => msg.de === "cliente");
    const pedidos = conversa?.pedidos || [];
    const fala = cliente?.texto || "Ainda não há mensagem do cliente nesta conversa.";
    if (!pedidos.length) {
        return fala;
    }
    return `${fala} Há ${pedidos.length} pedido(s) ligado(s); o mais recente é #${pedidos[0].id}.`;
}

const LARGURAS_CRM_KEY = "erp-crm-larguras-v1";

function limitarLargura(valor, minimo, padrao) {
    let numero = NaN;
    try {
        numero = Number(valor);
    } catch {
        return padrao;
    }
    if (!Number.isFinite(numero)) {
        return padrao;
    }
    return Math.min(680, Math.max(minimo, Math.round(numero)));
}

function lerLargurasCrm() {
    try {
        const bruto = JSON.parse(localStorage.getItem(LARGURAS_CRM_KEY) || "null");
        return {
            lista: limitarLargura(bruto?.lista, 240, 340),
            lado: limitarLargura(bruto?.lado, 260, 340)
        };
    } catch {
        return { lista: 340, lado: 340 };
    }
}

function rotaDaVenda(numero) {
    const chave = String(numero || "").replace(/^#/, "").trim();
    return `${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(chave)}`;
}

function tituloDaVenda(pedido) {
    const nomes = (pedido?.itens || [])
        .map((item) => String(item?.descricao || item?.sku || "").trim())
        .filter(Boolean);
    if (!nomes.length) {
        return "";
    }
    if (nomes.length === 1) {
        return nomes[0];
    }
    return `${nomes[0]} +${nomes.length - 1}`;
}

function situacaoPedido(pedido, conversa, indice) {
    if (pedido.situacao) {
        return pedido.situacao;
    }
    if (conversa.status === "resolvida" || indice > 0) {
        return "Concluído";
    }
    return "Em aberto";
}

const SLA_MINUTOS = 15;
const EQUIPE_CRM = [
    { nome: "Mariana Silva", setor: "E-commerce" },
    { nome: "Felipe Campos", setor: "Loja" },
    { nome: "Gabriela Souza", setor: "Gráfica" }
];
const PRIORIDADES = [
    { id: "baixa", nome: "Baixa" },
    { id: "normal", nome: "Média" },
    { id: "alta", nome: "Alta" },
    { id: "urgente", nome: "Urgente" }
];
const ETAPAS_FLUXO = [
    { id: "contato", nome: "Contato" },
    { id: "assumido", nome: "Assumido" },
    { id: "orcamento", nome: "Orçamento" },
    { id: "pedido", nome: "Pedido" },
    { id: "entrega", nome: "Entrega" }
];
const ETAPAS_ENTREGA = [
    { id: "producao", nome: "Produção", texto: "Seu pedido entrou em produção na Tem de Tudo. Aviso quando for para a separação." },
    { id: "separacao", nome: "Separação", texto: "Seu pedido está em separação." },
    { id: "expedicao", nome: "Expedição", texto: "Seu pedido foi para a expedição e segue para entrega." },
    { id: "entregue", nome: "Entregue", texto: "Pedido entregue. Obrigado por comprar na Tem de Tudo!" }
];

const POR_PAGINA = 8;
const RESPOSTAS_KEY = "erp-crm-minhas-respostas-v1";

const RESPOSTAS_RAPIDAS = [
    { id: "confirma", nome: "Confirmar orçamento", texto: "Orçamento confirmado! Posso transformar em pedido?" },
    { id: "prazo", nome: "Informar prazo", texto: "O prazo de produção é de 3 dias úteis após a confirmação do pagamento." },
    { id: "dados", nome: "Solicitar dados", texto: "Para seguir, me passa o nome completo, a quantidade e a arte ou o texto do material." },
    { id: "agrade", nome: "Agradecer", texto: "Obrigado pelo contato! Qualquer ajuste, é só responder por aqui." }
];

const ICONES_ENTREGA = {
    producao: Factory,
    separacao: Package,
    expedicao: Truck,
    entregue: Check
};

function esperaCurta(minutos) {
    if (minutos >= 1440) {
        const dias = Math.max(1, Math.round(minutos / 1440));
        return dias === 1 ? "1 dia" : `${dias} dias`;
    }
    if (minutos >= 60) {
        const horas = Math.max(1, Math.round(minutos / 60));
        return `${horas} h`;
    }
    return `${minutos} min`;
}

function seloLista(conversa) {
    if (conversa?.status === "resolvida") {
        return { classe: "ok", texto: "Resolvida" };
    }
    const minutos = esperaMinutos(conversa);
    if (!minutos) {
        return null;
    }
    const texto = `SLA: ${esperaCurta(minutos)}`;
    if (minutos >= SLA_MINUTOS) {
        return { classe: "ruim", texto };
    }
    if (minutos >= 8) {
        return { classe: "alerta", texto };
    }
    return { classe: "ok", texto };
}

function iniciaisDeNome(nome) {
    const partes = String(nome || "?").trim().split(/\s+/);
    return ((partes[0]?.[0] || "?") + (partes[1]?.[0] || "")).toUpperCase();
}

function clienteDesde(conversa) {
    const primeira = mensagensOrdenadas(conversa)[0];
    if (!primeira?.em) {
        return "—";
    }
    return new Date(primeira.em).toLocaleDateString("pt-BR");
}

const MODOS_RESPOSTA = [
    { id: "minha", nome: "Minha resposta", detalhe: "Você escreve com as respostas salvas." },
    { id: "sugestoes", nome: "Sugestões", detalhe: "A IA sugere e você envia." },
    { id: "agente", nome: "Agente de IA", detalhe: "A IA escreve a resposta para você confirmar." }
];

function lerMinhasRespostas() {
    try {
        const lido = JSON.parse(localStorage.getItem(RESPOSTAS_KEY) || "null");
        if (Array.isArray(lido) && lido.length) {
            return lido;
        }
    } catch {
        /* usa o padrão */
    }
    return TEMPLATES_WABA;
}

function gravarMinhasRespostas(lista) {
    localStorage.setItem(RESPOSTAS_KEY, JSON.stringify(lista));
}

function sugestoesDaConversa(conversa, salvas) {
    const ultimaCliente = [...mensagensOrdenadas(conversa)].reverse().find((msg) => msg.de === "cliente");
    const texto = String(ultimaCliente?.texto || "").toLowerCase();
    const ids = [];
    if (/prazo|entrega|quando|retira/.test(texto)) {
        ids.push("pronto");
    }
    if (/orçamento|orcamento|valor|preço|preco/.test(texto)) {
        ids.push("orcamento");
    }
    if (/pedido|despach|envio|rastre/.test(texto)) {
        ids.push("enviado", "aprovado");
    }
    const escolhidas = ids.map((id) => salvas.find((item) => item.id === id)).filter(Boolean);
    salvas.forEach((item) => {
        if (escolhidas.length < 3 && !escolhidas.some((atual) => atual.id === item.id)) {
            escolhidas.push(item);
        }
    });
    return escolhidas.slice(0, 3);
}

function linhasSugestao(texto) {
    return String(texto || "")
        .split(/\n+/)
        .map((linha) => linha.replace(/^\d+[).\-\s]+/, "").replace(/^[-*]\s*/, "").trim())
        .filter((linha) => linha.length > 8)
        .slice(0, 3);
}

function dadosLoja() {
    try {
        return lerLoja()?.dados || {};
    } catch {
        return {};
    }
}

function textoContatoLoja() {
    const dados = dadosLoja();
    const nome = dados.nome || "Tem de Tudo";
    const telefone = dados.telefone || "(24) 98157-7578";
    const cidade = dados.cidade && dados.uf ? `${dados.cidade} - ${dados.uf}` : dados.cidade;
    const endereco = [dados.endereco, cidade].filter(Boolean).join(", ");
    return `Olá! Aqui é a ${nome}. Telefone ${telefone}${endereco ? `. ${endereco}` : ""}.`;
}

function textoPix(conversa) {
    const pedido = conversa?.pedidos?.[0];
    const valor = pedido?.valor ? ` de R$ ${pedido.valor}` : "";
    const ref = pedido?.id ? ` do pedido #${pedido.id}` : "";
    return `Olá! Segue o Pix${valor}${ref}. Me avisa quando pagar que eu confirmo por aqui.`;
}

function textoCobranca(conversa) {
    const pedido = conversa?.pedidos?.[0];
    if (!pedido) {
        return "Olá! Passando para lembrar de um pagamento em aberto. Me chama se precisar do boleto ou do Pix.";
    }
    return `Olá! O pedido #${pedido.id} (${pedido.titulo}) está em aberto no valor de R$ ${pedido.valor}. Posso te mandar o Pix?`;
}

export default function Crm() {
    const { usuario } = useAuth();
    const [params, setParams] = useSearchParams();
    const [contaTick, setContaTick] = useState(0);
    const [conta, setConta] = useState(lerContaWaba);
    const [inbox, setInbox] = useState(lerInbox);
    const [assuntos, setAssuntos] = useState(lerAssuntos);
    const [selId, setSelId] = useState(() => params.get("contato") || "cv-testeff");
    const [busca, setBusca] = useState("");
    const [rascunho, setRascunho] = useState("");
    const [nova, setNova] = useState(false);
    const [integracoes, setIntegracoes] = useState(lerMinhasIntegracoes);
    const [canalSelecionado, setCanalSelecionado] = useState("whatsapp");
    const [filtroStatus, setFiltroStatus] = useState("todas");
    const [tagEdit, setTagEdit] = useState(null);
    const [tagTexto, setTagTexto] = useState("");
    const [painel, setPainel] = useState("cliente");
    const [painelAberto, setPainelAberto] = useState(false);
    const [vendasReais, setVendasReais] = useState({});
    const [vendasProntas, setVendasProntas] = useState(false);
    const [menuMais, setMenuMais] = useState(false);
    const [buscaChat, setBuscaChat] = useState(null);
    const buscaChatRef = useRef(null);
    const [modoResposta, setModoResposta] = useState("minha");
    const [menuResposta, setMenuResposta] = useState(false);
    const [minhasRespostas, setMinhasRespostas] = useState(lerMinhasRespostas);
    const [sugestoesProntas, setSugestoesProntas] = useState([]);
    const [iaPronta, setIaPronta] = useState(false);
    const [gerandoResposta, setGerandoResposta] = useState(false);
    const [clip, setClip] = useState(false);
    const [orcamento, setOrcamento] = useState({ titulo: "", qtd: "1", valor: "", cliente: "", vendedor: "" });
    const [popupOrcamento, setPopupOrcamento] = useState(false);
    const [salvandoOrcamento, setSalvandoOrcamento] = useState(false);
    const [erroOrcamento, setErroOrcamento] = useState("");
    const [menuAtribuir, setMenuAtribuir] = useState(false);
    const [resumoIa, setResumoIa] = useState("");
    const [resumindo, setResumindo] = useState(false);
    const [pagina, setPagina] = useState(1);
    const [larguras, setLarguras] = useState(lerLargurasCrm);
    const largurasRef = useRef(larguras);
    const fundo = useRef(null);
    const campoMsg = useRef(null);
    const atendente = useMemo(() => {
        const dados = lerConta(usuario);
        return {
            nome: dados.nome,
            cargo: rotuloSetor(dados.setor),
            foto: typeof dados.foto === "string" ? dados.foto : "",
            iniciais: iniciaisDeNome(dados.nome)
        };
    }, [usuario, contaTick]);

    useEffect(() => {
        function sync() {
            setContaTick((n) => n + 1);
        }
        window.addEventListener(CONTA_PREFS_EVT, sync);
        return () => window.removeEventListener(CONTA_PREFS_EVT, sync);
    }, []);

    useEffect(() => {
        function atualizar() {
            setIntegracoes(lerMinhasIntegracoes());
        }
        atualizar();
        window.addEventListener(INTEGRACOES_EVT, atualizar);
        window.addEventListener("focus", atualizar);
        return () => {
            window.removeEventListener(INTEGRACOES_EVT, atualizar);
            window.removeEventListener("focus", atualizar);
        };
    }, []);

    const canaisVisiveis = useMemo(
        () => CANAIS_CRM.filter((canal) => canalCrmAtivo(canal.id, integracoes)),
        [integracoes]
    );

    useEffect(() => {
        if (canaisVisiveis.some((canal) => canal.id === canalSelecionado)) {
            return;
        }
        const proximo = canaisVisiveis[0];
        if (!proximo) {
            return;
        }
        setCanalSelecionado(proximo.id);
        const primeira = inbox.find((item) => (item.canal || "whatsapp") === proximo.id);
        if (primeira) {
            setSelId(primeira.id);
        }
    }, [canaisVisiveis, canalSelecionado, inbox]);

    useEffect(() => {
        gravarContaWaba(conta);
    }, [conta]);

    useEffect(() => {
        gravarInbox(inbox);
    }, [inbox]);

    useEffect(() => {
        gravarAssuntos(assuntos);
    }, [assuntos]);

    useEffect(() => {
        const id = params.get("contato");
        if (!id) {
            return;
        }
        const contato = lerContatos().find((c) => String(c.id) === String(id));
        if (!contato) {
            return;
        }
        setInbox((atual) => {
            const existente = atual.find((item) => Number(item.contatoId) === Number(contato.id));
            if (existente) {
                setSelId(existente.id);
                return atual;
            }
            const conversa = conversaDeContato(atual, contato);
            setSelId(conversa.id);
            return [conversa, ...atual];
        });
        setParams((atual) => {
            const proximo = new URLSearchParams(atual);
            proximo.delete("contato");
            return proximo;
        }, { replace: true });
    }, [params, setParams]);

    const doCanal = useMemo(
        () => inbox.filter((item) => {
            const canal = item.canal || "whatsapp";
            return canal === canalSelecionado && canalCrmAtivo(canal, integracoes);
        }),
        [inbox, canalSelecionado, integracoes]
    );

    const contagens = useMemo(() => ({
        todas: doCanal.length,
        aberta: doCanal.filter((i) => i.status === "aberta").length,
        atendimento: doCanal.filter((i) => i.status === "atendimento").length,
        resolvida: doCanal.filter((i) => i.status === "resolvida").length
    }), [doCanal]);

    const contagemCanal = useMemo(() => {
        const mapa = {};
        inbox.forEach((item) => {
            if (item.status === "resolvida") {
                return;
            }
            const id = item.canal || "whatsapp";
            mapa[id] = (mapa[id] || 0) + 1;
        });
        return mapa;
    }, [inbox]);

    const lista = useMemo(() => {
        const texto = busca.trim().toLowerCase();
        return doCanal
            .filter((item) => {
                if (filtroStatus !== "todas" && item.status !== filtroStatus) {
                    return false;
                }
                if (texto && !`${item.nome} ${item.telefone} ${ultima(item)?.texto || ""}`.toLowerCase().includes(texto)) {
                    return false;
                }
                return true;
            })
            .sort((a, b) => (ultima(b)?.em || "").localeCompare(ultima(a)?.em || ""));
    }, [doCanal, busca, filtroStatus]);

    const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    const paginaAtual = Math.min(pagina, paginas);
    const listaPagina = lista.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

    useEffect(() => {
        setPagina(1);
    }, [busca, filtroStatus, canalSelecionado]);

    useEffect(() => {
        if (!clip) {
            return undefined;
        }
        function fechar(evento) {
            if (evento.target.closest(".crm-clip")) {
                return;
            }
            setClip(false);
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [clip]);

    const selDireta = inbox.find((item) => item.id === selId) || null;
    const sel = selDireta && canalCrmAtivo(selDireta.canal || "whatsapp", integracoes) && (selDireta.canal || "whatsapp") === canalSelecionado
        ? selDireta
        : (lista[0] || null);
    const numerosPedidos = (sel?.pedidos || []).map((pedido) => String(pedido.id || "")).join("|");
    const etiquetas = sel ? (Array.isArray(sel.etiquetas) ? sel.etiquetas : etiquetasPadrao(sel)) : [];

    useEffect(() => {
        setTagEdit(null);
        setTagTexto("");
    }, [sel?.id]);

    useEffect(() => {
        const numeros = numerosPedidos.split("|").filter(Boolean);
        if (!numeros.length) {
            setVendasReais({});
            setVendasProntas(true);
            return undefined;
        }
        let vivo = true;
        setVendasProntas(false);
        buscarPedidosPorNumero(numeros).then((listaVendas) => {
            if (!vivo) {
                return;
            }
            const mapa = {};
            for (const venda of listaVendas) {
                if (venda?.numero) {
                    mapa[String(venda.numero)] = venda;
                }
            }
            setVendasReais(mapa);
        }).catch(() => {
            if (vivo) {
                setVendasReais({});
            }
        }).finally(() => {
            if (vivo) {
                setVendasProntas(true);
            }
        });
        return () => {
            vivo = false;
        };
    }, [numerosPedidos]);

    function fichaPedido(pedido, indice) {
        const ehOrcamento = pedido.situacao === "Orçamento";
        const real = ehOrcamento ? null : vendasReais[String(pedido.id || "").replace(/^#/, "")];
        const numero = real?.numero || pedido.id;
        const valorLocal = String(pedido.valor || "");
        const valorCadastro = valorLocal.includes("R$") ? valorLocal : `R$ ${valorLocal || "0,00"}`;
        return {
            numero,
            titulo: tituloDaVenda(real) || pedido.titulo,
            valor: real ? moedaPedido(real.valor) : (ehOrcamento || vendasProntas ? valorCadastro : "…"),
            situacao: ehOrcamento ? "Orçamento" : (real ? rotuloStatusPedido(real.status) : (vendasProntas ? situacaoPedido(pedido, sel, indice) : "")),
            href: ehOrcamento
                ? `${ROTAS.ORCAMENTOS}?q=${encodeURIComponent(numero)}`
                : rotaDaVenda(numero)
        };
    }

    useEffect(() => {
        if (fundo.current) {
            fundo.current.scrollTop = fundo.current.scrollHeight;
        }
    }, [sel?.id, sel?.mensagens?.length, sel?.digitando]);

    useEffect(() => {
        statusChatGpt()
            .then((status) => setIaPronta(Boolean(status?.configurado)))
            .catch(() => setIaPronta(false));
    }, []);

    useEffect(() => {
        if (!menuResposta) {
            return undefined;
        }
        function fechar(evento) {
            if (evento.target.closest(".crm-resposta")) {
                return;
            }
            setMenuResposta(false);
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [menuResposta]);

    useEffect(() => {
        if (!menuMais) {
            return undefined;
        }
        function fechar(evento) {
            if (evento.target.closest(".crm-chat-tools")) {
                return;
            }
            setMenuMais(false);
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [menuMais]);

    useEffect(() => {
        setBuscaChat(null);
        setMenuMais(false);
        setResumoIa("");
    }, [sel?.id]);

    useEffect(() => {
        if (!sel || modoResposta === "minha") {
            return undefined;
        }
        let vivo = true;
        const locais = sugestoesDaConversa(sel, minhasRespostas);
        setSugestoesProntas(locais);
        if (modoResposta === "agente" && locais[0]) {
            setRascunho(locais[0].texto);
        }
        setGerandoResposta(true);
        const historico = mensagensOrdenadas(sel).slice(-8)
            .map((msg) => `${msg.de === "loja" ? "Atendente" : "Cliente"}: ${msg.texto}`)
            .join("\n");
        const pedido = modoResposta === "agente"
            ? "Escreva uma única resposta curta de WhatsApp, em português, pronta para enviar. Sem aspas e sem explicação."
            : "Escreva exatamente 3 respostas curtas de WhatsApp, em português, uma por linha, sem numeração e sem explicação.";
        conversarChatGpt([{ role: "user", content: `${pedido}\n\nConversa:\n${historico || "Sem mensagens."}` }])
            .then((res) => {
                if (!vivo || !res?.ok || !res.resposta) {
                    return;
                }
                if (modoResposta === "agente") {
                    const texto = String(res.resposta).split("\n").map((linha) => linha.trim()).find(Boolean);
                    if (texto) {
                        setRascunho(texto);
                    }
                    return;
                }
                const linhas = linhasSugestao(res.resposta);
                if (linhas.length) {
                    setSugestoesProntas(linhas.map((texto, indice) => ({
                        id: `ia-${indice}`,
                        nome: texto.length > 42 ? `${texto.slice(0, 42)}…` : texto,
                        texto
                    })));
                }
            })
            .catch(() => {
                /* mantém as respostas salvas */
            })
            .finally(() => {
                if (vivo) {
                    setGerandoResposta(false);
                }
            });
        return () => {
            vivo = false;
        };
    }, [sel?.id, modoResposta, minhasRespostas]);

    useEffect(() => {
        let vivo = true;
        async function atualizarStatus() {
            try {
                const st = await statusWhatsapp();
                if (!vivo) {
                    return;
                }
                setConta((atual) => ({
                    ...atual,
                    conectado: Boolean(st.conectado),
                    conectadoEm: st.conectado ? (atual.conectadoEm || new Date().toISOString()) : atual.conectadoEm
                }));
                if (st.conectado) {
                    marcarIntegracaoWhatsapp(true);
                    const eventos = await mensagensWhatsapp();
                    if (vivo) {
                        setInbox((atual) => mesclarMensagensZapi(atual, eventos));
                    }
                }
            } catch {
                /* o CRM segue com as conversas já carregadas */
            }
        }
        atualizarStatus();
        const id = window.setInterval(atualizarStatus, 12000);
        return () => {
            vivo = false;
            window.clearInterval(id);
        };
    }, []);

    async function enviar(textoLivre) {
        const texto = (textoLivre || rascunho).trim();
        if (!texto || !sel) {
            return;
        }
        const msg = {
            id: novoId("m"),
            de: "loja",
            texto,
            em: new Date().toISOString(),
            autorNome: atendente.nome,
            autorSetor: atendente.cargo,
            autorFoto: String(atendente.foto || "").startsWith("data:") ? "" : atendente.foto
        };
        setInbox((atual) =>
            atual.map((item) => (item.id === sel.id
                ? { ...item, naoLidas: 0, digitando: false, mensagens: [...item.mensagens, msg] }
                : item))
        );
        setRascunho("");
        if ((sel.canal || "whatsapp") !== "whatsapp") {
            return;
        }
        try {
            const resp = await enviarWhatsapp(sel.telefone, texto);
            if (resp && resp.ok === false) {
                window.alert(resp.mensagem || "WhatsApp não enviou. Conecte o aparelho em Integrações → WhatsApp.");
            }
        } catch {
            window.alert("WhatsApp não enviou. Conecte o aparelho em Integrações → WhatsApp.");
        }
    }

    function abrirConversa(conversa) {
        setSelId(conversa.id);
        setCanalSelecionado(conversa.canal || "whatsapp");
        setMenuMais(false);
        setPainelAberto(false);
        setInbox((atual) => atual.map((item) => (item.id === conversa.id ? { ...item, naoLidas: 0 } : item)));
    }

    function iniciarCom(contato) {
        const conversa = conversaDeContato(inbox, contato);
        conversa.canal = canalSelecionado;
        setInbox((atual) => (atual.some((item) => item.id === conversa.id) ? atual : [conversa, ...atual]));
        setSelId(conversa.id);
        setNova(false);
        setPainelAberto(false);
    }

    function incluirAssunto() {
        if (!sel) {
            return;
        }
        setAssuntos((atual) => [{
            id: novoId("as"),
            titulo: `Atendimento — ${sel.nome}`,
            contatoId: sel.contatoId,
            contato: sel.nome,
            estagio: "novo",
            canal: canalSelecionado,
            valor: "",
            atualizado: new Date().toISOString()
        }, ...atual]);
        setMenuMais(false);
    }

    function toggleFavorita() {
        if (!sel) {
            return;
        }
        setInbox((atual) => atual.map((item) => (item.id === sel.id ? { ...item, favorita: !item.favorita } : item)));
    }

    function etiquetasAtuais() {
        if (!sel) {
            return [];
        }
        return Array.isArray(sel.etiquetas) ? sel.etiquetas : etiquetasPadrao(sel);
    }

    function gravarEtiquetas(lista) {
        atualizarSel({ etiquetas: lista });
        setTagEdit(null);
        setTagTexto("");
    }

    function salvarEtiqueta(indice) {
        const nome = tagTexto.trim();
        const lista = [...etiquetasAtuais()];
        if (!nome) {
            lista.splice(indice, 1);
        } else {
            lista[indice] = nome;
        }
        gravarEtiquetas(lista);
    }

    function removerEtiqueta(indice) {
        gravarEtiquetas(etiquetasAtuais().filter((_, item) => item !== indice));
    }

    function adicionarEtiqueta() {
        const nome = tagTexto.trim();
        if (!nome) {
            setTagEdit(null);
            setTagTexto("");
            return;
        }
        const lista = etiquetasAtuais();
        gravarEtiquetas(lista.includes(nome) ? lista : [...lista, nome]);
    }

    function finalizar() {
        if (!sel) {
            return;
        }
        setInbox((atual) => atual.map((item) => (item.id === sel.id ? { ...item, status: "resolvida" } : item)));
        setMenuMais(false);
    }

    function mudarLista(status) {
        if (!sel) {
            return;
        }
        setInbox((atual) => atual.map((item) => (item.id === sel.id ? { ...item, status } : item)));
        setMenuMais(false);
    }

    function silenciarConversa() {
        if (!sel) {
            return;
        }
        setInbox((atual) => atual.map((item) => (item.id === sel.id ? { ...item, silenciada: !item.silenciada } : item)));
        setMenuMais(false);
    }

    function exportarConversa() {
        if (!sel) {
            return;
        }
        const linhas = mensagensOrdenadas(sel).map((msg) => (
            `${horaMsg(msg.em)} ${msg.de === "loja" ? "Loja" : sel.nome}: ${msg.texto}`
        ));
        const arquivo = new Blob(
            [[sel.nome, sel.telefone || "", "", ...linhas].join("\n")],
            { type: "text/plain;charset=utf-8" }
        );
        const url = URL.createObjectURL(arquivo);
        const link = document.createElement("a");
        link.href = url;
        link.download = `conversa-${String(sel.nome || "cliente").replace(/\s+/g, "-").toLowerCase()}.txt`;
        link.click();
        URL.revokeObjectURL(url);
        setMenuMais(false);
    }

    function limparConversa() {
        if (!sel || !window.confirm("Limpar as mensagens desta conversa?")) {
            return;
        }
        setInbox((atual) => atual.map((item) => (item.id === sel.id ? { ...item, mensagens: [] } : item)));
        setMenuMais(false);
    }

    function apagarConversa() {
        if (!sel || !window.confirm(`Apagar a conversa com ${sel.nome}?`)) {
            return;
        }
        setInbox((atual) => atual.filter((item) => item.id !== sel.id));
        setSelId("");
        setMenuMais(false);
    }

    function pesquisarConversa() {
        setMenuMais(false);
        setBuscaChat("");
        window.setTimeout(() => buscaChatRef.current?.focus(), 0);
    }

    function enviarCatalogo() {
        const url = `${window.location.origin}/loja`;
        enviar(`Olá! Segue o catálogo da Tem de Tudo: ${url}`);
    }

    function usarSugestao(texto) {
        setRascunho(texto);
        campoMsg.current?.focus();
    }

    function salvarRespostaAtual() {
        const texto = rascunho.trim();
        if (!texto) {
            window.alert("Escreva a resposta antes de salvar.");
            return;
        }
        const nome = window.prompt("Nome desta resposta", "Minha resposta");
        if (!nome?.trim()) {
            return;
        }
        setMinhasRespostas((atual) => {
            const proxima = [{ id: novoId("resp"), nome: nome.trim(), texto }, ...atual];
            gravarMinhasRespostas(proxima);
            return proxima;
        });
    }

    function escolherModo(id) {
        setModoResposta(id);
        setMenuResposta(false);
        setClip(false);
    }

    function criarLembrete() {
        if (!sel) {
            return;
        }
        const texto = window.prompt("Lembrete deste atendimento");
        if (!texto?.trim()) {
            return;
        }
        const linha = `Lembrete (${new Date().toLocaleString("pt-BR")}): ${texto.trim()}`;
        setInbox((atual) => atual.map((item) => (
            item.id === sel.id
                ? { ...item, observacao: item.observacao ? `${item.observacao}\n${linha}` : linha }
                : item
        )));
        setPainel("observacoes");
        setPainelAberto(true);
    }

    function atualizarSel(parcial) {
        if (!sel) {
            return;
        }
        setInbox((atual) => atual.map((item) => (item.id === sel.id ? { ...item, ...parcial } : item)));
    }

    function assumir() {
        atualizarSel({
            responsavel: atendente.nome,
            setor: "E-commerce",
            assumidoEm: new Date().toISOString(),
            status: "atendimento",
            prioridade: sel?.prioridade || PRIORIDADES.find((item) => item.nome === prioridadeDe(sel))?.id || "normal",
            etapa: sel?.etapa && sel.etapa !== "contato" ? sel.etapa : "assumido"
        });
    }

    function distribuir() {
        if (!sel) {
            return;
        }
        const setor = setorDe(sel);
        const carga = (nome) => inbox.filter((item) => item.status !== "resolvida" && item.responsavel === nome).length;
        const doSetor = EQUIPE_CRM.filter((pessoa) => pessoa.setor === setor);
        const pool = doSetor.length ? doSetor : EQUIPE_CRM;
        const escolhido = [...pool].sort((a, b) => carga(a.nome) - carga(b.nome))[0];
        atualizarSel({
            responsavel: escolhido.nome,
            setor: escolhido.setor,
            assumidoEm: sel.assumidoEm || new Date().toISOString(),
            status: "atendimento",
            prioridade: sel.prioridade || PRIORIDADES.find((item) => item.nome === prioridadeDe(sel))?.id || "normal",
            etapa: sel.etapa && sel.etapa !== "contato" ? sel.etapa : "assumido"
        });
    }

    function abrirOrcamento() {
        if (!sel) {
            return;
        }
        setOrcamento({
            titulo: "",
            qtd: "1",
            valor: "",
            cliente: sel.nome || "",
            vendedor: atendente.nome || ""
        });
        setErroOrcamento("");
        setPopupOrcamento(true);
    }

    async function gerarOrcamento(evento) {
        evento.preventDefault();
        if (!sel || salvandoOrcamento) {
            return;
        }
        const titulo = orcamento.titulo.trim();
        const cliente = (orcamento.cliente || sel.nome || "").trim();
        if (!titulo || !cliente) {
            setErroOrcamento("Informe o cliente e o que será orçado.");
            return;
        }
        const qtd = orcamento.qtd || "1";
        const textoValor = String(orcamento.valor || "").trim();
        const valorNumero = Number(textoValor.includes(",") ? textoValor.replace(/\./g, "").replace(",", ".") : textoValor);
        if (!Number.isFinite(valorNumero)) {
            setErroOrcamento("Informe o valor do orçamento.");
            return;
        }
        setSalvandoOrcamento(true);
        setErroOrcamento("");
        try {
            const salvo = await salvarOrcamento({
                cliente,
                clienteId: sel.contatoId || null,
                valor: valorNumero,
                vendedor: orcamento.vendedor || atendente.nome || "",
                status: "orcamento",
                observacoes: `${qtd}× ${titulo}`
            });
            const numero = salvo.numero || String(salvo.id);
            const valorTxt = valorNumero.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const pedido = {
                id: numero,
                titulo: `${qtd}× ${titulo}`,
                valor: valorTxt,
                qtd,
                situacao: "Orçamento",
                orcamentoId: salvo.id
            };
            atualizarSel({
                pedidos: [pedido, ...(sel.pedidos || [])],
                etapa: "orcamento",
                tags: [...new Set([...(sel.tags || []), "Orçamento"])]
            });
            enviar(`Olá! Segue o orçamento #${numero}: ${pedido.titulo} por R$ ${valorTxt}. Posso transformar em pedido?`);
            setPopupOrcamento(false);
            setPainel("pedidos");
            setPainelAberto(true);
        } catch {
            setErroOrcamento("Não foi possível gravar na tela de orçamentos.");
        } finally {
            setSalvandoOrcamento(false);
        }
    }

    function converterPedido() {
        if (!sel) {
            return;
        }
        const pedidos = (sel.pedidos || []).map((pedido, indice) => (
            indice === 0 ? { ...pedido, situacao: "Pedido" } : pedido
        ));
        const numero = pedidos[0]?.id || String(Date.now()).slice(-4);
        atualizarSel({
            pedidos: pedidos.length ? pedidos : [{ id: numero, titulo: "Pedido do atendimento", valor: "0,00", situacao: "Pedido" }],
            etapa: "pedido",
            tags: [...new Set([...(sel.tags || []), "Aguardando pagamento"])]
        });
        enviar(`Seu orçamento virou o pedido #${numero}. Assim que o pagamento confirmar, ele entra em produção.`);
    }

    function marcarEntrega(fase) {
        const etapa = ETAPAS_ENTREGA.find((item) => item.id === fase);
        if (!etapa || !sel) {
            return;
        }
        const pedidos = (sel.pedidos || []).map((pedido, indice) => (
            indice === 0 ? { ...pedido, situacao: fase === "entregue" ? "Entregue" : "Pedido" } : pedido
        ));
        atualizarSel({
            entrega: fase,
            etapa: "entrega",
            status: fase === "entregue" ? "resolvida" : sel.status,
            pedidos
        });
        enviar(etapa.texto);
    }

    async function resumirComIa() {
        if (!sel) {
            return;
        }
        setResumindo(true);
        const historico = mensagensOrdenadas(sel).slice(-12)
            .map((msg) => `${msg.de === "loja" ? "Atendente" : "Cliente"}: ${msg.texto}`)
            .join("\n");
        try {
            const res = await conversarChatGpt([{
                role: "user",
                content: `Resuma em duas frases, em português, o que o cliente quer e o próximo passo comercial.\n\n${historico}`
            }]);
            setResumoIa(res?.ok && res.resposta ? String(res.resposta).trim() : resumoConversa(sel));
        } catch {
            setResumoIa(resumoConversa(sel));
        } finally {
            setResumindo(false);
        }
    }

    const desempenho = useMemo(() => {
        const nomes = [...new Set([...EQUIPE_CRM.map((pessoa) => pessoa.nome), ...inbox.map((item) => item.responsavel).filter(Boolean)])];
        return nomes.map((nome) => {
            const itens = inbox.filter((item) => item.responsavel === nome);
            const pares = paresResposta(itens);
            const tempo = pares.length ? Math.round(pares.reduce((soma, item) => soma + item, 0) / pares.length) : null;
            const vendas = itens.reduce((total, item) => total + (item.pedidos || []).reduce((soma, pedido) => soma + valorNumero(pedido.valor), 0), 0);
            const comVenda = itens.filter((item) => (item.pedidos || []).length).length;
            return {
                nome,
                setor: EQUIPE_CRM.find((pessoa) => pessoa.nome === nome)?.setor || "E-commerce",
                atendimentos: itens.length,
                conversoes: comVenda,
                tempo,
                vendas
            };
        }).concat((() => {
            const itens = inbox.filter((item) => !item.responsavel);
            if (!itens.length) {
                return [];
            }
            const pares = paresResposta(itens);
            const vendas = itens.reduce((total, item) => total + (item.pedidos || []).reduce((soma, pedido) => soma + valorNumero(pedido.valor), 0), 0);
            return [{
                nome: "Sem responsável",
                setor: "—",
                atendimentos: itens.length,
                conversoes: itens.filter((item) => (item.pedidos || []).length).length,
                tempo: pares.length ? Math.round(pares.reduce((soma, item) => soma + item, 0) / pares.length) : null,
                vendas
            }];
        })());
    }, [inbox]);

    const aba = params.get("aba") || "atendimento";
    const perguntas = aba === "perguntas";
    const painelDesempenho = aba === "desempenho";

    largurasRef.current = larguras;

    function ajustarLargura(lado, evento) {
        evento.preventDefault();
        const inicioX = evento.clientX;
        const inicio = largurasRef.current[lado];
        const minimo = lado === "lista" ? 240 : 260;
        function mover(ev) {
            const delta = ev.clientX - inicioX;
            const proxima = lado === "lista" ? inicio + delta : inicio - delta;
            setLarguras((atual) => {
                const novo = { ...atual, [lado]: limitarLargura(proxima, minimo, inicio) };
                largurasRef.current = novo;
                return novo;
            });
        }
        function soltar() {
            window.removeEventListener("pointermove", mover);
            window.removeEventListener("pointerup", soltar);
            try {
                localStorage.setItem(LARGURAS_CRM_KEY, JSON.stringify(largurasRef.current));
            } catch {
                /* a largura continua nesta sessão */
            }
        }
        window.addEventListener("pointermove", mover);
        window.addEventListener("pointerup", soltar);
    }

    const canalAberto = CANAIS_CRM.find((canal) => canal.id === (sel?.canal || "whatsapp")) || CANAIS_CRM[0];
    const IconeCanal = canalAberto.icone;
    const pedidoNovo = sel?.contatoId ? `${ROTAS.PEDIDO_VENDA}?contato=${sel.contatoId}&novo=1#add` : `${ROTAS.PEDIDO_VENDA}#list`;

    return (
        <div className="crm-page">
            {perguntas ? <CrmPerguntas /> : painelDesempenho ? (
                <section className="crm-desempenho">
                    <table>
                        <thead>
                            <tr>
                                <th>Atendente</th>
                                <th>Setor</th>
                                <th>Atendimentos</th>
                                <th>Conversões</th>
                                <th>Tempo médio</th>
                                <th>Vendas</th>
                            </tr>
                        </thead>
                        <tbody>
                            {desempenho.map((linha) => (
                                <tr key={linha.nome}>
                                    <td>{linha.nome}</td>
                                    <td>{linha.setor}</td>
                                    <td>{linha.atendimentos}</td>
                                    <td>{linha.conversoes}</td>
                                    <td>{duracaoCurta(linha.tempo)}</td>
                                    <td>{moeda(linha.vendas)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            ) : <>

            <div className="crm-top">
                <div className="crm-canais" role="tablist" aria-label="Canais">
                    {canaisVisiveis.map((canal) => {
                        const Icone = canal.icone;
                        const ativo = canalSelecionado === canal.id;
                        const total = contagemCanal[canal.id] || 0;
                        return (
                            <button
                                key={canal.id}
                                type="button"
                                className={`crm-canal ${canal.classe}${ativo ? " is-active" : ""}`}
                                onClick={() => {
                                    setCanalSelecionado(canal.id);
                                    const primeira = inbox.find((item) => (item.canal || "whatsapp") === canal.id);
                                    if (primeira) {
                                        setSelId(primeira.id);
                                    }
                                }}
                            >
                                <Icone size={15} />
                                {canal.nome}
                                {total ? <b>{total}</b> : null}
                            </button>
                        );
                    })}
                    {!canaisVisiveis.length ? (
                        <p className="crm-canais-vazio">
                            Nenhum canal ativo. <Link to={ROTAS.INTEGRACOES}>Ative em Integrações</Link>.
                        </p>
                    ) : null}
                </div>
            </div>

            <div
                className="crm-inbox"
                style={{ gridTemplateColumns: painelAberto ? `${larguras.lista}px minmax(0, 1fr) ${larguras.lado}px` : `${larguras.lista}px minmax(0, 1fr)` }}
            >
                <section className="crm-col crm-lista-col">
                    <header className="crm-col-title">
                        <h3>Conversas ({lista.length})</h3>
                        <button type="button" className="crm-nova-btn" onClick={() => setNova(true)} aria-label="Nova conversa">
                            <Plus size={16} />
                        </button>
                    </header>
                    <div className="crm-busca">
                        <Search size={14} />
                        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar conversa, cliente ou pedido..." />
                        <button type="button" className="crm-icon-btn" aria-label="Filtrar conversas" onClick={() => setFiltroStatus((atual) => (atual === "todas" ? "aberta" : "todas"))}>
                            <Filter size={14} />
                        </button>
                    </div>
                    <div className="crm-status-tabs">
                        {STATUS_CONVERSA.map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                className={filtroStatus === s.id ? "is-on" : ""}
                                onClick={() => setFiltroStatus(s.id)}
                            >
                                {s.label}
                                <em>{contagens[s.id] || 0}</em>
                            </button>
                        ))}
                    </div>
                    <div className="crm-lista">
                        {listaPagina.length ? listaPagina.map((item) => {
                            const fim = ultima(item);
                            const selo = seloLista(item);
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    className={`crm-item${sel?.id === item.id ? " is-on" : ""}`}
                                    onClick={() => abrirConversa(item)}
                                >
                                    <span className={`crm-avatar is-${String(item.iniciais || "cl").toLowerCase()}`}>{item.iniciais}</span>
                                    <span className="crm-item-body">
                                        <strong>{item.nome}</strong>
                                        <em>{fim?.texto || "Sem mensagens"}</em>
                                    </span>
                                    <span className="crm-item-end">
                                        <span className="crm-item-hora">
                                            <small>{fim ? horaLista(fim.em) : ""}</small>
                                            {item.naoLidas ? <b className="crm-nao-lidas">{item.naoLidas}</b> : null}
                                        </span>
                                        {selo ? <em className={`crm-selo is-${selo.classe}`}>{selo.texto}</em> : null}
                                    </span>
                                </button>
                            );
                        }) : (
                            <p className="crm-empty">Nenhuma conversa neste filtro.</p>
                        )}
                    </div>
                    {paginas > 1 ? (
                        <div className="crm-pager">
                            {Array.from({ length: paginas }, (_, indice) => indice + 1).map((numero) => (
                                <button
                                    key={numero}
                                    type="button"
                                    className={numero === paginaAtual ? "is-on" : ""}
                                    onClick={() => setPagina(numero)}
                                >
                                    {numero}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </section>

                <section className="crm-col crm-chat-col">
                    {sel ? (
                        <>
                            <header className="crm-chat-head">
                                <div className="crm-chat-top">
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        className={`crm-chat-client${painelAberto ? " is-on" : ""}`}
                                        aria-expanded={painelAberto}
                                        aria-label={painelAberto ? "Fechar dados do cliente" : "Abrir dados do cliente"}
                                        onClick={() => {
                                            setPainelAberto((aberto) => {
                                                if (!aberto) setPainel("cliente");
                                                return !aberto;
                                            });
                                        }}
                                    >
                                    <span className={`crm-avatar is-${String(sel.iniciais || "cl").toLowerCase()}`}>{sel.iniciais}</span>
                                    <div>
                                        <span className="crm-chat-nome">
                                            <strong>{sel.nome}</strong>
                                            <em className={`crm-mini-canal ${canalAberto.classe}`}>
                                                <IconeCanal size={12} />
                                                {canalAberto.nome}
                                            </em>
                                        </span>
                                        <span className="crm-chat-sub">
                                            {sel.telefone}
                                            {sel.silenciada ? <em className="crm-silenciada">silenciada</em> : null}
                                        </span>
                                    </div>
                                    </div>
                                <div className="crm-chat-tools">
                                    <button type="button" className={sel.favorita ? "is-on" : ""} onClick={toggleFavorita} aria-label="Favoritar">
                                        <Star size={16} />
                                    </button>
                                    <button type="button" aria-label="Atribuir" onClick={() => setMenuAtribuir((aberto) => !aberto)}>
                                        <UserPlus size={16} />
                                    </button>
                                    {menuAtribuir ? (
                                        <div className="crm-mais-menu is-atribuir">
                                            <button type="button" onClick={() => { assumir(); setMenuAtribuir(false); }}>Assumir conversa</button>
                                            <button type="button" onClick={() => { distribuir(); setMenuAtribuir(false); }}>Distribuir</button>
                                            <button type="button" onClick={() => { incluirAssunto(); setMenuAtribuir(false); }}>Criar tarefa</button>
                                        </div>
                                    ) : null}
                                    <button type="button" aria-label="Mais" onClick={() => setMenuMais((v) => !v)}>
                                        <MoreVertical size={16} />
                                    </button>
                                    {menuMais ? (
                                        <div className="crm-mais-menu">
                                            {sel.contatoId ? (
                                                <Link to={rotaContato(sel.contatoId)} onClick={() => setMenuMais(false)}>
                                                    <User size={15} /> Dados do contato
                                                </Link>
                                            ) : (
                                                <button type="button" onClick={() => { setPainel("cliente"); setPainelAberto(true); setMenuMais(false); }}>
                                                    <User size={15} /> Dados do contato
                                                </button>
                                            )}
                                            <button type="button" onClick={pesquisarConversa}>
                                                <Search size={15} /> Pesquisar
                                            </button>
                                            <button type="button" onClick={() => { toggleFavorita(); setMenuMais(false); }}>
                                                <Star size={15} /> {sel.favorita ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                                            </button>
                                            <button type="button" onClick={silenciarConversa}>
                                                <BellOff size={15} /> {sel.silenciada ? "Ativar notificações" : "Silenciar notificações"}
                                            </button>
                                            <div className="crm-mais-listas">
                                                <span>Mudar lista</span>
                                                <div>
                                                    {STATUS_CONVERSA.filter((item) => item.id !== "todas").map((item) => (
                                                        <button
                                                            key={item.id}
                                                            type="button"
                                                            className={sel.status === item.id ? "is-on" : ""}
                                                            onClick={() => mudarLista(item.id)}
                                                        >
                                                            {item.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <button type="button" onClick={exportarConversa}>
                                                <Download size={15} /> Exportar conversa
                                            </button>
                                            <button type="button" onClick={finalizar}>
                                                <Check size={15} /> Fechar conversa
                                            </button>
                                            <div className="crm-mais-sep" />
                                            <button type="button" onClick={limparConversa}>
                                                <Eraser size={15} /> Limpar conversa
                                            </button>
                                            <button type="button" className="is-danger" onClick={apagarConversa}>
                                                <Trash2 size={15} /> Apagar conversa
                                            </button>
                                        </div>
                                    ) : null}
                                </div>
                                </div>
                                <div className="crm-chat-meta">
                                    <span>Responsável: {(sel.responsavel || "—").split(" ")[0]}</span>
                                    <span>Equipe: {sel.setor || setorDe(sel)}</span>
                                    <label className={`crm-prio is-${prioridadeClasse(sel)}`}>
                                        Prioridade:
                                        <select
                                            value={sel.prioridade || PRIORIDADES.find((item) => item.nome === prioridadeDe(sel))?.id || "normal"}
                                            onChange={(evento) => atualizarSel({ prioridade: evento.target.value })}
                                            aria-label="Prioridade"
                                        >
                                            {PRIORIDADES.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
                                        </select>
                                    </label>
                                </div>
                                <div className="crm-chat-tags">
                                    {etiquetas.map((tag, indice) => (
                                        <span key={`${tag}-${indice}`} className={`crm-tag is-${classeTag(tag)}`}>
                                            {tagEdit === indice ? (
                                                <input
                                                    className="crm-tag-input"
                                                    value={tagTexto}
                                                    autoFocus
                                                    aria-label="Editar tag"
                                                    onChange={(evento) => setTagTexto(evento.target.value)}
                                                    onBlur={() => salvarEtiqueta(indice)}
                                                    onKeyDown={(evento) => {
                                                        if (evento.key === "Enter") {
                                                            evento.preventDefault();
                                                            salvarEtiqueta(indice);
                                                        }
                                                        if (evento.key === "Escape") {
                                                            setTagEdit(null);
                                                            setTagTexto("");
                                                        }
                                                    }}
                                                />
                                            ) : (
                                                <button type="button" className="crm-tag-nome" onClick={() => { setTagEdit(indice); setTagTexto(tag); }}>
                                                    {tag}
                                                </button>
                                            )}
                                            {tagEdit === indice ? null : (
                                                <button type="button" className="crm-tag-x" aria-label={`Remover ${tag}`} onClick={() => removerEtiqueta(indice)}>×</button>
                                            )}
                                        </span>
                                    ))}
                                    {tagEdit === "nova" ? (
                                        <input
                                            className="crm-tag-input"
                                            value={tagTexto}
                                            autoFocus
                                            aria-label="Nova tag"
                                            placeholder="Nova tag"
                                            onChange={(evento) => setTagTexto(evento.target.value)}
                                            onBlur={adicionarEtiqueta}
                                            onKeyDown={(evento) => {
                                                if (evento.key === "Enter") {
                                                    evento.preventDefault();
                                                    adicionarEtiqueta();
                                                }
                                                if (evento.key === "Escape") {
                                                    setTagEdit(null);
                                                    setTagTexto("");
                                                }
                                            }}
                                        />
                                    ) : (
                                        <button type="button" className="crm-tag-add" onClick={() => { setTagEdit("nova"); setTagTexto(""); }} aria-label="Nova tag">
                                            <Plus size={12} />
                                        </button>
                                    )}
                                </div>
                            </header>
                            {buscaChat !== null ? (
                                <div className="crm-chat-busca">
                                    <Search size={14} />
                                    <input
                                        ref={buscaChatRef}
                                        value={buscaChat}
                                        onChange={(evento) => setBuscaChat(evento.target.value)}
                                        placeholder="Pesquisar nesta conversa"
                                    />
                                    <button type="button" onClick={() => setBuscaChat(null)} aria-label="Fechar busca">×</button>
                                </div>
                            ) : null}
                            {esperaMinutos(sel) >= 8 ? (
                                <div className={`crm-espera${atrasada(sel) ? " is-sla" : ""}`}>
                                    <Clock size={15} />
                                    <span>Aguardando resposta há {esperaCurta(esperaMinutos(sel))}.</span>
                                    <button type="button" onClick={() => campoMsg.current?.focus()}>Responder agora</button>
                                </div>
                            ) : null}
                            <div className="crm-chat" ref={fundo}>
                                {mensagensOrdenadas(sel).map((msg, indice, msgs) => {
                                    const dia = new Date(msg.em).toDateString();
                                    const anterior = indice ? new Date(msgs[indice - 1].em).toDateString() : "";
                                    const termo = (buscaChat || "").trim().toLowerCase();
                                    const fora = termo && !String(msg.texto || "").toLowerCase().includes(termo);
                                    const daLoja = msg.de === "loja";
                                    const nomeAutor = daLoja ? (msg.autorNome || atendente.nome) : sel.nome;
                                    const setorAutor = daLoja ? (msg.autorSetor || atendente.cargo) : "";
                                    const fotoAutor = daLoja
                                        ? ((typeof msg.autorFoto === "string" ? msg.autorFoto : "") || (nomeAutor === atendente.nome ? atendente.foto : ""))
                                        : "";
                                    const iniciaisAutor = daLoja ? iniciaisDeNome(nomeAutor) : (sel.iniciais || iniciaisDeNome(sel.nome));
                                    return (
                                        <Fragment key={msg.id}>
                                            {dia !== anterior ? <div className="crm-dia">{rotuloDia(msg.em)}</div> : null}
                                            <div className={`crm-msg-bloco${daLoja ? "" : " is-in"}${fora ? " is-dim" : ""}`}>
                                                <div className="crm-msg-autor">
                                                    {fotoAutor ? <img src={fotoAutor} alt="" /> : <span className="crm-msg-iniciais">{iniciaisAutor}</span>}
                                                    <div>
                                                        <strong>
                                                            {nomeAutor}
                                                            {daLoja ? <em><i /> Online</em> : null}
                                                        </strong>
                                                        {setorAutor ? <span>{setorAutor}</span> : null}
                                                    </div>
                                                </div>
                                                <article className={`crm-msg${daLoja ? " is-out" : " is-in"}`}>
                                                    {msg.texto}
                                                    <small>
                                                        {horaMsg(msg.em)}
                                                        {daLoja ? <CheckCheck size={12} /> : null}
                                                    </small>
                                                </article>
                                            </div>
                                        </Fragment>
                                    );
                                })}
                                {sel.digitando ? (
                                    <div className="crm-typing">
                                        {atendente.foto ? <img src={atendente.foto} alt="" /> : <span className="crm-msg-iniciais">{atendente.iniciais}</span>}
                                        <div>
                                            <strong>{atendente.nome}</strong>
                                            {atendente.cargo ? <span>{atendente.cargo}</span> : null}
                                            <em>digitando...</em>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                            <div className="crm-composer">
                                <div className="crm-sugestoes">
                                    <strong>Respostas rápidas</strong>
                                    <div className="crm-chips">
                                        {RESPOSTAS_RAPIDAS.map((item) => (
                                            <button key={item.id} type="button" onClick={() => usarSugestao(item.texto)}>
                                                {item.nome}
                                            </button>
                                        ))}
                                        <button type="button" onClick={salvarRespostaAtual}>salvar esta</button>
                                    </div>
                                </div>
                                {modoResposta === "sugestoes" ? (
                                    <div className="crm-sugestoes">
                                        <strong><Zap size={13} /> {gerandoResposta ? "Pensando na resposta…" : "Sugestões desta conversa"}</strong>
                                        <div className="crm-chips">
                                            {sugestoesProntas.map((item) => (
                                                <button key={item.id} type="button" onClick={() => usarSugestao(item.texto)}>
                                                    {item.nome}
                                                </button>
                                            ))}
                                        </div>
                                        {!iaPronta ? <p>Sem ChatGPT conectado: estas saem das respostas salvas. Conecte em Integrações.</p> : null}
                                    </div>
                                ) : null}
                                {modoResposta === "agente" ? (
                                    <div className="crm-sugestoes">
                                        <strong><Zap size={13} /> {gerandoResposta ? "Escrevendo a resposta…" : "Resposta pronta para você enviar"}</strong>
                                        {!iaPronta ? <p>Sem ChatGPT conectado: usei uma resposta salva. Conecte em Integrações para o agente escrever.</p> : null}
                                    </div>
                                ) : null}
                                <form
                                    className="crm-send"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        enviar();
                                    }}
                                >
                                    <div className="crm-clip">
                                        <button
                                            type="button"
                                            className={`crm-icon-btn${clip ? " is-on" : ""}`}
                                            onClick={() => setClip((aberto) => !aberto)}
                                            aria-label="Anexar"
                                            aria-expanded={clip}
                                        >
                                            <Paperclip size={16} />
                                        </button>
                                        {clip ? (
                                            <div className="crm-clip-menu" role="menu">
                                                <button type="button" onClick={() => { setClip(false); usarSugestao(`Olá! Segue o catálogo da Tem de Tudo: ${window.location.origin}/loja`); }}>
                                                    <BookOpen size={16} color="#16a34a" /> Catálogo
                                                </button>
                                                <button type="button" onClick={() => escolherModo("sugestoes")}>
                                                    <Zap size={16} color="#eab308" /> Resposta rápida
                                                </button>
                                                <button type="button" onClick={() => { setClip(false); usarSugestao(textoPix(sel)); }}>
                                                    <QrCode size={16} color="#16a34a" /> Pix
                                                </button>
                                                <button type="button" onClick={() => { setClip(false); usarSugestao(textoCobranca(sel)); }}>
                                                    <BadgeDollarSign size={16} color="#2563eb" /> Cobrar
                                                </button>
                                                <button type="button" onClick={() => { setClip(false); usarSugestao(textoContatoLoja()); }}>
                                                    <Contact size={16} color="#0ea5e9" /> Contato
                                                </button>
                                            </div>
                                        ) : null}
                                    </div>
                                    <button type="button" className="crm-icon-btn" onClick={() => setRascunho((t) => `${t}😊`)} aria-label="Emoji">
                                        <Smile size={16} />
                                    </button>
                                    <div className="crm-resposta">
                                        <button
                                            type="button"
                                            className="crm-resposta-btn"
                                            aria-expanded={menuResposta}
                                            onClick={() => setMenuResposta((aberto) => !aberto)}
                                        >
                                            {MODOS_RESPOSTA.find((item) => item.id === modoResposta)?.nome}
                                            <ChevronDown size={14} />
                                        </button>
                                        {menuResposta ? (
                                            <div className="crm-resposta-menu" role="menu">
                                                {MODOS_RESPOSTA.map((modo) => (
                                                    <button
                                                        key={modo.id}
                                                        type="button"
                                                        className={modoResposta === modo.id ? "is-on" : ""}
                                                        onClick={() => escolherModo(modo.id)}
                                                    >
                                                        <Check size={14} />
                                                        <span>
                                                            <strong>{modo.nome}</strong>
                                                            <small>{modo.detalhe}</small>
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                    <input
                                        ref={campoMsg}
                                        value={rascunho}
                                        onChange={(e) => setRascunho(e.target.value)}
                                        placeholder="Digite uma mensagem..."
                                    />
                                    <button type="button" className="crm-icon-btn" aria-label="Mensagem de voz">
                                        <Mic size={16} />
                                    </button>
                                    <button type="submit" className="crm-send-btn" aria-label="Enviar">
                                        <Send size={16} />
                                    </button>
                                </form>
                            </div>
                        </>
                    ) : (
                        <p className="crm-empty">Escolha uma conversa.</p>
                    )}
                </section>

                {painelAberto ? <aside className="crm-col crm-side">
                    <div className="crm-side-tabs" role="tablist">
                        <button type="button" className={painel === "cliente" ? "is-on" : ""} onClick={() => setPainel("cliente")}>Dados</button>
                        <button type="button" className={painel === "pedidos" ? "is-on" : ""} onClick={() => setPainel("pedidos")}>
                            Pedidos ({(sel?.pedidos || []).length})
                        </button>
                        <button type="button" className={painel === "historico" ? "is-on" : ""} onClick={() => setPainel("historico")}>Histórico</button>
                        <button type="button" className={painel === "observacoes" ? "is-on" : ""} onClick={() => setPainel("observacoes")}>Observações</button>
                        <button type="button" className={painel === "acoes" ? "is-on" : ""} onClick={() => setPainel("acoes")}>Ações Comerciais</button>
                    </div>

                    {sel ? (
                        <>
                            {painel === "cliente" ? (
                                <div className="crm-info">
                                    <h4><User size={14} /> Informações do Cliente</h4>
                                    <ul className="crm-dados">
                                        <li>
                                            <Phone size={14} />
                                            <span>{sel.telefone}</span>
                                            <a className="is-wa" href={linkWhatsApp(sel.telefone)} target="_blank" rel="noopener noreferrer" aria-label="Abrir WhatsApp">
                                                <FaWhatsapp size={14} />
                                            </a>
                                        </li>
                                        <li><Mail size={14} /><span>{sel.email || "—"}</span></li>
                                        <li><MapPin size={14} /><span>{sel.cidade || "—"}</span></li>
                                        <li><CalendarDays size={14} /><span>Cliente desde: {clienteDesde(sel)}</span></li>
                                    </ul>
                                    <div className="crm-resumo">
                                        <h4>Resumo da conversa</h4>
                                        <p>{resumoIa || resumoConversa(sel)}</p>
                                        <button type="button" onClick={resumirComIa} disabled={resumindo}>
                                            {resumindo ? "Resumindo…" : "Resumir com IA"}
                                        </button>
                                    </div>
                                </div>
                            ) : null}
                            {painel === "pedidos" ? (
                                <ul className="crm-pedidos">
                                    {(sel.pedidos || []).length === 0 ? <li>Nenhum pedido neste atendimento.</li> : null}
                                    {(sel.pedidos || []).map((pedido, indice) => {
                                        const ficha = fichaPedido(pedido, indice);
                                        return (
                                            <li key={pedido.id}>
                                                <Link className="crm-pedido-num" to={ficha.href}>#{ficha.numero}</Link>
                                                <span>{ficha.titulo}</span>
                                                <b>{ficha.valor}</b>
                                                {ficha.situacao ? <em className={ficha.situacao === "Em aberto" ? "is-open" : "is-ok"}>{ficha.situacao}</em> : null}
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : null}
                            {painel === "historico" ? (
                                <ul className="crm-pedidos">
                                    {inbox.filter((item) => item.id !== sel.id && (
                                        (sel.telefone && item.telefone === sel.telefone) || item.nome === sel.nome
                                    )).map((item) => {
                                        const canal = CANAIS_CRM.find((entrada) => entrada.id === (item.canal || "whatsapp"));
                                        return (
                                            <li key={item.id}>
                                                <button type="button" onClick={() => abrirConversa(item)}>
                                                    <strong>{canal?.nome || "Canal"}</strong>
                                                    <span>{ultima(item)?.texto || "Sem mensagens"}</span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                    {assuntos.filter((a) => a.contato === sel.nome || Number(a.contatoId) === Number(sel.contatoId)).map((a) => (
                                        <li key={a.id}><span>{a.titulo}</span></li>
                                    ))}
                                    <li><span>{sel.mensagens.length} mensagens neste canal</span></li>
                                </ul>
                            ) : null}
                            {painel === "observacoes" ? (
                                <textarea
                                    className="crm-acc-obs"
                                    value={sel.observacao || ""}
                                    onChange={(e) => setInbox((atual) => atual.map((i) => i.id === sel.id ? { ...i, observacao: e.target.value } : i))}
                                    placeholder="Anotações internas do atendimento"
                                />
                            ) : null}

                            {painel === "acoes" ? (
                            <section className="crm-comerciais">
                                <div className="crm-comerciais-linha">
                                        <button type="button" className="is-primary" onClick={abrirOrcamento}>
                                            <ShoppingBag size={15} /> Gerar Orçamento
                                        </button>
                                        <Link to={pedidoNovo}><ShoppingCart size={15} /> Abrir em Vendas</Link>
                                        <button type="button" onClick={converterPedido}>Converter em pedido</button>
                                    </div>
                                <div className="crm-etapas-grid">
                                    {ETAPAS_ENTREGA.map((etapa) => {
                                        const Icone = ICONES_ENTREGA[etapa.id] || Package;
                                        return (
                                            <button
                                                key={etapa.id}
                                                type="button"
                                                className={sel.entrega === etapa.id ? "is-on" : ""}
                                                onClick={() => marcarEntrega(etapa.id)}
                                            >
                                                <Icone size={16} />
                                                {etapa.nome}
                                            </button>
                                        );
                                    })}
                                </div>
                                <button type="button" className="crm-lembrete" onClick={criarLembrete}>Lembrete</button>
                            </section>
                            ) : null}
                        </>
                    ) : (
                        <p className="crm-empty">Selecione um cliente.</p>
                    )}
                </aside> : null}
                <button
                    type="button"
                    className="crm-resize is-lista"
                    style={{ left: larguras.lista }}
                    aria-label="Ajustar largura das conversas"
                    onPointerDown={(evento) => ajustarLargura("lista", evento)}
                />
                {painelAberto ? (
                <button
                    type="button"
                    className="crm-resize is-lado"
                    style={{ right: larguras.lado }}
                    aria-label="Ajustar largura do painel"
                    onPointerDown={(evento) => ajustarLargura("lado", evento)}
                />
                ) : null}
            </div>
            </>}

            {nova ? (
                <div className="crm-nova" onClick={() => setNova(false)}>
                    <div className="crm-nova-box" onClick={(e) => e.stopPropagation()}>
                        <h3>Nova conversa</h3>
                        <ul>
                            {contatosComWhatsApp().slice(0, 40).map((c) => (
                                <li key={c.id}>
                                    <button type="button" onClick={() => iniciarCom(c)}>
                                        {c.fantasia || c.nome}
                                        <small>{c.celular || c.telefone}</small>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            ) : null}
            {popupOrcamento ? (
                <div className="crm-nova" onClick={() => setPopupOrcamento(false)}>
                    <form className="crm-nova-box crm-orc-popup" onSubmit={gerarOrcamento} onClick={(evento) => evento.stopPropagation()}>
                        <header>
                            <h3>Gerar orçamento</h3>
                            <button type="button" onClick={() => setPopupOrcamento(false)} aria-label="Fechar"><X size={16} /></button>
                        </header>
                        <p>O orçamento entra na tela de orçamentos e também na aba Pedidos, com status Orçamento.</p>
                        <label>
                            Cliente
                            <input value={orcamento.cliente} onChange={(evento) => setOrcamento((atual) => ({ ...atual, cliente: evento.target.value }))} />
                        </label>
                        <label>
                            Item
                            <input value={orcamento.titulo} onChange={(evento) => setOrcamento((atual) => ({ ...atual, titulo: evento.target.value }))} placeholder="Produto, serviço ou personalizado" />
                        </label>
                        <div className="crm-orc-dupla">
                            <label>
                                Qtd
                                <input value={orcamento.qtd} inputMode="numeric" onChange={(evento) => setOrcamento((atual) => ({ ...atual, qtd: evento.target.value }))} />
                            </label>
                            <label>
                                Valor
                                <input value={orcamento.valor} inputMode="decimal" placeholder="0,00" onChange={(evento) => setOrcamento((atual) => ({ ...atual, valor: evento.target.value }))} />
                            </label>
                        </div>
                        <label>
                            Vendedor
                            <input value={orcamento.vendedor} onChange={(evento) => setOrcamento((atual) => ({ ...atual, vendedor: evento.target.value }))} />
                        </label>
                        <label>
                            Status
                            <input value="Orçamento" readOnly />
                        </label>
                        {erroOrcamento ? <p className="crm-orc-erro">{erroOrcamento}</p> : null}
                        <footer>
                            <Link to={ROTAS.ORCAMENTOS}>Abrir tela de orçamentos</Link>
                            <button type="button" onClick={() => setPopupOrcamento(false)}>Cancelar</button>
                            <button type="submit" disabled={salvandoOrcamento}>{salvandoOrcamento ? "Salvando…" : "Gerar"}</button>
                        </footer>
                    </form>
                </div>
            ) : null}
        </div>
    );
}
