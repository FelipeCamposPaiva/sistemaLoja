import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import {
    ChevronLeft,
    Gift,
    MoreHorizontal,
    X
} from "lucide-react";

import ROTAS from "../../constants/rotas";
import api from "../../services/api";

import "../../styles/layout/app-shell.css";
import "../../styles/pages/indice.css";
import "../../styles/pages/empresa.css";
import "../../styles/pages/dados-conta.css";

const EMPRESA_KEY = "erp-empresa-v1";

const CORES_USO = ["#2563eb", "#22c55e", "#f59e0b", "#a855f7", "#14b8a6", "#ef4444", "#0ea5e9", "#84cc16", "#f97316", "#ec4899", "#6366f1", "#94a3b8"];

const ABAS = [
    { id: "conta", nome: "dados da conta" },
    { id: "cobranca", nome: "dados de cobrança" },
    { id: "pagamento", nome: "forma de pagamento" },
    { id: "detalhes", nome: "detalhes de pagamento" }
];

const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];

const EMPRESA_BASE = {
    razao: "TEM DE TUDO PAPELARIA, PRESENTES E PERSONALIZADOS LTDA",
    fantasia: "TEM DE TUDO",
    tipoPessoa: "juridica",
    cnpj: "40.424.076/0001-69",
    regime: "Simples nacional",
    ie: "14.373.66-7",
    ieIsento: false,
    email: "atendimento@temdetudovr.com.br",
    fone: "(24) 3343-1575",
    endereco: "Avenida Visconde do Rio Branco",
    numero: "394",
    complemento: "392/Cond: D, E",
    bairro: "Água Limpa",
    cep: "27.250-250",
    cidade: "Volta Redonda",
    uf: "RJ"
};

function lerEmpresa() {
    let bruto = {};
    try {
        bruto = JSON.parse(localStorage.getItem(EMPRESA_KEY) || "null") || {};
    } catch {
        bruto = {};
    }
    const base = { ...EMPRESA_BASE, ...bruto };
    return {
        razao: base.razao || "",
        tipo: base.tipoPessoa === "fisica" ? "Pessoa Física" : "Pessoa Jurídica",
        cnpj: base.cnpj || "",
        regime: base.regime || "Simples nacional",
        ie: base.ie || "",
        isento: Boolean(base.ieIsento),
        email: base.email || "",
        fone: base.fone || "",
        endereco: base.endereco || "",
        numero: base.numero || "",
        complemento: base.complemento || "",
        bairro: base.bairro || "",
        cep: base.cep || "",
        cidade: base.cidade || "",
        uf: base.uf || "RJ"
    };
}

function gravarEmpresa(cobranca) {
    let atual = {};
    try {
        atual = JSON.parse(localStorage.getItem(EMPRESA_KEY) || "null") || {};
    } catch {
        atual = {};
    }
    const proximo = {
        ...EMPRESA_BASE,
        ...atual,
        razao: cobranca.razao,
        tipoPessoa: cobranca.tipo === "Pessoa Física" ? "fisica" : "juridica",
        cnpj: cobranca.cnpj,
        regime: cobranca.regime,
        ie: cobranca.isento ? "" : cobranca.ie,
        ieIsento: cobranca.isento,
        email: cobranca.email,
        fone: cobranca.fone,
        endereco: cobranca.endereco,
        numero: cobranca.numero,
        complemento: cobranca.complemento,
        bairro: cobranca.bairro,
        cep: cobranca.cep,
        cidade: cobranca.cidade,
        uf: cobranca.uf
    };
    localStorage.setItem(EMPRESA_KEY, JSON.stringify(proximo));
    return lerEmpresa();
}

