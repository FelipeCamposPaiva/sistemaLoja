/** Fecha lacunas do cadastro: item, município, validação e opções de pagamento. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "docs/tiny-fonte/ordem-servicos");
const capDir = path.join(outDir, "capturas-add");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");

const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ locale: "pt-BR", viewport: { width: 1440, height: 1100 }, storageState: statePath });
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordem_servicos#add", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(3500);

async function shot(nome) {
  await page.screenshot({ path: path.join(capDir, `${nome}.png`), fullPage: false });
  console.log("shot", nome);
}

await page.locator("#checkbox-informar-local-prestacao").check({ force: true });
await page.waitForTimeout(500);
const municipio = await page.evaluate(() => {
  const el = document.getElementById("localPrestacao");
  const r = el?.getBoundingClientRect();
  const grupo = el?.closest(".form-group, .row, div");
  return {
    visivel: Boolean(el && r && r.width > 0 && r.height > 0),
    texto: (grupo?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 240),
    ph: el?.placeholder || ""
  };
});
console.log("municipio", JSON.stringify(municipio));
await shot("22-municipio-limpo");

const produto = page.locator("#produto");
await produto.click();
await produto.fill("");
await produto.type("bot", { delay: 80 });
await page.waitForTimeout(2500);
const sug = await page.evaluate(() => {
  const menus = [...document.querySelectorAll(".ui-autocomplete, .ui-menu, .ac_results, ul.ui-menu")];
  return {
    menus: menus.map((m) => ({ cls: m.className, vis: m.offsetParent !== null, text: m.innerText.replace(/\s+/g, " ").trim().slice(0, 500) })),
    itens: [...document.querySelectorAll(".ui-menu-item, .ui-autocomplete li")].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, " ").trim()).slice(0, 8)
  };
});
fs.writeFileSync(path.join(outDir, "OS-ADD-SUGESTAO-ITEM.json"), JSON.stringify(sug, null, 2));
console.log("sug", JSON.stringify(sug.itens));
await shot("23-item-bot");

if (sug.itens.length) {
  await page.locator(".ui-menu-item").first().click();
  await page.waitForTimeout(800);
  const linha = await page.evaluate(() => ({
    produto: document.getElementById("produto")?.value,
    codigo: document.getElementById("codigoServico")?.value,
    qtd: document.getElementById("qtdServico")?.value,
    preco: document.getElementById("precounitario")?.value,
    desc: document.getElementById("descontoItemServico")?.value,
    total: document.getElementById("valorTotalServico")?.value
  }));
  console.log("linha", JSON.stringify(linha));
  await page.locator("button.btn-salvar-completerLinhaInclusaoProduto").first().click({ force: true });
  await page.waitForTimeout(800);
  const tabela = await page.evaluate(() => document.querySelector("#itensServico, table")?.innerText?.slice(0, 800) || document.body.innerText.match(/Serviços[\s\S]{0,500}/)?.[0]);
  fs.writeFileSync(path.join(outDir, "OS-ADD-ITEM-SALVO.txt"), String(tabela || ""));
  await shot("24-item-salvo");
  const acoes = await page.evaluate(() => [...document.querySelectorAll("table a, table button, table i")].filter((e) => e.offsetParent).map((e) => ({ t: (e.innerText || e.title || e.className || "").toString().slice(0, 60), title: e.title || "" })).slice(0, 20));
  console.log("acoes", JSON.stringify(acoes));
}

await page.evaluate(() => document.getElementById("aNovaLinhaItem")?.click());
await page.waitForTimeout(600);
const linhas = await page.evaluate(() => [...document.querySelectorAll("input[name='produto'], #produto")].filter((e) => e.getBoundingClientRect().height > 0).length);
console.log("linhas-produto", linhas);
await shot("25-nova-linha");

await page.evaluate(() => document.getElementById("buscaAvancadaItemServicos")?.click());
await page.waitForTimeout(800);
const busca = page.locator(".modal.in input[name='pesquisa'], .modal.in input.form-control").first();
await busca.fill("caneca");
await page.locator(".modal.in button .fa-search, .modal.in .input-group-btn button").first().click().catch(() => null);
await page.waitForTimeout(1800);
const modalTxt = await page.evaluate(() => document.querySelector(".modal.in")?.innerText?.replace(/\s+/g, " ").trim().slice(0, 900) || "");
fs.writeFileSync(path.join(outDir, "OS-ADD-MODAL-RESULTADO.txt"), modalTxt);
console.log("modal", modalTxt.slice(0, 240));
await shot("26-modal-resultado");
await page.locator(".modal.in .btn-fechar, .modal.in .btn-close").first().click().catch(() => null);
await page.waitForTimeout(400);

const opcoes = {};
for (const forma of ["Pix", "Cartão de crédito", "Boleto", "Crediário", "Link de pagamento", "Cashback", "Vale-presente", "Cartão de débito"]) {
  await page.locator("#pag_formaPagamento").selectOption({ label: forma });
  await page.waitForTimeout(500);
  opcoes[forma] = await page.evaluate(() => {
    const vis = (el) => el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== "none";
    return [...document.querySelectorAll("select")].filter(vis).map((s) => ({
      id: s.id,
      label: (s.closest(".form-group")?.querySelector("label")?.innerText || "").trim(),
      value: s.options[s.selectedIndex]?.text || "",
      options: [...s.options].map((o) => o.text).slice(0, 16)
    }));
  });
}
fs.writeFileSync(path.join(outDir, "OS-ADD-PAG-OPCOES.json"), JSON.stringify(opcoes, null, 2));

await page.locator("input[name='nomeContato']").fill("");
await page.evaluate(() => document.getElementById("botaoSalvar")?.click());
await page.waitForTimeout(1200);
const erro = await page.evaluate(() => {
  const box = [...document.querySelectorAll(".alert, .toast, .gritter-item, [class*='error'], .has-error")].map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter((t) => t.length > 8 && t.length < 500);
  return { box: box.slice(0, 8), topo: document.body.innerText.split("\n").slice(0, 12) };
});
fs.writeFileSync(path.join(outDir, "OS-ADD-ERRO-SALVAR.json"), JSON.stringify(erro, null, 2));
console.log("erro", JSON.stringify(erro.box));
await shot("27-erro");

await page.locator("#vendedor").click();
await page.locator("#vendedor").type("a", { delay: 60 });
await page.waitForTimeout(1200);
const vend = await page.evaluate(() => [...document.querySelectorAll(".ui-menu-item")].filter((e) => e.offsetParent).map((e) => e.innerText.trim()).slice(0, 6));
console.log("vendedor", JSON.stringify(vend));

await page.locator("#dataPrevista").click();
await page.waitForTimeout(500);
const cal = await page.evaluate(() => {
  const c = document.querySelector(".datepicker, .ui-datepicker, .bootstrap-datetimepicker-widget");
  return c ? c.innerText.replace(/\s+/g, " ").trim().slice(0, 200) : "";
});
console.log("cal", cal);
await shot("28-calendario");

await browser.close();
