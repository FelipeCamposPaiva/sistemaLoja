import { contatoVazio, gravarContatos, lerContatos, normalizarTipoPessoa, proximoId } from "./contatos";
import { sementeBloqueada } from "./dadosApagados";
import { formatarCep, formatarCpf } from "./mascarasContato";
import { codigoDaMatricula, listarFuncionarios } from "./rh";

export const VENDEDORES_KEY = "erp-vendedores-v1";

const EMAIL_EMPRESA = "temdetudovr.com.br";

function slugEmail(nome) {
    const partes = String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
    if (!partes.length) {
        return `vendedor@${EMAIL_EMPRESA}`;
    }
    return `${partes[0]}.${partes[partes.length - 1]}@${EMAIL_EMPRESA}`;
}

function chaveNome(nome) {
    return String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toUpperCase();
}

function statusDeRh(situacao) {
    if (situacao === "desligado") {
        return "inativo";
    }
    if (situacao === "experiencia") {
        return "pendente";
    }
    return "ativo";
}

function acessoDeStatus(status) {
    if (status === "inativo" || status === "excluido") {
        return "inativo";
    }
    if (status === "pendente") {
        return "ativo";
    }
    return "ativo-sistema";
}

function textoRh(valor) {
    return String(valor ?? "").trim();
}

function partirEndereco(texto) {
    const partes = String(texto || "").split(",").map((parte) => parte.trim()).filter(Boolean);
    if (!partes.length) {
        return { endereco: "", numero: "", complemento: "", bairro: "" };
    }
    const endereco = partes[0];
    const resto = partes.slice(1);
    if (!resto.length) {
        return { endereco, numero: "", complemento: "", bairro: "" };
    }
    const numeroMatch = resto[0].match(/^(\d+)\s*(?:-\s*(.*))?$/);
    if (!numeroMatch) {
        return {
            endereco,
            numero: "",
            complemento: resto.length > 1 ? resto.slice(0, -1).join(", ") : "",
            bairro: resto[resto.length - 1]
        };
    }
    const numero = numeroMatch[1];
    const complementoMeio = [numeroMatch[2], ...resto.slice(1, -1)].filter(Boolean).join(", ");
    if (resto.length === 1) {
        return { endereco, numero, complemento: numeroMatch[2] || "", bairro: "" };
    }
    return { endereco, numero, complemento: complementoMeio, bairro: resto[resto.length - 1] };
}

