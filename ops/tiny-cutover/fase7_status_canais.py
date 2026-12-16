#!/usr/bin/env python3
"""Fase 7 — status local de canais ecommerce + certificado A1 (sem chamar API autenticada)."""
from __future__ import annotations

import json
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[2]
PROPS = ROOT / "backend" / "config" / "local.properties"
OUT = ROOT / "docs" / "tiny-fonte" / "FASE7-CANAIS-STATUS.json"


def ler_props(caminho: Path) -> dict:
    bruto = caminho.read_bytes()
    texto = None
    for enc in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            texto = bruto.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if texto is None:
        texto = bruto.decode("latin-1", errors="replace")
    dados = {}
    for linha in texto.splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        k, v = linha.split("=", 1)
        dados[k.strip()] = v.strip()
    return dados


def main() -> int:
    cfg = ler_props(PROPS)
    conn = pymysql.connect(
        host="127.0.0.1",
        port=3306,
        user=cfg.get("DB_USERNAME") or cfg.get("spring.datasource.username"),
        password=cfg.get("DB_PASSWORD") or cfg.get("spring.datasource.password"),
        database="temdetudo_db",
        charset="utf8mb4",
    )
    cur = conn.cursor()
    cur.execute(
        """
        SELECT chave,
               CASE WHEN valor IS NULL OR valor='' THEN 0 ELSE 1 END AS tem,
               modulo
        FROM parametros_sistema
        WHERE chave LIKE %s OR chave LIKE %s OR chave LIKE %s OR chave LIKE %s
           OR COALESCE(modulo,'') = 'ecommerce'
        ORDER BY chave
        """,
        ("%shopee%", "%loja_integrada%", "%meli%", "%mercado%"),
    )
    params = [
        {"chave": r[0], "preenchido": bool(r[1]), "modulo": r[2]} for r in cur.fetchall()
    ]
    cur.close()
    conn.close()

    cert_path = Path(cfg.get("NFE_CERT_PATH") or ROOT / "Certificado" / "temdetudo-a1.pfx")
    cert_info = {
        "path": str(cert_path),
        "existe": cert_path.is_file(),
        "senhaConfigurada": bool(cfg.get("NFE_CERT_PASSWORD")),
        "ambiente": cfg.get("nfe.ambiente") or cfg.get("NFE_AMBIENTE") or "homologacao",
        "tamanhoBytes": cert_path.stat().st_size if cert_path.is_file() else 0,
        # Parsing PKCS12 fica no Spring (/api/fiscal/certificado/status); aqui só checa arquivo+config.
        "ok": cert_path.is_file() and bool(cfg.get("NFE_CERT_PASSWORD")),
    }

    def tem(chave: str) -> bool:
        return any(p["chave"] == chave and p["preenchido"] for p in params)

    relatorio = {
        "certificadoA1": cert_info,
        "parametrosEcommerce": params,
        "canais": {
            "lojaIntegrada": {
                "apiKey": tem("loja_integrada_api_key"),
                "appKey": tem("loja_integrada_app_key"),
                "pronta": tem("loja_integrada_api_key"),
                "pendencia": "Chave API do painel Loja Integrada",
            },
            "shopee": {
                "partnerId": tem("shopee_partner_id"),
                "partnerKey": tem("shopee_partner_key"),
                "shopId": tem("shopee_shop_id"),
                "accessToken": tem("shopee_access_token"),
                "pronta": tem("shopee_partner_id") and tem("shopee_partner_key"),
                "pendencia": "Partner ID/Key Open Platform (shop_id conhecido: 1503625672)",
            },
            "mercadoLivre": {
                "pronta": False,
                "pendencia": "OAuth ML ainda nao provisionado",
            },
        },
        "proximaAcao": (
            "Obter LI apiKey + Shopee Partner ID/Key; SEFAZ continua com biblioteca de emissao"
        ),
    }
    OUT.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(relatorio, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
