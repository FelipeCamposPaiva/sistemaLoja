import api, { resource } from "./api";
import { contatoVazio, DIA_PAGAMENTO_UTIL, ehPessoaFisica, normalizarTipoPessoa } from "../constants/contatos";
import { normalizarRegime } from "../constants/naturezasOperacao";
import { capitalizarNome, formatarLimite } from "../constants/mascarasContato";

const clientes = resource("/clientes");
const contatos = resource("/contatos");

function separarEnderecoLegado(contato) {
    if (contato.numero || contato.bairro || contato.complemento) {
        return contato;
    }
    const bruto = String(contato.endereco || "").trim();
    const soNumero = bruto.match(/^n[ºo°]\s*([^,]+?)(?:,\s*(.*))?$/i);
    if (soNumero) {
        const resto = String(soNumero[2] || "").split(",").map((item) => item.trim()).filter(Boolean);
        return {
            ...contato,
            endereco: "",
            numero: soNumero[1].trim(),
            complemento: resto.length > 1 ? resto.slice(0, -1).join(", ") : "",
            bairro: resto.length ? resto[resto.length - 1] : ""
        };
    }
    const partes = bruto.match(/^(.*?),\s*n[ºo°]\s*([^,]+?)(?:,\s*(.*))?$/i);
    if (!partes) {
        return contato;
    }
    const resto = String(partes[3] || "").split(",").map((item) => item.trim()).filter(Boolean);
    return {
        ...contato,
        endereco: partes[1].trim(),
        numero: partes[2].trim(),
        complemento: resto.length > 1 ? resto.slice(0, -1).join(", ") : "",
        bairro: resto.length ? resto[resto.length - 1] : ""
    };
}

export function contatoDaApi(raw) {
    const base = contatoVazio();
    const tipos = String(raw?.tipo || "cliente")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
    const contato = separarEnderecoLegado({
        ...base,
        id: raw?.id,
        contatoId: raw?.contatoId || raw?.id,
        nome: raw?.nome || "",
        fantasia: raw?.nomeFantasia || raw?.fantasia || "",
        cpfCnpj: raw?.cpfCnpj || "",
        telefone: raw?.telefone || "",
        celular: raw?.telefone || "",
        email: raw?.email || "",
        endereco: raw?.endereco || "",
        numero: raw?.numero || "",
        bairro: raw?.bairro || "",
        complemento: raw?.complemento || "",
        municipio: raw?.cidade || "",
        uf: raw?.estado || "",
        cep: raw?.cep || "",
        limiteCredito: formatarLimite(raw?.limiteCredito),
        inscricaoSuframa: raw?.inscricaoSuframa || "",
        observacoes: raw?.observacoes || "",
        ativo: raw?.ativo !== false,
        excluido: false,
        tipos: tipos.length ? tipos : ["cliente"],
        tipoPessoa: normalizarTipoPessoa(raw?.tipoPessoa) || (String(raw?.cpfCnpj || "").replace(/\D/g, "").length > 11 ? "PJ" : "PF"),
        contribuinte: raw?.contribuinte || "9",
        ie: raw?.ie || "",
        inscricaoMunicipal: raw?.inscricaoMunicipal || "",
        consumidorFinal: raw?.consumidorFinal !== false && raw?.consumidorFinal !== 0,
        finalidade: raw?.finalidade || (String(raw?.contribuinte) === "1" ? "REVENDA" : "CONSUMO"),
        regimeTributario: normalizarRegime(raw?.regimeTributario),
        naturezaOperacaoId: raw?.naturezaOperacaoId || "",
        vendedor: raw?.vendedor || "",
        vendedorId: raw?.vendedorId || "",
        condicaoPagamento: raw?.condicaoPagamento || "",
        diaPagamento: raw?.diaPagamento ? String(raw.diaPagamento) : "",
        listaPreco: raw?.listaPreco || "",
        fundacao: raw?.fundacao || "",
        foto: raw?.foto || "",
        anexos: lerAnexos(raw?.anexos),
        ...dadosPessoaisDe(raw?.dadosPessoais),
        dataCadastro: raw?.dataCadastro || new Date().toISOString(),
        tinyId: raw?.tinyId || null
    });
    if (contato.diaPagamentoModo === DIA_PAGAMENTO_UTIL) {
        contato.diaPagamento = DIA_PAGAMENTO_UTIL;
    }
    contato.nome = capitalizarNome(contato.nome);
    contato.fantasia = capitalizarNome(contato.fantasia);
    contato.nomePai = capitalizarNome(contato.nomePai);
    contato.nomeMae = capitalizarNome(contato.nomeMae);
    contato.vendedor = capitalizarNome(contato.vendedor);
    contato.pessoasContato = (contato.pessoasContato || []).map((pessoa) => ({
        ...pessoa,
        nome: capitalizarNome(pessoa?.nome)
    }));
    if (ehPessoaFisica(contato.tipoPessoa) && !contato.rg && contato.ie) {
        return { ...contato, rg: contato.ie, ie: "" };
    }
    return contato;
}

