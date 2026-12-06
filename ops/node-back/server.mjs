/**
 * Backend Node (BFF): estático opcional + proxy /api /uploads /ws → Spring :8080
 * Apache aponta /api para esta porta (3000).
 */
import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const PORT = Number(process.env.PORT || 3000);
const SPRING = process.env.SPRING_URL || "http://127.0.0.1:8080";
const staticDir =
  process.env.STATIC_DIR ||
  (fs.existsSync("C:\\Apache24\\htdocs\\erp\\index.html")
    ? "C:\\Apache24\\htdocs\\erp"
    : path.join(root, "frontend/dist"));
const planilhaDir = path.join(root, "docs/planilha-spa");

const app = express();

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    back: "node",
    spring: SPRING,
    staticDir,
    time: new Date().toISOString(),
  });
});

// Planilha lab
app.use("/planilha", express.static(planilhaDir));

const proxyOpts = {
  target: SPRING,
  changeOrigin: true,
  ws: true,
  on: {
    error(err, _req, res) {
      console.error("proxy error", err.message);
      if (res && !res.headersSent) {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Spring indisponível", detail: err.message }));
      }
    },
  },
};

// Com app.use('/api', …) o path chega sem o prefixo — recoloca /api|/uploads|/ws
app.use(
  "/api",
  createProxyMiddleware({
    ...proxyOpts,
    pathRewrite: (p) => "/api" + p,
  })
);
app.use(
  "/uploads",
  createProxyMiddleware({
    ...proxyOpts,
    pathRewrite: (p) => "/uploads" + p,
  })
);
app.use(
  "/ws",
  createProxyMiddleware({
    ...proxyOpts,
    ws: true,
    pathRewrite: (p) => "/ws" + p,
  })
);

// fallback estático (útil se alguém bater direto no :3000)
if (fs.existsSync(path.join(staticDir, "index.html"))) {
  app.use(express.static(staticDir));
  app.get(/.*/, (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads") || req.path.startsWith("/ws")) {
      return next();
    }
    res.sendFile(path.join(staticDir, "index.html"));
  });
}

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Node back :${PORT} → Spring ${SPRING}`);
  console.log(`static ${staticDir}`);
  console.log(`planilha http://127.0.0.1:${PORT}/planilha/`);
});

server.on("upgrade", (req, socket, head) => {
  // http-proxy-middleware 3 attaches via ws:true on the middleware used by app
});
