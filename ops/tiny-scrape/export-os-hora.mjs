/** Busca no Tiny a hora prevista de cada OS já vinculada. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const statePath = path.join(root, "docs/tiny-fonte/storage-state.json");
const idsPath = path.join(root, "docs/tiny-fonte/ordem-servicos/OS-OLIST-IDS.json");
const outPath = path.join(root, "docs/tiny-fonte/ordem-servicos/OS-HORAS.json");

const alvos = JSON.parse(fs.readFileSync(idsPath, "utf8"));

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

function lerHora(bruto) {
  const data = JSON.parse(bruto || "{}");
  const comandos = Array.isArray(data.response) ? data.response : [];
  const valores = {};
  for (const cmd of comandos) {
    if (cmd.cmd === "as" && cmd.elm && cmd.prop === "value") {
      valores[cmd.elm] = String(cmd.val || "");
    }
  }
  return {
    numero: valores.numeroOrdemServico || "",
    hora: String(valores.horaPrevista || "").trim()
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
      const lido = lerHora(await obter(alvo.olistId));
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
  comHora: saida.filter((item) => String(item.hora || "").trim()).length,
  falhas,
  itens: saida
}, null, 2));
console.log(`gravado ${saida.length} comHora ${saida.filter((item) => String(item.hora || "").trim()).length}`);
await browser.close();
if (falhas.length) process.exit(1);
