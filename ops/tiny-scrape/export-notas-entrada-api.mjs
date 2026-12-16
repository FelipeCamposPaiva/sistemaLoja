/**
 * Coleta notas de entrada via interceptação de listarNotasFiscais + paginação real.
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

function parseRows(html) {
  const rows = [];
  const re =
    /data-id=['"](\d+)['"][^>]*data-valor=['"]([^'"]*)['"][^>]*data-situacao=['"]([^'"]*)['"][^>]*data-notatipo=['"]([^'"]*)['"][^>]*data-modelo=['"]([^'"]*)['"][^>]*data-numero=['"]([^'"]*)['"][^>]*data-dataemissao=['"]([^'"]*)['"][^>]*data-tipologistica=['"]([^'"]*)['"][^>]*data-idcontato=['"]([^'"]*)['"][^>]*data-nome=['"]([^'"]*)['"]/gi;
  let m;
  while ((m = re.exec(html))) {
    rows.push({
      id: m[1],
      valor: m[2],
      situacao: m[3],
      notaTipo: m[4],
      modelo: m[5],
      numero: m[6],
      dataEmissao: m[7],
      idContato: m[9],
      nome: m[10].replace(/&amp;/g, "&"),
    });
  }
  return rows;
}

async function main() {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: process.env.TINY_HEADLESS === "1",
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
    storageState: fs.existsSync(statePath) ? statePath : undefined,
  });
  const page = await context.newPage();
  const byId = new Map();
  let lastRequest = null;

  page.on("request", (req) => {
    if (/listarNotasFiscais/i.test(req.url()) && req.method() === "POST") {
      lastRequest = {
        url: req.url(),
        headers: req.headers(),
        postData: req.postData(),
      };
    }
  });

  page.on("response", async (res) => {
    try {
      if (!/listarNotasFiscais/i.test(res.url())) return;
      const text = await res.text();
      let html = text;
      try {
        const j = JSON.parse(text);
        const parts = [];
        const walk = (o) => {
          if (typeof o === "string" && o.includes("data-id")) parts.push(o);
          else if (Array.isArray(o)) o.forEach(walk);
          else if (o && typeof o === "object") Object.values(o).forEach(walk);
        };
        walk(j);
        if (parts.length) html = parts.join("\n");
      } catch {
        /* raw html/text */
      }
      const rows = parseRows(html);
      for (const r of rows) byId.set(r.id, r);
      console.log("listar", res.status(), "rows+", rows.length, "unique", byId.size);
    } catch (e) {
      console.warn("resp", e.message);
    }
  });

  await page.goto("https://erp.olist.com/notas_entrada#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(4000);
  if (/login|accounts/i.test(page.url())) {
    throw new Error("Sessão expirada — rode scrape-notas-entrada.mjs antes");
  }

  // sem filtro de data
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
  await page.waitForTimeout(5000);
  await page.locator('a.filter-clear, a:has-text("limpar filtros")').first().click({ timeout: 4000 }).catch(() => null);
  await page.waitForTimeout(3000);

  // Descobre totalizadores
  const totais = await page.evaluate(async () => {
    try {
      const res = await fetch("/services/notas.fiscais.server/2/NotaFiscal/obterTotalizadoresPorSituacao", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: "{}",
      });
      return { status: res.status, text: (await res.text()).slice(0, 4000) };
    } catch (e) {
      return { error: String(e) };
    }
  });
  console.log("totais", totais);

  // Paginar via replay do último POST com pagina=N
  await page.waitForTimeout(2000);
  if (!lastRequest?.postData) {
    // força um listar clicando aba todas
    await page.locator("a.item-sit").first().click({ timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(3000);
  }

  const maxPages = 400;
  for (let pagina = 1; pagina <= maxPages; pagina++) {
    const before = byId.size;
    const result = await page.evaluate(
      async ({ url, postData, pagina }) => {
        let body = postData || "";
        if (body.includes("pagina=")) body = body.replace(/pagina=\d+/i, `pagina=${pagina}`);
        else if (body.trim().startsWith("{")) {
          try {
            const j = JSON.parse(body);
            j.pagina = pagina;
            j.page = pagina;
            body = JSON.stringify(j);
          } catch {
            body = body + `&pagina=${pagina}`;
          }
        } else {
          body = (body ? body + "&" : "") + `pagina=${pagina}`;
        }
        // tenta também registrosPorPagina alto
        if (/registrosPorPagina=/i.test(body)) body = body.replace(/registrosPorPagina=\d+/i, "registrosPorPagina=100");
        else if (!body.trim().startsWith("{")) body += "&registrosPorPagina=100";

        const headers = {
          "Content-Type": body.trim().startsWith("{")
            ? "application/json"
            : "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01",
        };
        const res = await fetch(url || "/services/notas.fiscais.server/1/listarNotasFiscais", {
          method: "POST",
          credentials: "include",
          headers,
          body,
        });
        const text = await res.text();
        return { status: res.status, text, bodySent: body.slice(0, 300) };
      },
      { url: lastRequest?.url, postData: lastRequest?.postData, pagina }
    );

    let html = result.text || "";
    try {
      const j = JSON.parse(result.text);
      const parts = [];
      const walk = (o) => {
        if (typeof o === "string" && o.includes("data-id")) parts.push(o);
        else if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === "object") Object.values(o).forEach(walk);
      };
      walk(j);
      if (parts.length) html = parts.join("\n");
    } catch {
      /* */
    }
    const rows = parseRows(html);
    for (const r of rows) byId.set(r.id, r);
    console.log("pagina", pagina, "got", rows.length, "unique", byId.size, "status", result.status);
    if (pagina > 1 && rows.length === 0) break;
    if (pagina > 1 && byId.size === before) break;
    await page.waitForTimeout(350);
  }

  // UF da DOM atual se possível
  const domExtra = await page.evaluate(() => {
    const map = {};
    document.querySelectorAll("table tbody tr").forEach((tr) => {
      const cb = tr.querySelector("input[data-id]");
      if (!cb) return;
      const cells = [...tr.querySelectorAll("td")].map((td) => (td.innerText || "").trim().replace(/\s+/g, " "));
      const uf = cells.find((c) => /^[A-Z]{2}$/.test(c)) || "";
      const integ = cells.find((c) => /[ECPM]{1,8}/.test(c) && c.length <= 12) || "";
      map[cb.getAttribute("data-id")] = { uf, integracoes: integ, cells };
    });
    return map;
  });
  for (const [id, extra] of Object.entries(domExtra || {})) {
    if (byId.has(id)) byId.set(id, { ...byId.get(id), ...extra });
  }

  const rows = [...byId.values()];
  const payload = {
    capturedAt: new Date().toISOString(),
    fonte: "https://erp.olist.com/notas_entrada#list",
    totalRows: rows.length,
    totais,
    lastRequest: lastRequest
      ? { url: lastRequest.url, postData: (lastRequest.postData || "").slice(0, 500) }
      : null,
    rows,
  };
  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), "utf8");
  await context.storageState({ path: statePath });
  console.log("DONE unique=", rows.length, "→", outFile);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
