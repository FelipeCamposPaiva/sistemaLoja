/**
 * Dump completo da UI Relatórios Olist: /relatorios_sistema?id=6
 * Saída: docs/tiny-fonte/relatorios-sistema/
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte/relatorios-sistema");
const capDir = path.join(outDir, "capturas");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const PAGE_URL = "https://erp.olist.com/relatorios_sistema?id=6";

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
      const out = {
        tag: el.tagName.toLowerCase(),
        class: (el.className || "").toString().slice(0, 200),
        text: txt(el).slice(0, 220),
      };
      for (const p of props) out[p] = cs.getPropertyValue(p);
      const r = el.getBoundingClientRect();
      out.box = { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
      return out;
    };
    const styleProps = [
      "display", "background-color", "color", "font-family", "font-size", "font-weight",
      "padding", "margin", "border", "border-radius", "height", "width", "gap", "box-shadow",
      "line-height", "letter-spacing", "text-decoration", "opacity",
    ];
    const qa = (sel) => [...document.querySelectorAll(sel)];

    function csVisible(el) {
      const cs = getComputedStyle(el);
      return cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0";
    }

    const buttons = qa("a, button").map((el) => {
      const t = (txt(el) || el.getAttribute("title") || el.getAttribute("aria-label") || "").slice(0, 140);
      if (!t && !el.className) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 && r.height < 2) return null;
      return {
        text: t,
        tag: el.tagName.toLowerCase(),
        id: el.id || "",
        class: (el.className || "").toString().slice(0, 200),
        href: el.getAttribute("href") || "",
        onclick: (el.getAttribute("onclick") || "").slice(0, 240),
        visible: !!(r.width && r.height && csVisible(el)),
        box: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) },
      };
    }).filter(Boolean);

    const cards = qa(
      ".relatorio, .card-relatorio, .item-relatorio, .lista-relatorios a, .lista-relatorios li, #conteudo .box, #conteudo .panel, .report-item, [class*=relatorio]"
    ).slice(0, 80).map((el) => ({
      text: txt(el).slice(0, 240),
      class: (el.className || "").toString().slice(0, 180),
      href: el.getAttribute("href") || el.querySelector("a")?.getAttribute("href") || "",
      html: el.outerHTML.slice(0, 1200),
      box: (() => {
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
      })(),
    }));

    const linksRel = qa("a[href*='relatorio'], a[href*='Relatorio'], a[onclick*='relatorio'], a[onclick*='Relatorio']")
      .map((el) => ({
        text: txt(el).slice(0, 160),
        href: el.getAttribute("href") || "",
        onclick: (el.getAttribute("onclick") || "").slice(0, 240),
        class: (el.className || "").toString().slice(0, 160),
      }));

    const groups = qa("h1, h2, h3, h4, .page-title, .titulo, .grupo-titulo, .section-title, .titulo-grupo")
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        text: txt(el).slice(0, 160),
        class: (el.className || "").toString().slice(0, 160),
      }));

    const tabs = qa("a.item-sit, [role=tab], .nav-tabs a, .abas a, .filtro-situacao a, .item-sit, .nav-pills a").map((el) => ({
      text: txt(el).slice(0, 120),
      class: (el.className || "").toString().slice(0, 160),
      active: /active|selecion|is-active|current/i.test(el.className || ""),
      href: el.getAttribute("href") || "",
      html: el.outerHTML.slice(0, 500),
    }));

    const inputs = qa("input, select, textarea").slice(0, 100).map((el) => {
      let options = [];
      if (el.tagName === "SELECT") {
        options = [...el.options].slice(0, 80).map((o) => ({ value: o.value, text: (o.textContent || "").trim().slice(0, 100) }));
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

    const root =
      document.querySelector("#conteudo") ||
      document.querySelector("#page") ||
      document.querySelector(".page") ||
      document.querySelector("main") ||
      document.body;

    const toolbar = document.querySelector(".botoes, .toolbar, .page-actions, .acoes, .featured-actions, .topo-pagina");
    const filters = document.querySelector(".filtros, .filters, .filtro, .pesquisa, .form-filtros");

    const scriptHints = [...document.scripts]
      .map((s) => s.textContent || "")
      .filter((t) => /relatorio|Relatorio|sistema|gerar|imprimir|export/i.test(t))
      .map((t) => t.slice(0, 3000));

    const fns = Object.keys(window).filter((k) => /relatorio|Relatorio|sistema|gerar|imprimir|export/i.test(k)).slice(0, 120);

    return {
      url: location.href,
      title: document.title,
      theme: document.documentElement.getAttribute("data-theme") || document.body.className,
      tabs,
      groups,
      cards,
      linksRel: linksRel.slice(0, 80),
      inputs,
      buttons: buttons.slice(0, 200),
      styles: {
        root: pick(root, styleProps),
        toolbar: pick(toolbar, styleProps),
        filters: pick(filters, styleProps),
        h1: pick(document.querySelector("h1,h2,.page-title,.titulo"), styleProps),
        body: pick(document.body, styleProps),
        firstCard: pick(document.querySelector(".relatorio, .card-relatorio, .item-relatorio, #conteudo .box, #conteudo a"), styleProps),
      },
      bodyHint: txt(document.body).slice(0, 6000),
      mainHtml: (root?.innerHTML || "").slice(0, 90000),
      scriptHints,
      windowFns: fns,
      breadcrumb: txt(document.querySelector(".breadcrumb, .trilha, nav[aria-label], .dash-crumb") || document.querySelector("#conteudo")).slice(0, 300),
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
      if (!/erp\.olist\.com\/(services|relatorio)|relatorios_sistema/i.test(url)) return;
      const text = await res.text().catch(() => "");
      network.push({ status: res.status(), method: res.request().method(), url, preview: redact(text).slice(0, 4000) });
    } catch { /* */ }
  });

  await page.goto(PAGE_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2000);
  if (/login|accounts/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
    await login(page);
    await page.goto(PAGE_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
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

  const dump = await dumpUi(page);
  saveJson("RELATORIOS-SISTEMA-UI.json", { capturedAt: new Date().toISOString(), id: 6, ...dump });
  await page.screenshot({ path: path.join(capDir, "relatorios-sistema-ui.png"), fullPage: true });
  await page.screenshot({ path: path.join(capDir, "relatorios-sistema-ui-vp.png"), fullPage: false });

  const acoes = await page.evaluate(() => {
    const items = [];
    const toggles = [...document.querySelectorAll(".btn-menu-acoes, [data-toggle=dropdown], .dropdown-toggle, button, a")].filter((el) =>
      /mais a[cç][oõ]es|a[cç][oõ]es|op[cç][oõ]es/i.test(el.innerText || el.getAttribute("title") || el.getAttribute("aria-label") || "")
    );
    for (const t of toggles) {
      try { t.click(); } catch { /* */ }
    }
    for (const a of document.querySelectorAll(".dropdown-menu a, .dropdown-menu button, .dropdown-menu li, .menu-acoes a, .menu-acoes button")) {
      const text = (a.innerText || "").trim().replace(/\s+/g, " ");
      if (text) {
        items.push({
          text: text.slice(0, 120),
          href: a.getAttribute("href") || "",
          onclick: (a.getAttribute("onclick") || "").slice(0, 200),
          class: (a.className || "").toString().slice(0, 120),
        });
      }
    }
    const fns = Object.keys(window).filter((k) =>
      /^(abrir|gerar|export|imprim|cancel|enviar|clon|exclu)/i.test(k) || /Relatorio|relatorio/i.test(k)
    );
    return { items: [...new Map(items.map((i) => [i.text, i])).values()], fns: fns.slice(0, 100) };
  });
  saveJson("RELATORIOS-SISTEMA-ACOES.json", { capturedAt: new Date().toISOString(), ...acoes });
  await page.screenshot({ path: path.join(capDir, "relatorios-sistema-ui-acoes.png"), fullPage: false });

  // Captura CSS relevante
  const css = await page.evaluate(() => {
    const snippets = [];
    for (const sheet of [...document.styleSheets].slice(0, 50)) {
      try {
        const href = sheet.href || "inline";
        if (href.includes("olist") || href.includes("tiny") || href === "inline" || /styles|footable|animations|relatorio/i.test(href)) {
          const rules = [...(sheet.cssRules || [])]
            .slice(0, 200)
            .map((r) => r.cssText)
            .filter((t) => /btn|relatorio|page-title|featured|card|lista|grupo|filtro|breadcrumb|tabela/i.test(t));
          if (rules.length) snippets.push({ href, rules: rules.slice(0, 80) });
        }
      } catch { /* cors */ }
    }
    return snippets.slice(0, 25);
  });
  saveJson("RELATORIOS-SISTEMA-UI-CSS.json", { capturedAt: new Date().toISOString(), snippets: css });
  saveJson("RELATORIOS-SISTEMA-UI-NETWORK.json", { capturedAt: new Date().toISOString(), items: network.slice(-120) });

  // Extra: DOM de cada card/link de relatório com estilos computados
  const detail = await page.evaluate(() => {
    const txt = (el) => (el?.innerText || "").trim().replace(/\s+/g, " ");
    const root =
      document.querySelector("#conteudo") ||
      document.querySelector("#page") ||
      document.querySelector("main") ||
      document.body;

    const relLinks = [...root.querySelectorAll("a")].filter((a) => {
      const href = a.getAttribute("href") || "";
      const onclick = a.getAttribute("onclick") || "";
      const t = txt(a);
      return /relatorio/i.test(href + onclick + t) || /gerar|imprimir|exportar|visualizar/i.test(t);
    }).slice(0, 60).map((a) => {
      const cs = getComputedStyle(a);
      const r = a.getBoundingClientRect();
      return {
        text: txt(a).slice(0, 200),
        href: a.getAttribute("href") || "",
        onclick: (a.getAttribute("onclick") || "").slice(0, 240),
        class: (a.className || "").toString().slice(0, 180),
        color: cs.color,
        background: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        padding: cs.padding,
        borderRadius: cs.borderRadius,
        box: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) },
      };
    });

    const listBlocks = [...root.querySelectorAll("ul, ol, .lista, .list-group, .row, .grupo")]
      .slice(0, 40)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        class: (el.className || "").toString().slice(0, 160),
        text: txt(el).slice(0, 400),
        childCount: el.children.length,
      }));

    return {
      url: location.href,
      title: document.title,
      h1: txt(document.querySelector("h1, h2.page-title, .page-title, .titulo")),
      crumb: txt(document.querySelector(".breadcrumb")),
      relLinks,
      listBlocks,
      labels: [...new Set([...document.querySelectorAll("label")].map((l) => txt(l).slice(0, 120)).filter(Boolean))],
    };
  });
  saveJson("RELATORIOS-SISTEMA-UI-DETAIL.json", { capturedAt: new Date().toISOString(), ...detail });

  const byText = new Map();
  for (const b of dump.buttons || []) {
    const key = `${b.text}|${b.onclick}|${b.href}`;
    if (!byText.has(key)) byText.set(key, b);
  }
  saveJson("RELATORIOS-SISTEMA-BOTOES.json", {
    capturedAt: new Date().toISOString(),
    fonte: PAGE_URL,
    pageUrl: dump.url,
    acoesMenu: acoes.items,
    windowFns: [...new Set([...(dump.windowFns || []), ...(acoes.fns || [])])],
    buttons: [...byText.values()],
    tabs: dump.tabs,
    groups: dump.groups,
    cards: dump.cards,
    linksRel: dump.linksRel,
    inputs: dump.inputs,
  });

  const md = [
    "# Relatórios sistema id=6 — botões / ações (Olist)",
    "",
    `Fonte: \`${PAGE_URL}\` · captura ${new Date().toISOString().slice(0, 10)}`,
    "",
    `Título: **${dump.title || ""}**`,
    "",
    "## Grupos / títulos",
    ...(dump.groups || []).slice(0, 40).map((g) => `- **${g.text}** · \`${g.tag}\` · ${g.class || ""}`),
    "",
    "## Links / cards de relatório",
    ...(dump.linksRel || []).slice(0, 40).map((l) => `- **${l.text}** · ${l.href || l.onclick || "(ui)"}`),
    "",
    "## Topo (y < 260)",
    ...[...byText.values()]
      .filter((b) => b.visible && b.box?.y < 260)
      .slice(0, 40)
      .map((b) => `- **${b.text}** · \`${b.tag}\` · ${b.onclick || b.href || "(ui)"}`),
    "",
    "## Menu ações",
    ...(acoes.items.length ? acoes.items.map((a) => `- ${a.text}`) : ["- (vazio na captura)"]),
    "",
    "## Abas",
    ...(dump.tabs || []).map((t) => `- ${t.text}${t.active ? " ← active" : ""}`),
    "",
    "## Body hint",
    "```",
    (dump.bodyHint || "").slice(0, 2500),
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(outDir, "RELATORIOS-SISTEMA-BOTOES.md"), md, "utf8");

  try {
    await context.storageState({ path: statePath });
  } catch { /* */ }

  console.log(
    "DONE buttons=", byText.size,
    "acoes=", acoes.items.length,
    "cards=", (dump.cards || []).length,
    "linksRel=", (dump.linksRel || []).length,
    "groups=", (dump.groups || []).length
  );
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
