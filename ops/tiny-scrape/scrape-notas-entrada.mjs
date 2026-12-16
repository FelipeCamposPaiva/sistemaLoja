/**
 * Captura CSS/DOM/config de /notas_entrada#list (Olist/Tiny).
 * Uso: TINY_USER/TINY_PASS (+ TINY_HEADLESS) → node scrape-notas-entrada.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte");
const capDir = path.join(outDir, "capturas");

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    if (!(k in process.env) || process.env[k] === "") process.env[k] = v;
  }
}

loadEnvFile(path.join(__dirname, ".env"));

const user = process.env.TINY_USER || "";
const pass = process.env.TINY_PASS || "";
const headless = process.env.TINY_HEADLESS === "1";

fs.mkdirSync(capDir, { recursive: true });

function saveJson(name, data) {
  const p = path.join(outDir, name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2), "utf8");
  console.log("wrote", p);
}

async function launch() {
  const edgePaths = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  const edge = edgePaths.find((p) => fs.existsSync(p));
  if (edge) {
    console.log("browser=msedge", edge);
    return chromium.launch({
      channel: "msedge",
      headless,
      args: ["--disable-blink-features=AutomationControlled"],
    });
  }
  return chromium.launch({ headless });
}

async function login(page) {
  console.log("goto erp.tiny.com.br");
  await page.goto("https://erp.tiny.com.br/", {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page.waitForTimeout(1500);

  const userSel =
    'input[name="username"], input#username, input[type="email"], input[type="text"], input[placeholder*="email"]';
  const passSel = 'input[name="password"], input#password, input[type="password"]';
  if (await page.locator(passSel).first().isVisible().catch(() => false)) {
    console.log("login form detected");
    await page.locator(userSel).first().fill(user);
    await page.locator(passSel).first().fill(pass);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null),
      page.getByRole("button", { name: /entrar/i }).click(),
    ]);
    await page.waitForTimeout(4000);
  }

  try {
    await page.waitForURL(/erp\.olist\.com|erp\.tiny\.com\.br\/(?!.*login)/i, {
      timeout: 120000,
    });
  } catch {
    /* continua */
  }
  if (!/erp\.olist\.com/i.test(page.url())) {
    await page
      .goto("https://erp.olist.com/", { waitUntil: "domcontentloaded", timeout: 120000 })
      .catch(() => null);
    await page.waitForTimeout(3000);
  }

  const url = page.url();
  if (/accounts\.|openid-connect|login/i.test(url) && (await page.locator(passSel).count()) > 0) {
    await page.screenshot({ path: path.join(capDir, "login-failed.png"), fullPage: true });
    throw new Error("Ainda na tela de login — confira credenciais ou 2FA.");
  }
}

