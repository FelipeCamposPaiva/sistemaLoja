import { contatoVazio, gravarContatos, lerContatos, normalizarTipoPessoa, proximoId } from "./contatos";
import { emPromocao, precoVigente } from "./precoPromocional";
import { dadosForamApagados } from "./dadosApagados";
import { formatarCep, formatarCpf } from "./mascarasContato";
import { FUNCIONARIOS_RH, codigoDaMatricula, listarFuncionarios } from "./rh";
import { liberacaoComissaoDe, modulosVazios, numeroComissao, perfisContatoDe, sugerirUsuario, textoComissao } from "./vendedoresCadastro";

const KEY = "erp-tecnicos-v1";

export const SETORES_OS = [
    { id: "EM_ABERTO", label: "Em aberto", status: "EM_ABERTO", cor: "#F0C400" },
    { id: "ARTE", label: "Em criação da arte", status: "ARTE", cor: "#F97316" },
    { id: "CONFERENCIA", label: "Conferência", status: "CONFERENCIA", cor: "#FB7185" },
    { id: "AGUARDANDO_APROVACAO", label: "Aguardando aprovação", status: "AGUARDANDO_APROVACAO", cor: "#FF2F92" },
    { id: "CONCLUIDO", label: "Concluído", status: "CONCLUIDO", cor: "#C4B5FD" },
    { id: "FINALIZADA", label: "Finalizado", status: "FINALIZADA", cor: "#3B82F6" },
    { id: "ENVIADO", label: "Enviado", status: "ENVIADO", cor: "#22C55E" },
    { id: "CANCELADA", label: "Cancelada", status: "CANCELADA", cor: "#EF4444" }
];

export const FAIXAS_COMISSAO_TECNICO = [
    { id: "cheia", min: 0, max: 0.01, pct: 8, label: "Sem desconto" },
    { id: "leve", min: 0.01, max: 5, pct: 6, label: "Até 5% de desconto" },
    { id: "media", min: 5, max: 10, pct: 4, label: "5% a 10% de desconto" },
    { id: "alta", min: 10, max: 1000, pct: 2, label: "Acima de 10% de desconto" }
];

export const DESCONTO_FORMA = {
    Pix: 5,
    Dinheiro: 3,
    "Cartão de débito": 0,
    "Cartão de crédito": 0,
    Boleto: 0,
    Crediário: 0,
    Transferência: 2
};

export const FATOR_LISTA = {
    Padrão: 1,
    Atacado: 0.92,
    Promocional: 0.85
};

function setorDoCargo(cargo) {
    const texto = String(cargo || "").toLowerCase();
    if (/design|gr[áa]fic|arte/.test(texto)) {
        return "ARTE";
    }
    if (/acabamento/.test(texto)) {
        return "ACABAMENTO";
    }
    return "PRODUCAO";
}

function cargoDeProducao(cargo) {
    const texto = String(cargo || "").toLowerCase();
    if (/vended|s[oó]ci|pr[oó]-labore|admin/.test(texto)) {
        return false;
    }
    return /design|gr[áa]fic|produ|colabor|acabamento|t[eé]cnic/.test(texto);
}

export const TECNICOS_INICIAIS = FUNCIONARIOS_RH
    .filter((func) => cargoDeProducao(func.cargo))
    .map((func) => ({
        id: func.id,
        nome: func.nome,
        cargo: func.cargo || "Técnico",
        setor: setorDoCargo(func.cargo),
        ativo: func.situacao !== "desligado",
        comissaoPct: 8,
        celular: func.celular || ""
    }));

const EMAIL_EMPRESA = "temdetudovr.com.br";

