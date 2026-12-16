/**
 * Dump completo da UI Notas de Serviço Olist: list + add + botões/ações/CSS/DOM.
 * Saída: docs/tiny-fonte/notas-servico/
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte/notas-servico");
const capDir = path.join(outDir, "capturas");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const LIST_URL = "https://erp.olist.com/notas_servico#list";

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
  console.log("wrote", p);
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

async function dumpUi(page) {
  return page.evaluate(() => {
    const txt = (el) => (el?.innerText || "").trim().replace(/\s+/g, " ");
    const pick = (el, props) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const out = { tag: el.tagName.toLowerCase(), class: (el.className || "").toString().slice(0, 200), text: txt(el).slice(0, 160) };
      for (const p of props) out[p] = cs.getPropertyValue(p);
      const r = el.getBoundingClientRect();
      out.box = { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
      return out;
    };
    const styleProps = [
      "display", "background-color", "color", "font-family", "font-size", "font-weight",
      "padding", "margin", "border", "border-radius", "height", "width", "gap", "box-shadow",
    ];
    const qa = (sel) => [...document.querySelectorAll(sel)];

    function csVisible(el) {
      const cs = getComputedStyle(el);
      return cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0";
    }

    const buttons = qa("a, button").map((el) => {
      const t = (txt(el) || el.getAttribute("title") || el.getAttribute("aria-label") || "").slice(0, 120);
      if (!t && !el.className) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 && r.height < 2) return null;
      return {
        text: t,
        tag: el.tagName.toLowerCase(),
        id: el.id || "",
        class: (el.className || "").toString().slice(0, 180),
        href: el.getAttribute("href") || "",
        onclick: (el.getAttribute("onclick") || "").slice(0, 200),
        visible: !!(r.width && r.height && csVisible(el)),
        box: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) },
      };
    }).filter(Boolean);

    const menus = qa(".dropdown-menu, .ctt-menu, #jqContextMenu, .popover, .menu-acoes li, .dropdown-menu li, .dropdown-menu a").map((el) => ({
      text: txt(el).slice(0, 160),
      class: (el.className || "").toString().slice(0, 160),
      href: el.getAttribute("href") || "",
      onclick: (el.getAttribute("onclick") || "").slice(0, 200),
    }));

    const tabs = qa("a.item-sit, [role=tab], .nav-tabs a, .abas a, .filtro-situacao a, .item-sit").map((el) => ({
      text: txt(el).slice(0, 120),
      class: (el.className || "").toString().slice(0, 160),
      active: /active|selecion|is-active|current/i.test(el.className || ""),
      html: el.outerHTML.slice(0, 500),
    }));

    const headers = qa("table thead th, [role=columnheader]").map((el) => txt(el).slice(0, 80));
    const rows = qa("table tbody tr").slice(0, 40).map((tr) => ({
      cells: [...tr.querySelectorAll("td")].map((td) => txt(td).slice(0, 120)),
      html: tr.outerHTML.slice(0, 2000),
    }));

    const root =
      document.querySelector("#conteudo") ||
      document.querySelector("#page") ||
      document.querySelector(".page") ||
      document.querySelector("main") ||
      document.body;

    const toolbar = document.querySelector(".botoes, .toolbar, .page-actions, .acoes, .featured-actions, .topo-pagina");
    const filters = document.querySelector(".filtros, .filters, .filtro, .pesquisa");
    const table = document.querySelector("table.tabela, table.table, #tabela table, table");

    const scriptHints = [...document.scripts]
      .map((s) => s.textContent || "")
      .filter((t) => /nota.?serv|nfs|NFSe|incluirNota|acoesNota|listarNota|button-navigate|imprimir/i.test(t))
      .map((t) => t.slice(0, 2500));

    const fns = Object.keys(window).filter((k) => /nota|Nota|nfs|Nfs|servico|Servico|acao|Acao/i.test(k)).slice(0, 80);

    return {
      url: location.href,
      title: document.title,
      theme: document.documentElement.getAttribute("data-theme") || document.body.className,
      tabs,
      headers,
      rows,
      buttons: buttons.slice(0, 150),
      menus: menus.slice(0, 100),
      styles: {
        root: pick(root, styleProps),
        toolbar: pick(toolbar, styleProps),
        filters: pick(filters, styleProps),
        table: pick(table, styleProps),
        h1: pick(document.querySelector("h1,h2,.page-title,.titulo"), styleProps),
        body: pick(document.body, styleProps),
      },
      bodyHint: txt(document.body).slice(0, 4000),
      mainHtml: (root?.innerHTML || "").slice(0, 60000),
      scriptHints,
      windowFns: fns,
      localStorage: (() => {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (/nota|nfs|filter|servic|theme|tema/i.test(k || "")) out[k] = (localStorage.getItem(k) || "").slice(0, 2000);
        }
        return out;
      })(),
    };
  });
}

async function main() {
  if (!user || !pass) {
    console.error("Defina TINY_USER/TINY_PASS");
    process.exit(2);
  }

  const browser = await chromium.launch({
    channel: "msedge",
    headless,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
    storageState: fs.existsSync(statePath) ? statePath : undefined,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  const network = [];
  page.on("response", async (res) => {
    try {
      const url = res.url();
      if (!/erp\.olist\.com\/services|notas_servico|NotaServico|NFSe|nfs/i.test(url)) return;
      const text = await res.text().catch(() => "");
      network.push({ status: res.status(), method: res.request().method(), url, preview: redact(text).slice(0, 4000) });
    } catch { /* */ }
  });

  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2000);
  if (/login|accounts/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
    await login(page);
    await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  }
  await page.waitForTimeout(5500);
  await page.locator(".close, button.close").first().click({ timeout: 2000 }).catch(() => null);

  await page.evaluate(() => {
    try {
      localStorage.setItem("tema", "dark");
      document.documentElement.setAttribute("data-theme", "dark");
    } catch { /* */ }
  });
  await page.waitForTimeout(1500);

  const listDump = await dumpUi(page);
  saveJson("NOTAS-SERVICO-UI-LIST.json", { capturedAt: new Date().toISOString(), ...listDump });
  await page.screenshot({ path: path.join(capDir, "notas-servico-ui-list.png"), fullPage: true });
  await page.screenshot({ path: path.join(capDir, "notas-servico-ui-list-vp.png"), fullPage: false });

  const acoes = await page.evaluate(() => {
    const items = [];
    const toggles = [...document.querySelectorAll(".btn-menu-acoes, [data-toggle=dropdown], .dropdown-toggle, button, a")].filter((el) =>
      /mais a[cç][oõ]es|a[cç][oõ]es/i.test(el.innerText || el.getAttribute("title") || el.getAttribute("aria-label") || "")
    );
    for (const t of toggles) {
      try { t.click(); } catch { /* */ }
    }
    for (const a of document.querySelectorAll(".dropdown-menu a, .dropdown-menu button, .dropdown-menu li, .menu-acoes a, .menu-acoes button")) {
      const text = (a.innerText || "").trim().replace(/\s+/g, " ");
      if (text) items.push({ text: text.slice(0, 120), href: a.getAttribute("href") || "", onclick: (a.getAttribute("onclick") || "").slice(0, 200), class: (a.className || "").toString().slice(0, 120) });
    }
    const fns = Object.keys(window).filter((k) =>
      /^(abrir|gerar|export|imprim|cancel|autoriz|enviar|clon|exclu|emitir|transmit)/i.test(k) || /Nota|Nfs|NFSe/i.test(k)
    );
    return { items: [...new Map(items.map((i) => [i.text, i])).values()], fns: fns.slice(0, 100) };
  });
  saveJson("NOTAS-SERVICO-ACOES.json", { capturedAt: new Date().toISOString(), ...acoes });
  await page.screenshot({ path: path.join(capDir, "notas-servico-ui-acoes.png"), fullPage: false });

  // Tentar abrir incluir / add
  await page.evaluate(() => {
    try {
      if (typeof incluirNotaServico === "function") incluirNotaServico();
      else if (typeof incluirNota === "function") incluirNota();
      else location.hash = "add";
    } catch {
      location.hash = "add";
    }
  });
  await page.waitForTimeout(4500);
  // clique em botão incluir se hash não mudou o form
  const incluirBtn = page.getByRole("button", { name: /incluir/i }).first();
  if (await incluirBtn.isVisible().catch(() => false)) {
    await incluirBtn.click().catch(() => null);
    await page.waitForTimeout(3500);
  }

  const addDump = await dumpUi(page);
  saveJson("NOTAS-SERVICO-UI-ADD.json", { capturedAt: new Date().toISOString(), ...addDump });
  await page.screenshot({ path: path.join(capDir, "notas-servico-ui-add.png"), fullPage: true });

  const form = await page.evaluate(() => {
    const sections = [...document.querySelectorAll(".panel, .card, fieldset, .box, .form-section, .grupo, .row")].slice(0, 50).map((el) => ({
      class: (el.className || "").toString().slice(0, 120),
      text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 220),
    }));
    const inputs = [...document.querySelectorAll("input[name], select[name], textarea[name], input[id], select[id], textarea[id]")].map((el) => {
      let options = [];
      if (el.tagName === "SELECT") {
        options = [...el.options].slice(0, 60).map((o) => ({ value: o.value, text: (o.textContent || "").trim().slice(0, 100) }));
      }
      const label = el.id ? document.querySelector(`label[for="${el.id}"]`) : null;
      return {
        name: el.name || "",
        id: el.id || "",
        type: el.type || el.tagName.toLowerCase(),
        label: (label?.innerText || "").trim().replace(/\s+/g, " ").slice(0, 120),
        value: String(el.value || "").slice(0, 150),
        placeholder: el.getAttribute("placeholder") || "",
        options,
      };
    });
    const footerBtns = [...document.querySelectorAll(".form-actions a, .form-actions button, .botoes-rodape a, .botoes-rodape button, .checkSend, button.btn-primary, button.btn-default")]
      .map((el) => ({ text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 80), class: (el.className || "").toString().slice(0, 120), onclick: (el.getAttribute("onclick") || "").slice(0, 160) }))
      .filter((b) => b.text);
    return {
      url: location.href,
      sections,
      inputs: inputs.slice(0, 120),
      footerBtns,
      labels: [...new Set([...document.querySelectorAll("label")].map((l) => (l.innerText || "").trim().replace(/\s+/g, " ").slice(0, 120)).filter(Boolean))],
    };
  });
  saveJson("NOTAS-SERVICO-UI-FORM.json", { capturedAt: new Date().toISOString(), ...form });

  const css = await page.evaluate(() => {
    const snippets = [];
    for (const sheet of [...document.styleSheets].slice(0, 40)) {
      try {
        const href = sheet.href || "inline";
        if (href.includes("olist") || href.includes("tiny") || href === "inline" || /styles|footable|animations/i.test(href)) {
          const rules = [...(sheet.cssRules || [])]
            .slice(0, 120)
            .map((r) => r.cssText)
            .filter((t) => /btn|tabela|item-sit|filtro|nota|servico|page-title|featured|nfs/i.test(t));
          if (rules.length) snippets.push({ href, rules: rules.slice(0, 50) });
        }
      } catch { /* cors */ }
    }
    return snippets.slice(0, 20);
  });
  saveJson("NOTAS-SERVICO-UI-CSS.json", { capturedAt: new Date().toISOString(), snippets: css });
  saveJson("NOTAS-SERVICO-UI-NETWORK.json", { capturedAt: new Date().toISOString(), items: network.slice(-120) });

  const allButtons = [...(listDump.buttons || []), ...(addDump.buttons || [])];
  const byText = new Map();
  for (const b of allButtons) {
    const key = `${b.text}|${b.onclick}|${b.href}`;
    if (!byText.has(key)) byText.set(key, b);
  }
  saveJson("NOTAS-SERVICO-BOTOES.json", {
    capturedAt: new Date().toISOString(),
    fonte: "https://erp.olist.com/notas_servico",
    listUrl: listDump.url,
    addUrl: addDump.url,
    acoesMenu: acoes.items,
    windowFns: [...new Set([...(listDump.windowFns || []), ...(acoes.fns || [])])],
    buttons: [...byText.values()],
    tabs: listDump.tabs,
    headers: listDump.headers,
    formLabels: form.labels,
    formFooter: form.footerBtns,
  });

  // Mapa humano
  const md = [
    "# Notas de Serviço — botões / ações (Olist)",
    "",
    `Fonte: \`${LIST_URL}\` · captura ${new Date().toISOString().slice(0, 10)}`,
    "",
    "## Topo",
    ...[...byText.values()]
      .filter((b) => b.visible && b.box?.y < 220)
      .slice(0, 30)
      .map((b) => `- **${b.text}** · \`${b.tag}\` · ${b.onclick || b.href || "(ui)"}`),
    "",
    "## Menu ações",
    ...(acoes.items.length ? acoes.items.map((a) => `- ${a.text}`) : ["- (vazio na captura)"]),
    "",
    "## Abas",
    ...(listDump.tabs || []).map((t) => `- ${t.text}${t.active ? " ← active" : ""}`),
    "",
    "## Colunas",
    ...(listDump.headers || []).map((h) => `- ${h}`),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(outDir, "NOTAS-SERVICO-BOTOES.md"), md, "utf8");

  console.log("DONE buttons=", byText.size, "acoes=", acoes.items.length, "tabs=", (listDump.tabs || []).length, "headers=", (listDump.headers || []).length);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
