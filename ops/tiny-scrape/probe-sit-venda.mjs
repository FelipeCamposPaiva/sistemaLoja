import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", storageState: path.join(root, "docs/tiny-fonte/storage-state.json") });
const page = await context.newPage();
for (const id of ["964570428", "964207549"]) {
  await page.goto("https://erp.olist.com/vendas#edit/" + id, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(4000);
  const titulo = await page.locator("h2, .page-header, .titulo").first().innerText().catch(() => "");
  const sit = await page.evaluate(() => {
    const t = document.body.innerText;
    const m = t.match(/Pedido de Venda[\s\S]{0,80}/);
    return m ? m[0].replace(/\s+/g, " ").slice(0, 80) : "";
  });
  console.log(id, sit || titulo.replace(/\s+/g, " ").slice(0, 80));
}
await browser.close();
