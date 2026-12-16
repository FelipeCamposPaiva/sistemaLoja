# Contratos — mapa de botões e ações (Olist)

Fonte: `https://erp.olist.com/contratos#list` / `#add` · captura 2026-12-14  
JSON: `CONTRATOS-BOTOES.json`, `CONTRATOS-ACOES.json`, `CONTRATOS-UI-FORM.json`  
PNGs: `capturas/contratos-ui-*.png`

## Topo (listagem)

| Botão | Destino / UI | O que faz | Como (Olist) |
|---|---|---|---|
| **Incluir contrato** | `#add` | Abre ficha nova | `incluirContrato()` |
| **Ações** | dropdown | Menu secundário (abaixo) | `.btn-menu-acoes` |

## Menu Ações

| Item | Classe / fn | Efeito |
|---|---|---|
| Imprimir relatório | `act-relatorio` / `imprimirRelatorioContratos` | Relatório da listagem |
| Relatório de início e término de contratos | `act-relatorio-inicio-termino` | Pacote relatório |
| Relatório de início e término … por mês | `act-relatorio-inicio-termino-mes` | Pacote relatório mensal |
| Valores adicionais | `listarValoresAdicionaisContrato` | Add-ons do contrato |
| Ver cobranças | `consultarCobrancasContrato` | Títulos vinculados |
| Marcadores | — | Marcadores do objeto |
| Excluir contratos | `act-excluir` / `excluirContratos` | Exclusão em lote |
| Alterar marcadores | `incluirMarcadoresLoteContratos()` | Lote de marcadores |

## Filtros / abas

| Controle | Comportamento |
|---|---|
| Busca | cliente / descrição |
| filtros | painel (cliente, marcador, vendedor) |
| limpar filtros | reseta |
| Abas | Todos · Ativos · Ativos c/ contas em atraso · Demonstração · Inativos · Isentos · Baixados · Encerrados |

## Linha / ficha

| Ação | Função Olist |
|---|---|
| editar | `editarContrato` → `#edit/{id}` |
| gerar cobranças | `gerarCobrancasContrato` |
| ver cobranças | `consultarCobrancasContrato` |
| valores adicionais | `salvarValorAdicionalContrato` / listar |
| excluir | `excluirContratos` |

## Formulário `#add` (rodapé)

| Botão | onclick |
|---|---|
| **salvar** | `salvarContrato()` |
| **cancelar** | `cancelarEdicao(true)` |
| **voltar** | `cancelarEdicao()` |
| dados do cliente | `incluirEditarContatoRapido()` |
| exibir / ocultar | `exibirOcultarDadosAdicionais()` |

## Funções globais relevantes (window)

`incluirContrato`, `editarContrato`, `salvarContrato`, `excluirContratos`, `gerarCobrancasContrato`, `consultarCobrancasContrato`, `imprimirRelatorioContratos`, `incluirMarcadoresLoteContratos`, `paginarContratos`, `obterFiltrosContratos`, `xajax_obterContrato`, `xajax_salvarContrato`, …
