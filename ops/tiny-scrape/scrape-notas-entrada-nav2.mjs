import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte");
const capDir = path.join(outDir, "capturas/notas-entrada-botoes");
const statePath = path.join(outDir, "storage-state.json");
fs.mkdirSync(capDir, { recursive: true });

const ITEMS = [
  "manifestação",
  "estornar contas",
  "estornar estoque",
  "formação de preços",
  "tags de produtos",
  "gerenciar vínculo com ordem de compra",
  "enviar para conferência de compra",
  "clonar nota",
  "devolver",
  "clonar para saída",
  "excluir nota",
  "inutilizar numeração",
  "imprimir etiquetas",
  "outras opções",
  "marcadores",
];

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
  const out = { capturedAt: new Date().toISOString(), actions: [] };

  async function go() {
    await page.goto("https://erp.olist.com/notas_entrada#list", { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(3500);
    await page.keyboard.press("Escape").catch(() => null);
    await page.waitForTimeout(300);
    // force-close leftover context menu
    await page.evaluate(() => {
      document.querySelectorAll("#jqContextMenu, .dropdown-in.open").forEach((el) => {
        el.classList.remove("open", "dropdown-in");
        el.style.display = "none";
      });
    }).catch(() => null);
  }

  async function openMenu() {
    await page.locator("table tbody tr button.button-navigate").first().click({ force: true, timeout: 10000 });
    await page.waitForTimeout(700);
    await page.waitForSelector("#jqContextMenu.dropdown-in.open, #jqContextMenu.open, .listaMenu", { timeout: 5000 }).catch(() => null);
  }

  for (const text of ITEMS) {
    await go();
    await openMenu();
    const before = page.url();
    const net = [];
    const onResp = (res) => {
      const u = res.url();
      if (/olist\.com\/services|olist\.com\/api/i.test(u)) {
        net.push(`${res.request().method()} ${res.status()} ${u.replace("https://erp.olist.com", "").slice(0, 180)}`);
      }
    };
    page.on("response", onResp);
    const clicked = await page.evaluate((label) => {
      const menu = document.querySelector("#jqContextMenu") || document.querySelector(".listaMenu");
      if (!menu) return false;
      const el = [...menu.querySelectorAll("a,button,li,span")].find((x) => (x.innerText || "").trim().replace(/\s+/g, " ") === label);
      if (!el) return false;
      (el.closest("a,button,li") || el).click();
      return true;
    }, text);
    await page.waitForTimeout(2800);
    page.off("response", onResp);
    const dialogs = await page.evaluate(() =>
      [...document.querySelectorAll(".modal.in,.modal.show,[role=dialog],.ui-dialog,.popover,#jqContextMenu")]
        .filter((el) => {
          const s = getComputedStyle(el);
          return s.display !== "none" && el.offsetWidth > 0;
        })
        .map((el) => ({
          class: (el.className || "").toString().slice(0, 80),
          text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 350),
        }))
    );
    const shot = path.join(capDir, `nav2-${text.replace(/[^a-z0-9]+/gi, "-").slice(0, 40).toLowerCase()}.png`);
    await page.screenshot({ path: shot, fullPage: false }).catch(() => null);
    out.actions.push({
      label: text,
      clicked,
      before,
      after: page.url(),
      navigated: before !== page.url(),
      dialogs,
      network: net.slice(0, 15),
      shot: path.relative(outDir, shot).replace(/\\/g, "/"),
    });
    console.log("·", text, clicked ? "ok" : "miss", "→", page.url(), dialogs[0]?.text?.slice(0, 70) || net[0] || "");
  }

  // Nº / abrir ficha: button-navigate also used; try click number cell with data-value
  await go();
  const beforeNum = page.url();
  await page.evaluate(() => {
    const td = document.querySelector("table tbody tr td[data-value]");
    const btn = document.querySelector("table tbody tr button.button-navigate");
    // Olist often binds edit on number via navigate handler — simulate double intent
    if (btn) btn.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    if (td) td.click();
  });
  await page.waitForTimeout(2500);
  out.actions.push({ label: "abrir ficha (nº/dblclick navigate)", before: beforeNum, after: page.url() });
  console.log("ficha →", page.url());

  // badge M
  await go();
  const beforeM = page.url();
  await page.locator("a.icon-badge.origem-vendas").first().click({ force: true }).catch(() => null);
  await page.waitForTimeout(2500);
  out.actions.push({ label: "badge M", before: beforeM, after: page.url() });
  console.log("badge M →", page.url());

  fs.writeFileSync(path.join(outDir, "NOTAS-ENTRADA-BOTOES-NAV.json"), JSON.stringify(out, null, 2));
  console.log("DONE nav2");
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
