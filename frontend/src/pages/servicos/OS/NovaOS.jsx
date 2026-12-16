import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
    Ban,
    CalendarDays,
    ChevronLeft,
    Paperclip,
    Plus,
    RefreshCw,
    Search,
    SlidersHorizontal,
    Trash2,
    X
} from "lucide-react";

import {
    BANDEIRAS_OS,
    CONTRIBUINTES_OS,
    FORMAS_RECEBIMENTO_OS,
    TIPOS_PESSOA_OS,
    UFS_OS,
    chaveOrigemVenda,
    contatoOsVazio,
    dataBr,
    isoDate,
    isoDeDataBr,
    itemServicoVazio,
    moeda,
    numeroBr,
    osVazia,
    pagamentoOsVazio,
    situacaoMeta,
    totalItem,
    totalLiquido,
    totalServicos
} from "../../../constants/ordensServico";
import { precoPelaLista } from "../../../constants/tecnicos";
import { listarServicosCadastro } from "../../../constants/servicosCadastro";
import { listarVendedoresCadastro } from "../../../constants/vendedoresCadastro";
import { listarTecnicos } from "../../../constants/tecnicos";
import { produtosLoja } from "../../../constants/catalogoLoja";
import { formatarCnpj, formatarCpf } from "../../../constants/mascarasContato";
import { atualizarCliente, buscarCliente, completarComCadastro, listarClientes } from "../../../services/clientes.service";
import { buscarCep } from "../../../services/cep.service";
import { listarCategoriasFinanceiras } from "../../../services/balancete.service";
import { atualizarOS, buscarOS, listarOS, salvarOS } from "../../../services/os.service";
import { listarProdutos } from "../../../services/produto.service";
import { ouvirPrecos } from "../../../constants/precoPromocional";
import ROTAS from "../../../constants/rotas";
import GatoPlug from "../../ferramentas/GatoPlug";

import "../../../styles/layout/app-shell.css";
import "../../../styles/pages/ordem-servicos.css";

const MAX_ANEXO = 2 * 1024 * 1024;
const REFINOS = [
    { id: "nao", nome: "Não refinar" },
    { id: "codigo", nome: "Código" },
    { id: "parcial", nome: "Código (parcial)" },
    { id: "fornecedor", nome: "Código no fornecedor" },
    { id: "gtin", nome: "GTIN/EAN" },
    { id: "descricao", nome: "Descrição" },
    { id: "palavras", nome: "Palavras-chave" }
];

function chaveCatalogo(item) {
    return String(item.id || item.codigo || item.sku || item.nome || item.descricao);
}

function nomeItem(item) {
    return item.descricao || item.nome || "";
}

function codigoItem(item) {
    return item.codigo || item.sku || "";
}

/** CEP no formato da inclusão Olist: 27.250-005. */
function cepOs(valor) {
    const numeros = String(valor || "").replace(/\D/g, "").slice(0, 8);
    if (numeros.length <= 2) {
        return numeros;
    }
    if (numeros.length <= 5) {
        return `${numeros.slice(0, 2)}.${numeros.slice(2)}`;
    }
    return `${numeros.slice(0, 2)}.${numeros.slice(2, 5)}-${numeros.slice(5)}`;
}

function documentoCliente(valor, tipo) {
    const digitos = String(valor || "").replace(/\D/g, "");
    if (tipo === "J" || digitos.length > 11) {
        return formatarCnpj(valor);
    }
    return formatarCpf(valor);
}

function tipoPessoaOs(contato) {
    const tipo = String(contato?.tipoPessoa || "").toUpperCase();
    if (tipo === "PJ" || tipo === "J") {
        return "J";
    }
    if (tipo === "E" || tipo === "EX") {
        return "E";
    }
    if (tipo === "X") {
        return "X";
    }
    return "F";
}

function digitosCliente(valor) {
    return String(valor || "").replace(/\D/g, "");
}

function mesmoContato(base, outro) {
    if (!base || !outro) {
        return false;
    }
    if (base.tinyId && outro.tinyId) {
        return String(base.tinyId) === String(outro.tinyId);
    }
    const documentoBase = digitosCliente(base.cpfCnpj);
    const documentoOutro = digitosCliente(outro.cpfCnpj);
    if (documentoBase && documentoOutro) {
        return documentoBase === documentoOutro;
    }
    if (base.contatoId && outro.contatoId) {
        return String(base.contatoId) === String(outro.contatoId);
    }
    return String(base.nome || "").trim().toLowerCase() === String(outro.nome || "").trim().toLowerCase();
}

async function cadastroDoContato(selecionado) {
    if (!selecionado) {
        return selecionado;
    }
    let origem = selecionado;
    const chave = selecionado.contatoId || selecionado.id;
    if (chave) {
        try {
            const remoto = await buscarCliente(chave);
            if (mesmoContato(selecionado, remoto)) {
                origem = {
                    ...selecionado,
                    ...remoto,
                    id: selecionado.id || remoto.id,
                    contatoId: selecionado.contatoId || remoto.contatoId,
                    tinyId: selecionado.tinyId || remoto.tinyId
                };
            }
        } catch {
            origem = selecionado;
        }
    }
    try {
        return await completarComCadastro(origem);
    } catch {
        return origem;
    }
}

function imagemAnexo(anexo) {
    const url = String(anexo?.dataUrl || "");
    const nome = String(anexo?.nome || url);
    if (url.startsWith("data:image")) {
        return true;
    }
    return /\.(png|jpe?g|gif|webp|bmp)$/i.test(nome) && (url.startsWith("/") || url.startsWith("http"));
}

function contatoDoCadastro(contato) {
    if (!contato) {
        return contatoOsVazio();
    }
    const tipo = tipoPessoaOs(contato);
    return {
        tipoPessoa: tipo,
        cpfCnpj: documentoCliente(contato.cpfCnpj, tipo),
        contribuinte: String(contato.contribuinte || "0"),
        ie: contato.ie || "",
        rg: contato.rg || "",
        nascimento: isoDate(contato.nascimento) || "",
        cep: contato.cep ? cepOs(contato.cep) : "",
        cidade: contato.municipio || contato.cidade || "",
        uf: contato.uf || "",
        endereco: contato.endereco || "",
        bairro: contato.bairro || "",
        numero: contato.numero || "",
        complemento: contato.complemento || "",
        telefone: contato.telefone2 || (contato.telefone && contato.celular && contato.telefone !== contato.celular ? contato.telefone : ""),
        celular: contato.celular || contato.telefone || "",
        email: contato.email || ""
    };
}

