/** Espelho Olist `/relatorios_sistema?id=6` (scrape 2026-12-14). */

export const RELATORIOS_SISTEMA_ID_SERVICOS = 6;

/** Grupos laterais (sidebar-grupos / nav-pills). */
export const GRUPOS_RELATORIOS_SERVICOS = [
    { id: "contratos", nome: "Contratos" },
    { id: "notas-servico", nome: "Notas de Serviço" },
    { id: "ordens-servico", nome: "Ordens de Serviço" }
];

/** Itens list-group-item.rel-report por grupo. */
export const RELATORIOS_SERVICOS = [
    {
        id: "contrato-inicio-termino",
        grupo: "contratos",
        nome: "Início e Término de Contratos",
        descricao: "Consulte os contratos conforme suas datas de início e término.",
        rota: "/relatorio_contrato_inicio_termino"
    },
    {
        id: "contrato-inicio-termino-mes",
        grupo: "contratos",
        nome: "Início e Término de Contratos por Mês",
        descricao: "Consulte os contratos agrupados por mês.",
        rota: "/relatorio_contrato_inicio_termino_agrupado_mes"
    },
    {
        id: "notas-servico",
        grupo: "notas-servico",
        nome: "Relatório de Notas de Serviço",
        descricao: "Consulte as notas fiscais de serviços emitidas.",
        rota: "/relatorio_notas_fiscais_servico"
    },
    {
        id: "ordens-servico",
        grupo: "ordens-servico",
        nome: "Relatório de Ordens de Serviço",
        descricao: "Consulte as ordens de serviço registradas no sistema.",
        rota: "/relatorio_ordens_servico"
    }
];

/** Menu "outros relatórios" (módulos). */
export const OUTROS_RELATORIOS = [
    { nome: "Cadastros", rota: "/relatorio/cadastros" },
    { nome: "Vendas", rota: "/relatorio/vendas" },
    { nome: "Finanças", rota: "/relatorio/financas" },
    { nome: "Suprimentos", rota: "/relatorio/suprimentos" },
    { nome: "Início", rota: "/relatorio/inicio" },
    { nome: "Serviços", rota: "/relatorios_sistema?id=6" }
];

export function relatoriosDoGrupo(grupoId) {
    return RELATORIOS_SERVICOS.filter((r) => r.grupo === grupoId);
}

export function relatorioPorRota(pathname) {
    const path = String(pathname || "").replace(/\/$/, "");
    return RELATORIOS_SERVICOS.find((r) => r.rota === path) || null;
}
