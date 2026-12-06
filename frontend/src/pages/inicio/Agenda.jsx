import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    RefreshCw
} from "lucide-react";

import useAuth from "../../hooks/useAuth.jsx";
import { listarAgenda, salvarAgenda } from "../../services/agenda.service";
import { listarContasPagar } from "../../services/contaPagar.service";
import { listarOS } from "../../services/os.service";
import { listarClientes } from "../../services/clientes.service";
import { normalizarEmpresas, unidadeAtual, unidadesDestino } from "../../constants/empresas";
import { equipeAtiva, mesmoNome } from "../../constants/rh";
import { contaAberta, moedaConta } from "../../constants/parcelamentoContas";
import { codigoStatus, isoDate } from "../../constants/ordensServico";
import ROTAS, { rotaContato } from "../../constants/rotas";
import { lerConfigAgenda } from "../configuracoes/AgendaConfig";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/agenda.css";

const AGENDA_KEY = "erp-agenda-v1";
const SYNC_KEY = "erp-agenda-sync-v1";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];
const MESES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];
const HORAS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTOS = ["00", "15", "30", "45"];

const STATUS = [
    { id: "pendente", nome: "Pendente" },
    { id: "em_andamento", nome: "Em andamento" },
    { id: "pronto", nome: "Pronto" },
    { id: "finalizado", nome: "Finalizado" },
    { id: "atrasado", nome: "Atrasado" },
    { id: "cancelado", nome: "Cancelado" }
];

const USUARIOS = [
    "Administrador",
    "Adeline",
    "Arthur",
    "Cancella & Santos Contabilidade LTDA",
    "Elon",
    "Felipe",
    "Gabriela"
];

