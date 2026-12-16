import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", storageState: path.join(root, "docs/tiny-fonte/storage-state.json") });
const page = await context.newPage();
await page.goto("https://erp.olist.com/exportacao_ordens_servico", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(3500);
const html = await page.evaluate(() => {
  const main = document.querySelector("#page, .page, #content, form") || document.body;
  return main.innerHTML.slice(0, 6000);
});
fs.writeFileSync(path.join(root, "docs/tiny-fonte/OS-EXPORT-HTML.html"), html);
console.log(html.replace(/\s+/g, " ").slice(0, 1500));
await browser.close();