function dadosPessoaisDe(valor) {
    const vazio = {
        estadoCivil: "",
        profissao: "",
        sexo: "",
        nascimento: "",
        naturalidade: "",
        nomePai: "",
        cpfPai: "",
        nomeMae: "",
        cpfMae: "",
        rg: "",
        bairro: "",
        numero: "",
        complemento: "",
        telefone2: "",
        website: "",
        emailNfe: "",
        cobrancaDif: false,
        cepCobranca: "",
        municipioCobranca: "",
        ufCobranca: "",
        enderecoCobranca: "",
        bairroCobranca: "",
        numeroCobranca: "",
        complementoCobranca: "",
        pessoasContato: [],
        condicaoCompra: "",
        fechamentoFatura: "",
        historicoObservacoes: [],
        diaPagamentoModo: ""
    };
    if (!valor) {
        return vazio;
    }
    try {
        const dados = typeof valor === "string" ? JSON.parse(valor) : valor;
        return {
            ...vazio,
            ...dados,
            cobrancaDif: Boolean(dados?.cobrancaDif),
            pessoasContato: Array.isArray(dados?.pessoasContato) ? dados.pessoasContato : [],
            historicoObservacoes: Array.isArray(dados?.historicoObservacoes) ? dados.historicoObservacoes : []
        };
    } catch {
        return vazio;
    }
}

