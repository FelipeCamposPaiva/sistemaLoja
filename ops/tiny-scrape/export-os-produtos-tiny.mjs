/**
 * Sessão Tiny/Olist: captura a listagem pedida (produtos) e as OS
 * (destino local /ordem_servicos), sem filtro de período, aba todas.
 * Credenciais só via TINY_USER / TINY_PASS. Não grava senha.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte");
const statePath = path.join(outDir, "storage-state.json");

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(k in process.env) || process.env[k] === "") process.env[k] = v;
  }
}
loadEnvFile(path.join(__dirname, ".env"));

const user = process.env.TINY_USER || "";
const pass = process.env.TINY_PASS || "";
const headless = process.env.TINY_HEADLESS === "1";

async function login(page) {
  const passSel = 'input[name="password"], input#password, input[type="password"]';
  const userSel = 'input[name="username"], input#username, input[type="email"], input[type="text"]';
  await page.goto("https://erp.tiny.com.br/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.locator(passSel).first().waitFor({ state: "visible", timeout: 90000 });
  console.log("form", page.url());
  await page.locator(userSel).first().fill(user);
  await page.locator(passSel).first().fill(pass);
  await page.getByRole("button", { name: /entrar|login|acessar/i }).first().click();
  await page.waitForURL(/erp\.olist\.com\/(?!login)/i, { timeout: 120000 }).catch(() => null);
  await page.waitForTimeout(2500);
  if (/login|accounts\.|openid/i.test(page.url())) {
    const aviso = await page.locator(".alert, .kc-feedback-text, [role='alert']").first().innerText().catch(() => "");
    console.log("ainda-login", page.url(), aviso.slice(0, 180));
  }
}

async function main() {
  if (!user || !pass) {
    console.error("Defina TINY_USER/TINY_PASS");
    process.exit(2);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    channel: "msedge",
    headless,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
    storageState: undefined,
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const hits = [];
  page.on("request", (req) => {
    const url = req.url();
    if (!/olist\.com\/services/i.test(url)) return;
    if (!/listar|obter|export/i.test(url)) return;
    const post = req.postData() || "";
    hits.push({ method: req.method(), url, post: post.slice(0, 1500) });
    console.log("REQ", req.method(), url.split("/").slice(-2).join("/"), "bytes", post.length);
  });

  await page.goto("https://erp.tiny.com.br/produtos#list", { waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null);
  await page.waitForTimeout(2500);
  if (/login|accounts/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
    console.log("login");
    await login(page);
  }
  console.log("after-login", page.url());

  await page.goto("https://erp.olist.com/produtos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(6000);
  const prodInfo = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    hint: (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 400),
  }));
  console.log("PROD", prodInfo.title, prodInfo.url);

  await page.goto("https://erp.olist.com/ordem_servicos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(7000);
  const osInfo = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    tabs: [...document.querySelectorAll(".item-sit, a[id^='opc-sit']")].map((a) => (a.innerText || "").replace(/\s+/g, " ").trim()).slice(0, 12),
    rows: document.querySelectorAll("#tabelaListagem tbody tr").length,
  }));
  console.log("OS", JSON.stringify(osInfo));

  await context.storageState({ path: statePath });
  fs.writeFileSync(
    path.join(outDir, "TINY-LIST-DISCOVERY.json"),
    JSON.stringify({ capturedAt: new Date().toISOString(), prodInfo, osInfo, hits }, null, 2),
    "utf8"
  );
  console.log("hits", hits.length);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
