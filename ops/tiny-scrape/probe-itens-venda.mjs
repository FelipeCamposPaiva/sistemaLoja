import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", storageState: path.join(root, "docs/tiny-fonte/storage-state.json") });
const page = await context.newPage();
let resposta = "";
page.on("response", async (res) => {
  if (!/obterVenda/.test(res.url())) return;
  try { resposta = await res.text(); } catch { resposta = ""; }
});
await page.goto("https://erp.olist.com/vendas#edit/964570428", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4500);
const data = JSON.parse(resposta || "{}");
const cmds = (data.response || []).map((c) => ({ cmd: c.cmd, elm: c.elm, prop: c.prop, len: String(c.val || c.src || "").length }));
const itens = await page.evaluate(() => [...document.querySelectorAll("#itens tr, table.itens tr, .table-itens tr")].slice(0, 8).map((tr) => tr.innerText.replace(/\s+/g, " ").trim()));
fs.writeFileSync(path.join(root, "docs/tiny-fonte/VENDA-OS-ITENS.json"), JSON.stringify({ cmds, itens }, null, 2));
console.log("cmds", cmds.length, "itens", itens.length);
console.log(itens.join(" || ").slice(0, 500));
await browser.close();
