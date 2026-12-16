import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", storageState: path.join(root, "docs/tiny-fonte/storage-state.json") });
const page = await context.newPage();
await page.goto("https://erp.olist.com/vendas#edit/964570428", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(7000);
const info = await page.evaluate(() => ({
  url: location.href,
  tables: document.querySelectorAll("table").length,
  texto: document.body.innerText.includes("BOTTON"),
  linhas: [...document.querySelectorAll("table tr")].map((tr) => [...tr.children].map((td) => td.innerText.replace(/\s+/g, " ").trim())).filter((tds) => tds.some((t) => /BOTTON|Descrição/.test(t))).slice(0, 4),
}));
console.log(JSON.stringify(info));
await browser.close();
