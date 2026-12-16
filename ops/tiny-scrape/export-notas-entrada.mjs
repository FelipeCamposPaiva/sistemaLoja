/**
 * Exporta TODAS as notas de entrada do Olist (listarNotasFiscais, sem filtro de data).
 * Saída: docs/tiny-fonte/NOTAS-ENTRADA-OLIST.json
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte");
const statePath = path.join(outDir, "storage-state.json");
const outFile = path.join(outDir, "NOTAS-ENTRADA-OLIST.json");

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

async function login(page) {
  const user = process.env.TINY_USER || "";
  const pass = process.env.TINY_PASS || "";
  await page.goto("https://erp.tiny.com.br/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1200);
  const passSel = 'input[name="password"], input#password, input[type="password"]';
  if (await page.locator(passSel).first().isVisible().catch(() => false)) {
    await page.locator('input[name="username"], input#username, input[type="email"], input[type="text"]').first().fill(user);
    await page.locator(passSel).first().fill(pass);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null),
      page.getByRole("button", { name: /entrar/i }).click(),
    ]);
    await page.waitForTimeout(3500);
  }
  if (!/erp\.olist\.com/i.test(page.url())) {
    await page.goto("https://erp.olist.com/", { waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null);
    await page.waitForTimeout(2500);
  }
}

async function main() {
  const headless = process.env.TINY_HEADLESS === "1";
  const browser = await chromium.launch({
    channel: "msedge",
    headless,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
    storageState: fs.existsSync(statePath) ? statePath : undefined,
  });
  const page = await context.newPage();

  const captured = [];
  page.on("response", async (res) => {
    try {
      const url = res.url();
      if (!/listarNotasFiscais/i.test(url)) return;
      const ct = res.headers()["content-type"] || "";
      if (!/json|text|javascript/i.test(ct) && ct) {
        /* still try */
      }
      const body = await res.text();
      captured.push({ url, status: res.status(), body: body.slice(0, 5_000_000) });
      console.log("captured listarNotasFiscais", res.status(), body.length);
    } catch (e) {
      console.warn("capture fail", e.message);
    }
  });

  await page.goto("https://erp.olist.com/notas_entrada#list", { waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => null);
  await page.waitForTimeout(2500);
  if (/login|accounts/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
    console.log("login fresco");
    await login(page);
    await page.goto("https://erp.olist.com/notas_entrada#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  }
  await page.waitForTimeout(4000);

  // limpar filtro de data → "sem filtro"
  await page.evaluate(() => {
    localStorage.setItem(
      "filters_page_notas_entrada",
      JSON.stringify([
        { id: "opc-per-sem-filtro", tag: "button" },
        { id: "ordenacao-data-emissao", tag: "button" },
        { id: "ordem-decrescente", tag: "button" },
        { id: "sit-", tag: "nav" },
      ])
    );
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4500);

  // tenta clicar "sem filtro de data" se existir
  await page.getByText(/sem filtro de data/i).first().click({ timeout: 3000 }).catch(() => null);
  await page.waitForTimeout(2000);
  await page.locator('a.filter-label.filter-clear, a:has-text("limpar filtros")').first().click({ timeout: 3000 }).catch(() => null);
  await page.waitForTimeout(3000);

  // Extrai via chamada interna (mesmo cookie da sessão)
  const dump = await page.evaluate(async () => {
    const endpoints = [
      "/services/notas.fiscais.server/1/listarNotasFiscais",
      "/services/notas.fiscais.server/2/NotaFiscal/listarNotasFiscais",
    ];
    const tryBodies = [
      {
        situacao: "",
        pagina: 1,
        registrosPorPagina: 500,
        semFiltroData: true,
      },
      {
        filtros: { periodo: "sem", situacao: "" },
        pagina: 1,
        limit: 500,
      },
      // Olist costuma mandar form-urlencoded / JSON RPC-like
      null,
    ];

    async function post(url, payload) {
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/javascript, */*; q=0.01", "X-Requested-With": "XMLHttpRequest" },
        body: payload == null ? undefined : JSON.stringify(payload),
      });
      const text = await res.text();
      return { url, status: res.status, text: text.slice(0, 8_000_000) };
    }

    const results = [];
    for (const ep of endpoints) {
      for (const body of tryBodies) {
        try {
          const r = await post(ep, body);
          results.push(r);
          if (r.status === 200 && r.text.length > 50) break;
        } catch (e) {
          results.push({ url: ep, error: String(e) });
        }
      }
    }

    // Também tenta form-data estilo Tiny (i=1&...)
    try {
      const form = new URLSearchParams();
      form.set("i", "1");
      form.set("pagina", "1");
      form.set("registrosPorPagina", "1000");
      form.set("situacao", "");
      const res = await fetch("/services/notas.fiscais.server/1/listarNotasFiscais", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01",
        },
        body: form.toString(),
      });
      results.push({ url: "form-urlencoded", status: res.status, text: (await res.text()).slice(0, 8_000_000) });
    } catch (e) {
      results.push({ url: "form-urlencoded", error: String(e) });
    }

    // HTML da tabela atual (página 1)
    const rows = [...document.querySelectorAll("table tbody tr")].map((tr) => {
      const cb = tr.querySelector("input.tcheck, input[data-id]");
      const cells = [...tr.querySelectorAll("td")].map((td) => (td.innerText || "").trim().replace(/\s+/g, " "));
      return {
        id: cb?.getAttribute("data-id") || cb?.value || null,
        numero: cb?.getAttribute("data-numero") || cells[2] || "",
        dataEmissao: cb?.getAttribute("data-dataemissao") || "",
        valor: cb?.getAttribute("data-valor") || "",
        situacao: cb?.getAttribute("data-situacao") || "",
        modelo: cb?.getAttribute("data-modelo") || "",
        nome: cb?.getAttribute("data-nome") || "",
        idContato: cb?.getAttribute("data-idcontato") || "",
        cells,
      };
    });

    return { results, rows, url: location.href, title: document.title };
  });

  // Paginar UI: clicar próximas páginas e coletar rows
  const allRows = [...(dump.rows || [])];
  for (let p = 2; p <= 200; p++) {
    const next = page.locator(".pagination a, .paginacao a, a[data-page], button:has-text('›'), a:has-text('›'), a:has-text('Próxima'), a:has-text('proxima')").last();
    const hasNext = await next.isVisible().catch(() => false);
    if (!hasNext) break;
    const before = allRows.length;
    await next.click({ timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(2500);
    const more = await page.evaluate(() =>
      [...document.querySelectorAll("table tbody tr")].map((tr) => {
        const cb = tr.querySelector("input.tcheck, input[data-id]");
        const cells = [...tr.querySelectorAll("td")].map((td) => (td.innerText || "").trim().replace(/\s+/g, " "));
        return {
          id: cb?.getAttribute("data-id") || cb?.value || null,
          numero: cb?.getAttribute("data-numero") || cells[2] || "",
          dataEmissao: cb?.getAttribute("data-dataemissao") || "",
          valor: cb?.getAttribute("data-valor") || "",
          situacao: cb?.getAttribute("data-situacao") || "",
          modelo: cb?.getAttribute("data-modelo") || "",
          nome: cb?.getAttribute("data-nome") || "",
          idContato: cb?.getAttribute("data-idcontato") || "",
          cells,
          uf: cells.find((c) => /^[A-Z]{2}$/.test(c)) || "",
        };
      })
    );
    for (const r of more) {
      if (!allRows.some((x) => String(x.id) === String(r.id) && r.id)) allRows.push(r);
    }
    console.log("page", p, "rows", allRows.length);
    if (allRows.length === before) break;
    // safety: if no new ids, stop
    if (more.length === 0) break;
  }

  const payload = {
    capturedAt: new Date().toISOString(),
    fonte: "https://erp.olist.com/notas_entrada#list",
    networkCaptures: captured.map((c) => ({ url: c.url, status: c.status, bytes: c.body.length, preview: c.body.slice(0, 500) })),
    apiTrials: (dump.results || []).map((r) => ({
      url: r.url,
      status: r.status,
      error: r.error || null,
      bytes: r.text ? r.text.length : 0,
      preview: r.text ? r.text.slice(0, 400) : null,
    })),
    apiRawBest: (() => {
      const ok = (dump.results || []).filter((r) => r.status === 200 && r.text && r.text.length > 100).sort((a, b) => b.text.length - a.text.length)[0];
      return ok ? ok.text : null;
    })(),
    rows: allRows,
    totalRows: allRows.length,
  };

  // parse best API JSON if possible
  let parsed = null;
  if (payload.apiRawBest) {
    try {
      parsed = JSON.parse(payload.apiRawBest);
    } catch {
      try {
        // sometimes wrapped
        const m = payload.apiRawBest.match(/\{[\s\S]*\}/);
        if (m) parsed = JSON.parse(m[0]);
      } catch {
        parsed = null;
      }
    }
  }
  // also parse network captures
  for (const c of captured) {
    try {
      const j = JSON.parse(c.body);
      if (!parsed || JSON.stringify(j).length > JSON.stringify(parsed).length) parsed = j;
    } catch {
      /* */
    }
  }
  payload.parsed = parsed;

  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), "utf8");
  await context.storageState({ path: statePath });
  console.log("DONE rows=", allRows.length, "→", outFile);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