function passaBuscaItem(item, termo, refino) {
    const t = String(termo || "").trim().toLowerCase();
    if (!t) {
        return false;
    }
    const codigo = String(codigoItem(item)).toLowerCase();
    const descricao = String(nomeItem(item)).toLowerCase();
    const gtin = String(item.gtin || item.codigoBarras || "").toLowerCase();
    const fornecedor = String(item.codigoFornecedor || "").toLowerCase();
    const palavras = [descricao, codigo, gtin, item.grupo, item.categoria, item.marca].join(" ").toLowerCase();
    if (refino === "codigo") {
        return codigo === t;
    }
    if (refino === "parcial") {
        return codigo.includes(t);
    }
    if (refino === "fornecedor") {
        return fornecedor.includes(t);
    }
    if (refino === "gtin") {
        return gtin.includes(t);
    }
    if (refino === "descricao") {
        return descricao.includes(t);
    }
    if (refino === "palavras") {
        return t.split(/\s+/).every((parte) => palavras.includes(parte));
    }
    return palavras.includes(t);
}

function CampoData({ label, valor, onChange }) {
    const [texto, setTexto] = useState(() => dataBr(valor));
    const nativo = useRef(null);
    useEffect(() => {
        setTexto(dataBr(valor));
    }, [valor]);
    return (
        <label>
            {label}
            <span className="osf-data">
                <input
                    value={texto}
                    inputMode="numeric"
                    placeholder="dd/mm/aaaa"
                    onChange={(e) => {
                        const proximo = e.target.value;
                        setTexto(proximo);
                        const iso = isoDeDataBr(proximo);
                        if (iso || !proximo.trim()) {
                            onChange(iso);
                        }
                    }}
                    onBlur={() => setTexto(dataBr(valor) || texto)}
                />
                <button type="button" aria-label={`Calendário ${label}`} onClick={() => nativo.current?.showPicker?.() || nativo.current?.click()}>
                    <CalendarDays size={15} />
                </button>
                <input
                    ref={nativo}
                    className="osf-data-nativo"
                    type="date"
                    value={isoDate(valor)}
                    onChange={(e) => onChange(e.target.value)}
                    tabIndex={-1}
                />
            </span>
        </label>
    );
}

