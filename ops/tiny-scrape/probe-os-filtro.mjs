import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1400, height: 900 },
  storageState: path.join(root, "docs/tiny-fonte/storage-state.json"),
});
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordem_servicos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
const info = await page.evaluate(() => {
  const textos = [...document.querySelectorAll("a,button,span,label")]
    .map((el) => (el.innerText || "").replace(/\s+/g, " ").trim())
    .filter((t) => t && t.length < 80 && /per[ií]odo|filtro|todas|em aberto|m[eê]s|hoje|sem filtro/i.test(t));
  const unicos = [...new Set(textos)].slice(0, 40);
  const fn = typeof listarOrdensServicos === "function" ? listarOrdensServicos.toString().slice(0, 1500) : null;
  const datas = typeof obterFiltros === "function" ? obterFiltros.toString().slice(0, 800) : null;
  return { href: location.href, unicos, fn, datas };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
