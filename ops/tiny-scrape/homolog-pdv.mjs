import { chromium } from "playwright";

const b = await chromium.launch({ headless: true, channel: "msedge" });
const page = await b.newPage();
const log = [];
const shot = async (name) => {
  const p = `C:/Projetos/ERP-TemDeTudo/docs/tiny-fonte/capturas/homolog-${name}.png`;
  await page.screenshot({ path: p, fullPage: true }).catch(() => {});
  log.push(`shot=${name}`);
};
page.on("pageerror", (e) => log.push("pageerror:" + e.message));
page.on("console", (m) => {
  if (m.type() === "error") log.push("console:" + m.text().slice(0, 160));
});

await page.goto("http://127.0.0.1:8088/login", { waitUntil: "networkidle", timeout: 60000 });
await shot("01-login");
await page.locator("input.input-login").first().fill("admin");
await page.locator("input.input-login").nth(1).fill("123456");
await page.getByRole("button", { name: /Entrar/i }).click();
await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);
log.push("afterLogin=" + page.url());
await shot("02-pos-login");

await page.goto("http://127.0.0.1:8088/pdv", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(2000);
const pdvText = await page.locator("body").innerText();
log.push("pdvHasAbrir=" + /abrir caixa|Abrir caixa|caixa/i.test(pdvText));
log.push("pdvUrl=" + page.url());
await shot("03-pdv");

const abrir = page.getByRole("button", { name: /abrir caixa/i }).first();
if (await abrir.count()) {
  await abrir.click().catch(() => {});
  await page.waitForTimeout(1000);
  log.push("clickedAbrirCaixa");
} else {
  const alt = page.locator("button.pdv-abrir, .pdv-abrir").first();
  if (await alt.count()) {
    await alt.click().catch(() => {});
    log.push("clickedPdvAbrir");
  } else {
    log.push("noAbrirButton textHead=" + pdvText.slice(0, 220).replace(/\n/g, " | "));
  }
}
await shot("04-pdv-caixa");
const pdv2 = await page.locator("body").innerText();
log.push("pdvCaixaAberto=" + /Caixa aberto|caixa aberto/i.test(pdv2));

await page.goto("http://127.0.0.1:8088/financeiro", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(2500);
const fin = await page.locator("body").innerText();
log.push("finUrl=" + page.url());
log.push("finHasTitulo=" + /Caixa do dia|Caixa/i.test(fin));
log.push("finHasSaldo=" + /Saldo|Entradas|Saídas/i.test(fin));
log.push("finHasHomolog=" + /Homolog PDV Apache/i.test(fin));
log.push("finNotStub=" + !/Módulo genérico|Incluir item|lista local/i.test(fin));
await shot("05-caixa-dia");

const mime = await page.evaluate(async () => {
  const scripts = [...document.querySelectorAll("script[src]")].map((s) => s.src);
  const js = scripts.find((s) => s.includes("/assets/index-"));
  if (!js) return { js: null };
  const r = await fetch(js);
  return { js, ct: r.headers.get("content-type"), ok: r.ok, status: r.status };
});
log.push("mime=" + JSON.stringify(mime));

console.log(JSON.stringify({ ok: true, log }, null, 2));
await b.close();
