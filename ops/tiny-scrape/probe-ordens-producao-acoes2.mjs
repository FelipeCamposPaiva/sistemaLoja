/**
 * Passagem rápida das ações restantes. Cancela diálogos e não lança estoque.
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

function save(name, data) {
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(data, null, 2), "utf8");
  console.log("wrote", name);
}

async function texto(page) {
  return page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 4500));
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(capDir, name), fullPage: false });
}

async function lista(page) {
  if (!page.url().includes("ordens_producao#list")) {
    await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 90000 });
  }
  await page.keyboard.press("Escape").catch(() => null);
  await page.waitForTimeout(700);
  await page.locator("table tbody tr[idordemproducao]").first().waitFor({ state: "attached", timeout: 15000 }).catch(() => null);
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  const context = await browser.newContext({ storageState: statePath, viewport: { width: 1440, height: 960 }, locale: "pt-BR" });
  const page = await context.newPage();
  const dialogs = [];
  page.on("dialog", async (d) => {
    dialogs.push({ type: d.type(), message: d.message().slice(0, 300) });
    await d.dismiss().catch(() => null);
  });

  await page.goto(LIST_URL, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForTimeout(1800);
  const out = { capturedAt: new Date().toISOString(), dialogs, passos: {} };

  async function passo(nome, fn) {
    dialogs.length = 0;
    try {
      await lista(page);
      const popupWait = page.waitForEvent("popup", { timeout: 2500 }).catch(() => null);
      await fn();
      await page.waitForTimeout(900);
      const popup = await popupWait;
      let popupInfo = null;
      if (popup) {
        await popup.waitForLoadState("domcontentloaded").catch(() => null);
        popupInfo = {
          url: popup.url(),
          title: await popup.title().catch(() => ""),
          text: ((await popup.locator("body").innerText().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 2500),
        };
        await popup.screenshot({ path: path.join(capDir, `${nome}-popup.png`) }).catch(() => null);
        await popup.close().catch(() => null);
      }
      await shot(page, `${nome}.png`);
      out.passos[nome] = { url: page.url(), text: await texto(page), popup: popupInfo, dialogs: [...dialogs] };
      console.log("ok", nome, page.url());
    } catch (e) {
      out.passos[nome] = { erro: String(e).slice(0, 300), dialogs: [...dialogs] };
      console.log("falhou", nome, String(e).slice(0, 160));
      await shot(page, `${nome}-erro.png`).catch(() => null);
    }
  }

  await passo("40-periodo-dia", async () => {
    await page.locator("a.filter-toggle", { hasText: "por período" }).click({ timeout: 5000 });
    await page.getByText("do dia", { exact: true }).click({ timeout: 5000 });
  });
  await passo("41-periodo-mes", async () => {
    await page.locator("a.filter-toggle", { hasText: "por período" }).click({ timeout: 5000 });
    await page.getByText("do mês", { exact: true }).click({ timeout: 5000 });
  });
  await passo("42-periodo-intervalo", async () => {
    await page.locator("a.filter-toggle", { hasText: "por período" }).click({ timeout: 5000 });
    await page.getByText("do intervalo", { exact: true }).click({ timeout: 5000 });
  });
  await passo("43-periodo-previstos", async () => {
    await page.locator("a.filter-toggle", { hasText: "por período" }).click({ timeout: 5000 });
    await page.getByText("previstos para", { exact: true }).click({ timeout: 5000 });
  });

  await passo("44-imprimir-topo", async () => {
    await page.locator("button.featured-action", { hasText: "imprimir" }).click({ timeout: 5000 });
  });

  await passo("45-selecao-mais", async () => {
    await page.locator("table tbody input.tcheck").first().check({ force: true, timeout: 5000 });
    await page.waitForTimeout(400);
    await page.locator("button, a").filter({ hasText: /^mais ações$/ }).last().click({ timeout: 5000 });
  });

  const acoes = [
    "imprimir detalhe",
    "imprimir estrutura",
    "imprimir etiquetas dos produtos",
    "imprimir necessidade materiais",
    "visualizar tarefas",
    "ocorrências",
    "clonar",
    "marcadores",
  ];
  for (const acao of acoes) {
    await passo(`46-${acao.replace(/\s+/g, "-")}`, async () => {
      await page.locator("table tbody tr[idordemproducao] button.button-navigate").first().click({ timeout: 5000, force: true });
      await page.waitForTimeout(300);
      await page.locator(".listaMenu a", { hasText: acao }).first().click({ timeout: 5000 });
    });
    await page.keyboard.press("Escape").catch(() => null);
    const cancelar = page.getByRole("button", { name: /cancelar|fechar/i }).first();
    if (await cancelar.isVisible().catch(() => false)) await cancelar.click().catch(() => null);
  }

  await passo("47-form-add", async () => {
    await page.goto("https://erp.olist.com/ordens_producao#add", { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForTimeout(1500);
  });
  out.formAdd = await page.evaluate(() => ({
    labels: [...document.querySelectorAll("label, .form-group, h3, h4")].map((el) => (el.innerText || "").trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, 40),
    inputs: [...document.querySelectorAll("input, select, textarea")].map((el) => ({
      id: el.id, name: el.getAttribute("name"), placeholder: el.getAttribute("placeholder"), type: el.getAttribute("type"),
    })).slice(0, 40),
    text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 2500),
  }));

  await passo("48-form-edit", async () => {
    await page.goto("https://erp.olist.com/ordens_producao#edit/960932147", { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForTimeout(1800);
  });
  await shot(page, "48-form-edit-full.png");
  await page.screenshot({ path: path.join(capDir, "48-form-edit-page.png"), fullPage: true });
  out.formEdit = await page.evaluate(() => ({
    text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 4000),
    buttons: [...document.querySelectorAll("a, button")].map((el) => (el.innerText || el.getAttribute("title") || "").trim()).filter((t) => t && t.length < 60).slice(0, 50),
  }));

  await passo("49-vazio", async () => {
    await page.locator("input[placeholder*='Pesquise']").fill("zzzz-sem-ordem");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1000);
  });

  await passo("50-finalizada", async () => {
    await page.locator("a.item-sit").filter({ hasText: "finalizada" }).click({ timeout: 5000 });
  });
  await passo("51-cancelada", async () => {
    await page.locator("a.item-sit").filter({ hasText: "cancelada" }).click({ timeout: 5000 });
  });
  await passo("52-andamento", async () => {
    await page.locator("a.item-sit").filter({ hasText: "em andamento" }).click({ timeout: 5000 });
  });
  await passo("53-todas", async () => {
    await page.locator("a.item-sit").filter({ hasText: "todas" }).click({ timeout: 5000 });
  });

  out.pager = await page.evaluate(() => ({
    html: document.querySelector(".pagination, .nav-page, #paginacao, .rodape-tabela")?.outerHTML?.slice(0, 500) || "",
    text: (document.body.innerText || "").includes("página"),
  }));

  save("ACOES2.json", out);
  await browser.close();
  console.log("DONE");
}

main().catch((e) => {
  console.error(String(e).slice(0, 400));
  process.exit(1);
});
