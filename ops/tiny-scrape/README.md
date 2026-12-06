# Tiny / Olist — scrape Playwright (Edge)

Login em `https://erp.tiny.com.br/` (Keycloak → `https://erp.olist.com/`) e captura de menus por módulo.

## Setup

```powershell
cd ops/tiny-scrape
npm install
npx playwright install chromium   # fallback se Edge não existir
copy .env.example .env            # preencher TINY_USER / TINY_PASS
```

`.env` está no `.gitignore` — **não** commitá-lo.

## Uso

```powershell
cd C:\Projetos\ERP-TemDeTudo\ops\tiny-scrape
# opcional sobrescrever:
# $env:TINY_HEADLESS = "0"
node scrape-tiny.mjs
node scrape-tiny.mjs --menu-only
```

## Saída

Pasta versionável: `docs/tiny-fonte/`

| Arquivo | Conteúdo |
|---|---|
| `menu.json` | Menus por módulo + hrefs |
| `menu-servicos.json` | Mapa Tiny → nosso ERP |
| `volumes.json` | Contagens (contatos, pedidos…) |
| `ALCANCE-MIGRACAO.md` | O que migrar para Spring/Apache |
| `capturas/` | PNG (gitignored) |
| `storage-state.json` | Sessão Playwright (gitignored) |

## Escopo

Referência para migração Tiny → ERP Tem de Tudo. Uso só na conta autorizada.
