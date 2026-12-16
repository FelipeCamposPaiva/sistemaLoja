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
  const out = { actions: [] };

  async function go() {
    await page.goto("https://erp.olist.com/notas_entrada#list", { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(4000);
    await page.waitForSelector("table tbody tr button.button-navigate", { timeout: 30000 });
  }

  await go();

  // open navigate menu
  await page.locator("table tbody tr button.button-navigate").first().click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(capDir, "button-navigate-menu.png"), fullPage: false });

  const menu = await page.evaluate(() => {
    const candidates = [...document.querySelectorAll(".dropdown-menu, .popover, .ctx-menu, .context-menu, .navigate-menu, [class*=navigate], [class*=ctx], .modal, .side-panel")]
      .filter((el) => {
        const s = getComputedStyle(el);
        return s.display !== "none" && s.visibility !== "hidden" && el.offsetWidth > 10 && el.offsetHeight > 10;
      });
    // also any newly visible lists near the button
    const all = candidates.length
      ? candidates
      : [...document.querySelectorAll("ul, .list-group, .menu")].filter((el) => {
          const s = getComputedStyle(el);
          return s.display !== "none" && el.offsetWidth > 80 && /visualizar|editar|estoque|danfe|cancelar|excluir|imprimir|clonar|lan[cç]/i.test(el.innerText || "");
        });
    const root = all.sort((a, b) => b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight)[0];
    if (!root) {
      return {
        found: false,
        bodySnippet: (document.body.innerText || "").slice(0, 800),
        visibleTexts: [...document.querySelectorAll("a,button,li")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.top > 50 && r.top < 800;
          })
          .map((el) => (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 80))
          .filter((t) => t && /visualizar|editar|estoque|danfe|cancelar|excluir|imprimir|clonar|lan[cç]|confer|xml|email|copiar/i.test(t))
          .slice(0, 40),
      };
    }
    return {
      found: true,
      class: root.className?.toString?.().slice(0, 160),
      text: (root.innerText || "").trim().replace(/\s+/g, " ").slice(0, 800),
      items: [...root.querySelectorAll("a,button,li")].map((el) => ({
        text: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 100),
        href: el.getAttribute("href") || "",
        onclick: (el.getAttribute("onclick") || "").slice(0, 180),
        class: (el.className || "").toString().slice(0, 100),
      })).filter((i) => i.text),
    };
  });
  out.menu = menu;
  console.log("menu", JSON.stringify(menu, null, 2).slice(0, 2000));

  const items = (menu.items || menu.visibleTexts || []).map((i) => (typeof i === "string" ? { text: i } : i));
  const unique = [];
  const seen = new Set();
  for (const i of items) {
    const t = i.text?.trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    unique.push(i);
  }
  console.log("items", unique.map((i) => i.text));

  for (const item of unique.slice(0, 16)) {
    await go();
    await page.locator("table tbody tr button.button-navigate").first().click();
    await page.waitForTimeout(800);
    const before = page.url();
    const net = [];
    const onResp = (res) => {
      const u = res.url();
      if (/services|api/i.test(u) && /olist/i.test(u)) net.push(`${res.request().method()} ${res.status()} ${u.replace("https://erp.olist.com", "").slice(0, 160)}`);
    };
    page.on("response", onResp);
    const clicked = await page.evaluate((text) => {
      const el = [...document.querySelectorAll("a,button,li")].find((x) => (x.innerText || "").trim().replace(/\s+/g, " ") === text && x.offsetParent);
      if (!el) return false;
      el.click();
      return true;
    }, item.text);
    await page.waitForTimeout(2500);
    page.off("response", onResp);
    const dialogs = await page.evaluate(() =>
      [...document.querySelectorAll(".modal.in,.modal.show,[role=dialog],.ui-dialog,.popover")]
        .filter((el) => getComputedStyle(el).display !== "none" && el.offsetWidth > 0)
        .map((el) => (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 300))
    );
    const shot = path.join(capDir, `nav-${String(item.text).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.png`);
    await page.screenshot({ path: shot, fullPage: false }).catch(() => null);
    out.actions.push({
      label: item.text,
      href: item.href || "",
      clicked,
      before,
      after: page.url(),
      dialogs,
      network: net.slice(0, 12),
    });
    console.log("·", item.text, "→", page.url(), dialogs[0]?.slice(0, 70) || net[0] || "");
    await page.keyboard.press("Escape").catch(() => null);
  }

  // also click número cell / navigate by double path: click number text via JS open
  await go();
  const numBefore = page.url();
  await page.locator("table tbody tr td.tline.footable-visible").first().click({ clickCount: 2 }).catch(() => null);
  await page.waitForTimeout(2000);
  out.actions.push({ label: "duplo-clique Nº", before: numBefore, after: page.url() });
  console.log("duplo Nº →", page.url());

  // badge M
  await go();
  const m = page.locator("table tbody tr a.icon-badge.origem-vendas").first();
  if (await m.count()) {
    const b = page.url();
    await m.click();
    await page.waitForTimeout(2500);
    out.actions.push({ label: "badge M (manifestação)", before: b, after: page.url() });
    console.log("badge M →", page.url());
  }

  fs.writeFileSync(path.join(outDir, "NOTAS-ENTRADA-BOTOES-NAV.json"), JSON.stringify(out, null, 2));
  console.log("DONE nav");
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
