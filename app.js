const sources = { city: "Prefeitura", a: "Sistema interno A", b: "Sistema interno B" };
const state = { result: null, filter: "all", query: "", page: 0, selected: null };
const pageSize = 6;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const setText = (selector, value) => { $(selector).textContent = value; };
const number = new Intl.NumberFormat("pt-BR");
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" });
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatDate = (iso) => date.format(new Date(iso));
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}-icon"/></svg>`;
const pad = (value) => String(value).padStart(2, "0");
const badge = (count) => count
  ? '<span class="status active">Localizada</span>'
  : '<span class="status inactive">Não localizada</span>';

function selectInvoice(row) {
  state.selected = row.id;
  setText("#detail-title", `NFS-e ${row.number}`);
  setText("#detail-date", `Cancelada em ${formatDate(row.date)}`);
  setText("#detail-value", `Valor: ${currency.format(row.amount / 100)}`);
  for (const [key, count] of [["a", row.matchA], ["b", row.matchB]]) {
    const target = $(`#detail-${key}`);
    target.classList.toggle("inactive-detail", !count);
    target.innerHTML = count
      ? '<span class="status-mark" aria-hidden="true">!</span>Localizada'
      : '<span class="status-mark" aria-hidden="true">–</span>Não localizada';
  }
  const duplicate = Math.max(row.cityCount, row.matchA, row.matchB) > 1;
  setText("#detail-note", duplicate
    ? "Chave repetida em pelo menos uma base. Confirme o vínculo antes de agir."
    : "Cruzamento por número + valor. No sistema B, só registros em classificação.");
  for (const element of $$(".invoice-row")) {
    const active = Number(element.dataset.id) === row.id;
    element.classList.toggle("selected", active);
    element.querySelector("button").setAttribute("aria-pressed", String(active));
  }
}

const matches = {
  all: (row) => row.group !== "none",
  both: (row) => row.group === "both",
  single: (row) => row.group === "a" || row.group === "b",
  none: (row) => row.group === "none",
};

