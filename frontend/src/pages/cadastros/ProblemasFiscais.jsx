import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Search, X } from "lucide-react";

import { catalogoPorId, lerMinhasIntegracoes, CATALOGO_INTEGRACOES } from "../../constants/integracoes";
import ROTAS from "../../constants/rotas";
import { listarProdutos } from "../../services/produto.service";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/problemas-fiscais.css";

function texto(valor) {
    return String(valor || "").trim();
}

function categoriaDe(produto) {
    return texto(produto.grupo || produto.categoria);
}

function problemaFiscal(produto) {
    const semNcm = !texto(produto.ncm).replace(/\D/g, "");
    const semCest = !texto(produto.cest).replace(/\D/g, "");
    if (!semNcm && !semCest) {
        return "";
    }
    if (semNcm && semCest) {
        return "Sem NCM e sem CEST";
    }
    return semNcm ? "Sem NCM" : "Sem CEST";
}

function noCanal(produto, canal) {
    return (produto.anuncios || []).some((anuncio) => String(anuncio?.canal || "") === String(canal || ""));
}

function canaisDoRelatorio() {
    const ativos = lerMinhasIntegracoes().filter((item) => item.ativa !== false);
    const base = ativos.length
        ? ativos
        : CATALOGO_INTEGRACOES.filter((item) => item.grupo === "ecommerce" || item.grupo === "marketplaces");
    const vistos = new Set();
    return base
        .map((item) => catalogoPorId(item.id) || item)
        .filter((item) => {
            if (!item?.id || vistos.has(item.id)) {
                return false;
            }
            vistos.add(item.id);
            return true;
        })
        .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
}

export default function ProblemasFiscais() {
    const navigate = useNavigate();
    const [produtos, setProdutos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [categoria, setCategoria] = useState("");
    const [canal, setCanal] = useState("todos");
    const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
    const [gerado, setGerado] = useState(false);
    const [aviso, setAviso] = useState("");
    const canais = useMemo(() => canaisDoRelatorio(), []);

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

    const categorias = useMemo(() => {
        const nomes = new Set();
        produtos.forEach((produto) => {
            const nome = categoriaDe(produto);
            if (nome) {
                nomes.add(nome);
            }
        });
        return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"));
    }, [produtos]);

    const sugestoes = useMemo(() => {
        const termo = categoria.trim().toLowerCase();
        const lista = termo
            ? categorias.filter((nome) => nome.toLowerCase().includes(termo))
            : categorias;
        return lista.slice(0, 8);
    }, [categorias, categoria]);

    const linhas = useMemo(() => {
        if (!gerado) {
            return [];
        }
        const termo = categoria.trim().toLowerCase();
        return produtos.filter((produto) => {
            if (!problemaFiscal(produto)) {
                return false;
            }
            if (termo && !categoriaDe(produto).toLowerCase().includes(termo)) {
                return false;
            }
            if (canal !== "todos" && !noCanal(produto, canal)) {
                return false;
            }
            return true;
        });
    }, [gerado, produtos, categoria, canal]);

    function gerar(evento) {
        evento.preventDefault();
        setSugestoesAbertas(false);
        setGerado(true);
    }

    return (
        <div className="fiscal-page">
            <div className="fiscal-trilha">
                <button type="button" className="fiscal-voltar" onClick={() => navigate(ROTAS.PRODUTOS)}>
                    <span className="fiscal-voltar-ico" aria-hidden="true"><ChevronLeft size={16} /></span>
                    voltar
                </button>
                <nav className="dash-crumb" aria-label="Trilha">
                    <Link to={ROTAS.INDICE}>início</Link>
                    <span>›</span>
                    <Link to="/contatos#/">cadastros</Link>
                    <span>›</span>
                    <Link to="/relatorio/cadastros">relatórios</Link>
                    <span>›</span>
                    <span>produtos com problemas fiscais</span>
                </nav>
            </div>

            <h1>Relatório de produtos com problemas fiscais</h1>

            <form className="fiscal-form" onSubmit={gerar}>
                <label>
                    Categoria
                    <span className="fiscal-busca">
                        <input
                            value={categoria}
                            placeholder=""
                            onChange={(evento) => {
                                setCategoria(evento.target.value);
                                setGerado(false);
                                setSugestoesAbertas(true);
                            }}
                            onFocus={() => setSugestoesAbertas(true)}
                            onBlur={() => setTimeout(() => setSugestoesAbertas(false), 120)}
                        />
                        {categoria ? (
                            <button type="button" aria-label="Limpar categoria" onClick={() => { setCategoria(""); setGerado(false); }}>
                                <X size={14} />
                            </button>
                        ) : null}
                        <Search size={16} />
                        {sugestoesAbertas && sugestoes.length ? (
                            <ul className="fiscal-sugestoes">
                                {sugestoes.map((nome) => (
                                    <li key={nome}>
                                        <button
                                            type="button"
                                            onMouseDown={(evento) => evento.preventDefault()}
                                            onClick={() => {
                                                setCategoria(nome);
                                                setGerado(false);
                                                setSugestoesAbertas(false);
                                            }}
                                        >
                                            {nome}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                    </span>
                </label>

                <label>
                    E-commerce
                    <span className="fiscal-select">
                        <select
                            value={canal}
                            onChange={(evento) => {
                                setCanal(evento.target.value);
                                setGerado(false);
                            }}
                        >
                            <option value="todos">todos</option>
                            {canais.map((item) => (
                                <option key={item.id} value={item.id}>{item.nome}</option>
                            ))}
                        </select>
                    </span>
                </label>

                <button type="submit" className="fiscal-gerar" disabled={carregando}>
                    {carregando ? "carregando…" : "gerar"}
                </button>
            </form>

            {aviso ? <p className="fiscal-aviso">{aviso}</p> : null}

            {gerado ? (
                <section className="fiscal-resultado">
                    <p>{linhas.length.toLocaleString("pt-BR")} {linhas.length === 1 ? "produto com problema fiscal" : "produtos com problemas fiscais"}</p>
                    {linhas.length ? (
                        <table>
                            <thead>
                                <tr>
                                    <th>Descrição</th>
                                    <th>Código (SKU)</th>
                                    <th>Categoria</th>
                                    <th>NCM</th>
                                    <th>CEST</th>
                                    <th>Problema</th>
                                </tr>
                            </thead>
                            <tbody>
                                {linhas.map((produto) => (
                                    <tr key={produto.id}>
                                        <td>
                                            <button
                                                type="button"
                                                className="fiscal-nome"
                                                onClick={() => navigate(`/produtos?q=${encodeURIComponent(produto.sku || produto.nome || "")}`)}
                                            >
                                                {produto.nome || "Sem nome"}
                                            </button>
                                        </td>
                                        <td>{produto.sku || "—"}</td>
                                        <td>{categoriaDe(produto) || "—"}</td>
                                        <td>{texto(produto.ncm) || "—"}</td>
                                        <td>{texto(produto.cest) || "—"}</td>
                                        <td>{problemaFiscal(produto)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="fiscal-vazio">Nenhum produto com NCM ou CEST faltando para esses filtros.</p>
                    )}
                </section>
            ) : null}
        </div>
    );
}
