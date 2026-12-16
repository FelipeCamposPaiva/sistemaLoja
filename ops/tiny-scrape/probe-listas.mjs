/** Uma página de produtos (todos) e de OS (sem período, todas as situações). */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const outDir = path.join(root, "docs/tiny-fonte");

const headless = process.env.TINY_HEADLESS === "1";

async function main() {
  const browser = await chromium.launch({
    channel: "msedge",
    headless,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1280, height: 800 },
    storageState: statePath,
  });
  const page = await context.newPage();
  page.on("response", async (res) => {
    const url = res.url();
    if (!/listarProdutos|listarOrdensServicos/i.test(url)) return;
    const text = await res.text().catch(() => "");
    if (text.length < 50) return;
    const name = /Ordens/i.test(url) ? "os" : "prod";
    const file = path.join(outDir, `TINY-SAMPLE-${name}.json`);
    fs.writeFileSync(file, text.slice(0, 80000));
    console.log("saved", name, res.status(), text.length);
  });
  await page.goto("https://erp.olist.com/produtos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(6000);
  if (/login|accounts/i.test(page.url())) {
    console.log("sessao-expirada", page.url());
    await browser.close();
    process.exit(3);
  }

  await page.goto("https://erp.olist.com/ordem_servicos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(5000);
  console.log("os-url", page.url());
  await browser.close();
}

async function unused() {
  const probe = await (async () => {
    async function call(url, args, location) {
      const argsStr = JSON.stringify(args);
      const body = new URLSearchParams();
      body.set("argsLength", String(argsStr.length));
      body.set("timeInicio", String(Date.now()));
      body.set("versaoFront", "3.93.62");
      body.set("pageTime", String(Math.floor(Date.now() / 1000)));
      body.set("pageLastPing", "0");
      body.set("location", location);
      body.set("curRetry", "0");
      body.set("args", argsStr);
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01",
        },
        body: body.toString(),
      });
      const text = await res.text();
      return { status: res.status, bytes: text.length, text: text.slice(0, 2500) };
    }

    const filtros = ["", "opc-todos", "opc-ativo", "todos"];
    const produtos = [];
    for (const criterio of filtros) {
      const r = await call(
        "/services/produtos.server/2/Produto%5CProduto/listarProdutos",
        [{
          criterio,
          pesquisa: "",
          pagina: 1,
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
        }],
        "https://erp.olist.com/produtos#list"
      );
      produtos.push({ criterio, status: r.status, bytes: r.bytes, preview: r.text });
    }

    const os = await call(
      "/services/ordem.servicos.server/1/listarOrdensServicos",
      [{
        pagina: 1,
        pesquisa: "",
        criterio: "ultimos",
        dataIni: "",
        dataFim: "",
        situacao: "",
        tecnico: "",
        idMarcador: "0",
        idContatoPesquisa: 0,
        idCampoAdicionalPesquisa: 0,
        camposAdicionaisCheckbox: {},
        camposAdicionaisOpcoes: {},
        tipoFiltroData: "",
      }],
      "https://erp.olist.com/ordem_servicos#list"
    );
    return { produtos, os: { status: os.status, bytes: os.bytes, preview: os.text } };
  });

  fs.writeFileSync(path.join(outDir, "TINY-PROBE.json"), JSON.stringify(probe, null, 2));
  console.log("prod", probe.produtos.map((p) => `${p.criterio}:${p.status}:${p.bytes}`).join(" | "));
  console.log("os", probe.os.status, probe.os.bytes);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
