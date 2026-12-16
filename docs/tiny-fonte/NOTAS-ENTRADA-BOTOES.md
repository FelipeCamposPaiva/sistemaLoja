# Notas de Entrada — mapa de botões (Olist)

Fonte: `https://erp.olist.com/notas_entrada#list` · captura 2026-12-09  
JSON: `NOTAS-ENTRADA-BOTOES.json`, `NOTAS-ENTRADA-BOTOES-NAV.json`, `NOTAS-ENTRADA-BOTOES-LINHA.json`  
PNGs: `capturas/notas-entrada-botoes/`

## Topo (featured actions)

| Botão | Para onde vai | O que faz | Como |
|---|---|---|---|
| **buscador de notas** | `/distribuicao_dfe` | Abre DistDFe (manifestação / XMLs SEFAZ) | Navegação SPA + `DistDFe\DistribuicaoDFe/obterTotalizadoresListagem`, `ImportacaoDfeConfig/...` |
| **importar xml** | fica em `#list` | Abre painel **Importar XML** (NF-e / CT-e / Ambos, até 50 arquivos, marcadores) | `NotaFiscal\ImportarXmlArquivo/obterLimiteArquivos` + `obterParametroCfopCTe` |
| **incluir nota fiscal** | `#add` | Formulário nova nota de entrada | `POST .../incluirNotaFiscal` + `inicializarArraySts` |
| **mais ações** | dropdown local | Lista ações secundárias (abaixo) | CSS `.btn-menu-acoes` |

## Mais ações

| Item | Destino / UI | Como |
|---|---|---|
| enviar notas pendentes | permanece `#list` (ação em lote) | (menu listado; click flaky no scrape) |
| imprimir DANFEs autorizadas | `#list` | `POST .../obterIdsDanfesAutorizadas` → impressão |
| importar XML | painel Importar XML | mesmos serviços de importar xml |
| importação de XMLs em lote | `#list` (fluxo lote) | item do menu |
| buscador de notas | `/distribuicao_dfe` | igual ao botão do topo |
| imprimir relatório | `#` (reload list/print) | print/relatório da listagem |
| inutilizar numeração | `/nfe_inutilizacao` | tela dedicada |
| ativar o modo de contingência NFe | `#list` + template | carrega `form.nfe.ativar.contingencia` |
| exportar notas fiscais | `#` | export da listagem filtrada |

## Filtros / chips

| Controle | Comportamento | API |
|---|---|---|
| Últimos 30 dias | toggle período (`item-per filter-apply`) | `listarNotasFiscais` |
| data de emissão | campo de ordenação (`item-ordem-campo`) | `listarNotasFiscais` |
| filtros | abre painel de filtros | — |
| limpar filtros | reseta e relista | `listarNotasFiscais` |
| Abas todas/pendentes/registradas/emitidas/canceladas | filtra por situação | `listarNotasFiscais` + `obterTotalizadoresPorSituacao` |

Config localStorage Olist: `filters_page_notas_entrada` = últimos 30 + ordenação data emissão desc + situação.

## Linha da tabela

Estrutura real da row:

1. checkbox (`data-id`, `data-situacao`, `data-modelo=55`…)
2. **`button.button-navigate`** (⋯ / context menu `#jqContextMenu.listaMenu`) — **não é link no Nº**
3. Nº (texto)
4. Data emissão · Remetente · UF · Valor
5. Marcadores
6. Integrações (badges): **E** estoque · **C** contas · **P** preços · **M** manifestação (`distribuicao_dfe.php#/?idNotaFiscal=…`) · **CC** conferência
7. LED situação (ex.: cinza = Registrada)
8. footable toggle

| Ação | Destino / UI | Como |
|---|---|---|
| Abrir ficha (Nº / navigate) | `#edit/{idNota}` ex. `#edit/963782372` | hash edit |
| Badge **M** | DistDFe / detalhe da nota | link `distribuicao_dfe.php#/?idNotaFiscal=` |

### Menu ⋯ (`button-navigate` → `#jqContextMenu`)

Itens observados:

| Item | Efeito observado | Serviço |
|---|---|---|
| manifestação | Modal “Manifestação do destinatário a Sefaz” (ciência/confirma/desconhece…) | `obterAberturaManifestacaoNotaFiscal`, `DistribuicaoDFe/obterDetalhePorId` |
| estornar contas | (item do menu; depende de badge C) | estorno contas a pagar |
| estornar estoque | (item do menu; depende de badge E) | estorno estoque |
| formação de preços | fluxo preços a partir da NF | — |
| tags de produtos | tags nos itens | — |
| gerenciar vínculo com ordem de compra | vínculo OC | — |
| enviar para conferência de compra | manda p/ conferência | — |
| clonar nota | clona entrada | — |
| devolver | devolução | — |
| clonar para saída | gera NF saída | — |
| excluir nota | exclui | — |
| inutilizar numeração | (também no mais ações → `/nfe_inutilizacao`) | — |
| imprimir etiquetas | Modal etiquetas (Pimaco etc.) | `ImpressaoEtiqueta/obterDadosProdutosPorIdNota`, `obterEtiquetasDisponiveis` |
| outras opções | submenu | — |
| marcadores | editar marcadores da nota | — |

## Serviços centrais da listagem

- `POST /services/notas.fiscais.server/1/listarNotasFiscais`
- `POST /services/notas.fiscais.server/2/NotaFiscal/obterTotalizadoresPorSituacao`
- Import XML: `.../NotaFiscal\ImportarXmlArquivo/*`
- DistDFe: `.../DistribuicaoDFe/*`
