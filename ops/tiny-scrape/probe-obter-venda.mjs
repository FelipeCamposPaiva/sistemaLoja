/** Captura o POST de obterVenda e os campos da venda de origem. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const outPath = path.join(root, "docs/tiny-fonte/VENDA-OS-OBTER.json");

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-blink-features=AutomationControlled"],
});
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1400, height: 900 },
  storageState: statePath,
});
const page = await context.newPage();
let pedido = "";
let resposta = "";
page.on("request", (req) => {
  if (/obterVenda/.test(req.url())) pedido = req.postData() || "";
});
page.on("response", async (res) => {
  if (!/obterVenda/.test(res.url())) return;
  try { resposta = await res.text(); } catch { resposta = ""; }
});
await page.goto("https://erp.olist.com/vendas#edit/964570428", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(5000);
const data = JSON.parse(resposta || "{}");
const campos = {};
for (const cmd of data.response || []) {
  if (cmd.cmd === "as" && cmd.elm && (cmd.prop === "value" || cmd.prop === "innerHTML")) {
    const val = String(cmd.val || "");
    if (val.length < 180) campos[cmd.elm] = val;
  }
}
fs.writeFileSync(outPath, JSON.stringify({
  post: decodeURIComponent(pedido).slice(0, 500),
  campos,
  bytes: resposta.length,
}, null, 2));
console.log("campos", Object.keys(campos).length);
console.log(JSON.stringify(campos, null, 0).slice(0, 1500));
await browser.close();
