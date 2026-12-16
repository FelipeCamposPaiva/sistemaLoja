/**
 * Foco: menu da linha + Nº + chips de filtro em notas_entrada#list
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte");
const capDir = path.join(outDir, "capturas/notas-entrada-botoes");
const statePath = path.join(outDir, "storage-state.json");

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

fs.mkdirSync(capDir, { recursive: true });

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
  const out = { capturedAt: new Date().toISOString(), actions: [] };

  async function go() {
    await page.goto("https://erp.olist.com/notas_entrada#list", { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(4000);
    await page.waitForSelector("table tbody tr", { timeout: 30000 }).catch(() => null);
  }

  await go();

  // Dump first row HTML structure
  const rowInfo = await page.evaluate(() => {
    const tr = document.querySelector("table tbody tr");
    if (!tr) return null;
    return {
      html: tr.innerHTML.slice(0, 2500),
      cells: [...tr.children].map((td) => ({
        class: td.className?.toString?.().slice(0, 120),
        text: (td.innerText || "").trim().replace(/\s+/g, " ").slice(0, 80),
        links: [...td.querySelectorAll("a")].map((a) => ({ href: a.getAttribute("href"), text: (a.innerText || "").trim().slice(0, 40) })),
        buttons: [...td.querySelectorAll("button, a.dropdown-toggle, .btn")].map((b) => ({
          tag: b.tagName,
          class: b.className?.toString?.().slice(0, 120),
          text: (b.innerText || b.getAttribute("title") || "").trim().slice(0, 40),
        })),
      })),
    };
  });
  out.rowInfo = rowInfo;
  console.log("row cells", rowInfo?.cells?.length, rowInfo?.cells?.map((c) => c.class));

  // Click número
  const numLink = page.locator("table tbody tr td a").filter({ hasText: /^\d+/ }).first();
  if (await numLink.count()) {
    const before = page.url();
    await numLink.click();
    await page.waitForTimeout(3000);
    out.actions.push({
      label: "Nº",
      before,
      after: page.url(),
      heading: await page.locator("h1,h2").first().innerText().catch(() => ""),
    });
    await page.screenshot({ path: path.join(capDir, "linha-numero.png") });
    console.log("Nº →", page.url());
  }

  await go();

  // Try open row menu via various selectors
  const menuSelectors = [
    "table tbody tr td.opcoes-datatable a",
    "table tbody tr td.opcoes-datatable button",
    "table tbody tr .dropdown-toggle",
    "table tbody tr .btn-group > a",
    "table tbody tr .btn-group > button",
    "table tbody tr a[data-toggle=dropdown]",
    "table tbody tr .fa-ellipsis-h",
    "table tbody tr .icon-ellipsis",
  ];
  let opened = false;
  for (const sel of menuSelectors) {
    const loc = page.locator(sel).first();
    if (!(await loc.count())) continue;
    try {
      await loc.click({ timeout: 3000, force: true });
      await page.waitForTimeout(800);
      const items = await page.evaluate(() => {
        const menus = [...document.querySelectorAll(".dropdown-menu")]
          .filter((el) => getComputedStyle(el).display !== "none" && el.offsetWidth > 0);
        const m = menus[menus.length - 1];
        if (!m) return [];
        return [...m.querySelectorAll("a,button")].map((el) => ({
          text: (el.innerText || "").trim().replace(/\s+/g, " "),
          href: el.getAttribute("href") || "",
          onclick: (el.getAttribute("onclick") || "").slice(0, 200),
        }));
      });
      if (items.length) {
        opened = true;
        out.actions.push({ label: "menu linha", selector: sel, items });
        await page.screenshot({ path: path.join(capDir, "linha-menu.png") });
        console.log("menu via", sel, items.map((i) => i.text));

        // click each item
        for (const item of items.slice(0, 14)) {
          await go();
          await page.locator(sel).first().click({ timeout: 5000, force: true }).catch(() => null);
          await page.waitForTimeout(600);
          const before = page.url();
          const clicked = await page.evaluate((text) => {
            const menus = [...document.querySelectorAll(".dropdown-menu")]
              .filter((el) => getComputedStyle(el).display !== "none" && el.offsetWidth > 0);
            const m = menus[menus.length - 1];
            if (!m) return false;
            const el = [...m.querySelectorAll("a,button")].find((x) => (x.innerText || "").trim().replace(/\s+/g, " ") === text);
            if (!el) return false;
            el.click();
            return true;
          }, item.text);
          await page.waitForTimeout(2500);
          const dialogs = await page.evaluate(() =>
            [...document.querySelectorAll(".modal.in, .modal.show, [role=dialog], .ui-dialog")]
              .filter((el) => getComputedStyle(el).display !== "none")
              .map((el) => (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 250))
          );
          out.actions.push({
            label: `linha › ${item.text}`,
            href: item.href,
            onclick: item.onclick,
            clicked,
            before,
            after: page.url(),
            dialogs,
          });
          console.log("·", item.text, "→", page.url(), dialogs[0]?.slice(0, 60) || "");
          await page.keyboard.press("Escape").catch(() => null);
        }
        break;
      }
    } catch (e) {
      console.log("fail", sel, e.message);
    }
  }
  if (!opened) console.log("menu linha não abriu");

  // chips via text content broader
  await go();
  const filterBar = await page.evaluate(() => {
    const texts = [];
    document.querySelectorAll("button, a, .btn, .chip, .filtro").forEach((el) => {
      const t = (el.innerText || "").trim().replace(/\s+/g, " ");
      if (/últimos|ultimos|data de emissão|filtros|limpar/i.test(t) && t.length < 40) {
        texts.push({ t, tag: el.tagName, class: (el.className || "").toString().slice(0, 100) });
      }
    });
    return texts;
  });
  out.filterBar = filterBar;
  console.log("filterBar", filterBar);

  for (const f of filterBar.slice(0, 8)) {
    await go();
    const before = page.url();
    await page.getByText(f.t, { exact: true }).first().click({ timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(1200);
    const dialogs = await page.evaluate(() =>
      [...document.querySelectorAll(".dropdown-menu, .popover, .modal.in, [role=dialog]")]
        .filter((el) => getComputedStyle(el).display !== "none" && el.offsetWidth > 0)
        .map((el) => (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 300))
    );
    out.actions.push({ label: `filtro › ${f.t}`, before, after: page.url(), dialogs });
    console.log("filtro", f.t, dialogs[0]?.slice(0, 80) || page.url());
  }

  fs.writeFileSync(path.join(outDir, "NOTAS-ENTRADA-BOTOES-LINHA.json"), JSON.stringify(out, null, 2));
  console.log("DONE linha");
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
