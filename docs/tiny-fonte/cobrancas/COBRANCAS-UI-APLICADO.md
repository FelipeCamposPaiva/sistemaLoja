# Cobranças — espelho Olist aplicado no ERP

Captura: `2026-12-14` · URL `https://erp.olist.com/cobrancas#list`

## Artefatos

- `COBRANCAS-UI-LIST.json` / `COBRANCAS-UI-ADD.json`
- `COBRANCAS-ACOES.json` / `COBRANCAS-BOTOES.json` / `COBRANCAS-BOTOES.md`
- `COBRANCAS-UI-FORM.json` · `COBRANCAS-UI-CSS.json` · `COBRANCAS-UI-NETWORK.json`
- `capturas/cobrancas-ui-*.png`

## Front Tem de Tudo

| Peça | Arquivo |
|---|---|
| Página | `frontend/src/pages/servicos/Cobrancas.jsx` |
| CSS | `frontend/src/styles/pages/cobrancas.css` |
| Constantes | `frontend/src/constants/cobrancas.js` |
| Service | `frontend/src/services/cobrancas.service.js` |
| Rota | `/cobrancas#list` (alias `/cobrancas_servicos`) |

## Layout listagem

1. Crumb `início > serviços > cobranças`  
2. **enviar boletos do mês** · **gerar cobranças do período** · **mais ações**  
3. Título **Cobranças de contratos de serviço**  
4. Busca `Pesquise por cliente` · mês (competência) · filtros  
5. Abas: Todas · Abertas · Pagas · Canceladas  
6. Tabela ou empty state (“Sem cobranças geradas para o mês.”)  
7. Rodapé quantidade / valor total (quando houver itens)  

## Menu ações

enviar boletos deste mês por e-mail · Excluir faturamento do mês · Gerar nota · Imprimir boletos · Excluir cobranças  

## Tokens CSS

| Token | Valor |
|---|---|
| Fundo | `#202020` |
| Campos | `#252525` |
| Bordas | `#3D3D3D` |
| Primary | `#0755E9` |
| Fonte | Plus Jakarta Sans |
