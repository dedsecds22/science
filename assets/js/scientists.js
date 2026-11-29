import { loadAll, store, renderChrome, esc, norm, startYear, getParams, setParams, sciCard, showError } from "./core.js";

renderChrome("scientists");

const ERAS = [
  { id: "", label: "Minden korszak" },
  { id: "e1", label: "1500 előtt", test: (y) => y < 1500 },
  { id: "e2", label: "16–17. század", test: (y) => y >= 1500 && y < 1700 },
  { id: "e3", label: "18. század", test: (y) => y >= 1700 && y < 1800 },
  { id: "e4", label: "19. század", test: (y) => y >= 1800 && y < 1900 },
  { id: "e5", label: "20. század és később", test: (y) => y >= 1900 }
];
const SORTS = {
  relevance: ["Relevancia", null],
  surname: ["Vezetéknév (A–Z)", (a, b) => a.sortName.localeCompare(b.sortName, "hu")],
  first: ["Keresztnév (A–Z)", (a, b) => a.name.localeCompare(b.name, "hu")],
  oldest: ["Születés: régebbi elöl", (a, b) => (startYear(a) ?? 0) - (startYear(b) ?? 0)],
  newest: ["Születés: újabb elöl", (a, b) => (startYear(b) ?? 0) - (startYear(a) ?? 0)],
  field: ["Szakterület", (a, b) => a.fields[0].localeCompare(b.fields[0]) || a.sortName.localeCompare(b.sortName, "hu")]
};

const el = (id) => document.getElementById(id);
const results = el("results");

try {
  await loadAll();
  const { scientists, fields } = store;
  const p = getParams();
  const state = { q: p.get("q") || "", field: p.get("field") || "", country: p.get("country") || "", era: p.get("era") || "", sort: p.get("sort") || "", view: p.get("view") || "grid" };

  // Országok gyakoriság szerint
  const cc = {};
  scientists.forEach((s) => s.countries.forEach((c) => (cc[c] = (cc[c] || 0) + 1)));
  const countries = Object.entries(cc).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "hu"));
  el("country").innerHTML = `<option value="">Minden ország</option>` + countries.map(([c, n]) => `<option value="${esc(c)}">${esc(c)} (${n})</option>`).join("");
  el("era").innerHTML = ERAS.map((e) => `<option value="${e.id}">${e.label}</option>`).join("");
  el("sort").innerHTML = Object.entries(SORTS).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join("");

  el("q").value = state.q;
  el("country").value = state.country;
  el("era").value = state.era;

  const tokens = () => norm(state.q).split(/\s+/).filter(Boolean);
  const matches = (s, skipField) => {
    if (!skipField && state.field && !s.fields.includes(state.field)) return false;
    if (state.country && !s.countries.includes(state.country)) return false;
    if (state.era) { const y = startYear(s); const e = ERAS.find((x) => x.id === state.era); if (y == null || !e.test(y)) return false; }
    return tokens().every((t) => s._hay.includes(t));
  };
  const score = (s) => { let n = 0; for (const t of tokens()) { if (s._name.startsWith(t)) n += 6; else if (s._name.includes(t)) n += 4; if (s.fields.some((f) => norm(store.fieldById[f].name).includes(t))) n += 1; } return n; };
  const effSort = () => state.sort || (state.q ? "relevance" : "surname");

  function render() {
    // szakterület-gombok a többi szűrő szerinti darabszámmal
    const base = scientists.filter((s) => matches(s, true));
    el("fieldChips").innerHTML =
      `<button class="chip" type="button" data-f="" aria-pressed="${!state.field}">Mind <span class="n">${base.length}</span></button>` +
      fields.map((f) => `<button class="chip" type="button" data-f="${f.id}" style="--c:${f.color}" aria-pressed="${state.field === f.id}">${esc(f.name)} <span class="n">${base.filter((s) => s.fields.includes(f.id)).length}</span></button>`).join("");

    let list = scientists.filter((s) => matches(s));
    const sk = effSort();
    if (sk === "relevance") list.sort((a, b) => score(b) - score(a) || a.sortName.localeCompare(b.sortName, "hu"));
    else list.sort(SORTS[sk][1]);

    el("sort").value = sk;
    el("count").textContent = `${list.length} találat a(z) ${scientists.length} tudósból`;
    const filtered = state.q || state.field || state.country || state.era;
    el("reset").hidden = !filtered;
    results.className = "sci-grid" + (state.view === "list" ? " sci-grid--list" : "");
    document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === state.view)));
    results.innerHTML = list.length ? list.map(sciCard).join("")
      : `<div class="empty" style="grid-column:1/-1"><strong>Nincs találat</strong>Próbálj meg másik kifejezést, vagy töröld a szűrőket.</div>`;
    setParams({ q: state.q, field: state.field, country: state.country, era: state.era, sort: state.sort, view: state.view === "grid" ? "" : state.view });
  }

  let t;
  el("q").addEventListener("input", (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(render, 120); });
  el("country").addEventListener("change", (e) => { state.country = e.target.value; render(); });
  el("era").addEventListener("change", (e) => { state.era = e.target.value; render(); });
  el("sort").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  el("fieldChips").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) { state.field = b.dataset.f; render(); } });
  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => { state.view = b.dataset.view; render(); }));
  el("reset").addEventListener("click", () => { Object.assign(state, { q: "", field: "", country: "", era: "", sort: "" }); el("q").value = ""; el("country").value = ""; el("era").value = ""; render(); });
  render();
} catch (e) { showError(results, e); }