function mega(bytes) {
    const n = Number(bytes || 0) / (1024 * 1024);
    if (n >= 1024) {
        return `${(n / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;
    }
    return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

function moeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dataBr(iso) {
    const texto = String(iso || "");
    const partes = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : (texto || "—");
}

function inteiro(valor) {
    return Number(valor || 0).toLocaleString("pt-BR");
}

function Anel({ titulo, pct, rotulo, detalhe, cor }) {
    const raio = 36;
    const volta = 2 * Math.PI * raio;
    const cheio = Math.max(0, Math.min(100, pct)) / 100 * volta;
    return (
        <article className="dc-anel">
            <strong>{titulo}</strong>
            <svg viewBox="0 0 100 100" aria-hidden>
                <circle cx="50" cy="50" r={raio} className="dc-trilha" />
                <circle
                    cx="50"
                    cy="50"
                    r={raio}
                    className="dc-arco"
                    stroke={cor}
                    strokeDasharray={`${cheio} ${volta - cheio}`}
                />
                <text x="50" y="54">{rotulo}</text>
            </svg>
            <small>{detalhe}</small>
        </article>
    );
}

export default function DadosConta() {
    const navigate = useNavigate();
    const [aba, setAba] = useState("conta");
    const [aviso, setAviso] = useState("");
    const [menuAcoes, setMenuAcoes] = useState(false);
    const [modal, setModal] = useState(null);
    const [uso, setUso] = useState(null);
    const [cobrancaSalva, setCobrancaSalva] = useState(lerEmpresa);
    const [cobranca, setCobranca] = useState(cobrancaSalva);

    const contagens = uso?.contagens || {};
    const abertas = uso?.abertas || { quantidade: 0, total: 0, itens: [] };
    const recebidos = uso?.recebidos || [];
    const modulos = useMemo(() => {
        const lista = uso?.modulos || [];
        const total = lista.reduce((soma, item) => soma + Number(item.bytes || 0), 0) || 1;
        return lista.map((item, indice) => ({
            nome: item.nome,
            bytes: Number(item.bytes || 0),
            valor: Math.round((Number(item.bytes || 0) / total) * 1000) / 10,
            cor: CORES_USO[indice % CORES_USO.length]
        }));
    }, [uso]);

    useEffect(() => {
        let vivo = true;
        api.get("/conta/uso").then((res) => {
            if (vivo) {
                setUso(res.data);
            }
        }).catch(() => {
            if (vivo) {
                setAviso("Não foi possível ler o uso real da conta.");
            }
        });
        return () => {
            vivo = false;
        };
    }, []);

    function setCampo(chave, valor) {
        setCobranca((atual) => ({ ...atual, [chave]: valor }));
        setAviso("");
    }

    function salvarCobranca(e) {
        e.preventDefault();
        if (!cobranca.razao.trim() || !cobranca.cnpj.trim() || !cobranca.email.trim()) {
            setAviso("Informe razão social, CNPJ e e-mail.");
            return;
        }
        const proximo = gravarEmpresa({
            ...cobranca,
            razao: cobranca.razao.trim(),
            email: cobranca.email.trim(),
            ie: cobranca.isento ? "" : cobranca.ie
        });
        setCobrancaSalva(proximo);
        setCobranca(proximo);
        setAviso("Dados de cobrança salvos no cadastro da empresa.");
    }

    return (
        <div className="dc-page">
            <div className="dc-top">
                <div className="emp-top">
                    <button type="button" className="emp-voltar" onClick={() => navigate(ROTAS.INDICE)}>
                        <ChevronLeft size={16} />
                        voltar
                    </button>
                    <nav className="dash-crumb" aria-label="Trilha">
                        <Link to={ROTAS.INDICE}>início</Link>
                        <span>›</span>
                        <span>minha conta</span>
                    </nav>
                </div>
                <div className="dc-tools">
                    <button type="button" className="dc-ghost" onClick={() => setModal("indique")}>
                        <Gift size={14} />
                        indique e ganhe
                    </button>
                    <button type="button" className="dc-upgrade" onClick={() => setModal("upgrade")}>
                        upgrade do plano
                    </button>
                    <div className="dc-acoes">
                        <button type="button" className="dc-ghost" onClick={() => setMenuAcoes((aberto) => !aberto)}>
                            ações
                            <MoreHorizontal size={14} />
                        </button>
                        {menuAcoes ? (
                            <ul>
                                <li><button type="button" onClick={() => { setMenuAcoes(false); window.print(); }}>imprimir</button></li>
                                <li><button type="button" onClick={() => { setMenuAcoes(false); api.get("/conta/uso").then((res) => { setUso(res.data); setAviso("Uso da conta atualizado."); }).catch(() => setAviso("Não foi possível ler o uso real da conta.")); }}>atualizar</button></li>
                            </ul>
                        ) : null}
                    </div>
                </div>
            </div>

            <h2>Dados sobre a minha conta do Sistema ERP</h2>
            {aviso ? <p className={aviso.startsWith("Informe") ? "emp-erro" : "emp-ok"}>{aviso}</p> : null}

            <div className="dc-abas" role="tablist">
                {ABAS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={aba === item.id}
                        className={aba === item.id ? "is-on" : ""}
                        onClick={() => { setAba(item.id); setAviso(""); }}
                    >
                        {item.nome}
                    </button>
                ))}
            </div>

            {aba === "conta" ? (
                <div className="dc-stack">
                    <section className="dc-card">
                        <div className="dc-aneis">
                            <Anel titulo="Armazenamento de dados" pct={100} rotulo={mega(uso?.dadosBytes)} detalhe="banco MySQL" cor="#2563eb" />
                            <Anel titulo="Armazenamento de arquivos" pct={uso?.arquivosBytes ? 100 : 8} rotulo={mega(uso?.arquivosBytes)} detalhe="pasta de uploads" cor="#94a3b8" />
                            <Anel titulo="Usuários" pct={100} rotulo={inteiro(contagens.usuariosAtivos || contagens.usuarios)} detalhe={`${inteiro(contagens.usuarios)} cadastrados`} cor="#ec4899" />
                        </div>
                    </section>
                    <section className="dc-card dc-eco">
                        <Anel titulo="E-commerces" pct={Number(uso?.ecommerce) ? 100 : 8} rotulo={inteiro(uso?.ecommerce)} detalhe="canais de anúncio" cor="#94a3b8" />
                    </section>

                    <section className="dc-card">
                        <h3>Contas a receber em aberto</h3>
                        <p>{inteiro(abertas.quantidade)} títulos · {moeda(abertas.total)}. As oito maiores estão abaixo.</p>
                        <div className="dc-tabela">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Vencimento</th>
                                        <th>Descrição</th>
                                        <th>Valor</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(abertas.itens || []).map((linha) => (
                                        <tr key={`${linha.vencimento}-${linha.descricao}`}>
                                            <td>{dataBr(linha.vencimento)}</td>
                                            <td>{linha.descricao}</td>
                                            <td>{moeda(linha.valor)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="dc-card">
                        <h3>Base do sistema</h3>
                        <dl className="dc-plano">
                            <div><dt>Produtos</dt><dd>{inteiro(contagens.produtos)}</dd></div>
                            <div><dt>Clientes</dt><dd>{inteiro(contagens.clientes)}</dd></div>
                            <div><dt>Pedidos</dt><dd>{inteiro(contagens.pedidos)}</dd></div>
                            <div><dt>Ordens de serviço</dt><dd>{inteiro(contagens.ordensServico)}</dd></div>
                            <div><dt>Usuários ativos</dt><dd className="is-ok">{inteiro(contagens.usuariosAtivos)}</dd></div>
                            <div><dt>Contas em aberto</dt><dd>{inteiro(abertas.quantidade)}</dd></div>
                            <div><dt>Valor em aberto</dt><dd>{moeda(abertas.total)}</dd></div>
                        </dl>
                    </section>

                    <section className="dc-card">
                        <h3>Capacidade em uso</h3>
                        <dl className="dc-cap">
                            <div><dt>Banco de dados</dt><dd>{mega(uso?.dadosBytes)}</dd></div>
                            <div><dt>Arquivos</dt><dd>{mega(uso?.arquivosBytes)}</dd></div>
                            <div><dt>Canais de anúncio</dt><dd>{inteiro(uso?.ecommerce)}</dd></div>
                            <div><dt>Usuários</dt><dd>{inteiro(contagens.usuarios)}</dd></div>
                        </dl>
                    </section>

                    <section className="dc-card">
                        <h3>Como estou utilizando o espaço da minha conta</h3>
                        <div className="dc-uso">
                            <ResponsiveContainer width="100%" height={280}>
                                <PieChart>
                                    <Pie
                                        data={modulos}
                                        dataKey="valor"
                                        nameKey="nome"
                                        innerRadius={72}
                                        outerRadius={108}
                                        stroke="none"
                                        label={({ valor }) => (valor >= 4 ? `${String(valor).replace(".", ",")}%` : "")}
                                        labelLine={false}
                                    >
                                        {modulos.map((item) => <Cell key={item.nome} fill={item.cor} />)}
                                    </Pie>
                                </PieChart>
                            </ResponsiveContainer>
                            <ul className="dc-legenda">
                                {modulos.map((item) => (
                                    <li key={item.nome}>
                                        <i style={{ background: item.cor }} />
                                        {item.nome} · {mega(item.bytes)}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>
                </div>
            ) : null}

            {aba === "cobranca" ? (
                <form className="dc-card dc-form" onSubmit={salvarCobranca}>
                    <h3>Dados de cobrança da empresa</h3>
                    <p>Os mesmos dados do cadastro da empresa, usados em boletos e notas.</p>
                    <label className="is-full">
                        Razão Social
                        <input value={cobranca.razao} onChange={(e) => setCampo("razao", e.target.value)} />
                    </label>
                    <div className="dc-grid">
                        <label>
                            Tipo de Pessoa
                            <select value={cobranca.tipo} onChange={(e) => setCampo("tipo", e.target.value)}>
                                <option>Pessoa Jurídica</option>
                                <option>Pessoa Física</option>
                            </select>
                        </label>
                        <label>
                            CNPJ
                            <input value={cobranca.cnpj} onChange={(e) => setCampo("cnpj", e.target.value)} />
                        </label>
                        <label>
                            Código de regime tributário
                            <select value={cobranca.regime} onChange={(e) => setCampo("regime", e.target.value)}>
                                <option>Simples nacional</option>
                                <option>Lucro presumido</option>
                                <option>Lucro real</option>
                            </select>
                        </label>
                        <label>
                            Inscrição Estadual
                            <span className="dc-ie">
                                <input value={cobranca.ie} disabled={cobranca.isento} onChange={(e) => setCampo("ie", e.target.value)} />
                                <label>
                                    <input type="checkbox" checked={cobranca.isento} onChange={(e) => setCampo("isento", e.target.checked)} />
                                    Isento
                                </label>
                            </span>
                        </label>
                        <label>
                            E-mail
                            <input type="email" value={cobranca.email} onChange={(e) => setCampo("email", e.target.value)} />
                        </label>
                        <label>
                            Fone
                            <input value={cobranca.fone} onChange={(e) => setCampo("fone", e.target.value)} />
                        </label>
                    </div>
                    <h3>Endereço de cobrança</h3>
                    <div className="dc-grid">
                        <label className="is-wide">
                            Endereço
                            <input value={cobranca.endereco} onChange={(e) => setCampo("endereco", e.target.value)} />
                        </label>
                        <label>
                            Número
                            <input value={cobranca.numero} onChange={(e) => setCampo("numero", e.target.value)} />
                        </label>
                        <label>
                            Complemento
                            <input value={cobranca.complemento} onChange={(e) => setCampo("complemento", e.target.value)} />
                        </label>
                        <label>
                            Bairro
                            <input value={cobranca.bairro} onChange={(e) => setCampo("bairro", e.target.value)} />
                        </label>
                        <label>
                            CEP
                            <input value={cobranca.cep} onChange={(e) => setCampo("cep", e.target.value)} />
                        </label>
                        <label>
                            Cidade
                            <input value={cobranca.cidade} onChange={(e) => setCampo("cidade", e.target.value)} />
                        </label>
                        <label>
                            UF
                            <select value={cobranca.uf} onChange={(e) => setCampo("uf", e.target.value)}>
                                {UFS.map((uf) => <option key={uf}>{uf}</option>)}
                            </select>
                        </label>
                    </div>
                    <div className="emp-acoes">
                        <button type="submit" className="emp-salvar">salvar</button>
                        <button type="button" className="emp-cancelar" onClick={() => { setCobranca(cobrancaSalva); setAviso(""); }}>cancelar</button>
                    </div>
                </form>
            ) : null}

            {aba === "pagamento" ? (
                <section className="dc-card">
                    <h3>Situação financeira da conta</h3>
                    <dl className="dc-plano">
                        <div><dt>Títulos em aberto</dt><dd>{inteiro(abertas.quantidade)}</dd></div>
                        <div><dt>Valor em aberto</dt><dd>{moeda(abertas.total)}</dd></div>
                        <div><dt>Últimos recebidos</dt><dd>{inteiro(recebidos.length)}</dd></div>
                        <div><dt>Clientes</dt><dd>{inteiro(contagens.clientes)}</dd></div>
                    </dl>
                    <p className="dc-nota">Não há cartão de assinatura gravado nesta conta. Os valores vêm das contas a receber do sistema.</p>
                </section>
            ) : null}

            {aba === "detalhes" ? (
                <section className="dc-card">
                    <h3>Últimos recebimentos</h3>
                    <div className="dc-tabela">
                        <table>
                            <thead>
                                <tr>
                                    <th>Descrição</th>
                                    <th>Data</th>
                                    <th>Valor</th>
                                    <th>Situação</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recebidos.length ? recebidos.map((item) => (
                                    <tr key={`${item.data}-${item.descricao}-${item.valor}`}>
                                        <td>{item.descricao}</td>
                                        <td>{dataBr(item.data)}</td>
                                        <td>{moeda(item.valor)}</td>
                                        <td><span className="dc-pago">{String(item.status || "").toLowerCase()}</span></td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={4}>Nenhum recebimento lançado.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            ) : null}

            {modal === "indique" ? (
                <div className="mc-overlay" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
                    <div className="mc-modal">
                        <header>
                            <h3>Indique e ganhe</h3>
                            <button type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={16} /></button>
                        </header>
                        <p>Indique a loja <strong>www.temdetudovr.com.br</strong>.</p>
                        <footer>
                            <button type="button" className="mc-pri" onClick={() => { navigator.clipboard?.writeText("www.temdetudovr.com.br"); setAviso("Endereço da loja copiado."); setModal(null); }}>Copiar endereço</button>
                        </footer>
                    </div>
                </div>
            ) : null}
            {modal === "upgrade" ? (
                <div className="mc-overlay" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
                    <div className="mc-modal">
                        <header>
                            <h3>Upgrade do plano</h3>
                            <button type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={16} /></button>
                        </header>
                        <p>O banco ocupa <strong>{mega(uso?.dadosBytes)}</strong> e os arquivos <strong>{mega(uso?.arquivosBytes)}</strong>. Há <strong>{inteiro(contagens.usuariosAtivos)}</strong> usuários ativos e <strong>{inteiro(contagens.produtos)}</strong> produtos.</p>
                        <footer>
                            <button type="button" className="mc-pri" onClick={() => setModal(null)}>Fechar</button>
                        </footer>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
