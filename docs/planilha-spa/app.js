const money = (v) => {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return "—";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

const qty = (v) => {
  if (v === null || v === undefined || v === "") return "—";
  return Number(v).toLocaleString("pt-BR");
};

const day = (v) => {
  if (!v) return "—";
  const d = String(v).slice(0, 10);
  const [y, m, dd] = d.split("-");
  if (!y || !m || !dd) return v;
  return `${dd}/${m}/${y}`;
};

async function loadJson(name) {
  const r = await fetch(`./data/${name}?t=${Date.now()}`);
  if (!r.ok) throw new Error(`Falha ao ler ${name}`);
  return r.json();
}

function setTabs() {
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`panel-${btn.dataset.tab}`).classList.add("active");
    });
  });
}

function renderKpis(meta) {
  const box = document.getElementById("kpis");
  const items = [
    ["Copa", meta.copa_venda],
    ["Resumo", meta.copa_resumo],
    ["Cartões", meta.cartoes],
    ["Fluxo", meta.fluxo],
    ["Faturamento", meta.faturamento],
  ];
  box.innerHTML = items
    .map(([k, v]) => `<div class="kpi"><strong>${v ?? 0}</strong> ${k}</div>`)
    .join("");
  document.getElementById("metaLine").textContent =
    `${meta.arquivo || "Planilha Anual.xlsx"} · import #${meta.import_id ?? "—"}`;
}

function renderCopa(rows) {
  const rev = [...new Set(rows.map((r) => r.revendedor).filter(Boolean))].sort();
  const sel = document.getElementById("revFilter");
  sel.innerHTML =
    `<option value="">Todos os revendedores</option>` +
    rev.map((r) => `<option value="${r}">${r}</option>`).join("");

  const paint = () => {
    const q = document.getElementById("qCopa").value.trim().toLowerCase();
    const rf = sel.value;
    const filtered = rows.filter((r) => {
      if (rf && r.revendedor !== rf) return false;
      if (!q) return true;
      return `${r.revendedor} ${r.cod_panini || ""} ${r.descricao}`.toLowerCase().includes(q);
    });
    document.getElementById("tbCopa").innerHTML = filtered
      .map(
        (r) => `<tr>
        <td>${r.revendedor}</td>
        <td>${day(r.data_faturamento)}</td>
        <td>${r.cod_panini || "—"}</td>
        <td>${r.descricao}</td>
        <td class="num">${qty(r.qtde)}</td>
        <td class="num">${money(r.preco_un)}</td>
        <td class="num">${money(r.preco_venda)}</td>
        <td class="num">${money(r.total_custo)}</td>
        <td class="num">${money(r.total_vendido)}</td>
      </tr>`
      )
      .join("");
  };
  document.getElementById("qCopa").addEventListener("input", paint);
  sel.addEventListener("change", paint);
  paint();
}

function renderCartoes(rows) {
  document.getElementById("tbCartoes").innerHTML = rows
    .map((r) => {
      const uso = Number(r.limite_em_uso || 0);
      return `<tr>
        <td>${r.conta}${r.codigo_extra ? ` <span class="muted">(${r.codigo_extra})</span>` : ""}</td>
        <td class="num">${money(r.limite)}</td>
        <td class="num">${money(r.limite_disponivel)}</td>
        <td class="num ${uso > 0 ? "neg" : ""}">${money(r.limite_em_uso)}</td>
        <td class="num">${money(r.proxima_fatura)}</td>
        <td class="num">${money(r.fatura_futura)}</td>
        <td>${day(r.data_vencimento)}</td>
      </tr>`;
    })
    .join("");
}

function renderFluxo(rows) {
  const comps = [...new Set(rows.map((r) => r.competencia).filter(Boolean))];
  const sel = document.getElementById("compFilter");
  sel.innerHTML =
    `<option value="">Todas competências</option>` +
    comps.map((c) => `<option value="${c}">${c}</option>`).join("");

  const paint = () => {
    const q = document.getElementById("qFluxo").value.trim().toLowerCase();
    const cf = sel.value;
    const filtered = rows.filter((r) => {
      if (cf && r.competencia !== cf) return false;
      if (!q) return true;
      return `${r.descricao} ${r.semana || ""}`.toLowerCase().includes(q);
    });
    document.getElementById("tbFluxo").innerHTML = filtered
      .map(
        (r) => `<tr>
        <td>${r.competencia}</td>
        <td>${r.semana || "—"}</td>
        <td>${r.descricao}</td>
        <td>${day(r.dia)}</td>
        <td class="num">${money(r.valor)}</td>
      </tr>`
      )
      .join("");
  };
  document.getElementById("qFluxo").addEventListener("input", paint);
  sel.addEventListener("change", paint);
  paint();
}

