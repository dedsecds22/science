import { renderChrome, esc, norm, loadAll, store, getParams, setParams, showError } from "./core.js";

renderChrome("inventions");
const root = document.getElementById("inventions");
const KINDS = [["", "Mind"], ["felfedezés", "Felfedezések"], ["találmány", "Találmányok"]];

try {
  await loadAll();
  const items = (await (await fetch("data/inventions.json")).json()).sort((a, b) => (a.sortYear ?? 0) - (b.sortYear ?? 0));
  const p = getParams();
  const state = { q: p.get("q") || "", field: p.get("field") || "", kind: p.get("kind") || "" };
  items.forEach((i) => (i._hay = norm([i.title, i.summary, i.story, i.year, ...(i.today || []), ...(i.scientists || []).map((id) => store.bySlug[id]?.name || "")].join(" "))));
  const fieldsUsed = store.fields.filter((f) => items.some((i) => i.field === f.id));

  root.innerHTML = `
    <div class="filters filters--inline"><div class="filters__row"><input class="input" id="q" type="search" placeholder="Keresés felfedezés vagy tudós szerint…" aria-label="Keresés" autocomplete="off"></div>
    <div class="chips filters__chips" id="kindChips" role="group" aria-label="Típus"></div>
    <div class="chips filters__chips" id="fieldChips" role="group" aria-label="Szakterület"></div>
    <div class="filters__meta"><span id="count" aria-live="polite"></span></div></div>
    <div class="theory-grid" id="grid"></div>`;
  const $ = (id) => document.getElementById(id);
  $("q").value = state.q;

  function render() {
    const toks = norm(state.q).split(/\s+/).filter(Boolean);
    const base = items.filter((i) => toks.every((k) => i._hay.includes(k)));
    const byKind = base.filter((i) => !state.kind || i.kind === state.kind);
    $("kindChips").innerHTML = KINDS.map(([k, l]) => `<button class="chip" type="button" data-k="${k}" aria-pressed="${state.kind === k}">${l} <span class="n">${base.filter((i) => !k || i.kind === k).length}</span></button>`).join("");
    $("fieldChips").innerHTML = `<button class="chip" type="button" data-f="" aria-pressed="${!state.field}">Minden terület</button>` +
      fieldsUsed.map((f) => `<button class="chip" type="button" data-f="${f.id}" style="--c:${f.color}" aria-pressed="${state.field === f.id}">${esc(f.name)} <span class="n">${byKind.filter((i) => i.field === f.id).length}</span></button>`).join("");
    const list = byKind.filter((i) => !state.field || i.field === state.field);
    $("count").textContent = `${list.length} bejegyzés a(z) ${items.length} közül`;
    $("grid").innerHTML = list.length ? list.map((i) => {
      const f = store.fieldById[i.field];
      const sci = (i.scientists || []).map((id) => store.bySlug[id]).filter(Boolean).slice(0, 3);
      return `<a class="card theory invention" href="invention.html?id=${encodeURIComponent(i.id)}" style="--c:${f?.color || "#7aa7ff"}">
        <div class="chips"><span class="chip">${esc(i.kind)}</span><span class="chip chip--muted">${esc(i.year || "")}</span></div>
        <h3>${esc(i.title)}</h3><p>${esc(i.summary || "")}</p>
        <small class="theory__by">${sci.map((s) => esc(s.name)).join(" · ")}</small></a>`;
    }).join("") : `<div class="empty" style="grid-column:1/-1"><strong>Nincs találat</strong>Próbálj másik kifejezést.</div>`;
    setParams({ q: state.q, field: state.field, kind: state.kind });
  }
  let t;
  $("q").addEventListener("input", (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(render, 120); });
  $("kindChips").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) { state.kind = b.dataset.k; render(); } });
  $("fieldChips").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) { state.field = b.dataset.f; render(); } });
  render();
} catch (e) { showError(root, e); }