export default function NovaOS({ id: idProp }) {
    const { hash } = useLocation();
    const id = idProp || (String(hash).match(/^#edit\/([^/?#]+)/)?.[1] ?? "");
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const fileRef = useRef(null);
    const clienteRef = useRef(null);
    const [form, setForm] = useState(() => osVazia());
    const [item, setItem] = useState(() => itemServicoVazio());
    const [clientes, setClientes] = useState([]);
    const [catalogo, setCatalogo] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [buscaCliente, setBuscaCliente] = useState("");
    const [mostraCliente, setMostraCliente] = useState(false);
    const [mostraItem, setMostraItem] = useState(false);
    const [linhaAberta, setLinhaAberta] = useState(true);
    const [buscaAvancada, setBuscaAvancada] = useState(false);
    const [termoAvancado, setTermoAvancado] = useState("");
    const [buscaFeita, setBuscaFeita] = useState(false);
    const [refino, setRefino] = useState("nao");
    const [refinoAberto, setRefinoAberto] = useState(false);
    const [itemEscolhido, setItemEscolhido] = useState(null);
    const [dadosCliente, setDadosCliente] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const [naoEncontrado, setNaoEncontrado] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erros, setErros] = useState([]);
    const [aviso, setAviso] = useState("");
    const [marcadorTexto, setMarcadorTexto] = useState("");
    const contatoAplicado = useRef(false);
    const [edicaoIdx, setEdicaoIdx] = useState(null);

    useEffect(() => {
        listarClientes().then(setClientes).catch(() => setClientes([]));
        listarCategoriasFinanceiras()
            .then((lista) => setCategorias(lista.filter((c) => c?.ativo !== false && c?.nome)))
            .catch(() => setCategorias([]));
        function atualizarCatalogo() {
            const servicos = listarServicosCadastro()
                .filter((s) => s.status !== "inativo" && !s.excluido)
                .map((s) => ({ ...s, origem: "servico", nome: s.descricao, sku: s.codigo }));
            listarProdutos()
                .then((api) => {
                    const mapa = new Map();
                    produtosLoja().forEach((p) => mapa.set(chaveCatalogo(p), p));
                    (api || []).forEach((p) => mapa.set(chaveCatalogo(p), { ...(mapa.get(chaveCatalogo(p)) || {}), ...p }));
                    setCatalogo([...servicos, ...mapa.values()]);
                })
                .catch(() => setCatalogo([...servicos, ...produtosLoja()]));
        }
        atualizarCatalogo();
        return ouvirPrecos(atualizarCatalogo);
    }, []);

    useEffect(() => {
        const clonarId = !id ? params.get("clonar") : null;
        if (!id) {
            if (clonarId) {
                let vivo = true;
                setCarregando(true);
                buscarOS(clonarId)
                    .then((os) => {
                        if (!vivo) {
                            return;
                        }
                        setForm({
                            ...osVazia(),
                            ...os,
                            id: null,
                            numero: "",
                            status: "EM_ABERTO",
                            setorAtual: "EM_ABERTO",
                            dataAbertura: osVazia().dataAbertura,
                            dataInicio: osVazia().dataInicio,
                            dataConclusao: "",
                            contasLancadas: false,
                            estoqueLancado: false,
                            nfsEmitida: false,
                            olistId: null,
                            origemVenda: false,
                            vendaTinyId: "",
                            pedidoVendaId: null,
                            pedidoNumero: ""
                        });
                        setBuscaCliente(os.cliente || "");
                        setMarcadorTexto(os.marcadores || "");
                        setAviso(`Cópia da OS ${os.numero || clonarId}. Revise e salve.`);
                    })
                    .catch(() => {
                        if (vivo) {
                            setForm(osVazia());
                            setAviso("Não foi possível carregar a OS para clonar.");
                        }
                    })
                    .finally(() => {
                        if (vivo) {
                            setCarregando(false);
                        }
                    });
                return () => {
                    vivo = false;
                };
            }
            let vivo = true;
            const base = osVazia();
            setCarregando(true);
            setForm(base);
            setBuscaCliente("");
            setMarcadorTexto("");
            setItem(itemServicoVazio());
            setLinhaAberta(true);
            setDadosCliente(false);
            setErros([]);
            setAviso("");
            setEdicaoIdx(null);
            const equipamento = params.get("equipamento") || sessionStorage.getItem("erp-os-equipamento") || "";
            const maquinaId = params.get("maquinaId") || sessionStorage.getItem("erp-os-maquina-id") || "";
            if (equipamento) {
                base.equipamento = equipamento;
                sessionStorage.removeItem("erp-os-equipamento");
            }
            if (maquinaId) {
                base.maquinaId = Number(maquinaId);
                sessionStorage.removeItem("erp-os-maquina-id");
            }
            listarOS()
                .then((lista) => {
                    if (!vivo) {
                        return;
                    }
                    const maior = lista.reduce((acc, os) => Math.max(acc, Number(os.numero) || 0), 0);
                    setForm({ ...base, numero: String(maior + 1) });
                })
                .catch(() => {
                    if (vivo) {
                        setForm(base);
                    }
                })
                .finally(() => {
                    if (vivo) {
                        setCarregando(false);
                    }
                });
            return () => {
                vivo = false;
            };
        }
        let vivo = true;
        setCarregando(true);
        buscarOS(id)
            .then((os) => {
                if (vivo) {
                    setForm(os);
                    setBuscaCliente(os.cliente || "");
                    setMarcadorTexto(os.marcadores || "");
                    setLinhaAberta(!(os.itens || []).length);
                }
            })
            .catch(() => {
                if (vivo) {
                    setNaoEncontrado(true);
                }
            })
            .finally(() => {
                if (vivo) {
                    setCarregando(false);
                }
            });
        return () => {
            vivo = false;
        };
    }, [id, params]);

    useEffect(() => {
        const contatoId = params.get("contato");
        if (!contatoId || id || contatoAplicado.current || !clientes.length) {
            return;
        }
        const contato = clientes.find((itemCli) => String(itemCli.id) === String(contatoId));
        if (!contato) {
            return;
        }
        contatoAplicado.current = true;
        escolherCliente(contato);
    }, [clientes, id, params]);

    useEffect(() => {
        if (form.contatoOs?.cpfCnpj || !clientes.length) {
            return;
        }
        const nome = String(form.cliente || "").trim().toLowerCase();
        const mesmoNome = nome
            ? clientes.filter((c) => String(c.nome || "").trim().toLowerCase() === nome)
            : [];
        const daLista = clientes.find((c) => form.clienteId && String(c.id) === String(form.clienteId))
            || clientes.find((c) => form.contatoOlistId && String(c.tinyId) === String(form.contatoOlistId))
            || (mesmoNome.length === 1 ? mesmoNome[0] : null);
        if (!daLista && !form.clienteId) {
            return;
        }
        let vivo = true;
        cadastroDoContato(daLista || { id: form.clienteId })
            .then((contato) => {
                if (vivo && contato) {
                    setForm((atual) => ({
                        ...atual,
                        clienteId: atual.clienteId || contato.id || daLista?.id || "",
                        contatoOs: contatoDoCadastro(contato)
                    }));
                }
            })
            .catch(() => {
                if (vivo && daLista) {
                    setForm((atual) => ({
                        ...atual,
                        clienteId: atual.clienteId || daLista.id || "",
                        contatoOs: contatoDoCadastro(daLista)
                    }));
                }
            });
        return () => {
            vivo = false;
        };
    }, [clientes, form.cliente, form.clienteId, form.contatoOlistId, form.contatoOs?.cpfCnpj]);

    const clientesFiltrados = useMemo(() => {
        const t = buscaCliente.trim().toLowerCase();
        const digitos = t.replace(/\D/g, "");
        return clientes.filter((c) => {
            if (!t) {
                return true;
            }
            const nome = String(c.nome || "").toLowerCase();
            const email = String(c.email || "").toLowerCase();
            const doc = String(c.cpfCnpj || "").replace(/\D/g, "");
            const iniciais = nome.split(/\s+/).some((parte) => parte.startsWith(t));
            return iniciais || email.includes(t) || (digitos && doc.includes(digitos));
        }).slice(0, 12);
    }, [clientes, buscaCliente]);

    const sugestoesItem = useMemo(() => {
        const termo = String(item.descricao || "").trim();
        if (termo.length < 2) {
            return [];
        }
        return catalogo.filter((p) => passaBuscaItem(p, termo, "nao")).slice(0, 12);
    }, [catalogo, item.descricao]);

    const resultadosAvancados = useMemo(() => {
        if (!buscaFeita) {
            return [];
        }
        return catalogo.filter((p) => passaBuscaItem(p, termoAvancado, refino)).slice(0, 80);
    }, [catalogo, termoAvancado, refino, buscaFeita]);

    const vendedores = useMemo(() => listarVendedoresCadastro().filter((v) => v.status !== "inativo" && !v.excluido), []);
    const tecnicos = useMemo(() => listarTecnicos().filter((t) => t.ativo !== false), []);
    const bruto = totalServicos(form.itens);
    const liquido = totalLiquido(form);
    const marcadores = String(form.marcadores || "").split(/[,;\t]+/).map((m) => m.trim()).filter(Boolean);

    useEffect(() => {
        if (!String(form.comissaoPct || "").trim()) {
            return;
        }
        const percentual = Number(String(form.comissaoPct).replace(",", ".")) || 0;
        const valor = ((liquido * percentual) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        setForm((atual) => (atual.valorComissao === valor ? atual : { ...atual, valorComissao: valor }));
    }, [liquido, form.comissaoPct]);

    function setCampo(chave, valor) {
        setForm((atual) => ({ ...atual, [chave]: valor }));
    }

    function setContato(chave, valor) {
        setForm((atual) => ({ ...atual, contatoOs: { ...contatoOsVazio(), ...atual.contatoOs, [chave]: valor } }));
    }

    function setPagamento(chave, valor) {
        setForm((atual) => ({ ...atual, pagamentoOs: { ...pagamentoOsVazio(), ...atual.pagamentoOs, [chave]: valor } }));
    }

    async function escolherCliente(c) {
        const origem = await cadastroDoContato(c) || c;
        const contato = contatoDoCadastro(origem);
        setForm((atual) => ({
            ...atual,
            clienteId: origem.id || c.id,
            cliente: origem.nome || c.nome,
            fantasia: origem.fantasia || c.fantasia || "",
            telefone: contato.celular || contato.telefone || "",
            listaPreco: origem.listaPreco || c.listaPreco || atual.listaPreco || "Padrão",
            vendedor: origem.vendedor || c.vendedor || atual.vendedor,
            contatoOs: contato
        }));
        setBuscaCliente(origem.nome || c.nome);
        setMostraCliente(false);
        setErros([]);
    }

    function linhaDeCatalogo(p) {
        return {
            produtoId: p.origem === "servico" ? null : (p.id || null),
            descricao: nomeItem(p),
            codigo: codigoItem(p),
            tipo: p.origem === "servico" || /servi/i.test(p.grupo || p.categoria || "") ? "servico" : "peca",
            quantidade: "1",
            preco: String(precoPelaLista(p, form.listaPreco) || p.preco || 0),
            desconto: "0",
            orcar: false,
            ok: false
        };
    }

    function escolherProduto(p) {
        setItem(linhaDeCatalogo(p));
        setMostraItem(false);
        setBuscaAvancada(false);
        setLinhaAberta(true);
    }

    function salvarItem() {
        if (!String(item.descricao || "").trim()) {
            setAviso("Informe a descrição do serviço.");
            return false;
        }
        const linha = {
            ...item,
            quantidade: item.quantidade || "1",
            preco: item.preco || "0",
            desconto: item.desconto || "0"
        };
        setForm((atual) => {
            const itens = [...(atual.itens || [])];
            if (edicaoIdx != null) {
                itens[edicaoIdx] = linha;
            } else {
                itens.push(linha);
            }
            return { ...atual, itens };
        });
        setEdicaoIdx(null);
        setItem(itemServicoVazio());
        setLinhaAberta(false);
        setMostraItem(false);
        setAviso("");
        return true;
    }

    function adicionarServico() {
        if (linhaAberta && String(item.descricao || "").trim()) {
            salvarItem();
        }
        setLinhaAberta(true);
        setItem(itemServicoVazio());
    }

    function editarItem(idx) {
        const linha = form.itens[idx];
        setEdicaoIdx(idx);
        setItem({ ...itemServicoVazio(), ...linha });
        setLinhaAberta(true);
    }

    function removerItem(idx) {
        setForm((atual) => ({ ...atual, itens: atual.itens.filter((_, i) => i !== idx) }));
        if (edicaoIdx === idx) {
            setEdicaoIdx(null);
            setItem(itemServicoVazio());
        }
    }

    function cancelarLinha() {
        setEdicaoIdx(null);
        setItem(itemServicoVazio());
        setMostraItem(false);
        if ((form.itens || []).length) {
            setLinhaAberta(false);
        }
    }

    function recalcularPrecos() {
        setForm((atual) => ({
            ...atual,
            itens: (atual.itens || []).map((linha) => {
                const achado = catalogo.find((p) => (
                    (linha.produtoId && String(p.id) === String(linha.produtoId))
                    || (linha.codigo && codigoItem(p) === linha.codigo)
                ));
                if (!achado) {
                    return linha;
                }
                return { ...linha, preco: String(precoPelaLista(achado, atual.listaPreco) || achado.preco || linha.preco) };
            })
        }));
        if (item.codigo || item.produtoId) {
            const achado = catalogo.find((p) => (
                (item.produtoId && String(p.id) === String(item.produtoId))
                || (item.codigo && codigoItem(p) === item.codigo)
            ));
            if (achado) {
                setItem((atual) => ({ ...atual, preco: String(precoPelaLista(achado, form.listaPreco) || achado.preco || atual.preco) }));
            }
        }
        setAviso("Preços recalculados conforme a lista de preços.");
    }

    function aplicarForma(forma) {
        const hoje = isoDate(new Date());
        setForm((atual) => {
            const pagamento = { ...pagamentoOsVazio(), ...atual.pagamentoOs };
            if ((forma === "Pix" || forma === "Link de pagamento") && !pagamento.vencimento) {
                pagamento.vencimento = hoje;
            }
            if ((forma === "Cartão de crédito" || forma === "Cartão de débito") && !pagamento.bandeira) {
                pagamento.bandeira = "Visa";
            }
            return { ...atual, formaPagamento: forma, pagamentoOs: pagamento, condicao: pagamento.condicao || atual.condicao };
        });
    }

    function atualizarComissao(pct) {
        const percentual = Number(String(pct || "0").replace(",", ".")) || 0;
        const valor = (liquido * percentual) / 100;
        setForm((atual) => ({
            ...atual,
            comissaoPct: pct,
            valorComissao: valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        }));
    }

    async function consultarCep() {
        try {
            const dados = await buscarCep(form.contatoOs?.cep);
            if (!dados) {
                setAviso("CEP não encontrado.");
                return;
            }
            setForm((atual) => ({
                ...atual,
                contatoOs: {
                    ...contatoOsVazio(),
                    ...atual.contatoOs,
                    cep: cepOs(dados.cep),
                    endereco: dados.endereco || atual.contatoOs?.endereco || "",
                    bairro: dados.bairro || atual.contatoOs?.bairro || "",
                    cidade: dados.municipio || atual.contatoOs?.cidade || "",
                    uf: dados.uf || atual.contatoOs?.uf || "",
                    complemento: atual.contatoOs?.complemento || dados.complemento || ""
                }
            }));
            setAviso("");
        } catch {
            setAviso("Não foi possível consultar o CEP.");
        }
    }

    function gravarMarcadores(texto) {
        setMarcadorTexto(texto);
        const partes = texto.split(/[,;\t]+/).map((m) => m.trim()).filter(Boolean);
        setCampo("marcadores", partes.join(", "));
    }

    async function anexar(arquivo) {
        if (!arquivo) {
            return;
        }
        if (arquivo.size > MAX_ANEXO) {
            setAviso("O tamanho do arquivo não deve ultrapassar 2 MB.");
            return;
        }
        const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(arquivo);
        });
        setForm((atual) => ({
            ...atual,
            anexos: [...(atual.anexos || []), { nome: arquivo.name, dataUrl }]
        }));
        if (fileRef.current) {
            fileRef.current.value = "";
        }
    }

    async function ativarCliente() {
        if (!form.clienteId) {
            return;
        }
        try {
            const atual = await buscarCliente(form.clienteId);
            const salvo = await atualizarCliente(form.clienteId, { ...atual, ativo: true });
            setClientes((lista) => lista.map((c) => (String(c.id) === String(form.clienteId) ? { ...c, ...salvo, ativo: true } : c)));
            setErros([]);
            setAviso("Cliente ativado.");
        } catch {
            setAviso("Não foi possível ativar o cliente.");
        }
    }

    async function salvar() {
        const pendencias = [];
        if (!String(buscaCliente || form.cliente || "").trim()) {
            pendencias.push("O cliente não foi preenchido");
        } else {
            const escolhido = clientes.find((c) => String(c.id) === String(form.clienteId));
            if (escolhido && escolhido.ativo === false) {
                pendencias.push(`O cliente ${escolhido.nome} é um cliente inativo. Clique aqui para ativá-lo ou selecione outro cliente.`);
            }
        }
        if (pendencias.length) {
            setErros(pendencias);
            document.querySelector(".shell-content")?.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }
        setErros([]);
        setSalvando(true);
        try {
            const itens = [...(form.itens || [])];
            if (linhaAberta && String(item.descricao || "").trim()) {
                const linha = { ...item, quantidade: item.quantidade || "1", preco: item.preco || "0", desconto: item.desconto || "0" };
                if (edicaoIdx != null) {
                    itens[edicaoIdx] = linha;
                } else {
                    itens.push(linha);
                }
            }
            const payload = {
                ...form,
                cliente: String(buscaCliente || form.cliente).trim(),
                telefone: form.contatoOs?.celular || form.contatoOs?.telefone || form.telefone,
                itens,
                valor: totalLiquido({ ...form, itens }),
                condicao: form.pagamentoOs?.condicao || form.condicao || "",
                marcadores: marcadores.join(", ")
            };
            if (id) {
                await atualizarOS(id, payload);
            } else {
                await salvarOS(payload);
            }
            navigate(ROTAS.ORDEM_SERVICO);
        } catch (erro) {
            console.error(erro);
            setErros(["Não foi possível salvar a ordem de serviço. Confira se a API está no ar."]);
        } finally {
            setSalvando(false);
        }
    }

    if (naoEncontrado) {
        return (
            <div className="os-form-page">
                <p>Ordem de serviço não encontrada.</p>
                <Link to={ROTAS.ORDEM_SERVICO}>voltar</Link>
            </div>
        );
    }

    if (carregando) {
        return (
            <div className="os-form-page">
                <p className="osf-carregando">Carregando ordem de serviço...</p>
            </div>
        );
    }

    const contato = { ...contatoOsVazio(), ...form.contatoOs };
    const pagamento = { ...pagamentoOsVazio(), ...form.pagamentoOs };
    const forma = form.formaPagamento || "";
    const mostraMeio = forma === "Pix" || forma === "Boleto";
    const mostraConta = forma === "Pix" || forma === "Boleto" || forma === "Depósito";
    const mostraGateway = forma === "Cartão de crédito" || forma === "Cartão de débito";
    const mostraBandeira = mostraGateway;
    const mostraVencimento = forma === "Pix" || forma === "Link de pagamento";
    const mostraCategoria = Boolean(forma) && forma !== "Vale-troca";
    const mostraCondicao = ["Cartão de crédito", "Boleto", "Crediário", "Cheque", "Múltiplas"].includes(forma);
    const mostraParcelasCartao = forma === "Link de pagamento";
    const clienteInvalido = erros.includes("O cliente não foi preenchido");

    return (
        <div className="os-form-page">
            <div className="osf-topo">
                <button type="button" className="osf-voltar" onClick={() => navigate(ROTAS.ORDEM_SERVICO)}>
                    <ChevronLeft size={16} /> voltar
                </button>
                <nav className="osf-crumb" aria-label="Trilha">
                    <Link to={ROTAS.INDICE}>início</Link>
                    <span>»</span>
                    <Link to={ROTAS.PAINEL_PRODUCAO}>serviços</Link>
                    <span>»</span>
                    <Link to={ROTAS.ORDEM_SERVICO}>ordens de serviço</Link>
                </nav>
            </div>

            <header className="osf-head">
                <h1>Ordem de Serviço</h1>
                {id ? (
                    <div className="osf-head-meta">
                        {form.contasLancadas ? (
                            <em className="is-on" title={form.contasLancadasVenda ? "Contas lançadas pela venda" : "Contas lançadas"}>C</em>
                        ) : null}
                        {chaveOrigemVenda(form) ? (
                            <Link
                                className="os-origem-venda"
                                to={`${ROTAS.PEDIDO_VENDA}#edit/${encodeURIComponent(chaveOrigemVenda(form))}`}
                                title="Origem Venda"
                            >
                                V
                            </Link>
                        ) : form.origemVenda ? (
                            <em className="is-v is-on" title="Origem Venda">V</em>
                        ) : null}
                        <span className="osf-situacao">
                            <i style={{ background: situacaoMeta(form.status).cor }} />
                            {situacaoMeta(form.status).label}
                        </span>
                    </div>
                ) : null}
            </header>

            {erros.length ? (
                <div className="osf-falha" role="alert">
                    <strong>Não foi possível salvar a Ordem de Serviço</strong>
                    <p>Verifique os campos destacados.</p>
                    <ul>
                        {erros.map((erro) => (
                            <li key={erro}>
                                {erro.includes("cliente inativo") ? (
                                    <>
                                        {erro.split("Clique aqui")[0]}
                                        <button type="button" className="osf-link" onClick={ativarCliente}>Clique aqui</button>
                                        {erro.split("Clique aqui")[1]}
                                    </>
                                ) : erro}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            {aviso ? <p className="osf-nota">{aviso}</p> : null}

            <section className="osf-bloco">
                <label className="osf-numero">
                    Número
                    <input value={form.numero || ""} readOnly />
                </label>
                <div className="osf-cliente-linha">
                    <label className={`osf-lookup${clienteInvalido ? " is-invalido" : ""}`} ref={clienteRef}>
                        Cliente
                        <span>
                            <input
                                value={buscaCliente}
                                placeholder="Pesquise pelas iniciais do nome do cliente, pelo cpf/cnpj ou pelo e-mail"
                                onFocus={() => setMostraCliente(true)}
                                onChange={(e) => {
                                    setBuscaCliente(e.target.value);
                                    setCampo("cliente", e.target.value);
                                    setMostraCliente(true);
                                    if (e.target.value.trim()) {
                                        setErros((atuais) => atuais.filter((erro) => erro !== "O cliente não foi preenchido"));
                                    }
                                }}
                            />
                            <button type="button" aria-label="Pesquisar cliente" onClick={() => { setMostraCliente(true); clienteRef.current?.querySelector("input")?.focus(); }}>
                                <Search size={15} />
                            </button>
                        </span>
                        {mostraCliente ? (
                            <ul className="osf-sugestao">
                                {clientesFiltrados.length ? clientesFiltrados.map((c) => (
                                    <li key={c.id}>
                                        <button type="button" onClick={() => escolherCliente(c)}>
                                            <strong>{c.nome}</strong>
                                            <small>{c.cpfCnpj || c.email || c.telefone}</small>
                                        </button>
                                    </li>
                                )) : <li className="osf-vazio-sug">Nenhum cliente encontrado.</li>}
                            </ul>
                        ) : null}
                    </label>
                    <label className="osf-lista">
                        Lista de preço
                        <span>
                            <select value={form.listaPreco || "Padrão"} onChange={(e) => setCampo("listaPreco", e.target.value)}>
                                <option>Padrão</option>
                            </select>
                            <button type="button" title="Recalcular preços conforme lista de preços" onClick={recalcularPrecos}>
                                <RefreshCw size={15} />
                            </button>
                        </span>
                    </label>
                </div>
                <button type="button" className="osf-link" onClick={() => setDadosCliente((v) => !v)}>dados do cliente</button>

                {dadosCliente ? (
                    <div className="osf-dados-cliente">
                        <div className="osf-grid-4">
                            <label>
                                Tipo de Pessoa
                                <select value={contato.tipoPessoa} onChange={(e) => setContato("tipoPessoa", e.target.value)}>
                                    {TIPOS_PESSOA_OS.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                                </select>
                            </label>
                            <label>
                                {contato.tipoPessoa === "J" ? "CNPJ" : "CPF"}
                                <input
                                    value={contato.cpfCnpj}
                                    onChange={(e) => setContato("cpfCnpj", documentoCliente(e.target.value, contato.tipoPessoa))}
                                />
                            </label>
                            <label>
                                Contribuinte
                                <select value={contato.contribuinte} onChange={(e) => setContato("contribuinte", e.target.value)}>
                                    {CONTRIBUINTES_OS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                                </select>
                            </label>
                            <label>
                                Inscrição Estadual
                                <input value={contato.ie} onChange={(e) => setContato("ie", e.target.value)} />
                            </label>
                        </div>
                        <div className="osf-grid-4">
                            <label>
                                RG
                                <input value={contato.rg} onChange={(e) => setContato("rg", e.target.value)} />
                            </label>
                            <CampoData label="Data Nascimento" valor={contato.nascimento} onChange={(iso) => setContato("nascimento", iso)} />
                        </div>
                        <div className="osf-grid-cep">
                            <label>
                                CEP
                                <span className="osf-com-icone">
                                    <input value={cepOs(contato.cep)} onChange={(e) => setContato("cep", cepOs(e.target.value))} />
                                    <button type="button" title="Buscar dados do CEP" onClick={consultarCep}><Search size={14} /></button>
                                </span>
                            </label>
                            <label>
                                Cidade
                                <input value={contato.cidade} onChange={(e) => setContato("cidade", e.target.value)} />
                            </label>
                            <label>
                                UF
                                <select value={contato.uf} onChange={(e) => setContato("uf", e.target.value)}>
                                    <option value="">Selecione</option>
                                    {UFS_OS.map((uf) => <option key={uf}>{uf}</option>)}
                                </select>
                            </label>
                        </div>
                        <label>
                            Endereço
                            <input value={contato.endereco} onChange={(e) => setContato("endereco", e.target.value)} />
                        </label>
                        <div className="osf-grid-3">
                            <label>
                                Bairro
                                <input value={contato.bairro} onChange={(e) => setContato("bairro", e.target.value)} />
                            </label>
                            <label>
                                Número
                                <input value={contato.numero} onChange={(e) => setContato("numero", e.target.value)} />
                            </label>
                            <label>
                                Complemento
                                <input value={contato.complemento} onChange={(e) => setContato("complemento", e.target.value)} />
                            </label>
                        </div>
                        <div className="osf-grid-3">
                            <label>
                                Telefone
                                <input value={contato.telefone} onChange={(e) => setContato("telefone", e.target.value)} />
                            </label>
                            <label>
                                Celular
                                <input value={contato.celular} onChange={(e) => setContato("celular", e.target.value)} />
                            </label>
                            <label>
                                Email
                                <input value={contato.email} onChange={(e) => setContato("email", e.target.value)} />
                            </label>
                        </div>
                    </div>
                ) : null}

                <label>
                    Descrição do serviço
                    <textarea rows={3} value={form.descricao} onChange={(e) => setCampo("descricao", e.target.value)} />
                </label>
                <label>
                    Considerações finais
                    <textarea rows={3} value={form.consideracoes} onChange={(e) => setCampo("consideracoes", e.target.value)} />
                </label>
                <label className="osf-check">
                    <input
                        type="checkbox"
                        checked={Boolean(form.municipioDiferente)}
                        onChange={(e) => setCampo("municipioDiferente", e.target.checked)}
                    />
                    Informar município de prestação do serviço diferente do tomador/prestador
                </label>
                {form.municipioDiferente ? (
                    <label className="osf-local">
                        Local da prestação do serviço
                        <input value={form.localPrestacao || ""} onChange={(e) => setCampo("localPrestacao", e.target.value)} />
                    </label>
                ) : null}
            </section>

            <section className="osf-bloco">
                <h2>Serviços</h2>
                <div className="osf-tabela-wrap">
                    <table className="osf-tabela">
                        <thead>
                            <tr>
                                <th>Descrição</th>
                                <th>Cód</th>
                                <th>Quantidade</th>
                                <th>Preço</th>
                                <th>Desconto %</th>
                                <th>Valor total</th>
                                <th>Orçar</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(form.itens || []).map((linha, idx) => (
                                edicaoIdx === idx && linhaAberta ? null : (
                                    <tr key={`${linha.codigo}-${idx}`}>
                                        <td>{linha.descricao}</td>
                                        <td>{linha.codigo}</td>
                                        <td>{numeroBr(linha.quantidade, 4)}</td>
                                        <td>{numeroBr(linha.preco, 5)}</td>
                                        <td>{numeroBr(linha.desconto, 5)}</td>
                                        <td>{moeda(totalItem(linha))}</td>
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={Boolean(linha.orcar)}
                                                onChange={(e) => setForm((atual) => ({
                                                    ...atual,
                                                    itens: atual.itens.map((itemLinha, i) => i === idx ? { ...itemLinha, orcar: e.target.checked } : itemLinha)
                                                }))}
                                            />
                                        </td>
                                        <td className="osf-acoes-linha">
                                            <button type="button" className="osf-link" onClick={() => editarItem(idx)}>editar</button>
                                            <button type="button" className="osf-icone" aria-label="Excluir serviço" onClick={() => removerItem(idx)}>
                                                <Trash2 size={14} />
                                            </button>
                                        </td>
                                    </tr>
                                )
                            ))}
                            {linhaAberta ? (
                                <tr className="osf-linha-nova">
                                    <td className="osf-lookup">
                                        <input
                                            placeholder="Pesquise por descrição ou código"
                                            value={item.descricao}
                                            onFocus={() => setMostraItem(true)}
                                            onChange={(e) => {
                                                setItem((a) => ({ ...a, descricao: e.target.value }));
                                                setMostraItem(true);
                                            }}
                                        />
                                        {mostraItem && sugestoesItem.length ? (
                                            <ul className="osf-sugestao">
                                                {sugestoesItem.map((p) => (
                                                    <li key={chaveCatalogo(p)}>
                                                        <button type="button" onClick={() => escolherProduto(p)}>
                                                            <strong>{nomeItem(p)}</strong>
                                                            <small>{codigoItem(p) || "sem código"} · R$ {moeda(precoPelaLista(p, form.listaPreco) || p.preco)}</small>
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : null}
                                    </td>
                                    <td><input value={item.codigo} onChange={(e) => setItem((a) => ({ ...a, codigo: e.target.value }))} /></td>
                                    <td><input value={item.quantidade} onChange={(e) => setItem((a) => ({ ...a, quantidade: e.target.value }))} /></td>
                                    <td><input value={item.preco} onChange={(e) => setItem((a) => ({ ...a, preco: e.target.value }))} /></td>
                                    <td><input value={item.desconto} onChange={(e) => setItem((a) => ({ ...a, desconto: e.target.value }))} /></td>
                                    <td><input value={item.descricao ? moeda(totalItem(item)) : ""} disabled /></td>
                                    <td><input type="checkbox" checked={Boolean(item.orcar)} onChange={(e) => setItem((a) => ({ ...a, orcar: e.target.checked }))} /></td>
                                    <td className="osf-acoes-linha">
                                        <button type="button" className="osf-link" onClick={salvarItem}>salvar</button>
                                        <button type="button" className="osf-icone" aria-label="Cancelar linha" onClick={cancelarLinha}><Ban size={14} /></button>
                                    </td>
                                </tr>
                            ) : null}
                        </tbody>
                    </table>
                </div>
                <div className="osf-links-item">
                    <button type="button" className="osf-link" onClick={adicionarServico}><Plus size={14} /> adicionar serviço</button>
                    <button type="button" className="osf-link" onClick={() => { setBuscaAvancada(true); setBuscaFeita(false); setItemEscolhido(null); setTermoAvancado(""); }}>
                        <Search size={14} /> busca avançada de itens
                    </button>
                </div>
            </section>

            <section className="osf-bloco">
                <h2>Detalhes da ordem de serviço</h2>
                <div className="osf-grid-4">
                    <CampoData label="Data de início" valor={form.dataInicio || form.dataAbertura} onChange={(iso) => setForm((atual) => ({ ...atual, dataInicio: iso, dataAbertura: iso || atual.dataAbertura }))} />
                    <CampoData label="Data prevista" valor={form.dataPrevisao} onChange={(iso) => setCampo("dataPrevisao", iso)} />
                    <label>
                        Hora
                        <input value={form.hora || ""} onChange={(e) => setCampo("hora", e.target.value)} />
                    </label>
                    <CampoData label="Data de conclusão" valor={form.dataConclusao} onChange={(iso) => setCampo("dataConclusao", iso)} />
                </div>
                <div className="osf-grid-totais">
                    <label>
                        Total serviços
                        <span className="osf-total"><em>R$</em><input value={moeda(bruto)} disabled /></span>
                    </label>
                    <label>
                        Desconto
                        <input
                            value={form.desconto}
                            onChange={(e) => setForm((atual) => ({ ...atual, desconto: e.target.value, descontoAutomatico: false }))}
                        />
                        <small>(Ex: 3,00 ou 10%)</small>
                    </label>
                </div>
                <label>
                    Observações do serviço
                    <textarea rows={4} value={form.observacoes} onChange={(e) => setCampo("observacoes", e.target.value)} />
                </label>
                <label>
                    Observações internas
                    <textarea rows={3} value={form.observacoesInternas} onChange={(e) => setCampo("observacoesInternas", e.target.value)} />
                </label>
                <div className="osf-acoes">
                    <button type="button" className="osf-salvar" disabled={salvando} onClick={salvar}>salvar</button>
                    <button type="button" className="osf-cancelar" onClick={() => navigate(ROTAS.ORDEM_SERVICO)}>cancelar</button>
                </div>
                <div className="osf-grid-comissao">
                    <label>
                        Vendedor
                        <input list="osf-vendedores" value={form.vendedor} onChange={(e) => setCampo("vendedor", e.target.value)} />
                        <datalist id="osf-vendedores">
                            {vendedores.map((v) => <option key={v.id} value={v.nome} />)}
                        </datalist>
                    </label>
                    <label>
                        Comissão %
                        <input value={form.comissaoPct} onChange={(e) => atualizarComissao(e.target.value)} />
                    </label>
                    <label>
                        Valor comissão
                        <input value={form.valorComissao} onChange={(e) => setCampo("valorComissao", e.target.value)} />
                    </label>
                </div>
                <label className="osf-tecnico">
                    Técnico
                    <input list="osf-tecnicos" value={form.tecnicoNome || (form.tecnicos || []).map((t) => t.nome).join(", ")} onChange={(e) => {
                        const nome = e.target.value;
                        const achado = tecnicos.find((t) => t.nome === nome);
                        setForm((atual) => ({
                            ...atual,
                            tecnicoNome: nome,
                            tecnicos: achado ? [{ id: achado.id, nome: achado.nome, pct: achado.comissaoPct || 1 }] : (nome ? [{ id: nome, nome, pct: 1 }] : [])
                        }));
                    }} />
                    <datalist id="osf-tecnicos">
                        {tecnicos.map((t) => <option key={t.id} value={t.nome} />)}
                    </datalist>
                </label>
                <label className="osf-check">
                    <input type="checkbox" checked={Boolean(form.orcar)} onChange={(e) => setCampo("orcar", e.target.checked)} />
                    Orçar
                </label>
            </section>

            <section className="osf-bloco">
                <h2>Pagamento</h2>
                <div className="osf-grid-pag">
                    <label>
                        Forma de recebimento
                        <select value={forma} onChange={(e) => aplicarForma(e.target.value)}>
                            <option value="">Selecione</option>
                            {FORMAS_RECEBIMENTO_OS.map((f) => (
                                <option key={f.nome} value={f.nome} disabled={Boolean(f.desabilitada)}>{f.nome}</option>
                            ))}
                        </select>
                    </label>
                    {mostraMeio ? (
                        <label>
                            Meio
                            <select value={pagamento.meio} onChange={(e) => setPagamento("meio", e.target.value)}>
                                <option>Banco</option>
                                <option>Gateway</option>
                            </select>
                        </label>
                    ) : null}
                    {mostraGateway ? (
                        <label>
                            Gateway
                            <select value={pagamento.gateway} onChange={(e) => setPagamento("gateway", e.target.value)}>
                                <option value="">Selecione</option>
                                {pagamento.gateway ? <option value={pagamento.gateway}>{pagamento.gateway}</option> : null}
                            </select>
                        </label>
                    ) : null}
                    {mostraBandeira ? (
                        <label>
                            Bandeira
                            <select value={pagamento.bandeira} onChange={(e) => setPagamento("bandeira", e.target.value)}>
                                <option value="">Selecione</option>
                                {BANDEIRAS_OS.map((b) => <option key={b}>{b}</option>)}
                            </select>
                        </label>
                    ) : null}
                    {mostraConta ? (
                        <label>
                            Conta bancária
                            <select value={pagamento.conta} onChange={(e) => setPagamento("conta", e.target.value)}>
                                <option value="">Não definida</option>
                                {pagamento.conta ? <option value={pagamento.conta}>{pagamento.conta}</option> : null}
                            </select>
                        </label>
                    ) : null}
                    {mostraParcelasCartao ? (
                        <label>
                            Condição de pagamento de cartão
                            <select value={pagamento.parcelasCartao} onChange={(e) => setPagamento("parcelasCartao", e.target.value)}>
                                {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}x</option>)}
                            </select>
                        </label>
                    ) : null}
                    {mostraVencimento ? (
                        <CampoData label="Vencimento" valor={pagamento.vencimento} onChange={(iso) => setPagamento("vencimento", iso)} />
                    ) : null}
                    {mostraCategoria ? (
                        <label>
                            Categoria
                            <select value={form.categoria} onChange={(e) => setCampo("categoria", e.target.value)}>
                                <option value="">Selecione</option>
                                {form.categoria && !categorias.some((c) => c.nome === form.categoria) ? <option value={form.categoria}>{form.categoria}</option> : null}
                                {categorias.map((c) => <option key={c.id || c.nome} value={c.nome}>{c.nome}</option>)}
                            </select>
                        </label>
                    ) : null}
                    {mostraCondicao ? (
                        <label>
                            Condição de pagamento
                            <input
                                value={pagamento.condicao || form.condicao || ""}
                                onChange={(e) => {
                                    setPagamento("condicao", e.target.value);
                                    setCampo("condicao", e.target.value);
                                }}
                            />
                        </label>
                    ) : null}
                </div>
                {mostraParcelasCartao ? (
                    <div className="osf-checks-link">
                        <label className="osf-check">
                            <input type="checkbox" checked={pagamento.permiteBoletoPix !== false} onChange={(e) => setPagamento("permiteBoletoPix", e.target.checked)} />
                            Permitir pagamento com Boleto e Pix
                        </label>
                        <small>Pix e Boleto apenas com pagamento integral, sem parcelamento.</small>
                        <label className="osf-check">
                            <input type="checkbox" checked={pagamento.enviarNotificacoes !== false} onChange={(e) => setPagamento("enviarNotificacoes", e.target.checked)} />
                            Enviar notificações de cobrança <em>beta</em>
                        </label>
                        <small>Serão enviadas notificações no momento da emissão e lembretes de vencimento da cobrança</small>
                    </div>
                ) : null}
            </section>

            <section className="osf-bloco">
                <h2>Dados adicionais</h2>
                <h3>Dados adicionais</h3>
                <label>
                    Campos adicionais para ordens
                    <input value={form.dadosAdicionais} onChange={(e) => setCampo("dadosAdicionais", e.target.value)} />
                </label>
            </section>

            <section className="osf-bloco">
                <h2>Anexos</h2>
                <div className="osf-anexos">
                    {(form.anexos || []).map((a, idx) => (
                        <figure key={`${a.nome}-${idx}`}>
                            {imagemAnexo(a) ? <img src={a.dataUrl} alt={a.nome} /> : <span>{a.nome}</span>}
                            <button type="button" aria-label={`Remover ${a.nome}`} onClick={() => setForm((atual) => ({ ...atual, anexos: atual.anexos.filter((_, i) => i !== idx) }))}>
                                <Trash2 size={14} />
                            </button>
                        </figure>
                    ))}
                </div>
                <button type="button" className="osf-link" onClick={() => fileRef.current?.click()}>
                    <Paperclip size={14} /> procurar arquivo
                </button>
                <p className="osf-ajuda">O tamanho do arquivo não deve ultrapassar 2 MB</p>
                <input ref={fileRef} type="file" hidden onChange={(e) => anexar(e.target.files?.[0])} />
            </section>

            <section className="osf-bloco">
                <label>
                    Marcadores
                    <input
                        value={marcadorTexto}
                        onChange={(e) => gravarMarcadores(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Tab" && marcadorTexto.trim()) {
                                e.preventDefault();
                                gravarMarcadores(`${marcadorTexto.replace(/[,\t]+$/, "")}, `);
                            }
                        }}
                    />
                </label>
                {marcadores.length ? (
                    <div className="osf-marcadores">
                        {marcadores.map((m) => <span key={m}>{m}</span>)}
                    </div>
                ) : null}
                <p className="osf-ajuda">Separados por vírgula ou tab</p>
            </section>

            {buscaAvancada ? (
                <div className="osf-modal-bg" onClick={() => setBuscaAvancada(false)}>
                    <aside className="osf-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-labelledby="osf-modal-titulo">
                        <header>
                            <h2 id="osf-modal-titulo">Busca avançada de serviços</h2>
                            <button type="button" onClick={() => setBuscaAvancada(false)}>fechar <X size={16} /></button>
                        </header>
                        <div className="osf-modal-busca">
                            <input
                                autoFocus
                                value={termoAvancado}
                                placeholder="Pesquise por nome, código (SKU) ou GTIN/EAN"
                                onChange={(e) => setTermoAvancado(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        setBuscaFeita(true);
                                        setItemEscolhido(null);
                                    }
                                }}
                            />
                            <button type="button" aria-label="Pesquisar" onClick={() => { setBuscaFeita(true); setItemEscolhido(null); }}>
                                <Search size={15} />
                            </button>
                            <div className="osf-refino">
                                <button type="button" aria-label="Refinar busca" onClick={() => setRefinoAberto((v) => !v)}>
                                    <SlidersHorizontal size={15} />
                                </button>
                                {refinoAberto ? (
                                    <ul>
                                        <li className="osf-refino-titulo">Refinar busca</li>
                                        {REFINOS.map((r) => (
                                            <li key={r.id}>
                                                <button
                                                    type="button"
                                                    className={refino === r.id ? "is-on" : ""}
                                                    onClick={() => { setRefino(r.id); setRefinoAberto(false); if (termoAvancado.trim()) setBuscaFeita(true); }}
                                                >
                                                    {r.nome}
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                ) : null}
                            </div>
                        </div>
                        <div className="osf-modal-corpo">
                            {buscaFeita && resultadosAvancados.length === 0 ? (
                                <div className="osf-modal-vazio">
                                    <div>
                                        <h3>Sua pesquisa não retornou resultados.</h3>
                                        <p>Tente utilizar outras opções de pesquisa.</p>
                                        <button type="button" onClick={() => { setTermoAvancado(""); setBuscaFeita(false); setItemEscolhido(null); }}>limpar pesquisa</button>
                                    </div>
                                    <GatoPlug lupa />
                                </div>
                            ) : null}
                            {resultadosAvancados.length ? (
                                <ul className="osf-modal-lista">
                                    {resultadosAvancados.map((p) => (
                                        <li key={chaveCatalogo(p)}>
                                            <button
                                                type="button"
                                                className={itemEscolhido && chaveCatalogo(itemEscolhido) === chaveCatalogo(p) ? "is-on" : ""}
                                                onClick={() => setItemEscolhido(p)}
                                            >
                                                <strong>{nomeItem(p)}</strong>
                                                <small>{codigoItem(p) || "sem código"} · {p.gtin || p.codigoBarras || "sem GTIN"} · R$ {moeda(precoPelaLista(p, form.listaPreco) || p.preco)}</small>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </div>
                        <footer>
                            <button
                                type="button"
                                className="osf-salvar"
                                disabled={!itemEscolhido}
                                onClick={() => itemEscolhido && escolherProduto(itemEscolhido)}
                            >
                                adicionar item
                            </button>
                            <button type="button" className="osf-cancelar" onClick={() => setBuscaAvancada(false)}>fechar</button>
                        </footer>
                    </aside>
                </div>
            ) : null}
        </div>
    );
}
