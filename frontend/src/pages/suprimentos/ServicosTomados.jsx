import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    ArrowUpDown,
    Calendar,
    CalendarDays,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    Clock,
    Coins,
    FileText,
    Filter,
    Pencil,
    Plus,
    Search,
    SlidersHorizontal,
    Split
} from "lucide-react";

import { CONTRIBUINTES, ESTADOS, lerContatos, normalizarTipoPessoa } from "../../constants/contatos";
import {
    formatarCep,
    formatarCnpj,
    formatarCpf,
    formatarIe,
    formatarIm
} from "../../constants/mascarasContato";
import {
    CAMPOS_DATA,
    CST_PIS_COFINS,
    NATUREZAS_CREDITO,
    ORIGENS_CREDITO,
    PERIODOS,
    SITUACOES,
    TIPOS_PESSOA_NOTA,
    calcularImpostos,
    dataBr,
    formularioVazio,
    gravarNotas,
    lerNotas,
    montarParcelas,
    nomeSituacao,
    notaNoPeriodo,
    parseMoeda,
    textoMoeda
} from "../../constants/servicosTomados";
import ROTAS from "../../constants/rotas";
import { buscarCep } from "../../services/cep.service";
import { listarCategoriasFinanceiras } from "../../services/balancete.service";
import { excluirContaPagar, salvarContaPagar } from "../../services/contaPagar.service";
import { formatarTelefone } from "../../framework/todos/utils/formatarTelefone";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/ferramentas.css";
import "../../styles/pages/servicos-tomados.css";

const ROTA = "/servicos_tomados";
const RETIDOS = [
    ["baseIr", "aliqIr", "ir", "IR"],
    ["baseInss", "aliqInss", "inss", "INSS"],
    ["baseIss", "aliqIss", "iss", "ISS"]
];

