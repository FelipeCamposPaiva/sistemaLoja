# 5. Infra e deploy

## Desenvolvimento

```text
Vite :5173  --proxy /api,/uploads-->  Spring :8080  -->  MySQL :3306
```

`vite.config.js` sobe o Spring se a 8080 estiver livre.

## Produção local (lab)

```text
Browser
  |  HTTP :8088 / HTTPS :8443
  v
Apache (C:\Apache24)
  |-- /           → frontend/dist (SPA)
  |-- /api,/uploads → http://127.0.0.1:8080
  |-- /ws/          → ws://127.0.0.1:8080/ws/
  |-- /teste.html → ops/apache/teste-erp.html
  v
Spring :8080
```

Scripts/conf:

- `ops/apache/install-deploy.ps1`
- `ops/apache/erp-vhost.conf` + `erp-ports.conf`
- URLs: `ops/apache/URLS.txt`

Build + deploy lab:

```powershell
cd frontend
$env:VITE_API_URL='/api'
npm run build
# espelhar dist → backend/target/classes/static
node ops/node-back/deploy.mjs   # C:\Apache24\htdocs\erp + restart Apache
```

Deploy Spring (JAR com SPA):

```powershell
cd backend
.\mvnw.cmd -Pdesktop -DskipTests package
```

Homologado em `http://127.0.0.1:8088` (PDV + caixa do dia).

## Backup MySQL

- Pasta: `backups/mysql/20261206/`
- Zips sem LFS (`temdetudo_db.zip` ~5,6 MB comprimido)
- Restore: ver `backups/mysql/20261206/README.md`

## Desktop

`ops/empacotar-exe.ps1` → `desktop/saida/ERP-TemDeTudo-windows.zip`

## Pendências de infra

- [ ] Instalar Apache como serviço Windows permanente (hoje pode estar detached)
- [ ] Certificado confiável (hoje autoassinado local)
- [ ] Expor WS real no Spring para o tunnel Apache fazer sentido ponta a ponta
- [ ] Documentar variáveis `DB_*` / `JWT_SECRET` sem commit de segredo
