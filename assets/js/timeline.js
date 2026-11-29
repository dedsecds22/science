import { loadAll, store, renderChrome, esc, norm, startYear, endYear, lifespan, colorOf, profileUrl, showError } from "./core.js";

renderChrome("timeline");
const box = document.getElementById("tl");
const NOW = new Date().getFullYear();

// Szakaszos skála: az ókor tömörebb, így a sűrű 1500 utáni időszak is olvasható marad
const RANGES = {
  all: { label: "Teljes időszak", stops: [[-500, 0], [1400, 0.1], [1700, 0.32], [NOW + 5, 1]], ticks: [0, 1000, 1500, 1600, 1700, 1800, 1900, 2000] },
  early: { label: "1500–1800", stops: [[1500, 0], [1850, 1]], ticks: [1500, 1550, 1600, 1650, 1700, 1750, 1800] },
  late: { label: "1800–napjaink", stops: [[1780, 0], [NOW + 5, 1]], ticks: [1800, 1850, 1900, 1950, 2000] }
};
const scaleOf = (stops) => (y) => {
  if (y <= stops[0][0]) return 0;
  for (let i = 1; i < stops.length; i++) {
    if (y <= stops[i][0]) { const [y0, p0] = stops[i - 1], [y1, p1] = stops[i]; return p0 + ((y - y0) / (y1 - y0)) * (p1 - p0); }
  }
  return 1;
};
const tickLabel = (y) => (y < 0 ? `i. e. ${-y}` : String(y));

try {
  await loadAll();
  const state = { range: "all", fields: new Set(), q: "" };
  const range = document.getElementById("tlRange"), ff = document.getElementById("tlFields"), q = document.getElementById("tlq");

  range.innerHTML = Object.entries(RANGES).map(([k, r]) => `<button class="chip" type="button" data-r="${k}">${r.label}</button>`).join("");
  ff.innerHTML = store.fields.map((f) => `<button class="chip" type="button" data-f="${f.id}" style="--c:${f.color}" aria-pressed="false">${esc(f.name)}</button>`).join("");

  function render() {
    const R = RANGES[state.range], sc = scaleOf(R.stops);
    const lo = R.stops[0][0], hi = R.stops[R.stops.length - 1][0];
    const tokens = norm(q.value).split(/\s+/).filter(Boolean);
    const rows = store.scientists.filter((s) => {
      const b = startYear(s); if (b == null) return false;
      const e = endYear(s) ?? NOW, bEnd = s.sortYear != null && s.born == null ? b + 15 : e;
      if (bEnd < lo || b > hi) return false;
      if (state.fields.size && !s.fields.some((f) => state.fields.has(f))) return false;
      return tokens.every((t) => s._name.includes(t));
    }).sort((a, b) => startYear(a) - startYear(b));

    range.querySelectorAll("[data-r]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.r === state.range)));
    ff.querySelectorAll("[data-f]").forEach((b) => b.setAttribute("aria-pressed", String(state.fields.has(b.dataset.f))));

    const pct = (v) => (v * 100).toFixed(2) + "%";
    box.innerHTML = `
      <div class="tl-axis"><div></div><div class="ticks">${R.ticks.map((y) => `<span class="tick" style="left:${pct(sc(y))}">${tickLabel(y)}</span>`).join("")}</div></div>
      <div class="tl-grid">${R.ticks.map((y) => `<i style="left:${pct(sc(y))}"></i>`).join("")}<i class="now" style="left:${pct(sc(NOW))}" title="Ma"></i></div>
      ${rows.map((s) => {
        const b = startYear(s), e = s.born == null ? b + 15 : (endYear(s) ?? NOW);
        const left = sc(Math.max(b - (s.born == null ? 15 : 0), lo)), right = sc(Math.min(e, hi));
        return `<a class="tl-row" href="${profileUrl(s)}" title="${esc(s.name)} · ${esc(lifespan(s))}">
          <span class="tl-name">${esc(s.name)}</span>
          <span class="tl-track"><span class="tl-bar" style="--c:${colorOf(s)};left:${pct(left)};width:${pct(Math.max(right - left, 0.004))}"></span></span></a>`;
      }).join("")}`;
    document.getElementById("tlNote").textContent = `${rows.length} tudós látható. A sáv hossza az élettartamot mutatja; az aranyszínű vonal a mai nap.`;
  }

  range.addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (b) { state.range = b.dataset.r; render(); } });
  ff.addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; const f = b.dataset.f; state.fields.has(f) ? state.fields.delete(f) : state.fields.add(f); render(); });
  q.addEventListener("input", render);
  render();
} catch (e) { showError(box, e); }
