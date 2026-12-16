/**
 * Captura observável da listagem Olist Ordens de Produção.
 * Não grava, exclui nem lança estoque: abre menus/modais e cancela.
 * Saída: docs/tiny-fonte/ordens-producao/
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte/ordens-producao");
const capDir = path.join(outDir, "capturas");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const LIST_URL = "https://erp.olist.com/ordens_producao#list";

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(k in process.env) || process.env[k] === "") process.env[k] = v;
  }
}
loadEnvFile(path.join(__dirname, ".env"));

const user = process.env.TINY_USER || "";
const pass = process.env.TINY_PASS || "";
const headless = process.env.TINY_HEADLESS !== "0";

fs.mkdirSync(capDir, { recursive: true });

function saveJson(name, data) {
  const p = path.join(outDir, name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2), "utf8");
  console.log("wrote", name);
}

function redact(s) {
  return String(s || "").replace(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, "[REDACTED_JWT]");
}

async function login(page) {
  await page.goto("https://erp.tiny.com.br/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1200);
  const passSel = 'input[name="password"], input#password, input[type="password"]';
  const userSel = 'input[name="username"], input#username, input[type="email"], input[type="text"]';
  if (await page.locator(passSel).first().isVisible().catch(() => false)) {
    await page.locator(userSel).first().fill(user);
    await page.locator(passSel).first().fill(pass);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null),
      page.getByRole("button", { name: /entrar/i }).click(),
    ]);
    await page.waitForTimeout(3500);
  }
  try {
    await page.waitForURL(/erp\.olist\.com|erp\.tiny\.com\.br\/(?!.*login)/i, { timeout: 120000 });
  } catch { /* */ }
  if (!/erp\.olist\.com/i.test(page.url())) {
    await page.goto("https://erp.olist.com/", { waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null);
    await page.waitForTimeout(2500);
  }
}

async function dumpPage(page) {
  return page.evaluate(() => {
    const txt = (el) => (el?.innerText || "").trim().replace(/\s+/g, " ");
    const vis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden";
    };
    const styleOf = (el, props) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const out = {
        tag: el.tagName.toLowerCase(),
        class: String(el.className || "").slice(0, 180),
        text: txt(el).slice(0, 180),
        box: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) },
      };
      for (const p of props) out[p] = cs.getPropertyValue(p);
      return out;
    };
    const props = ["display", "background-color", "color", "font-family", "font-size", "font-weight", "padding", "margin", "border", "border-radius", "height", "gap", "box-shadow"];

    const buttons = [...document.querySelectorAll("a, button, [role=button], [role=menuitem]")].map((el) => {
      if (!vis(el)) return null;
      const r = el.getBoundingClientRect();
      return {
        text: (txt(el) || el.getAttribute("title") || el.getAttribute("aria-label") || "").slice(0, 140),
        tag: el.tagName.toLowerCase(),
        id: el.id || "",
        class: String(el.className || "").slice(0, 180),
        href: el.getAttribute("href") || "",
        title: el.getAttribute("title") || "",
        aria: el.getAttribute("aria-label") || "",
        box: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) },
      };
    }).filter((b) => b && (b.text || b.title || b.aria));

    const inputs = [...document.querySelectorAll("input, select, textarea")].filter(vis).map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute("type") || "",
      id: el.id || "",
      name: el.getAttribute("name") || "",
      placeholder: el.getAttribute("placeholder") || "",
      value: String(el.value || "").slice(0, 80),
      label: txt(el.closest("label")) || "",
    }));

    const tabs = [...document.querySelectorAll("a, button, li, span")].filter((el) => {
      const t = txt(el);
      return vis(el) && /^(todas|em aberto|em andamento|finalizada|finalizadas|cancelada|canceladas|pendente|mais)/i.test(t) && t.length < 40;
    }).slice(0, 40).map((el) => ({
      text: txt(el).slice(0, 80),
      class: String(el.className || "").slice(0, 160),
      tag: el.tagName.toLowerCase(),
    }));

    const headers = [...document.querySelectorAll("table thead th, [role=columnheader]")].map((el) => txt(el).slice(0, 80));
    const rows = [...document.querySelectorAll("table tbody tr")].slice(0, 12).map((tr) => ({
      cells: [...tr.querySelectorAll("td")].map((td) => txt(td).slice(0, 140)),
      html: tr.outerHTML.slice(0, 2500),
    }));

    const menus = [...document.querySelectorAll(".dropdown-menu, .popover, [role=menu], .menu, ul.dropdown-menu")].filter(vis).map((el) => ({
      class: String(el.className || "").slice(0, 160),
      text: txt(el).slice(0, 800),
      items: [...el.querySelectorAll("a, button, li")].map((item) => txt(item).slice(0, 120)).filter(Boolean).slice(0, 40),
    }));

    const dialogs = [...document.querySelectorAll(".modal, [role=dialog], .ui-dialog, .popup")].filter(vis).map((el) => ({
      class: String(el.className || "").slice(0, 160),
      text: txt(el).slice(0, 1500),
    }));

    const main = document.querySelector("#root, #app, main, .page, body");
    return {
      url: location.href,
      title: document.title,
      bodyText: txt(document.body).slice(0, 4000),
      buttons,
      inputs,
      tabs,
      headers,
      rows,
      menus,
      dialogs,
      styles: {
        body: styleOf(document.body, props),
        title: styleOf([...document.querySelectorAll("h1,h2,.page-title")].find(vis), props),
        table: styleOf(document.querySelector("table"), props),
        th: styleOf(document.querySelector("table thead th"), props),
        td: styleOf(document.querySelector("table tbody td"), props),
        search: styleOf(document.querySelector("input[type=search], input[placeholder*='esquis'], input[placeholder*='usc']"), props),
      },
      mainClass: String(main?.className || "").slice(0, 180),
    };
  });
}

