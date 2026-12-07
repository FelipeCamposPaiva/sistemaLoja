# Book — ERP Tem de Tudo

Documentação viva do monorepo `sistemaLoja` / pasta local `C:\Projetos\ERP-TemDeTudo`.  
Atualizado em **2026-12-06** (branch `20261206`) — cut-over Olist + bind front + wiki por serviço.

## Sumário

| Cap. | Arquivo | Conteúdo |
|------|---------|----------|
| 0 | [goals.md](goals.md) | Objetivos, definição de “pronto” e prioridades |
| 1 | [01-visao-geral.md](01-visao-geral.md) | Stack, repos, portas, estrutura |
| 2 | [02-andamento-frontend.md](02-andamento-frontend.md) | O que o front já cobre e o que é stub |
| 3 | [03-andamento-backend.md](03-andamento-backend.md) | Controllers/API prontos e lacunas |
| 4 | [04-faltando.md](04-faltando.md) | Checklist do que falta para fechar front e back |
| 5 | [05-infra-deploy.md](05-infra-deploy.md) | Apache, backups, build Vite/Spring |

## Leitura rápida

- **Objetivo do produto:** ERP de varejo + serviços (cadastros, estoque, compras, PDV, financeiro, OS/produção, e-commerce/loja, RH/ponto).
- **Estado geral:** núcleo operacional avançado; fiscal SEFAZ, cobrança bancária real, multiempresa e vários itens de menu ainda são UI local / stub.
- **Repo:** https://github.com/FelipeCamposPaiva/sistemaLoja  
- **Wiki:** [Home](https://github.com/FelipeCamposPaiva/sistemaLoja/wiki) · serviços detalhados no menu lateral da wiki.

## Como atualizar este book

1. Ao fechar um módulo de verdade (API + tela sem `Modulo`/localStorage), mova o item de “faltando” para “feito” em `02`/`03` e risque em `04`.
2. Mantenha `goals.md` com a meta da sprint/branch atual.
3. Não grave senhas, tokens nem dumps crus aqui — backups ficam em `backups/mysql/`.
