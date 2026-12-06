import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronLeft, ChevronRight, DollarSign, Search, SlidersHorizontal } from "lucide-react";

import { catalogoPorId } from "../../constants/integracoes";
import ROTAS from "../../constants/rotas";
import { listarProdutos } from "../../services/produto.service";
import { urlMidia } from "../../services/produtoMidia.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/precos-anuncio.css";

const POR_PAGINA = 50;
const LOJA = { id: "loja", nome: "Loja virtual", sigla: "T", cor: "#ff2f92", tinta: "#fff" };

const ABAS = [
    { id: "todos", nome: "todos" },
    { id: "igual", nome: "igual ao produto" },
    { id: "fixo", nome: "preço fixo" },
    { id: "lista", nome: "lista de preços" },
    { id: "ecommerce", nome: "regras do e-commerce" },
    { id: "personalizada", nome: "regras personalizadas" },
    { id: "calculadora", nome: "calculadora de preços" }
];

function precoLista(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 5, maximumFractionDigits: 5 });
}

function precoCurto(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function canalDe(id) {
    if (!id || id === "loja") {
        return LOJA;
    }
    return catalogoPorId(id) || { id, nome: id, sigla: String(id).slice(0, 2).toUpperCase(), cor: "#3b82f6", tinta: "#fff" };
}

function regraDe(produto) {
    const base = Number(produto.preco || 0);
    const promo = Number(produto.precoPromocional || 0);
    if (promo > 0 && Math.abs(promo - base) > 0.0001) {
        return { regra: "fixo", anunciado: promo };
    }
    return { regra: "igual", anunciado: base };
}

function montarLinhas(produtos) {
    const linhas = [];
    produtos.forEach((produto) => {
        const { regra, anunciado } = regraDe(produto);
        const anuncios = Array.isArray(produto.anuncios) && produto.anuncios.length
            ? produto.anuncios
            : [{ canal: "loja", id: `loja-${produto.id}` }];
        anuncios.forEach((anuncio, indice) => {
            linhas.push({
                id: `${produto.id}-${anuncio.id || anuncio.codigo || anuncio.canal || indice}`,
                produtoId: produto.id,
                titulo: produto.nome || "Sem nome",
                sku: produto.sku || "",
                imagem: produto.imagem || produto.fotos?.[0]?.url || "",
                preco: Number(produto.preco || 0),
                anunciado,
                canal: anuncio.canal || "loja",
                regra
            });
        });
    });
    return linhas.sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
}

function paginasVisiveis(atual, total) {
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }
    const itens = [1];
    const inicio = Math.max(2, atual - 1);
    const fim = Math.min(total - 1, atual + 1);
    if (inicio > 2) {
        itens.push("…");
    }
    for (let pagina = inicio; pagina <= fim; pagina += 1) {
        itens.push(pagina);
    }
    if (fim < total - 1) {
        itens.push("…");
    }
    itens.push(total);
    return itens;
}

