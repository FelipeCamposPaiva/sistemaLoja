/** Abre a venda de origem de uma OS e registra o que a tela devolve. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const outPath = path.join(root, "docs/tiny-fonte/VENDA-OS-PROBE.json");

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
const hits = [];
page.on("response", async (res) => {
  const url = res.url();
  if (!/olist\.com\/services/i.test(url)) return;
  let body = "";
  try { body = await res.text(); } catch { body = ""; }
  hits.push({ status: res.status(), url, bytes: body.length, body: body.slice(0, 2500) });
});
await page.goto("https://erp.olist.com/vendas#edit/964570428", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(6000);
const info = await page.evaluate(() => ({
  url: location.href,
  title: document.title,
  h: [...document.querySelectorAll("h1,h2,h3,.page-header")].map((e) => e.innerText.trim()).slice(0, 8),
  inputs: [...document.querySelectorAll("input,select,textarea")].slice(0, 40).map((e) => ({
    name: e.getAttribute("name") || e.id || "",
    value: (e.value || "").slice(0, 80),
  })),
  texto: document.body.innerText.replace(/\s+/g, " ").slice(0, 1200),
}));
fs.writeFileSync(outPath, JSON.stringify({ info, hits: hits.map((h) => ({ status: h.status, url: h.url, bytes: h.bytes, body: h.body })) }, null, 2));
console.log("url", info.url);
console.log("hits", hits.length, hits.map((h) => h.url.split("/").slice(-1)[0] + ":" + h.bytes).join(" | "));
console.log("texto", info.texto.slice(0, 400));
await browser.close();
