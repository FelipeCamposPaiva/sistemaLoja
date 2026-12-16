/** Opções de pagamento e mensagem de validação do cadastro de OS. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "docs/tiny-fonte/ordem-servicos");
const capDir = path.join(outDir, "capturas-add");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");

const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ locale: "pt-BR", viewport: { width: 1440, height: 900 }, storageState: statePath });
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordem_servicos#add", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(3500);

const produto = page.locator("#produto");
await produto.click();
await produto.type("impress", { delay: 70 });
await page.waitForTimeout(2200);
const sug = await page.evaluate(() => [...document.querySelectorAll(".ui-menu-item")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.innerText.replace(/\s+/g, " ").trim()).slice(0, 8));
console.log("sug", JSON.stringify(sug));
await page.screenshot({ path: path.join(capDir, "29-item-impress.png") });

const opcoes = await page.evaluate(async () => {
  const sel = document.getElementById("pag_formaPagamento");
  const formas = [...sel.options].map((o) => ({ text: o.text, disabled: o.disabled, value: o.value }));
  const out = { formas };
  for (const forma of ["Pix", "Cartão de crédito", "Boleto", "Crediário", "Link de pagamento", "Cashback", "Vale-presente", "Cartão de débito", "Múltiplas"]) {
    const opt = [...sel.options].find((o) => o.text === forma);
    if (!opt || opt.disabled) {
      out[forma] = { disabled: true };
      continue;
    }
    sel.value = opt.value;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    const vis = (el) => el && el.getBoundingClientRect().height > 0;
    out[forma] = [...document.querySelectorAll("select, input")].filter((el) => vis(el) && el.id && el.id.startsWith("pag_")).map((el) => ({
      id: el.id,
      tag: el.tagName,
      value: el.tagName === "SELECT" ? (el.options[el.selectedIndex]?.text || "") : el.value,
      options: el.tagName === "SELECT" ? [...el.options].map((o) => o.text).slice(0, 20) : undefined
    }));
  }
  return out;
});
fs.writeFileSync(path.join(outDir, "OS-ADD-PAG-OPCOES.json"), JSON.stringify(opcoes, null, 2));
console.log("formas", JSON.stringify(opcoes.formas));

await page.evaluate(() => document.getElementById("botaoSalvar")?.click());
await page.waitForTimeout(1200);
const erro = await page.evaluate(() => {
  const candidatos = [...document.querySelectorAll("div, section, aside")].filter((e) => /Não foi possível salvar/i.test(e.innerText) && e.innerText.length < 800);
  const box = candidatos.sort((a, b) => a.innerText.length - b.innerText.length)[0];
  return box ? box.innerText.trim() : document.body.innerText.slice(0, 400);
});
fs.writeFileSync(path.join(outDir, "OS-ADD-ERRO-SALVAR.txt"), erro);
console.log("erro", erro.slice(0, 300));
await page.screenshot({ path: path.join(capDir, "30-erro-vazio.png") });

await page.locator("#dataPrevista").click();
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(capDir, "31-calendario.png") });

await page.locator("#tecnico").click();
await page.locator("#tecnico").type("a", { delay: 50 });
await page.waitForTimeout(1000);
const tec = await page.evaluate(() => [...document.querySelectorAll(".ui-menu-item")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.innerText.trim()).slice(0, 6));
console.log("tecnico", JSON.stringify(tec));

await browser.close();
