/** Detalhe observável do cadastro de OS: visibilidade, estilos, modais e validações. */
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
await page.waitForTimeout(4000);
if (await page.locator('input[type="password"]').count()) {
  console.log("sessao-expirada");
  await browser.close();
  process.exit(2);
}

function visivelInfo() {
  return page.evaluate(() => {
    const vis = (el) => {
      if (!el) return false;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    const nomes = [
      "equipamento", "equipamento_serie", "descricaoProblema", "observacoes", "localPrestacao",
      "produtoPecas", "totalPecas", "totalOrdemServico", "data", "dataPrevista", "horaPrevista",
      "dataConclusao", "pag_conta", "pag_meioBoleto", "pag_idMeioPagamento", "pag_bandeira",
      "pag_numeroParcelasLinkPagamento", "pag_vencimentoPix", "pag_categoria", "pag_condicao"
    ];
    const campos = {};
    for (const id of nomes) {
      const el = document.getElementById(id) || document.querySelector(`[name="${id}"]`);
      campos[id] = el ? { existe: true, visivel: vis(el), value: el.value || "", label: (el.closest(".form-group, .row, td, div")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80) } : { existe: false };
    }
    const estilo = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        sel, w: Math.round(r.width), h: Math.round(r.height),
        bg: s.backgroundColor, color: s.color, border: s.border, radius: s.borderRadius,
        font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, pad: s.padding, shadow: s.boxShadow
      };
    };
    return {
      campos,
      estilos: [
        estilo(".panel-item, .panel"),
        estilo("#numeroOrdemServico"),
        estilo("#nomeContato"),
        estilo("button.btn-primary"),
        estilo("button.btn-default"),
        estilo("a.btn-link, button.btn-link"),
        estilo("h3, .panel-title, legend")
      ].filter(Boolean),
      titulos: [...document.querySelectorAll("h1,h2,h3,h4,.panel-heading,legend,.page-header")].filter(vis).map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 30),
      links: [...document.querySelectorAll("a,button")].filter(vis).map((e) => ({ t: (e.innerText || e.title || "").replace(/\s+/g, " ").trim(), title: e.title || "", id: e.id || "" })).filter((x) => x.t || x.title).slice(0, 80)
    };
  });
}

const ids = await page.evaluate(() => [...document.querySelectorAll("input,select,textarea")].filter((el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}).map((el) => ({ tag: el.tagName, type: el.type, id: el.id, name: el.name, ph: el.placeholder || "", value: String(el.value || "").slice(0, 80) })));
fs.writeFileSync(path.join(outDir, "OS-ADD-CAMPOS-VISIVEIS.json"), JSON.stringify(ids, null, 2));
const inicial = await visivelInfo();
fs.writeFileSync(path.join(outDir, "OS-ADD-VISIBILIDADE.json"), JSON.stringify(inicial, null, 2));
console.log("vis", JSON.stringify(Object.fromEntries(Object.entries(inicial.campos).map(([k, v]) => [k, v.visivel]))));

async function dump(nome) {
  const texto = await page.evaluate(() => {
    const painel = document.querySelector(".panel-item, form, #root") || document.body;
    return painel.innerText.replace(/\n{2,}/g, "\n").slice(0, 6000);
  });
  const msgs = await page.evaluate(() => [...document.querySelectorAll(".alert, .toast, .toast-message, .gritter-item, .mensagem, [role=alert], .error, .help-block, .has-error, .tipsy-inner, .modal, .ui-dialog")]
    .filter((e) => e.offsetParent !== null || getComputedStyle(e).display !== "none")
    .map((e) => ({ cls: e.className, text: e.innerText.replace(/\s+/g, " ").trim().slice(0, 400) }))
    .filter((x) => x.text)
    .slice(0, 12));
  fs.writeFileSync(path.join(outDir, `OS-ADD-${nome}.txt`), texto + "\n\nMSGS\n" + JSON.stringify(msgs, null, 2));
  await page.screenshot({ path: path.join(capDir, `${nome}.png`), fullPage: true });
  console.log("shot", nome, "msgs", msgs.length);
  return { texto, msgs };
}

const campoCliente = page.locator("input[name='nomeContato']").first();
await campoCliente.click();
await campoCliente.fill("");
await campoCliente.type("ELEN", { delay: 40 });
await page.waitForTimeout(1800);
const sugCliente = await page.evaluate(() => [...document.querySelectorAll("ul li, .ac_results div, .dropdown-menu li")]
  .filter((e) => e.offsetParent && /ELEN/i.test(e.innerText))
  .map((e) => ({ cls: e.className, text: e.innerText.replace(/\s+/g, " ").trim().slice(0, 120) }))
  .slice(0, 8));
