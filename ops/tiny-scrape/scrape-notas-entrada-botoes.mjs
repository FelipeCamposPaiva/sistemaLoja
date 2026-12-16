/**
 * Clica cada botão/ação de /notas_entrada#list e registra destino + comportamento.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte");
const capDir = path.join(outDir, "capturas/notas-entrada-botoes");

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

fs.mkdirSync(capDir, { recursive: true });

function saveJson(name, data) {
  const p = path.join(outDir, name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2), "utf8");
  console.log("wrote", p);
}

function slug(s) {
  return String(s || "acao")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

async function launch() {
  const edgePaths = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  const edge = edgePaths.find((p) => fs.existsSync(p));
  return chromium.launch({
    channel: edge ? "msedge" : undefined,
    headless,
    args: ["--disable-blink-features=AutomationControlled"],
  });
}

async function login(page) {
  await page.goto("https://erp.tiny.com.br/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1200);
  const userSel =
    'input[name="username"], input#username, input[type="email"], input[type="text"]';
  const passSel = 'input[name="password"], input#password, input[type="password"]';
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
  if (/login|accounts/i.test(page.url()) && (await page.locator(passSel).count()) > 0) {
    throw new Error("Login falhou");
  }
}

async function gotoList(page) {
  await page.goto("https://erp.olist.com/notas_entrada#list", {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page.waitForTimeout(3500);
}

async function pageSnapshot(page) {
  return page.evaluate(() => {
    const dialogs = [...document.querySelectorAll(".modal, .modal.in, .modal.show, [role=dialog], .drawer, .side-panel, .painel, .popover, .dropdown-menu.open, .dropdown.open .dropdown-menu, .ctt-menu, .ui-dialog")]
      .filter((el) => {
        const s = getComputedStyle(el);
        return s.display !== "none" && s.visibility !== "hidden" && el.offsetParent !== null;
      })
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        class: (el.className?.toString?.() || "").slice(0, 160),
        text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 400),
      }));
    const h = document.querySelector("h1,h2,.page-title,.titulo");
    return {
      url: location.href,
      title: document.title,
      hash: location.hash,
      heading: (h?.innerText || "").trim().slice(0, 120),
      dialogs,
      bodyHint: (document.body?.innerText || "").trim().replace(/\s+/g, " ").slice(0, 500),
    };
  });
}

async function closeOverlay(page) {
  // Esc / fechar / cancelar / X
  await page.keyboard.press("Escape").catch(() => null);
  await page.waitForTimeout(300);
  const close = page.locator(
    'button:has-text("fechar"), button:has-text("Fechar"), button:has-text("cancelar"), button:has-text("Cancelar"), .modal .close, [aria-label="Close"], [aria-label="Fechar"], .btn-fechar'
  );
  if (await close.first().isVisible().catch(() => false)) {
    await close.first().click({ timeout: 2000 }).catch(() => null);
    await page.waitForTimeout(400);
  }
  // se saiu da list, volta
  if (!/notas_entrada/i.test(page.url()) || (!/#list/i.test(page.url()) && !/#$/i.test(page.url()) && page.url().includes("#") && !/#list/i.test(page.url()))) {
    // only force back if clearly left notas_entrada
  }
  if (!/notas_entrada/i.test(page.url())) {
    await gotoList(page);
  }
}

async function recordClick(page, context, label, clickFn, opts = {}) {
  const before = await pageSnapshot(page);
  const net = [];
  const onResp = async (res) => {
    try {
      const u = res.url();
      if (!/olist|tiny/i.test(u)) return;
      if (!/api|services|json|notas|xml|sefaz|nfe|entrada/i.test(u)) return;
      net.push({ status: res.status(), url: u.slice(0, 300), method: res.request().method() });
    } catch { /* */ }
  };
  page.on("response", onResp);

  const popupPromise = context.waitForEvent("page", { timeout: 4000 }).catch(() => null);
  let error = null;
  try {
    await clickFn();
  } catch (e) {
    error = String(e.message || e);
  }
  await page.waitForTimeout(opts.wait || 2200);
  const popup = await popupPromise;
  let popupInfo = null;
  if (popup) {
    await popup.waitForLoadState("domcontentloaded").catch(() => null);
    popupInfo = { url: popup.url(), title: await popup.title().catch(() => "") };
    await popup.screenshot({ path: path.join(capDir, `${slug(label)}-popup.png`), fullPage: false }).catch(() => null);
    await popup.close().catch(() => null);
  }

  const after = await pageSnapshot(page);
  page.off("response", onResp);

  const shot = path.join(capDir, `${slug(label)}.png`);
  await page.screenshot({ path: shot, fullPage: false }).catch(() => null);

  const result = {
    label,
    error,
    before: { url: before.url, hash: before.hash, heading: before.heading },
    after: {
      url: after.url,
      hash: after.hash,
      heading: after.heading,
      dialogs: after.dialogs,
      bodyHint: after.bodyHint,
    },
    popup: popupInfo,
    network: net.slice(0, 40),
    navigated: before.url !== after.url || before.hash !== after.hash,
    openedDialog: (after.dialogs || []).length > 0,
    shot: path.relative(outDir, shot).replace(/\\/g, "/"),
  };
  console.log("·", label, "→", after.url, after.dialogs?.[0]?.text?.slice(0, 60) || (popupInfo ? "POPUP" : ""));
  return result;
}

