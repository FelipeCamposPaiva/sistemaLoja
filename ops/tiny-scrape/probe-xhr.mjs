/** Descobre por que o POST manual volta vazio e testa a página 2. */
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-blink-features=AutomationControlled"],
});
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1280, height: 800 },
  storageState: statePath,
});
const page = await context.newPage();
page.on("request", (req) => {
  if (!/listarProdutos/.test(req.url())) return;
  const h = req.headers();
  const keys = Object.keys(h).filter((k) => !/cookie|authorization/i.test(k));
  console.log("hdr", keys.map((k) => `${k}=${String(h[k]).slice(0, 80)}`).join(" | "));
});
await page.goto("https://erp.olist.com/produtos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
const probe = await page.evaluate(async () => {
  function post(args) {
    return new Promise((resolve) => {
      const argsStr = JSON.stringify(args);
      const body = new URLSearchParams();
      body.set("argsLength", String(argsStr.length));
      body.set("timeInicio", String(Date.now()));
      body.set("versaoFront", "3.93.62");
      body.set("pageTime", String(Math.floor(Date.now() / 1000)));
      body.set("pageLastPing", "0");
      body.set("location", location.href);
      body.set("curRetry", "0");
      body.set("args", argsStr);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/services/produtos.server/2/Produto%5CProduto/listarProdutos");
      xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
      xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
      xhr.setRequestHeader("X-Custom-Request-For", "XAJAX");
      xhr.onload = () => {
        let n = 0;
        let nome = "";
        try {
          const data = JSON.parse(xhr.responseText);
          const produtos = data?.response?.[0]?.val?.produtos || [];
          n = produtos.length;
          nome = produtos[0]?.nome || "";
        } catch { /* vazio */ }
        resolve({ status: xhr.status, bytes: (xhr.responseText || "").length, n, nome });
      };
      xhr.onerror = () => resolve({ status: 0, bytes: 0, head: "error" });
      xhr.send(body.toString());
    });
  }
  const base = {
    criterio: "opc-ativo",
    pesquisa: "",
    pagina: 2,
    idTag: "0",
    tipoCadastroProduto: "P",
    classeProduto: "",
    tipoOrdenacao: "",
    idEcommerce: "-1",
    produtoSemDadosFiscais: "",
    dataAtualizacaoKitPsq: "",
    idComponenteKit: "0",
    dataAtualizacaoProdutoPsq: "",
    idNaoEcommerce: "-1",
    idFornecedorFiltro: "0",
    idMarca: "0",
    codigoNcm: "",
    campoPesquisa: "nenhum",
    produtosSemNcm: "",
  };
  const fns = Object.getOwnPropertyNames(window).filter((n) => /listar|xajax|paginar/i.test(n)).slice(0, 30);
  const r = await post([base]);
  return { fns, r, href: location.href };
});
console.log(JSON.stringify(probe, null, 2));
await browser.close();