fs.writeFileSync(path.join(outDir, "OS-ADD-SUGESTAO-CLIENTE.json"), JSON.stringify(sugCliente, null, 2));
console.log("sug-cliente", sugCliente.length);
if (sugCliente.length) {
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("ul li, .ac_results div, .dropdown-menu li")].find((e) => e.offsetParent && /ELEN/i.test(e.innerText));
    el?.click();
  });
  await page.waitForTimeout(1800);
}
await page.waitForTimeout(400);
const urlAposCliente = page.url();
const textoAposCliente = await page.evaluate(() => document.body.innerText.slice(0, 500));
console.log("apos-cliente", urlAposCliente, textoAposCliente.includes("dados do cliente"));
await page.evaluate(() => {
  const el = [...document.querySelectorAll("a,button")].find((e) => /dados do cliente/i.test(e.innerText || ""));
  el?.click();
});
await page.waitForTimeout(800);
const clienteCampos = await page.evaluate(() => {
  const ids = ["tipo", "cnpj", "ie", "rg", "dataNascimento", "cep", "cidade", "uf", "endereco", "bairro", "numero", "complemento", "fone", "celular", "email"];
  const out = {};
  for (const id of ids) {
    const el = document.getElementById(id) || document.querySelector(`[name="contato[${id}]"]`);
    out[id] = el ? el.value : null;
  }
  const extras = [...document.querySelectorAll("button, a")].filter((e) => e.offsetParent && /receita|cep|consultar/i.test((e.title || "") + (e.innerText || ""))).map((e) => ({ t: e.innerText.trim(), title: e.title, id: e.id }));
  return { out, extras };
});
fs.writeFileSync(path.join(outDir, "OS-ADD-CLIENTE-PREENCHIDO.json"), JSON.stringify(clienteCampos, null, 2));
await dump("13-cliente-dados");

await page.locator("#produto, input[name='produto']").first().click();
await page.locator("#produto, input[name='produto']").first().fill("");
await page.locator("#produto, input[name='produto']").first().type("caneca", { delay: 50 });
await page.waitForTimeout(2200);
const sugItem = await page.evaluate(() => [...document.querySelectorAll("ul li, .ac_results *, .dropdown-menu li, table tr")]
  .filter((e) => e.offsetParent && /caneca/i.test(e.innerText) && e.innerText.trim().length < 180)
  .map((e) => ({ tag: e.tagName, cls: String(e.className).slice(0, 80), text: e.innerText.replace(/\s+/g, " ").trim().slice(0, 140) }))
  .slice(0, 12));
fs.writeFileSync(path.join(outDir, "OS-ADD-SUGESTAO-ITEM.json"), JSON.stringify(sugItem, null, 2));
console.log("sug-item", sugItem.length);
await dump("14-item-caneca");

if (sugItem.length) {
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("ul li, .ac_results li, .dropdown-menu li")].find((e) => e.offsetParent && /caneca/i.test(e.innerText));
    el?.click();
  });
  await page.waitForTimeout(1000);
  await dump("15-item-escolhido");
  await page.locator("button.btn-salvar-completerLinhaInclusaoProduto, button:has-text('salvar')").first().click({ force: true }).catch(() => null);
  await page.waitForTimeout(800);
  await dump("16-item-salvo");
}

await page.evaluate(() => {
  const b = document.getElementById("buscaAvancadaItem") || [...document.querySelectorAll("button,a")].find((e) => /busca avançada de itens/i.test(e.innerText));
  b?.click();
});
await page.waitForTimeout(1800);
const modal = await page.evaluate(() => {
  const m = [...document.querySelectorAll(".modal, .ui-dialog, [role=dialog], .popup")].find((e) => getComputedStyle(e).display !== "none" && e.innerText.trim());
  return m ? { cls: m.className, text: m.innerText.replace(/\s+/g, " ").trim().slice(0, 1500), html: m.innerHTML.slice(0, 2500) } : null;
});
fs.writeFileSync(path.join(outDir, "OS-ADD-MODAL-ITENS.json"), JSON.stringify(modal, null, 2));
await dump("17-busca-avancada");
await page.keyboard.press("Escape");
await page.evaluate(() => document.querySelector(".modal .close, .ui-dialog-titlebar-close, button.close")?.click());
await page.waitForTimeout(500);

await page.evaluate(() => {
  const b = [...document.querySelectorAll("button,a")].find((e) => /adicionar serviço/i.test(e.innerText) && e.offsetParent);
  b?.click();
});
await page.waitForTimeout(700);
await dump("18-adicionar-servico");

const formas = ["Pix", "Dinheiro", "Cartão de crédito", "Boleto", "Crediário", "Múltiplas", "Cheque", "Depósito", "Vale-troca", "Link de pagamento"];
const pagamentos = {};
for (const forma of formas) {
  await page.locator("#pag_formaPagamento").selectOption({ label: forma }).catch(() => null);
  await page.waitForTimeout(700);
  pagamentos[forma] = await page.evaluate(() => {
    const bloco = document.querySelector("#pag_formaPagamento")?.closest(".panel, form, section, div")?.parentElement;
    const root = document.body;
    const vis = (el) => el && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0;
    const labels = [...root.querySelectorAll("label, .control-label")].filter(vis).map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter(Boolean);
    const idx = labels.findIndex((t) => t === "Forma de recebimento");
    return labels.slice(Math.max(0, idx), idx + 18);
  });
  console.log("pag", forma, (pagamentos[forma] || []).slice(0, 8).join(" | "));
}
fs.writeFileSync(path.join(outDir, "OS-ADD-PAGAMENTOS.json"), JSON.stringify(pagamentos, null, 2));
await page.locator("#pag_formaPagamento").selectOption({ label: "Pix" }).catch(() => null);
await page.waitForTimeout(500);
await dump("19-pagamento-pix");

await page.locator("#checkbox-informar-local-prestacao").check({ force: true }).catch(() => null);
await page.waitForTimeout(600);
await dump("20-municipio");

await page.locator("input[name='nomeContato']").first().fill("");
await page.evaluate(() => {
  const b = [...document.querySelectorAll("button.btn-primary")].find((e) => /^salvar$/i.test(e.innerText.trim()) && e.offsetParent);
  b?.click();
});
await page.waitForTimeout(1800);
const val = await dump("21-salvar-vazio");
console.log("dialogos", JSON.stringify(dialogos));
console.log("validacao", JSON.stringify(val.msgs));
await browser.close();
