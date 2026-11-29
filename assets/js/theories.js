import { renderChrome, esc, norm, loadAll, store, getParams, setParams, showError } from "./core.js";
import { renderMath, mathHtml } from "./math.js";

renderChrome("theories");
const root = document.getElementById("theories");

try {
  await loadAll();
  const theories = await (await fetch("data/theories.json")).json();
  const sortedByYear = [...theories].sort((a, b) => (a.sortYear ?? 0) - (b.sortYear ?? 0));
  const fieldsUsed = store.fields.filter((f) => theories.some((t) => t.field === f.id));
  const p = getParams();
  const state = { q: p.get("q") || "", field: p.get("field") || "" };
  const hay = (t) => norm([t.title, t.summary, t.explanation, t.year, ...(t.applications || []), ...(t.scientists || []).map((id) => store.bySlug[id]?.name || "")].join(" "));
  theories.forEach((t) => (t._hay = hay(t)));

  root.innerHTML = `
    <div class="filters filters--inline"><div class="filters__row"><input class="input" id="q" type="search" placeholder="Keresés elmélet, tudós vagy téma szerint…" aria-label="Keresés" autocomplete="off"></div>
    <div class="chips filters__chips" id="fieldChips" role="group" aria-label="Szakterület"></div>
    <div class="filters__meta"><span id="count" aria-live="polite"></span></div></div>
    <div class="theory-grid" id="grid"></div>`;
  const $ = (id) => document.getElementById(id);
  $("q").value = state.q;

  function render() {
    const toks = norm(state.q).split(/\s+/).filter(Boolean);
    const base = sortedByYear.filter((t) => toks.every((k) => t._hay.includes(k)));
    $("fieldChips").innerHTML = `<button class="chip" type="button" data-f="" aria-pressed="${!state.field}">Mind <span class="n">${base.length}</span></button>` +
      fieldsUsed.map((f) => `<button class="chip" type="button" data-f="${f.id}" style="--c:${f.color}" aria-pressed="${state.field === f.id}">${esc(f.name)} <span class="n">${base.filter((t) => t.field === f.id).length}</span></button>`).join("");
    const list = base.filter((t) => !state.field || t.field === state.field);
    $("count").textContent = `${list.length} elmélet a(z) ${theories.length} közül`;
    $("grid").innerHTML = list.length ? list.map((t) => {
      const f = store.fieldById[t.field];
      const eq = [].concat(t.equation || []);
      const sci = (t.scientists || []).map((id) => store.bySlug[id]).filter(Boolean).slice(0, 3);
      return `<a class="card theory" href="theory.html?id=${encodeURIComponent(t.id)}" style="--c:${f?.color || "#7aa7ff"}">
        <div class="chips">${f ? `<span class="chip">${esc(f.name)}</span>` : ""}<span class="chip chip--muted">${esc(t.year || "")}</span></div>
        <h3>${esc(t.title)}</h3>
        ${eq.length ? `<div class="eq-box">${mathHtml(eq[0], true)}</div>` : ""}
        <p>${esc(t.summary || "")}</p>
        <small class="theory__by">${sci.map((s) => esc(s.name)).join(" · ")}</small></a>`;
    }).join("") : `<div class="empty" style="grid-column:1/-1"><strong>Nincs találat</strong>Próbálj másik kifejezést.</div>`;
    setParams({ q: state.q, field: state.field });
    renderMath($("grid"));
  }
  let t;
  $("q").addEventListener("input", (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(render, 120); });
  $("fieldChips").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) { state.field = b.dataset.f; render(); } });
  render();
} catch (e) { showError(root, e); }
