# Loja Integrada — conector Tem de Tudo

## Credenciais locais (não versionar)

Arquivo `ops/loja-integrada/.env`:

```properties
LI_EMAIL=...
LI_PASSWORD=...
LI_API_KEY=
LI_APP_KEY=
LI_BASE=https://app.lojaintegrada.com.br
```

A **API REST** da Loja Integrada usa `chave_api` + `chave_aplicacao` (painel → Configurações → API / Dados da API), não o login web.

## Depois do login no painel

1. Abra **Configurações → API** (ou “Dados da API”).
2. Copie **Chave API** e **Chave do aplicativo**.
3. Cole em `.env` (`LI_API_KEY` / `LI_APP_KEY`) **ou** grave via ERP:

```http
PUT /api/config/parametros/ecommerce
{
  "loja_integrada_api_key": "...",
  "loja_integrada_app_key": "...",
  "loja_integrada_ativa": true
}
```

4. Teste: `GET /api/integracoes/loja-integrada/status`

## Endpoints usados

Base pública típica: `https://api.lojaintegrada.com.br/v1/…` com headers/query `chave_api` e `chave_aplicacao`.