export default function PrecosAnuncio() {
    const [produtos, setProdutos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [aviso, setAviso] = useState("");
    const [busca, setBusca] = useState("");
    const [campo, setCampo] = useState("descricao");
    const [canal, setCanal] = useState("todos");
    const [aba, setAba] = useState("todos");
    const [calculadora, setCalculadora] = useState(false);
    const [filtros, setFiltros] = useState(false);
    const [precoMin, setPrecoMin] = useState("");
    const [precoMax, setPrecoMax] = useState("");
    const [pagina, setPagina] = useState(1);
    const [marcados, setMarcados] = useState([]);
    const [mais, setMais] = useState(false);
    const [custo, setCusto] = useState("");
    const [margem, setMargem] = useState("30");

    useEffect(() => {
        let ativo = true;
        listarProdutos()
            .then((lista) => {
                if (ativo) {
                    setProdutos(Array.isArray(lista) ? lista : []);
                }
            })
            .catch(() => {
                if (ativo) {
                    setAviso("Não foi possível ler os produtos.");
                }
            })
            .finally(() => {
                if (ativo) {
                    setCarregando(false);
                }
            });
        return () => {
            ativo = false;
        };
    }, []);

    const linhas = useMemo(() => montarLinhas(produtos), [produtos]);
    const canais = useMemo(() => {
        const ids = new Set(linhas.map((linha) => linha.canal));
        return [...ids].map(canalDe).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    }, [linhas]);

    const contagens = useMemo(() => {
        const base = { todos: linhas.length, igual: 0, fixo: 0, lista: 0, ecommerce: 0, personalizada: 0 };
        linhas.forEach((linha) => {
            if (base[linha.regra] != null) {
                base[linha.regra] += 1;
            }
        });
        return base;
    }, [linhas]);

    const visiveis = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        const minimo = precoMin === "" ? null : Number(String(precoMin).replace(",", "."));
        const maximo = precoMax === "" ? null : Number(String(precoMax).replace(",", "."));
        return linhas.filter((linha) => {
            if (aba !== "todos" && aba !== "calculadora" && linha.regra !== aba) {
                return false;
            }
            if (canal !== "todos" && linha.canal !== canal) {
                return false;
            }
            if (termo) {
                const alvo = campo === "sku" ? linha.sku : linha.titulo;
                if (!alvo.toLowerCase().includes(termo)) {
                    return false;
                }
            }
            if (minimo != null && Number.isFinite(minimo) && linha.anunciado < minimo) {
                return false;
            }
            if (maximo != null && Number.isFinite(maximo) && linha.anunciado > maximo) {
                return false;
            }
            return true;
        });
    }, [linhas, busca, campo, canal, aba, precoMin, precoMax]);

    const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
    const paginaAtual = Math.min(pagina, totalPaginas);
    const fatia = visiveis.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
    const produtosNaLista = new Set(visiveis.map((linha) => linha.produtoId)).size;
    const custoN = Number(String(custo).replace(",", ".")) || 0;
    const margemN = Number(String(margem).replace(",", ".")) || 0;
    const sugestao = custoN * (1 + margemN / 100);

    useEffect(() => {
        setPagina(1);
    }, [busca, campo, canal, aba, precoMin, precoMax]);

    function marcarPagina(evento) {
        const ids = fatia.map((linha) => linha.id);
        setMarcados((atual) => (evento.target.checked
            ? [...new Set([...atual, ...ids])]
            : atual.filter((id) => !ids.includes(id))));
    }

    function exportar() {
        const cabeca = ["Título", "SKU", "Preço", "Canal", "Preço anunciado", "Regra"];
        const corpo = visiveis.map((linha) => [
            linha.titulo,
            linha.sku,
            precoLista(linha.preco),
            canalDe(linha.canal).nome,
            precoCurto(linha.anunciado),
            linha.regra
        ]);
        const csv = [cabeca, ...corpo].map((linha) => linha.map((celula) => `"${String(celula).replace(/"/g, '""')}"`).join(";")).join("\n");
        const arquivo = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(arquivo);
        const link = document.createElement("a");
        link.href = url;
        link.download = "precos_anuncio.csv";
        link.click();
        URL.revokeObjectURL(url);
        setMais(false);
    }

    return (
        <div className="pan-page">
            <div className="pan-topo">
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to={ROTAS.INDICE}>início</Link>
                    <span>›</span>
                    <Link to="/contatos#/">cadastros</Link>
                    <span>›</span>
                    <Link to="/produtos#list">produtos</Link>
                    <span>›</span>
                    <span>gerenciador de preços dos anúncios</span>
                </nav>
                <div className="pan-acoes">
                    <button type="button" className="pan-calc" onClick={() => { setCalculadora(true); setAba("calculadora"); }}>
                        <DollarSign size={16} />
                        calculadora de preços
                    </button>
                    <div className="pan-mais">
                        <button type="button" className="pan-mais-btn" onClick={() => setMais((atual) => !atual)}>
                            mais ações
                            <ChevronDown size={14} />
                        </button>
                        {mais ? (
                            <div className="pan-menu">
                                <button type="button" onClick={exportar}>exportar anúncios para planilha</button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>

            <h1>Gerenciador de preços dos anúncios</h1>

            <div className="pan-ferramentas">
                <label className="pan-busca">
                    <input
                        value={busca}
                        onChange={(evento) => setBusca(evento.target.value)}
                        placeholder="Pesquise pelo título ou código (SKU)"
                    />
                    <Search size={16} />
                </label>
                <label className="pan-chip">
                    <select value={campo} onChange={(evento) => setCampo(evento.target.value)} aria-label="Campo da pesquisa">
                        <option value="descricao">descrição</option>
                        <option value="sku">SKU</option>
                    </select>
                    <ChevronDown size={14} />
                </label>
                <label className="pan-chip">
                    <select value={canal} onChange={(evento) => setCanal(evento.target.value)} aria-label="E-commerce">
                        <option value="todos">todos os e-commerces</option>
                        {canais.map((item) => (
                            <option key={item.id} value={item.id}>{item.nome}</option>
                        ))}
                    </select>
                    <ChevronDown size={14} />
                </label>
                <button type="button" className={`pan-chip pan-filtro${filtros ? " is-on" : ""}`} onClick={() => setFiltros((atual) => !atual)}>
                    <SlidersHorizontal size={14} />
                    filtros
                </button>
            </div>

            {filtros ? (
                <div className="pan-filtros">
                    <label>
                        Preço anunciado mínimo
                        <input value={precoMin} onChange={(evento) => setPrecoMin(evento.target.value)} inputMode="decimal" placeholder="0,00" />
                    </label>
                    <label>
                        Preço anunciado máximo
                        <input value={precoMax} onChange={(evento) => setPrecoMax(evento.target.value)} inputMode="decimal" placeholder="0,00" />
                    </label>
                </div>
            ) : null}

            <div className="pan-abas" role="tablist">
                {ABAS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={aba === item.id}
                        className={aba === item.id ? "is-on" : ""}
                        onClick={() => {
                            setAba(item.id);
                            setCalculadora(item.id === "calculadora");
                        }}
                    >
                        {item.nome}
                        {item.id !== "calculadora" && contagens[item.id] ? <small>{contagens[item.id].toLocaleString("pt-BR")}</small> : null}
                    </button>
                ))}
            </div>

            {calculadora ? (
                <form className="pan-calculadora" onSubmit={(evento) => evento.preventDefault()}>
                    <label>
                        Custo
                        <input value={custo} onChange={(evento) => setCusto(evento.target.value)} inputMode="decimal" placeholder="0,00" />
                    </label>
                    <label>
                        Margem %
                        <input value={margem} onChange={(evento) => setMargem(evento.target.value)} inputMode="decimal" />
                    </label>
                    <p>Preço sugerido <strong>{precoCurto(sugestao)}</strong></p>
                </form>
            ) : null}

            {aviso ? <p className="pan-aviso">{aviso}</p> : null}

            <div className="pan-tabela">
                <table>
                    <thead>
                        <tr>
                            <th className="pan-check">
                                <input
                                    type="checkbox"
                                    checked={fatia.length > 0 && fatia.every((linha) => marcados.includes(linha.id))}
                                    onChange={marcarPagina}
                                    aria-label="Selecionar página"
                                />
                            </th>
                            <th />
                            <th>título</th>
                            <th>SKU (produto)</th>
                            <th className="is-num">Preço</th>
                            <th>Canal</th>
                            <th className="is-num">Preço anunciado</th>
                        </tr>
                    </thead>
                    <tbody>
                        {carregando ? (
                            <tr><td colSpan={7} className="pan-vazio">Carregando anúncios…</td></tr>
                        ) : fatia.length === 0 ? (
                            <tr><td colSpan={7} className="pan-vazio">Nenhum anúncio nesta regra de preço.</td></tr>
                        ) : fatia.map((linha) => {
                            const canalInfo = canalDe(linha.canal);
                            const foto = linha.imagem ? urlMidia(linha.imagem) : "";
                            return (
                                <tr key={linha.id}>
                                    <td className="pan-check">
                                        <input
                                            type="checkbox"
                                            checked={marcados.includes(linha.id)}
                                            onChange={() => setMarcados((atual) => (atual.includes(linha.id) ? atual.filter((id) => id !== linha.id) : [...atual, linha.id]))}
                                            aria-label={`Selecionar ${linha.titulo}`}
                                        />
                                    </td>
                                    <td>
                                        <span className="pan-foto">
                                            {foto ? <img src={foto} alt="" /> : linha.titulo.charAt(0)}
                                        </span>
                                    </td>
                                    <td>{linha.titulo}</td>
                                    <td>{linha.sku || "—"}</td>
                                    <td className="is-num">{precoLista(linha.preco)}</td>
                                    <td>
                                        <span className="pan-canal" title={canalInfo.nome} style={{ background: canalInfo.cor, color: canalInfo.tinta }}>
                                            {canalInfo.sigla}
                                        </span>
                                    </td>
                                    <td className="is-num">{precoCurto(linha.anunciado)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <footer className="pan-rodape">
                <div className="pan-paginas">
                    <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina((atual) => Math.max(1, atual - 1))} aria-label="Página anterior">
                        <ChevronLeft size={16} />
                    </button>
                    {paginasVisiveis(paginaAtual, totalPaginas).map((item, indice) => (
                        item === "…" ? <span key={`e${indice}`}>…</span> : (
                            <button key={item} type="button" className={item === paginaAtual ? "is-on" : ""} onClick={() => setPagina(item)}>
                                {String(item).padStart(2, "0")}
                            </button>
                        )
                    ))}
                    <button type="button" disabled={paginaAtual >= totalPaginas} onClick={() => setPagina((atual) => Math.min(totalPaginas, atual + 1))} aria-label="Próxima página">
                        <ChevronRight size={16} />
                    </button>
                </div>
                <p>
                    <strong>{produtosNaLista.toLocaleString("pt-BR")}</strong> produtos
                    <strong>{visiveis.length.toLocaleString("pt-BR")}</strong> anúncios
                </p>
            </footer>
        </div>
    );
}
