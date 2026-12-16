import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", viewport: { width: 1440, height: 900 }, storageState: path.join(root, "docs/tiny-fonte/storage-state.json") });
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordem_servicos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
const info = await page.evaluate(() => {
  const links = [...document.querySelectorAll("a, button, span, div")].filter((el) => /Ordens de Servi/i.test(el.innerText || "") && (el.innerText || "").length < 40);
  return {
    url: location.href,
    itens: links.slice(0, 12).map((el) => ({
      tag: el.tagName,
      text: (el.innerText || "").replace(/\s+/g, " ").trim(),
      html: el.outerHTML.slice(0, 400),
      cls: el.className,
    })),
  };
});
fs.writeFileSync(path.join(root, "docs/tiny-fonte/OS-MENU-NEW.json"), JSON.stringify(info, null, 2));
console.log(info.url);
for (const item of info.itens) console.log(item.tag, item.text, item.cls);
await browser.close();
