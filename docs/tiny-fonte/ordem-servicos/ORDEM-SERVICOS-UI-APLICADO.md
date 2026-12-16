# Ordens de serviço — UI Olist aplicada

Captura: `2026-12-14` · scrape autenticado (`TINY_USER`/`TINY_PASS`) · `https://erp.olist.com/ordem_servicos#list` / `#add`

## Artefatos
- `docs/tiny-fonte/ordem-servicos/` — LIST/ADD/FORM/CSS/NETWORK/ACOES/BOTOES + capturas

## Front
| Peça | Arquivo |
|---|---|
| Listagem | `frontend/src/pages/servicos/OS/OrdemServico.jsx` |
| Formulário | `frontend/src/pages/servicos/OS/NovaOS.jsx` |
| CSS Olist | `frontend/src/styles/pages/ordem-servicos.css` |
| Constantes / API map | `frontend/src/constants/ordensServico.js` |
| Rota | `/ordem_servicos#list` · `#add` · `#edit/:id` |

## Spec listagem (aplicada)
- Breadcrumb `início » serviços » ordens de serviço`
- Imprimir · Incluir ordem de serviço · **ações** (⋯) — espelho Olist live
- Pesquisa + popup período + popup filtros (fecha ao clicar fora)
- Abas primárias + overflow **mais** (serviço concluído / canceladas / finalizadas)
- Contagem centrada sob o rótulo; swatches “alterar situação” estilo Olist (check na atual, anel azul no hover, tip singular tipo “Não aprovada”)
- Colunas: checkbox · ⋯ · Nº · Data · Prevista · Conclusão · Cliente · Fantasia · Total · Equipamento · Marcadores · Integrações
- Menu linha + ações em massa (lançar contas/estoque, finalizar, alterar situação…)
- Drawer “Marcadores” Olist (campo + “Separados por vírgula ou tab” + salvar) no lugar de `prompt`
- Drawer “Excluir ordem de serviço” Olist (confirmação + excluir/cancelar) no lugar de `confirm`
- Rodapé Olist: valor acima + rótulo abaixo (`quantidade` / `valor total (R$)`) + chevron totalizadores
- Popup “por período” Olist: pills com borda azul ativa, nav do dia `dd/mm/aaaa` com setas, aplicar/cancelar
- Barra massa Olist: `NN de MM Ordens` + finalizar/imprimir/NF/excluir + menu “mais ações…”
- Imprimir em massa → PDF Olist `… Ordens de serviço multipla.pdf` (uma OS completa por página)

## Spec formulário (aplicada — scrape FORM 2026-12-14)
Campos persistidos em `detalhes` JSON (sem migration):
- Equipamento · Nº de série · Problema
- Observações do recebimento
- Data de entrada (`dataAbertura`) · Data de início (`dataInicio`) · Prevista · Hora · Conclusão
- Orçar · Orçado (nível OS, além do Orçar por item)
- Demais blocos já existentes: cliente, lista preço, serviços/peças, obs, vendedor/técnico, pagamento, anexos

## Backend
- Sem migration nova; campos extras via `detalhes`
- PUT continua com merge (`mesclar`) para não zerar nulls
- Estoque: `consumir` + `produtoId` nos itens

## Validação
- `npm run build` OK (2026-12-14)
- Scrape live Olist autenticado OK
- Lacunas conscientes: estornar contas/estoque (API não comprovada); NF/NFS só navegam com `?os=`; pager server-side não existe no Olist scrape (client-side como espelho)