function renderTable() {
  const filtered = state.result.rows.filter(
    (row) => matches[state.filter](row) && row.number.includes(state.query),
  );
  const maxPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  state.page = Math.min(state.page, maxPage);
  const start = state.page * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  // The parser constrains identifiers and dates before they reach these templates.
  $("#invoice-rows").innerHTML = visible.length
    ? visible.map((row) => `<tr class="invoice-row" data-id="${row.id}">
        <td class="invoice-id">${row.number}</td>
        <td class="invoice-date">${formatDate(row.date)}</td>
        <td><span class="status cancelled">Cancelada</span></td>
        <td>${badge(row.matchA)}</td><td>${badge(row.matchB)}</td>
        <td><button class="row-action" aria-label="Ver comparação da NFS-e ${row.number}">${icon("chevron")}</button></td>
      </tr>`).join("")
    : '<tr class="empty-row"><td colspan="6">Nenhuma NFS-e para este filtro ou busca.</td></tr>';
  $(".invoice-detail").hidden = !visible.length;
  if (visible.length) selectInvoice(visible.find((row) => row.id === state.selected) || visible[0]);
  setText(".count-badge", number.format(filtered.length));
  setText("#result-count", filtered.length
    ? `${pad(start + 1)}–${pad(start + visible.length)} de ${number.format(filtered.length)} registros`
    : "0 registros");
  setText("#page-number", `${pad(state.page + 1)} / ${pad(maxPage + 1)}`);
  $("#prev-page").disabled = state.page === 0;
  $("#next-page").disabled = state.page === maxPage;
  for (const button of $$(".filter")) {
    const active = button.dataset.filter === state.filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function load(bases, sample) {
  const result = Radar.reconcile(bases);
  state.result = result;
  const { rows, totals, eligibleB } = result;
  const active = rows.length - totals.none;
  Object.assign(state, {
    filter: active ? "all" : "none",
    page: 0,
    query: "",
    selected: null,
  });
  $("#search").value = "";
  $("#setup").hidden = true;
  $(".results-grid").hidden = false;
  setText("#run-status", "CRUZAMENTO CONCLUÍDO");
  setText("#run-meta", "3 bases comparadas");
  setText("#mode-label", sample ? "DADOS FICTÍCIOS" : "ARQUIVOS LOCAIS");
  setText("#period-range", rows.length
    ? `${formatDate(rows.at(-1).date)} – ${formatDate(rows[0].date)}`
    : "SEM CANCELAMENTOS");

  for (const button of $$("[data-source]")) {
    const key = button.dataset.source;
    button.querySelector(".source-count > span").textContent = number.format(bases[key].length);
    button.querySelector(".source-file").textContent = key === "b"
      ? `${number.format(eligibleB)} em classificação`
      : sample ? "CSV de exemplo" : "CSV local";
    button.querySelector(".source-check").hidden = false;
  }
  setText("#radar-total", number.format(rows.length));
  setText(".radar-number", number.format(active));
  setText("#radar-base", `de ${number.format(rows.length)} canceladas`);
  setText("#radar-alert", number.format(active));
  setText("#radar-clear", number.format(totals.none));
  $(".radar-visual").setAttribute("aria-label", `${rows.length} canceladas: ${active} com sinal ativo, ${totals.none} não localizadas.`);
  const activeShare = rows.length ? 100 * active / rows.length : 0;
  const clearShare = rows.length ? 100 - activeShare : 0;
  $(".ring-alert").setAttribute("stroke-dasharray", `${activeShare} 100`);
  $(".ring-clear").setAttribute("stroke-dasharray", `${clearShare} 100`);
  $(".ring-clear").setAttribute("stroke-dashoffset", -activeShare);
  $(".ring-alert").toggleAttribute("hidden", !activeShare);
  $(".ring-clear").toggleAttribute("hidden", !clearShare);
  const highest = Math.max(totals.both, totals.a, totals.b, 1);
  for (const group of $$("[data-group]")) {
    const total = totals[group.dataset.group];
    group.querySelector("b").textContent = pad(total);
    group.querySelector("i").style.width = `${100 * total / highest}%`;
  }
  const filterCounts = { all: active, both: totals.both, single: totals.a + totals.b, none: totals.none };
  for (const button of $$(".filter")) {
    button.querySelector("span").textContent = number.format(filterCounts[button.dataset.filter]);
  }
  renderTable();
}

$("#invoice-rows").addEventListener("click", (event) => {
  const tr = event.target.closest("tr[data-id]");
  if (tr) selectInvoice(state.result.rows.find((row) => row.id === Number(tr.dataset.id)));
});
for (const button of $$(".filter")) {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    state.page = 0;
    renderTable();
  });
}
$("#search").addEventListener("input", (event) => {
  state.query = event.target.value.replace(/\s+/g, "").toUpperCase();
  state.page = 0;
  renderTable();
});
$("#prev-page").addEventListener("click", () => { state.page--; renderTable(); });
$("#next-page").addEventListener("click", () => { state.page++; renderTable(); });
$("#crosscheck").addEventListener("click", () => {
  for (const key of Object.keys(sources)) $(`#file-${key}`).value = "";
  load(Object.fromEntries(Object.entries(amostra).map(([key, csv]) => [key, Radar.parse(csv, key)])), true);
});

const dialog = $("#source-dialog");
function showSources(key) {
  setText("#import-error", "");
  dialog.showModal();
  $(`#file-${key || "city"}`).focus();
}
for (const button of $$("[data-source]")) {
  button.addEventListener("click", () => showSources(button.dataset.source));
}
$("#sources-shortcut").addEventListener("click", () => showSources());
$("#close-dialog").addEventListener("click", () => dialog.close());
$("#run-import").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  setText("#import-error", "");
  try {
    const bases = {};
    for (const [key, label] of Object.entries(sources)) {
      const file = $(`#file-${key}`).files[0];
      try {
        if (!file) throw new Error("Selecione o CSV.");
        if (!/\.csv$/i.test(file.name)) throw new Error("Use um arquivo .csv.");
        if (file.size > 5_000_000) throw new Error("O arquivo ultrapassa 5 MB.");
        let csv;
        try {
          csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
        } catch {
          throw new Error("Não foi possível ler um CSV em UTF-8.");
        }
        bases[key] = Radar.parse(csv, key);
      } catch (error) {
        throw new Error(`${label}: ${error.message}`);
      }
    }
    load(bases, false);
    dialog.close();
  } catch (error) {
    setText("#import-error", error.message);
  } finally {
    button.disabled = false;
  }
});