function slugEmail(nome) {
    const partes = String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
    if (!partes.length) {
        return `tecnico@${EMAIL_EMPRESA}`;
    }
    return `${partes[0]}.${partes[partes.length - 1]}@${EMAIL_EMPRESA}`;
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

function fichaDoTecnico(tecnico, funcionarios) {
    if (tecnico?.funcId != null) {
        const porId = funcionarios.find((ficha) => String(ficha.id) === String(tecnico.funcId));
        if (porId) {
            return porId;
        }
    }
    const porRegistro = funcionarios.find((ficha) => String(ficha.id) === String(tecnico?.id));
    if (porRegistro) {
        return porRegistro;
    }
    const chave = chaveNome(tecnico?.nome);
    return funcionarios.find((ficha) => chave && chaveNome(ficha.nome) === chave) || null;
}

function camposDoRh(ficha) {
    const endereco = partirEndereco(ficha.endereco);
    const status = statusDeRh(ficha.situacao);
    return {
        funcId: ficha.id,
        nome: ficha.nome,
        cargo: ficha.cargo || "Técnico",
        setor: setorDoCargo(ficha.cargo),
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
        deposito: depositoDoBairro(endereco.bairro),
        status,
        situacaoAcesso: acessoDeStatus(status),
        ativo: status === "ativo",
        codigo: codigoDaMatricula(ficha.matricula)
    };
}

function aplicarRh(tecnico, ficha) {
    const rh = camposDoRh(ficha);
    const celular = rh.celular || tecnico.celular || "";
    const excluido = Boolean(tecnico.excluido) || tecnico.status === "excluido";
    const manual = Boolean(tecnico.situacaoManual);
    const status = excluido ? "excluido" : manual ? situacaoDe(tecnico) : rh.status;
    return {
        ...tecnico,
        ...Object.fromEntries(Object.entries(rh).filter(([, valor]) => textoRh(valor) || typeof valor === "boolean" || valor === 0)),
        funcId: ficha.id,
        nome: ficha.nome || tecnico.nome,
        cargo: tecnico.cargo || rh.cargo || "Técnico",
        setor: tecnico.setor || rh.setor || "PRODUCAO",
        email: rh.email || emailReal(tecnico.nome, tecnico.email),
        celular,
        telefone: tecnico.telefone || "",
        cidade: rh.cidade || tecnico.cidade || "",
        uf: rh.uf || tecnico.uf || "",
        deposito: rh.deposito || tecnico.deposito || "Água Limpa",
        cpfCnpj: rh.cpfCnpj || tecnico.cpfCnpj || "",
        cep: rh.cep || tecnico.cep || "",
        endereco: rh.endereco || tecnico.endereco || "",
        numero: rh.numero || tecnico.numero || "",
        complemento: rh.complemento || tecnico.complemento || "",
        bairro: rh.bairro || tecnico.bairro || "",
        codigo: rh.codigo || tecnico.codigo,
        status,
        situacaoAcesso: manual ? (tecnico.situacaoAcesso || acessoDeStatus(status)) : acessoDeStatus(status),
        ativo: status === "ativo",
        excluido,
        situacaoManual: manual,
        comissaoPct: tecnico.comissaoPct ?? 8
    };
}

function extraVazio() {
    return { tecnicos: [] };
}

function lerExtra() {
    try {
        const bruto = JSON.parse(localStorage.getItem(KEY) || "null");
        if (bruto && Array.isArray(bruto.tecnicos)) {
            return bruto;
        }
    } catch {
        /* ignore */
    }
    return extraVazio();
}

function gravarExtra(dados) {
    localStorage.setItem(KEY, JSON.stringify(dados));
}

function situacaoDe(tecnico) {
    if (tecnico?.excluido || tecnico?.status === "excluido") {
        return "excluido";
    }
    if (tecnico?.status === "pendente") {
        return "pendente";
    }
    if (tecnico?.ativo === false || tecnico?.status === "inativo") {
        return "inativo";
    }
    return "ativo";
}

function chaveNome(nome) {
    return String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toUpperCase();
}

function codigoDoTecnico(tecnico, funcionarios) {
    const ficha = fichaDoTecnico(tecnico, funcionarios);
    return codigoDaMatricula(ficha?.matricula) || tecnico?.codigo || "";
}

function listarBruto() {
    const extras = lerExtra().tecnicos;
    if (dadosForamApagados()) {
        return extras.filter((t) => t.nome || t.excluido);
    }
    const mapa = new Map(TECNICOS_INICIAIS.map((t) => [String(t.id), { ...t, excluido: false }]));
    extras.forEach((t) => {
        const base = mapa.get(String(t.id)) || {};
        mapa.set(String(t.id ?? base.id), { ...base, ...t, id: t.id ?? base.id });
    });
    listarFuncionarios().filter((ficha) => cargoDeProducao(ficha.cargo)).forEach((ficha) => {
        const ja = [...mapa.values()].some((tecnico) => (
            String(tecnico.id) === String(ficha.id) || chaveNome(tecnico.nome) === chaveNome(ficha.nome)
        ));
        if (!ja) {
            mapa.set(`rh-${ficha.id}`, {
                id: ficha.id,
                nome: ficha.nome,
                cargo: ficha.cargo || "Técnico",
                setor: setorDoCargo(ficha.cargo),
                ativo: ficha.situacao !== "desligado",
                comissaoPct: 8,
                celular: ficha.celular || "",
                excluido: false
            });
        }
    });
    return [...mapa.values()].filter((t) => t.nome || t.excluido);
}

function emailReal(nome, email) {
    const texto = textoRh(email);
    if (!texto || texto.toLowerCase() === slugEmail(nome).toLowerCase()) {
        return "";
    }
    return texto;
}

function apresentar(tecnico, funcionarios, contatos) {
    const ficha = fichaDoTecnico(tecnico, funcionarios);
    const comRh = ficha ? aplicarRh(tecnico, ficha) : tecnico;
    const contato = contatoDoTecnico(comRh, contatos);
    const item = contato ? aplicarContato(comRh, contato) : comRh;
    const status = situacaoDe(item);
    const celular = textoRh(contato ? (contato.celular || item.celular) : item.celular);
    const telefone = textoRh(contato ? (contato.telefone || item.telefone) : item.telefone);
    const cidade = textoRh(contato ? (contato.municipio || contato.cidade || item.cidade) : item.cidade);
    const uf = textoRh(contato ? (contato.uf || item.uf) : item.uf).toUpperCase();
    return {
        ...item,
        contatoId: contato?.id ?? item.contatoId ?? "",
        nome: textoRh(contato?.nome) || item.nome,
        fantasia: textoRh(contato?.fantasia) || item.fantasia || "",
        cpfCnpj: textoRh(contato?.cpfCnpj) || item.cpfCnpj || "",
        status,
        ativo: status === "ativo",
        excluido: status === "excluido",
        codigo: codigoDoTecnico(item, funcionarios) || item.codigo,
        email: textoRh(contato?.email) || emailReal(item.nome, contato ? "" : item.email),
        celular,
        telefone,
        cidade,
        uf,
        endereco: textoRh(contato?.endereco) || item.endereco || "",
        numero: textoRh(contato?.numero) || item.numero || "",
        complemento: textoRh(contato?.complemento) || item.complemento || "",
        bairro: textoRh(contato?.bairro) || item.bairro || "",
        cep: textoRh(contato?.cep) || item.cep || "",
        deposito: item.deposito || depositoDoBairro(contato?.bairro || item.bairro) || "",
        cargo: item.cargo || "Técnico",
        setor: item.setor || setorDoCargo(item.cargo),
        comissaoPct: Number(item.comissaoPct ?? item.comissao ?? 8) || 0,
        situacaoAcesso: item.situacaoAcesso || acessoDeStatus(status)
    };
}

export function listarTecnicosCadastro() {
    const funcionarios = listarFuncionarios();
    const contatos = lerContatos();
    return listarBruto()
        .map((tecnico) => apresentar(tecnico, funcionarios, contatos))
        .sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
}

export function listarTecnicos() {
    return listarTecnicosCadastro().filter((t) => !t.excluido && t.status !== "excluido");
}

export function tecnicosAtivos() {
    return listarTecnicos().filter((t) => t.ativo !== false);
}

function persistirTecnico(ficha) {
    const extra = lerExtra();
    const id = ficha.id || Date.now();
    const idx = extra.tecnicos.findIndex((t) => String(t.id) === String(id));
    const anterior = idx >= 0 ? extra.tecnicos[idx] : {};
    const comissaoPct = numeroComissao(ficha.comissao ?? ficha.comissaoPct ?? anterior.comissaoPct ?? 8);
    const status = situacaoDe({ ...anterior, ...ficha, id });
    const item = {
        ...anterior,
        ...ficha,
        id,
        nome: String(ficha.nome || anterior.nome || "").trim(),
        cargo: ficha.cargo || anterior.cargo || "Técnico",
        setor: ficha.setor || anterior.setor || "PRODUCAO",
        codigo: ficha.codigo || anterior.codigo || codigoDoTecnico({ ...anterior, ...ficha, id }, listarFuncionarios()),
        email: textoRh(ficha.email) || anterior.email || slugEmail(ficha.nome || anterior.nome),
        celular: ficha.celular ?? anterior.celular ?? "",
        telefone: ficha.telefone ?? anterior.telefone ?? "",
        cidade: ficha.cidade || anterior.cidade || "Volta Redonda",
        uf: ficha.uf || anterior.uf || "RJ",
        deposito: ficha.deposito || anterior.deposito || "Água Limpa",
        comissaoPct,
        comissao: comissaoPct,
        status,
        situacaoAcesso: ficha.situacaoAcesso || acessoDeStatus(status),
        ativo: status === "ativo",
        excluido: status === "excluido",
        situacaoManual: true,
        atualizadoEm: new Date().toISOString(),
        criadoEm: ficha.criadoEm || anterior.criadoEm || new Date().toISOString()
    };
    delete item.contatoNovo;
    delete item.contatoEspelho;
    if (idx >= 0) {
        extra.tecnicos[idx] = item;
    } else {
        extra.tecnicos.push(item);
    }
    gravarExtra(extra);
    return item;
}

export function salvarTecnico(ficha) {
    const lista = listarBruto();
    let id = ficha.id;
    if (!id && ficha.contatoId) {
        const porContato = lista.find((item) => String(item.contatoId) === String(ficha.contatoId));
        if (porContato) {
            id = porContato.id;
        }
    }
    if (!id && textoRh(ficha.nome)) {
        const porNome = lista.find((item) => chaveNome(item.nome) === chaveNome(ficha.nome));
        if (porNome) {
            id = porNome.id;
        }
    }
    const item = persistirTecnico({ ...ficha, id: id || Date.now() });
    const [espelho] = espelharTecnicosNosContatos([{ ...item, email: textoRh(ficha.email) }], { sobrescrever: true });
    if (espelho?.contato?.id != null && String(espelho.contato.id) !== String(item.contatoId || "")) {
        item.contatoId = espelho.contato.id;
        persistirTecnico(item);
    }
    return { ...item, contatoNovo: Boolean(espelho?.novo), contatoEspelho: espelho?.contato || null };
}

export function excluirTecnico(id) {
    const atual = listarBruto().find((t) => String(t.id) === String(id)) || { id };
    return persistirTecnico({ ...atual, id, excluido: true, ativo: false, status: "excluido" });
}

export function restaurarTecnico(id) {
    const atual = listarBruto().find((t) => String(t.id) === String(id));
    if (!atual && !listarTecnicosCadastro().some((t) => String(t.id) === String(id))) {
        return null;
    }
    return persistirTecnico({
        ...(atual || { id }),
        id,
        excluido: false,
        ativo: false,
        status: "inativo",
        situacaoAcesso: "inativo"
    });
}

export function aplicarTecnicos(ids, patch) {
    const alvo = new Set((ids || []).map(String));
    listarBruto()
        .filter((tecnico) => alvo.has(String(tecnico.id)))
        .forEach((tecnico) => persistirTecnico({ ...tecnico, ...patch }));
}

export function buscarTecnicoCadastro(id) {
    if (id === undefined || id === null || id === "") {
        return null;
    }
    return listarTecnicosCadastro().find((tecnico) => String(tecnico.id) === String(id)) || null;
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

export function formularioTecnico(parcial = {}) {
    const situacaoAcesso = situacaoDeStatus(parcial.status, parcial.situacaoAcesso);
    const comissao = parcial.comissao ?? parcial.comissaoPct ?? 8;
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
        deposito: "Água Limpa",
        horarioRestrito: false,
        ipRestrito: false,
        liberacaoComissao: "faturamento",
        tipoComissao: "fixa",
        ignorarLinhas: false,
        observacoes: "",
        cargo: "Técnico",
        ...parcial,
        situacaoAcesso,
        usuario: parcial.usuario || sugerirUsuario(parcial.nome),
        emailComunicacoes: typeof parcial.emailComunicacoes === "string" ? parcial.emailComunicacoes : "",
        perfisContato: perfisContatoDe(parcial),
        comissao: textoComissao(comissao),
        comissaoPct: numeroComissao(comissao),
        setor: parcial.setor || setorDoCargo(parcial.cargo) || "PRODUCAO",
        modulos: { ...modulosVazios(), ...(parcial.modulos || {}) },
        liberacaoComissao: liberacaoComissaoDe(parcial.liberacaoComissao)
    };
}

function textoContato(valor) {
    return String(valor ?? "").trim();
}

function contatoDoTecnico(tecnico, contatos) {
    const ids = [tecnico?.contatoId]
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
    const chave = chaveNome(tecnico?.nome);
    if (!chave) {
        return null;
    }
    return contatos.find((contato) => chaveNome(contato.nome) === chave) || null;
}

function aplicarContato(tecnico, contato) {
    const tipo = normalizarTipoPessoa(contato.tipoPessoa) || tecnico.tipoPessoa || "PF";
    const celular = textoContato(contato.celular);
    const telefone = textoContato(contato.telefone);
    const temFone = Boolean(celular || telefone);
    const email = textoContato(contato.email);
    return {
        ...tecnico,
        contatoId: contato.id ?? tecnico.contatoId,
        nome: textoContato(contato.nome) || tecnico.nome,
        fantasia: textoContato(contato.fantasia) || tecnico.fantasia || "",
        tipoPessoa: tipo,
        cpfCnpj: textoContato(contato.cpfCnpj) || tecnico.cpfCnpj || "",
        contribuinte: textoContato(contato.contribuinte) || tecnico.contribuinte || "0",
        ie: textoContato(contato.ie || contato.rg) || tecnico.ie || "",
        cep: textoContato(contato.cep) || tecnico.cep || "",
        cidade: textoContato(contato.municipio || contato.cidade) || tecnico.cidade || "",
        uf: textoContato(contato.uf).toUpperCase() || tecnico.uf || "",
        endereco: textoContato(contato.endereco) || tecnico.endereco || "",
        numero: textoContato(contato.numero) || tecnico.numero || "",
        complemento: textoContato(contato.complemento) || tecnico.complemento || "",
        bairro: textoContato(contato.bairro) || tecnico.bairro || "",
        celular: temFone ? celular : (tecnico.celular || ""),
        telefone: temFone ? telefone : (tecnico.telefone || ""),
        email: email || tecnico.email || ""
    };
}

export function buscarTecnicoDoContato(contato) {
    if (!contato) {
        return null;
    }
    const lista = listarTecnicosCadastro();
    const ids = [contato.id, contato.tinyId]
        .filter((valor) => valor !== undefined && valor !== null && valor !== "")
        .map(String);
    const porId = lista.find((tecnico) => ids.includes(String(tecnico.contatoId)));
    if (porId) {
        return porId;
    }
    const chave = chaveNome(contato.nome);
    if (!chave) {
        return null;
    }
    return lista.find((tecnico) => chaveNome(tecnico.nome) === chave) || null;
}

function emailParaContato(tecnico, contato, sobrescrever) {
    const email = textoContato(tecnico.email);
    const gerado = email && email.toLowerCase() === slugEmail(tecnico.nome || contato?.nome).toLowerCase();
    if (!email) {
        return sobrescrever ? "" : textoContato(contato?.email);
    }
    if (gerado && !textoContato(contato?.email)) {
        return "";
    }
    return email;
}

function camposIdentidade(contato, tecnico, sobrescrever) {
    const pegar = (valor, atual) => {
        if (sobrescrever) {
            return valor ?? atual ?? "";
        }
        return textoContato(valor) || atual || "";
    };
    const uf = textoContato(pegar(tecnico.uf, contato.uf)).toUpperCase();
    return {
        ...contato,
        nome: textoContato(tecnico.nome) || contato.nome,
        fantasia: pegar(tecnico.fantasia, contato.fantasia),
        tipoPessoa: textoContato(tecnico.tipoPessoa) || contato.tipoPessoa || "PF",
        cpfCnpj: pegar(tecnico.cpfCnpj, contato.cpfCnpj),
        contribuinte: textoContato(tecnico.contribuinte) || contato.contribuinte || "9",
        ie: pegar(tecnico.ie, contato.ie),
        cep: pegar(tecnico.cep, contato.cep),
        municipio: pegar(tecnico.cidade, contato.municipio),
        uf,
        endereco: pegar(tecnico.endereco, contato.endereco),
        numero: pegar(tecnico.numero, contato.numero),
        complemento: pegar(tecnico.complemento, contato.complemento),
        bairro: pegar(tecnico.bairro, contato.bairro),
        telefone: pegar(tecnico.telefone, contato.telefone),
        celular: pegar(tecnico.celular, contato.celular),
        email: emailParaContato(tecnico, contato, sobrescrever)
    };
}

function contatoNovoDeTecnico(tecnico, contatos) {
    const base = contatoVazio();
    return {
        ...camposIdentidade(base, tecnico, true),
        id: proximoId(contatos),
        tipos: ["funcionario"],
        profissao: textoContato(tecnico.cargo) || "Técnico",
        dataCadastro: new Date().toISOString(),
        ativo: tecnico.status !== "inativo" && tecnico.status !== "excluido" && !tecnico.excluido,
        excluido: false
    };
}

export function espelharTecnicosNosContatos(tecnicos, opcoes = {}) {
    const criar = opcoes.criar !== false;
    const sobrescrever = Boolean(opcoes.sobrescrever);
    const contatos = lerContatos().map((contato) => ({ ...contato }));
    const saida = (Array.isArray(tecnicos) ? tecnicos : []).map((tecnico) => {
        const atual = contatoDoTecnico(tecnico, contatos);
        if (atual) {
            const indice = contatos.findIndex((contato) => String(contato.id) === String(atual.id));
            contatos[indice] = camposIdentidade(contatos[indice], tecnico, sobrescrever);
            return { contato: contatos[indice], novo: false };
        }
        if (!criar || !textoContato(tecnico?.nome)) {
            return { contato: null, novo: false };
        }
        const novo = contatoNovoDeTecnico(tecnico, contatos);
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
    const extra = lerExtra();
    extra.tecnicos = extra.tecnicos.map((tecnico) => (
        String(tecnico.contatoId) === String(idAntigo)
            ? { ...tecnico, contatoId: gravado.id }
            : tecnico
    ));
    gravarExtra(extra);
}

export async function publicarContatosTecnicos(espelhos) {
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

function codigoNovo(lista) {
    const nums = lista.map((t) => Number(String(t.codigo || "").replace(/\D/g, "")) || 0);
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
        setor: "setor",
        comissao: "comissao",
        peso: "comissao",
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

function setorDaPlanilha(valor) {
    const texto = chaveColuna(valor);
    return SETORES_OS.find((setor) => chaveColuna(setor.label) === texto || chaveColuna(setor.id) === texto)?.id || "";
}

export function importarPlanilhaTecnicos(texto) {
    const bruto = String(texto || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    const lista = listarBruto().map((tecnico) => ({ ...tecnico }));
    if (!bruto) {
        return { lista: listarTecnicosCadastro(), novos: 0, atualizados: 0, ignorados: 0 };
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
        const setor = setorDaPlanilha(pegar("setor"));
        const patch = {
            nome,
            ...(codigo ? { codigo } : {}),
            ...(pegar("email") ? { email: pegar("email") } : {}),
            ...(telefone ? { telefone } : {}),
            ...(celular ? { celular } : {}),
            ...(pegar("cidade") ? { cidade: pegar("cidade") } : {}),
            ...(pegar("uf") ? { uf: pegar("uf").slice(0, 2).toUpperCase() } : {}),
            ...(pegar("cargo") ? { cargo: pegar("cargo") } : {}),
            ...(setor ? { setor } : {}),
            ...(comissao ? { comissaoPct: numeroComissao(comissao), comissao: numeroComissao(comissao) } : {}),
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
        const idx = lista.findIndex((tecnico) => (
            (codigo && String(tecnico.codigo || "").toLowerCase() === codigo.toLowerCase())
            || chaveNome(tecnico.nome) === chaveNome(nome)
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
            cargo: patch.cargo || "Técnico",
            setor: patch.setor || "PRODUCAO",
            comissaoPct: patch.comissaoPct ?? 8,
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
    tocados.forEach((item) => persistirTecnico(item));
    const espelhos = espelharTecnicosNosContatos(tocados, { sobrescrever: false });
    espelhos.forEach((espelho, indice) => {
        if (espelho?.contato && tocados[indice] && String(tocados[indice].contatoId || "") !== String(espelho.contato.id)) {
            persistirTecnico({ ...tocados[indice], contatoId: espelho.contato.id });
        }
    });
    if (espelhos.some((espelho) => espelho.contato)) {
        publicarContatosTecnicos(espelhos);
    }
    return { lista: listarTecnicosCadastro(), novos, atualizados, ignorados };
}

export function faixaComissaoPorDesconto(pctDesconto) {
    const pct = Math.max(0, Number(pctDesconto) || 0);
    return FAIXAS_COMISSAO_TECNICO.find((f) => pct >= f.min && pct < f.max) || FAIXAS_COMISSAO_TECNICO[0];
}

export function descontoDaForma(forma) {
    return Number(DESCONTO_FORMA[forma] || 0);
}

export function precoPelaLista(produto, lista) {
    if (lista === "Atacado" && Number(produto?.precoAtacado) > 0) {
        return Number(produto.precoAtacado);
    }
    if (lista !== "Atacado" && emPromocao(produto)) {
        return precoVigente(produto);
    }
    const preco = Number(produto?.preco || 0);
    const fator = FATOR_LISTA[lista] || 1;
    return Math.round(preco * fator * 100) / 100;
}

export function setorPorStatus(status) {
    const codigo = String(status || "EM_ABERTO")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "_");
    const mapa = {
        EM_ABERTO: "EM_ABERTO",
        ABERTA: "EM_ABERTO",
        ABERTO: "EM_ABERTO",
        ARTE: "ARTE",
        AJUSTE_ARTE: "ARTE",
        EM_ANDAMENTO: "ARTE",
        PRODUCAO: "ARTE",
        APROVADO: "ARTE",
        APROVADA: "ARTE",
        ACABAMENTO: "CONFERENCIA",
        CONFERENCIA: "CONFERENCIA",
        ORCAMENTO: "AGUARDANDO_APROVACAO",
        NAO_APROVADA: "AGUARDANDO_APROVACAO",
        AGUARDANDO_APROVACAO: "AGUARDANDO_APROVACAO",
        PRONTO: "CONCLUIDO",
        SERVICO_CONCLUIDO: "CONCLUIDO",
        CONCLUIDO: "CONCLUIDO",
        FINALIZADA: "FINALIZADA",
        FINALIZADO: "FINALIZADA",
        ENTREGUE: "ENVIADO",
        ENVIADO: "ENVIADO",
        CANCELADA: "CANCELADA",
        CANCELADO: "CANCELADA"
    };
    const id = mapa[codigo] || codigo;
    return SETORES_OS.find((s) => s.status === id || s.id === id) || SETORES_OS[0];
}
