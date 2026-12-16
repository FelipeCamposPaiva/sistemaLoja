/**
 * Clica "exportar notas fiscais" / pagina a listagem e grava todas as notas.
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
const dlDir = path.join(outDir, "downloads");

fs.mkdirSync(dlDir, { recursive: true });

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
    acceptDownloads: true,
    storageState: fs.existsSync(statePath) ? statePath : undefined,
  });
  const page = await context.newPage();
  const byId = new Map();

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
        /* */
      }
      for (const r of parseRows(html)) byId.set(r.id, { ...byId.get(r.id), ...r });
      console.log("listar +", parseRows(html).length, "unique", byId.size);
    } catch {
      /* */
    }
  });

  await page.goto("https://erp.olist.com/notas_entrada#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(4000);
  if (/login|accounts/i.test(page.url())) throw new Error("Sessão expirada");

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
  await page.locator('a.filter-clear, a:has-text("limpar filtros")').first().click({ timeout: 4000 }).catch(() => null);
  await page.waitForTimeout(2500);

  // tenta aumentar registros por página
  const sizeSel = page.locator("select.page-size, select[name*=registro], .dataTables_length select, select").filter({ hasText: /25|50|100/ });
  if (await sizeSel.count()) {
    await sizeSel.first().selectOption({ label: "100" }).catch(() => sizeSel.first().selectOption("100").catch(() => null));
    await page.waitForTimeout(2500);
  }

  // Paginação por número de página visível
  for (let round = 0; round < 300; round++) {
    const before = byId.size;
    // coleta DOM da página atual
    const dom = await page.evaluate(() =>
      [...document.querySelectorAll("table tbody tr")].map((tr) => {
        const cb = tr.querySelector("input[data-id]");
        if (!cb) return null;
        const cells = [...tr.querySelectorAll("td")].map((td) => (td.innerText || "").trim().replace(/\s+/g, " "));
        return {
          id: cb.getAttribute("data-id"),
          numero: cb.getAttribute("data-numero"),
          dataEmissao: cb.getAttribute("data-dataemissao"),
          valor: cb.getAttribute("data-valor"),
          situacao: cb.getAttribute("data-situacao"),
          modelo: cb.getAttribute("data-modelo"),
          nome: cb.getAttribute("data-nome"),
          idContato: cb.getAttribute("data-idcontato"),
          uf: cells.find((c) => /^[A-Z]{2}$/.test(c)) || "",
          integracoes: (cells.find((c) => /^[ECPMDS]{1,10}$/i.test(c)) || "").toUpperCase(),
          cells,
        };
      }).filter(Boolean)
    );
    for (const r of dom) byId.set(r.id, { ...byId.get(r.id), ...r });

    // próxima página: link ativo+1 ou ›
    const pages = await page.evaluate(() => {
      const links = [...document.querySelectorAll(".pagination a, .paginacao a, ul.pagination li a")];
      return links.map((a) => ({
        text: (a.innerText || "").trim(),
        href: a.getAttribute("href") || "",
        disabled: a.parentElement?.classList.contains("disabled") || a.classList.contains("disabled"),
        active: a.parentElement?.classList.contains("active") || a.classList.contains("active"),
      }));
    });
    const active = pages.find((p) => p.active);
    const nums = pages.filter((p) => /^\d+$/.test(p.text)).map((p) => Number(p.text));
    const nextNum = active && /^\d+$/.test(active.text) ? Number(active.text) + 1 : null;
    let clicked = false;
    if (nextNum && nums.includes(nextNum)) {
      await page.locator(".pagination a, .paginacao a, ul.pagination li a").filter({ hasText: new RegExp(`^${nextNum}$`) }).first().click({ timeout: 5000 }).catch(() => null);
      clicked = true;
    } else {
      const next = page.locator(".pagination li:not(.disabled) a").filter({ hasText: /›|»|próxim|proxim|next/i }).first();
      if (await next.count()) {
        await next.click({ timeout: 5000 }).catch(() => null);
        clicked = true;
      }
    }
    await page.waitForTimeout(1800);
    console.log("round", round, "unique", byId.size, "clicked", clicked, "active", active?.text);
    if (!clicked) break;
    if (byId.size === before && round > 2) break;
  }

  // Exportar arquivo
  let downloadPath = null;
  try {
    await page.locator('button:has-text("mais ações")').first().click({ timeout: 5000 });
    await page.waitForTimeout(600);
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 20000 }).catch(() => null),
      page.getByText(/exportar notas fiscais/i).first().click({ timeout: 5000 }),
    ]);
    if (download) {
      downloadPath = path.join(dlDir, await download.suggestedFilename());
      await download.saveAs(downloadPath);
      console.log("download", downloadPath);
    }
  } catch (e) {
    console.warn("export download:", e.message);
  }

  const rows = [...byId.values()];
  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        fonte: "https://erp.olist.com/notas_entrada#list",
        totalRows: rows.length,
        downloadPath: downloadPath ? path.relative(outDir, downloadPath).replace(/\\/g, "/") : null,
        rows,
      },
      null,
      2
    ),
    "utf8"
  );
  await context.storageState({ path: statePath });
  console.log("DONE unique=", rows.length);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
