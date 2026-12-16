import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", viewport: { width: 1400, height: 900 }, storageState: path.join(root, "docs/tiny-fonte/storage-state.json") });
const page = await context.newPage();
await page.goto("https://erp.olist.com/exportacao_ordens_servico", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(3500);
const info = await page.evaluate(() => {
  const bloco = [...document.querySelectorAll("h1,h2,h3,form,div")].find((el) => /Exportação de Ordens/.test(el.innerText || "") && (el.innerText || "").length < 2500);
  return {
    texto: (bloco?.innerText || "").slice(0, 1500),
    html: (bloco?.innerHTML || "").slice(0, 4000),
    campos: [...document.querySelectorAll("select, input")].filter((e) => e.offsetParent).map((e) => ({
      tag: e.tagName,
      type: e.type,
      name: e.name || e.id,
      value: e.value,
      label: e.labels?.[0]?.innerText || "",
    })),
  };
});
fs.writeFileSync(path.join(root, "docs/tiny-fonte/OS-EXPORT-FORM.json"), JSON.stringify(info, null, 2));
console.log(info.texto);
console.log(JSON.stringify(info.campos));
await browser.close();
