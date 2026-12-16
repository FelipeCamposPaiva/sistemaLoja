/** Abre a exportação de OS do Olist e registra a tela. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const outPath = path.join(root, "docs/tiny-fonte/OS-EXPORT-PROBE.json");

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-blink-features=AutomationControlled"],
});
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1400, height: 900 },
  storageState: fs.existsSync(statePath) ? statePath : undefined,
});
const page = await context.newPage();
await page.goto("https://erp.olist.com/exportacao_ordens_servico", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
const info = await page.evaluate(() => ({
  url: location.href,
  title: document.title,
  texto: document.body.innerText.replace(/\s+/g, " ").slice(0, 1800),
  inputs: [...document.querySelectorAll("input,select,button,a")].slice(0, 40).map((e) => ({
    tag: e.tagName,
    type: e.getAttribute("type") || "",
    text: (e.innerText || e.value || "").replace(/\s+/g, " ").trim().slice(0, 60),
    name: e.getAttribute("name") || e.id || "",
  })),
}));
fs.writeFileSync(outPath, JSON.stringify(info, null, 2));
console.log(info.url);
console.log(info.texto.slice(0, 700));
await browser.close();
