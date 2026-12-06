import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Download, Info, Printer, Search, ShoppingCart } from "lucide-react";

import ROTAS from "../../constants/rotas";
import { gerarPedidosCompra, relatorioNecessidadeCompra } from "../../services/dashboard.service";

import "../../styles/pages/necessidade-compra.css";

const SITUACOES = [
    { id: "aprovado", label: "Aprovado" },
    { id: "faturado", label: "Faturado" },
    { id: "aberto", label: "Em aberto" },
    { id: "enviado", label: "Enviado" },
    { id: "entregue", label: "Entregue" }
];

const EXIBIR = [
    { id: "todos", label: "Todos" },
    { id: "abaixo-minimo", label: "Abaixo do estoque mínimo" },
    { id: "com-minimo", label: "Com estoque mínimo" },
    { id: "sem-estoque", label: "Sem estoque" },
    { id: "com-estoque", label: "Com estoque" }
];

const TIPOS = [
    { id: "", label: "Todos" },
    { id: "simples", label: "Simples" },
    { id: "kits", label: "Kits" },
    { id: "fabricado", label: "Fabricado" },
    { id: "materia-prima", label: "Matéria-prima" },
    { id: "variacoes", label: "Com variações" }
];

const INFOS = [
    { id: "", label: "Sem informações visíveis" },
    { id: "marca", label: "Marca" },
    { id: "localizacao", label: "Localização" },
    { id: "ncm", label: "NCM" }
];

const INICIAL = {
    cobertura: "nao",
    exibir: "todos",
    tag: "",
    info: "",
    exibirMinMax: "sim",
    fornecedor: "",
    produto: "",
    natureza: "",
    meses: "12",
    deposito: "",
    marca: "",
    tipo: "",
    transferencias: true,
    saidasPrevistas: true,
    situacoes: ["aprovado", "faturado"]
};

const COLUNAS = [
    { id: "nome", label: "Produto", ordena: true },
    { id: "sku", label: "Código (SKU)", ordena: true },
    { id: "gtin", label: "GTIN/EAN" },
    { id: "fornecedor", label: "Fornecedor Padrão" },
    { id: "unidade", label: "Un" },
    { id: "custoMedio", label: "Custo médio", num: 5 },
    { id: "entradasPrevistas", label: "Entradas previstas", num: 4, dica: "Ordens de compra ainda não recebidas." },
    { id: "saidasPrevistas", label: "Saídas previstas", num: 4, dica: "Pedidos nas situações escolhidas que ainda não baixaram o estoque." },
    { id: "estoqueFisico", label: "Estoque físico", num: 4 },
    { id: "estoqueVirtual", label: "Estoque virtual", num: 4 },
    { id: "estoqueMinimo", label: "Estoque mínimo", num: 4, minMax: true },
    { id: "estoqueMaximo", label: "Estoque máximo", num: 4, minMax: true },
    { id: "comprar", label: "Qtd. a comprar", num: 4 },
    { id: "coberturaDias", label: "Cobertura (dias)", num: 0, cobertura: true }
];

function dec(valor, casas) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: casas,
        maximumFractionDigits: casas
    });
}

function mensagemErro(error, padrao) {
    return error?.response?.data?.mensagem || error?.response?.data?.message || padrao;
}

function rotuloSituacoes(ids) {
    if (!ids.length) {
        return "Todas";
    }
    return SITUACOES.filter((item) => ids.includes(item.id)).map((item) => item.label).join(", ");
}

function parametros(filtros) {
    return {
        cobertura: filtros.cobertura,
        exibir: filtros.exibir,
        tag: filtros.tag || undefined,
        fornecedor: filtros.fornecedor || undefined,
        produto: filtros.produto || undefined,
        natureza: filtros.natureza || undefined,
        meses: Number(filtros.meses) || 12,
        deposito: filtros.deposito || undefined,
        marca: filtros.marca || undefined,
        tipo: filtros.tipo || undefined,
        transferencias: filtros.transferencias,
        saidasPrevistas: filtros.saidasPrevistas,
        situacoes: filtros.situacoes.join(",")
    };
}

