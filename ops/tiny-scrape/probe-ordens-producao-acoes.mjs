/**
 * Segunda passagem: filtros, período, ações, formulários e impressões.
 * Cancela diálogos. Não confirma exclusão nem lançamento de estoque.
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

fs.mkdirSync(capDir, { recursive: true });

function save(name, data) {
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(data, null, 2), "utf8");
  console.log("wrote", name);
}

async function dump(page) {
  return page.evaluate(() => {
    const txt = (el) => (el?.innerText || "").trim().replace(/\s+/g, " ");
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden";
    };
    const panels = [...document.querySelectorAll(".filter-controls, .filtros, .popover, .dropdown-menu, .modal, [role=dialog], .side-filter, #divFiltros, .form-filter")].filter(vis).map((el) => ({
      class: String(el.className || "").slice(0, 160),
      text: txt(el).slice(0, 2000),
    }));
    const fields = [...document.querySelectorAll("input, select, textarea, label")].filter(vis).slice(0, 80).map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute("type") || "",
      id: el.id || "",
      name: el.getAttribute("name") || "",
      placeholder: el.getAttribute("placeholder") || "",
      text: txt(el).slice(0, 120),
      value: "value" in el ? String(el.value || "").slice(0, 60) : "",
    }));
    const buttons = [...document.querySelectorAll("a, button")].filter(vis).map((el) => txt(el) || el.getAttribute("title") || el.getAttribute("original-title") || "").filter((t) => t && t.length < 80);
    return {
      url: location.href,
      hash: location.hash,
      title: document.title,
      panels,
      fields,
      buttons: [...new Set(buttons)].slice(0, 80),
      body: txt(document.body).slice(0, 3500),
      headings: [...document.querySelectorAll("h1,h2,h3,.page-header")].filter(vis).map((el) => txt(el).slice(0, 120)),
    };
  });
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(capDir, name), fullPage: false });
  console.log("shot", name);
}

async function voltarLista(page) {
  await page.keyboard.press("Escape").catch(() => null);
  await page.waitForTimeout(300);
  if (!page.url().includes("ordens_producao#list")) {
    await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(1600);
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  const context = await browser.newContext({
    storageState: statePath,
    viewport: { width: 1440, height: 960 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  page.on("dialog", async (d) => {
    console.log("dialog", d.type(), d.message().slice(0, 180));
    await d.dismiss().catch(() => null);
  });

  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2200);
  if (/login|accounts\./i.test(page.url())) throw new Error("sessão expirada");

  const resultado = { capturedAt: new Date().toISOString(), passos: {} };

  async function passo(nome, fn) {
    try {
      await voltarLista(page);
      await fn();
      await page.waitForTimeout(900);
      await shot(page, `${nome}.png`);
      resultado.passos[nome] = await dump(page);
      console.log("ok", nome, resultado.passos[nome].url);
    } catch (e) {
      resultado.passos[nome] = { erro: String(e).slice(0, 400) };
      console.log("falhou", nome, String(e).slice(0, 180));
      await shot(page, `${nome}-erro.png`).catch(() => null);
    }
  }

  await passo("20-filtros", async () => {
    await page.locator("a.filter-toggle", { hasText: "filtros" }).click();
  });

  await passo("21-periodo", async () => {
    await page.locator("a.filter-toggle", { hasText: "por período" }).click();
  });

  await passo("22-imprimir-topo", async () => {
    const popupPromise = page.waitForEvent("popup", { timeout: 4000 }).catch(() => null);
    await page.getByRole("button", { name: /^imprimir$/i }).click();
    const popup = await popupPromise;
    if (popup) {
      await popup.waitForLoadState("domcontentloaded").catch(() => null);
      resultado.passos.imprimirPopup = { url: popup.url(), title: await popup.title().catch(() => "") };
      await popup.screenshot({ path: path.join(capDir, "22-imprimir-popup.png") }).catch(() => null);
      await popup.close().catch(() => null);
    }
  });

  await passo("23-incluir", async () => {
    await page.locator("a.btn-primary", { hasText: "incluir ordem de produção" }).click();
    await page.waitForTimeout(1800);
  });

  await passo("24-editar", async () => {
    await page.locator("table tbody tr td.tline", { hasText: /^1$/ }).first().click();
    await page.waitForTimeout(1800);
  });

  await passo("25-mais-acoes", async () => {
    await page.locator("table tbody input.tcheck").first().check({ force: true });
    await page.waitForTimeout(400);
    await page.getByText("mais ações", { exact: true }).click();
  });

  const acoesLinha = [
    "lançar estoque",
    "imprimir detalhe",
    "imprimir estrutura",
    "imprimir etiquetas dos produtos",
    "imprimir necessidade materiais",
    "visualizar tarefas",
    "ocorrências",
    "clonar",
    "marcadores",
  ];

  for (const acao of acoesLinha) {
    const slug = acao.replace(/\s+/g, "-");
    await passo(`26-${slug}`, async () => {
      await page.locator("table tbody button.button-navigate").first().click();
      await page.waitForTimeout(400);
      const popupPromise = page.waitForEvent("popup", { timeout: 3500 }).catch(() => null);
      await page.locator(".listaMenu.dropdown-menu a", { hasText: acao }).first().click();
      await page.waitForTimeout(1000);
      const popup = await popupPromise;
      if (popup) {
        await popup.waitForLoadState("domcontentloaded").catch(() => null);
        resultado.passos[`popup-${slug}`] = {
          url: popup.url(),
          title: await popup.title().catch(() => ""),
          text: await popup.locator("body").innerText().catch(() => ""),
        };
        await popup.screenshot({ path: path.join(capDir, `26-${slug}-popup.png`) }).catch(() => null);
        await popup.close().catch(() => null);
      }
    });
  }

  await passo("27-situacao-cores", async () => {
    await page.locator("table tbody button.button-navigate").first().click();
    await page.waitForTimeout(500);
  });

  await passo("28-todas", async () => {
    await page.locator("a.item-sit", { hasText: "todas" }).click();
    await page.waitForTimeout(800);
  });

  await passo("29-finalizada", async () => {
    await page.locator("a.item-sit", { hasText: "finalizada" }).click();
    await page.waitForTimeout(800);
  });

  await passo("30-busca-vazia", async () => {
    const busca = page.locator("input[placeholder*='Pesquise']").first();
    await busca.fill("zzzz-sem-ordem");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1200);
  });

  await passo("31-ordenar-numero", async () => {
    await page.locator("table thead th", { hasText: "Número" }).first().click();
    await page.waitForTimeout(600);
  });

  await passo("32-venda", async () => {
    await page.locator("a.origem-vendas").first().click();
    await page.waitForTimeout(1500);
  });

  const colunas = await page.evaluate(() => {
    return [...document.querySelectorAll("[title], [original-title], .has-tipsy")].slice(0, 30).map((el) => ({
      title: el.getAttribute("title") || el.getAttribute("original-title") || "",
      text: (el.innerText || "").trim().slice(0, 40),
    }));
  }).catch(() => []);
  resultado.tips = colunas;

  const tabs = {};
  await voltarLista(page);
  for (const nome of ["todas", "em aberto", "em andamento", "finalizada", "cancelada"]) {
    await page.locator("a.item-sit", { hasText: nome }).first().click();
    await page.waitForTimeout(700);
    tabs[nome] = await page.evaluate(() => ({
      count: document.querySelector("a.item-sit.active, a.item-sit.selected")?.innerText || "",
      rows: [...document.querySelectorAll("table.table tbody tr[idordemproducao]")].map((tr) => ({
        id: tr.getAttribute("idordemproducao"),
        situacao: tr.getAttribute("situacao"),
        estoque: tr.getAttribute("existeestoque"),
        cells: [...tr.querySelectorAll("td")].map((td) => (td.innerText || "").trim().replace(/\s+/g, " ")).slice(0, 12),
      })),
      empty: (document.body.innerText || "").includes("não retornou") || (document.body.innerText || "").includes("nenhum"),
      pager: [...document.querySelectorAll(".pagination a, .pager a, .nav-paginacao a, button")].map((el) => (el.innerText || "").trim()).filter((t) => /^\d+$|próxim|anterior|»|«/.test(t)).slice(0, 12),
    }));
  }
  resultado.tabs = tabs;

  save("ACOES.json", resultado);
  await context.storageState({ path: statePath });
  await browser.close();
  console.log("DONE", Object.keys(resultado.passos).length);
}

main().catch((e) => {
  console.error(String(e).slice(0, 400));
  process.exit(1);
});