async function main() {
  if (!user || !pass) {
    console.error("Defina TINY_USER/TINY_PASS");
    process.exit(2);
  }
  const browser = await launch();
  const statePath = path.join(outDir, "storage-state.json");
  const contextOpts = { locale: "pt-BR", viewport: { width: 1440, height: 900 } };
  if (fs.existsSync(statePath)) {
    contextOpts.storageState = statePath;
    console.log("usando storage-state.json");
  }
  const context = await browser.newContext(contextOpts);
  const page = await context.newPage();
  await page.goto("https://erp.olist.com/notas_entrada#list", {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  }).catch(() => null);
  await page.waitForTimeout(2500);
  const passSel = 'input[name="password"], input#password, input[type="password"]';
  if (/login|accounts/i.test(page.url()) || (await page.locator(passSel).count()) > 0) {
    console.log("sessão expirada — login fresco");
    await login(page);
  }
  await gotoList(page);

  const results = [];

  // —— topo ——
  const topo = [
    {
      label: "buscador de notas",
      run: async () => {
        await page.getByRole("button", { name: /buscador de notas/i }).first().click({ timeout: 8000 });
      },
    },
    {
      label: "importar xml",
      run: async () => {
        await page.getByRole("button", { name: /importar xml/i }).first().click({ timeout: 8000 });
      },
    },
    {
      label: "incluir nota fiscal",
      run: async () => {
        const a = page.locator('a.btn-primary, a:has-text("incluir nota fiscal"), button:has-text("incluir nota fiscal")').first();
        await a.click({ timeout: 8000 });
      },
    },
  ];

  for (const item of topo) {
    await gotoList(page);
    results.push(await recordClick(page, context, item.label, item.run));
    await closeOverlay(page);
    await gotoList(page);
  }

  // —— mais ações (abre menu e clica cada item) ——
  await gotoList(page);
  const maisBtn = page.locator('button:has-text("mais ações")').first();
  await maisBtn.click({ timeout: 8000 }).catch(() => null);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(capDir, "mais-acoes-menu.png"), fullPage: false });

  const menuItems = await page.evaluate(() => {
    const menus = [...document.querySelectorAll(".dropdown-menu, .menu-acoes, .popover-content, ul.dropdown-menu")]
      .filter((el) => {
        const s = getComputedStyle(el);
        return s.display !== "none" && s.visibility !== "hidden" && el.offsetWidth > 0;
      });
    const root = menus[0] || document.body;
    return [...root.querySelectorAll("a, button, li > a, li > button")]
      .map((el) => (el.innerText || el.getAttribute("title") || "").trim().replace(/\s+/g, " "))
      .filter((t) => t && t.length < 100 && !/^mais ações$/i.test(t));
  });

  // unique preserve order
  const seen = new Set();
  const uniqueMenu = menuItems.filter((t) => {
    const k = t.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  console.log("mais ações items:", uniqueMenu);

  results.push({
    label: "mais ações (abrir menu)",
    after: { menuItems: uniqueMenu },
    shot: "capturas/notas-entrada-botoes/mais-acoes-menu.png",
  });

  for (const text of uniqueMenu) {
    await gotoList(page);
    await page.locator('button:has-text("mais ações")').first().click({ timeout: 8000 }).catch(() => null);
    await page.waitForTimeout(600);
    results.push(
      await recordClick(page, context, `mais ações › ${text}`, async () => {
        const loc = page.locator(".dropdown-menu, .menu-acoes, .popover-content, ul.dropdown-menu").locator(`a, button, li`).filter({ hasText: new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i") }).first();
        if (await loc.count()) {
          await loc.click({ timeout: 5000 });
        } else {
          await page.getByText(text, { exact: true }).first().click({ timeout: 5000 });
        }
      })
    );
    await closeOverlay(page);
    await gotoList(page);
  }

  // —— filtros / chips ——
  const chips = [
    { label: "chip período (Últimos 30 dias)", sel: 'button:has-text("Últimos 30 dias"), button:has-text("últimos 30 dias")' },
    { label: "chip data de emissão", sel: 'button:has-text("data de emissão")' },
    { label: "chip filtros", sel: 'button:has-text("filtros"), button:has-text("Filtros")' },
    { label: "limpar filtros", sel: 'a:has-text("limpar filtros"), button:has-text("limpar filtros")' },
  ];
  for (const c of chips) {
    await gotoList(page);
    results.push(
      await recordClick(page, context, c.label, async () => {
        await page.locator(c.sel).first().click({ timeout: 8000 });
      })
    );
    await closeOverlay(page);
    await gotoList(page);
  }

  // —— abas situação ——
  const abas = ["todas", "pendentes", "registradas", "emitidas", "canceladas"];
  for (const aba of abas) {
    await gotoList(page);
    results.push(
      await recordClick(page, context, `aba ${aba}`, async () => {
        await page.locator(`a.item-sit, .nav-tabs a, .nav-filtros a, button`).filter({ hasText: new RegExp(`^\\s*${aba}`, "i") }).first().click({ timeout: 8000 });
      }, { wait: 1500 })
    );
  }

  // —— linha: menu … da primeira nota ——
  await gotoList(page);
  results.push(
    await recordClick(page, context, "linha › menu ⋯ (primeira)", async () => {
      const btn = page.locator("table tbody tr .dropdown-toggle, table tbody tr .btn-group > button, table tbody tr .opcoes-datatable button, table tbody tr td.opcoes-datatable a").first();
      await btn.click({ timeout: 8000 });
    })
  );
  await page.waitForTimeout(500);
  const rowMenuItems = await page.evaluate(() => {
    const menus = [...document.querySelectorAll(".dropdown-menu, .dropdown.open .dropdown-menu")]
      .filter((el) => getComputedStyle(el).display !== "none" && el.offsetWidth > 0);
    const root = menus[menus.length - 1];
    if (!root) return [];
    return [...root.querySelectorAll("a, button")]
      .map((el) => (el.innerText || "").trim().replace(/\s+/g, " "))
      .filter(Boolean);
  });
  results[results.length - 1].rowMenuItems = rowMenuItems;
  console.log("row menu:", rowMenuItems);

  for (const text of rowMenuItems.slice(0, 12)) {
    await gotoList(page);
    // reopen row menu
    await page.locator("table tbody tr .dropdown-toggle, table tbody tr .btn-group > button, table tbody tr .opcoes-datatable button, table tbody tr td.opcoes-datatable a").first().click({ timeout: 8000 }).catch(() => null);
    await page.waitForTimeout(500);
    results.push(
      await recordClick(page, context, `linha › ${text}`, async () => {
        const menus = page.locator(".dropdown-menu").filter({ has: page.locator(`text=${text}`) });
        const item = menus.last().locator("a, button").filter({ hasText: new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i") }).first();
        if (await item.count()) await item.click({ timeout: 5000 });
        else await page.getByText(text, { exact: true }).last().click({ timeout: 5000 });
      })
    );
    await closeOverlay(page);
    await gotoList(page);
  }

  // —— click no número da nota ——
  await gotoList(page);
  results.push(
    await recordClick(page, context, "linha › Nº (abrir nota)", async () => {
      await page.locator("table tbody tr td a").first().click({ timeout: 8000 });
    }, { wait: 3000 })
  );

  saveJson("NOTAS-ENTRADA-BOTOES.json", {
    capturedAt: new Date().toISOString(),
    fonte: "https://erp.olist.com/notas_entrada#list",
    results,
  });

  // resumo markdown
  const md = [
    "# Notas de Entrada — mapa de botões (Olist)",
    "",
    `Captura: ${new Date().toISOString()}`,
    "",
    "| Ação | Navegou? | Diálogo/popup | URL depois | Observação |",
    "|---|---|---|---|---|",
  ];
  for (const r of results) {
    if (!r.after && r.label.includes("abrir menu")) {
      md.push(`| ${r.label} | — | menu | #list | itens: ${(r.after?.menuItems || []).join("; ")} |`);
      continue;
    }
    const dlg = r.after?.dialogs?.[0]?.text?.slice(0, 80) || (r.popup ? `popup ${r.popup.url}` : "—");
    const obs = r.error
      ? `ERRO: ${r.error.slice(0, 80)}`
      : (r.rowMenuItems ? `menu: ${r.rowMenuItems.join("; ")}` : (r.network?.[0]?.url || "").slice(0, 60));
    md.push(
      `| ${r.label} | ${r.navigated ? "sim" : "não"} | ${String(dlg).replace(/\|/g, "/")} | \`${(r.after?.url || "").replace(/\|/g, "/")}\` | ${String(obs).replace(/\|/g, "/")} |`
    );
  }
  fs.writeFileSync(path.join(outDir, "NOTAS-ENTRADA-BOTOES.md"), md.join("\n"), "utf8");
  console.log("DONE botoes →", outDir);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
