# Shopee — conector Tem de Tudo

## Credenciais locais (não versionar)

`ops/shopee/.env` — login do Seller Center e, quando houver, Open API:

```properties
SHOPEE_EMAIL=...
SHOPEE_PASSWORD=...
SHOPEE_PARTNER_ID=
SHOPEE_PARTNER_KEY=
SHOPEE_SHOP_ID=1503625672
SHOPEE_SHOP_USERNAME=tem_de_tudovr
```

Capturado em 2026-12-06 no Seller Center (sessão autenticada): loja **tem_de_tudovr**, shop_id **1503625672**.

A sincronização de pedidos/estoque usa a **Shopee Open API** (Partner ID/Key + Shop ID + OAuth), não só o login web.

## Painel

Seller: https://seller.shopee.com.br/  
Open Platform: https://open.shopee.com/

## ERP

```http
GET /api/integracoes/shopee/status
PUT /api/integracoes/shopee/credenciais
```
