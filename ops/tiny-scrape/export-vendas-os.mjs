/** Baixa as vendas de origem das OS que ainda não estão no ERP local. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const osPath = path.join(root, "docs/tiny-fonte/OS-TINY.json");
const outPath = path.join(root, "docs/tiny-fonte/VENDAS-OS-FALTANDO.json");
const ids = process.argv.slice(2);
if (!ids.length) {
  console.error("informe os ids");
  process.exit(2);
}

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-blink-features=AutomationControlled"],
});
const context = await browser.newContext({
  locale: "pt-BR",
  viewport: { width: 1400, height: 900 },
  storageState: statePath,
});
const page = await context.newPage();
await page.goto("https://erp.olist.com/vendas#list", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
if (/login|accounts/i.test(page.url())) {
  console.log("sessao-expirada");
  process.exit(3);
}

const vendas = await page.evaluate(async (ids) => {
  function obter(id) {
    const argsStr = JSON.stringify([String(id), "N", null]);
    const body = new URLSearchParams();
    body.set("argsLength", String(argsStr.length));
    body.set("timeInicio", String(Date.now()));
    body.set("versaoFront", "3.93.62");
    body.set("pageTime", String(Math.floor(Date.now() / 1000)));
    body.set("pageLastPing", "0");
    body.set("location", "https://erp.olist.com/vendas#edit/" + id);
    body.set("curRetry", "0");
    body.set("args", argsStr);
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/services/vendas.server/1/obterVenda");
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

  const saida = [];
  for (const id of ids) {
    const data = await obter(id);
    const campos = {};
    for (const cmd of data?.response || []) {
      if (cmd.cmd === "as" && cmd.prop === "value" && cmd.elm) campos[cmd.elm] = cmd.val;
      if (cmd.cmd === "as" && cmd.elm === "detVenda") campos.detVenda = String(cmd.val || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    }
    saida.push({
      olistId: campos.id || id,
      numero: campos.numeroPedido || "",
      cliente: campos.contato || "",
      contatoOlistId: campos.idContato || "",
      data: campos.data || "",
      situacao: campos.situacao || "",
      valor: campos.totalVenda || campos.totalProdutos || "",
      vendedor: campos.nomeVendedor || "",
      natureza: campos.natureza || "",
      cidade: campos.cidade_contato_rapido || "",
      uf: campos.uf_contato_rapido || "",
      documento: campos.cnpj || "",
      fantasia: "",
      condicao: campos.pag_condicao || campos.condicao || "",
      dataFaturamento: campos.dataFaturamento || "",
      detalhe: campos.detVenda || "",
      ok: Boolean(campos.numeroPedido),
    });
  }
  return saida;
}, ids);

fs.writeFileSync(outPath, JSON.stringify({ capturadoEm: new Date().toISOString(), total: vendas.length, itens: vendas }, null, 2));
console.log("vendas", vendas.length, "ok", vendas.filter((v) => v.ok).length);
console.log(vendas.map((v) => `${v.olistId}->${v.numero}:${v.situacao}:${v.valor}`).join(" | "));
await context.storageState({ path: statePath });
await browser.close();
