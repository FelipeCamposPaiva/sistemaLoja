import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Info, KeyRound, LayoutGrid, Lock, Pencil, Search, Trash2, X } from "lucide-react";

import { ESTADOS, lerContatos, normalizarTipoPessoa, usaCnpj } from "../../constants/contatos";
import { UNIDADE_EVT, UNIDADES, unidadeAtual } from "../../constants/empresas";
import { capitalizarNome, formatarCep, formatarCnpj, formatarCpf, formatarIe } from "../../constants/mascarasContato";
import ROTAS, { rotaContato, rotaTecnico, rotaTecnicoEditar } from "../../constants/rotas";
import { SETORES_OS, buscarTecnicoCadastro, buscarTecnicoDoContato, excluirTecnico, formularioTecnico, publicarContatosTecnicos, salvarTecnico } from "../../constants/tecnicos";
import {
    CONTRIBUINTES_VENDEDOR,
    LIBERACOES_COMISSAO,
    MODULOS_VENDEDOR,
    PERFIS_CONTATO_VENDEDOR,
    rotuloPerfisContato,
    SITUACOES_ACESSO,
    TIPOS_PESSOA_VENDEDOR,
    numeroComissao,
    sugerirUsuario,
    textoComissao
} from "../../constants/vendedoresCadastro";
import { buscarCep } from "../../services/cep.service";
import { consultarCnpjReceita, consultarCpfReceita } from "../../services/cnpj.service";
import { buscarClientePorChave } from "../../services/clientes.service";
import { depositosDaEmpresa, empresaDoDeposito } from "../../services/estoqueLocais";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/clientes.css";
import "../../styles/pages/vendedores.css";
import "../../styles/pages/tecnicos.css";

function digitos(valor) {
    return String(valor || "").replace(/\D/g, "");
}

function textoDeposito(nome) {
    const empresa = empresaDoDeposito(nome);
    if (!nome) {
        return "";
    }
    return empresa ? `${nome} · ${empresa.nome}` : nome;
}

function nomeOpcao(lista, id) {
    return lista.find((item) => String(item.id) === String(id))?.nome || "";
}

function cepExibicao(valor) {
    const numeros = digitos(valor);
    if (numeros.length !== 8) {
        return String(valor || "").trim();
    }
    return `${numeros.slice(0, 2)}.${numeros.slice(2, 5)}-${numeros.slice(5)}`;
}

function situacaoCurta(id) {
    return id === "inativo" ? "Inativo" : "Ativo";
}

function VinculoContato({ contatoId }) {
    if (!contatoId) {
        return null;
    }
    return (
        <p className="vend-vinculo">
            Nome, documento, contato e endereço vêm do cadastro de clientes e fornecedores.
            <Link to={rotaContato({ id: contatoId })}> abrir contato</Link>
        </p>
    );
}

function rotuloSetor(id) {
    return SETORES_OS.find((setor) => setor.id === id)?.label || id || "";
}

function deContato(contato) {
    const existente = buscarTecnicoDoContato(contato);
    const tipo = normalizarTipoPessoa(contato.tipoPessoa) || existente?.tipoPessoa || "PF";
    const documento = usaCnpj(tipo) ? formatarCnpj(contato.cpfCnpj) : formatarCpf(contato.cpfCnpj);
    return formularioTecnico({
        ...(existente || {}),
        contatoId: contato.id ?? contato.tinyId ?? existente?.contatoId ?? "",
        nome: contato.nome || existente?.nome || "",
        fantasia: contato.fantasia || existente?.fantasia || "",
        tipoPessoa: tipo,
        cpfCnpj: documento || existente?.cpfCnpj || "",
        contribuinte: contato.contribuinte || existente?.contribuinte || "0",
        ie: contato.ie || contato.rg || existente?.ie || "",
        cep: formatarCep(contato.cep || existente?.cep || ""),
        cidade: contato.municipio || contato.cidade || existente?.cidade || "Volta Redonda",
        uf: contato.uf || existente?.uf || "RJ",
        endereco: contato.endereco || existente?.endereco || "",
        bairro: contato.bairro || existente?.bairro || "",
        numero: contato.numero || existente?.numero || "",
        complemento: contato.complemento || existente?.complemento || "",
        telefone: contato.telefone || existente?.telefone || "",
        celular: contato.celular || existente?.celular || "",
        email: contato.email || existente?.email || "",
        id: existente?.id,
        codigo: existente?.codigo || "",
        comissao: existente?.comissao ?? existente?.comissaoPct ?? 8,
        modulos: existente?.modulos,
        situacaoAcesso: existente?.situacaoAcesso,
        deposito: existente?.deposito,
        cargo: existente?.cargo || "Técnico",
        setor: existente?.setor || "PRODUCAO",
        usuario: existente?.usuario || sugerirUsuario(contato.nome),
        liberacaoComissao: existente?.liberacaoComissao,
        tipoComissao: existente?.tipoComissao,
        observacoes: existente?.observacoes || "",
        status: existente?.status,
        excluido: existente?.excluido || false
    });
}