function colunasVisiveis(aplicado) {
    const extras = {
        marca: { id: "marca", label: "Marca" },
        localizacao: { id: "localizacao", label: "Localização" },
        ncm: { id: "ncm", label: "NCM" }
    };
    const colunas = COLUNAS.filter((coluna) => {
        if (coluna.minMax && aplicado.exibirMinMax !== "sim") {
            return false;
        }
        if (coluna.cobertura && aplicado.cobertura !== "sim") {
            return false;
        }
        return true;
    });
    if (extras[aplicado.info]) {
        colunas.push(extras[aplicado.info]);
    }
    return colunas;
}

function textoCelula(item, coluna) {
    const valor = item[coluna.id];
    if (coluna.num != null) {
        if (coluna.id === "coberturaDias" && (valor === null || valor === undefined || valor === "")) {
            return "—";
        }
        return dec(valor, coluna.num);
    }
    return valor ? String(valor) : "—";
}

function csvSeguro(valor) {
    const texto = String(valor ?? "");
    if (/[;"\n]/.test(texto)) {
        return `"${texto.replaceAll('"', '""')}"`;
    }
    return texto;
}

export default function NecessidadesCompra() {
    const [filtros, setFiltros] = useState(INICIAL);
    const [aplicado, setAplicado] = useState(INICIAL);
    const [dados, setDados] = useState(null);
    const [aviso, setAviso] = useState("");
    const [carregando, setCarregando] = useState(true);
    const [gerandoOc, setGerandoOc] = useState(false);
    const [selecionados, setSelecionados] = useState(() => new Set());
    const [ordem, setOrdem] = useState({ campo: "nome", dir: "asc" });
    const [sitAberto, setSitAberto] = useState(false);
    const sitRef = useRef(null);

    function setCampo(campo, valor) {
        setFiltros((atual) => ({ ...atual, [campo]: valor }));
    }

    async function carregar(origem) {
        setCarregando(true);
        try {
            const painel = await relatorioNecessidadeCompra(parametros(origem));
            setDados(painel);
            setAplicado(origem);
            setSelecionados(new Set());
            setAviso("");
            return true;
        } catch (error) {
            setAviso(mensagemErro(error, "Não foi possível gerar o relatório de necessidades de compra."));
            return false;
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregar(INICIAL);
    }, []);

    useEffect(() => {
        if (!sitAberto) {
            return undefined;
        }
        function fechar(evento) {
            if (!sitRef.current?.contains(evento.target)) {
                setSitAberto(false);
            }
        }
        document.addEventListener("mousedown", fechar);
        return () => document.removeEventListener("mousedown", fechar);
    }, [sitAberto]);

    const colunas = useMemo(() => colunasVisiveis(aplicado), [aplicado]);

    const linhas = useMemo(() => {
        const base = [...(dados?.produtos || [])];
        const fator = ordem.dir === "asc" ? 1 : -1;
        const numerica = COLUNAS.some((coluna) => coluna.id === ordem.campo && coluna.num != null);
        base.sort((a, b) => {
            if (numerica) {
                return (Number(a[ordem.campo] || 0) - Number(b[ordem.campo] || 0)) * fator;
            }
            return String(a[ordem.campo] || "").localeCompare(String(b[ordem.campo] || ""), "pt-BR", { numeric: true, sensitivity: "base" }) * fator;
        });
        return base;
    }, [dados, ordem]);

    const todosMarcados = linhas.length > 0 && linhas.every((item) => selecionados.has(item.id));

    function alternar(id) {
        setSelecionados((atual) => {
            const proximo = new Set(atual);
            if (proximo.has(id)) {
                proximo.delete(id);
            } else {
                proximo.add(id);
            }
            return proximo;
        });
    }

    function alternarTodos() {
        setSelecionados(todosMarcados ? new Set() : new Set(linhas.map((item) => item.id)));
    }

    function alternarSituacao(id) {
        setFiltros((atual) => {
            const tem = atual.situacoes.includes(id);
            const situacoes = tem ? atual.situacoes.filter((item) => item !== id) : [...atual.situacoes, id];
            return { ...atual, situacoes };
        });
    }

    function ordenar(campo) {
        setOrdem((atual) => (
            atual.campo === campo
                ? { campo, dir: atual.dir === "asc" ? "desc" : "asc" }
                : { campo, dir: "asc" }
        ));
    }

    function gerar(evento) {
        evento?.preventDefault();
        carregar(filtros);
    }

    async function gerarOrdem() {
        const quantidades = {};
        for (const item of linhas) {
            if (selecionados.has(item.id) && Number(item.comprar) > 0) {
                quantidades[item.id] = Number(item.comprar);
            }
        }
        const ids = Object.keys(quantidades);
        if (!ids.length) {
            setAviso(selecionados.size
                ? "Os produtos selecionados não têm quantidade a comprar."
                : "Selecione os produtos para gerar a ordem de compra.");
            return;
        }
        setGerandoOc(true);
        try {
            const resultado = await gerarPedidosCompra(ids, quantidades);
            const texto = `${resultado.quantidadeOrdens || 0} ordem(ns) de compra gerada(s) com ${resultado.quantidadeItens || 0} item(ns).`;
            const atualizou = await carregar(aplicado);
            if (atualizou) {
                setAviso(texto);
            }
        } catch (error) {
            setAviso(mensagemErro(error, "Não foi possível gerar a ordem de compra."));
        } finally {
            setGerandoOc(false);
        }
    }

    function baixar() {
        const cabecalho = colunas.map((coluna) => coluna.label);
        const corpo = linhas.map((item) => colunas.map((coluna) => csvSeguro(textoCelula(item, coluna))).join(";"));
        const blob = new Blob([`\uFEFF${[cabecalho.join(";"), ...corpo].join("\n")}`], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "necessidades-de-compra.csv";
        link.click();
        URL.revokeObjectURL(url);
    }

    const depositos = dados?.depositos || [];
    const naturezas = dados?.naturezas || [];
    const tags = dados?.tags || [];

    return (
        <div className="nec-page">
            <nav className="nec-crumb">
                <Link to={ROTAS.INDICE}>início</Link>
                <span>›</span>
                <Link to={ROTAS.DASHBOARD_SUPRIMENTOS}>suprimentos</Link>
                <span>›</span>
                <Link to={ROTAS.ESTOQUE}>controle de estoques</Link>
                <span>›</span>
                <strong>necessidades de compra</strong>
            </nav>
            <h1>Necessidades de Compra</h1>

            <form id="nec-form" className="nec-card" onSubmit={gerar}>
                <div className="nec-filtros">
                    <label>
                        <span className="nec-rotulo">Calcular cobertura de estoque</span>
                        <select value={filtros.cobertura} onChange={(evento) => setCampo("cobertura", evento.target.value)}>
                            <option value="nao">Não</option>
                            <option value="sim">Sim</option>
                        </select>
                    </label>
                    <label>
                        <span className="nec-rotulo">Exibir produtos</span>
                        <select value={filtros.exibir} onChange={(evento) => setCampo("exibir", evento.target.value)}>
                            {EXIBIR.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                        </select>
                    </label>
                    <label>
                        <span className="nec-rotulo">Filtrar tags</span>
                        <select value={filtros.tag} onChange={(evento) => setCampo("tag", evento.target.value)}>
                            <option value="">Sem filtro por tags</option>
                            {tags.map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                    </label>
                    <label>
                        <span className="nec-rotulo">Informações adicionais visíveis</span>
                        <select value={filtros.info} onChange={(evento) => setCampo("info", evento.target.value)}>
                            {INFOS.map((item) => <option key={item.id || "nenhuma"} value={item.id}>{item.label}</option>)}
                        </select>
                    </label>

                    <label>
                        <span className="nec-rotulo">Exibir estoque mínimo e máximo</span>
                        <select value={filtros.exibirMinMax} onChange={(evento) => setCampo("exibirMinMax", evento.target.value)}>
                            <option value="sim">Sim</option>
                            <option value="nao">Não</option>
                        </select>
                    </label>
                    <label>
                        <span className="nec-rotulo">
                            Filtrar Fornecedores
                            <button type="button" className="nec-remover" onClick={() => setCampo("fornecedor", "")}>remover</button>
                        </span>
                        <span className="nec-busca">
                            <input
                                value={filtros.fornecedor}
                                list="nec-fornecedores"
                                placeholder=""
                                onChange={(evento) => setCampo("fornecedor", evento.target.value)}
                            />
                            <Search size={15} />
                        </span>
                    </label>
                    <div className="nec-vazio" />
                    <label>
                        <span className="nec-rotulo">Multiempresa</span>
                        <select defaultValue="" aria-label="Multiempresa">
                            <option value="">Selecionar empresas</option>
                        </select>
                    </label>

                    <div className="nec-campo" ref={sitRef}>
                        <span className="nec-rotulo">Situações de venda para saídas previstas</span>
                        <button type="button" className="nec-multi-btn" onClick={() => setSitAberto((aberto) => !aberto)}>
                            <span>{rotuloSituacoes(filtros.situacoes)}</span>
                            <ChevronDown size={15} />
                        </button>
                        {sitAberto ? (
                            <div className="nec-multi-lista">
                                {SITUACOES.map((item) => (
                                    <label key={item.id}>
                                        <input
                                            type="checkbox"
                                            checked={filtros.situacoes.includes(item.id)}
                                            onChange={() => alternarSituacao(item.id)}
                                        />
                                        {item.label}
                                    </label>
                                ))}
                            </div>
                        ) : null}
                    </div>
                    <label>
                        <span className="nec-rotulo">Produto</span>
                        <input
                            value={filtros.produto}
                            onChange={(evento) => setCampo("produto", evento.target.value)}
                        />
                    </label>
                    <div className="nec-vazio" />
                    <label>
                        <span className="nec-rotulo">
                            Natureza da operação
                            <Info size={14} title="Restringe as saídas previstas aos pedidos dessa natureza." />
                        </span>
                        <select value={filtros.natureza} onChange={(evento) => setCampo("natureza", evento.target.value)}>
                            <option value="">Sem filtro por natureza</option>
                            {naturezas.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
                        </select>
                    </label>

                    <label>
                        <span className="nec-rotulo">Considerar saídas previstas dos últimos</span>
                        <span className="nec-meses">
                            <input
                                type="number"
                                min="1"
                                max="60"
                                value={filtros.meses}
                                onChange={(evento) => setCampo("meses", evento.target.value)}
                            />
                            <em>meses</em>
                        </span>
                    </label>
                    <label>
                        <span className="nec-rotulo">Filtrar depósitos</span>
                        <select value={filtros.deposito} onChange={(evento) => setCampo("deposito", evento.target.value)}>
                            <option value="">{`Todos (${depositos.length})`}</option>
                            {depositos.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
                        </select>
                    </label>
                    <label>
                        <span className="nec-rotulo">Marca</span>
                        <span className="nec-busca">
                            <input
                                value={filtros.marca}
                                list="nec-marcas"
                                placeholder="Pesquise pelo nome da marca"
                                onChange={(evento) => setCampo("marca", evento.target.value)}
                            />
                            <Search size={15} />
                        </span>
                    </label>
                    <label>
                        <span className="nec-rotulo">Tipo de produto</span>
                        <select value={filtros.tipo} onChange={(evento) => setCampo("tipo", evento.target.value)}>
                            {TIPOS.map((item) => <option key={item.id || "todos"} value={item.id}>{item.label}</option>)}
                        </select>
                    </label>

                    <div className="nec-checks">
                        <label>
                            <input
                                type="checkbox"
                                checked={filtros.transferencias}
                                onChange={(evento) => setCampo("transferencias", evento.target.checked)}
                            />
                            Considerar lançamentos de transferência
                        </label>
                        <label>
                            <input
                                type="checkbox"
                                checked={filtros.saidasPrevistas}
                                onChange={(evento) => setCampo("saidasPrevistas", evento.target.checked)}
                            />
                            Considerar saídas previstas para cálculo de compra
                        </label>
                    </div>
                </div>
            </form>

            <datalist id="nec-fornecedores">
                {(dados?.fornecedores || []).map((nome) => <option key={nome} value={nome} />)}
            </datalist>
            <datalist id="nec-marcas">
                {(dados?.marcas || []).map((nome) => <option key={nome} value={nome} />)}
            </datalist>

            <div className="nec-acoes">
                <button type="submit" form="nec-form" className="nec-gerar" disabled={carregando}>
                    {carregando ? "gerando…" : "gerar"}
                </button>
                <button type="button" className="nec-ghost" onClick={gerarOrdem} disabled={gerandoOc || carregando}>
                    <ShoppingCart size={15} />
                    {gerandoOc ? "gerando ordem…" : "gerar ordem de compra dos selecionados"}
                </button>
                <button type="button" className="nec-ghost" onClick={() => window.print()}>
                    <Printer size={15} />
                    imprimir
                </button>
                <button type="button" className="nec-ghost" onClick={baixar} disabled={!linhas.length}>
                    <Download size={15} />
                    download
                </button>
            </div>

            {aviso ? <p className="nec-aviso">{aviso}</p> : null}

            <div className="nec-tabela-wrap">
                <table className="nec-table">
                    <thead>
                        <tr>
                            <th>
                                <input
                                    type="checkbox"
                                    checked={todosMarcados}
                                    onChange={alternarTodos}
                                    aria-label="Selecionar todos"
                                />
                            </th>
                            {colunas.map((coluna) => (
                                <th key={coluna.id} className={coluna.num != null ? "num" : undefined}>
                                    {coluna.ordena ? (
                                        <button type="button" onClick={() => ordenar(coluna.id)}>
                                            {coluna.label}
                                            <ChevronDown size={13} />
                                        </button>
                                    ) : coluna.label}
                                    {coluna.dica ? (
                                        <span className="nec-dica" title={coluna.dica}>
                                            <Info size={13} />
                                        </span>
                                    ) : null}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {carregando && !dados ? (
                            <tr>
                                <td className="nec-vazio-celula" colSpan={colunas.length + 1}>Gerando o relatório…</td>
                            </tr>
                        ) : null}
                        {!carregando && !linhas.length ? (
                            <tr>
                                <td className="nec-vazio-celula" colSpan={colunas.length + 1}>Nenhum produto encontrado para os filtros informados.</td>
                            </tr>
                        ) : null}
                        {linhas.map((item) => {
                            const marcado = selecionados.has(item.id);
                            return (
                                <tr key={item.id} className={marcado ? "is-sel" : undefined} onClick={() => alternar(item.id)}>
                                    <td>
                                        <input
                                            type="checkbox"
                                            checked={marcado}
                                            onChange={() => alternar(item.id)}
                                            onClick={(evento) => evento.stopPropagation()}
                                            aria-label={`Selecionar ${item.nome || item.sku || "produto"}`}
                                        />
                                    </td>
                                    {colunas.map((coluna) => (
                                        <td key={coluna.id} className={`${coluna.num != null ? "num" : ""} ${coluna.id === "nome" ? "nec-nome" : ""}`.trim()}>
                                            {textoCelula(item, coluna)}
                                        </td>
                                    ))}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
