/** Busca no Tiny vendedor, técnico, desconto, comissão e pagamento de cada OS. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const idsPath = path.join(root, "docs/tiny-fonte/ordem-servicos/OS-OLIST-IDS.json");
const outPath = path.join(root, "docs/tiny-fonte/ordem-servicos/OS-RESTANTE.json");
const alvos = JSON.parse(fs.readFileSync(idsPath, "utf8"));

const CAMPOS = [
  "numeroOrdemServico",
  "idContato",
  "vendedor",
  "tecnico",
  "desconto",
  "alqComissao",
  "vlrComissao",
  "dataConclusao",
  "pag_formaPagamento",
  "pag_condicao",
  "pag_categoria",
  "pag_meioBoleto",
  "pag_idMeioPagamento",
  "pag_bandeira",
  "pag_vencimentoPix",
  "pag_numeroParcelasLinkPagamento"
];

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-blink-features=AutomationControlled"]
});
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1280, height: 800 },
  storageState: statePath
});
const page = await context.newPage();
await page.goto("https://erp.olist.com/ordem_servicos#list", {
  waitUntil: "domcontentloaded",
  timeout: 120000
});
await page.waitForTimeout(2000);
if (await page.locator('input[type="password"]').count()) {
  console.log("sessao-expirada");
  await browser.close();
  process.exit(2);
}

function ler(bruto) {
  const data = JSON.parse(bruto || "{}");
  const valores = {};
  for (const cmd of data.response || []) {
    if (cmd.cmd === "as" && cmd.elm && cmd.prop === "value" && CAMPOS.includes(cmd.elm)) {
      valores[cmd.elm] = String(cmd.val ?? "");
    }
  }
  return {
    numero: valores.numeroOrdemServico || "",
    contatoOlistId: valores.idContato || "",
    vendedor: String(valores.vendedor || "").trim(),
    tecnico: String(valores.tecnico || "").trim(),
    desconto: String(valores.desconto || "").trim(),
    comissaoPct: String(valores.alqComissao || "").trim(),
    valorComissao: String(valores.vlrComissao || "").trim(),
    dataConclusao: String(valores.dataConclusao || "").trim(),
    formaId: String(valores.pag_formaPagamento || "").trim(),
    condicao: String(valores.pag_condicao || "").trim(),
    categoriaId: String(valores.pag_categoria || "").trim(),
    meio: String(valores.pag_meioBoleto || "").trim(),
    meioId: String(valores.pag_idMeioPagamento || "").trim(),
    bandeira: String(valores.pag_bandeira || "").trim(),
    vencimento: String(valores.pag_vencimentoPix || "").trim(),
    parcelasCartao: String(valores.pag_numeroParcelasLinkPagamento || "").trim()
  };
}

async function obter(olistId) {
  return page.evaluate(async (id) => {
    const argsStr = JSON.stringify([String(id), "N"]);
    const body = new URLSearchParams();
    body.set("argsLength", String(argsStr.length));
    body.set("timeInicio", String(Date.now()));
    body.set("versaoFront", "3.93.62");
    body.set("pageTime", String(Math.floor(Date.now() / 1000)));
    body.set("pageLastPing", "0");
    body.set("location", location.href);
    body.set("curRetry", "0");
    body.set("args", argsStr);
    const res = await fetch("/services/ordem.servicos.server/1/obterOrdemServico", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        "X-Custom-Request-For": "XAJAX"
      },
      body
    });
    return res.text();
  }, olistId);
}

const saida = [];
const falhas = [];
for (let i = 0; i < alvos.length; i += 1) {
  const alvo = alvos[i];
  let ok = false;
  for (let tentativa = 0; tentativa < 2 && !ok; tentativa += 1) {
    try {
      const lido = ler(await obter(alvo.olistId));
      if (lido.numero && String(lido.numero) !== String(alvo.numero)) {
        throw new Error(`numero ${lido.numero}`);
      }
      saida.push({ ...alvo, ...lido });
      ok = true;
    } catch (erro) {
      if (tentativa === 1) {
        falhas.push({ numero: alvo.numero, olistId: alvo.olistId, motivo: String(erro.message || erro).slice(0, 120) });
      } else {
        await page.waitForTimeout(400);
      }
    }
  }
  if ((i + 1) % 40 === 0 || i + 1 === alvos.length) {
    console.log(`lidas ${i + 1}/${alvos.length} falhas ${falhas.length}`);
  }
}

fs.writeFileSync(outPath, JSON.stringify({
  capturadoEm: new Date().toISOString(),
  total: saida.length,
  comVendedor: saida.filter((item) => item.vendedor).length,
  comForma: saida.filter((item) => item.formaId && item.formaId !== "0").length,
  comTecnico: saida.filter((item) => item.tecnico).length,
  falhas,
  itens: saida
}, null, 2));
console.log(`gravado ${saida.length} vendedor ${saida.filter((item) => item.vendedor).length} forma ${saida.filter((item) => item.formaId && item.formaId !== "0").length} tecnico ${saida.filter((item) => item.tecnico).length}`);
await browser.close();
if (falhas.length) process.exit(1);
