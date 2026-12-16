/**
 * Captura lista + detalhe de https://erp.olist.com/contratos#list
 * Credenciais: ops/tiny-scrape/.env (não versionado)
 * Saída: docs/tiny-fonte/contratos/
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte/contratos");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!(k in process.env) || process.env[k] === "") process.env[k] = v;
  }
}

loadEnvFile(path.join(__dirname, ".env"));

const user = process.env.TINY_USER || "";
const pass = process.env.TINY_PASS || "";
const headless = process.env.TINY_HEADLESS === "1";

fs.mkdirSync(outDir, { recursive: true });

function saveJson(name, data) {
  const p = path.join(outDir, name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2), "utf8");
  console.log("wrote", p);
}

async function launch() {
  return chromium.launch({
    channel: "msedge",
    headless,
    args: ["--disable-blink-features=AutomationControlled"],
  });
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
    await page.screenshot({ path: path.join(outDir, "login-failed.png"), fullPage: true });
    throw new Error("Ainda na tela de login — confira credenciais ou 2FA.");
  }
}

async function main() {
  if (!user || !pass) {
    console.error("Defina TINY_USER/TINY_PASS em ops/tiny-scrape/.env");
    process.exit(2);
  }

  const browser = await launch();
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
    storageState: fs.existsSync(statePath) ? statePath : undefined,
  });
  const page = await context.newPage();

  const network = [];
  page.on("response", async (res) => {
    try {
      const url = res.url();
      if (!/olist|tiny|contratos|contrato|servic/i.test(url)) return;
      const ct = res.headers()["content-type"] || "";
      let bodyPreview = "";
      if (/json|javascript|text\/html|xml/i.test(ct) || /listar|obter|contrato/i.test(url)) {
        const text = await res.text().catch(() => "");
        bodyPreview = text.slice(0, 8000);
      }
      network.push({
        status: res.status(),
        method: res.request().method(),
        url,
        ct,
        bodyPreview,
      });
    } catch {
      /* ignore */
    }
  });

  // tenta storage; se cair em login, refaz
  await page.goto("https://erp.olist.com/contratos#list", {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page.waitForTimeout(2500);
  if (/login|accounts/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
    await login(page);
    await page.goto("https://erp.olist.com/contratos#list", {
      waitUntil: "domcontentloaded",
      timeout: 120000,
    });
    await page.waitForTimeout(4500);
  } else {
    await page.waitForTimeout(3500);
  }

  if (!/#list/i.test(page.url())) {
    await page.goto("https://erp.olist.com/contratos#list", {
      waitUntil: "networkidle",
      timeout: 120000,
    }).catch(() => null);
    await page.waitForTimeout(3000);
  }

  // espera SPA montar listagem
  await page.waitForSelector("a.item-sit, .btn-fab, table, #tabela", { timeout: 60000 }).catch(() => null);
  await page.waitForTimeout(2500);
  await page.locator('a.item-sit').filter({ hasText: /^Todos/i }).first().click({ timeout: 5000 }).catch(() => null);
  await page.waitForTimeout(2500);
  await page.locator('a.filter-clear, a:has-text("limpar filtros"), button:has-text("Limpar")').first().click({ timeout: 3000 }).catch(() => null);
  await page.waitForTimeout(2000);

  // tenta listar via xajax / services (vários nomes históricos Tiny)
  const apiProbe = await page.evaluate(async () => {
    const tries = [];
    const paths = [
      "/services/contratos.server/1/Contrato/listar",
      "/services/contratos.server/2/Contrato/listar",
      "/services/contratos.server/1/ContratoServico/listar",
      "/services/contratos.server/2/ContratoServico/listar",
      "/services/contratos.server/1/listarContratos",
      "/services/contratos.server/2/listarContratos",
    ];
    for (const url of paths) {
      try {
        const res = await fetch(url, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "X-Requested-With": "XMLHttpRequest",
            Accept: "application/json, text/javascript, */*; q=0.01",
          },
          body: "pagina=1&registrosPorPagina=100",
        });
        const text = await res.text();
        tries.push({ url, status: res.status, preview: text.slice(0, 4000) });
      } catch (e) {
        tries.push({ url, error: String(e) });
      }
    }
    // xajax se existir
    let xajaxHint = null;
    try {
      xajaxHint = typeof window.xajax !== "undefined" ? Object.keys(window.xajax).slice(0, 20) : null;
    } catch {
      /* */
    }
    return { tries, xajaxHint, location: location.href };
  });
  saveJson("CONTRATOS-API-PROBE.json", { capturedAt: new Date().toISOString(), ...apiProbe });

  await page.screenshot({ path: path.join(outDir, "contratos-list.png"), fullPage: true });
  await page.screenshot({ path: path.join(outDir, "contratos-list-viewport.png"), fullPage: false });

  const listDump = await page.evaluate(() => {
    const qa = (sel) => [...document.querySelectorAll(sel)];
    const txt = (el) => (el?.innerText || "").trim().replace(/\s+/g, " ");

    const tabs = qa(
      ".nav-tabs a, .nav-tabs button, .abas a, .abas button, [role=tab], a.item-sit, .tabs a, .tabs button"
    ).map((el) => ({
      text: txt(el).slice(0, 120),
      class: el.className?.toString?.().slice(0, 160) || "",
      href: el.getAttribute("href") || "",
      active:
        /active|selecion|is-active|current/i.test(el.className || "") ||
        el.getAttribute("aria-selected") === "true",
    }));

    const buttons = qa(
      "a.btn, button.btn, .botoes a, .botoes button, .toolbar a, .toolbar button, .page-actions a, .page-actions button, .acoes a, .acoes button, button, a.button"
    )
      .map((el) => ({
        text: (txt(el) || el.getAttribute("title") || "").slice(0, 100),
        class: el.className?.toString?.().slice(0, 160) || "",
        href: el.getAttribute("href") || "",
        id: el.id || "",
      }))
      .filter((b) => b.text)
      .slice(0, 60);

    const headers = qa("table thead th, table thead td, [role=columnheader]").map((el) =>
      txt(el).slice(0, 80)
    );

    const rows = qa("table tbody tr, .footable tbody tr, #tabela tbody tr, [data-id]").map((tr) => {
      if (tr.tagName === "INPUT") return null;
      const cells = [...tr.querySelectorAll("td")].map((td) => txt(td).slice(0, 200));
      const cb = tr.querySelector?.("input[data-id], input[type=checkbox]") || (tr.matches?.("input[data-id]") ? tr : null);
      const attrs = {};
      if (cb?.attributes) {
        for (const a of cb.attributes) attrs[a.name] = a.value;
      }
      const link = tr.querySelector?.("a[href*='contrato'], a[href*='#edit'], a[href*='id=']");
      return {
        cells,
        attrs,
        href: link?.getAttribute("href") || "",
        rowId: cb?.getAttribute?.("data-id") || tr.getAttribute?.("data-id") || "",
        text: txt(tr).slice(0, 300),
      };
    }).filter((r) => r && (r.cells?.length || r.rowId || r.text));

    const sitCounts = qa("a.item-sit").map((el) => txt(el).slice(0, 120));
    const emptyState = txt(
      document.querySelector(".empty, .empty-state, .sem-registros, .alert, .mensagem")
    ).slice(0, 300);

    const filters = qa(
      ".filtros button, .filters button, .filtro a, .filtro button, [class*=periodo] button, [class*=filter] button"
    )
      .map((el) => txt(el).slice(0, 80))
      .filter(Boolean)
      .slice(0, 40);

    const storageKeys = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (/contrato|filter|servic/i.test(k || "")) {
        storageKeys[k] = (localStorage.getItem(k) || "").slice(0, 2000);
      }
    }

    const bodyHint = txt(document.body).slice(0, 2500);

    return {
      url: location.href,
      title: document.title,
      h1: txt(document.querySelector("h1,h2,.page-title,.titulo")),
      tabs,
      sitCounts,
      emptyState,
      buttons,
      headers,
      rows,
      filters,
      storageKeys,
      bodyHint,
      totalRows: rows.length,
    };
  });

  // Captura schema do formulário "Incluir contrato"
  let formSchema = null;
  try {
    await page.locator('a:has-text("Incluir contrato"), button:has-text("Incluir contrato"), .btn-fab').first().click({ timeout: 8000 });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(outDir, "contrato-incluir.png"), fullPage: true });
    formSchema = await page.evaluate(() => {
      const inputs = [...document.querySelectorAll("input[name], select[name], textarea[name]")].map((el) => {
        let options = [];
        if (el.tagName === "SELECT") {
          options = [...el.options].slice(0, 40).map((o) => ({
            value: o.value,
            text: (o.textContent || "").trim().slice(0, 80),
          }));
        }
        return {
          name: el.name,
          id: el.id || "",
          type: el.type || el.tagName.toLowerCase(),
          value: String(el.value || "").slice(0, 120),
          options,
        };
      });
      const labels = [...document.querySelectorAll("label")].map((l) => (l.innerText || "").trim().replace(/\s+/g, " ").slice(0, 120)).filter(Boolean);
      return {
        url: location.href,
        inputs,
        labels: [...new Set(labels)].slice(0, 80),
        bodyHint: (document.body.innerText || "").trim().replace(/\s+/g, " ").slice(0, 4000),
      };
    });
    saveJson("CONTRATO-FORM-SCHEMA.json", { capturedAt: new Date().toISOString(), ...formSchema });
    await page.locator('button:has-text("Cancelar"), a:has-text("Cancelar"), .btn-default:has-text("Cancelar")').first().click({ timeout: 4000 }).catch(() => null);
    await page.waitForTimeout(1000);
  } catch (e) {
    console.warn("form schema:", e.message);
  }

  saveJson("CONTRATOS-LIST.json", {
    capturedAt: new Date().toISOString(),
    fonte: "https://erp.olist.com/contratos#list",
    ...listDump,
  });

  // abrir primeiro contrato (detalhe)
  let detail = null;
  const firstHref = listDump.rows.find((r) => r.href)?.href;
  const firstId = listDump.rows.find((r) => r.rowId)?.rowId;

  if (firstHref) {
    const abs = firstHref.startsWith("http")
      ? firstHref
      : new URL(firstHref, "https://erp.olist.com/").href;
    console.log("open detail", abs);
    await page.goto(abs, { waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null);
    await page.waitForTimeout(4000);
  } else if (firstId) {
    console.log("click row id", firstId);
    await page.locator(`tr:has(input[data-id="${firstId}"]) a, tr[data-id="${firstId}"] a`).first().click({ timeout: 5000 }).catch(async () => {
      await page.locator("table tbody tr").first().dblclick({ timeout: 5000 }).catch(() => null);
    });
    await page.waitForTimeout(4000);
  } else if (listDump.rows.length) {
    await page.locator("table tbody tr").first().dblclick({ timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(4000);
  }

  if (/contrato/i.test(page.url()) || (await page.locator("form, .formulario, [class*=edit]").count()) > 0) {
    await page.screenshot({ path: path.join(outDir, "contrato-detalhe.png"), fullPage: true });
    detail = await page.evaluate(() => {
      const txt = (el) => (el?.innerText || "").trim().replace(/\s+/g, " ");
      const fields = [...document.querySelectorAll("label, .campo, .form-group, .form-field")]
        .slice(0, 80)
        .map((el) => {
          const label = txt(el.querySelector("label") || el).slice(0, 120);
          const input = el.querySelector("input, select, textarea");
          return {
            label,
            name: input?.getAttribute("name") || input?.id || "",
            type: input?.tagName?.toLowerCase() || "",
            value: (input?.value || "").slice(0, 200),
            text: txt(el).slice(0, 200),
          };
        });
      const inputs = [...document.querySelectorAll("input, select, textarea")]
        .slice(0, 100)
        .map((el) => ({
          name: el.name || el.id || "",
          type: el.type || el.tagName.toLowerCase(),
          value: String(el.value || "").slice(0, 200),
          placeholder: el.placeholder || "",
        }))
        .filter((x) => x.name || x.value);
      return {
        url: location.href,
        title: document.title,
        heading: txt(document.querySelector("h1,h2,.page-title")),
        fields,
        inputs,
        bodyHint: txt(document.body).slice(0, 3000),
      };
    });
    saveJson("CONTRATO-DETALHE.json", {
      capturedAt: new Date().toISOString(),
      ...detail,
    });
  }

  // abas laterais / submenu Serviços
  const submenu = await page.evaluate(() => {
    const txt = (el) => (el?.innerText || "").trim().replace(/\s+/g, " ");
    return [...document.querySelectorAll("nav a, .menu a, .submenu a, aside a")]
      .map((a) => ({
        text: txt(a).slice(0, 80),
        href: a.getAttribute("href") || "",
      }))
      .filter((a) => /contrato|servi[cç]o|nfs|cobran|ordem/i.test(`${a.text} ${a.href}`))
      .slice(0, 40);
  });

  saveJson("CONTRATOS-NETWORK.json", {
    capturedAt: new Date().toISOString(),
    count: network.length,
    items: network.slice(-80),
  });

  saveJson("CONTRATOS-SEED.json", {
    capturedAt: new Date().toISOString(),
    fonte: "https://erp.olist.com/contratos#list",
    totalRows: listDump.totalRows,
    sitCounts: listDump.sitCounts,
    emptyState: listDump.emptyState,
    tabs: listDump.tabs,
    headers: listDump.headers,
    rows: listDump.rows.map((r, i) => ({
      id: r.rowId || i + 1,
      cells: r.cells,
      href: r.href,
      attrs: r.attrs,
      text: r.text,
    })),
    formSchema,
    detail,
    submenu,
  });

  console.log(
    "DONE rows=",
    listDump.totalRows,
    "sits=",
    (listDump.sitCounts || []).join(" | "),
    "network=",
    network.length,
    "→",
    outDir
  );
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
