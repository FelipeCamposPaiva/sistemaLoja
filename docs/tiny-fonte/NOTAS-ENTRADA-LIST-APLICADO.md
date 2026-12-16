# Notas de Entrada — espelho Olist `#list`

Captura: `2026-12-09` · URL `https://erp.olist.com/notas_entrada#list`

## Artefatos

- `NOTAS-ENTRADA-LIST-DUMP.json` — estilos computados, abas, colunas, botões, storage
- `NOTAS-ENTRADA-LIST-CSS.json` — snippets same-origin
- `NOTAS-ENTRADA-LIST-DOM.json` — esqueleto DOM
- `capturas/notas-entrada-list.png` / `notas-entrada-list-viewport.png`

## Config Olist (localStorage)

```json
filters_page_notas_entrada → últimos 30 dias + ordenação data emissão desc + situação todas
```

## Tokens aplicados em `frontend/src/styles/pages/notas-entrada.css`

| Token | Valor |
|---|---|
| Fundo página | `#202020` |
| Texto | `#f5f5f5` / muted `#a1a1a1` |
| Linha tabela | `#3d3d3d` |
| Primary | `#0a4ee4` |
| Botão pill | h `32px`, radius `19px` |
| Título | `20px` / `600` |
| Abas | `15px` / padding `10px 20px`, active underline branco |
| TH | `14px` muted, padding `10px 6px` |

## Layout

1. Crumb + ações (buscador / importar xml / incluir / mais ações)
2. Título **Notas Fiscais de Entrada**
3. Busca + período + data de emissão + filtros
4. Abas situação com contagem
5. Tabela: check · ⋯ · Nº · Data emissão · Remetente · UF · Valor · Marcadores · Integrações
6. Rodapé: quantidade / valor total (R$)
