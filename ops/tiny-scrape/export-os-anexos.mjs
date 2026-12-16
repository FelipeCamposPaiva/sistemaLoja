/** Baixa os anexos das OS no Tiny e grava a lista local. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const idsPath = path.join(root, "docs/tiny-fonte/ordem-servicos/OS-OLIST-IDS.json");
const outDir = path.join(root, "frontend/public/os-anexos");
const outPath = path.join(root, "docs/tiny-fonte/ordem-servicos/OS-ANEXOS.json");
const alvos = JSON.parse(fs.readFileSync(idsPath, "utf8"));

fs.mkdirSync(outDir, { recursive: true });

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
await page.waitForTimeout(1500);
if (await page.locator('input[type="password"]').count()) {
  console.log("sessao-expirada");
  await browser.close();
  process.exit(2);
}

function anexosDe(bruto) {
  const data = JSON.parse(bruto || "{}");
  for (const cmd of data.response || []) {
    if (cmd.cmd === "jc" && cmd.fn === "ordemServicoAnexos.setAnexos") {
      const lista = Array.isArray(cmd.args?.[0]) ? cmd.args[0] : [];
      return lista.filter((item) => item && !item.excluido);
    }
  }
  return [];
}

function numeroDe(bruto) {
  const data = JSON.parse(bruto || "{}");
  for (const cmd of data.response || []) {
    if (cmd.cmd === "as" && cmd.elm === "numeroOrdemServico" && cmd.prop === "value") {
      return String(cmd.val || "");
    }
  }
  return "";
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

function nomeSeguro(nome) {
  return String(nome || "anexo").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").slice(0, 120);
}

async function baixar(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`http ${res.status}`);
  return {
    tipo: res.headers.get("content-type") || "",
    buf: Buffer.from(await res.arrayBuffer())
  };
}

const saida = [];
const falhas = [];
let arquivos = 0;
let bytes = 0;
for (let i = 0; i < alvos.length; i += 1) {
  const alvo = alvos[i];
  try {
    const bruto = await obter(alvo.olistId);
    const numero = numeroDe(bruto);
    if (numero && String(numero) !== String(alvo.numero)) throw new Error(`numero ${numero}`);
    const anexos = [];
    for (const item of anexosDe(bruto)) {
      const thumb = String(item.src || "");
      const full = thumb.replace("/min_", "/");
      let baixado;
      try {
        baixado = await baixar(full || thumb);
      } catch {
        baixado = await baixar(thumb);
      }
      const pasta = path.join(outDir, String(alvo.numero));
      fs.mkdirSync(pasta, { recursive: true });
      const arquivo = `${item.idAnexo}-${nomeSeguro(item.nome)}`;
      fs.writeFileSync(path.join(pasta, arquivo), baixado.buf);
      anexos.push({
        nome: item.nome,
        tipo: item.tipoAnexo || "",
        dataUrl: `/os-anexos/${alvo.numero}/${arquivo}`,
        bytes: baixado.buf.length
      });
      arquivos += 1;
      bytes += baixado.buf.length;
    }
    saida.push({ numero: alvo.numero, olistId: alvo.olistId, anexos });
  } catch (erro) {
    falhas.push({ numero: alvo.numero, motivo: String(erro.message || erro).slice(0, 140) });
  }
  if ((i + 1) % 40 === 0 || i + 1 === alvos.length) {
    console.log(`lidas ${i + 1}/${alvos.length} anexos ${arquivos} falhas ${falhas.length}`);
  }
}

fs.writeFileSync(outPath, JSON.stringify({
  capturadoEm: new Date().toISOString(),
  total: saida.length,
  comAnexo: saida.filter((item) => item.anexos.length).length,
  arquivos,
  bytes,
  falhas,
  itens: saida
}, null, 2));
console.log(`gravado ${saida.length} comAnexo ${saida.filter((item) => item.anexos.length).length} arquivos ${arquivos} bytes ${bytes}`);
await browser.close();
if (falhas.length) process.exit(1);
