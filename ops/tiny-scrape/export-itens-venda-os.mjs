/** Lê os itens das vendas de origem que acabaram de entrar no ERP. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const vendas = JSON.parse(fs.readFileSync(path.join(root, "docs/tiny-fonte/VENDAS-OS-FALTANDO.json"), "utf8")).itens;
const outPath = path.join(root, "docs/tiny-fonte/VENDAS-OS-ITENS.json");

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

async function login(page) {
  const user = process.env.TINY_USER || "";
  const pass = process.env.TINY_PASS || "";
  const passSel = 'input[name="password"], input#password, input[type="password"]';
  const userSel = 'input[name="username"], input#username, input[type="email"], input[type="text"]';
  if (!user || !pass) {
    console.error("Defina TINY_USER/TINY_PASS");
    process.exit(2);
  }
  await page.goto("https://erp.olist.com/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.locator(passSel).first().waitFor({ state: "visible", timeout: 90000 });
  await page.locator(userSel).first().fill(user);
  await page.locator(passSel).first().fill(pass);
  await page.getByRole("button", { name: /entrar|login|acessar/i }).first().click();
  await page.waitForURL(/erp\.olist\.com\/(?!login)/i, { timeout: 120000 }).catch(() => null);
  await page.waitForTimeout(2500);
}

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-blink-features=AutomationControlled"],
});
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1400, height: 900 },
  storageState: statePath,
});
const page = await context.newPage();
await page.goto("https://erp.olist.com/vendas#list", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(2500);
if (/login|accounts/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
  await login(page);
}
const saida = [];
for (const venda of vendas) {
  await page.goto("https://erp.olist.com/vendas#edit/" + venda.olistId, { waitUntil: "domcontentloaded", timeout: 120000 });
  if (/login|accounts/i.test(page.url())) {
    await login(page);
    await page.goto("https://erp.olist.com/vendas#edit/" + venda.olistId, { waitUntil: "domcontentloaded", timeout: 120000 });
  }
  await page.waitForFunction((id) => {
    const campo = document.querySelector("#id, input[name='id']");
    return campo && String(campo.value) === String(id);
  }, venda.olistId, { timeout: 30000 });
  await page.waitForTimeout(800);
  const itens = await page.evaluate(() => {
    const linhas = [...document.querySelectorAll("table tr")];
    const itens = [];
    for (const tr of linhas) {
      const tds = [...tr.children].filter((el) => el.tagName === "TD").map((td) => td.innerText.replace(/\s+/g, " ").trim());
      if (tds.length < 8) continue;
      if (!/^\d+$/.test(tds[0] || "")) continue;
      if (!tds.includes("UN")) continue;
      const descricao = tds[1] || "";
      const sku = tds[2] || "";
      if (!descricao || descricao === "0") continue;
      const qtde = Number(String(tds[3] || "0").replace(/\./g, "").replace(",", ".")) || 0;
      const desc = Number(String(tds[6] || "0").replace(/\./g, "").replace(",", ".")) || 0;
      const unit = Number(String(tds[7] || tds[5] || "0").replace(/\./g, "").replace(",", ".")) || 0;
      itens.push({ sku, descricao, quantidade: qtde, desconto: desc, valorUnitario: unit, celulas: tds });
    }
    return itens;
  });
  saida.push({ olistId: venda.olistId, numero: venda.numero, itens });
  console.log(venda.numero, itens.length, itens[0]?.descricao || "");
}
fs.writeFileSync(outPath, JSON.stringify({ capturadoEm: new Date().toISOString(), itens: saida }, null, 2));
await context.storageState({ path: statePath });
await browser.close();