function depositoDoBairro(bairro) {
    const texto = String(bairro || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (texto.includes("santo agostinho")) {
        return "Santo Agostinho";
    }
    if (texto.includes("agua limpa")) {
        return "Água Limpa";
    }
    return "";
}

function fichaDoVendedor(vendedor, funcionarios) {
    if (vendedor?.funcId != null) {
        const porId = funcionarios.find((ficha) => String(ficha.id) === String(vendedor.funcId));
        if (porId) {
            return porId;
        }
    }
    const chave = chaveNome(vendedor?.nome);
    return funcionarios.find((ficha) => chaveNome(ficha.nome) === chave) || null;
}

function camposDoRh(ficha) {
    const endereco = partirEndereco(ficha.endereco);
    const status = statusDeRh(ficha.situacao);
    const deposito = depositoDoBairro(endereco.bairro);
    return {
        funcId: ficha.id,
        nome: ficha.nome,
        cargo: ficha.cargo || "Vendedor",
        cpfCnpj: ficha.cpf ? formatarCpf(ficha.cpf) : "",
        celular: textoRh(ficha.celular),
        email: textoRh(ficha.email),
        cep: ficha.cep ? formatarCep(ficha.cep) : "",
        cidade: textoRh(ficha.cidade),
        uf: textoRh(ficha.uf).toUpperCase(),
        endereco: endereco.endereco,
        numero: endereco.numero,
        complemento: endereco.complemento,
        bairro: endereco.bairro,
        deposito,
        status,
        situacaoAcesso: acessoDeStatus(status),
        ativo: status === "ativo",
        excluido: false
    };
}

function aplicarRh(vendedor, ficha) {
    const rh = camposDoRh(ficha);
    const celular = rh.celular || vendedor.celular || "";
    return {
        ...vendedor,
        ...Object.fromEntries(Object.entries(rh).filter(([, valor]) => textoRh(valor) || typeof valor === "boolean" || valor === 0 || valor === null)),
        funcId: ficha.id,
        nome: ficha.nome || vendedor.nome,
        email: rh.email || vendedor.email || slugEmail(ficha.nome || vendedor.nome),
        celular,
        telefone: celular || vendedor.telefone || "",
        cidade: rh.cidade || vendedor.cidade || "Volta Redonda",
        uf: rh.uf || vendedor.uf || "RJ",
        deposito: rh.deposito || vendedor.deposito || "Água Limpa",
        cpfCnpj: rh.cpfCnpj || vendedor.cpfCnpj || "",
        cep: rh.cep || vendedor.cep || "",
        endereco: rh.endereco || vendedor.endereco || "",
        numero: rh.numero || vendedor.numero || "",
        complemento: rh.complemento || vendedor.complemento || "",
        bairro: rh.bairro || vendedor.bairro || "",
        status: rh.status,
        situacaoAcesso: rh.situacaoAcesso,
        ativo: rh.ativo,
        excluido: rh.status === "inativo" ? Boolean(vendedor.excluido) : false,
        codigo: codigoDaMatricula(ficha.matricula) || vendedor.codigo
    };
}

function ehVendedorRh(ficha) {
    return /vended/i.test(String(ficha?.cargo || ""));
}

export function assimilarVendedoresRh(lista) {
    const funcionarios = listarFuncionarios();
    const usados = new Set();
    const atual = (Array.isArray(lista) ? lista : []).map((vendedor) => {
        const ficha = fichaDoVendedor(vendedor, funcionarios);
        if (!ficha) {
            return vendedor;
        }
        usados.add(String(ficha.id));
        return aplicarRh(vendedor, ficha);
    });
    const faltantes = funcionarios.filter((ficha) => ehVendedorRh(ficha) && !usados.has(String(ficha.id)));
    faltantes.forEach((ficha) => {
        const rh = aplicarRh({
            id: ficha.id,
            codigo: codigoDaMatricula(ficha.matricula) || codigoNovo(atual),
            comissao: 5,
            tipoPessoa: "PF",
            contribuinte: "9",
            criadoEm: new Date().toISOString()
        }, ficha);
        atual.push(rh);
        usados.add(String(ficha.id));
    });
    return atual;
}

const BASE = [
    { codigo: "V-001", nome: "MARIA ANTONIA DOS SANTOS ZORGDRAGER", telefone: "(24) 98852-1146", status: "ativo" },
    { codigo: "V-002", nome: "GABRIEL IVAN CAMPOS DIAS", telefone: "(24) 98123-4455", status: "ativo" },
    { codigo: "V-003", nome: "AILEMA CAMARGO REIS", telefone: "(24) 99588-7766", status: "inativo" },
    { codigo: "V-004", nome: "ADELINE CAMPOS SILVA", telefone: "(24) 98877-3322", status: "ativo" },
    { codigo: "V-005", nome: "ARTHUR BRITO DE JESUS", telefone: "(24) 99776-8899", status: "ativo" },
    { codigo: "V-006", nome: "NADIA CRISTINA LOPES DO CARMO CORDEIRO", telefone: "(24) 99122-5566", status: "ativo" },
    { codigo: "V-007", nome: "FELIPE CAMPOS PAIVA", telefone: "(24) 98111-2233", status: "pendente" },
    { codigo: "V-008", nome: "PAMELLA CHRISTINA DE OLIVEIRA RESENDE", telefone: "(24) 98000-3344", status: "inativo" },
    { codigo: "V-009", nome: "LEONAM RAFAEL DE FREITAS BEZERRA", telefone: "(24) 98833-6655", status: "inativo" },
    { codigo: "V-010", nome: "ELEN LACERDA CLARO", telefone: "(24) 99711-9988", status: "ativo" }
];

export const CORES_AVATAR = ["#ec4899", "#8b5cf6", "#a78bfa", "#f97316", "#f43f5e", "#db2777", "#14b8a6", "#f472b6", "#eab308", "#2dd4bf"];

export function corAvatar(nome, indice = 0) {
    const soma = [...String(nome || "")].reduce((s, ch) => s + ch.charCodeAt(0), 0);
    return CORES_AVATAR[(soma + indice) % CORES_AVATAR.length];
}

export function inicialDe(nome) {
    const letra = String(nome || "?").replace(/[^A-Za-zÀ-ÿ]/g, "")[0];
    return (letra || "?").toUpperCase();
}

export function rotuloStatus(status) {
    if (status === "inativo") {
        return "Inativo";
    }
    if (status === "pendente") {
        return "Pendente";
    }
    if (status === "excluido") {
        return "Excluído";
    }
    return "Ativo";
}

export function vendedoresSemente() {
    return BASE.map((item, i) => ({
        id: i + 1,
        codigo: item.codigo,
        nome: item.nome,
        email: slugEmail(item.nome),
        telefone: item.telefone,
        cidade: "Volta Redonda",
        uf: "RJ",
        cargo: "Vendedor",
        comissao: 5,
        status: item.status,
        excluido: false,
        funcId: null,
        ativo: item.status === "ativo",
        criadoEm: new Date().toISOString()
    }));
}

export function listarVendedoresCadastro() {
    if (sementeBloqueada(VENDEDORES_KEY)) {
        return [];
    }
    let lista = null;
    try {
        const bruto = JSON.parse(localStorage.getItem(VENDEDORES_KEY) || "null");
        if (Array.isArray(bruto) && bruto.length) {
            lista = bruto;
        }
    } catch {
        lista = null;
    }
    if (!lista) {
        lista = vendedoresSemente();
    }
    const ajustada = assimilarVendedoresContatos(assimilarVendedoresRh(lista));
    if (canon(ajustada) !== canon(lista)) {
        gravarVendedoresCadastro(ajustada);
    }
    return ajustada;
}

function textoContato(valor) {
    return String(valor ?? "").trim();
}

function contatoDoVendedor(vendedor, contatos) {
    const ids = [vendedor?.contatoId]
        .filter((valor) => valor !== undefined && valor !== null && valor !== "")
        .map(String);
    if (ids.length) {
        const porId = contatos.find((contato) => (
            ids.includes(String(contato.id)) || ids.includes(String(contato.tinyId || ""))
        ));
        if (porId) {
            return porId;
        }
    }
    const chave = chaveNome(vendedor?.nome);
    if (!chave) {
        return null;
    }
    return contatos.find((contato) => chaveNome(contato.nome) === chave) || null;
}

function aplicarContato(vendedor, contato) {
    const tipo = normalizarTipoPessoa(contato.tipoPessoa) || vendedor.tipoPessoa || "PF";
    const celular = textoContato(contato.celular);
    const telefone = textoContato(contato.telefone);
    const temFone = Boolean(celular || telefone);
    const email = textoContato(contato.email);
    return {
        ...vendedor,
        contatoId: contato.id ?? vendedor.contatoId,
        nome: textoContato(contato.nome) || vendedor.nome,
        fantasia: textoContato(contato.fantasia) || vendedor.fantasia || "",
        tipoPessoa: tipo,
        cpfCnpj: textoContato(contato.cpfCnpj) || vendedor.cpfCnpj || "",
        contribuinte: textoContato(contato.contribuinte) || vendedor.contribuinte || "0",
        ie: textoContato(contato.ie || contato.rg) || vendedor.ie || "",
        cep: textoContato(contato.cep) || vendedor.cep || "",
        cidade: textoContato(contato.municipio || contato.cidade) || vendedor.cidade || "",
        uf: textoContato(contato.uf).toUpperCase() || vendedor.uf || "",
        endereco: textoContato(contato.endereco) || vendedor.endereco || "",
        numero: textoContato(contato.numero) || vendedor.numero || "",
        complemento: textoContato(contato.complemento) || vendedor.complemento || "",
        bairro: textoContato(contato.bairro) || vendedor.bairro || "",
        celular: temFone ? celular : (vendedor.celular || ""),
        telefone: temFone ? telefone : (vendedor.telefone || ""),
        email: email || vendedor.email || ""
    };
}

export function assimilarVendedoresContatos(lista) {
    const contatos = lerContatos();
    return (Array.isArray(lista) ? lista : []).map((vendedor) => {
        const contato = contatoDoVendedor(vendedor, contatos);
        return contato ? aplicarContato(vendedor, contato) : vendedor;
    });
}

export function buscarVendedorDoContato(contato) {
    if (!contato) {
        return null;
    }
    const lista = listarVendedoresCadastro();
    const ids = [contato.id, contato.tinyId]
        .filter((valor) => valor !== undefined && valor !== null && valor !== "")
        .map(String);
    const porId = lista.find((vendedor) => ids.includes(String(vendedor.contatoId)));
    if (porId) {
        return porId;
    }
    const chave = chaveNome(contato.nome);
    if (!chave) {
        return null;
    }
    return lista.find((vendedor) => chaveNome(vendedor.nome) === chave) || null;
}

function emailParaContato(vendedor, contato, sobrescrever) {
    const email = textoContato(vendedor.email);
    const gerado = email && email.toLowerCase() === slugEmail(vendedor.nome || contato?.nome).toLowerCase();
    if (!email) {
        return sobrescrever ? "" : textoContato(contato?.email);
    }
    if (gerado && !textoContato(contato?.email)) {
        return "";
    }
    return email;
}

function camposIdentidade(contato, vendedor, sobrescrever) {
    const pegar = (valor, atual) => {
        if (sobrescrever) {
            return valor ?? atual ?? "";
        }
        return textoContato(valor) || atual || "";
    };
    const uf = textoContato(pegar(vendedor.uf, contato.uf)).toUpperCase();
    return {
        ...contato,
        nome: textoContato(vendedor.nome) || contato.nome,
        fantasia: pegar(vendedor.fantasia, contato.fantasia),
        tipoPessoa: textoContato(vendedor.tipoPessoa) || contato.tipoPessoa || "PF",
        cpfCnpj: pegar(vendedor.cpfCnpj, contato.cpfCnpj),
        contribuinte: textoContato(vendedor.contribuinte) || contato.contribuinte || "9",
        ie: pegar(vendedor.ie, contato.ie),
        cep: pegar(vendedor.cep, contato.cep),
        municipio: pegar(vendedor.cidade, contato.municipio),
        uf,
        endereco: pegar(vendedor.endereco, contato.endereco),
        numero: pegar(vendedor.numero, contato.numero),
        complemento: pegar(vendedor.complemento, contato.complemento),
        bairro: pegar(vendedor.bairro, contato.bairro),
        telefone: pegar(vendedor.telefone, contato.telefone),
        celular: pegar(vendedor.celular, contato.celular),
        email: emailParaContato(vendedor, contato, sobrescrever)
    };
}

function contatoNovoDeVendedor(vendedor, contatos) {
    const base = contatoVazio();
    return {
        ...camposIdentidade(base, vendedor, true),
        id: proximoId(contatos),
        tipos: ["funcionario"],
        profissao: textoContato(vendedor.cargo) || "Vendedor",
        dataCadastro: new Date().toISOString(),
        ativo: vendedor.status !== "inativo" && vendedor.status !== "excluido" && !vendedor.excluido,
        excluido: false
    };
}

export function espelharVendedoresNosContatos(vendedores, opcoes = {}) {
    const criar = opcoes.criar !== false;
    const sobrescrever = Boolean(opcoes.sobrescrever);
    const contatos = lerContatos().map((contato) => ({ ...contato }));
    const saida = (Array.isArray(vendedores) ? vendedores : []).map((vendedor) => {
        const atual = contatoDoVendedor(vendedor, contatos);
        if (atual) {
            const indice = contatos.findIndex((contato) => String(contato.id) === String(atual.id));
            contatos[indice] = camposIdentidade(contatos[indice], vendedor, sobrescrever);
            return { contato: contatos[indice], novo: false };
        }
        if (!criar || !textoContato(vendedor?.nome)) {
            return { contato: null, novo: false };
        }
        const novo = contatoNovoDeVendedor(vendedor, contatos);
        contatos.unshift(novo);
        return { contato: novo, novo: true };
    });
    if (saida.some((item) => item.contato)) {
        gravarContatos(contatos);
    }
    return saida;
}

function substituirContatoLocal(idAntigo, gravado) {
    const contatos = lerContatos().map((contato) => (
        String(contato.id) === String(idAntigo)
            ? { ...contato, ...gravado, id: gravado.id }
            : contato
    ));
    gravarContatos(contatos);
    try {
        const bruto = JSON.parse(localStorage.getItem(VENDEDORES_KEY) || "null");
        if (!Array.isArray(bruto)) {
            return;
        }
        gravarVendedoresCadastro(bruto.map((vendedor) => (
            String(vendedor.contatoId) === String(idAntigo)
                ? { ...vendedor, contatoId: gravado.id }
                : vendedor
        )));
    } catch {
        /* o vínculo local permanece com o id anterior */
    }
}

export async function publicarContatosVinculados(espelhos) {
    const lista = (Array.isArray(espelhos) ? espelhos : []).filter((item) => item?.contato?.id != null);
    if (!lista.length) {
        return;
    }
    const servico = await import("../services/clientes.service");
    for (const item of lista) {
        try {
            if (item.novo) {
                const gravado = await servico.salvarCliente(item.contato);
                if (gravado?.id != null && String(gravado.id) !== String(item.contato.id)) {
                    substituirContatoLocal(item.contato.id, gravado);
                    item.contato = { ...item.contato, ...gravado, id: gravado.id };
                }
            } else {
                let remoto = null;
                try {
                    remoto = await servico.buscarCliente(item.contato.id);
                } catch {
                    remoto = null;
                }
                if (!remoto?.id) {
                    continue;
                }
                const mesclado = camposIdentidade(remoto, {
                    nome: item.contato.nome,
                    fantasia: item.contato.fantasia,
                    tipoPessoa: item.contato.tipoPessoa,
                    cpfCnpj: item.contato.cpfCnpj,
                    contribuinte: item.contato.contribuinte,
                    ie: item.contato.ie,
                    cep: item.contato.cep,
                    cidade: item.contato.municipio,
                    uf: item.contato.uf,
                    endereco: item.contato.endereco,
                    numero: item.contato.numero,
                    complemento: item.contato.complemento,
                    bairro: item.contato.bairro,
                    telefone: item.contato.telefone,
                    celular: item.contato.celular,
                    email: item.contato.email
                }, true);
                const gravado = await servico.atualizarCliente(remoto.id, mesclado);
                const contatos = lerContatos().map((contato) => (
                    String(contato.id) === String(item.contato.id)
                        ? { ...contato, ...(gravado || mesclado), id: contato.id }
                        : contato
                ));
                gravarContatos(contatos);
            }
        } catch {
            /* o cadastro local já foi atualizado */
        }
    }
}

function canon(lista) {
    return JSON.stringify((lista || []).map((item) => {
        const chaves = Object.keys(item).sort();
        return chaves.reduce((acc, chave) => {
            acc[chave] = item[chave];
            return acc;
        }, {});
    }));
}

export function gravarVendedoresCadastro(lista) {
    localStorage.setItem(VENDEDORES_KEY, JSON.stringify(lista));
    return lista;
}

export function salvarVendedorCadastro(vendedor) {
    const lista = listarVendedoresCadastro();
    let id = vendedor.id;
    if (!id && vendedor.contatoId) {
        const porContato = lista.find((item) => String(item.contatoId) === String(vendedor.contatoId));
        if (porContato) {
            id = porContato.id;
        }
    }
    if (!id && textoContato(vendedor.nome)) {
        const porNome = lista.find((item) => chaveNome(item.nome) === chaveNome(vendedor.nome));
        if (porNome) {
            id = porNome.id;
        }
    }
    id = id || Date.now();
    const item = {
        ...vendedor,
        id,
        contatoId: vendedor.contatoId || "",
        codigo: codigoDaMatricula(fichaDoVendedor(vendedor, listarFuncionarios())?.matricula) || vendedor.codigo || codigoNovo(lista),
        email: textoContato(vendedor.email) || slugEmail(vendedor.nome),
        cidade: vendedor.cidade || "Volta Redonda",
        uf: vendedor.uf || "RJ",
        status: vendedor.status || (vendedor.ativo === false ? "inativo" : "ativo"),
        excluido: Boolean(vendedor.excluido),
        atualizadoEm: new Date().toISOString(),
        criadoEm: vendedor.criadoEm || new Date().toISOString()
    };
    delete item.contatoNovo;
    delete item.contatoEspelho;
    const [espelho] = espelharVendedoresNosContatos(
        [{ ...item, email: textoContato(vendedor.email) }],
        { sobrescrever: true }
    );
    if (espelho?.contato?.id != null) {
        item.contatoId = espelho.contato.id;
    }
    const idx = lista.findIndex((atual) => String(atual.id) === String(id));
    const proxima = idx >= 0
        ? lista.map((atual, indice) => (indice === idx ? { ...atual, ...item } : atual))
        : [item, ...lista];
    gravarVendedoresCadastro(proxima);
    return { ...item, contatoNovo: Boolean(espelho?.novo), contatoEspelho: espelho?.contato || null };
}

export function excluirVendedorCadastro(id) {
    const lista = listarVendedoresCadastro().map((v) => (
        String(v.id) === String(id)
            ? { ...v, excluido: true, status: "excluido", atualizadoEm: new Date().toISOString() }
            : v
    ));
    gravarVendedoresCadastro(lista);
}

export function restaurarVendedorCadastro(id) {
    const lista = listarVendedoresCadastro().map((v) => (
        String(v.id) === String(id)
            ? { ...v, excluido: false, status: "inativo", atualizadoEm: new Date().toISOString() }
            : v
    ));
    gravarVendedoresCadastro(lista);
}

function codigoNovo(lista) {
    const nums = lista.map((v) => Number(String(v.codigo || "").replace(/\D/g, "")) || 0);
    const proximo = Math.max(0, ...nums) + 1;
    return String(proximo).padStart(3, "0");
}

function partirCsv(linha, separador) {
    const saida = [];
    let atual = "";
    let aspas = false;
    for (let i = 0; i < linha.length; i += 1) {
        const char = linha[i];
        if (aspas) {
            if (char === "\"") {
                if (linha[i + 1] === "\"") {
                    atual += "\"";
                    i += 1;
                } else {
                    aspas = false;
                }
            } else {
                atual += char;
            }
        } else if (char === "\"") {
            aspas = true;
        } else if (char === separador) {
            saida.push(atual.trim());
            atual = "";
        } else {
            atual += char;
        }
    }
    saida.push(atual.trim());
    return saida;
}

function chaveColuna(nome) {
    return String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z]/g, "");
}

