/** Interações da inclusão de OS: cliente, item, pagamento, validação. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "docs/tiny-fonte/ordem-servicos");
const capDir = path.join(outDir, "capturas-add");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
fs.mkdirSync(capDir, { recursive: true });

const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", viewport: { width: 1440, height: 1100 }, storageState: statePath });
const page = await context.newPage();
const dialogos = [];
page.on("dialog", async (d) => {
  dialogos.push({ type: d.type(), message: d.message() });
  await d.dismiss().catch(() => null);
});

await page.goto("https://erp.olist.com/ordem_servicos#add", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(3500);

async function shot(nome) {
  const texto = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, "\n").slice(0, 4500));
  fs.writeFileSync(path.join(outDir, `OS-ADD-${nome}.txt`), texto);
  await page.screenshot({ path: path.join(capDir, `${nome}.png`), fullPage: true });
  console.log("shot", nome);
}

await page.locator("#nomeContato, input[name='nomeContato']").first().click();
await page.locator("#nomeContato, input[name='nomeContato']").first().fill("ELEN");
await page.waitForTimeout(1500);
await shot("06-cliente-busca");
const sugestao = page.locator(".ac_results li, .ui-menu-item, [class*='autocomplete'] li, .tt-suggestion").first();
if (await sugestao.count()) {
  await sugestao.click();
  await page.waitForTimeout(1500);
  await shot("07-cliente-escolhido");
} else {
  console.log("sem-sugestao-cliente");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  await shot("07-cliente-teclado");
}

await page.locator("input[name='produto']").first().click();
await page.locator("input[name='produto']").first().fill("BOTTON");
await page.waitForTimeout(1500);
await shot("08-item-busca");

await page.getByText("busca avançada de itens", { exact: false }).first().click();
await page.waitForTimeout(1500);
await shot("09-busca-avancada");
await page.keyboard.press("Escape");
await page.waitForTimeout(400);

await page.locator("select").filter({ hasText: "Selecione" }).first().selectOption({ label: "Pix" }).catch(async () => {
  await page.locator("select[name*='forma'], select").nth(1).selectOption({ label: "Pix" }).catch(() => null);
});
await page.waitForTimeout(800);
await shot("10-pagamento-pix");

await page.locator("#checkbox-informar-local-prestacao, input[name='checkbox-informar-local-prestacao']").first().check().catch(() => null);
await page.waitForTimeout(600);
await shot("11-municipio");

await page.getByRole("button", { name: /^salvar$/i }).last().click();
await page.waitForTimeout(1500);
await shot("12-salvar");
console.log("dialogos", JSON.stringify(dialogos));
const aviso = await page.evaluate(() => {
  const els = [...document.querySelectorAll(".alert, .toast, .mensagem, .error, [role=alert], .tipsy, .gritter-item")];
  return els.map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 8);
});
console.log("avisos", aviso);
await browser.close();
