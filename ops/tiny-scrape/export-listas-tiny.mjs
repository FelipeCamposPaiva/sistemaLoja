/**
 * Baixa a listagem atual de produtos e de ordens de serviço do ERP Olist
 * e grava JSON para importação local.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const outDir = path.join(root, "docs/tiny-fonte");

const PROD_URL = "/services/produtos.server/2/Produto%5CProduto/listarProdutos";
const ESTOQUE_URL = "/services/produtos.server/2/Produto%5CProduto/obterEstoqueAposListagem";
const CUSTO_URL = "/services/produtos.server/2/Produto%5CProduto/obterCustoPorIdsProduto";
const OS_URL = "/services/ordem.servicos.server/1/listarOrdensServicos";

function produtoFiltro(criterio, pagina) {
  return {
    criterio,
    pesquisa: "",
    pagina,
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
}

function osFiltro(pagina, situacao, dataIni, dataFim) {
  return {
    pagina,
    pesquisa: "",
    criterio: dataIni ? "periodo" : "ultimos",
    dataIni,
    dataFim,
    situacao,
    tecnico: "",
    idMarcador: "0",
    idContatoPesquisa: 0,
    idCampoAdicionalPesquisa: 0,
    camposAdicionaisCheckbox: {},
    camposAdicionaisOpcoes: {},
    tipoFiltroData: dataIni ? "E" : "",
  };
}

async function main() {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: process.env.TINY_HEADLESS === "1",
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1280, height: 800 },
    storageState: statePath,
  });
  const page = await context.newPage();
  await page.goto("https://erp.olist.com/produtos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2500);
  if (/login|accounts\.tiny/i.test(page.url())) {
    console.log("sessao-expirada", page.url());
    await browser.close();
    process.exit(3);
  }

  await page.exposeFunction("logLinha", (msg) => console.log(msg));

  const produtos = await page.evaluate(async ({ PROD_URL, ESTOQUE_URL, CUSTO_URL }) => {
    function post(url, args) {
      return new Promise((resolve, reject) => {
        const argsStr = JSON.stringify(args);
        const body = new URLSearchParams();
        body.set("argsLength", String(argsStr.length));
        body.set("timeInicio", String(Date.now()));
        body.set("versaoFront", "3.93.62");
        body.set("pageTime", String(Math.floor(performance.timeOrigin / 1000)));
        body.set("pageLastPing", String(Date.now()));
        body.set("location", location.href);
        body.set("curRetry", "0");
        body.set("args", argsStr);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url);
        xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
        xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
        xhr.setRequestHeader("X-Custom-Request-For", "XAJAX");
        xhr.onload = () => {
          let data = null;
          try { data = JSON.parse(xhr.responseText); } catch { data = null; }
          resolve({ status: xhr.status, bytes: (xhr.responseText || "").length, data });
        };
        xhr.onerror = () => reject(new Error("xhr " + url));
        xhr.send(body.toString());
      });
    }

    function produtosDe(data) {
      const cmds = data?.response || [];
      for (const cmd of cmds) {
        if (Array.isArray(cmd?.val?.produtos)) return cmd.val.produtos;
      }
      return [];
    }

    function indexar(data) {
      const mapa = {};
      const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          node.forEach(walk);
          return;
        }
        const id = node.id || node.idProduto;
        if (id && (node.estoque != null || node.estoqueAtual != null || node.precoCusto != null || node.custo != null)) {
          mapa[String(id)] = { ...(mapa[String(id)] || {}), ...node };
        }
        for (const [k, v] of Object.entries(node)) {
          if (v && typeof v === "object") walk(v);
          else if (/^\d{6,}$/.test(k) && v && typeof v === "object") {
            mapa[k] = { ...(mapa[k] || {}), ...v };
          }
        }
      };
      walk(data);
      return mapa;
    }

    const criterios = ["opc-ativo", "opc-inativo", "opc-excluido"];
    const porId = new Map();
    const resumo = [];
    for (const criterio of criterios) {
      let paginas = 0;
      let primeiroAnterior = "";
      for (let pagina = 1; pagina <= 120; pagina++) {
        const filtro = {
          criterio,
          pesquisa: "",
          pagina,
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
        const lista = await post(PROD_URL, [filtro]);
        const lote = produtosDe(lista.data);
        if (!lote.length) break;
        const primeiro = String(lote[0].id || "");
        if (primeiro && primeiro === primeiroAnterior) break;
        primeiroAnterior = primeiro;
        let extra = {};
        const ids = lote.map((p) => String(p.id));
        const estoqueReq = lote.map((p) => ({
          id: String(p.id),
          classeProduto: p.classeProduto || "",
          gerenciarEstoque: p.gerenciarEstoque || "",
          produtoVariacaoPai: p.produtoVariacaoPai || "N",
          variacoes: p.variacoes || [],
        }));
        try {
          const est = await post(ESTOQUE_URL, [estoqueReq]);
          extra = { ...extra, ...indexar(est.data) };
        } catch { /* segue sem saldo */ }
        try {
          const custo = await post(CUSTO_URL, [ids]);
          extra = { ...extra, ...indexar(custo.data) };
        } catch { /* segue sem custo */ }
        for (const p of lote) {
          const mais = extra[String(p.id)] || {};
          porId.set(String(p.id), {
            ...p,
            estoqueAtual: mais.estoqueAtual ?? mais.estoque ?? mais.saldo ?? mais.qtd ?? null,
            estoqueDisponivel: mais.estoqueDisponivel ?? mais.disponivel ?? null,
            precoCustoReal: mais.precoCusto ?? mais.custo ?? p.precoCusto ?? null,
          });
        }
        paginas = pagina;
        if (lote.length < 50) break;
      }
      resumo.push({ criterio, paginas, acumulado: porId.size });
      await window.logLinha(`produtos ${criterio} paginas=${paginas} unicos=${porId.size}`);
    }
    return { resumo, itens: [...porId.values()] };
  }, { PROD_URL, ESTOQUE_URL, CUSTO_URL });

  fs.writeFileSync(path.join(outDir, "PRODUTOS-TINY.json"), JSON.stringify({
    capturadoEm: new Date().toISOString(),
    origem: "https://erp.olist.com/produtos#list",
    resumo: produtos.resumo,
    total: produtos.itens.length,
    itens: produtos.itens,
  }));
  console.log("produtos-gravados", produtos.itens.length);

  await page.goto("https://erp.olist.com/ordem_servicos#list", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(2500);

  const ordens = await page.evaluate(async ({ OS_URL }) => {
    function post(url, args) {
      return new Promise((resolve, reject) => {
        const argsStr = JSON.stringify(args);
        const body = new URLSearchParams();
        body.set("argsLength", String(argsStr.length));
        body.set("timeInicio", String(Date.now()));
        body.set("versaoFront", "3.93.62");
        body.set("pageTime", String(Math.floor(performance.timeOrigin / 1000)));
        body.set("pageLastPing", String(Date.now()));
        body.set("location", location.href);
        body.set("curRetry", "0");
        body.set("args", argsStr);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url);
        xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
        xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
        xhr.setRequestHeader("X-Custom-Request-For", "XAJAX");
        xhr.onload = () => {
          let data = null;
          try { data = JSON.parse(xhr.responseText); } catch { data = null; }
          resolve({ status: xhr.status, bytes: (xhr.responseText || "").length, data });
        };
        xhr.onerror = () => reject(new Error("xhr os"));
        xhr.send(body.toString());
      });
    }

    function htmlDe(data) {
      const cmds = data?.response || [];
      const as = cmds.find((c) => c.cmd === "as" && c.elm === "datatable");
      return as?.val || "";
    }

    function parseRows(html) {
      const rows = [];
      const re = /<tr id='(\d+)' idContato='(\d+)' idOrdemServico='\d+' situacao='(\d+)' valor='([\d.]+)'([^>]*)>([\s\S]*?)<\/tr>/g;
      let m;
      while ((m = re.exec(html))) {
        const attrs = m[5] || "";
        const body = m[6];
        const tds = [...body.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map((td) =>
          td[2].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()
        );
        const datas = [...body.matchAll(/<td class='tline'[^>]*>([\s\S]*?)<\/td>/g)].map((td) =>
          td[1].replace(/<[^>]+>/g, "").trim()
        );
        const flag = (nome) => new RegExp(`${nome}='([^']*)'`).exec(attrs)?.[1] || "";
        rows.push({
          olistId: m[1],
          contatoOlistId: m[2],
          situacao: m[3],
          valor: m[4],
          existeDuplicatas: flag("existeDuplicatas"),
          duplicatasNaOS: flag("duplicatasNaOS"),
          existeEstoque: flag("existeEstoque"),
          existeNotaPecas: flag("existeNotaPecas"),
          existeNotaServico: flag("existeNotaServico"),
          numero: datas[0] || "",
          data: datas[1] || "",
          dataPrevista: datas[2] || "",
          dataConclusao: datas[3] || "",
          cliente: datas[4] || "",
          fantasia: datas[5] || "",
          equipamento: datas[7] || "",
          marcadores: tds[10] || "",
          integracoes: tds[11] || "",
          contasLancadas: /contas_lancadas/.test(body),
          estoqueLancado: /estoque_lancado|icon-badge estoque/.test(body),
          origemVenda: /origem_venda/.test(body),
        });
      }
      return rows;
    }

    function filtro(pagina, situacao, dataIni, dataFim) {
      return {
        pagina,
        pesquisa: "",
        criterio: dataIni ? "periodo" : "ultimos",
        dataIni,
        dataFim,
        situacao,
        tecnico: "",
        idMarcador: "0",
        idContatoPesquisa: 0,
        idCampoAdicionalPesquisa: 0,
        camposAdicionaisCheckbox: {},
        camposAdicionaisOpcoes: {},
        tipoFiltroData: dataIni ? "E" : "",
      };
    }

    const sondas = [
      ["vazio", "", "", ""],
      ["largo", "", "2000/01/01", "2026/12/31"],
      ["finalizadas", "3", "2000/01/01", "2026/12/31"],
    ];
    const sondaResumo = [];
    for (const [nome, situacao, ini, fim] of sondas) {
      const r = await post(OS_URL, [filtro(1, situacao, ini, fim)]);
      const n = parseRows(htmlDe(r.data)).length;
      sondaResumo.push({ nome, n, bytes: r.bytes });
      await window.logLinha(`os-sonda ${nome} linhas=${n} bytes=${r.bytes}`);
    }
    const melhor = sondaResumo.find((s) => s.nome === "largo" && s.n >= 50)
      || sondaResumo.find((s) => s.nome === "vazio" && s.n >= 50)
      || null;

    const porId = new Map();
    const modos = melhor
      ? [[melhor.nome === "largo" ? "" : "", melhor.nome === "largo" ? "2000/01/01" : "", melhor.nome === "largo" ? "2026/12/31" : ""]]
      : ["0", "1", "2", "3", "4", "5", "6", "7"].map((s) => [s, "2000/01/01", "2026/12/31"]);

    for (const [situacao, ini, fim] of modos) {
      for (let pagina = 1; pagina <= 40; pagina++) {
        const r = await post(OS_URL, [filtro(pagina, situacao, ini, fim)]);
        const lote = parseRows(htmlDe(r.data));
        if (!lote.length) break;
        const antes = porId.size;
        for (const row of lote) porId.set(row.olistId, row);
        await window.logLinha(`os sit=${situacao || "todas"} p=${pagina} +${lote.length} unicos=${porId.size}`);
        if (lote.length < 50 || porId.size === antes) break;
      }
    }
    return { sondaResumo, itens: [...porId.values()] };
  }, { OS_URL });

  fs.writeFileSync(path.join(outDir, "OS-TINY.json"), JSON.stringify({
    capturadoEm: new Date().toISOString(),
    origem: "https://erp.olist.com/ordem_servicos#list",
    sonda: ordens.sondaResumo,
    total: ordens.itens.length,
    itens: ordens.itens,
  }));
  console.log("os-gravadas", ordens.itens.length);
  await context.storageState({ path: statePath });
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
