/**
 * Copia o deploy Spring (target/classes/static) para o Apache htdocs/erp.
 * Fallback: frontend/dist. Atualiza erp-ports.conf e reinicia Apache.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync, spawn } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const springStatic = path.join(root, "backend/target/classes/static");
const viteDist = path.join(root, "frontend/dist");
const apacheErp = "C:\\Apache24\\htdocs\\erp";
const apachePorts = "C:\\Apache24\\conf\\erp-ports.conf";
const apacheVhostSrc = path.join(root, "ops/apache/erp-vhost.conf");
const apacheVhostDst = "C:\\Apache24\\conf\\erp-vhost.conf";

function existsIndex(dir) {
  return fs.existsSync(path.join(dir, "index.html"));
}

function copyDir(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
}

function countFiles(dir) {
  let n = 0;
  if (!fs.existsSync(dir)) return 0;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) n += countFiles(p);
    else n += 1;
  }
  return n;
}

function writePortsConf() {
  const body = [
    'Define ERP_ROOT "C:/Apache24/htdocs/erp"',
    "Define ERP_HTTP_PORT 8088",
    "Define ERP_HTTPS_PORT 8443",
    "Listen 8088",
    "Listen 8443",
    "",
  ].join("\n");
  fs.writeFileSync(apachePorts, body, "utf8");
  fs.writeFileSync(path.join(root, "ops/apache/erp-ports.conf"), body, "utf8");
}

function syncVhost() {
  fs.copyFileSync(apacheVhostSrc, apacheVhostDst);
}

function reloadApache() {
  const httpd = "C:\\Apache24\\bin\\httpd.exe";
  if (!fs.existsSync(httpd)) {
    console.warn("httpd não encontrado — pulei reload");
    return;
  }
  const t = spawnSync(httpd, ["-t"], { encoding: "utf8" });
  process.stdout.write(t.stdout || "");
  process.stderr.write(t.stderr || "");
  if (t.status !== 0) throw new Error("httpd -t falhou");

  spawnSync("taskkill", ["/IM", "httpd.exe", "/F"], { stdio: "ignore" });
  const child = spawn(httpd, [], {
    cwd: "C:\\Apache24\\bin",
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  console.log("Apache reiniciado");
}

function main() {
  let source = null;
  if (existsIndex(springStatic)) {
    source = springStatic;
    console.log("fonte = Spring static", springStatic);
  } else if (existsIndex(viteDist)) {
    source = viteDist;
    console.log("fonte = Vite dist (Spring static ausente)", viteDist);
  } else {
    throw new Error(
      "Nenhum deploy encontrado. Rode frontend build e/ou backend mvnw -Pdesktop package"
    );
  }

  console.log("destino Apache =", apacheErp);
  copyDir(source, apacheErp);

  if (path.resolve(source) !== path.resolve(viteDist)) {
    copyDir(source, viteDist);
    console.log("espelho frontend/dist atualizado");
  }

  writePortsConf();
  syncVhost();

  const n = countFiles(apacheErp);
  const st = fs.statSync(path.join(apacheErp, "index.html"));
  console.log(`OK ${n} arquivos · index.html ${st.mtime.toISOString()}`);
  reloadApache();
  console.log("SPA  http://127.0.0.1:8088/");
  console.log("API  Apache → Node :3000 → Spring :8080");
  console.log("Health http://127.0.0.1:8088/health (via Node)");
}

main();
