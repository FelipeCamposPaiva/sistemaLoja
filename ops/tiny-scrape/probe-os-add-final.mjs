/** Múltiplas, depósito, botões do cliente e edição de linha. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "docs/tiny-fonte/ordem-servicos");
const capDir = path.join(outDir, "capturas-add");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");

const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ locale: "pt-BR", viewport: { width: 1440, height: 1000 }, storageState: statePath });
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordem_servicos#add", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(3000);

await page.locator("input[name='nomeContato']").fill("ELEN");
await page.waitForTimeout(1200);
await page.locator(".ui-menu-item").first().click();
await page.waitForTimeout(1000);
await page.evaluate(() => [...document.querySelectorAll("a,button")].find((e) => /dados do cliente/i.test(e.innerText || ""))?.click());
await page.waitForTimeout(500);
const botoesCliente = await page.evaluate(() => [...document.querySelectorAll("button, a")].filter((e) => e.getBoundingClientRect().height > 0 && /salvar|cancelar/i.test(e.innerText)).map((e) => ({ t: e.innerText.trim(), id: e.id, cls: e.className })));
console.log("botoes", JSON.stringify(botoesCliente));

await page.locator("#produto").fill("Arte");
await page.locator("#qtdServico").fill("2");
await page.locator("#precounitario").fill("10,00");
await page.locator("#descontoItemServico").fill("10");
await page.locator("#itens button.btn-salvar-completerLinhaInclusaoProduto").click({ force: true });
await page.waitForTimeout(700);
const linha = await page.evaluate(() => {
  const tab = [...document.querySelectorAll("table")].find((t) => /Desconto/.test(t.innerText) && /Orçar/.test(t.innerText));
  return tab ? tab.innerText.replace(/\s+/g, " ").trim().slice(0, 400) : "";
});
console.log("linha", linha);
await page.screenshot({ path: path.join(capDir, "32-linha-calc.png") });

await page.evaluate(() => {
  const sel = document.getElementById("pag_formaPagamento");
  const opt = [...sel.options].find((o) => o.text === "Múltiplas");
  sel.value = opt.value;
  sel.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.waitForTimeout(700);
const multi = await page.evaluate(() => {
  const bloco = document.getElementById("pag_formaPagamento")?.closest("div.panel, form, section") || document.body;
  return bloco.innerText.includes("Múltiplas") ? document.body.innerText.split("Pagamento")[1]?.slice(0, 700) : "";
});
fs.writeFileSync(path.join(outDir, "OS-ADD-MULTIPLAS.txt"), multi || "");
console.log("multi", (multi || "").replace(/\s+/g, " ").slice(0, 300));
await page.screenshot({ path: path.join(capDir, "33-multiplas.png") });

await page.evaluate(() => {
  const sel = document.getElementById("pag_formaPagamento");
  const opt = [...sel.options].find((o) => o.text === "Depósito");
  sel.value = opt.value;
  sel.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.waitForTimeout(500);
const dep = await page.evaluate(() => document.body.innerText.split("Pagamento")[1]?.slice(0, 400) || "");
console.log("dep", dep.replace(/\s+/g, " ").slice(0, 220));

const cancelarCliente = page.locator("button, a").filter({ hasText: /^cancelar$/ }).first();
console.log("cancelar-count", await page.locator("button, a").filter({ hasText: /^cancelar$/ }).count());
await browser.close();
