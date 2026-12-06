# 1. Visão geral

## Stack

| Camada | Tecnologia |
|--------|------------|
| Backend | Java 21, Spring Boot 4.1, Security + JWT, JPA, MySQL |
| Frontend | React 19, Vite 8, React Router 7, Axios, Bootstrap 5 |
| Banco | MySQL `temdetudo_db` (`ddl-auto=none`) |
| Proxy | Apache 2.4.71 em `C:\Apache24` (ERP em **8088** / **8443**) |

## Monorepo

```
backend/     API Spring — com.temdetudo.erp
frontend/    SPA React/Vite
ops/         scripts (Apache, import, empacotar)
backups/     dumps MySQL zipados
book/        este book
docs/        EER e notas avulsas
```

## Portas típicas

| Porta | Serviço |
|-------|---------|
| 5173 | Vite DEV |
| 8080 | Spring Boot |
| 8088 | Apache HTTP → SPA + proxy `/api` `/uploads` `/ws` |
| 8443 | Apache HTTPS |
| 3306 | MySQL |

## Auth

- Público: `/api/auth/**`, vitrine, webhook WhatsApp, algumas rotas públicas de máquina/loja.
- Demais endpoints: JWT.

## Branch de trabalho atual

`20261206` — evolução de cadastros/loja/suprimentos, Apache, backups e este book.
