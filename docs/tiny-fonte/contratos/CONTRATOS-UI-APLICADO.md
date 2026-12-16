# Contratos — espelho Olist aplicado no ERP

Captura: `2026-12-14` · URL `https://erp.olist.com/contratos#list` / `#add`

## Spec listagem (aplicada)
- Breadcrumb `Início » Serviços » Contratos`; título `Contratos de serviço`.
- Ações: Imprimir · Incluir contrato · Mais ações.
- Pesquisa + popover Filtros (cliente, marcador, período).
- Abas com indicador colorido e contagem abaixo; filtro ATRASO.
- Colunas na ordem da spec; ordenação; paginação; seleção.
- Rodapé recolhível com totais da seleção.
- Menu linha: Visualizar · Editar · Duplicar · Imprimir · Gerar contas · Encerrar · Excluir.

## Artefatos

- `CONTRATOS-UI-LIST.json` / `CONTRATOS-UI-ADD.json` — DOM, botões, estilos
- `CONTRATOS-UI-FORM.json` — 53 campos do formulário
- `CONTRATOS-ACOES.json` / `CONTRATOS-BOTOES.json` — mapa de ações
- `CONTRATOS-UI-CSS.json` — snippets CSS
- `CONTRATOS-BOTOES.md` — tabela humana botão → efeito
- `capturas/contratos-ui-*.png`

## Front Tem de Tudo

| Peça | Arquivo |
|---|---|
| Página | `frontend/src/pages/servicos/ContratosServicos.jsx` |
| CSS | `frontend/src/styles/pages/contratos-servicos.css` |
| Constantes | `frontend/src/constants/contratosServico.js` |
| Service | `frontend/src/services/contratosServico.service.js` |
| Rota | `/contratos#list` · `#add` · `#edit/{id}` (alias `/contratos_servicos`) |

## Tokens CSS (`contratos-servicos.css`)

| Token | Valor Olist |
|---|---|
| Fundo página / shell-content | `#202020` |
| Surface / input | `#1c1c1c` / `#141414` |
| Texto | `#f5f5f5` · título `#fcfbf8` · muted `#a1a1a1` · linha tabela `#cfcfcf` |
| Linha | `#3d3d3d` |
| Primary | `#0a4ee4` (hover `#1a5ef0`) |
| Link | `#60a5fa` |
| Botão pill | h `32px`, radius `19px`, border `#454545` |
| Título | `20px` / `600` / padding-bottom `20px` |
| Abas | `15px` / padding `10px 20px`, active underline branco |
| Campo | h `36px`, radius `6px`, focus ring primary |
| Fonte | Plus Jakarta Sans |

## Layout listagem (espelho screenshot Olist)

1. Crumb `início » serviços » contratos`  
2. **imprimir** · **incluir contrato** · **⋯ mais ações**  
3. Título **Contratos de serviço**  
4. Busca `Pesquise por cliente` (ícone à direita) + **filtros**  
5. Abas lowercase + dots coloridos + contagem (`01`)  
6. Tabela: check · ⋯ · Descrição · Cliente · Data contrato · Dia vencimento · Último pagamento · Nº contas em aberto · Valor · Marcadores  
7. Rodapé: `quantidade` / `valor total (R$)`  


## Layout formulário

1. voltar + crumb  
2. Título **Contrato** / seção Dados do contrato  
3. Grid 4 colunas: cliente · descrição+situação · data/valor/vencimento/dia · periodicidade/categoria · forma recebimento  
4. Seção **Nota Fiscal de Serviço** (emitir NF)  
5. “exibir dados adicionais” → fiscal + renovação/reajuste  
6. **salvar** / **cancelar**  
7. **Anexos** (procurar arquivo ≤2Mb) + **Marcadores**
