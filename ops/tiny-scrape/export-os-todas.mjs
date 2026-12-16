/** Lista todas as OS do Olist, sem filtro de período e sem filtro de situação. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const outPath = path.join(root, "docs/tiny-fonte/OS-TINY.json");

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

const user = process.env.TINY_USER || "";
const pass = process.env.TINY_PASS || "";

async function login(page) {
  const passSel = 'input[name="password"], input#password, input[type="password"]';
  const userSel = 'input[name="username"], input#username, input[type="email"], input[type="text"]';
  if (!user || !pass) {
    console.error("Defina TINY_USER/TINY_PASS");
    process.exit(2);
  }
  await page.goto("https://erp.olist.com/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.locator(passSel).first().waitFor({ state: "visible", timeout: 90000 });
  await page.locator(userSel).first().fill(user);
  await page.locator(passSel).first().fill(pass);
  await page.getByRole("button", { name: /entrar|login|acessar/i }).first().click();
  await page.waitForURL(/erp\.olist\.com\/(?!login)/i, { timeout: 120000 }).catch(() => null);
  await page.waitForTimeout(2500);
  if (/login|accounts\.|openid/i.test(page.url())) {
    console.log("ainda-login");
    process.exit(3);
  }
}

const browser = await chromium.launch({
  channel: "msedge",
  headless: process.env.TINY_HEADLESS === "1",
  args: ["--disable-blink-features=AutomationControlled"],
});
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1400, height: 900 },
  storageState: fs.existsSync(statePath) ? statePath : undefined,
});
const page = await context.newPage();
const posts = [];
page.on("request", (req) => {
  if (!/listarOrdensServicos/.test(req.url())) return;
  posts.push(req.postData() || "");
});
await page.goto("https://erp.olist.com/ordem_servicos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(3000);
if (/login|accounts\.tiny|accounts\.olist/i.test(page.url()) || (await page.locator('input[type="password"]').count()) > 0) {
  console.log("login");
  await login(page);
  await page.goto("https://erp.olist.com/ordem_servicos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(3000);
}
if (/login|accounts\.tiny|accounts\.olist/i.test(page.url())) {
  console.log("sessao-expirada");
  process.exit(3);
}

await page.locator("text=/^todas\\b/i").first().click();
await page.waitForTimeout(2000);
await page.locator("text=/por per[ií]odo/i").first().click();
await page.waitForTimeout(800);
await page.locator("text=/^Sem filtro$/i").first().click();
await page.waitForTimeout(2500);

const basePost = posts.at(-1) || "";
console.log("posts", posts.length);
console.log("ultimo", decodeURIComponent(basePost).slice(0, 700));

const ordens = await page.evaluate(async (basePost) => {
  const params = new URLSearchParams(basePost);
  const args = JSON.parse(params.get("args") || "[]");
  const filtro = args[0] || {};

  function post(pagina) {
    const corpo = { ...filtro, pagina };
    const argsStr = JSON.stringify([corpo]);
    const body = new URLSearchParams(basePost);
    body.set("args", argsStr);
    body.set("argsLength", String(argsStr.length));
    body.set("timeInicio", String(Date.now()));
    body.set("pageLastPing", String(Date.now()));
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/services/ordem.servicos.server/1/listarOrdensServicos");
      xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
      xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
      xhr.setRequestHeader("X-Custom-Request-For", "XAJAX");
      xhr.onload = () => {
        let data = null;
        try { data = JSON.parse(xhr.responseText); } catch { data = null; }
        resolve(data);
      };
      xhr.onerror = () => reject(new Error("xhr"));
      xhr.send(body.toString());
    });
  }

  function parseRows(html) {
    const rows = [];
    const re = /<tr\b([^>]*\bidOrdemServico='(\d+)'[^>]*)>([\s\S]*?)<\/tr>/g;
    let m;
    while ((m = re.exec(html))) {
      const attrs = m[1];
      const body = m[3];
      const attr = (nome) => new RegExp(`${nome}='([^']*)'`).exec(attrs)?.[1] || "";
      const linhas = [...body.matchAll(/<td[^>]*class='[^']*tline[^']*'[^>]*>([\s\S]*?)<\/td>/g)].map((td) =>
        td[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
      );
      rows.push({
        olistId: attr("idOrdemServico") || m[2],
        contatoOlistId: attr("idContato"),
        situacao: attr("situacao"),
        valor: attr("valor"),
        existeDuplicatas: attr("existeDuplicatas"),
        duplicatasNaOS: attr("duplicatasNaOS"),
        existeEstoque: attr("existeEstoque"),
        existeNotaPecas: attr("existeNotaPecas"),
        existeNotaServico: attr("existeNotaServico"),
        numero: linhas[0] || "",
        data: linhas[1] || "",
        dataPrevista: linhas[2] || "",
        dataConclusao: linhas[3] || "",
        cliente: linhas[4] || "",
        fantasia: linhas[5] || "",
        equipamento: linhas[7] || "",
        marcadores: "",
        contasLancadas: /contas_lancadas/.test(body),
        contasLancadasVenda: /contas_lancadas_venda/.test(body),
        estoqueLancado: /estoque_lancado/.test(body),
        origemVenda: /origem_venda/.test(body),
        vendaTinyId: (/vendas#edit\/(\d+)/.exec(body) || [])[1] || "",
        emailTitulo: ((/fa-envelope[^>]*\stitle='([^']*)'/.exec(body) || /title='(Enviado dia:[^']*)'/.exec(body) || [])[1] || "").replace(/\\n/g, "\n"),
        integracoes: (body.match(/original-title='([^']+)'/g) || []).join(" "),
      });
    }
    return rows;
  }

  const porId = new Map();
  let paginas = 0;
  for (let pagina = 1; pagina <= 40; pagina++) {
    const data = await post(pagina);
    const html = (data?.response || []).find((c) => c.cmd === "as" && c.elm === "datatable")?.val || "";
    const lote = parseRows(html);
    const antes = porId.size;
    for (const row of lote) porId.set(row.olistId, row);
    paginas = pagina;
    console.log(`p=${pagina} linhas=${lote.length} unicos=${porId.size}`);
    if (!lote.length || porId.size === antes) break;
  }
  return { filtro, paginas, itens: [...porId.values()] };
}, basePost);

fs.writeFileSync(outPath, JSON.stringify({
  capturadoEm: new Date().toISOString(),
  origem: "https://erp.olist.com/ordem_servicos#list",
  filtro: ordens.filtro,
  paginas: ordens.paginas,
  total: ordens.itens.length,
  itens: ordens.itens,
}, null, 0));
console.log("os-gravadas", ordens.itens.length, "paginas", ordens.paginas);
await context.storageState({ path: statePath });
await browser.close();
