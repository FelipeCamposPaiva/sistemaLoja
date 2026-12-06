import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    ChevronLeft,
    ChevronRight,
    Factory,
    FileText,
    Save,
    Trash2,
    Wrench
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import { UNIDADES_SERVICO } from "../../constants/servicosCadastro";
import { skuChave } from "../../services/kitComposicao";

import "../../styles/pages/produtos.css";

const ABAS = [
    { id: "gerais", nome: "Dados gerais", icone: FileText },
    { id: "producao", nome: "Produção", icone: Factory }
];

function texto(valor) {
    return String(valor ?? "").trim();
}

function numero(valor) {
    const bruto = texto(valor).replace(/[^\d,.-]/g, "");
    if (!bruto) {
        return 0;
    }
    if (bruto.includes(",") && bruto.includes(".")) {
        return Number(bruto.replace(/\./g, "").replace(",", ".")) || 0;
    }
    if (bruto.includes(",")) {
        return Number(bruto.replace(",", ".")) || 0;
    }
    return Number(bruto) || 0;
}

function kitNum(valor, casas = 5) {
    return numero(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

function roundKit(valor) {
    return Math.round((Number(valor) || 0) * 100000) / 100000;
}

function acharNoCatalogo(catalogo, termo) {
    const busca = texto(termo);
    if (!busca) {
        return null;
    }
    const chave = skuChave(busca.split("—")[0]);
    return (catalogo || []).find((item) => skuChave(item.sku) === chave || skuChave(item.gtin) === chave || skuChave(item.codigoFornecedor) === chave)
        || (catalogo || []).find((item) => texto(item.nome).toLowerCase() === busca.toLowerCase())
        || (catalogo || []).find((item) => texto(item.nome).toLowerCase().includes(busca.toLowerCase()));
}

function montar(servico) {
    return {
        descricao: servico?.descricao || "",
        codigo: servico?.codigo || "",
        unidade: servico?.unidade || "UN",
        preco: servico?.preco ?? "",
        custo: servico?.custo ?? "",
        status: servico?.status === "inativo" ? "inativo" : "ativo",
        listaServico: servico?.listaServico || "13.04",
        iss: servico?.iss ?? "5",
        cnae: servico?.cnae || "1813-0/01",
        nbs: servico?.nbs || "",
        observacoes: servico?.observacoes || "",
        gerarOp: servico?.gerarOp === "sim" ? "sim" : "nao",
        componentes: Array.isArray(servico?.componentes) ? servico.componentes.map((item) => ({ ...item })) : []
    };
}

function Campo({ label, dica, children, largo }) {
    return (
        <label className={largo ? "pcad-campo is-largo" : "pcad-campo"}>
            <span>{label}</span>
            {children}
            {dica ? <small>{dica}</small> : null}
        </label>
    );
}

export default function ServicoForm({ servico, lista = [], catalogo = [], leitura = false, onFechar, onSalvar, onAbrir }) {
    const [aba, setAba] = useState("gerais");
    const [form, setForm] = useState(() => montar(servico));
    const [erro, setErro] = useState("");
    const [aviso, setAviso] = useState("");
    const [incluindoEst, setIncluindoEst] = useState(false);
    const [buscaEst, setBuscaEst] = useState("");
    const [qtdEst, setQtdEst] = useState("1");
    const [editandoEst, setEditandoEst] = useState(-1);

    const ordem = useMemo(
        () => [...lista].filter((item) => item?.id && !item.excluido).sort((a, b) => texto(a.descricao).localeCompare(texto(b.descricao), "pt-BR")),
        [lista]
    );
    const indice = ordem.findIndex((item) => String(item.id) === String(servico?.id));
    const anterior = indice > 0 ? ordem[indice - 1] : null;
    const proximo = indice >= 0 && indice < ordem.length - 1 ? ordem[indice + 1] : null;

    const linhas = useMemo(() => (form.componentes || []).map((item) => {
        const achado = acharNoCatalogo(catalogo, item.sku);
        const quantidade = numero(item.quantidade) || 1;
        const custo = Number(achado?.custo) || 0;
        return {
            sku: item.sku || "",
            nome: achado?.nome || item.nome || "",
            quantidade,
            unidade: achado?.unidade || "UN",
            custo,
            achado
        };
    }), [catalogo, form.componentes]);

    function alterar(campo, valor) {
        setForm((atual) => ({ ...atual, [campo]: valor }));
    }

    function incluirNaEstrutura() {
        const achado = acharNoCatalogo(catalogo, buscaEst);
        if (!achado) {
            setErro("Não encontrei esse produto no cadastro.");
            return;
        }
        if ((form.componentes || []).some((item) => skuChave(item.sku) === skuChave(achado.sku || achado.gtin))) {
            setErro("Esse item já está na estrutura.");
            return;
        }
        alterar("componentes", [...(form.componentes || []), {
            sku: achado.sku || achado.gtin || "",
            nome: achado.nome || "",
            quantidade: numero(qtdEst) || 1
        }]);
        setBuscaEst("");
        setQtdEst("1");
        setIncluindoEst(false);
        setErro("");
        setAviso("");
    }

    function atualizarCusto() {
        if (!linhas.length) {
            setErro("Inclua ao menos um item na estrutura.");
            return;
        }
        const total = linhas.reduce((soma, linha) => soma + linha.custo * linha.quantidade, 0);
        setForm((atual) => ({ ...atual, custo: String(roundKit(total)) }));
        setErro("");
        setAviso("Custo do serviço atualizado pela estrutura.");
    }

    function enviar(evento) {
        evento.preventDefault();
        if (leitura) {
            return;
        }
        if (!texto(form.descricao)) {
            setErro("Informe a descrição do serviço.");
            setAba("gerais");
            return;
        }
        const iss = numero(form.iss);
        if (iss < 0 || iss > 100) {
            setErro("A alíquota de ISS fica entre 0 e 100.");
            setAba("gerais");
            return;
        }
        onSalvar?.({
            ...servico,
            ...form,
            descricao: texto(form.descricao),
            componentes: (form.componentes || []).filter((item) => texto(item.sku))
        });
    }

    return (
        <form className="pcad psheet" onSubmit={enviar}>
            <nav className="psheet-crumb" aria-label="Trilha">
                <Link to={ROTAS.INDICE}>Início</Link>
                <ChevronRight size={14} />
                <span>Cadastros</span>
                <ChevronRight size={14} />
                <button type="button" onClick={onFechar}>Serviços</button>
                <ChevronRight size={14} />
                <strong>{texto(form.descricao) || "Novo serviço"}</strong>
            </nav>

            <header className="psheet-hero">
                <div className="psheet-fotos">
                    <span className="psheet-capa" aria-hidden="true">
                        <Wrench size={28} />
                    </span>
                </div>
                <div className="psheet-ident">
                    <span className={`psheet-status${form.status === "inativo" ? " is-off" : ""}`}>{form.status === "inativo" ? "Inativo" : "Ativo"}</span>
                    <h2>{texto(form.descricao) || (servico ? "Serviço" : "Novo serviço")}</h2>
                    <p>
                        <span>Código</span> {form.codigo || "—"}
                        <span>Unidade</span> {form.unidade || "UN"}
                        <span>Lista de serviço</span> {form.listaServico || "—"}
                        <span>Preço</span> {numero(form.preco).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </p>
                </div>
                <div className="psheet-nav">
                    <button type="button" disabled={!anterior} onClick={() => anterior && onAbrir?.(anterior)}>
                        <ChevronLeft size={16} /> Anterior
                    </button>
                    <button type="button" disabled={!proximo} onClick={() => proximo && onAbrir?.(proximo)}>
                        Próximo <ChevronRight size={16} />
                    </button>
                </div>
            </header>

            {erro ? <p className="pcad-erro" role="alert">{erro}</p> : null}
            {aviso ? <p className="pcad-nota">{aviso}</p> : null}

            <div className="psheet-tabs" role="tablist">
                {ABAS.map((item) => {
                    const Icone = item.icone;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={aba === item.id}
                            className={aba === item.id ? "is-active" : ""}
                            onClick={() => setAba(item.id)}
                        >
                            <Icone size={15} />
                            {item.nome}
                        </button>
                    );
                })}
            </div>

            {aba === "gerais" ? (
                <div className="psheet-stack">
                    <div className="psheet-grade psheet-grade-3">
                        <article className="psheet-kpi"><span>Tipo</span><strong>Serviço</strong></article>
                        <article className="psheet-kpi"><span>Unidade</span><strong>{form.unidade || "UN"}</strong></article>
                        <article className="psheet-kpi"><span>Lista de serviço</span><strong>{form.listaServico || "—"}</strong></article>
                        <article className="psheet-kpi"><span>ISS</span><strong>{numero(form.iss).toLocaleString("pt-BR")}%</strong></article>
                        <article className="psheet-kpi"><span>Preço de venda</span><strong>R$ {numero(form.preco).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></article>
                        <article className="psheet-kpi"><span>Custo da estrutura</span><strong>R$ {numero(form.custo).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></article>
                    </div>
                    <section className="psheet-card pcad-corpo">
                        <h3>Identificação</h3>
                        <div className="pcad-linha">
                            <Campo label="Descrição" dica="Nome do serviço na nota e na ordem" largo>
                                <input autoFocus value={form.descricao} disabled={leitura} onChange={(e) => alterar("descricao", e.target.value)} />
                            </Campo>
                            <Campo label="Código">
                                <input value={form.codigo} disabled={leitura} placeholder="Gerado ao salvar" onChange={(e) => alterar("codigo", e.target.value)} />
                            </Campo>
                        </div>
                        <div className="pcad-linha pcad-3">
                            <Campo label="Unidade de medida">
                                <select value={form.unidade} disabled={leitura} onChange={(e) => alterar("unidade", e.target.value)}>
                                    {UNIDADES_SERVICO.map((sigla) => <option key={sigla} value={sigla}>{sigla}</option>)}
                                </select>
                            </Campo>
                            <Campo label="Preço">
                                <input inputMode="decimal" value={form.preco} disabled={leitura} onChange={(e) => alterar("preco", e.target.value)} />
                            </Campo>
                            <Campo label="Situação">
                                <select value={form.status} disabled={leitura} onChange={(e) => alterar("status", e.target.value)}>
                                    <option value="ativo">Ativo</option>
                                    <option value="inativo">Inativo</option>
                                </select>
                            </Campo>
                        </div>
                        <h3>Nota de serviço</h3>
                        <div className="pcad-linha pcad-3">
                            <Campo label="Código da lista de serviço" dica="LC 116">
                                <input value={form.listaServico} disabled={leitura} onChange={(e) => alterar("listaServico", e.target.value)} />
                            </Campo>
                            <Campo label="Alíquota ISS (%)">
                                <input inputMode="decimal" value={form.iss} disabled={leitura} onChange={(e) => alterar("iss", e.target.value)} />
                            </Campo>
                            <Campo label="CNAE">
                                <input value={form.cnae} disabled={leitura} onChange={(e) => alterar("cnae", e.target.value)} />
                            </Campo>
                        </div>
                        <div className="pcad-linha">
                            <Campo label="Código NBS">
                                <input value={form.nbs} disabled={leitura} onChange={(e) => alterar("nbs", e.target.value)} />
                            </Campo>
                            <Campo label="Custo" dica="Pode ser calculado pela estrutura">
                                <input inputMode="decimal" value={form.custo} disabled={leitura} onChange={(e) => alterar("custo", e.target.value)} />
                            </Campo>
                        </div>
                        <h3>Observações</h3>
                        <textarea className="pcad-obs" rows={5} value={form.observacoes} disabled={leitura} onChange={(e) => alterar("observacoes", e.target.value)} />
                    </section>
                </div>
            ) : null}

            {aba === "producao" ? (
                <div className="pcad-corpo">
                    <Campo label="Gerar ordem de produção">
                        <select value={form.gerarOp || "nao"} disabled={leitura} onChange={(e) => alterar("gerarOp", e.target.value)}>
                            <option value="sim">Sim</option>
                            <option value="nao">Não</option>
                        </select>
                    </Campo>
                    <p className="pcad-nota">Gera nova ordem de produção vinculada para componentes de estrutura com fabricação própria.</p>

                    <h3>Estrutura</h3>
                    <table className="pcad-tabela pcad-kit">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>Unidade</th>
                                <th>Quantidade</th>
                                <th>Custo</th>
                                <th>Total</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {linhas.map((linha, indiceLinha) => (
                                <tr key={`${linha.sku}-${indiceLinha}`}>
                                    <td>{linha.nome || linha.sku || "Produto não encontrado"}</td>
                                    <td>{linha.unidade}</td>
                                    <td>
                                        {editandoEst === indiceLinha && !leitura ? (
                                            <input
                                                className="pcad-kit-qtd"
                                                value={form.componentes[indiceLinha]?.quantidade ?? ""}
                                                autoFocus
                                                inputMode="decimal"
                                                onChange={(e) => {
                                                    const next = [...form.componentes];
                                                    next[indiceLinha] = { ...next[indiceLinha], quantidade: e.target.value };
                                                    alterar("componentes", next);
                                                }}
                                                onBlur={() => setEditandoEst(-1)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        e.preventDefault();
                                                        setEditandoEst(-1);
                                                    }
                                                }}
                                            />
                                        ) : (
                                            <span>{kitNum(linha.quantidade, 4)}</span>
                                        )}
                                    </td>
                                    <td>{kitNum(linha.custo)}</td>
                                    <td>{kitNum(linha.custo * linha.quantidade)}</td>
                                    <td className="pcad-kit-acoes">
                                        <button type="button" disabled={leitura} onClick={() => setEditandoEst(indiceLinha)}>editar</button>
                                        <button
                                            type="button"
                                            title="Remover da estrutura"
                                            disabled={leitura}
                                            onClick={() => alterar("componentes", form.componentes.filter((_, i) => i !== indiceLinha))}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            <tr className="is-total">
                                <td>Totais</td>
                                <td />
                                <td>{kitNum(linhas.reduce((soma, linha) => soma + linha.quantidade, 0), 4)}</td>
                                <td />
                                <td>{kitNum(linhas.reduce((soma, linha) => soma + linha.custo * linha.quantidade, 0))}</td>
                                <td />
                            </tr>
                        </tbody>
                    </table>
                    {incluindoEst && !leitura ? (
                        <div className="pcad-linha pcad-kit-add">
                            <Campo label="Produto">
                                <input
                                    value={buscaEst}
                                    onChange={(e) => setBuscaEst(e.target.value)}
                                    list="srv-estrutura-produtos"
                                    placeholder="Pesquise por nome, SKU ou GTIN"
                                    autoFocus
                                />
                            </Campo>
                            <Campo label="Quantidade">
                                <input value={qtdEst} onChange={(e) => setQtdEst(e.target.value)} inputMode="decimal" />
                            </Campo>
                            <button type="button" className="pcad-mini" onClick={incluirNaEstrutura}>incluir</button>
                        </div>
                    ) : null}
                    {leitura ? null : (
                        <div className="pcad-kit-links">
                            <button type="button" className="pcad-link" onClick={() => setIncluindoEst(true)}>+ adicionar item</button>
                            <button type="button" className="pcad-link" onClick={atualizarCusto}>atualizar custo do serviço</button>
                        </div>
                    )}
                    <datalist id="srv-estrutura-produtos">
                        {(catalogo || [])
                            .filter((item) => texto(buscaEst).length >= 2 && (
                                texto(item.nome).toLowerCase().includes(buscaEst.toLowerCase())
                                || skuChave(item.sku).includes(skuChave(buscaEst))
                                || skuChave(item.gtin).includes(skuChave(buscaEst))
                            ))
                            .slice(0, 40)
                            .map((item) => (
                                <option key={item.id || item.sku} value={`${item.sku || item.gtin || ""} — ${item.nome || ""}`} />
                            ))}
                    </datalist>
                </div>
            ) : null}

            <footer className="pcad-footer">
                {leitura ? null : (
                    <button type="submit" className="psheet-salvar"><Save size={16} /> Salvar alterações</button>
                )}
                <button type="button" className="psheet-cancelar" onClick={onFechar}>{leitura ? "Fechar" : "Cancelar"}</button>
            </footer>
        </form>
    );
}
