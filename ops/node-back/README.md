# Node back + deploy Apache

Copia o static do **Spring** (`backend/target/classes/static`) para `C:\Apache24\htdocs\erp` e sobe um **BFF Node** na porta **3000**.

```
Browser → Apache :8088  (SPA em htdocs/erp)
              ↓ /api /uploads /ws /planilha /health
         Node :3000
              ↓ /api /uploads /ws
         Spring :8080
```

## Comandos

```powershell
cd ops\node-back
npm install
npm run deploy    # copia Spring → Apache + reinicia httpd
npm start         # Node :3000
```

Spring precisa estar em `:8080`. Se `target/classes/static` não existir, o deploy usa `frontend/dist`.