export default function TecnicoForm({ chave, visualizando = false, contatoChave = "" }) {
    const { hash } = useLocation();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const idUrl = decodeURIComponent(chave || String(hash || "").match(/^#\/?(?:edit|view)\/([^/?#]+)/)?.[1] || "");
    const [form, setForm] = useState(() => formularioTecnico());
    const [naoEncontrado, setNaoEncontrado] = useState(false);
    const [erro, setErro] = useState("");
    const [aviso, setAviso] = useState("");
    const [avisoDoc, setAvisoDoc] = useState("");
    const [avisoCep, setAvisoCep] = useState("");
    const [consultando, setConsultando] = useState(false);
    const [buscandoCep, setBuscandoCep] = useState(false);
    const [perfisAberto, setPerfisAberto] = useState(false);
    const [maisAberto, setMaisAberto] = useState(false);
    const [senhaAberta, setSenhaAberta] = useState(false);
    const [senhaNova, setSenhaNova] = useState("");
    const [senhaConfirma, setSenhaConfirma] = useState("");
    const avisoPendente = useRef("");
    const contatoId = contatoChave || params.get("contato") || "";
    const sufixo = digitos(unidadeAtual().cnpj);
    const tipoPessoa = normalizarTipoPessoa(form.tipoPessoa) || "PF";
    const documentoCnpj = usaCnpj(tipoPessoa);
    const [empresaId, setEmpresaId] = useState(() => unidadeAtual().id);
    const depositos = useMemo(() => depositosDaEmpresa(empresaId), [empresaId]);
    const empresa = useMemo(
        () => UNIDADES.find((item) => item.id === empresaId) || unidadeAtual(),
        [empresaId]
    );

    useEffect(() => {
        function sync() {
            setEmpresaId(unidadeAtual().id);
        }
        window.addEventListener(UNIDADE_EVT, sync);
        return () => window.removeEventListener(UNIDADE_EVT, sync);
    }, []);

    function alinharDeposito(parcial) {
        if (visualizando || !depositos.length) {
            return parcial;
        }
        const nome = depositos.some((item) => item.nome === parcial.deposito) ? parcial.deposito : depositos[0].nome;
        return { ...parcial, deposito: nome, empresaId };
    }

    useEffect(() => {
        if (!perfisAberto) {
            return undefined;
        }
        function fechar(evento) {
            if (!evento.target.closest?.(".vend-perfil-drop")) {
                setPerfisAberto(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [perfisAberto]);

    useEffect(() => {
        let vivo = true;
        setErro("");
        setAvisoDoc("");
        setAvisoCep("");
        if (avisoPendente.current) {
            setAviso(avisoPendente.current);
            avisoPendente.current = "";
        } else {
            setAviso("");
        }
        if (idUrl) {
            const item = buscarTecnicoCadastro(idUrl);
            if (!item) {
                setNaoEncontrado(true);
                return undefined;
            }
            setForm(alinharDeposito(formularioTecnico(item)));
            setNaoEncontrado(false);
            return undefined;
        }
        if (!contatoId) {
            setForm(alinharDeposito(formularioTecnico()));
            return undefined;
        }
        const local = lerContatos().find((item) => (
            String(item.id) === String(contatoId) || String(item.tinyId || "") === String(contatoId)
        ));
        if (local) {
            setForm(alinharDeposito(deContato(local)));
            return undefined;
        }
        buscarClientePorChave(contatoId)
            .then((contato) => {
                if (vivo && contato) {
                    setForm(alinharDeposito(deContato(contato)));
                }
            })
            .catch(() => null);
        return () => {
            vivo = false;
        };
    }, [idUrl, contatoId]);

    useEffect(() => {
        if (visualizando || !depositos.length) {
            return;
        }
        setForm((atual) => {
            const nome = depositos.some((item) => item.nome === atual.deposito) ? atual.deposito : depositos[0].nome;
            if (atual.deposito === nome && atual.empresaId === empresaId) {
                return atual;
            }
            return { ...atual, deposito: nome, empresaId };
        });
    }, [depositos, visualizando, empresaId]);

    useEffect(() => {
        if (visualizando && params.get("senha") === "1") {
            setSenhaAberta(true);
        }
    }, [visualizando, params]);

    function fecharSenha() {
        setSenhaAberta(false);
        if (params.get("senha") !== "1") {
            return;
        }
        const proximos = new URLSearchParams(params);
        proximos.delete("senha");
        navigate({ pathname: "/tecnicos", search: proximos.toString(), hash }, { replace: true });
    }

    function setCampo(campo, valor) {
        setForm((atual) => ({ ...atual, [campo]: valor }));
    }

    function alternarPerfil(id) {
        setForm((atual) => {
            const atuais = atual.perfisContato || [];
            const perfisContato = atuais.includes(id)
                ? atuais.filter((item) => item !== id)
                : [...atuais, id];
            return { ...atual, perfisContato };
        });
    }

    function alternarModulo(id) {
        setForm((atual) => ({
            ...atual,
            modulos: { ...atual.modulos, [id]: !atual.modulos?.[id] }
        }));
    }

    async function consultarDocumento() {
        setAvisoDoc("");
        setConsultando(true);
        try {
            if (documentoCnpj) {
                const dados = await consultarCnpjReceita(form.cpfCnpj);
                if (!dados) {
                    setAvisoDoc("CNPJ não encontrado.");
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
                    cidade: dados.municipio || atual.cidade,
                    uf: dados.uf || atual.uf,
                    telefone: atual.telefone || dados.telefone || "",
                    usuario: atual.usuario || sugerirUsuario(dados.nome || atual.nome)
                }));
                setAvisoDoc("Dados preenchidos com a consulta.");
                return;
            }
            const dados = await consultarCpfReceita(form.cpfCnpj);
            if (!dados || dados.valido === false) {
                setAvisoDoc("CPF não encontrado.");
                return;
            }
            setAvisoDoc("CPF localizado na consulta.");
        } catch (falha) {
            setAvisoDoc(falha?.message || "Não foi possível consultar o documento.");
        } finally {
            setConsultando(false);
        }
    }

    async function completarCep() {
        setAvisoCep("");
        setBuscandoCep(true);
        try {
            const dados = await buscarCep(form.cep);
            if (!dados) {
                setAvisoCep("CEP não encontrado.");
                return;
            }
            setForm((atual) => ({
                ...atual,
                cep: dados.cep || atual.cep,
                endereco: dados.endereco || atual.endereco,
                bairro: dados.bairro || atual.bairro,
                cidade: dados.municipio || atual.cidade,
                uf: dados.uf || atual.uf,
                complemento: atual.complemento || dados.complemento || ""
            }));
        } catch (falha) {
            setAvisoCep(falha?.message || "Não foi possível consultar o CEP.");
        } finally {
            setBuscandoCep(false);
        }
    }

    async function salvar() {
        if (!String(form.nome || "").trim()) {
            setErro("Informe o nome do técnico.");
            return;
        }
        const situacao = form.situacaoAcesso || "ativo-sistema";
        const item = salvarTecnico({
            ...form,
            deposito: depositos.some((item) => item.nome === form.deposito) ? form.deposito : (depositos[0]?.nome || form.deposito),
            empresaId,
            nome: form.nome.trim(),
            usuario: String(form.usuario || "").trim() || sugerirUsuario(form.nome),
            comissao: numeroComissao(form.comissao),
            comissaoPct: numeroComissao(form.comissao),
            status: form.status === "excluido" ? "excluido" : situacao === "inativo" ? "inativo" : "ativo",
            ativo: situacao !== "inativo" && form.status !== "excluido",
            excluido: Boolean(form.excluido)
        });
        if (item.contatoEspelho) {
            await publicarContatosTecnicos([{ contato: item.contatoEspelho, novo: item.contatoNovo }]);
        }
        const fresco = buscarTecnicoCadastro(item.id) || item;
        setForm(formularioTecnico(fresco));
        setErro("");
        avisoPendente.current = "Técnico salvo.";
        setAviso("Técnico salvo.");
        navigate(rotaTecnico(fresco), { replace: true });
    }

    function excluirAtual() {
        if (!window.confirm(`Excluir ${form.nome}? O registro vai para Excluídos.`)) {
            return;
        }
        excluirTecnico(form.id);
        navigate(ROTAS.TECNICOS);
    }

    function salvarSenha(evento) {
        evento.preventDefault();
        if (senhaNova.trim().length < 4) {
            setErro("A senha precisa ter ao menos 4 caracteres.");
            return;
        }
        if (senhaNova !== senhaConfirma) {
            setErro("As senhas não conferem.");
            return;
        }
        salvarTecnico({
            ...form,
            senha: senhaNova,
            comissao: numeroComissao(form.comissao),
            comissaoPct: numeroComissao(form.comissao)
        });
        setSenhaNova("");
        setSenhaConfirma("");
        fecharSenha();
        setErro("");
        setAviso("Senha de acesso alterada.");
    }

    if (naoEncontrado) {
        return (
            <div className="ctt-page ctt-form-page nct vend-form-page">
                <div className="nct-topo">
                    <button type="button" className="nct-voltar" onClick={() => navigate(ROTAS.TECNICOS)}>
                        <ChevronLeft size={16} />
                        voltar
                    </button>
                </div>
                <section className="nct-card">
                    <h2>Técnico não encontrado</h2>
                    <p>Esse cadastro não está na lista de técnicos.</p>
                </section>
            </div>
        );
    }

    if (visualizando) {
        const documento = usaCnpj(tipoPessoa) ? "CNPJ" : "CPF";
        const liberacao = nomeOpcao(LIBERACOES_COMISSAO, form.liberacaoComissao) || "Liberação integral no faturamento";
        const campos = [
            ["Nome", form.nome],
            ["Fantasia", form.fantasia],
            ["Código", form.codigo],
            ["Cargo", form.cargo],
            ["Setor", rotuloSetor(form.setor)],
            ["Tipo de Pessoa", nomeOpcao(TIPOS_PESSOA_VENDEDOR, tipoPessoa)],
            [documento, form.cpfCnpj],
            ["Contribuinte", nomeOpcao(CONTRIBUINTES_VENDEDOR, form.contribuinte)],
            ["Inscrição Estadual", form.ie],
            ["CEP", cepExibicao(form.cep)],
            ["Cidade", form.cidade],
            ["UF", form.uf],
            ["Endereço", form.endereco, "is-largo"],
            ["Bairro", form.bairro],
            ["Número", form.numero],
            ["Complemento", form.complemento],
            ["Telefone", form.telefone],
            ["Celular", form.celular],
            ["Email", form.email],
            ["E-mail para comunicações", form.emailComunicacoes],
            ["Situação", situacaoCurta(form.situacaoAcesso)],
            ["Depósito", textoDeposito(form.deposito)]
        ].filter(([, valor]) => String(valor || "").trim());

        return (
            <div className="ctt-page ctt-form-page nct vend-form-page is-view">
                {erro ? (
                    <div className="nct-erro" role="alert">
                        <div>
                            <strong>Erro</strong>
                            <p>{erro}</p>
                        </div>
                        <button type="button" onClick={() => setErro("")} aria-label="Fechar aviso">
                            <X size={16} />
                        </button>
                    </div>
                ) : null}
                <div className="nct-topo">
                    <div className="nct-topo-esq">
                        <button type="button" className="nct-voltar" onClick={() => navigate(ROTAS.TECNICOS)}>
                            <ChevronLeft size={16} />
                            voltar
                        </button>
                        <nav className="nct-crumb" aria-label="Trilha">
                            <Link to={ROTAS.INDICE}>início</Link>
                            <ChevronRight size={14} />
                            <span>cadastros</span>
                            <ChevronRight size={14} />
                            <Link to={ROTAS.TECNICOS}>técnicos</Link>
                        </nav>
                    </div>
                    <nav className="nct-acoes" aria-label="Ações do técnico">
                        <Link to={`${ROTAS.COMISSOES}?tecnico=${encodeURIComponent(form.nome || "")}`}>gerenciar comissões</Link>
                        <button type="button" className="nct-editar" onClick={() => navigate(rotaTecnicoEditar(form))}>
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
                                    <Link to={`${ROTAS.COMISSOES}?tecnico=${encodeURIComponent(form.nome || "")}`} onClick={() => setMaisAberto(false)}>
                                        <LayoutGrid size={16} />
                                        gerenciar comissões
                                    </Link>
                                    <button type="button" onClick={() => { setMaisAberto(false); excluirAtual(); }}>
                                        <Trash2 size={16} />
                                        excluir técnico
                                    </button>
                                    <button type="button" onClick={() => { setMaisAberto(false); setErro(""); setSenhaAberta(true); }}>
                                        <KeyRound size={16} />
                                        alterar senha de acesso
                                    </button>
                                </div>
                            ) : null}
                        </div>
                    </nav>
                </div>

                <header className="nct-head">
                    <div className="nct-title">
                        <div>
                            <h2>Técnico</h2>
                            <VinculoContato contatoId={form.contatoId} />
                            {aviso ? <p className="vend-salvo">{aviso}</p> : null}
                        </div>
                    </div>
                </header>

                <section className="nct-card">
                    <dl className="vend-view">
                        {campos.map(([rotulo, valor, extra]) => (
                            <div key={rotulo} className={extra || ""}>
                                <dt>{rotulo}</dt>
                                <dd>{valor}</dd>
                            </div>
                        ))}
                    </dl>
                </section>

                <section className="nct-card">
                    <h3>Comissionamento</h3>
                    <dl className="vend-view">
                        <div className="is-largo">
                            <dt>Regras para liberação de comissões</dt>
                            <dd>{liberacao}</dd>
                        </div>
                        <div className="is-largo">
                            <dd className="vend-view-ok">
                                <Check size={16} />
                                {form.tipoComissao === "descontos"
                                    ? "Comissão com alíquota conforme descontos"
                                    : "Comissão com alíquota fixa"}
                            </dd>
                        </div>
                        <div>
                            <dt>Alíquota de comissão</dt>
                            <dd>{textoComissao(form.comissao)} %</dd>
                        </div>
                    </dl>
                </section>

                <section className="nct-card">
                    <h3>Observações</h3>
                    <p className="vend-view-obs">{String(form.observacoes || "").trim() || "—"}</p>
                </section>

                {senhaAberta ? (
                    <div className="pv-modal-bg" onClick={fecharSenha}>
                        <form className="pv-modal vend-modal" onClick={(evento) => evento.stopPropagation()} onSubmit={salvarSenha}>
                            <h3>Alterar senha de acesso</h3>
                            <p className="vend-senha-nota">
                                <Lock size={14} />
                                A nova senha vale para o usuário {form.usuario || "deste técnico"}.
                            </p>
                            <label>
                                Nova senha
                                <input type="password" value={senhaNova} autoFocus onChange={(e) => setSenhaNova(e.target.value)} autoComplete="new-password" />
                            </label>
                            <label>
                                Confirmar senha
                                <input type="password" value={senhaConfirma} onChange={(e) => setSenhaConfirma(e.target.value)} autoComplete="new-password" />
                            </label>
                            <div className="ctt-menu-acoes">
                                <button type="submit" className="ctt-btn-incluir">salvar</button>
                                <button type="button" className="vend-cancelar" onClick={fecharSenha}>cancelar</button>
                            </div>
                        </form>
                    </div>
                ) : null}
            </div>
        );
    }

    return (
        <div className="ctt-page ctt-form-page nct vend-form-page">
            {erro ? (
                <div className="nct-erro" role="alert">
                    <div>
                        <strong>Erro</strong>
                        <p>{erro}</p>
                    </div>
                    <button type="button" onClick={() => setErro("")} aria-label="Fechar aviso">
                        <X size={16} />
                    </button>
                </div>
            ) : null}
            <div className="nct-topo">
                <div className="nct-topo-esq">
                    <button type="button" className="nct-voltar" onClick={() => navigate(ROTAS.TECNICOS)}>
                        <ChevronLeft size={16} />
                        voltar
                    </button>
                    <nav className="nct-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <ChevronRight size={14} />
                        <span>cadastros</span>
                        <ChevronRight size={14} />
                        <Link to={ROTAS.TECNICOS}>técnicos</Link>
                    </nav>
                </div>
                {visualizando && form.id ? (
                    <button type="button" className="nct-editar" onClick={() => navigate(rotaTecnicoEditar(form))}>
                        <Pencil size={15} />
                        editar
                    </button>
                ) : null}
            </div>

            <header className="nct-head">
                <div className="nct-title">
                    <div>
                        <h2>Técnico</h2>
                        <VinculoContato contatoId={form.contatoId} />
                        {aviso ? <p className="vend-salvo">{aviso}</p> : null}
                    </div>
                </div>
            </header>

            <section className="nct-card">
                <div className="ctt-grid">
                    <label className="span-5">
                        Nome
                        <input
                            value={form.nome}
                            onChange={(e) => setCampo("nome", e.target.value)}
                            onBlur={(e) => {
                                const nome = capitalizarNome(e.target.value);
                                setForm((atual) => ({
                                    ...atual,
                                    nome,
                                    usuario: atual.usuario || sugerirUsuario(nome)
                                }));
                            }}
                        />
                    </label>
                    <label className="span-5">
                        Fantasia
                        <input
                            value={form.fantasia}
                            onChange={(e) => setCampo("fantasia", e.target.value)}
                            onBlur={(e) => setCampo("fantasia", capitalizarNome(e.target.value))}
                        />
                    </label>
                    <label className="span-2">
                        Código
                        <input value={form.codigo || ""} readOnly disabled placeholder="Matrícula da equipe" title="Número da matrícula na Equipe" />
                    </label>
                    <label className="span-4">
                        Cargo
                        <input
                            value={form.cargo}
                            onChange={(e) => setCampo("cargo", e.target.value)}
                            onBlur={(e) => setCampo("cargo", capitalizarNome(e.target.value))}
                        />
                    </label>
                    <label className="span-4">
                        Setor
                        <select value={form.setor || "PRODUCAO"} onChange={(e) => setCampo("setor", e.target.value)}>
                            {SETORES_OS.map((setor) => (
                                <option key={setor.id} value={setor.id}>{setor.label}</option>
                            ))}
                        </select>
                    </label>
                    <label className="span-3">
                        Tipo de Pessoa
                        <select
                            value={tipoPessoa}
                            onChange={(e) => {
                                setCampo("tipoPessoa", e.target.value);
                                setCampo("cpfCnpj", "");
                                setAvisoDoc("");
                            }}
                        >
                            {TIPOS_PESSOA_VENDEDOR.map((item) => (
                                <option key={item.id} value={item.id}>{item.nome}</option>
                            ))}
                        </select>
                    </label>
                    <label className="span-3">
                        {documentoCnpj ? "CNPJ" : "CPF"}
                        <span className="nct-cep">
                            <input
                                value={form.cpfCnpj}
                                onChange={(e) => {
                                    setCampo("cpfCnpj", documentoCnpj ? formatarCnpj(e.target.value) : formatarCpf(e.target.value));
                                    setAvisoDoc("");
                                }}
                                placeholder={documentoCnpj ? "00.000.000/0000-00" : "000.000.000-00"}
                            />
                            <button
                                type="button"
                                className="nct-lupa"
                                aria-label="Consultar documento"
                                disabled={consultando || visualizando}
                                onClick={consultarDocumento}
                            >
                                <Search size={16} />
                            </button>
                        </span>
                        {avisoDoc ? <small>{avisoDoc}</small> : null}
                    </label>
                    <label className="span-3">
                        Contribuinte
                        <select value={form.contribuinte} onChange={(e) => setCampo("contribuinte", e.target.value)}>
                            {CONTRIBUINTES_VENDEDOR.map((item) => (
                                <option key={item.id} value={item.id}>{item.nome}</option>
                            ))}
                        </select>
                    </label>
                    <label className="span-3">
                        Inscrição Estadual
                        <input
                            value={form.ie}
                            onChange={(e) => setCampo("ie", formatarIe(e.target.value, form.uf))}
                        />
                    </label>
                    <label className="span-3">
                        CEP
                        <span className="nct-cep">
                            <input
                                value={form.cep}
                                onChange={(e) => {
                                    setCampo("cep", formatarCep(e.target.value));
                                    setAvisoCep("");
                                }}
                                placeholder="00000-000"
                            />
                            <button
                                type="button"
                                className="nct-lupa"
                                aria-label="Buscar CEP"
                                disabled={buscandoCep || visualizando}
                                onClick={completarCep}
                            >
                                <Search size={16} />
                            </button>
                        </span>
                        {buscandoCep ? <small>Buscando endereço...</small> : null}
                        {avisoCep ? <small>{avisoCep}</small> : null}
                    </label>
                    <label className="span-6">
                        Cidade
                        <input value={form.cidade} onChange={(e) => setCampo("cidade", e.target.value)} />
                    </label>
                    <label className="span-3">
                        UF
                        <select value={form.uf} onChange={(e) => setCampo("uf", e.target.value)}>
                            <option value="">Selecione</option>
                            {ESTADOS.map((uf) => (
                                <option key={uf} value={uf}>{uf}</option>
                            ))}
                        </select>
                    </label>
                    <label className="span-12">
                        Endereço
                        <input value={form.endereco} onChange={(e) => setCampo("endereco", e.target.value)} />
                    </label>
                    <label className="span-6">
                        Bairro
                        <input value={form.bairro} onChange={(e) => setCampo("bairro", e.target.value)} />
                    </label>
                    <label className="span-2">
                        Número
                        <input value={form.numero} onChange={(e) => setCampo("numero", e.target.value)} />
                    </label>
                    <label className="span-4">
                        Complemento
                        <input value={form.complemento} onChange={(e) => setCampo("complemento", e.target.value)} />
                    </label>
                    <label className="span-4">
                        Telefone
                        <input value={form.telefone} onChange={(e) => setCampo("telefone", e.target.value)} />
                    </label>
                    <label className="span-4">
                        Celular
                        <input value={form.celular} onChange={(e) => setCampo("celular", e.target.value)} />
                    </label>
                    <label className="span-4">
                        Email
                        <input value={form.email} onChange={(e) => setCampo("email", e.target.value)} />
                    </label>
                    <label className="span-4">
                        Situação
                        <select value={form.situacaoAcesso} onChange={(e) => setCampo("situacaoAcesso", e.target.value)}>
                            {SITUACOES_ACESSO.map((item) => (
                                <option key={item.id} value={item.id}>{item.nome}</option>
                            ))}
                        </select>
                    </label>
                    <label className="span-4">
                        Depósito
                        <select value={form.deposito} onChange={(e) => setCampo("deposito", e.target.value)} title={empresa.nome}>
                            {depositos.map((item) => (
                                <option key={item.codigo} value={item.nome}>{item.nome}</option>
                            ))}
                        </select>
                        <span className="vend-empresa-dep">{empresa.nome}</span>
                    </label>
                    <label className="span-4">
                        <span className="vend-rotulo">
                            E-mail para comunicações
                            <Info size={14} title="E-mail usado nas comunicações enviadas a este técnico." />
                        </span>
                        <input
                            type="email"
                            value={form.emailComunicacoes}
                            onChange={(e) => setCampo("emailComunicacoes", e.target.value)}
                            placeholder="email@empresa.com"
                        />
                    </label>
                </div>
            </section>

            <section className="nct-card">
                <h3>Dados de acesso</h3>
                <div className="ctt-grid">
                    <label className="span-6">
                        Usuário do Sistema
                        <span className="vend-usuario">
                            <input
                                value={form.usuario}
                                onChange={(e) => setCampo("usuario", e.target.value.toLowerCase().replace(/\s/g, ""))}
                                autoComplete="off"
                            />
                            <input value={sufixo ? `@${sufixo}` : ""} readOnly disabled aria-label="Empresa do usuário" />
                        </span>
                    </label>
                </div>
                <p className="vend-senha-nota">
                    <Lock size={14} />
                    Para realizar a alteração da senha de acesso, utilize a opção &quot;alterar senha de acesso&quot; localizada no menu de contexto.
                </p>
            </section>

            <section className="nct-card">
                <h3>Restrições de acesso</h3>
                <div className="vend-checks">
                    <label>
                        <input
                            type="checkbox"
                            checked={Boolean(form.horarioRestrito)}
                            onChange={(e) => setCampo("horarioRestrito", e.target.checked)}
                        />
                        Acesso restrito por horário
                    </label>
                    <label>
                        <input
                            type="checkbox"
                            checked={Boolean(form.ipRestrito)}
                            onChange={(e) => setCampo("ipRestrito", e.target.checked)}
                        />
                        Acesso restrito por IP
                        <Info size={14} title="Utilize esta opção apenas caso tenha IP fixo." />
                    </label>
                    <p className="vend-ajuda">Utilize esta opção apenas caso tenha IP fixo.</p>
                </div>
                <div className="vend-perfil">
                    <span>Pode acessar contatos com o perfil</span>
                    <div className="vend-perfil-drop">
                        <button
                            type="button"
                            className={perfisAberto ? "is-on" : ""}
                            aria-expanded={perfisAberto}
                            disabled={visualizando}
                            onClick={() => setPerfisAberto((aberto) => !aberto)}
                        >
                            <span>{rotuloPerfisContato(form.perfisContato)}</span>
                            <ChevronDown size={16} />
                        </button>
                        {perfisAberto ? (
                            <div className="vend-perfil-menu" role="group" aria-label="Perfis de contato">
                                {PERFIS_CONTATO_VENDEDOR.map((item) => (
                                    <label key={item.id}>
                                        <input
                                            type="checkbox"
                                            checked={(form.perfisContato || []).includes(item.id)}
                                            onChange={() => alternarPerfil(item.id)}
                                        />
                                        {item.nome}
                                    </label>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </div>
            </section>

            <section className="nct-card">
                <h3>Módulos que podem ser acessados pelo técnico</h3>
                <div className="vend-checks">
                    {MODULOS_VENDEDOR.map((item) => (
                        <label key={item.id}>
                            <input
                                type="checkbox"
                                checked={Boolean(form.modulos?.[item.id])}
                                onChange={() => alternarModulo(item.id)}
                            />
                            {item.nome}
                        </label>
                    ))}
                </div>
            </section>

            <section className="nct-card">
                <h3>Comissionamento</h3>
                <p className="vend-sec-nota">Regras para liberação de comissões</p>
                <label className="vend-perfil">
                    <select value={form.liberacaoComissao} onChange={(e) => setCampo("liberacaoComissao", e.target.value)}>
                        {LIBERACOES_COMISSAO.map((item) => (
                            <option key={item.id} value={item.id}>{item.nome}</option>
                        ))}
                    </select>
                </label>
                <div className="vend-radios">
                    <label>
                        <input
                            type="radio"
                            name="tipoComissao"
                            checked={form.tipoComissao !== "descontos"}
                            onChange={() => setCampo("tipoComissao", "fixa")}
                        />
                        Comissão com alíquota fixa
                    </label>
                    <label>
                        <input
                            type="radio"
                            name="tipoComissao"
                            checked={form.tipoComissao === "descontos"}
                            onChange={() => setCampo("tipoComissao", "descontos")}
                        />
                        Comissão com alíquota conforme descontos
                    </label>
                </div>
                <label className="vend-perfil">
                    Alíquota de comissão
                    <span className="vend-aliquota">
                        <input
                            value={form.comissao}
                            inputMode="decimal"
                            onChange={(e) => setCampo("comissao", e.target.value)}
                            onBlur={(e) => setCampo("comissao", textoComissao(numeroComissao(e.target.value)))}
                        />
                        <span>%</span>
                    </span>
                </label>
                <label className="vend-flag vend-flag-bloco">
                    <input
                        type="checkbox"
                        checked={Boolean(form.ignorarLinhas)}
                        onChange={(e) => setCampo("ignorarLinhas", e.target.checked)}
                    />
                    Desconsiderar comissionamento por linhas de produto para este técnico
                </label>
            </section>

            <section className="nct-card">
                <h3>Observações</h3>
                <label className="ctt-obs">
                    <textarea rows={8} value={form.observacoes} onChange={(e) => setCampo("observacoes", e.target.value)} />
                </label>
            </section>

            <footer className="nct-footer">
                <button type="button" className="nct-save" onClick={salvar}>
                    salvar
                </button>
                <button type="button" className="nct-cancel" onClick={() => navigate(form.id ? rotaTecnico(form) : ROTAS.TECNICOS)}>
                    cancelar
                </button>
            </footer>
        </div>
    );
}