async function shot(page, name) {
  const p = path.join(capDir, name);
  await page.screenshot({ path: p, fullPage: true });
  console.log("shot", name);
}

async function clickByText(page, re) {
  const loc = page.getByRole("button", { name: re }).or(page.getByRole("link", { name: re })).or(page.getByText(re));
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const item = loc.nth(i);
    if (await item.isVisible().catch(() => false)) {
      await item.click({ timeout: 5000 }).catch(() => null);
      return true;
    }
  }
  return false;
}

async function closeOverlays(page) {
  await page.keyboard.press("Escape").catch(() => null);
  await page.waitForTimeout(400);
  const cancel = page.getByRole("button", { name: /cancelar|fechar|não|nao|voltar/i });
  if (await cancel.first().isVisible().catch(() => false)) {
    await cancel.first().click().catch(() => null);
    await page.waitForTimeout(400);
  }
}

async function main() {
  const browser = await chromium.launch({
    headless,
    channel: "msedge",
  });
  const context = await browser.newContext({
    storageState: fs.existsSync(statePath) ? statePath : undefined,
    viewport: { width: 1440, height: 960 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  const network = [];
  page.on("response", async (res) => {
    const url = res.url();
    if (!/ordem|producao|produção|marcador|filtro/i.test(url)) return;
    if (network.length > 80) return;
    network.push({ status: res.status(), url: redact(url).slice(0, 300), method: res.request().method() });
  });

  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2500);
  if (/login|accounts\.tiny|accounts\.olist/i.test(page.url()) || await page.locator('input[type="password"]').first().isVisible().catch(() => false)) {
    console.log("session expired, logging in");
    await login(page);
    await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(3500);
  }
  await context.storageState({ path: statePath });
  console.log("url", page.url());

  await page.waitForTimeout(2000);
  await shot(page, "01-lista.png");
  const lista = await dumpPage(page);
  saveJson("LISTA.json", { capturedAt: new Date().toISOString(), ...lista });

  const passos = [];

  async function passo(nome, fn) {
    try {
      await fn();
      await page.waitForTimeout(800);
      await shot(page, `${nome}.png`);
      const dump = await dumpPage(page);
      passos.push({
        nome,
        url: dump.url,
        menus: dump.menus,
        dialogs: dump.dialogs,
        buttons: dump.buttons.filter((b) => b.box.y < 280 || /ação|acoes|imprimir|excluir|clonar|situa|marcador|estoque|etiqueta|filtro/i.test(b.text)).slice(0, 40),
        inputs: dump.inputs.slice(0, 40),
        bodyHint: dump.bodyText.slice(0, 1800),
      });
      console.log("passo", nome, "menus", dump.menus.length, "dialogs", dump.dialogs.length);
    } catch (e) {
      passos.push({ nome, erro: String(e).slice(0, 300) });
      console.log("passo falhou", nome, String(e).slice(0, 180));
    }
  }

  await passo("02-filtros", async () => {
    const ok = await clickByText(page, /^filtros$/i);
    if (!ok) throw new Error("filtros não encontrado");
  });
  await closeOverlays(page);
  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1500);

  await passo("03-mais-acoes", async () => {
    const ok = await clickByText(page, /mais ações|mais acoes/i);
    if (!ok) throw new Error("mais ações não encontrado");
  });

  const menuMais = passos.at(-1)?.menus || [];
  const itensMais = [...new Set(menuMais.flatMap((m) => m.items || []))];
  saveJson("MAIS-ACOES.json", { itens: itensMais, menus: menuMais });

  for (const item of itensMais.slice(0, 16)) {
    const seguro = item.replace(/\s+/g, " ").trim();
    if (!seguro || /mais ações/i.test(seguro)) continue;
    await passo(`04-acao-${seguro.slice(0, 40).replace(/[^\wÀ-ú]+/g, "-")}`, async () => {
      await clickByText(page, /mais ações|mais acoes/i);
      await page.waitForTimeout(400);
      const alvo = page.getByText(seguro, { exact: true }).first();
      if (!(await alvo.isVisible().catch(() => false))) throw new Error("item sumiu: " + seguro);
      await alvo.click();
      await page.waitForTimeout(900);
    });
    await closeOverlays(page);
    if (!/#list/.test(page.url())) {
      await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.waitForTimeout(1200);
    }
  }

  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1500);

  await passo("05-selecao", async () => {
    const check = page.locator("table tbody input[type=checkbox]").first();
    if (!(await check.count())) throw new Error("sem checkbox");
    await check.check({ force: true });
  });

  await passo("06-menu-linha", async () => {
    const dots = page.locator("table tbody tr").first().locator("button, a, [title*='aç'], .dropdown-toggle, i.fa-ellipsis, .icon-menu");
    const n = await dots.count();
    let clicked = false;
    for (let i = 0; i < n; i++) {
      const el = dots.nth(i);
      const label = ((await el.getAttribute("title")) || (await el.innerText().catch(() => "")) || "").trim();
      const box = await el.boundingBox();
      if (!box) continue;
      if (/ação|acoes|menu|mais|\.\.\.|⋯|⋮/i.test(label) || box.width < 40) {
        await el.click({ force: true }).catch(() => null);
        clicked = true;
        break;
      }
    }
    if (!clicked) {
      const last = page.locator("table tbody tr").first().locator("td").last();
      await last.click({ force: true });
    }
  });

  const menuLinha = passos.at(-1)?.menus || [];
  saveJson("MENU-LINHA.json", { menus: menuLinha, bodyHint: passos.at(-1)?.bodyHint || "" });
  await closeOverlays(page);

  await passo("07-incluir", async () => {
    const ok = await clickByText(page, /incluir ordem/i);
    if (!ok) throw new Error("incluir não encontrado");
    await page.waitForTimeout(1500);
  });
  const formIncluir = await dumpPage(page);
  saveJson("FORM-INCLUIR.json", { capturedAt: new Date().toISOString(), url: formIncluir.url, buttons: formIncluir.buttons, inputs: formIncluir.inputs, bodyText: formIncluir.bodyText, headers: formIncluir.headers });
  await shot(page, "07-incluir-full.png");

  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1800);

  await passo("08-abrir-linha", async () => {
    const row = page.locator("table tbody tr").first();
    if (!(await row.count())) throw new Error("sem linhas");
    const link = row.locator("a").first();
    if (await link.count()) await link.click();
    else await row.click();
    await page.waitForTimeout(1500);
  });
  const formEdit = await dumpPage(page);
  saveJson("FORM-EDITAR.json", { capturedAt: new Date().toISOString(), url: formEdit.url, buttons: formEdit.buttons, inputs: formEdit.inputs, bodyText: formEdit.bodyText, headers: formEdit.headers });
  await shot(page, "08-editar-full.png");

  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1500);

  await passo("09-abas", async () => {
    const aba = page.getByText(/^em aberto$/i).first();
    if (await aba.isVisible().catch(() => false)) await aba.click();
  });

  await passo("10-pesquisa", async () => {
    const busca = page.locator("input[type=search], input[placeholder*='esquis' i], input[placeholder*='usc' i]").first();
    if (!(await busca.count())) throw new Error("sem campo de pesquisa");
    await busca.fill("1");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1200);
  });

  saveJson("PASSOS.json", { capturedAt: new Date().toISOString(), passos });
  saveJson("NETWORK.json", { items: network });
  console.log("DONE lista buttons", lista.buttons.length, "headers", lista.headers.join(" | "), "rows", lista.rows.length, "passos", passos.length);
  await browser.close();
}

main().catch((e) => {
  console.error(String(e).slice(0, 500));
  process.exit(1);
});