function lerAnexos(valor) {
    if (Array.isArray(valor)) {
        return valor;
    }
    if (!valor) {
        return [];
    }
    try {
        const lista = JSON.parse(valor);
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

function texto(valor, max) {
    const s = String(valor || "").trim();
    if (!s) {
        return null;
    }
    return max && s.length > max ? s.slice(0, max) : s;
}

function numeroMoeda(valor) {
    const texto = String(valor ?? "0").trim();
    const normalizado = texto.includes(",")
        ? texto.replace(/\./g, "").replace(",", ".")
        : texto;
    const numero = Number(normalizado.replace(/[^\d.-]/g, ""));
    return Number.isFinite(numero) ? numero : 0;
}

export function contatoParaApi(contato) {
    const limite = numeroMoeda(contato.limiteCredito);
    const tiny = Number(contato.tinyId);
    return {
        id: contato.id || null,
        nome: texto(capitalizarNome(contato.nome), 150) || "",
        cpfCnpj: texto(contato.cpfCnpj, 20),
        telefone: texto(contato.celular || contato.telefone || contato.telefone2, 20),
        email: texto(contato.email, 150),
        endereco: contato.endereco || null,
        tipo: (contato.tipos || ["cliente"]).join(","),
        nomeFantasia: texto(capitalizarNome(contato.fantasia), 255),
        cidade: texto(contato.municipio, 100),
        estado: texto(contato.uf, 2),
        cep: texto(contato.cep, 10),
        limiteCredito: Number.isFinite(limite) ? limite : 0,
        observacoes: contato.observacoes || null,
        ativo: contato.ativo !== false,
        tinyId: Number.isInteger(tiny) && tiny > 0 ? tiny : null,
        tipoPessoa: texto(normalizarTipoPessoa(contato.tipoPessoa) || "PF", 20),
        contribuinte: texto(contato.contribuinte, 2) || "9",
        ie: texto(contato.ie, 30),
        inscricaoMunicipal: texto(contato.inscricaoMunicipal, 30),
        inscricaoSuframa: texto(contato.inscricaoSuframa, 20),
        consumidorFinal: contato.consumidorFinal !== false,
        finalidade: texto(contato.finalidade, 20) || "CONSUMO",
        regimeTributario: texto(contato.regimeTributario, 30),
        naturezaOperacaoId: contato.naturezaOperacaoId ? Number(contato.naturezaOperacaoId) : null,
        vendedor: texto(capitalizarNome(contato.vendedor), 150),
        vendedorId: contato.vendedorId ? Number(contato.vendedorId) : null,
        condicaoPagamento: texto(contato.condicaoPagamento, 80),
        diaPagamento: contato.diaPagamento === DIA_PAGAMENTO_UTIL ? null : diaValido(contato.diaPagamento),
        listaPreco: texto(contato.listaPreco, 80),
        fundacao: texto(contato.fundacao, 10),
        foto: contato.foto || null,
        anexos: (contato.anexos || []).length ? JSON.stringify(contato.anexos) : null,
        dadosPessoais: JSON.stringify({
            estadoCivil: contato.estadoCivil || "",
            profissao: contato.profissao || "",
            sexo: contato.sexo || "",
            nascimento: contato.nascimento || "",
            naturalidade: contato.naturalidade || "",
            nomePai: capitalizarNome(contato.nomePai),
            cpfPai: contato.cpfPai || "",
            nomeMae: capitalizarNome(contato.nomeMae),
            cpfMae: contato.cpfMae || "",
            rg: contato.rg || "",
            bairro: contato.bairro || "",
            numero: contato.numero || "",
            complemento: contato.complemento || "",
            telefone: contato.telefone || "",
            telefone2: contato.telefone2 || "",
            celular: contato.celular || "",
            website: contato.website || "",
            emailNfe: contato.emailNfe || "",
            cobrancaDif: Boolean(contato.cobrancaDif),
            cepCobranca: contato.cepCobranca || "",
            municipioCobranca: contato.municipioCobranca || "",
            ufCobranca: contato.ufCobranca || "",
            enderecoCobranca: contato.enderecoCobranca || "",
            bairroCobranca: contato.bairroCobranca || "",
            numeroCobranca: contato.numeroCobranca || "",
            complementoCobranca: contato.complementoCobranca || "",
            pessoasContato: (Array.isArray(contato.pessoasContato) ? contato.pessoasContato : []).map((pessoa) => ({
                ...pessoa,
                nome: capitalizarNome(pessoa?.nome)
            })),
            condicaoCompra: contato.condicaoCompra || "",
            fechamentoFatura: contato.fechamentoFatura || "",
            historicoObservacoes: Array.isArray(contato.historicoObservacoes) ? contato.historicoObservacoes : [],
            diaPagamentoModo: contato.diaPagamento === DIA_PAGAMENTO_UTIL ? DIA_PAGAMENTO_UTIL : "",
            statusCrm: contato.statusCrm || "Cliente"
        })
    };
}

function diaValido(valor) {
    const dia = Number(valor);
    return Number.isInteger(dia) && dia >= 1 && dia <= 31 ? dia : null;
}

const consultaSilenciosa = { aviso: false, headers: { "X-Silencioso": "1" } };

function sessaoRecusada(erro) {
    const status = erro?.response?.status;
    return status === 401 || status === 403;
}

export async function listarContatos(filtros = {}) {
    const params = {};
    if (filtros.tipo) {
        params.tipo = filtros.tipo;
    }
    if (filtros.q) {
        params.q = filtros.q;
    }
    if (filtros.limit != null) {
        params.limit = filtros.limit;
    }
    if (filtros.offset != null) {
        params.offset = filtros.offset;
    }
    const dados = await contatos.list({ params });
    return Array.isArray(dados) ? dados.map(contatoDaApi) : [];
}

export async function listarClientes(filtros = {}) {
    try {
        const daTabelaContatos = await listarContatos({
            limit: filtros.limit ?? 5000,
            tipo: filtros.tipo,
            q: filtros.q
        });
        if (daTabelaContatos.length) {
            return daTabelaContatos;
        }
    } catch {
        /* fallback na tabela clientes legada */
    }
    const dados = await clientes.list();
    return Array.isArray(dados) ? dados.map(contatoDaApi) : [];
}

export async function buscarCliente(id) {
    try {
        return contatoDaApi(await contatos.get(id, consultaSilenciosa));
    } catch (erro) {
        if (sessaoRecusada(erro)) {
            throw erro;
        }
    }
    return contatoDaApi(await clientes.get(id));
}

function digitosDocumento(valor) {
    return String(valor || "").replace(/\D/g, "");
}

function textoCadastro(valor) {
    return String(valor ?? "").trim();
}

const CAMPOS_DO_CADASTRO = [
    "cpfCnpj",
    "tipoPessoa",
    "contribuinte",
    "ie",
    "rg",
    "nascimento",
    "cep",
    "municipio",
    "uf",
    "endereco",
    "bairro",
    "numero",
    "complemento",
    "telefone",
    "telefone2",
    "celular",
    "email",
    "fantasia",
    "listaPreco",
    "vendedor",
    "inscricaoMunicipal"
];

let cadastroClientesPromise = null;

export async function listarCadastroClientes() {
    if (!cadastroClientesPromise) {
        cadastroClientesPromise = clientes.list()
            .then((dados) => (Array.isArray(dados) ? dados.map(contatoDaApi) : []))
            .catch((erro) => {
                cadastroClientesPromise = null;
                throw erro;
            });
    }
    return cadastroClientesPromise;
}

function cadastroCorrespondente(contato, lista) {
    const tiny = textoCadastro(contato?.tinyId);
    const documento = digitosDocumento(contato?.cpfCnpj);
    if (tiny) {
        const porTiny = lista.find((item) => textoCadastro(item.tinyId) === tiny);
        if (porTiny) {
            return porTiny;
        }
    }
    if (documento) {
        return lista.find((item) => digitosDocumento(item.cpfCnpj) === documento) || null;
    }
    return null;
}

export async function completarComCadastro(contato) {
    if (!contato) {
        return contato;
    }
    let lista = [];
    try {
        lista = await listarCadastroClientes();
    } catch (erro) {
        if (sessaoRecusada(erro)) {
            throw erro;
        }
        return contato;
    }
    const cadastro = cadastroCorrespondente(contato, lista);
    if (!cadastro) {
        return contato;
    }
    const mesclado = { ...contato, cadastroId: cadastro.id };
    CAMPOS_DO_CADASTRO.forEach((campo) => {
        if (textoCadastro(cadastro[campo])) {
            mesclado[campo] = cadastro[campo];
        }
    });
    return mesclado;
}

export async function buscarClientePorChave(chave) {
    const texto = String(chave || "").trim();
    try {
        return contatoDaApi(await contatos.get(texto, consultaSilenciosa));
    } catch (erro) {
        if (sessaoRecusada(erro)) {
            throw erro;
        }
    }
    try {
        return contatoDaApi(await clientes.get(texto, consultaSilenciosa));
    } catch (erro) {
        if (sessaoRecusada(erro)) {
            throw erro;
        }
        const { data } = await api.get(`/clientes/por-tiny/${encodeURIComponent(texto)}`, consultaSilenciosa);
        return contatoDaApi(data);
    }
}

export async function salvarCliente(contato) {
    return contatoDaApi(await clientes.create(contatoParaApi(contato)));
}

export async function atualizarCliente(id, contato) {
    return contatoDaApi(await clientes.update(id, contatoParaApi({ ...contato, id })));
}

export async function excluirCliente(id) {
    await clientes.remove(id);
}

function dataLocal(iso) {
    const data = new Date(iso);
    if (!iso || Number.isNaN(data.getTime())) {
        return null;
    }
    const p = (n) => String(n).padStart(2, "0");
    return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}T${p(data.getHours())}:${p(data.getMinutes())}:${p(data.getSeconds())}`;
}

export async function unificarClientes(principalId, ids, contato) {
    if (contato) {
        const corpo = contatoParaApi({ ...contato, id: principalId });
        const quando = dataLocal(contato.dataCadastro);
        if (quando) {
            corpo.dataCadastro = quando;
        }
        await api.put(`/clientes/${principalId}`, corpo);
    }
    await api.post("/clientes/unificar", { principalId, ids });
}

function falhasImportacao(dados) {
    if (!Array.isArray(dados?.falhas)) {
        return [];
    }
    return dados.falhas.map((falha) => ({
        nome: String(falha?.nome || ""),
        documento: String(falha?.documento || ""),
        tinyId: falha?.tinyId == null ? "" : String(falha.tinyId),
        motivo: String(falha?.motivo || "Não foi possível gravar este contato.")
    }));
}

function resumoImportacao(corpo, total) {
    const dados = corpo?.data && typeof corpo.data === "object" && "novos" in corpo.data ? corpo.data : corpo;
    return {
        novos: Number(dados?.novos || 0),
        atualizados: Number(dados?.atualizados || 0),
        total: Number(dados?.total ?? total),
        erros: Number(dados?.erros || 0),
        falhas: falhasImportacao(dados)
    };
}

const TAMANHO_LOTE = 300;

async function enviarLote(payload) {
    try {
        const { data } = await api.post("/clientes/importar", payload, { timeout: 180000 });
        return resumoImportacao(data, payload.length);
    } catch (erro) {
        const status = erro?.response?.status;
        if (status && status !== 404 && status !== 405) {
            throw erro;
        }
        const atuais = await listarClientes();
        let novos = 0;
        let atualizados = 0;
        let erros = 0;
        const falhas = [];
        for (const item of payload) {
            const existe = atuais.find((c) =>
                (item.tinyId && Number(c.tinyId) === Number(item.tinyId))
                || (item.cpfCnpj && c.cpfCnpj && c.cpfCnpj === item.cpfCnpj)
            );
            try {
                if (existe) {
                    const salvo = contatoDaApi(await clientes.update(existe.id, { ...item, id: existe.id }));
                    Object.assign(existe, salvo);
                    atualizados++;
                } else {
                    const criado = contatoDaApi(await clientes.create(item));
                    atuais.push(criado);
                    novos++;
                }
            } catch (falha) {
                erros++;
                if (falhas.length < 40) {
                    const dados = falha?.response?.data;
                    falhas.push({
                        nome: item.nome || "",
                        documento: item.cpfCnpj || "",
                        tinyId: item.tinyId ? String(item.tinyId) : "",
                        motivo: dados?.mensagem || dados?.message || "Não foi possível gravar este contato."
                    });
                }
            }
        }
        return { novos, atualizados, total: novos + atualizados, erros, falhas };
    }
}

export async function importarClientesLote(lista, onProgress) {
    const payload = (Array.isArray(lista) ? lista : []).map(contatoParaApi).filter((c) => c.nome);
    if (!payload.length) {
        return { novos: 0, atualizados: 0, total: 0, erros: 0, falhas: [] };
    }
    const totais = { novos: 0, atualizados: 0, total: 0, erros: 0, falhas: [] };
    const partes = [];
    for (let i = 0; i < payload.length; i += TAMANHO_LOTE) {
        partes.push(payload.slice(i, i + TAMANHO_LOTE));
    }
    for (let i = 0; i < partes.length; i++) {
        const resumo = await enviarLote(partes[i]);
        totais.novos += resumo.novos;
        totais.atualizados += resumo.atualizados;
        totais.total += resumo.total;
        totais.erros += resumo.erros;
        (resumo.falhas || []).forEach((falha) => {
            if (totais.falhas.length < 40) {
                totais.falhas.push(falha);
            }
        });
        onProgress?.({
            parte: i + 1,
            partes: partes.length,
            ...totais
        });
    }
    return totais;
}
