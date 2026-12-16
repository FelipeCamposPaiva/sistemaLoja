/** Captura a tela de inclusão de OS do Olist: texto, campos, botões e prints. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte/ordem-servicos");
const capDir = path.join(outDir, "capturas-add");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");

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

fs.mkdirSync(capDir, { recursive: true });

async function login(page) {
  const user = process.env.TINY_USER || "";
  const pass = process.env.TINY_PASS || "";
  if (!user || !pass) throw new Error("Defina TINY_USER/TINY_PASS");
  await page.goto("https://erp.olist.com/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.locator('input[type="password"]').first().waitFor({ state: "visible", timeout: 90000 });
  await page.locator('input[name="username"], input#username, input[type="email"], input[type="text"]').first().fill(user);
  await page.locator('input[type="password"]').first().fill(pass);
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
  viewport: { width: 1440, height: 1100 },
  storageState: fs.existsSync(statePath) ? statePath : undefined,
});
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordem_servicos#add", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
if (/login|accounts/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
  await login(page);
  await page.goto("https://erp.olist.com/ordem_servicos#add", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(4000);
}

async function dump(nome) {
  const info = await page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden";
    };
    const texto = (el) => (el.innerText || "").replace(/\s+/g, " ").trim();
    return {
      url: location.href,
      titulo: texto(document.querySelector("h1, h2, .head-title") || document.body).slice(0, 80),
      corpo: document.body.innerText.replace(/\n{2,}/g, "\n").slice(0, 6000),
      campos: [...document.querySelectorAll("input, select, textarea")].filter(vis).map((el) => ({
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute("type") || "",
        name: el.getAttribute("name") || el.id || "",
        placeholder: el.getAttribute("placeholder") || "",
        value: String(el.value || "").slice(0, 80),
        label: (el.labels && el.labels[0] ? texto(el.labels[0]) : "").slice(0, 80),
      })),
      botoes: [...document.querySelectorAll("a, button")].filter(vis).map((el) => ({
        text: texto(el).slice(0, 80),
        title: el.getAttribute("title") || "",
        cls: String(el.className || "").slice(0, 80),
      })).filter((b) => b.text || b.title),
      secoes: [...document.querySelectorAll("h3, h4, legend, .panel-heading, .form-group > label")].filter(vis).map((el) => texto(el).slice(0, 80)).filter(Boolean),
    };
  });
  fs.writeFileSync(path.join(outDir, `OS-ADD-${nome}.json`), JSON.stringify(info, null, 2));
  await page.screenshot({ path: path.join(capDir, `${nome}.png`), fullPage: true });
  console.log(nome, info.url, "campos", info.campos.length, "botoes", info.botoes.length);
  return info;
}

const inicial = await dump("01-inicial");
console.log(inicial.corpo.slice(0, 1800));

const cliques = [
  ["dados do cliente", "02-dados-cliente"],
  ["adicionar serviço", "03-add-servico"],
  ["busca avançada de itens", "04-busca-itens"],
];
for (const [texto, nome] of cliques) {
  const alvo = page.getByText(texto, { exact: false }).first();
  if (await alvo.count()) {
    await alvo.click({ timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(1200);
    await dump(nome);
    await page.keyboard.press("Escape").catch(() => null);
    await page.waitForTimeout(400);
  } else {
    console.log("sem", texto);
  }
}

await page.getByRole("button", { name: /^salvar$/i }).first().click({ timeout: 5000 }).catch(() => null);
await page.waitForTimeout(1200);
await dump("05-salvar-vazio");

await context.storageState({ path: statePath });
await browser.close();
