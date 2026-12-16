# Notas de Serviço — espelho Olist aplicado no ERP

Captura: `2026-12-14` · URL `https://erp.olist.com/notas_servico#list` / `#add`

## Artefatos

- `NOTAS-SERVICO-UI-LIST.json` / `NOTAS-SERVICO-UI-ADD.json`
- `NOTAS-SERVICO-UI-FORM.json` — labels do formulário NFS-e
- `NOTAS-SERVICO-ACOES.json` / `NOTAS-SERVICO-BOTOES.json`
- `NOTAS-SERVICO-BOTOES.md`
- `capturas/notas-servico-ui-*.png`

## Front Tem de Tudo

| Peça | Arquivo |
|---|---|
| Página | `frontend/src/pages/servicos/NotasServico.jsx` |
| CSS | `frontend/src/styles/pages/notas-servico.css` |
| Constantes | `frontend/src/constants/notasServico.js` |
| Service | `frontend/src/services/notasServico.service.js` |
| Rota | `/notas_servico#list` · `#add` · `#edit/{id}` (alias `/notas_servicos`) |

## Layout listagem (especificação)

1. Alerta config NFS-e (faixa âmbar)  
2. Crumb `início > serviços > notas de serviço`  
3. **Imprimir** · **Enviar pendentes** · **Incluir nota fiscal** · ⋯  
4. Título **Notas de serviço** (22px / bold / branco)  
5. Busca `Pesquise por cliente ou número` · período · filtros · limpar  
6. Abas: Todas · Pendentes · Emitidas · Canceladas  
7. Tabela: seleção · Número · Cliente · Data de emissão · Competência · Valor · Situação · Ações  
8. Empty state: cartão central borda azul + ilustração  
9. Rodapé ajuda: *Ficou com alguma dúvida? / Acesse a ajuda do ERP.*  

## Tokens CSS (spec)

| Token | Valor |
|---|---|
| Fundo | `#202020` |
| Campos | `#252525` |
| Bordas | `#3D3D3D` |
| Texto | `#FFFFFF` / muted `#A6A6A6` |
| Primary | `#0755E9` |
| Pendente / Emitida / Cancelada | `#F0C400` / `#48D98B` / `#A0A0A0` |
| Fonte | Plus Jakarta Sans |
