/**
 * Playwright → Tiny/Olist ERP (erp.tiny.com.br)
 * Credenciais: ops/tiny-scrape/.env (não versionado)
 * Saída: docs/tiny-fonte/ (JSON + capturas locais)
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "docs/tiny-fonte");
const capDir = path.join(outDir, "capturas");
const menuOnly = process.argv.includes("--menu-only");

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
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

async function launch() {
  const edgePaths = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  const edge = edgePaths.find((p) => fs.existsSync(p));
  if (edge) {
    console.log("browser=msedge", edge);
    return chromium.launch({
      channel: "msedge",
      headless,
      args: ["--disable-blink-features=AutomationControlled"],
    });
  }
  console.log("browser=chromium (playwright)");
  return chromium.launch({ headless });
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
  });
  const page = await context.newPage();

  const network = [];
  page.on("response", async (res) => {
    try {
      const url = res.url();
      if (!/tiny|olist|accounts/i.test(url)) return;
      if (!/\.(json|js)(\?|$)/i.test(url) && !/api|graphql|menu|servic|modulo/i.test(url))
        return;
      network.push({
        status: res.status(),
        url,
        ct: res.headers()["content-type"] || "",
      });
    } catch {
      /* ignore */
    }
  });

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

  // Login Keycloak pode permanecer em accounts.*; esperar ERP Olist.
  try {
    await page.waitForURL(/erp\.olist\.com|erp\.tiny\.com\.br\/(?!.*login)/i, {
      timeout: 120000,
    });
  } catch {
    /* continua; valida abaixo */
  }
  if (!/erp\.olist\.com/i.test(page.url())) {
    await page.goto("https://erp.olist.com/", {
      waitUntil: "domcontentloaded",
      timeout: 120000,
    }).catch(() => null);
    await page.waitForTimeout(3000);
  }

  await page.screenshot({
    path: path.join(capDir, "01-after-login.png"),
    fullPage: true,
  });
  let url = page.url();
  console.log("url=", url);
  if (
    /accounts\.|openid-connect|login/i.test(url) &&
    (await page.locator(passSel).count()) > 0
  ) {
    await page.screenshot({
      path: path.join(capDir, "login-failed.png"),
      fullPage: true,
    });
    throw new Error("Ainda na tela de login — confira .env ou 2FA.");
  }

  async function collectLinks() {
    return page.evaluate(() => {
      const texts = [];
      document.querySelectorAll("a[href]").forEach((el) => {
        const t = (el.innerText || el.textContent || "").trim().replace(/\s+/g, " ");
        const href = el.getAttribute("href") || "";
        if (t && t.length < 120 && !/^javascript:/i.test(href)) {
          texts.push({ t, href });
        }
      });
      const seen = new Set();
      return texts.filter((x) => {
        const k = x.t + "|" + x.href;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    });
  }

  const modules = [
    ["Inicio", "https://erp.olist.com/"],
    ["Cadastros", "https://erp.olist.com/contatos"],
    ["Suprimentos", "https://erp.olist.com/estoques"],
    ["Vendas", "https://erp.olist.com/vendas#list"],
    ["Financas", "https://erp.olist.com/caixa"],
    ["Servicos", "https://erp.olist.com/contratos#list"],
    ["Configuracoes", "https://erp.olist.com/preferencias_geral"],
  ];

  const byModule = {};
  const allItems = [];
  for (const [nome, dest] of modules) {
    try {
      await page.goto(dest, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForTimeout(2500);
      // abre submenu do módulo no rail esquerdo
      await page
        .locator(`a:text-is("${nome === "Financas" ? "Finanças" : nome === "Servicos" ? "Serviços" : nome === "Configuracoes" ? "Configurações" : nome === "Inicio" ? "Início" : nome}")`)
        .first()
        .click({ timeout: 4000 })
        .catch(() => null);
      await page.waitForTimeout(800);
      const items = await collectLinks();
      const slug = nome.toLowerCase();
      const shot = path.join(capDir, `modulo-${slug}.png`);
      await page.screenshot({ path: shot, fullPage: false });
      byModule[nome] = {
        url: page.url(),
        title: await page.title(),
        items,
        shot: path.relative(outDir, shot).replace(/\\/g, "/"),
      };
      allItems.push(...items.map((i) => ({ ...i, modulo: nome })));
      console.log("modulo", nome, "items=", items.length, page.url());
    } catch (e) {
      byModule[nome] = { error: String(e.message || e), dest };
      console.warn("modulo fail", nome, e.message || e);
    }
  }

  url = page.url();
  const seenAll = new Set();
  const menuFlat = allItems.filter((x) => {
    const k = x.t + "|" + x.href;
    if (seenAll.has(k)) return false;
    seenAll.add(k);
    return true;
  });

  saveJson("menu.json", {
    capturedAt: new Date().toISOString(),
    url,
    fonte: "https://erp.olist.com/",
    modulos: byModule,
    menu: menuFlat,
  });

  const servicos = menuFlat.filter((m) =>
    /servi[cç]o|os\b|ordem|or[cç]amento|produ[cç]|venda|estoque|finan|nota|cliente|produto|compra|pdv|crm|loja|e-?commerce|caixa|conta|expedi|devolu|fiscal|contrato/i.test(
      m.t + " " + m.href
    )
  );
  saveJson("menu-servicos.json", servicos);

  const pagesDump = [];
  if (!menuOnly) {
    const candidatos = [
      { t: "Produtos", href: "https://erp.olist.com/produtos#list" },
      { t: "Pedidos de Venda", href: "https://erp.olist.com/vendas#list" },
      { t: "Contas a Receber", href: "https://erp.olist.com/contas_receber" },
      { t: "Contas a Pagar", href: "https://erp.olist.com/contas_pagar" },
      { t: "PDV", href: "https://erp.olist.com/pdv" },
      { t: "Notas Fiscais", href: "https://erp.olist.com/notas_fiscais#list" },
    ];
    for (const item of candidatos) {
      try {
        await page.goto(item.href, { waitUntil: "domcontentloaded", timeout: 60000 });
        await page.waitForTimeout(2000);
        const slug =
          item.t
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 40) || "item";
        const shot = path.join(capDir, `page-${slug}.png`);
        await page.screenshot({ path: shot, fullPage: true });
        const bodyText = await page.evaluate(
          () => document.body?.innerText?.slice(0, 6000) || ""
        );
        pagesDump.push({
          item,
          url: page.url(),
          shot: path.relative(outDir, shot).replace(/\\/g, "/"),
          bodyText,
        });
        console.log("opened", item.t, page.url());
      } catch (e) {
        pagesDump.push({ item, error: String(e.message || e) });
      }
    }
    saveJson("servicos-pages.json", pagesDump);
  }

  saveJson("network-sample.json", network.slice(0, 300));
  await context.storageState({ path: path.join(outDir, "storage-state.json") });

  const index = {
    capturedAt: new Date().toISOString(),
    url,
    menuItems: menuFlat.length,
    modulos: Object.keys(byModule),
    servicoHints: servicos.length,
    pagesOpened: pagesDump.length,
    files: fs.readdirSync(outDir).filter((f) => f.endsWith(".json") || f.endsWith(".md")),
  };
  saveJson("index.json", index);
  console.log("DONE out=", outDir);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
