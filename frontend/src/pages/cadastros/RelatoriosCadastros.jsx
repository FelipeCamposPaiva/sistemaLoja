import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Columns3, Download, Layers, Plus, Printer, Save, Trash2, X } from "lucide-react";

import ROTAS from "../../constants/rotas";
import ROLES from "../../constants/security/roles";
import useAuth from "../../hooks/useAuth";
import {
    ABAS,
    aplicarRelatorio,
    baixarCsv,
    baixarExcel,
    baixarPdf,
    carregarLinhas,
    colunaNumerica,
    dadosEmpresa,
    excluirPersonalizado,
    filtrosVisiveis,
    FONTES,
    fontePorId,
    lerPersonalizados,
    mensagemVazia,
    nomeArquivo,
    opcoesDe,
    outrosRelatorios,
    PERMISSAO_ABA,
    relatorioPorCodigo,
    relatoriosDaAba,
    rotuloColuna,
    salvarPersonalizado
} from "./relatoriosCadastro";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/relatorios-cadastros.css";

function semAcento(valor) {
    return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function permissoesDo(usuario) {
    if (Array.isArray(usuario?.permissoes) && usuario.permissoes.length) {
        return usuario.permissoes;
    }
    const bruto = String(usuario?.perfil || usuario?.role || "").toUpperCase();
    const perfil = bruto === "VENDEDOR" ? "VENDAS" : bruto === "GRAFICA" ? "PRODUCAO" : bruto;
    return ROLES[perfil]?.permissoes || null;
}

function useAcessoRelatorio() {
    const { usuario } = useAuth();
    return (aba) => {
        const possuidas = permissoesDo(usuario);
        if (!possuidas) {
            return true;
        }
        const exigidas = PERMISSAO_ABA[aba] || [];
        return exigidas.some((item) => possuidas.includes(item));
    };
}

function Crumb({ atual }) {
    return (
        <nav className="dash-crumb" aria-label="Trilha">
            <Link to={ROTAS.INDICE}>início</Link>
            <span>›</span>
            <Link to="/relatorio/cadastros">cadastros</Link>
            <span>›</span>
            {atual ? (
                <>
                    <Link to="/relatorio/cadastros">relatórios</Link>
                    <span>›</span>
                    <span>{atual}</span>
                </>
            ) : (
                <span>relatórios</span>
            )}
        </nav>
    );
}

function OutrosRelatorios() {
    const [aberto, setAberto] = useState(false);
    const itens = useMemo(() => outrosRelatorios(), []);

    useEffect(() => {
        if (!aberto) {
            return undefined;
        }
        function fechar(evento) {
            if (!evento.target.closest(".rcad-outros")) {
                setAberto(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [aberto]);

    return (
        <div className={`rcad-outros${aberto ? " is-on" : ""}`}>
            <button type="button" onClick={() => setAberto((valor) => !valor)} aria-expanded={aberto}>
                <Layers size={15} />
                outros relatórios
            </button>
            {aberto ? (
                <ul>
                    {itens.map((item) => (
                        <li key={item.rota}>
                            <Link to={item.rota} onClick={() => setAberto(false)}>{item.nome}</Link>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}

function PainelPersonalizado({ onFechar, onSalvo }) {
    const [nome, setNome] = useState("");
    const [fonteId, setFonteId] = useState("produtos");
    const fonte = fontePorId(fonteId);
    const [colunas, setColunas] = useState(() => fontePorId("produtos").colunas.slice(0, 6).map((coluna) => coluna[0]));
    const [agrupar, setAgrupar] = useState(false);
    const [erro, setErro] = useState("");

    function trocarFonte(id) {
        const proxima = fontePorId(id);
        setFonteId(id);
        setColunas(proxima.colunas.slice(0, 6).map((coluna) => coluna[0]));
        setAgrupar(false);
    }

    function alternarColuna(id) {
        setColunas((atual) => (
            atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]
        ));
    }

    function salvar(evento) {
        evento.preventDefault();
        if (!nome.trim()) {
            setErro("Dê um nome ao relatório.");
            return;
        }
        if (!colunas.length) {
            setErro("Marque ao menos uma coluna.");
            return;
        }
        const item = salvarPersonalizado({
            nome,
            fonte: fonteId,
            colunas: fonte.colunas.map((coluna) => coluna[0]).filter((id) => colunas.includes(id)),
            agrupar: agrupar ? "tag" : ""
        });
        onSalvo(item);
    }

    return (
        <div className="rcad-modal" role="presentation" onMouseDown={onFechar}>
            <form
                className="rcad-sheet"
                role="dialog"
                aria-labelledby="rcad-personalizado-titulo"
                onMouseDown={(evento) => evento.stopPropagation()}
                onSubmit={salvar}
            >
                <header>
                    <h2 id="rcad-personalizado-titulo">Relatório personalizado</h2>
                    <button type="button" onClick={onFechar} aria-label="Fechar">
                        <X size={16} />
                    </button>
                </header>
                <label>
                    Nome
                    <input value={nome} onChange={(evento) => setNome(evento.target.value)} placeholder="Ex.: Preços da papelaria" autoFocus />
                </label>
                <label>
                    Cadastro
                    <select value={fonteId} onChange={(evento) => trocarFonte(evento.target.value)}>
                        {FONTES.map((origem) => (
                            <option key={origem.id} value={origem.id}>{origem.nome}</option>
                        ))}
                    </select>
                </label>
                <fieldset>
                    <legend>Colunas</legend>
                    <div className="rcad-cols">
                        {fonte.colunas.map(([id, rotulo]) => (
                            <label key={id}>
                                <input
                                    type="checkbox"
                                    checked={colunas.includes(id)}
                                    onChange={() => alternarColuna(id)}
                                />
                                {rotulo}
                            </label>
                        ))}
                    </div>
                </fieldset>
                {fonteId === "produtos" ? (
                    <label className="rcad-check">
                        <input type="checkbox" checked={agrupar} onChange={(evento) => setAgrupar(evento.target.checked)} />
                        Agrupar por tags
                    </label>
                ) : null}
                {erro ? <p className="rcad-erro">{erro}</p> : null}
                <footer>
                    <button type="button" className="rcad-ghost" onClick={onFechar}>cancelar</button>
                    <button type="submit" className="rcad-btn">salvar e abrir</button>
                </footer>
            </form>
        </div>
    );
}

function Catalogo({ acesso }) {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const abas = ABAS.filter((item) => acesso(item.id));
    const abaPedida = params.get("aba") || "produtos";
    const aba = abas.some((item) => item.id === abaPedida) ? abaPedida : (abas[0]?.id || "produtos");
    const [personalizar, setPersonalizar] = useState(false);
    const [busca, setBusca] = useState("");
    const salvos = lerPersonalizados().length;
    const lista = useMemo(() => {
        const termo = semAcento(busca.trim());
        const origem = termo ? abas : abas.filter((item) => item.id === aba);
        return origem.flatMap((itemAba) => relatoriosDaAba(itemAba.id)
            .filter((item) => !termo || semAcento(`${item.nome} ${item.texto}`).includes(termo))
            .map((item) => ({ ...item, abaNome: termo ? itemAba.nome : "" })));
    }, [aba, abas, busca, personalizar, salvos]);

    function escolherAba(id) {
        const proximo = new URLSearchParams(params);
        if (id === "produtos") {
            proximo.delete("aba");
        } else {
            proximo.set("aba", id);
        }
        setParams(proximo, { replace: true });
    }

    return (
        <div className="rcad">
            <div className="rcad-topo">
                <Crumb />
                <div className="rcad-acoes">
                    <OutrosRelatorios />
                    <button type="button" className="rcad-btn" onClick={() => setPersonalizar(true)}>
                        <Plus size={15} />
                        relatório personalizado
                    </button>
                </div>
            </div>
            <header className="rcad-head">
                <h1>Relatórios de Cadastros</h1>
                <p>Consulte, filtre, imprima e exporte seus cadastros.</p>
            </header>
            {abas.length ? (
                <label className="rcad-busca">
                    <input
                        value={busca}
                        onChange={(evento) => setBusca(evento.target.value)}
                        placeholder="Pesquisar relatório..."
                        aria-label="Pesquisar relatório"
                    />
                </label>
            ) : null}
            {abas.length ? (
                <div className="rcad-abas" role="tablist" aria-label="Cadastros">
                    {abas.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={item.id === aba}
                            className={item.id === aba ? "is-on" : ""}
                            onClick={() => escolherAba(item.id)}
                        >
                            {item.nome}
                        </button>
                    ))}
                </div>
            ) : (
                <p className="rcad-vazio">Seu usuário não tem permissão para consultar estes cadastros.</p>
            )}
            {abas.length ? (
                <div className="rcad-cards">
                    {lista.map((item) => (
                        <Link key={item.codigo} to={`/relatorio/cadastros/${item.codigo}`} className="rcad-card">
                            <div>
                                {item.prioridade ? <span className="rcad-prio">consulta frequente</span> : null}
                                {item.personalizado ? <span className="rcad-prio is-meu">personalizado</span> : null}
                                {item.abaNome ? <span className="rcad-prio is-meu">{item.abaNome}</span> : null}
                                <strong>{item.nome}</strong>
                                <small>{item.texto}</small>
                            </div>
                            <span className="rcad-abrir">Abrir relatório →</span>
                        </Link>
                    ))}
                </div>
            ) : null}
            {abas.length && !lista.length ? (
                <p className="rcad-vazio">Nenhum relatório com esse nome.</p>
            ) : null}
            {personalizar ? (
                <PainelPersonalizado
                    onFechar={() => setPersonalizar(false)}
                    onSalvo={(item) => navigate(`/relatorio/cadastros/${item.id}`)}
                />
            ) : null}
        </div>
    );
}

function Tabela({ fonte, colunas, linhas, ordem, onOrdenar }) {
    return (
        <div className="rcad-scroll">
            <table className="rcad-tabela">
                <thead>
                    <tr>
                        {colunas.map((id) => {
                            const ativa = ordem.coluna === id;
                            const dir = ativa && ordem.dir === "desc" ? "descending" : ativa ? "ascending" : "none";
                            return (
                                <th key={id} className={colunaNumerica(id) ? "num" : ""} aria-sort={dir}>
                                    <button type="button" onClick={() => onOrdenar(id)}>
                                        {rotuloColuna(id, fonte)}
                                        {ativa ? <span aria-hidden="true">{ordem.dir === "desc" ? "▼" : "▲"}</span> : null}
                                    </button>
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {linhas.map((linha, indice) => (
                        <tr key={`${linha._id}-${indice}`}>
                            {colunas.map((id) => (
                                <td key={id} className={colunaNumerica(id) ? "num" : ""}>{linha[id] || "—"}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function SalvarConfig({ def, colunas, filtros, ordenar, onFechar, onSalvo }) {
    const [nome, setNome] = useState(def.personalizado ? def.nome : `${def.nome} — personalizado`);
    const [erro, setErro] = useState("");

    function salvar(evento) {
        evento.preventDefault();
        if (!nome.trim()) {
            setErro("Dê um nome ao relatório.");
            return;
        }
        const item = salvarPersonalizado({
            id: def.personalizado ? def.codigo : undefined,
            nome,
            fonte: def.fonte,
            colunas,
            agrupar: def.agrupar || "",
            criterio: def.criterio || "",
            tipoContato: def.tipoContato || "",
            filtros,
            ordenar
        });
        onSalvo(item);
    }

    return (
        <div className="rcad-modal" role="presentation" onMouseDown={onFechar}>
            <form
                className="rcad-sheet"
                role="dialog"
                aria-labelledby="rcad-salvar-titulo"
                onMouseDown={(evento) => evento.stopPropagation()}
                onSubmit={salvar}
            >
                <header>
                    <h2 id="rcad-salvar-titulo">{def.personalizado ? "Atualizar configuração" : "Salvar configuração"}</h2>
                    <button type="button" onClick={onFechar} aria-label="Fechar">
                        <X size={16} />
                    </button>
                </header>
                <p className="rcad-nota">Guarda as colunas, a ordenação e os filtros atuais para abrir de novo.</p>
                <label>
                    Nome
                    <input value={nome} onChange={(evento) => setNome(evento.target.value)} autoFocus />
                </label>
                {erro ? <p className="rcad-erro">{erro}</p> : null}
                <footer>
                    <button type="button" className="rcad-ghost" onClick={onFechar}>cancelar</button>
                    <button type="submit" className="rcad-btn">salvar e abrir</button>
                </footer>
            </form>
        </div>
    );
}

function Detalhe({ codigo, acesso }) {
    const navigate = useNavigate();
    const [revisao, setRevisao] = useState(0);
    const def = useMemo(() => relatorioPorCodigo(codigo), [codigo, revisao]);
    const [linhas, setLinhas] = useState(null);
    const [aviso, setAviso] = useState("");
    const [busca, setBusca] = useState("");
    const [soPromocao, setSoPromocao] = useState(false);
    const [escolha, setEscolha] = useState({});
    const [de, setDe] = useState("");
    const [ate, setAte] = useState("");
    const [colunas, setColunas] = useState(() => def?.colunas || []);
    const [ordem, setOrdem] = useState({ coluna: "", dir: "asc" });
    const [menu, setMenu] = useState("");
    const [confirma, setConfirma] = useState(false);
    const [salvar, setSalvar] = useState(false);
    const empresa = useMemo(() => dadosEmpresa(), []);
    const emitido = useMemo(() => new Date().toLocaleString("pt-BR"), [codigo]);

    useEffect(() => {
        const salvos = def?.filtros || {};
        setBusca("");
        setSoPromocao(Boolean(salvos.soPromocao));
        setEscolha(salvos.campos || {});
        setDe(salvos.de || "");
        setAte(salvos.ate || "");
        setColunas(def?.colunas || []);
        setOrdem(def?.ordenar?.coluna ? def.ordenar : { coluna: "", dir: "asc" });
        setMenu("");
        setConfirma(false);
        setSalvar(false);
    }, [codigo, def]);

    useEffect(() => {
        if (!def?.fonte) {
            return undefined;
        }
        let ativo = true;
        setLinhas(null);
        setAviso("");
        carregarLinhas(def.fonte)
            .then((resultado) => {
                if (ativo) {
                    setLinhas(resultado);
                }
            })
            .catch(() => {
                if (ativo) {
                    setLinhas([]);
                    setAviso("Não foi possível montar o relatório.");
                }
            });
        return () => {
            ativo = false;
        };
    }, [codigo, def?.fonte]);

    useEffect(() => {
        if (!menu) {
            return undefined;
        }
        function fechar(evento) {
            if (!evento.target.closest(".rcad-pop")) {
                setMenu("");
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [menu]);

    const filtros = useMemo(
        () => ({ busca, soPromocao, de, ate, campos: escolha, ordenar: ordem }),
        [busca, soPromocao, de, ate, escolha, ordem]
    );
    const grupos = useMemo(
        () => (linhas && def ? aplicarRelatorio(linhas, def, filtros) : []),
        [linhas, def, filtros]
    );
    const total = grupos.reduce((soma, grupo) => soma + grupo.linhas.length, 0);
    const fonte = def ? fontePorId(def.fonte) : null;
    const visiveis = def ? filtrosVisiveis(def) : [];

    if (!def) {
        return (
            <div className="rcad">
                <Crumb atual="relatório" />
                <header className="rcad-head">
                    <h1>Relatório</h1>
                    <p>Este relatório não está mais disponível.</p>
                </header>
                <Link to="/relatorio/cadastros" className="rcad-outline">voltar aos relatórios</Link>
            </div>
        );
    }

    if (!acesso(def.aba)) {
        return (
            <div className="rcad">
                <Crumb atual={def.nome} />
                <header className="rcad-head">
                    <h1>{def.nome}</h1>
                    <p>Seu usuário não tem permissão para consultar este cadastro.</p>
                </header>
                <Link to="/relatorio/cadastros" className="rcad-outline">voltar aos relatórios</Link>
            </div>
        );
    }

    const volta = def.aba === "produtos" ? "/relatorio/cadastros" : `/relatorio/cadastros?aba=${def.aba}`;
    const arquivo = nomeArquivo(def.nome);

    function excluir() {
        excluirPersonalizado(def.codigo);
        navigate(volta);
    }

    function ordenar(id) {
        setOrdem((atual) => {
            if (atual.coluna === id) {
                return { coluna: id, dir: atual.dir === "asc" ? "desc" : "asc" };
            }
            return { coluna: id, dir: "asc" };
        });
    }

    function alternarColuna(id) {
        setColunas((atual) => {
            if (atual.includes(id)) {
                const proximo = atual.filter((item) => item !== id);
                return proximo.length ? proximo : atual;
            }
            const ordemFonte = fonte.colunas.map((coluna) => coluna[0]);
            return [...atual, id].sort((a, b) => ordemFonte.indexOf(a) - ordemFonte.indexOf(b));
        });
    }

    function definirCampo(id, valor) {
        setEscolha((atual) => ({ ...atual, [id]: valor }));
    }

    function exportar(tipo) {
        setMenu("");
        const tarefa = tipo === "csv"
            ? Promise.resolve(baixarCsv(arquivo, def.fonte, colunas, grupos))
            : tipo === "excel"
                ? baixarExcel(arquivo, def.fonte, colunas, grupos)
                : baixarPdf(arquivo, def.nome, def.fonte, colunas, grupos);
        tarefa.catch(() => setAviso("Não foi possível exportar o relatório."));
    }

    return (
        <div className="rcad rcad-detalhe">
            <div className="rcad-topo">
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to={ROTAS.INDICE}>início</Link>
                    <span>›</span>
                    <Link to="/relatorio/cadastros">cadastros</Link>
                    <span>›</span>
                    <Link to={volta}>relatórios</Link>
                </nav>
                <div className="rcad-acoes">
                    {def.personalizado ? (
                        <button type="button" className="rcad-ghost" onClick={() => setConfirma(true)}>
                            <Trash2 size={15} />
                            excluir
                        </button>
                    ) : null}
                    <button type="button" className="rcad-outline" onClick={() => setSalvar(true)}>
                        <Save size={15} />
                        salvar configuração
                    </button>
                    <button type="button" className="rcad-btn" onClick={() => window.print()}>
                        <Printer size={15} />
                        imprimir
                    </button>
                </div>
            </div>
            <header className="rcad-print-head">
                <strong>{empresa.fantasia}</strong>
                <span>{empresa.razao}</span>
                <span>CNPJ {empresa.cnpj}</span>
                <p>Emitido em {emitido} · {total.toLocaleString("pt-BR")} {total === 1 ? "linha" : "linhas"}</p>
            </header>
            <header className="rcad-head">
                <h1>{def.nome}</h1>
                <p>{def.texto}</p>
            </header>
            {aviso ? <p className="rcad-erro">{aviso}</p> : null}
            <div className="rcad-ferramentas">
                <input
                    value={busca}
                    onChange={(evento) => setBusca(evento.target.value)}
                    placeholder="Buscar no relatório"
                    aria-label="Buscar no relatório"
                />
                {visiveis.map((filtro) => {
                    if (filtro.id === "periodo") {
                        return (
                            <div key="periodo" className="rcad-periodo">
                                <label>
                                    De
                                    <input type="date" value={de} onChange={(evento) => setDe(evento.target.value)} />
                                </label>
                                <label>
                                    Até
                                    <input type="date" value={ate} onChange={(evento) => setAte(evento.target.value)} />
                                </label>
                            </div>
                        );
                    }
                    const opcoes = opcoesDe(linhas || [], filtro.campo);
                    if (!opcoes.length) {
                        return null;
                    }
                    return (
                        <label key={filtro.id}>
                            {filtro.rotulo}
                            <select value={escolha[filtro.id] || "todos"} onChange={(evento) => definirCampo(filtro.id, evento.target.value)}>
                                <option value="todos">Todos</option>
                                {opcoes.map((opcao) => (
                                    <option key={opcao} value={opcao}>
                                        {opcao.charAt(0).toUpperCase() + opcao.slice(1)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    );
                })}
                {fonte.promocao ? (
                    <label className="rcad-check">
                        <input
                            type="checkbox"
                            checked={soPromocao}
                            onChange={(evento) => setSoPromocao(evento.target.checked)}
                        />
                        Somente em promoção
                    </label>
                ) : null}
                <div className={`rcad-pop${menu === "colunas" ? " is-on" : ""}`}>
                    <button type="button" className="rcad-outline" aria-expanded={menu === "colunas"} onClick={() => setMenu((atual) => atual === "colunas" ? "" : "colunas")}>
                        <Columns3 size={15} />
                        colunas
                    </button>
                    {menu === "colunas" ? (
                        <div className="rcad-cols-pop" role="group" aria-label="Colunas visíveis">
                            {fonte.colunas.map(([id, rotulo]) => (
                                <label key={id}>
                                    <input type="checkbox" checked={colunas.includes(id)} onChange={() => alternarColuna(id)} />
                                    {rotulo}
                                </label>
                            ))}
                        </div>
                    ) : null}
                </div>
                <div className={`rcad-pop${menu === "exportar" ? " is-on" : ""}`}>
                    <button type="button" className="rcad-outline" aria-expanded={menu === "exportar"} onClick={() => setMenu((atual) => atual === "exportar" ? "" : "exportar")}>
                        <Download size={15} />
                        exportar
                    </button>
                    {menu === "exportar" ? (
                        <ul>
                            <li><button type="button" onClick={() => exportar("excel")}>Excel (.xlsx)</button></li>
                            <li><button type="button" onClick={() => exportar("csv")}>CSV</button></li>
                            <li><button type="button" onClick={() => exportar("pdf")}>PDF</button></li>
                        </ul>
                    ) : null}
                </div>
                <strong>{linhas ? `${total.toLocaleString("pt-BR")} ${total === 1 ? "linha" : "linhas"}` : "Carregando…"}</strong>
            </div>
            {confirma ? (
                <div className="rcad-confirma">
                    <span>Excluir este relatório personalizado?</span>
                    <button type="button" onClick={excluir}>excluir</button>
                    <button type="button" onClick={() => setConfirma(false)}>cancelar</button>
                </div>
            ) : null}
            {!linhas ? <p className="rcad-espera">Carregando relatório…</p> : null}
            {linhas && !total ? <p className="rcad-vazio">{mensagemVazia(def)}</p> : null}
            {grupos.map((grupo) => (
                grupo.linhas.length ? (
                    <section key={grupo.titulo || "lista"} className="rcad-grupo">
                        {grupo.titulo ? (
                            <h2>
                                {grupo.titulo}
                                <span>{grupo.linhas.length.toLocaleString("pt-BR")}</span>
                            </h2>
                        ) : null}
                        <Tabela fonte={def.fonte} colunas={colunas} linhas={grupo.linhas} ordem={ordem} onOrdenar={ordenar} />
                    </section>
                ) : null
            ))}
            <footer className="rcad-print-foot">{empresa.fantasia} · {def.nome} · {emitido}</footer>
            {salvar ? (
                <SalvarConfig
                    def={def}
                    colunas={colunas}
                    filtros={{ campos: escolha, de, ate, soPromocao }}
                    ordenar={ordem}
                    onFechar={() => setSalvar(false)}
                    onSalvo={(item) => {
                        setSalvar(false);
                        setRevisao((valor) => valor + 1);
                        if (String(item.id) !== String(codigo)) {
                            navigate(`/relatorio/cadastros/${item.id}`);
                        }
                    }}
                />
            ) : null}
        </div>
    );
}

export default function RelatoriosCadastros() {
    const { codigo } = useParams();
    const acesso = useAcessoRelatorio();
    if (codigo) {
        return <Detalhe codigo={codigo} acesso={acesso} />;
    }
    return <Catalogo acesso={acesso} />;
}
