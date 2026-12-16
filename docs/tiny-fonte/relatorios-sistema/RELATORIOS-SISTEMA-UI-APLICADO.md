# Relatórios sistema id=6 — espelho Olist aplicado

Captura: `2026-12-14` · URL `https://erp.olist.com/relatorios_sistema?id=6`

## Artefatos

- `RELATORIOS-SISTEMA-UI.json` / `RELATORIOS-SISTEMA-UI-DETAIL.json`
- `RELATORIOS-SISTEMA-ACOES.json` / `RELATORIOS-SISTEMA-BOTOES.json` / `.md`
- `RELATORIOS-SISTEMA-UI-CSS.json` / `RELATORIOS-SISTEMA-UI-NETWORK.json`
- `capturas/relatorios-sistema-ui*.png`

## Front Tem de Tudo

| Peça | Arquivo |
|---|---|
| Hub | `frontend/src/pages/servicos/RelatoriosSistema.jsx` |
| Runner | `frontend/src/pages/servicos/RelatorioServicoRunner.jsx` |
| CSS | `frontend/src/styles/pages/relatorios-sistema.css` |
| Constantes | `frontend/src/constants/relatoriosSistema.js` |
| Rota hub | `/relatorios_sistema?id=6` (alias `/relatorios_servicos`) |

## Layout hub

1. Crumb `início › serviços › relatorios`
2. **outros relatórios** (menu módulos)
3. Título **Relatórios de Serviços** + subtítulo
4. Banner Lis + **Criar relatório com a Lis**
5. Sidebar grupos: Contratos · Notas de Serviço · Ordens de Serviço
6. Lista `rel-report` por grupo

## Relatórios linkados

- `/relatorio_contrato_inicio_termino`
- `/relatorio_contrato_inicio_termino_agrupado_mes`
- `/relatorio_notas_fiscais_servico`
- `/relatorio_ordens_servico`