async function main() {
  if (!user || !pass) {
    console.error("Defina TINY_USER/TINY_PASS");
    process.exit(2);
  }

  const browser = await launch();
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await login(page);

  const target = "https://erp.olist.com/notas_entrada#list";
  console.log("goto", target);
  await page.goto(target, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(4500);
  // hash list às vezes precisa reload leve
  if (!/#list/i.test(page.url())) {
    await page.goto(target, { waitUntil: "networkidle", timeout: 120000 }).catch(() => null);
    await page.waitForTimeout(3000);
  }

  await page.screenshot({
    path: path.join(capDir, "notas-entrada-list.png"),
    fullPage: true,
  });
  await page.screenshot({
    path: path.join(capDir, "notas-entrada-list-viewport.png"),
    fullPage: false,
  });

  const dump = await page.evaluate(() => {
    const pick = (el, props) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const out = {};
      for (const p of props) out[p] = cs.getPropertyValue(p);
      const r = el.getBoundingClientRect();
      out._tag = el.tagName.toLowerCase();
      out._class = el.className?.toString?.().slice(0, 240) || "";
      out._text = (el.innerText || "").trim().slice(0, 160).replace(/\s+/g, " ");
      out._box = {
        w: Math.round(r.width),
        h: Math.round(r.height),
        x: Math.round(r.x),
        y: Math.round(r.y),
      };
      return out;
    };

    const styleProps = [
      "display",
      "flex-direction",
      "align-items",
      "justify-content",
      "gap",
      "padding",
      "padding-top",
      "padding-right",
      "padding-bottom",
      "padding-left",
      "margin",
      "margin-top",
      "margin-bottom",
      "background",
      "background-color",
      "color",
      "font-family",
      "font-size",
      "font-weight",
      "line-height",
      "border",
      "border-bottom",
      "border-radius",
      "box-shadow",
      "height",
      "min-height",
      "width",
      "max-width",
      "overflow",
      "text-transform",
      "letter-spacing",
      "white-space",
    ];

    const q = (sel) => document.querySelector(sel);
    const qa = (sel) => [...document.querySelectorAll(sel)];

    // heurísticas Olist/Tiny para lista
    const candidates = {
      root:
        q("#tabela") ||
        q(".tabela") ||
        q("[data-page]") ||
        q("main") ||
        q("#conteudo") ||
        q(".page") ||
        document.body,
      title:
        q("h1") ||
        q("h2") ||
        q(".page-title") ||
        q(".titulo") ||
        qa("h1,h2").find((el) => /nota/i.test(el.innerText || "")),
      tabs: q(".nav-tabs") || q(".abas") || q("[role=tablist]") || q(".tabs"),
      toolbar:
        q(".botoes") ||
        q(".toolbar") ||
        q(".acoes") ||
        q(".page-actions") ||
        q(".top-actions"),
      search: q("input[type=search]") || q("input[placeholder*=Busc i]") || q("input[placeholder*=Busca]") || q("input[placeholder*=busca]") || q("input[name=pesquisa]"),
      filters: q(".filtros") || q(".filters") || q(".filtro"),
      table:
        q("table.tabela") ||
        q("table.table") ||
        q(".tabela table") ||
        q("table") ||
        q("[role=grid]"),
      thead: q("table thead") || q("[role=rowgroup]"),
      pagination: q(".paginacao") || q(".pagination") || q(".pager"),
      chips: q(".chips") || q(".status-tabs") || q(".filtro-status"),
    };

    const styles = {};
    for (const [k, el] of Object.entries(candidates)) {
      styles[k] = pick(el, styleProps);
    }

    // abas / status
    const tabButtons = qa(
      ".nav-tabs a, .nav-tabs button, .abas a, .abas button, [role=tab], .tabs a, .tabs button"
    ).map((el) => ({
      text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 80),
      class: el.className?.toString?.().slice(0, 120) || "",
      active: /active|selecion|is-active|current/i.test(el.className || "") || el.getAttribute("aria-selected") === "true",
      style: pick(el, ["color", "font-size", "font-weight", "border-bottom", "padding", "background-color"]),
    }));

    // cabeçalhos da tabela
    const headers = qa("table thead th, table thead td, [role=columnheader]").map((el) => ({
      text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 60),
      class: el.className?.toString?.().slice(0, 120) || "",
      style: pick(el, ["color", "font-size", "font-weight", "text-align", "padding", "border-bottom", "background-color", "width", "min-width"]),
    }));

    // primeira linha de dados
    const firstRow = q("table tbody tr, [role=row]:not([role=columnheader])");
    const cells = firstRow
      ? [...firstRow.querySelectorAll("td, [role=gridcell]")].map((el) => ({
          text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 80),
          class: el.className?.toString?.().slice(0, 120) || "",
          style: pick(el, ["color", "font-size", "font-weight", "text-align", "padding", "border-bottom"]),
        }))
      : [];

    // botões de ação no topo
    const actionButtons = qa(
      "a.btn, button.btn, .botoes a, .botoes button, .toolbar a, .toolbar button, .page-actions a, .page-actions button, .acoes a, .acoes button"
    )
      .slice(0, 24)
      .map((el) => ({
        text: (el.innerText || el.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 80),
        class: el.className?.toString?.().slice(0, 160) || "",
        href: el.getAttribute("href") || "",
        style: pick(el, [
          "background-color",
          "color",
          "border",
          "border-radius",
          "padding",
          "font-size",
          "font-weight",
          "height",
          "box-shadow",
        ]),
      }));

    // CSS custom properties relevantes
    const rootCs = getComputedStyle(document.documentElement);
    const vars = {};
    for (const sheet of [...document.styleSheets]) {
      try {
        for (const rule of [...(sheet.cssRules || [])]) {
          if (rule.selectorText === ":root" || rule.selectorText === "html" || rule.selectorText === "body") {
            const txt = rule.cssText || "";
            const m = [...txt.matchAll(/--([a-zA-Z0-9-_]+)\s*:\s*([^;]+)/g)];
            for (const [, name, val] of m) vars[`--${name}`] = val.trim();
          }
        }
      } catch {
        /* cross-origin */
      }
    }
    // fallback computed
    for (const name of [
      "--primary",
      "--accent",
      "--color-primary",
      "--text",
      "--muted",
      "--line",
      "--bg",
      "--surface",
      "--font",
      "--brand",
    ]) {
      const v = rootCs.getPropertyValue(name).trim();
      if (v) vars[name] = v;
    }

    // stylesheets URLs (para referência)
    const sheets = [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href).slice(0, 40);

    // classes dominantes na página
    const classCount = {};
    qa("[class]").forEach((el) => {
      String(el.className)
        .split(/\s+/)
        .filter(Boolean)
        .forEach((c) => {
          classCount[c] = (classCount[c] || 0) + 1;
        });
    });
    const topClasses = Object.entries(classCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 60)
      .map(([c, n]) => ({ c, n }));

    // texto estrutural (breadcrumb / título / filtros)
    const bodyText = (document.body?.innerText || "").slice(0, 8000);

    // config localStorage / session relevantes
    const storage = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/nota|entrada|filtro|coluna|list|prefer|layout|tabela/i.test(k || "")) {
          storage[k] = String(localStorage.getItem(k) || "").slice(0, 500);
        }
      }
    } catch {
      /* ignore */
    }

    return {
      url: location.href,
      title: document.title,
      styles,
      tabButtons,
      headers,
      cells,
      actionButtons,
      vars,
      sheets,
      topClasses,
      bodyText,
      storage,
      meta: {
        viewport: { w: window.innerWidth, h: window.innerHeight },
        readyState: document.readyState,
      },
    };
  });

  saveJson("NOTAS-ENTRADA-LIST-DUMP.json", dump);

  // extrair CSS das folhas same-origin (amostra das regras que batem com classes top)
  const cssSnippets = await page.evaluate((topClasses) => {
    const wanted = new Set(topClasses.slice(0, 40).map((x) => x.c));
    const hits = [];
    for (const sheet of [...document.styleSheets]) {
      let href = "";
      try {
        href = sheet.href || "(inline)";
      } catch {
        href = "(blocked)";
      }
      try {
        for (const rule of [...(sheet.cssRules || [])]) {
          const sel = rule.selectorText || "";
          if (!sel) continue;
          const match = [...wanted].some((c) => sel.includes(`.${c}`) || sel.includes(c));
          if (match) {
            hits.push({ href, css: String(rule.cssText || "").slice(0, 800) });
            if (hits.length >= 120) return hits;
          }
        }
      } catch {
        /* cross-origin */
      }
    }
    return hits;
  }, dump.topClasses || []);

  saveJson("NOTAS-ENTRADA-LIST-CSS.json", {
    capturedAt: new Date().toISOString(),
    url: dump.url,
    snippets: cssSnippets,
  });

  // HTML estrutural enxuto
  const htmlSkeleton = await page.evaluate(() => {
    const clean = (el, depth = 0) => {
      if (!el || depth > 6) return null;
      const kids = [...el.children]
        .slice(0, 30)
        .map((c) => clean(c, depth + 1))
        .filter(Boolean);
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        class: (el.className?.toString?.() || "").slice(0, 180) || undefined,
        role: el.getAttribute("role") || undefined,
        text: depth < 3 ? (el.childNodes.length && [...el.childNodes].every((n) => n.nodeType === 3)
          ? (el.textContent || "").trim().slice(0, 80)
          : undefined) : undefined,
        children: kids.length ? kids : undefined,
      };
    };
    const root =
      document.querySelector("#conteudo") ||
      document.querySelector("main") ||
      document.querySelector(".page") ||
      document.body;
    return clean(root);
  });
  saveJson("NOTAS-ENTRADA-LIST-DOM.json", htmlSkeleton);

  await context.storageState({ path: path.join(outDir, "storage-state.json") });
  console.log("DONE notas_entrada →", outDir);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