function inicioDoDia(data) {
    return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

function mesmaData(a, b) {
    return a.getFullYear() === b.getFullYear()
        && a.getMonth() === b.getMonth()
        && a.getDate() === b.getDate();
}

function adicionarDias(data, qtd) {
    const proxima = new Date(data);
    proxima.setDate(proxima.getDate() + qtd);
    return proxima;
}

function inicioSemana(data) {
    return adicionarDias(inicioDoDia(data), -data.getDay());
}

function celulasMes(data) {
    const primeiro = new Date(data.getFullYear(), data.getMonth(), 1);
    const inicio = adicionarDias(primeiro, -primeiro.getDay());
    return Array.from({ length: 42 }, (_, i) => adicionarDias(inicio, i));
}

function isoDia(data) {
    const y = data.getFullYear();
    const m = String(data.getMonth() + 1).padStart(2, "0");
    const d = String(data.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function brDia(iso) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
}

function parseBr(valor) {
    const [d, m, y] = String(valor).split("/");
    if (!d || !m || !y) {
        return isoDia(new Date());
    }
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function tituloPeriodo(cursor, vista) {
    if (vista === "mensal") {
        return `${MESES[cursor.getMonth()]} ${cursor.getFullYear()}`;
    }
    if (vista === "semanal") {
        const inicio = inicioSemana(cursor);
        const fim = adicionarDias(inicio, 6);
        if (inicio.getMonth() === fim.getMonth()) {
            return `${inicio.getDate()} a ${fim.getDate()} de ${MESES[inicio.getMonth()]} ${inicio.getFullYear()}`;
        }
        return `${inicio.getDate()} de ${MESES[inicio.getMonth()]} a ${fim.getDate()} de ${MESES[fim.getMonth()]} ${fim.getFullYear()}`;
    }
    const nome = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(cursor);
    const curto = nome.split("-")[0];
    return `${curto.charAt(0).toUpperCase()}${curto.slice(1)}, ${cursor.getDate()} de ${MESES[cursor.getMonth()]} de ${cursor.getFullYear()}`;
}

function lerJson(chave, padrao) {
    try {
        const bruto = localStorage.getItem(chave);
        return bruto ? JSON.parse(bruto) : padrao;
    } catch {
        return padrao;
    }
}

function nomeStatus(id) {
    return STATUS.find((item) => item.id === id)?.nome || id;
}

function icsDe(itens) {
    const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ERP Tem de Tudo//Agenda//PT"];
    itens.forEach((item) => {
        const stamp = item.data.replaceAll("-", "");
        const hora = `${item.hora || "09"}${item.min || "00"}00`;
        linhas.push(
            "BEGIN:VEVENT",
            `UID:${item.id}@temdetudo`,
            `DTSTART:${stamp}T${hora}`,
            `SUMMARY:${(item.descricao || "Compromisso").replace(/\n/g, " ")}`,
            `DESCRIPTION:Status: ${nomeStatus(item.status)}\\nEmpresas: ${(item.empresas || []).join(", ")}`,
            "END:VEVENT"
        );
    });
    linhas.push("END:VCALENDAR");
    return linhas.join("\r\n");
}

function abrirNoGoogle(item) {
    const stamp = item.data.replaceAll("-", "");
    const ini = `${stamp}T${item.hora || "09"}${item.min || "00"}00`;
    const fimHora = String(Math.min(23, Number(item.hora || "09") + 1)).padStart(2, "0");
    const fim = `${stamp}T${fimHora}${item.min || "00"}00`;
    const url = new URL("https://calendar.google.com/calendar/render");
    url.searchParams.set("action", "TEMPLATE");
    url.searchParams.set("text", item.descricao || "Compromisso ERP");
    url.searchParams.set("dates", `${ini}/${fim}`);
    url.searchParams.set("details", `Status: ${nomeStatus(item.status)}`);
    window.open(url.toString(), "_blank", "noopener,noreferrer");
}

function formVazio(data, hora = "09") {
    return {
        id: null,
        dataBr: brDia(isoDia(data)),
        hora,
        min: "00",
        usuarios: [],
        descricao: "",
        status: "pendente",
        empresas: [unidadeAtual().id],
        enviarGoogle: false,
        origem: "",
        origemId: null,
        href: ""
    };
}

function dataInicial() {
    const q = new URLSearchParams(window.location.search).get("data");
    if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) {
        const [y, m, d] = q.split("-").map(Number);
        return new Date(y, m - 1, d);
    }
    return inicioDoDia(new Date());
}

function envolve(item, nome) {
    if (mesmoNome(item.criadoPor, nome)) {
        return true;
    }
    return (item.usuarios || []).some((usuario) => mesmoNome(usuario, nome));
}

const OS_OCULTA = new Set(["NAO_APROVADA", "CANCELADA", "FINALIZADA", "ENTREGUE"]);

function mmdd(valor) {
    const iso = isoDate(valor);
    return iso.length >= 10 ? iso.slice(5, 10) : "";
}

function dataNoAno(diaMes, ano) {
    const [mes, dia] = String(diaMes).split("-").map(Number);
    if (!mes || !dia) {
        return "";
    }
    const ultimo = new Date(ano, mes, 0).getDate();
    const seguro = Math.min(dia, ultimo);
    return `${ano}-${String(mes).padStart(2, "0")}-${String(seguro).padStart(2, "0")}`;
}

function horaDe(valor) {
    const texto = String(valor || "");
    const match = texto.match(/(\d{1,2}):(\d{2})/);
    if (!match) {
        return { hora: "09", min: "00" };
    }
    return {
        hora: String(Math.min(23, Number(match[1]))).padStart(2, "0"),
        min: match[2]
    };
}

function eventosMarcados({ config, contas, ordens, contatos, ano }) {
    const lista = [];
    const nomes = new Map((contatos || []).map((contato) => [
        String(contato.id),
        contato.fantasia || contato.nome || ""
    ]));
    const empresa = unidadeAtual().id;

    if (config.contasPagar) {
        (contas || []).forEach((conta) => {
            if (!contaAberta(conta, "pagar")) {
                return;
            }
            const data = isoDate(conta.vencimento);
            if (!data) {
                return;
            }
            const nome = nomes.get(String(conta.fornecedorId)) || conta.observacao || "Conta a pagar";
            const parcela = conta.parcela && Number(conta.parcelas) > 1
                ? ` ${conta.parcela}/${conta.parcelas}`
                : "";
            lista.push({
                id: `pagar-${conta.id}`,
                data,
                hora: "08",
                min: "00",
                descricao: `Pagar ${moedaConta(conta.valor)} · ${nome}${parcela}`,
                status: "pagar",
                virtual: true,
                href: ROTAS.CONTAS_PAGAR,
                empresas: [empresa],
                usuarios: [],
                criadoPor: ""
            });
        });
    }

    if (config.ordensServico) {
        (ordens || []).forEach((ordem) => {
            if (OS_OCULTA.has(codigoStatus(ordem.status))) {
                return;
            }
            const abertura = isoDate(ordem.dataAbertura);
            const previsao = isoDate(ordem.dataPrevisao);
            const data = previsao && (!abertura || previsao >= abertura) ? previsao : abertura;
            if (!data) {
                return;
            }
            const quando = horaDe(ordem.hora);
            lista.push({
                id: `os-${ordem.id}`,
                data,
                hora: quando.hora,
                min: quando.min,
                descricao: `OS ${ordem.numero || ordem.id} · ${ordem.cliente || ordem.fantasia || "sem cliente"}`,
                status: "os",
                virtual: true,
                href: `${ROTAS.ORDEM_SERVICO}#edit/${ordem.id}`,
                empresas: [empresa],
                usuarios: [],
                criadoPor: ""
            });
        });
    }

    if (config.aniversario) {
        (contatos || []).forEach((contato) => {
            if (contato.ativo === false) {
                return;
            }
            const tipos = (contato.tipos || []).map((tipo) => String(tipo).toLowerCase());
            if (tipos.length && !tipos.includes("cliente")) {
                return;
            }
            const dia = mmdd(contato.nascimento) || mmdd(contato.fundacao);
            if (!dia) {
                return;
            }
            const nome = contato.nome || contato.fantasia || "Cliente";
            [ano - 1, ano, ano + 1].forEach((y) => {
                lista.push({
                    id: `niver-${contato.id}-${y}`,
                    data: dataNoAno(dia, y),
                    hora: "09",
                    min: "00",
                    descricao: `Aniversário · ${nome}`,
                    status: "niver",
                    virtual: true,
                    href: rotaContato(contato),
                    empresas: [empresa],
                    usuarios: [],
                    criadoPor: ""
                });
            });
        });
    }

    return lista;
}

function abrirVirtual(navigate, href) {
    const [pathname, hash] = String(href || "").split("#");
    navigate({ pathname, hash: hash ? `#${hash}` : undefined });
}

export default function Agenda() {
    const navigate = useNavigate();
    const { usuario } = useAuth();
    const meuNome = usuario?.nome || "Administrador";
    const hoje = useMemo(() => inicioDoDia(new Date()), []);
    const [cursor, setCursor] = useState(dataInicial);
    const [vista, setVista] = useState("mensal");
    const [aba, setAba] = useState("meus");
    const [itens, setItens] = useState([]);
    const [sync, setSync] = useState(() => {
        const bruto = lerJson(SYNC_KEY, {});
        return {
            empresaAtual: unidadeAtual().id,
            empresas: normalizarEmpresas(bruto.empresas || [unidadeAtual().id], { incluirAtual: true }),
            google: Boolean(bruto.google),
            googleQuando: bruto.googleQuando || null
        };
    });
    const [painel, setPainel] = useState(null);
    const [form, setForm] = useState(() => formVazio(hoje));
    const [listaUsuarios, setListaUsuarios] = useState(false);
    const [configAgenda, setConfigAgenda] = useState(lerConfigAgenda);
    const [fontes, setFontes] = useState({ contas: [], ordens: [], contatos: [], falhas: [] });
    const [carregandoFontes, setCarregandoFontes] = useState(false);

    useEffect(() => {
        let vivo = true;
        listarAgenda()
            .then((dados) => {
                if (vivo) {
                    setItens(dados);
                }
            })
            .catch(() => {
                const local = lerJson(AGENDA_KEY, []);
                if (vivo) {
                    setItens(local);
                }
            });
        return () => {
            vivo = false;
        };
    }, []);

    useEffect(() => {
        localStorage.setItem(AGENDA_KEY, JSON.stringify(itens));
    }, [itens]);

    useEffect(() => {
        localStorage.setItem(SYNC_KEY, JSON.stringify(sync));
    }, [sync]);

    useEffect(() => {
        function atualizarConfig() {
            setConfigAgenda((atual) => {
                const nova = lerConfigAgenda();
                return JSON.stringify(atual) === JSON.stringify(nova) ? atual : nova;
            });
        }
        window.addEventListener("focus", atualizarConfig);
        return () => window.removeEventListener("focus", atualizarConfig);
    }, []);

    useEffect(() => {
        const precisa = configAgenda.contasPagar || configAgenda.ordensServico || configAgenda.aniversario;
        if (!precisa) {
            setFontes({ contas: [], ordens: [], contatos: [], falhas: [] });
            return undefined;
        }
        let vivo = true;
        setCarregandoFontes(true);
        const contasPedido = configAgenda.contasPagar
            ? listarContasPagar().then((dados) => dados).catch(() => null)
            : Promise.resolve([]);
        const ordensPedido = configAgenda.ordensServico
            ? listarOS().then((dados) => dados).catch(() => null)
            : Promise.resolve([]);
        const contatosPedido = (configAgenda.aniversario || configAgenda.contasPagar)
            ? listarClientes().then((dados) => dados).catch(() => null)
            : Promise.resolve([]);
        Promise.all([contasPedido, ordensPedido, contatosPedido])
            .then(([contas, ordens, contatos]) => {
                if (!vivo) {
                    return;
                }
                const falhas = [];
                if (contas === null) {
                    falhas.push("contas a pagar");
                }
                if (ordens === null) {
                    falhas.push("ordens de serviço");
                }
                if (contatos === null) {
                    falhas.push(configAgenda.aniversario ? "aniversários" : "nomes dos fornecedores");
                }
                setFontes({
                    contas: Array.isArray(contas) ? contas : [],
                    ordens: Array.isArray(ordens) ? ordens : [],
                    contatos: Array.isArray(contatos) ? contatos : [],
                    falhas
                });
            })
            .finally(() => {
                if (vivo) {
                    setCarregandoFontes(false);
                }
            });
        return () => {
            vivo = false;
        };
    }, [configAgenda]);

    const usuariosBase = useMemo(() => {
        const equipe = equipeAtiva().map((pessoa) => pessoa.nome);
        return Array.from(new Set([meuNome, ...USUARIOS, ...equipe]));
    }, [meuNome]);

    const marcados = useMemo(() => eventosMarcados({
        config: configAgenda,
        contas: fontes.contas,
        ordens: fontes.ordens,
        contatos: fontes.contatos,
        ano: cursor.getFullYear()
    }), [configAgenda, cursor, fontes]);

    const visiveis = useMemo(() => {
        const compromissos = itens.filter((item) => {
            const empresasItem = normalizarEmpresas(item.empresas);
            const nasEmpresas = empresasItem.some((id) => sync.empresas.includes(id));
            if (!nasEmpresas) {
                return false;
            }
            if (aba === "meus") {
                return envolve(item, meuNome);
            }
            return !envolve(item, meuNome);
        });
        if (aba !== "meus") {
            return compromissos;
        }
        return [...compromissos, ...marcados];
    }, [aba, itens, marcados, meuNome, sync.empresas]);

    const resumoMarcados = useMemo(() => {
        const prefixo = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
        const doMes = marcados.filter((item) => item.data.startsWith(prefixo));
        const contar = (status) => doMes.filter((item) => item.status === status).length;
        const referencia = new Date(cursor.getFullYear(), cursor.getMonth(), 1).getTime();
        const proximo = marcados
            .filter((item) => !item.data.startsWith(prefixo))
            .map((item) => ({ ...item, quando: new Date(`${item.data}T12:00:00`).getTime() }))
            .sort((a, b) => Math.abs(a.quando - referencia) - Math.abs(b.quando - referencia))[0] || null;
        return {
            pagar: contar("pagar"),
            os: contar("os"),
            niver: contar("niver"),
            total: doMes.length,
            proximo
        };
    }, [cursor, marcados]);

    function irHoje() {
        setCursor(hoje);
    }

    function navegar(direcao) {
        if (vista === "mensal") {
            setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + direcao, 1));
            return;
        }
        setCursor(adicionarDias(cursor, direcao * (vista === "semanal" ? 7 : 1)));
    }

    function compromissosDo(dia) {
        const chave = isoDia(dia);
        return visiveis.filter((item) => item.data === chave);
    }

    function abrirNovo(dia, hora = "09") {
        setCursor(dia);
        setForm({
            ...formVazio(dia, hora),
            usuarios: [meuNome],
            empresas: sync.empresas.length ? sync.empresas : [sync.empresaAtual]
        });
        setPainel("compromisso");
        setListaUsuarios(false);
    }

    function abrirItem(item) {
        if (item.virtual) {
            if (item.href) {
                abrirVirtual(navigate, item.href);
            }
            return;
        }
        setForm({
            id: item.id,
            dataBr: brDia(item.data),
            hora: item.hora,
            min: item.min,
            usuarios: item.usuarios || [],
            descricao: item.descricao || "",
            status: item.status || "pendente",
            empresas: item.empresas || [sync.empresaAtual],
            enviarGoogle: false,
            criadoPor: item.criadoPor || "",
            origem: item.origem || "",
            origemId: item.origemId || null,
            href: item.href || ""
        });
        setPainel("compromisso");
        setListaUsuarios(false);
    }

    async function salvar() {
        if (!form.descricao.trim()) {
            return;
        }
        const registro = {
            id: form.id,
            data: parseBr(form.dataBr),
            hora: form.hora,
            min: form.min,
            descricao: form.descricao.trim(),
            usuarios: form.usuarios.length ? form.usuarios : [meuNome],
            status: form.id ? form.status : "pendente",
            empresas: normalizarEmpresas(form.empresas, { incluirAtual: true }),
            criadoPor: form.criadoPor || meuNome,
            google: Boolean(form.id && itens.find((i) => i.id === form.id)?.google) || form.enviarGoogle || sync.google,
            origem: form.origem || "",
            origemId: form.origemId || null,
            href: form.href || ""
        };

        try {
            const salvo = await salvarAgenda(registro);
            setItens((atual) => {
                const resto = atual.filter((item) => item.id !== registro.id && item.id !== salvo.id);
                return [...resto, salvo];
            });
        } catch {
            setItens((atual) => {
                const fallback = { ...registro, id: registro.id || `evt-${Date.now()}` };
                const resto = atual.filter((item) => item.id !== fallback.id);
                return [...resto, fallback];
            });
        }

        if (registro.google || form.enviarGoogle) {
            abrirNoGoogle(registro);
            setSync((atual) => ({ ...atual, googleQuando: new Date().toISOString() }));
        }

        setPainel(null);
    }

    function sincronizarGoogle() {
        const reais = visiveis.filter((item) => !item.virtual);
        const blob = new Blob([icsDe(reais)], { type: "text/calendar;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "agenda-temdetudo.ics";
        a.click();
        URL.revokeObjectURL(url);
        setSync((atual) => ({
            ...atual,
            google: true,
            googleQuando: new Date().toISOString()
        }));
        if (reais[0]) {
            abrirNoGoogle(reais[0]);
        }
    }

    const diasMes = useMemo(() => celulasMes(cursor), [cursor]);
    const diasSemana = useMemo(() => {
        const inicio = inicioSemana(cursor);
        return Array.from({ length: 7 }, (_, i) => adicionarDias(inicio, i));
    }, [cursor]);
    const editando = Boolean(form.id);

    return (
        <div className={`agenda-shell${painel ? " has-drawer" : ""}`}>
            <div className="agenda-page">
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to="/index">início</Link>
                    <span>›</span>
                    <Link to="/home_agenda">agenda</Link>
                </nav>
                <div className="agenda-title-row">
                    <h2>Agenda</h2>
                    <div className="agenda-title-actions">
                        <button type="button" className="agenda-ghost" onClick={() => setPainel("sync")}>
                            <RefreshCw size={14} />
                            sincronizar
                        </button>
                        <button type="button" className="idx-pill" onClick={() => abrirNovo(cursor)}>
                            + compromisso
                        </button>
                    </div>
                </div>

                <div className="agenda-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={aba === "meus"}
                        className={aba === "meus" ? "is-active" : ""}
                        onClick={() => setAba("meus")}
                    >
                        meus compromissos
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={aba === "outros"}
                        className={aba === "outros" ? "is-active" : ""}
                        onClick={() => setAba("outros")}
                    >
                        agendados para outros usuários
                    </button>
                </div>

                <div className="agenda-toolbar">
                    <div className="agenda-nav">
                        <button type="button" aria-label="Anterior" onClick={() => navegar(-1)}>
                            <ChevronLeft size={16} />
                        </button>
                        <button type="button" aria-label="Próximo" onClick={() => navegar(1)}>
                            <ChevronRight size={16} />
                        </button>
                        <button type="button" onClick={irHoje}>hoje</button>
                    </div>
                    <h3>{tituloPeriodo(cursor, vista)}</h3>
                    <div className="agenda-views">
                        {["mensal", "semanal", "diario"].map((opcao) => (
                            <button
                                key={opcao}
                                type="button"
                                className={vista === opcao ? "is-active" : ""}
                                onClick={() => setVista(opcao)}
                            >
                                {opcao === "diario" ? "diário" : opcao}
                            </button>
                        ))}
                    </div>
                </div>

                {aba === "meus" && (configAgenda.contasPagar || configAgenda.ordensServico || configAgenda.aniversario) ? (
                    <p className="agenda-fontes">
                        {carregandoFontes ? "Buscando contas a pagar, ordens de serviço e aniversários…" : null}
                        {!carregandoFontes && fontes.falhas.length ? `Não foi possível ler ${fontes.falhas.join(", ")}.` : null}
                        {!carregandoFontes && resumoMarcados.total ? (
                            <span>
                                Neste mês:
                                {resumoMarcados.pagar ? ` ${resumoMarcados.pagar} conta${resumoMarcados.pagar > 1 ? "s" : ""} a pagar` : ""}
                                {resumoMarcados.os ? `${resumoMarcados.pagar ? "," : ""} ${resumoMarcados.os} ${resumoMarcados.os > 1 ? "ordens" : "ordem"} de serviço` : ""}
                                {resumoMarcados.niver ? `${resumoMarcados.pagar || resumoMarcados.os ? "," : ""} ${resumoMarcados.niver} aniversário${resumoMarcados.niver > 1 ? "s" : ""}` : ""}
                                .
                            </span>
                        ) : null}
                        {!carregandoFontes && !fontes.falhas.length && !resumoMarcados.total && !marcados.length ? (
                            <span>As opções estão ligadas. Não há conta em aberto, ordem em aberto nem cliente com data de aniversário.</span>
                        ) : null}
                        {!carregandoFontes && !resumoMarcados.total && resumoMarcados.proximo ? (
                            <>
                                <span>
                                    Nada em {MESES[cursor.getMonth()]}. O mais próximo é {resumoMarcados.proximo.descricao} em {brDia(resumoMarcados.proximo.data)}.
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const [y, m, d] = resumoMarcados.proximo.data.split("-").map(Number);
                                        setCursor(new Date(y, m - 1, d));
                                    }}
                                >
                                    ir para essa data
                                </button>
                            </>
                        ) : null}
                    </p>
                ) : null}

                {vista === "mensal" ? (
                    <div className="agenda-month">
                        {DIAS.map((dia) => (
                            <div key={dia} className="agenda-head">{dia}</div>
                        ))}
                        {diasMes.map((dia) => {
                            const fora = dia.getMonth() !== cursor.getMonth();
                            const atual = mesmaData(dia, hoje);
                            const lista = compromissosDo(dia);
                            return (
                                <div
                                    key={dia.toISOString()}
                                    className={`agenda-cell${fora ? " is-out" : ""}${atual ? " is-today" : ""}`}
                                    onClick={() => abrirNovo(dia)}
                                >
                                    <button type="button" className="agenda-daynum" onClick={() => abrirNovo(dia)}>
                                        {dia.getDate()}
                                    </button>
                                    <div className="agenda-chips">
                                        {lista.slice(0, 3).map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className={`st-${item.status}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    abrirItem(item);
                                                }}
                                            >
                                                {item.hora}:{item.min} {item.descricao}
                                            </button>
                                        ))}
                                        {lista.length > 3 ? (
                                            <button
                                                type="button"
                                                className="agenda-mais"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setCursor(dia);
                                                    setVista("diario");
                                                }}
                                            >
                                                +{lista.length - 3}
                                            </button>
                                        ) : null}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className={`agenda-time${vista === "diario" ? " is-day" : ""}`}>
                        <div className="agenda-time-head">
                            <span />
                            {(vista === "diario" ? [cursor] : diasSemana).map((dia) => (
                                <div
                                    key={dia.toISOString()}
                                    className={mesmaData(dia, hoje) ? "is-today" : ""}
                                >
                                    {DIAS[dia.getDay()]} {dia.getDate()}/{dia.getMonth() + 1}
                                </div>
                            ))}
                        </div>
                        <div className="agenda-time-body">
                            <div className="agenda-hours">
                                {HORAS.map((hora) => (
                                    <div key={hora}>{Number(hora)}:00</div>
                                ))}
                            </div>
                            {(vista === "diario" ? [cursor] : diasSemana).map((dia) => (
                                <div
                                    key={dia.toISOString()}
                                    className={`agenda-col${mesmaData(dia, hoje) ? " is-today" : ""}`}
                                >
                                    {HORAS.map((hora) => (
                                        <button
                                            key={hora}
                                            type="button"
                                            className="agenda-slot"
                                            onClick={() => abrirNovo(dia, hora)}
                                        >
                                            {compromissosDo(dia)
                                                .filter((item) => item.hora === hora)
                                                .map((item) => (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        className={`st-${item.status}`}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            abrirItem(item);
                                                        }}
                                                    >
                                                        {item.min} {item.descricao}
                                                    </button>
                                                ))}
                                        </button>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {painel === "compromisso" ? (
                <aside className="agenda-drawer" aria-label="Compromisso">
                    <header>
                        <h3>Compromisso</h3>
                        <button type="button" className="idx-text" onClick={() => setPainel(null)}>
                            fechar x
                        </button>
                    </header>

                    <label>
                        Data
                        <span className="agenda-date">
                            <input
                                value={form.dataBr}
                                onChange={(e) => setForm({ ...form, dataBr: e.target.value })}
                            />
                            <CalendarDays size={16} />
                        </span>
                    </label>

                    <div className="agenda-hora">
                        <label>
                            Hora
                            <select value={form.hora} onChange={(e) => setForm({ ...form, hora: e.target.value })}>
                                {HORAS.map((hora) => (
                                    <option key={hora} value={hora}>{hora}</option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Min
                            <select value={form.min} onChange={(e) => setForm({ ...form, min: e.target.value })}>
                                {MINUTOS.map((min) => (
                                    <option key={min} value={min}>{min}</option>
                                ))}
                            </select>
                        </label>
                    </div>

                    <label>
                        Para o usuário
                        <button
                            type="button"
                            className="agenda-select"
                            onClick={() => setListaUsuarios((v) => !v)}
                        >
                            {form.usuarios.length ? form.usuarios.join(", ") : "Selecionar"}
                        </button>
                    </label>
                    {listaUsuarios ? (
                        <ul className="agenda-checks">
                            {usuariosBase.map((nome) => (
                                <li key={nome}>
                                    <label>
                                        <input
                                            type="checkbox"
                                            checked={form.usuarios.includes(nome)}
                                            onChange={() => {
                                                setForm((atual) => {
                                                    const tem = atual.usuarios.includes(nome);
                                                    return {
                                                        ...atual,
                                                        usuarios: tem
                                                            ? atual.usuarios.filter((n) => n !== nome)
                                                            : [...atual.usuarios, nome]
                                                    };
                                                });
                                            }}
                                        />
                                        {nome}
                                    </label>
                                </li>
                            ))}
                        </ul>
                    ) : null}

                    {editando ? (
                        <label>
                            Status
                            <select
                                value={form.status}
                                onChange={(e) => setForm({ ...form, status: e.target.value })}
                            >
                                {STATUS.map((item) => (
                                    <option key={item.id} value={item.id}>{item.nome}</option>
                                ))}
                            </select>
                        </label>
                    ) : (
                        <p className="agenda-hint">Depois de salvar, o compromisso recebe status (pendente, em andamento, pronto, finalizado…).</p>
                    )}

                    <label>
                        Empresas
                        <p className="agenda-hint">Você está em {unidadeAtual().nome}. Marque só as outras unidades.</p>
                        <ul className="agenda-checks is-compact">
                            {unidadesDestino().map((empresa) => (
                                <li key={empresa.id}>
                                    <label>
                                        <input
                                            type="checkbox"
                                            checked={form.empresas.includes(empresa.id)}
                                            onChange={() => {
                                                setForm((atual) => {
                                                    const tem = atual.empresas.includes(empresa.id);
                                                    const destinos = atual.empresas.filter((id) => id !== unidadeAtual().id && id !== empresa.id);
                                                    if (!tem) {
                                                        destinos.push(empresa.id);
                                                    }
                                                    return {
                                                        ...atual,
                                                        empresas: [unidadeAtual().id, ...destinos]
                                                    };
                                                });
                                            }}
                                        />
                                        {empresa.nome}
                                    </label>
                                </li>
                            ))}
                        </ul>
                    </label>

                    {form.href ? (
                        <p className="agenda-hint">
                            Este compromisso veio de uma ordem de produção.{" "}
                            <Link to={form.href}>abrir ordem de produção</Link>
                        </p>
                    ) : null}

                    <label>
                        Descrição
                        <textarea
                            rows={6}
                            value={form.descricao}
                            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                        />
                    </label>

                    <label className="agenda-checkline">
                        <input
                            type="checkbox"
                            checked={form.enviarGoogle}
                            onChange={(e) => setForm({ ...form, enviarGoogle: e.target.checked })}
                        />
                        Enviar ao Google Agenda ao salvar
                    </label>

                    <div className="idx-drawer-actions">
                        <button type="button" className="idx-pill" onClick={salvar}>salvar</button>
                        <button type="button" className="idx-text" onClick={() => setPainel(null)}>cancelar</button>
                    </div>
                </aside>
            ) : null}

            {painel === "sync" ? (
                <aside className="agenda-drawer" aria-label="Sincronização">
                    <header>
                        <h3>Sincronização</h3>
                        <button type="button" className="idx-text" onClick={() => setPainel(null)}>
                            fechar x
                        </button>
                    </header>

                    <p className="agenda-hint">Espelhe a agenda nas outras unidades e exporte para o Google Agenda. {unidadeAtual().nome} já é a unidade atual.</p>

                    <h4>Outras unidades</h4>
                    <ul className="agenda-checks">
                        {unidadesDestino().map((empresa) => (
                            <li key={empresa.id}>
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={sync.empresas.includes(empresa.id)}
                                        onChange={() => {
                                            setSync((atual) => {
                                                const tem = atual.empresas.includes(empresa.id);
                                                const destinos = atual.empresas.filter((id) => id !== unidadeAtual().id && id !== empresa.id);
                                                if (!tem) {
                                                    destinos.push(empresa.id);
                                                }
                                                return {
                                                    ...atual,
                                                    empresaAtual: unidadeAtual().id,
                                                    empresas: [unidadeAtual().id, ...destinos]
                                                };
                                            });
                                        }}
                                    />
                                    {empresa.nome}
                                </label>
                            </li>
                        ))}
                    </ul>

                    <h4>Google Agenda</h4>
                    <p className="agenda-hint">
                        {sync.google
                            ? `Conectado. Última sincronização: ${sync.googleQuando ? new Date(sync.googleQuando).toLocaleString("pt-BR") : "agora"}.`
                            : "Gera um arquivo .ics e abre o Google Agenda para importar os compromissos visíveis."}
                    </p>
                    <button type="button" className="idx-pill" onClick={sincronizarGoogle}>
                        {sync.google ? "sincronizar agora" : "conectar Google Agenda"}
                    </button>
                </aside>
            ) : null}
        </div>
    );
}