function propBar(pctAl, pctSa) {
  const a = pctAl == null ? 0 : Number(pctAl);
  const s = pctSa == null ? 0 : Number(pctSa);
  if (!a && !s) return `<span class="muted">—</span>`;
  return `<div>
    <div class="prop" title="Água Limpa ${a}% · Santo Agostinho ${s}%">
      <span class="al" style="width:${a}%"></span>
      <span class="sa" style="width:${s}%"></span>
    </div>
    <div class="prop-legend">
      <span><i class="al"></i>AL ${a}%</span>
      <span><i class="sa"></i>SA ${s}%</span>
    </div>
  </div>`;
}

function trendBadge(t, pct) {
  if (!t) return `<span class="muted">—</span>`;
  const arrow = t === "alta" ? "▲" : t === "baixa" ? "▼" : "●";
  const label = pct == null ? t : `${arrow} ${pct}%`;
  return `<span class="trend ${t}">${label}</span>`;
}

function renderFat(mensal, comparativo) {
  const maxTotal = Math.max(...comparativo.map((c) => Number(c.total) || 0), 1);
  const totals = comparativo.map((c) => Number(c.total) || 0);

  document.getElementById("tbFatComp").innerHTML = comparativo
    .map((c, idx) => {
      const al = c.lojas?.["Água Limpa"] ?? 0;
      const sa = c.lojas?.["Santo Agostinho"] ?? 0;
      const bars = totals
        .map((t, i) => {
          const h = Math.max(2, Math.round((t / maxTotal) * 34));
          return `<div class="bar${i === idx ? "" : " dim"}" style="height:${h}px" title="${comparativo[i].ano}: ${money(t)}"></div>`;
        })
        .join("");
      return `<tr>
        <td><strong>${c.ano}</strong></td>
        <td class="num">${money(al)}</td>
        <td class="num">${money(sa)}</td>
        <td class="num"><strong>${money(c.total)}</strong></td>
        <td>${propBar(c.pct_agua_limpa, c.pct_santo_agostinho)}</td>
        <td class="num">${c.total_ano_anterior == null ? "—" : money(c.total_ano_anterior)}</td>
        <td>${trendBadge(c.tendencia, c.variacao_pct)}</td>
        <td><div class="bars">${bars}</div></td>
      </tr>`;
    })
    .join("");

  const anos = [...new Set(mensal.map((r) => r.ano))].sort();
  const sel = document.getElementById("anoFilter");
  sel.innerHTML =
    `<option value="">Todos os anos</option>` +
    anos.map((a) => `<option value="${a}">${a}</option>`).join("");

  const paint = () => {
    const a = sel.value;
    const filtered = mensal.filter((r) => !a || String(r.ano) === String(a));
    document.getElementById("tbFat").innerHTML = filtered
      .map(
        (r) => `<tr>
        <td>${r.ano}</td>
        <td>${r.mes}</td>
        <td class="num">${money(r.agua_limpa)}</td>
        <td class="num">${money(r.santo_agostinho)}</td>
        <td class="num"><strong>${money(r.total_lojas)}</strong></td>
        <td>${propBar(r.pct_agua_limpa, r.pct_santo_agostinho)}</td>
      </tr>`
      )
      .join("");
  };
  sel.addEventListener("change", paint);
  // default: último ano com as duas lojas
  const comDuas = [...anos].reverse().find((y) =>
    mensal.some((r) => r.ano === y && Number(r.santo_agostinho) > 0)
  );
  if (comDuas) sel.value = String(comDuas);
  paint();
}

async function boot() {
  setTabs();
  const metaEl = document.getElementById("metaLine");
  try {
    metaEl.textContent = "Carregando dados…";
    const [meta, copa, cartoes, fluxo, fatMensal, fatComp] = await Promise.all([
      loadJson("meta.json"),
      loadJson("copa_venda.json"),
      loadJson("cartoes.json"),
      loadJson("fluxo.json"),
      loadJson("faturamento_mensal.json"),
      loadJson("faturamento_comparativo.json"),
    ]);
    renderKpis(meta);
    renderCopa(copa);
    renderCartoes(cartoes);
    renderFluxo(fluxo);
    renderFat(fatMensal, fatComp);
  } catch (e) {
    metaEl.textContent =
      "Rode docs/planilha-spa/ingest.py e sirva esta pasta (python -m http.server). " + e.message;
    console.error(e);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => boot());
} else {
  boot();
}
