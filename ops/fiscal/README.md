# Certificado A1 (NF-e / NFC-e)

1. Coloque o `.pfx` em `C:\Projetos\ERP-TemDeTudo\Certificado\` (pasta **fora do Git**).
2. Em `backend/config/local.properties` (também fora do Git):

```properties
NFE_CERT_PATH=C:/Projetos/ERP-TemDeTudo/Certificado/temdetudo-a1.pfx
NFE_CERT_PASSWORD=********
NFE_AMBIENTE=homologacao
```

3. Status autenticado: `GET /api/fiscal/certificado/status`

`NFE_AMBIENTE=producao` só após homologar emissão SEFAZ. A senha **não** deve ficar no nome do arquivo.
