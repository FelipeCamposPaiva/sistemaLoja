import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const out = path.join(root, "docs/tiny-fonte/ordens-producao/MENU-MASSA.json");
const cap = path.join(root, "docs/tiny-fonte/ordens-producao/capturas");

const browser = await chromium.launch({ headless: true, channel: "msedge" });
const context = await browser.newContext({ storageState: statePath, viewport: { width: 1440, height: 960 }, locale: "pt-BR" });
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordens_producao#list", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(1800);
await page.locator("table tbody input.tcheck").first().check({ force: true });
await page.waitForTimeout(500);
await page.evaluate(() => {
  const btns = [...document.querySelectorAll("button, a")].filter((el) => (el.innerText || "").replace(/\s+/g, " ").trim() === "mais ações");
  btns.at(-1)?.click();
});
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(cap, "60-mais-acoes.png") });
const massa = await page.evaluate(() => [...document.querySelectorAll(".dropdown-menu, [role=menu], .listaMenu")].map((el) => (el.innerText || "").trim()).filter(Boolean));

await page.keyboard.press("Escape");
await page.locator("a.filter-toggle", { hasText: "por período" }).click();
await page.waitForTimeout(300);
await page.evaluate(() => {
  const alvo = [...document.querySelectorAll("button, a, li, span")].find((el) => (el.innerText || "").trim() === "do dia");
  alvo?.click();
});
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(cap, "61-periodo-dia.png") });
const periodoDia = await page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 1800));

await page.keyboard.press("Escape");
await page.locator("table tbody tr[idordemproducao] button.button-navigate").first().click({ force: true });
await page.waitForTimeout(300);
await page.locator(".listaMenu a", { hasText: "imprimir etiquetas dos produtos" }).click();
await page.waitForTimeout(700);
const modelos = await page.locator("select").evaluateAll((els) => els.map((el) => [...el.options].map((o) => o.text)));
await page.getByText("reutilizar folha").click().catch(() => null);
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(cap, "62-etiqueta-folha.png") });
const folha = await page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").slice(-800));

fs.writeFileSync(out, JSON.stringify({ massa, periodoDia, modelos, folha }, null, 2));
console.log("massa", massa.join(" | ").slice(0, 500));
console.log("modelos", JSON.stringify(modelos));
await browser.close();