function colunasDaPlanilha(cabecalho) {
    const aliases = {
        codigo: "codigo",
        nome: "nome",
        email: "email",
        telefone: "telefone",
        celular: "celular",
        fone: "telefone",
        cidade: "cidade",
        estado: "uf",
        uf: "uf",
        cargo: "cargo",
        comissao: "comissao",
        situacao: "status",
        status: "status",
        cpf: "cpfCnpj",
        cpfcnpj: "cpfCnpj",
        cep: "cep",
        endereco: "endereco",
        bairro: "bairro",
        numero: "numero",
        fantasia: "fantasia"
    };
    const mapa = {};
    cabecalho.forEach((nome, indice) => {
        const campo = aliases[chaveColuna(nome)];
        if (campo) {
            mapa[campo] = indice;
        }
    });
    return mapa;
}

function statusDaPlanilha(valor) {
    const texto = chaveColuna(valor);
    if (texto.startsWith("inativ")) {
        return "inativo";
    }
    if (texto.startsWith("pend")) {
        return "pendente";
    }
    if (texto.startsWith("exclu")) {
        return "excluido";
    }
    if (texto.startsWith("ativ")) {
        return "ativo";
    }
    return "";
}

export function importarPlanilhaVendedores(texto) {
    const bruto = String(texto || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    const lista = listarVendedoresCadastro().map((vendedor) => ({ ...vendedor }));
    if (!bruto) {
        return { lista, novos: 0, atualizados: 0, ignorados: 0 };
    }
    const linhas = bruto.split("\n").filter((linha) => linha.trim());
    const separador = linhas[0].includes(";") ? ";" : ",";
    const tabela = linhas.map((linha) => partirCsv(linha, separador));
    let colunas = colunasDaPlanilha(tabela[0]);
    let inicio = 1;
    if (colunas.nome == null) {
        colunas = { codigo: 0, nome: 1, email: 2, telefone: 3, cidade: 4, uf: 5, cargo: 6, comissao: 7, status: 8 };
        inicio = 0;
    }
    let novos = 0;
    let atualizados = 0;
    let ignorados = 0;
    const tocados = [];
    tabela.slice(inicio).forEach((linha) => {
        const pegar = (campo) => {
            const indice = colunas[campo];
            return indice == null ? "" : String(linha[indice] ?? "").trim();
        };
        const nome = pegar("nome");
        if (!nome) {
            ignorados += 1;
            return;
        }
        const codigo = pegar("codigo");
        const status = statusDaPlanilha(pegar("status"));
        const comissao = pegar("comissao");
        const telefone = pegar("telefone");
        const celular = pegar("celular") || telefone;
        const patch = {
            nome,
            ...(codigo ? { codigo } : {}),
            ...(pegar("email") ? { email: pegar("email") } : {}),
            ...(telefone ? { telefone } : {}),
            ...(celular ? { celular } : {}),
            ...(pegar("cidade") ? { cidade: pegar("cidade") } : {}),
            ...(pegar("uf") ? { uf: pegar("uf").slice(0, 2).toUpperCase() } : {}),
            ...(pegar("cargo") ? { cargo: pegar("cargo") } : {}),
            ...(comissao ? { comissao: numeroComissao(comissao) } : {}),
            ...(status ? {
                status,
                ativo: status === "ativo",
                excluido: status === "excluido",
                situacaoAcesso: acessoDeStatus(status)
            } : {}),
            ...(pegar("cpfCnpj") ? { cpfCnpj: pegar("cpfCnpj") } : {}),
            ...(pegar("cep") ? { cep: pegar("cep") } : {}),
            ...(pegar("endereco") ? { endereco: pegar("endereco") } : {}),
            ...(pegar("bairro") ? { bairro: pegar("bairro") } : {}),
            ...(pegar("numero") ? { numero: pegar("numero") } : {}),
            ...(pegar("fantasia") ? { fantasia: pegar("fantasia") } : {})
        };
        const idx = lista.findIndex((vendedor) => (
            (codigo && String(vendedor.codigo).toLowerCase() === codigo.toLowerCase())
            || chaveNome(vendedor.nome) === chaveNome(nome)
        ));
        if (idx >= 0) {
            lista[idx] = { ...lista[idx], ...patch, atualizadoEm: new Date().toISOString() };
            tocados.push(lista[idx]);
            atualizados += 1;
            return;
        }
        lista.push({
            id: Date.now() + novos,
            codigo: codigo || codigoNovo(lista),
            email: patch.email || slugEmail(nome),
            telefone: patch.telefone || "",
            celular: patch.celular || "",
            cidade: patch.cidade || "Volta Redonda",
            uf: patch.uf || "RJ",
            cargo: patch.cargo || "Vendedor",
            comissao: patch.comissao ?? 5,
            status: status || "ativo",
            situacaoAcesso: acessoDeStatus(status || "ativo"),
            excluido: status === "excluido",
            ativo: (status || "ativo") === "ativo",
            criadoEm: new Date().toISOString(),
            ...patch
        });
        tocados.push(lista[lista.length - 1]);
        novos += 1;
    });
    const espelhos = espelharVendedoresNosContatos(tocados, { sobrescrever: false });
    espelhos.forEach((espelho, indice) => {
        if (espelho?.contato && tocados[indice]) {
            tocados[indice].contatoId = espelho.contato.id;
        }
    });
    gravarVendedoresCadastro(lista);
    if (espelhos.some((espelho) => espelho.contato)) {
        publicarContatosVinculados(espelhos);
    }
    return { lista, novos, atualizados, ignorados };
}

export const TIPOS_PESSOA_VENDEDOR = [
    { id: "PF", nome: "Física" },
    { id: "PJ", nome: "Jurídica" },
    { id: "PFE", nome: "Estrangeiro" },
    { id: "PF no Brasil", nome: "Estrangeiro no Brasil" }
];

export const CONTRIBUINTES_VENDEDOR = [
    { id: "0", nome: "Não informado" },
    { id: "1", nome: "Contribuinte ICMS" },
    { id: "2", nome: "Contribuinte isento" },
    { id: "9", nome: "Não contribuinte" }
];

export const SITUACOES_ACESSO = [
    { id: "ativo-sistema", nome: "Ativo com acesso ao sistema" },
    { id: "ativo", nome: "Ativo" },
    { id: "inativo", nome: "Inativo" }
];

export const PERFIS_CONTATO_VENDEDOR = [
    { id: "cliente", nome: "Cliente" },
    { id: "fornecedor", nome: "Fornecedor" },
    { id: "vendedor", nome: "Vendedor" },
    { id: "transportador", nome: "Transportador" },
    { id: "funcionario", nome: "Funcionário" },
    { id: "outro", nome: "Outro" }
];

export const MODULOS_VENDEDOR = [
    { id: "clientes", nome: "Clientes" },
    { id: "comissoes", nome: "Comissões" },
    { id: "crm", nome: "CRM" },
    { id: "pedidos", nome: "Pedidos de Venda" },
    { id: "pdv", nome: "PDV" },
    { id: "propostas", nome: "Propostas comerciais" },
    { id: "precos", nome: "Relatório de Preços de Produtos" },
    { id: "performance", nome: "Performance de Vendas" },
    { id: "fretes", nome: "Cotação de fretes" },
    { id: "produtosAvulsos", nome: "Tem permissão para incluir produtos não cadastrados em pedidos de venda e propostas comerciais" },
    { id: "cobrancas", nome: "Pode emitir cobranças" }
];

export const LIBERACOES_COMISSAO = [
    { id: "parcelas", nome: "Liberação parcial vinculada ao pagamento das parcelas" },
    { id: "faturamento", nome: "Liberação integral no faturamento" },
    { id: "primeira", nome: "Liberação integral após o pagamento da primeira parcela" },
    { id: "metade", nome: "Liberação de 50% no faturamento e o restante vinculado ao pagamento das parcelas" }
];

const LIBERACAO_LEGADA = {
    parcial: "parcelas",
    baixa: "faturamento"
};

export function liberacaoComissaoDe(valor) {
    const id = LIBERACAO_LEGADA[valor] || valor || "faturamento";
    return LIBERACOES_COMISSAO.some((item) => item.id === id) ? id : "faturamento";
}

export function modulosVazios() {
    return Object.fromEntries(MODULOS_VENDEDOR.map((item) => [item.id, false]));
}

export function textoComissao(valor) {
    const texto = String(valor ?? "").trim();
    if (!texto) {
        return "0,00";
    }
    if (texto.includes(",")) {
        return texto;
    }
    const numero = Number(texto);
    if (!Number.isFinite(numero)) {
        return "0,00";
    }
    return numero.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function numeroComissao(valor) {
    const texto = String(valor ?? "").trim();
    if (!texto) {
        return 0;
    }
    const normalizado = texto.includes(",")
        ? texto.replace(/\./g, "").replace(",", ".")
        : texto;
    const numero = Number(normalizado);
    return Number.isFinite(numero) ? numero : 0;
}

export function sugerirUsuario(nome) {
    const primeiro = String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)[0] || "";
    return primeiro.replace(/[^a-z0-9.]/g, "").slice(0, 20);
}

function situacaoDeStatus(status, atual) {
    if (atual) {
        return atual;
    }
    if (status === "inativo" || status === "excluido") {
        return "inativo";
    }
    if (status === "pendente") {
        return "ativo";
    }
    return "ativo-sistema";
}

export function perfisContatoDe(parcial = {}) {
    if (Array.isArray(parcial.perfisContato)) {
        return parcial.perfisContato.filter((id) => PERFIS_CONTATO_VENDEDOR.some((item) => item.id === id));
    }
    if (parcial.perfilContato && parcial.perfilContato !== "qualquer") {
        return [parcial.perfilContato];
    }
    return [];
}

export function rotuloPerfisContato(ids) {
    const nomes = PERFIS_CONTATO_VENDEDOR
        .filter((item) => (ids || []).includes(item.id))
        .map((item) => item.nome);
    return nomes.length ? nomes.join(", ") : "Qualquer perfil de contato";
}

export function formularioVendedor(parcial = {}) {
    const situacaoAcesso = situacaoDeStatus(parcial.status, parcial.situacaoAcesso);
    return {
        nome: "",
        fantasia: "",
        codigo: "",
        tipoPessoa: "PF",
        cpfCnpj: "",
        contribuinte: "0",
        ie: "",
        cep: "",
        cidade: "Volta Redonda",
        uf: "RJ",
        endereco: "",
        bairro: "",
        numero: "",
        complemento: "",
        telefone: "",
        celular: "",
        email: "",
        situacaoAcesso,
        deposito: "Água Limpa",
        emailComunicacoes: "",
        usuario: "",
        horarioRestrito: false,
        ipRestrito: false,
        perfisContato: [],
        liberacaoComissao: "faturamento",
        tipoComissao: "fixa",
        ignorarLinhas: false,
        observacoes: "",
        cargo: "Vendedor",
        ...parcial,
        situacaoAcesso,
        usuario: parcial.usuario || sugerirUsuario(parcial.nome),
        emailComunicacoes: typeof parcial.emailComunicacoes === "string" ? parcial.emailComunicacoes : "",
        perfisContato: perfisContatoDe(parcial),
        comissao: textoComissao(parcial.comissao ?? 5),
        modulos: { ...modulosVazios(), ...(parcial.modulos || {}) },
        liberacaoComissao: liberacaoComissaoDe(parcial.liberacaoComissao)
    };
}

export function buscarVendedorCadastro(id) {
    if (id === undefined || id === null || id === "") {
        return null;
    }
    return listarVendedoresCadastro().find((vendedor) => String(vendedor.id) === String(id)) || null;
}
