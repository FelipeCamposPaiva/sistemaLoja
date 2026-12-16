const ROTAS={

LOGIN:"/login",

LOJA:"/loja",

LOJA_ADMIN:"/loja-admin",

INDICE:"/index",

DASHBOARD:"/dashboard",

DETALHES_VERSAO:"/detalhes_versao",

CLIENTES:"/contatos",

FORNECEDORES:"/fornecedores",

PRODUTOS:"/produtos",

CADASTRO_SERVICOS:"/servicos#list",

MARCAS:"/marcas#list",

VENDEDORES:"/vendedores#list",

MOVEIS:"/moveis",

MAQUINAS:"/maquinas",

ESTOQUE:"/estoque",

AUDITORIA_ESTOQUE:"/estoque/auditoria",

DASHBOARD_SUPRIMENTOS:"/dashboard#/estoque",

ORDENS_COMPRA:"/pedidos_compra",

NECESSIDADES_COMPRA:"/relatorio_necessidade_compra",

GIRO_ESTOQUE:"/giro_estoque",

FCI:"/fci#list",

NOTAS_ENTRADA:"/notas_entrada",

SERVICOS_TOMADOS:"/servicos_tomados#/",

COMPRAS:"/compras",

PEDIDOS:"/pedidos",

PEDIDO_VENDA:"/vendas",

NOTAS_FISCAIS:"/notas_fiscais#list",

NOTAS_FISCAIS_CONSUMIDOR:"/notas_fiscais_consumidor#list",

SEPARACAO:"/separacao",

EXPEDICAO:"/expedicao",

DEVOLUCOES:"/devolucoes",

DASHBOARD_EXPEDICAO:"/dashboard#/expedicao",

CONTAS_RECEBER:"/contas-receber",

CONTAS_PAGAR:"/contas-pagar",

BALANCO_PATRIMONIAL:"/balanco-patrimonial",

BALANCETE:"/balancete",

JUROS_MULTA:"/configuracoes/juros-multa",

COBRANCA_BANCARIA:"/cobranca-bancaria",

ORCAMENTOS:"/orcamentos_servicos",

ORDEM_SERVICO:"/ordem_servicos",

TECNICOS:"/tecnicos#list",

RELATORIO_TECNICOS:"/ordem_servicos/relatorio-tecnicos",

RELATORIOS_SERVICOS:"/relatorios_sistema?id=6",
RELATORIOS_SISTEMA:"/relatorios_sistema",

CONTRATOS_SERVICOS:"/contratos",

COBRANCAS_SERVICOS:"/cobrancas",

NFS:"/notas_servico",

PRODUCAO:"/ordem_producao",

PAINEL_PRODUCAO:"/painel_ordem_servicos",

FINANCEIRO:"/financeiro",

AGENDA:"/home_agenda",

MINHA_CONTA:"/dados_conta",

EMPRESA:"/empresa",

DADOS_USUARIO:"/dados_usuario",

USUARIOS_SISTEMA:"/usuarios_sistema",

SERVIDOR_EMAIL:"/configuracoes_servidor_email",

ENVIO_DOCUMENTOS:"/parametros_envio_doc_geral",

ETIQUETAS:"/configuracoes_etiquetas#list",

AGENDA_CONFIG:"/configuracoes_agenda",

INTERFACE_USUARIO:"/interface_usuario",

NOTIFICACOES:"/configuracoes_notificacoes",

PRINT_NODE:"/configuracoes_print_node",

MULTI_EMPRESAS:"/multi_empresas",

SISTEMA:"/sistema",

APLICATIVOS_API:"/aplicativos_api",

TOKEN_API:"/configuracoes_api_web_services",

CONFIGURACOES_API:"/configuracoes_api",

WEBHOOKS:"/configuracoes_webhooks_empresa",

INTEGRACOES:"/integracoes",

INTEGRACOES_NOVA:"/integracoes/nova",

FERRAMENTAS:"/ferramentas_geral",

PONTO:"/ponto",

FUNCIONARIOS:"/funcionarios",

FERIAS:"/ferias",

RH:"/rh",

HOLERITE:"/holerite",

GUIAS:"/guias",

RH_DOCUMENTOS:"/rh-documentos",

COMISSOES:"/comissoes",

PDV:"/pdv",

PROMOCOES:"/relatorio_produtos_lista_precos?reajustar_precos=1",

REAJUSTE_PRECOS:"/relatorio_produtos_lista_precos?reajustar_precos=1",

CRM:"/crm",

RELATORIOS:"/relatorios",

PROBLEMAS_FISCAIS:"/relatorio_produtos_problemas_fiscais",

PRECOS_ANUNCIO:"/precos_anuncio",

RELATORIO_GRUPO:"/relatorio",

CONFIGURACOES:"/preferencias_geral",

INVENTARIO:"/inventario",

LOCALIZACOES:"/localizacoes",

EMBALAGENS:"/embalagens#list",

AUDITORIA:"/auditoria"

};

function chaveContato(contato) {
    const objeto = contato && typeof contato === "object" ? contato : null;
    const chave = objeto ? (objeto.tinyId || objeto.id) : contato;
    if (chave === undefined || chave === null || chave === "") {
        return "";
    }
    return encodeURIComponent(chave);
}

export function rotaContato(contato) {
    const chave = chaveContato(contato);
    return chave ? `/contatos#/view/${chave}` : "/contatos#/";
}

export function rotaContatoEditar(contato) {
    const chave = chaveContato(contato);
    return chave ? `/contatos#/edit/${chave}` : "/contatos#/add";
}

export function rotaTornarVendedor(contato) {
    const chave = chaveContato(contato);
    return chave ? `/vendedores#transform/${chave}` : "/vendedores#/add";
}

export function rotaVendedor(vendedor) {
    const id = vendedor?.id;
    return id ? `/vendedores#/view/${encodeURIComponent(id)}` : "/vendedores#list";
}

export function rotaVendedorEditar(vendedor) {
    const id = vendedor?.id;
    return id ? `/vendedores#/edit/${encodeURIComponent(id)}` : "/vendedores#/add";
}

export function rotaTornarTecnico(contato) {
    const chave = chaveContato(contato);
    return chave ? `/tecnicos#transform/${chave}` : "/tecnicos#/add";
}

export function rotaTecnico(tecnico) {
    const id = tecnico?.id;
    return id ? `/tecnicos#/view/${encodeURIComponent(id)}` : "/tecnicos#list";
}

export function rotaTecnicoEditar(tecnico) {
    const id = tecnico?.id;
    return id ? `/tecnicos#/edit/${encodeURIComponent(id)}` : "/tecnicos#/add";
}

export default ROTAS;