function modoDoHash(hash) {
    const texto = String(hash || "");
    if (texto === "#/add" || texto === "#add") {
        return { tipo: "add" };
    }
    const edicao = texto.match(/^#\/edit\/([^/?#]+)$/) || texto.match(/^#edit\/([^/?#]+)$/);
    if (edicao) {
        return { tipo: "edit", id: decodeURIComponent(edicao[1]) };
    }
    return { tipo: "lista" };
}

function semAcento(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function sugerirContatos(termo) {
    const consulta = semAcento(termo).trim();
    if (!consulta) {
        return [];
    }
    return lerContatos()
        .filter((contato) => contato && contato.excluido !== true && semAcento(contato.nome).includes(consulta))
        .sort((a, b) => {
            const aInicio = semAcento(a.nome).startsWith(consulta) ? 0 : 1;
            const bInicio = semAcento(b.nome).startsWith(consulta) ? 0 : 1;
            return aInicio - bInicio || String(a.nome).localeCompare(String(b.nome), "pt-BR");
        })
        .slice(0, 8);
}

function tipoDaNota(contato) {
    const codigo = normalizarTipoPessoa(contato?.tipoPessoa);
    if (codigo === "PF" || codigo === "PF no Brasil") {
        return "PF";
    }
    if (codigo === "PFE") {
        return "PFE";
    }
    if (codigo === "PJE") {
        return "PJE";
    }
    return "PJ";
}

function documentoFormatado(valor, tipo) {
    if (tipo === "PF" || tipo === "PFE") {
        return formatarCpf(valor);
    }
    if (tipo === "PJ") {
        return formatarCnpj(valor);
    }
    return String(valor || "");
}

function rotuloDocumento(tipo) {
    if (tipo === "PF" || tipo === "PFE") {
        return "CPF";
    }
    if (tipo === "PJE") {
        return "Documento";
    }
    return "CNPJ";
}

function marcadoresDe(texto) {
    return String(texto || "").split(/[,;\t]+/).map((item) => item.trim()).filter(Boolean);
}

function notaDoForm(form, meta, calc) {
    return {
        ...form,
        id: meta.id,
        criadoEm: meta.criadoEm,
        atualizadoEm: new Date().toISOString(),
        contasIds: meta.contasIds || [],
        totais: {
            total: calc.total,
            liquido: calc.liquido,
            retido: calc.retido
        }
    };
}

function Campo({ rotulo, children }) {
    return (
        <label className="st-campo">
            <span>{rotulo}</span>
            {children}
        </label>
    );
}

function Moeda({ nome, valor, onChange, leitura = false, id, onBlur }) {
    return (
        <span className={`st-moeda${leitura ? " is-calc" : ""}`}>
            <em>R$</em>
            <input
                id={id}
                aria-label={nome}
                inputMode="decimal"
                readOnly={leitura}
                tabIndex={leitura ? -1 : undefined}
                value={valor}
                onBlur={onBlur}
                onChange={leitura ? undefined : (evento) => onChange(evento.target.value)}
            />
        </span>
    );
}

function Aliquota({ nome, valor, onChange }) {
    return (
        <span className="st-moeda is-pct">
            <input
                aria-label={nome}
                inputMode="decimal"
                value={valor}
                onChange={(evento) => onChange(evento.target.value)}
            />
            <em>%</em>
        </span>
    );
}

function Opcoes({ valor, onChange, opcoes, nome, placeholder = "Selecione" }) {
    return (
        <select aria-label={nome} value={valor} onChange={(evento) => onChange(evento.target.value)}>
            <option value="">{placeholder}</option>
            {opcoes.map((opcao) => (
                <option key={opcao.id} value={opcao.id}>{opcao.nome}</option>
            ))}
        </select>
    );
}

function Trilha({ atual }) {
    return (
        <nav className="dash-crumb" aria-label="Trilha">
            <Link to={ROTAS.INDICE}>Início</Link>
            <span>›</span>
            <span>Suprimentos</span>
            <span>›</span>
            <span>{atual}</span>
        </nav>
    );
}

export default function ServicosTomados() {
    const navigate = useNavigate();
    const location = useLocation();
    const modo = modoDoHash(location.hash);
    const formulario = modo.tipo !== "lista";
    const filtrosRef = useRef(null);

    const [lista, setLista] = useState(lerNotas);
    const [form, setForm] = useState(formularioVazio);
    const [meta, setMeta] = useState({ id: null, criadoEm: null, contasIds: [] });
    const [aviso, setAviso] = useState({ texto: "", erro: false });
    const [salvando, setSalvando] = useState(false);
    const [busca, setBusca] = useState("");
    const [periodo, setPeriodo] = useState("todos");
    const [de, setDe] = useState("");
    const [ate, setAte] = useState("");
    const [situacao, setSituacao] = useState("");
    const [campoData, setCampoData] = useState("emissao");
    const [ordem, setOrdem] = useState({ campo: "emissao", dir: "desc" });
    const [menu, setMenu] = useState(null);
    const [buscaNome, setBuscaNome] = useState(false);
    const [buscandoCep, setBuscandoCep] = useState(false);
    const [cepErro, setCepErro] = useState("");
    const [categorias, setCategorias] = useState([]);

    useEffect(() => {
        const anterior = document.title;
        document.title = formulario
            ? "ERP Tem de Tudo - Serviço Tomado"
            : "ERP Tem de Tudo - Serviços Tomados";
        return () => {
            document.title = anterior;
        };
    }, [formulario]);

    useEffect(() => {
        if (formulario || !location.state?.aviso) {
            return;
        }
        setAviso({ texto: location.state.aviso, erro: Boolean(location.state.erro) });
        navigate({ pathname: ROTA, hash: "/" }, { replace: true, state: null });
    }, [formulario, location.state, navigate]);

    useEffect(() => {
        if (!formulario) {
            setLista(lerNotas());
            return;
        }
        setCepErro("");
        setBuscaNome(false);
        if (modo.tipo === "add") {
            setForm(formularioVazio());
            setMeta({ id: null, criadoEm: null, contasIds: [] });
            setAviso({ texto: "", erro: false });
            return;
        }
        const nota = lerNotas().find((item) => String(item.id) === String(modo.id));
        if (!nota) {
            navigate({ pathname: ROTA, hash: "/" }, { replace: true, state: { aviso: "Nota não encontrada.", erro: true } });
            return;
        }
        const base = formularioVazio();
        setForm({ ...base, ...nota, parcelas: Array.isArray(nota.parcelas) ? nota.parcelas : [] });
        setMeta({
            id: nota.id,
            criadoEm: nota.criadoEm || new Date().toISOString(),
            contasIds: Array.isArray(nota.contasIds) ? nota.contasIds : []
        });
        setAviso({ texto: "", erro: false });
    }, [formulario, modo.tipo, modo.id, navigate]);

    useEffect(() => {
        let vivo = true;
        listarCategoriasFinanceiras()
            .then((dados) => {
                if (!vivo) {
                    return;
                }
                const listaCategorias = Array.isArray(dados) ? dados : [];
                const despesas = listaCategorias.filter((item) => item.tipo === "DESPESA");
                setCategorias(despesas.length ? despesas : listaCategorias);
            })
            .catch(() => {
                if (vivo) {
                    setCategorias([]);
                }
            });
        return () => {
            vivo = false;
        };
    }, []);

    useEffect(() => {
        function fechar(evento) {
            if (filtrosRef.current && !filtrosRef.current.contains(evento.target)) {
                setMenu(null);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, []);

    const calc = useMemo(() => calcularImpostos(form), [form]);
    const sugestoes = useMemo(
        () => (buscaNome ? sugerirContatos(form.nome) : []),
        [buscaNome, form.nome]
    );

    const visiveis = useMemo(() => {
        const termo = semAcento(busca).trim();
        return lista.filter((nota) => {
            if (situacao && nota.situacao !== situacao) {
                return false;
            }
            const data = campoData === "execucao" ? nota.dataExecucao : nota.dataEmissao;
            if (!notaNoPeriodo(data, periodo, de, ate)) {
                return false;
            }
            if (!termo) {
                return true;
            }
            return semAcento([nota.numero, nota.serie, nota.nome, nota.cnpj, nota.marcadores].join(" ")).includes(termo);
        });
    }, [lista, busca, situacao, campoData, periodo, de, ate]);

    const filtroAtivo = Boolean(busca.trim() || situacao || periodo !== "todos" || campoData !== "emissao");
    const ordenadas = useMemo(() => {
        const fator = ordem.dir === "asc" ? 1 : -1;
        return [...visiveis].sort((a, b) => {
            if (ordem.campo === "numero") {
                return fator * String(a.numero || "").localeCompare(String(b.numero || ""), "pt-BR", { numeric: true });
            }
            if (ordem.campo === "remetente") {
                return fator * String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR");
            }
            if (ordem.campo === "valor") {
                const va = Number(a.totais?.total ?? parseMoeda(a.valor)) || 0;
                const vb = Number(b.totais?.total ?? parseMoeda(b.valor)) || 0;
                return fator * (va - vb);
            }
            if (ordem.campo === "situacao") {
                return fator * nomeSituacao(a.situacao).localeCompare(nomeSituacao(b.situacao), "pt-BR");
            }
            return fator * String(a.dataEmissao || "").localeCompare(String(b.dataEmissao || ""));
        });
    }, [visiveis, ordem]);
    const resumo = useMemo(() => ({
        total: visiveis.length,
        aguardando: visiveis.filter((nota) => !nota.situacao || nota.situacao === "pendente").length,
        lancadas: visiveis.filter((nota) => nota.situacao === "lancada").length,
        valor: visiveis.reduce((soma, nota) => soma + (Number(nota.totais?.total ?? parseMoeda(nota.valor)) || 0), 0)
    }), [visiveis]);
    const somaParcelas = form.parcelas.reduce((total, parcela) => total + parseMoeda(parcela.valor), 0);
    const parcelasDiferem = form.parcelas.length > 0 && Math.abs(somaParcelas - calc.liquido) > 0.05;

    function setCampo(campo, valor) {
        setForm((atual) => ({ ...atual, [campo]: valor }));
    }

    function abrirMenu(id) {
        setMenu((atual) => (atual === id ? null : id));
    }

    function limparFiltros() {
        setBusca("");
        setPeriodo("todos");
        setDe("");
        setAte("");
        setSituacao("");
        setCampoData("emissao");
        setMenu(null);
    }

    function alternarOrdem(campo) {
        setOrdem((atual) => (
            atual.campo === campo
                ? { campo, dir: atual.dir === "asc" ? "desc" : "asc" }
                : { campo, dir: "asc" }
        ));
    }

    function escolherContato(contato) {
        const tipo = tipoDaNota(contato);
        setForm((atual) => ({
            ...atual,
            contatoId: contato.id ?? null,
            nome: contato.nome || "",
            tipoPessoa: tipo,
            contribuinte: contato.contribuinte || "0",
            cnpj: documentoFormatado(contato.cpfCnpj || "", tipo),
            ie: formatarIe(contato.ie || "", contato.uf || ""),
            cep: formatarCep(contato.cep || ""),
            municipio: contato.municipio || "",
            uf: contato.uf || "",
            endereco: contato.endereco || "",
            bairro: contato.bairro || "",
            numeroEndereco: contato.numero || "",
            complemento: contato.complemento || "",
            fone: formatarTelefone(contato.telefone || contato.celular || ""),
            email: contato.email || "",
            im: formatarIm(contato.inscricaoMunicipal || "")
        }));
        setBuscaNome(false);
    }

    function aoValor(valor) {
        setCampo("valor", valor);
    }

    function aoSairValor() {
        setForm((atual) => {
            if (!String(atual.valor || "").trim()) {
                return atual;
            }
            const proximo = { ...atual };
            ["baseIr", "baseInss", "baseIss", "basePisCred", "baseCofinsCred"].forEach((campo) => {
                if (!String(atual[campo] || "").trim()) {
                    proximo[campo] = atual.valor;
                }
            });
            return proximo;
        });
    }

    async function consultarCep() {
        setCepErro("");
        setBuscandoCep(true);
        try {
            const dados = await buscarCep(form.cep);
            if (!dados) {
                setCepErro("CEP não encontrado.");
                return;
            }
            setForm((atual) => ({
                ...atual,
                cep: dados.cep || atual.cep,
                endereco: dados.endereco || atual.endereco,
                bairro: dados.bairro || atual.bairro,
                municipio: dados.municipio || atual.municipio,
                uf: dados.uf || atual.uf,
                complemento: atual.complemento || dados.complemento || ""
            }));
        } catch {
            setCepErro("Não foi possível consultar o CEP.");
        } finally {
            setBuscandoCep(false);
        }
    }

    function gerarParcelas() {
        const geradas = montarParcelas(form.condicao, calc.liquido > 0 ? calc.liquido : calc.total, form.dataEmissao);
        if (geradas.erro) {
            setAviso({ texto: geradas.erro, erro: true });
            return;
        }
        setCampo("parcelas", geradas.parcelas);
        setAviso({ texto: `${geradas.parcelas.length} parcela(s) gerada(s) sobre o valor líquido.`, erro: false });
    }

    function alterarParcela(indice, campo, valor) {
        setForm((atual) => ({
            ...atual,
            parcelas: atual.parcelas.map((item, posicao) => (
                posicao === indice ? { ...item, [campo]: valor } : item
            ))
        }));
    }

    async function lancarContas(nota) {
        if (nota.situacao === "cancelada" || nota.contasIds?.length || !nota.parcelas?.length) {
            return { ids: nota.contasIds || [], falhou: false };
        }
        const ids = [];
        const fornecedorId = Number(nota.contatoId);
        for (const parcela of nota.parcelas) {
            const valor = parseMoeda(parcela.valor);
            if (valor <= 0) {
                continue;
            }
            try {
                const criada = await salvarContaPagar({
                    fornecedorId: Number.isFinite(fornecedorId) && fornecedorId > 0 ? fornecedorId : null,
                    valor,
                    vencimento: parcela.vencimento || null,
                    observacao: `Serviço tomado ${nota.numero}${nota.serie ? `/${nota.serie}` : ""} · ${nota.nome} · parcela ${parcela.numero}/${nota.parcelas.length}`,
                    categoria: nota.categoria || "4.02",
                    status: "ABERTO",
                    valorPago: 0,
                    parcela: parcela.numero,
                    parcelas: nota.parcelas.length
                });
                if (criada?.id) {
                    ids.push(criada.id);
                }
            } catch {
                await Promise.allSettled(ids.map((id) => excluirContaPagar(id)));
                return { ids: [], falhou: true };
            }
        }
        return { ids, falhou: false };
    }

    async function salvar() {
        if (!form.numero.trim()) {
            setAviso({ texto: "Informe o número do documento.", erro: true });
            document.getElementById("st-numero")?.focus();
            return;
        }
        if (!form.nome.trim()) {
            setAviso({ texto: "Informe o remetente.", erro: true });
            document.getElementById("st-nome")?.focus();
            return;
        }
        if (parseMoeda(form.valor) <= 0) {
            setAviso({ texto: "Informe o valor do serviço.", erro: true });
            document.getElementById("st-valor")?.focus();
            return;
        }
        setSalvando(true);
        const registro = notaDoForm(form, {
            id: meta.id || Date.now(),
            criadoEm: meta.criadoEm || new Date().toISOString(),
            contasIds: meta.contasIds
        }, calc);
        let texto = meta.id ? "Nota atualizada." : "Nota incluída.";
        if (!registro.contasIds.length && registro.parcelas.length && registro.situacao !== "cancelada") {
            const lancamento = await lancarContas(registro);
            registro.contasIds = lancamento.ids;
            if (lancamento.falhou) {
                texto = `${texto} Não foi possível lançar as parcelas em contas a pagar.`;
            } else if (lancamento.ids.length) {
                texto = `${texto} ${lancamento.ids.length} parcela(s) lançada(s) em contas a pagar.`;
            }
        }
        const proxima = meta.id
            ? lerNotas().map((item) => (String(item.id) === String(meta.id) ? registro : item))
            : [registro, ...lerNotas()];
        gravarNotas(proxima);
        setLista(proxima);
        setSalvando(false);
        navigate({ pathname: ROTA, hash: "/" }, { state: { aviso: texto } });
    }

    async function excluir() {
        if (!meta.id) {
            return;
        }
        if (!window.confirm("Excluir esta nota de serviço tomado?")) {
            return;
        }
        await Promise.allSettled((meta.contasIds || []).map((id) => excluirContaPagar(id)));
        const proxima = lerNotas().filter((item) => String(item.id) !== String(meta.id));
        gravarNotas(proxima);
        setLista(proxima);
        navigate({ pathname: ROTA, hash: "/" }, { state: { aviso: "Nota excluída." } });
    }

    if (formulario) {
        const valorImposto = (item) => (item.ativo ? textoMoeda(item.valor) : "");
        return (
            <div className="st-page">
                <div className="st-form">
                    <div className="st-voltar-linha">
                        <button type="button" className="st-voltar" onClick={() => navigate({ pathname: ROTA, hash: "/" })}>
                            <span className="st-voltar-ico" aria-hidden><ChevronLeft size={16} /></span>
                            voltar
                        </button>
                        <Trilha atual="Serviço Tomado" />
                    </div>
                    <h1>Serviço Tomado</h1>
                    {aviso.texto ? <p className={`st-aviso${aviso.erro ? " is-erro" : ""}`} role="status">{aviso.texto}</p> : null}

                    <div className="st-grid st-doc">
                        <Campo rotulo="Número do documento">
                            <input id="st-numero" value={form.numero} maxLength={20} autoFocus onChange={(evento) => setCampo("numero", evento.target.value)} />
                        </Campo>
                        <Campo rotulo="Série">
                            <input value={form.serie} maxLength={5} onChange={(evento) => setCampo("serie", evento.target.value)} />
                        </Campo>
                        <Campo rotulo="Situação">
                            <Opcoes nome="Situação" valor={form.situacao} opcoes={SITUACOES} onChange={(valor) => setCampo("situacao", valor)} />
                        </Campo>
                        <Campo rotulo="Data de emissão">
                            <input type="date" value={form.dataEmissao} onChange={(evento) => setCampo("dataEmissao", evento.target.value)} />
                        </Campo>
                        <Campo rotulo="Data de execução/entrada">
                            <input type="date" value={form.dataExecucao} onChange={(evento) => setCampo("dataExecucao", evento.target.value)} />
                        </Campo>
                    </div>

                    <section className="st-secao">
                        <h2>Remetente</h2>
                        <div className="st-grid">
                            <Campo rotulo="Nome">
                                <span className="st-nome">
                                    <input
                                        id="st-nome"
                                        value={form.nome}
                                        placeholder="Pesquise pelas iniciais do nome do remetente"
                                        autoComplete="off"
                                        onFocus={() => setBuscaNome(true)}
                                        onBlur={() => setTimeout(() => setBuscaNome(false), 180)}
                                        onChange={(evento) => {
                                            setBuscaNome(true);
                                            setForm((atual) => ({ ...atual, nome: evento.target.value, contatoId: null }));
                                        }}
                                        onKeyDown={(evento) => {
                                            if (evento.key === "Enter" && sugestoes[0]) {
                                                evento.preventDefault();
                                                escolherContato(sugestoes[0]);
                                            }
                                            if (evento.key === "Escape") {
                                                setBuscaNome(false);
                                            }
                                        }}
                                    />
                                    {buscaNome && sugestoes.length ? (
                                        <ul className="st-sugestoes">
                                            {sugestoes.map((contato) => (
                                                <li key={contato.id || contato.nome}>
                                                    <button type="button" onMouseDown={(evento) => evento.preventDefault()} onClick={() => escolherContato(contato)}>
                                                        <strong>{contato.nome}</strong>
                                                        <span>{contato.cpfCnpj || contato.municipio || "contato"}</span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : null}
                                </span>
                            </Campo>
                        </div>
                        <div className="st-grid st-4">
                            <Campo rotulo="Tipo de pessoa">
                                <select aria-label="Tipo de pessoa" value={form.tipoPessoa} onChange={(evento) => {
                                    const tipo = evento.target.value;
                                    setForm((atual) => ({
                                        ...atual,
                                        tipoPessoa: tipo,
                                        cnpj: documentoFormatado(atual.cnpj, tipo)
                                    }));
                                }}
                                >
                                    {TIPOS_PESSOA_NOTA.map((tipo) => (
                                        <option key={tipo.id} value={tipo.id}>{tipo.nome}</option>
                                    ))}
                                </select>
                            </Campo>
                            <Campo rotulo="Contribuinte">
                                <Opcoes nome="Contribuinte" valor={form.contribuinte} opcoes={CONTRIBUINTES} onChange={(valor) => setCampo("contribuinte", valor)} />
                            </Campo>
                            <Campo rotulo={rotuloDocumento(form.tipoPessoa)}>
                                <input
                                    value={form.cnpj}
                                    inputMode="numeric"
                                    onChange={(evento) => setCampo("cnpj", documentoFormatado(evento.target.value, form.tipoPessoa))}
                                />
                            </Campo>
                            <Campo rotulo="Insc. Estadual">
                                <input value={form.ie} onChange={(evento) => setCampo("ie", formatarIe(evento.target.value, form.uf))} />
                            </Campo>
                        </div>
                        <div className="st-grid st-cep">
                            <Campo rotulo="CEP">
                                <span className="st-cep-linha">
                                    <input
                                        value={form.cep}
                                        inputMode="numeric"
                                        onChange={(evento) => setCampo("cep", formatarCep(evento.target.value))}
                                        onKeyDown={(evento) => {
                                            if (evento.key === "Enter") {
                                                evento.preventDefault();
                                                consultarCep();
                                            }
                                        }}
                                    />
                                    <button type="button" className="st-lupa" aria-label="Buscar CEP" disabled={buscandoCep} onClick={consultarCep}>
                                        <Search size={16} />
                                    </button>
                                </span>
                            </Campo>
                            <Campo rotulo="Município">
                                <input value={form.municipio} onChange={(evento) => setCampo("municipio", evento.target.value)} />
                            </Campo>
                            <Campo rotulo="UF">
                                <select aria-label="UF" value={form.uf} onChange={(evento) => setCampo("uf", evento.target.value)}>
                                    <option value="">Selecione</option>
                                    {ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                                </select>
                            </Campo>
                        </div>
                        {cepErro ? <p className="st-erro-campo">{cepErro}</p> : null}
                        <div className="st-grid">
                            <Campo rotulo="Endereço">
                                <input value={form.endereco} onChange={(evento) => setCampo("endereco", evento.target.value)} />
                            </Campo>
                        </div>
                        <div className="st-grid st-endereco">
                            <Campo rotulo="Bairro">
                                <input value={form.bairro} onChange={(evento) => setCampo("bairro", evento.target.value)} />
                            </Campo>
                            <Campo rotulo="Número">
                                <input value={form.numeroEndereco} onChange={(evento) => setCampo("numeroEndereco", evento.target.value)} />
                            </Campo>
                            <Campo rotulo="Complemento">
                                <input value={form.complemento} onChange={(evento) => setCampo("complemento", evento.target.value)} />
                            </Campo>
                        </div>
                        <div className="st-grid st-3">
                            <Campo rotulo="Fone">
                                <input value={form.fone} onChange={(evento) => setCampo("fone", evento.target.value)} onBlur={(evento) => setCampo("fone", formatarTelefone(evento.target.value))} />
                            </Campo>
                            <Campo rotulo="Email">
                                <input type="email" value={form.email} onChange={(evento) => setCampo("email", evento.target.value)} />
                            </Campo>
                            <Campo rotulo="Insc. Municipal">
                                <input value={form.im} onChange={(evento) => setCampo("im", formatarIm(evento.target.value))} />
                            </Campo>
                        </div>
                    </section>

                    <section className="st-secao">
                        <h2>Serviços</h2>
                        <div className="st-grid">
                            <Campo rotulo="Descrição">
                                <textarea value={form.descricao} maxLength={2000} onChange={(evento) => setCampo("descricao", evento.target.value)} />
                            </Campo>
                        </div>
                        <div className="st-grid st-servico">
                            <Campo rotulo="Valor">
                                <Moeda id="st-valor" nome="Valor" valor={form.valor} onChange={aoValor} onBlur={aoSairValor} />
                            </Campo>
                            <Campo rotulo="Natureza da base de cálculo do crédito">
                                <Opcoes nome="Natureza da base de cálculo do crédito" valor={form.naturezaCredito} opcoes={NATUREZAS_CREDITO} onChange={(valor) => setCampo("naturezaCredito", valor)} />
                            </Campo>
                            <Campo rotulo="Origem do crédito">
                                <Opcoes nome="Origem do crédito" valor={form.origemCredito} opcoes={ORIGENS_CREDITO} onChange={(valor) => setCampo("origemCredito", valor)} />
                            </Campo>
                        </div>
                    </section>

                    <section className="st-secao">
                        <h2>Impostos Retidos</h2>
                        <div className="st-grid st-3">
                            {RETIDOS.map(([base, aliq, chave, nome]) => (
                                <FragmentoRetido
                                    key={nome}
                                    nome={nome}
                                    base={form[base]}
                                    aliq={form[aliq]}
                                    valor={valorImposto(calc[chave])}
                                    onBase={(valor) => setCampo(base, valor)}
                                    onAliq={(valor) => setCampo(aliq, valor)}
                                />
                            ))}
                        </div>
                        <div className="st-grid st-6">
                            <Campo rotulo="Alíquota PIS">
                                <Aliquota nome="Alíquota PIS" valor={form.aliqPis} onChange={(valor) => setCampo("aliqPis", valor)} />
                            </Campo>
                            <Campo rotulo="Valor PIS">
                                <Moeda nome="Valor PIS" leitura valor={valorImposto(calc.pis)} />
                            </Campo>
                            <Campo rotulo="Alíquota COFINS">
                                <Aliquota nome="Alíquota COFINS" valor={form.aliqCofins} onChange={(valor) => setCampo("aliqCofins", valor)} />
                            </Campo>
                            <Campo rotulo="Valor COFINS">
                                <Moeda nome="Valor COFINS" leitura valor={valorImposto(calc.cofins)} />
                            </Campo>
                            <Campo rotulo="Alíquota CSLL">
                                <Aliquota nome="Alíquota CSLL" valor={form.aliqCsll} onChange={(valor) => setCampo("aliqCsll", valor)} />
                            </Campo>
                            <Campo rotulo="Valor CSLL">
                                <Moeda nome="Valor CSLL" leitura valor={valorImposto(calc.csll)} />
                            </Campo>
                        </div>
                    </section>

                    <section className="st-secao">
                        <h2>Impostos Creditados</h2>
                        <div className="st-grid st-credito">
                            <Campo rotulo="CST PIS/Pasep">
                                <Opcoes nome="CST PIS/Pasep" valor={form.cstPis} opcoes={CST_PIS_COFINS} onChange={(valor) => setCampo("cstPis", valor)} />
                            </Campo>
                            <Campo rotulo="Base de cálculo PIS/Pasep">
                                <Moeda nome="Base de cálculo PIS/Pasep" valor={form.basePisCred} onChange={(valor) => setCampo("basePisCred", valor)} />
                            </Campo>
                            <Campo rotulo="Alíquota PIS">
                                <Aliquota nome="Alíquota PIS creditado" valor={form.aliqPisCred} onChange={(valor) => setCampo("aliqPisCred", valor)} />
                            </Campo>
                            <Campo rotulo="Valor PIS">
                                <Moeda nome="Valor PIS creditado" leitura valor={valorImposto(calc.pisCred)} />
                            </Campo>
                            <Campo rotulo="CST COFINS">
                                <Opcoes nome="CST COFINS" valor={form.cstCofins} opcoes={CST_PIS_COFINS} onChange={(valor) => setCampo("cstCofins", valor)} />
                            </Campo>
                            <Campo rotulo="Base de cálculo COFINS">
                                <Moeda nome="Base de cálculo COFINS" valor={form.baseCofinsCred} onChange={(valor) => setCampo("baseCofinsCred", valor)} />
                            </Campo>
                            <Campo rotulo="Alíquota COFINS">
                                <Aliquota nome="Alíquota COFINS creditado" valor={form.aliqCofinsCred} onChange={(valor) => setCampo("aliqCofinsCred", valor)} />
                            </Campo>
                            <Campo rotulo="Valor COFINS">
                                <Moeda nome="Valor COFINS creditado" leitura valor={valorImposto(calc.cofinsCred)} />
                            </Campo>
                        </div>
                    </section>

                    <section className="st-secao">
                        <h2>Totais</h2>
                        <div className="st-grid st-totais">
                            <Campo rotulo="Valor total">
                                <Moeda nome="Valor total" leitura valor={calc.valor ? textoMoeda(calc.total) : ""} />
                            </Campo>
                            <Campo rotulo="Valor líquido">
                                <Moeda nome="Valor líquido" leitura valor={calc.valor ? textoMoeda(calc.liquido) : ""} />
                            </Campo>
                        </div>
                    </section>

                    <section className="st-secao">
                        <h2>Pagamento</h2>
                        <div className="st-grid st-pag">
                            <Campo rotulo="Condição de pagamento">
                                <span className="st-condicao">
                                    <input
                                        value={form.condicao}
                                        placeholder="Número de parcelas ou prazos. Exemplos: 30 60, 3x ou 15+2x"
                                        onChange={(evento) => setCampo("condicao", evento.target.value)}
                                        onKeyDown={(evento) => {
                                            if (evento.key === "Enter") {
                                                evento.preventDefault();
                                                gerarParcelas();
                                            }
                                        }}
                                    />
                                    <button type="button" className="st-gerar" onClick={gerarParcelas}>
                                        <Split size={13} />
                                        gerar parcelas
                                    </button>
                                </span>
                            </Campo>
                            <Campo rotulo="Categoria">
                                <select aria-label="Categoria" value={form.categoria} onChange={(evento) => setCampo("categoria", evento.target.value)}>
                                    <option value="">Selecione</option>
                                    {categorias.map((categoria) => (
                                        <option key={categoria.codigo} value={categoria.codigo}>
                                            {categoria.codigo} · {categoria.nome}
                                        </option>
                                    ))}
                                </select>
                            </Campo>
                        </div>
                        {form.parcelas.length ? (
                            <>
                                <table className="st-parcelas">
                                    <thead>
                                        <tr>
                                            <th>Parcela</th>
                                            <th>Vencimento</th>
                                            <th>Valor</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {form.parcelas.map((parcela, indice) => (
                                            <tr key={`${parcela.numero}-${indice}`}>
                                                <td>{parcela.numero}/{form.parcelas.length}</td>
                                                <td>
                                                    <input
                                                        type="date"
                                                        aria-label={`Vencimento da parcela ${parcela.numero}`}
                                                        value={parcela.vencimento || ""}
                                                        onChange={(evento) => alterarParcela(indice, "vencimento", evento.target.value)}
                                                    />
                                                </td>
                                                <td>
                                                    <Moeda
                                                        nome={`Valor da parcela ${parcela.numero}`}
                                                        valor={parcela.valor}
                                                        onChange={(valor) => alterarParcela(indice, "valor", valor)}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                <p className={`st-ajuda${parcelasDiferem ? " is-erro" : ""}`}>
                                    {`R$ ${textoMoeda(somaParcelas)} em parcelas · líquido R$ ${textoMoeda(calc.liquido)}.`}
                                    {meta.contasIds.length ? " Parcelas já lançadas em contas a pagar não são recriadas." : " Ao salvar, as parcelas entram em contas a pagar."}
                                </p>
                            </>
                        ) : null}
                    </section>

                    <section className="st-secao">
                        <h2>Dados adicionais</h2>
                        <div className="st-grid">
                            <Campo rotulo="Observações">
                                <textarea value={form.observacoes} maxLength={2000} onChange={(evento) => setCampo("observacoes", evento.target.value)} />
                            </Campo>
                            <Campo rotulo="Marcadores">
                                <input
                                    value={form.marcadores}
                                    onChange={(evento) => setCampo("marcadores", evento.target.value)}
                                    onKeyDown={(evento) => {
                                        if (evento.key === "Tab" && form.marcadores.trim() && !evento.shiftKey) {
                                            evento.preventDefault();
                                            setCampo("marcadores", `${form.marcadores.replace(/\s+$/, "")}, `);
                                        }
                                    }}
                                />
                            </Campo>
                        </div>
                        <p className="st-ajuda">Separados por vírgula ou tab</p>
                        {marcadoresDe(form.marcadores).length ? (
                            <div className="st-marcadores">
                                {marcadoresDe(form.marcadores).map((marca) => <span key={marca}>{marca}</span>)}
                            </div>
                        ) : null}
                    </section>
                </div>
                <div className="st-footer">
                    <button type="button" className="idx-pill" onClick={salvar} disabled={salvando}>
                        {salvando ? "salvando" : "salvar"}
                    </button>
                    <button type="button" className="idx-text" onClick={() => navigate({ pathname: ROTA, hash: "/" })}>cancelar</button>
                    {meta.id ? <button type="button" className="st-excluir" onClick={excluir}>excluir</button> : null}
                </div>
            </div>
        );
    }

    const rotuloPeriodo = periodo === "todos"
        ? "por período"
        : (PERIODOS.find((item) => item.id === periodo)?.nome || "por período");
    const rotuloSituacao = situacao
        ? (nomeSituacao(situacao) || "por situação")
        : "por situação";
    const rotuloData = CAMPOS_DATA.find((item) => item.id === campoData)?.nome || "data de emissão";
    const incluir = () => navigate({ pathname: ROTA, hash: "/add" });

    return (
        <div className="st-page st-lista">
            <Trilha atual="Serviços Tomados" />
            <header className="st-hero">
                <div className="st-hero-titulo">
                    <span className="st-hero-ico" aria-hidden><FileText size={22} /></span>
                    <div>
                        <h1>Serviços Tomados</h1>
                        <p>Consulte e gerencie notas fiscais de serviços tomados</p>
                    </div>
                </div>
                <button type="button" className="st-incluir" onClick={incluir}>
                    <Plus size={16} />
                    Incluir nota
                </button>
            </header>
            {aviso.texto ? <p className={`st-aviso${aviso.erro ? " is-erro" : ""}`} role="status">{aviso.texto}</p> : null}
            <div className="st-barra" ref={filtrosRef}>
                <label className="st-busca">
                    <Search size={16} />
                    <input
                        value={busca}
                        placeholder="Pesquise pelo número da nota ou remetente"
                        onChange={(evento) => setBusca(evento.target.value)}
                    />
                </label>
                <div className="st-menu">
                    <button type="button" className="st-chip" aria-expanded={menu === "periodo"} onClick={() => abrirMenu("periodo")}>
                        <Calendar size={15} />
                        {rotuloPeriodo}
                        <ChevronDown size={14} />
                    </button>
                    {menu === "periodo" ? (
                        <ul className="st-pop">
                            {PERIODOS.map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        className={periodo === item.id ? "is-on" : ""}
                                        onClick={() => {
                                            setPeriodo(item.id);
                                            setMenu(null);
                                        }}
                                    >
                                        {item.nome}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
                <div className="st-menu">
                    <button type="button" className="st-chip" aria-expanded={menu === "situacao"} onClick={() => abrirMenu("situacao")}>
                        <SlidersHorizontal size={15} />
                        {rotuloSituacao}
                        <ChevronDown size={14} />
                    </button>
                    {menu === "situacao" ? (
                        <ul className="st-pop">
                            <li>
                                <button type="button" className={!situacao ? "is-on" : ""} onClick={() => { setSituacao(""); setMenu(null); }}>
                                    Todas
                                </button>
                            </li>
                            {SITUACOES.map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        className={situacao === item.id ? "is-on" : ""}
                                        onClick={() => {
                                            setSituacao(item.id);
                                            setMenu(null);
                                        }}
                                    >
                                        {item.nome}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
                <div className="st-menu">
                    <button type="button" className="st-chip" aria-expanded={menu === "data"} onClick={() => abrirMenu("data")}>
                        <CalendarDays size={15} />
                        {rotuloData}
                        <ChevronDown size={14} />
                    </button>
                    {menu === "data" ? (
                        <ul className="st-pop">
                            {CAMPOS_DATA.map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        className={campoData === item.id ? "is-on" : ""}
                                        onClick={() => {
                                            setCampoData(item.id);
                                            setMenu(null);
                                        }}
                                    >
                                        {item.nome}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
                <div className="st-menu">
                    <button type="button" className="st-chip" aria-expanded={menu === "mais"} onClick={() => abrirMenu("mais")}>
                        <Filter size={15} />
                        Mais filtros
                    </button>
                    {menu === "mais" ? (
                        <div className="st-pop st-mais">
                            <p>Período personalizado</p>
                            <label>
                                De
                                <input className="st-data" type="date" value={de} onChange={(evento) => { setPeriodo("personalizado"); setDe(evento.target.value); }} />
                            </label>
                            <label>
                                Até
                                <input className="st-data" type="date" value={ate} onChange={(evento) => { setPeriodo("personalizado"); setAte(evento.target.value); }} />
                            </label>
                        </div>
                    ) : null}
                </div>
            </div>

            <div className="st-kpis">
                <article>
                    <span className="st-kpi-ico is-rosa" aria-hidden><FileText size={18} /></span>
                    <div>
                        <small>Total de notas</small>
                        <strong>{resumo.total}</strong>
                    </div>
                </article>
                <article>
                    <span className="st-kpi-ico is-ambar" aria-hidden><Clock size={18} /></span>
                    <div>
                        <small>Aguardando conferência</small>
                        <strong>{resumo.aguardando}</strong>
                    </div>
                </article>
                <article>
                    <span className="st-kpi-ico is-verde" aria-hidden><CheckCircle2 size={18} /></span>
                    <div>
                        <small>Lançadas</small>
                        <strong>{resumo.lancadas}</strong>
                    </div>
                </article>
                <article>
                    <span className="st-kpi-ico is-rosa" aria-hidden><Coins size={18} /></span>
                    <div>
                        <small>Valor total</small>
                        <strong className="is-moeda">{`R$ ${textoMoeda(resumo.valor)}`}</strong>
                    </div>
                </article>
            </div>

            <section className="st-painel">
                <table className="st-grade">
                    <thead>
                        <tr>
                            {[
                                ["numero", "Número da nota"],
                                ["remetente", "Prestador / Remetente"],
                                ["emissao", "Data de emissão"],
                                ["valor", "Valor"],
                                ["situacao", "Situação"]
                            ].map(([campo, rotulo]) => (
                                <th key={campo}>
                                    <button type="button" className={ordem.campo === campo ? "is-on" : ""} onClick={() => alternarOrdem(campo)}>
                                        {rotulo}
                                        <ArrowUpDown size={13} />
                                    </button>
                                </th>
                            ))}
                            <th>Ações</th>
                        </tr>
                    </thead>
                    {ordenadas.length ? (
                        <tbody>
                            {ordenadas.map((nota) => (
                                <tr
                                    key={nota.id}
                                    tabIndex={0}
                                    onClick={() => navigate({ pathname: ROTA, hash: `/edit/${nota.id}` })}
                                    onKeyDown={(evento) => {
                                        if (evento.key === "Enter") {
                                            navigate({ pathname: ROTA, hash: `/edit/${nota.id}` });
                                        }
                                    }}
                                >
                                    <td className="st-num">{nota.numero || "—"}</td>
                                    <td>{nota.nome || "—"}</td>
                                    <td>{dataBr(nota.dataEmissao)}</td>
                                    <td>{`R$ ${textoMoeda(nota.totais?.total ?? parseMoeda(nota.valor))}`}</td>
                                    <td>
                                        <em className={`st-sit is-${nota.situacao || "pendente"}`}>
                                            {nomeSituacao(nota.situacao) || "Pendente"}
                                        </em>
                                    </td>
                                    <td>
                                        <button
                                            type="button"
                                            className="st-acao"
                                            aria-label={`Editar nota ${nota.numero || ""}`}
                                            onClick={(evento) => {
                                                evento.stopPropagation();
                                                navigate({ pathname: ROTA, hash: `/edit/${nota.id}` });
                                            }}
                                        >
                                            <Pencil size={15} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    ) : null}
                </table>
                {ordenadas.length ? null : (
                    <div className="st-vazio">
                        <NotaVazia />
                        <strong>Nenhuma nota de serviço encontrada</strong>
                        <p>Ajuste os filtros ou inclua uma nova nota fiscal de serviço.</p>
                        <div className="st-vazio-acoes">
                            <button type="button" className="st-limpar" onClick={limparFiltros}>
                                <Filter size={15} />
                                Limpar filtros
                            </button>
                            <button type="button" className="st-incluir" onClick={incluir}>
                                <Plus size={16} />
                                Incluir nota
                            </button>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}

function NotaVazia() {
    return (
        <svg className="st-ilustra" viewBox="0 0 120 96" aria-hidden>
            <path d="M78 18l8-10" stroke="#ff8ac0" strokeWidth="3" strokeLinecap="round" />
            <path d="M90 24l12-4" stroke="#ff8ac0" strokeWidth="3" strokeLinecap="round" />
            <path d="M86 36l10 6" stroke="#ffb3d6" strokeWidth="3" strokeLinecap="round" />
            <rect x="28" y="16" width="52" height="66" rx="8" fill="#fff" stroke="#ff2f92" strokeWidth="3" />
            <path d="M62 16v14h18" fill="#ffe4f1" stroke="#ff2f92" strokeWidth="3" />
            <path d="M40 44h28M40 54h22M40 64h16" stroke="#ffb3d6" strokeWidth="3" strokeLinecap="round" />
        </svg>
    );
}

function FragmentoRetido({ nome, base, aliq, valor, onBase, onAliq }) {
    return (
        <>
            <Campo rotulo={`Base ${nome}`}>
                <Moeda nome={`Base ${nome}`} valor={base} onChange={onBase} />
            </Campo>
            <Campo rotulo={`Alíquota ${nome}`}>
                <Aliquota nome={`Alíquota ${nome}`} valor={aliq} onChange={onAliq} />
            </Campo>
            <Campo rotulo={`Valor ${nome}`}>
                <Moeda nome={`Valor ${nome}`} leitura valor={valor} />
            </Campo>
        </>
    );
}
