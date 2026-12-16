import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const browser = await chromium.launch({ headless: true, channel: "msedge" });
const context = await browser.newContext({ storageState: statePath, viewport: { width: 1440, height: 960 }, locale: "pt-BR" });
const page = await context.newPage();
let mensagem = "";
page.on("dialog", async (d) => {
  mensagem = `${d.type()}: ${d.message()}`;
  await d.dismiss();
});
await page.goto("https://erp.olist.com/ordens_producao#list", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(1600);
await page.locator("table tbody input.tcheck").first().check({ force: true });
await page.waitForTimeout(400);
const abriu = await page.evaluate(() => {
  const btns = [...document.querySelectorAll("button, a")].filter((el) => (el.innerText || "").replace(/\s+/g, " ").trim() === "mais ações");
  btns.at(-1)?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  return btns.length;
});
await page.waitForTimeout(500);
const clicou = await page.evaluate(() => {
  const item = [...document.querySelectorAll("a, button, li")].find((el) => (el.innerText || "").replace(/\s+/g, " ").trim() === "excluir ordens de produção");
  item?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  return Boolean(item);
});
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(root, "docs/tiny-fonte/ordens-producao/capturas/63-excluir.png") });
const texto = await page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " "));
const idx = texto.toLowerCase().indexOf("exclu");
console.log(JSON.stringify({ abriu, clicou, mensagem, trecho: idx >= 0 ? texto.slice(Math.max(0, idx - 60), idx + 220) : texto.slice(-400) }));
await browser.close();
