import { renderChrome, esc, norm, loadAll, store, getParams, setParams, showError, profileUrl } from "./core.js";

renderChrome("graph");
const root = document.getElementById("graph");

const TYPES = { s: { label: "Tudós", plural: "Tudósok" }, t: { label: "Elmélet", plural: "Elméletek" }, i: { label: "Felfedezés / találmány", plural: "Felfedezések" } };

try {
  await loadAll();
  const [theories, inventions] = await Promise.all([fetch("data/theories.json").then((r) => r.json()), fetch("data/inventions.json").then((r) => r.json())]);

  /* ---------- gráf felépítése ---------- */
  const nodes = [], byKey = {}, edges = [];
  const add = (n) => { n.nb = new Set(); n.deg = 0; byKey[n.key] = n; nodes.push(n); return n; };
  store.scientists.forEach((s) => add({ key: "s:" + s.id, type: "s", id: s.id, label: s.name, fields: s.fields, color: store.fieldById[s.fields[0]]?.color || "#7aa7ff", href: profileUrl(s), sub: s.countries.join(", "), text: s.bio }));
  theories.forEach((t) => add({ key: "t:" + t.id, type: "t", id: t.id, label: t.title, fields: [t.field], color: store.fieldById[t.field]?.color || "#f5c76b", href: "theory.html?id=" + encodeURIComponent(t.id), sub: t.year, text: t.summary }));
  inventions.forEach((i) => add({ key: "i:" + i.id, type: "i", id: i.id, label: i.title, fields: [i.field], color: store.fieldById[i.field]?.color || "#fff", href: "invention.html?id=" + encodeURIComponent(i.id), sub: `${i.kind}, ${i.year}`, text: i.summary }));
  const link = (a, b) => { const A = byKey[a], B = byKey[b]; if (!A || !B || A.nb.has(B)) return; A.nb.add(B); B.nb.add(A); A.deg++; B.deg++; edges.push({ a: A, b: B }); };
  theories.forEach((t) => { (t.scientists || []).forEach((s) => link("t:" + t.id, "s:" + s)); (t.related || []).forEach((r) => link("t:" + t.id, "t:" + r)); });
  inventions.forEach((i) => { (i.scientists || []).forEach((s) => link("i:" + i.id, "s:" + s)); (i.theories || []).forEach((t) => link("i:" + i.id, "t:" + t)); });
  nodes.forEach((n) => (n.r = (n.type === "s" ? 4 : 6) + Math.sqrt(n.deg) * 1.6));

  /* ---------- felület ---------- */
  const p = getParams();
  const state = { types: { s: true, t: true, i: true }, field: p.get("field") || "", q: "", sel: null, hover: null };
  root.innerHTML = `
    <div class="graph-bar">
      <input class="input" id="gq" type="search" placeholder="Keresés a térképen…" aria-label="Keresés" autocomplete="off">
      <div class="chips" id="gTypes" role="group" aria-label="Elemtípusok"></div>
    </div>
    <div class="chips filters__chips" id="gFields" role="group" aria-label="Szakterület" style="margin-bottom:12px"></div>
    <div class="graph-wrap" id="gwrap">
      <canvas id="gc" aria-label="Kapcsolati háló tudósokról, elméletekről és felfedezésekről" role="img"></canvas>
      <div class="graph-hint" id="ghint">Húzd a hátteret a mozgatáshoz, görgess a nagyításhoz, kattints egy pontra.</div>
      <div class="graph-zoom"><button type="button" id="zin" aria-label="Nagyítás">+</button><button type="button" id="zout" aria-label="Kicsinyítés">−</button><button type="button" id="zfit" aria-label="Az egész megjelenítése">⤢</button></div>
      <aside class="graph-panel" id="gpanel" hidden></aside>
    </div>`;
  const $ = (id) => document.getElementById(id);
  $("gTypes").innerHTML = Object.entries(TYPES).map(([k, v]) => `<button class="chip g-type g-type--${k}" type="button" data-t="${k}" aria-pressed="true"><i class="g-shape g-shape--${k}"></i>${v.plural}</button>`).join("");
  const used = store.fields.filter((f) => nodes.some((n) => n.deg && n.fields.includes(f.id)));
  const renderFieldChips = () => ($("gFields").innerHTML = `<button class="chip" type="button" data-f="" aria-pressed="${!state.field}">Minden terület</button>` + used.map((f) => `<button class="chip" type="button" data-f="${f.id}" style="--c:${f.color}" aria-pressed="${state.field === f.id}">${esc(f.name)}</button>`).join(""));
  renderFieldChips();

  /* ---------- szimuláció ---------- */
  const canvas = $("gc"), ctx = canvas.getContext("2d"), wrap = $("gwrap");
  let W = 0, H = 0, dpr = 1, view = { k: 1, x: 0, y: 0 }, vis = [], visEdges = [], alpha = 1, raf = 0, dragging = null, panning = null;
  const isVis = (n) => n.deg > 0 && state.types[n.type] && (!state.field || n.fields.includes(state.field));

  function rebuild(keepPos) {
    vis = nodes.filter(isVis);
    const set = new Set(vis);
    visEdges = edges.filter((e) => set.has(e.a) && set.has(e.b));
    if (state.sel && !set.has(state.sel)) select(null);
    vis.forEach((n, i) => { if (n.x == null || !keepPos) { const a = i * 2.399963, r = 30 * Math.sqrt(i + 1); n.x = Math.cos(a) * r; n.y = Math.sin(a) * r; n.vx = n.vy = 0; } });
    alpha = 1; for (let i = 0; i < (keepPos ? 220 : 420); i++) tick(); alpha = 0; draw();
  }
  function tick() {
    const n = vis.length, A = alpha;
    for (let i = 0; i < n; i++) {
      const a = vis[i];
      for (let j = i + 1; j < n; j++) {
        const b = vis[j]; let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 > 640000) continue;
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
        const d = Math.sqrt(d2), f = (-7000 * A) / d2, fx = (dx / d) * f, fy = (dy / d) * f;
        a.vx -= fx; a.vy -= fy; b.vx += fx; b.vy += fy;
      }
    }
    for (const e of visEdges) {
      const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = ((d - 85) * 0.04 * A) / d, fx = dx * f, fy = dy * f;
      e.a.vx += fx; e.a.vy += fy; e.b.vx -= fx; e.b.vy -= fy;
    }
    for (const a of vis) { a.vx -= a.x * 0.009 * A; a.vy -= a.y * 0.009 * A; if (a === dragging) { a.vx = a.vy = 0; continue; } a.vx *= 0.82; a.vy *= 0.82; a.x += a.vx; a.y += a.vy; }
    alpha *= 0.992;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop() {
    raf = 0;
    if (alpha > 0.02 || dragging) { for (let s = 0; s < 2; s++) tick(); if (dragging) alpha = Math.max(alpha, 0.3); }
    draw();
    if (alpha > 0.02 || dragging) kick();
  }

  /* ---------- rajzolás ---------- */
  const w2s = (x, y) => [x * view.k + view.x, y * view.k + view.y];
  const hl = () => { const f = state.sel || state.hover; return f ? new Set([f, ...f.nb]) : null; };
  const matchSet = () => { const t = norm(state.q).split(/\s+/).filter(Boolean); return t.length ? new Set(vis.filter((n) => { const h = norm(n.label); return t.every((x) => h.includes(x)); })) : null; };
  function shape(n, x, y, r) {
    ctx.beginPath();
    if (n.type === "s") ctx.arc(x, y, r, 0, 6.2832);
    else if (n.type === "t") ctx.rect(x - r, y - r, 2 * r, 2 * r);
    else { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.15, y + r * 0.8); ctx.lineTo(x - r * 1.15, y + r * 0.8); ctx.closePath(); }
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const H1 = hl(), M = matchSet();
    ctx.lineWidth = 1;
    for (const e of visEdges) {
      const on = H1 && H1.has(e.a) && H1.has(e.b) && (e.a === (state.sel || state.hover) || e.b === (state.sel || state.hover));
      ctx.strokeStyle = on ? "rgba(245,199,107,0.9)" : H1 ? "rgba(140,160,210,0.07)" : "rgba(140,160,210,0.2)";
      ctx.lineWidth = on ? 1.6 : 1;
      const [x1, y1] = w2s(e.a.x, e.a.y), [x2, y2] = w2s(e.b.x, e.b.y);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    const labels = [];
    for (const n of vis) {
      const [x, y] = w2s(n.x, n.y); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      const dim = (H1 && !H1.has(n)) || (M && !M.has(n)); const r = n.r * Math.min(1.6, Math.max(0.7, view.k));
      ctx.globalAlpha = dim ? 0.18 : 1;
      shape(n, x, y, r);
      ctx.fillStyle = n.type === "t" ? "#0b1128" : n.type === "i" ? "#eaf0ff" : n.color;
      ctx.fill();
      ctx.lineWidth = n.type === "s" ? 1 : 2; ctx.strokeStyle = n.type === "s" ? "rgba(255,255,255,0.35)" : n.color; ctx.stroke();
      if (n === state.sel) { ctx.lineWidth = 2.5; ctx.strokeStyle = "#f5c76b"; shape(n, x, y, r + 4); ctx.stroke(); }
      ctx.globalAlpha = 1;
      if (!dim && (n === state.sel || n === state.hover || (H1 && H1.has(n)) || (M && M.has(n)) || (view.k > 1.5 && n.deg > 1) || n.deg >= 7 || view.k > 3)) labels.push([n, x, y, r]);
    }
    ctx.font = "600 12px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.lineJoin = "round";
    const prio = (n) => (n === state.sel ? 1e6 : n === state.hover ? 9e5 : (M && M.has(n)) ? 5e5 : 0) + n.deg;
    labels.sort((a, b) => prio(b[0]) - prio(a[0]));
    const placed = [];
    for (const [n, x, y, r] of labels) {
      const w = ctx.measureText(n.label).width, box = [x - w / 2 - 3, y - r - 20, x + w / 2 + 3, y - r - 3];
      const forced = n === state.sel || n === state.hover;
      if (!forced && placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
      placed.push(box);
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(7,11,26,0.9)"; ctx.strokeText(n.label, x, y - r - 6);
      ctx.fillStyle = n === state.sel ? "#f5c76b" : "#e8eeff"; ctx.fillText(n.label, x, y - r - 6);
    }
  }

  /* ---------- nézet ---------- */
  function resize() {
    const r = wrap.getBoundingClientRect(); W = r.width; H = r.height; dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + "px"; canvas.style.height = H + "px"; draw();
  }
  function fit() {
    if (!vis.length) return;
    const q = (arr, f) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))]; };
    const xs = vis.map((n) => n.x), ys = vis.map((n) => n.y);
    const x0 = q(xs, 0.04), x1 = q(xs, 0.96), y0 = q(ys, 0.04), y1 = q(ys, 0.96);
    const k = Math.min(W / (x1 - x0 + 80), H / (y1 - y0 + 80), 3);
    view = { k, x: W / 2 - ((x0 + x1) / 2) * k, y: H / 2 - ((y0 + y1) / 2) * k }; draw();
  }
  function zoomAt(f, cx = W / 2, cy = H / 2) {
    const k = Math.min(6, Math.max(0.2, view.k * f)), s = k / view.k;
    view = { k, x: cx - (cx - view.x) * s, y: cy - (cy - view.y) * s }; draw();
  }
  function centerOn(n) { if (view.k < 1.1) view.k = 1.1; const cx = W > 640 ? (W - 340) / 2 : W / 2, cy = W > 640 ? H / 2 : H * 0.3; view.x = cx - n.x * view.k; view.y = cy - n.y * view.k; draw(); }
  const pick = (mx, my) => {
    let best = null, bd = 1e9;
    for (const n of vis) { const [x, y] = w2s(n.x, n.y), d = Math.hypot(x - mx, y - my), r = n.r * Math.min(1.6, Math.max(0.7, view.k)) + 5; if (d < r && d < bd) { best = n; bd = d; } }
    return best;
  };

  /* ---------- infópanel ---------- */
  function select(n, center) {
    state.sel = n; const panel = $("gpanel");
    if (!n) { panel.hidden = true; setParams({ focus: "", field: state.field }); draw(); return; }
    const nb = [...n.nb].sort((a, b) => a.type.localeCompare(b.type) || a.label.localeCompare(b.label, "hu"));
    panel.hidden = false;
    panel.innerHTML = `<button class="graph-panel__x" type="button" aria-label="Bezárás">×</button>
      <span class="chip" style="--c:${n.color}">${TYPES[n.type].label}</span>
      <h3>${esc(n.label)}</h3><p class="graph-panel__sub">${esc(n.sub || "")}</p>
      <p>${esc((n.text || "").slice(0, 220))}${(n.text || "").length > 220 ? "…" : ""}</p>
      <a class="btn btn--primary" href="${n.href}">Megnyitás →</a>
      <h4>Kapcsolatai (${nb.length})</h4>
      <div class="chips">${nb.map((m) => `<button class="chip chip--muted" type="button" data-k="${esc(m.key)}">${esc(m.label)}</button>`).join("")}</div>`;
    setParams({ focus: n.key, field: state.field });
    if (center) centerOn(n); else draw();
  }

  /* ---------- események ---------- */
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const pointers = new Map(); let pinch = null, moved = 0;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, pos(e)); moved = 0;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k }; dragging = panning = null; return; }
    const [mx, my] = pos(e), n = pick(mx, my);
    if (n) { dragging = n; } else panning = { mx, my, vx: view.x, vy: view.y };
    $("ghint").style.opacity = 0;
  });
  canvas.addEventListener("pointermove", (e) => {
    const [mx, my] = pos(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [mx, my]);
    if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const k = Math.min(6, Math.max(0.2, pinch.k * d / pinch.d)); zoomAt(k / view.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
    if (dragging) { moved++; dragging.x = (mx - view.x) / view.k; dragging.y = (my - view.y) / view.k; kick(); }
    else if (panning) { moved++; view.x = panning.vx + mx - panning.mx; view.y = panning.vy + my - panning.my; draw(); }
    else { const n = pick(mx, my); if (n !== state.hover) { state.hover = n; canvas.style.cursor = n ? "pointer" : "grab"; draw(); } }
  });
  const up = (e) => {
    pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null;
    if (dragging && moved < 4) select(dragging === state.sel ? null : dragging);
    else if (!dragging && panning && moved < 4) select(null);
    dragging = panning = null;
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", () => { if (!dragging && state.hover) { state.hover = null; draw(); } });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); const [mx, my] = pos(e); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, mx, my); $("ghint").style.opacity = 0; }, { passive: false });
  $("zin").onclick = () => zoomAt(1.4); $("zout").onclick = () => zoomAt(1 / 1.4); $("zfit").onclick = fit;
  $("gpanel").addEventListener("click", (e) => {
    if (e.target.closest(".graph-panel__x")) return select(null);
    const b = e.target.closest("[data-k]"); if (b) { const n = byKey[b.dataset.k]; if (n && !vis.includes(n)) { state.types[n.type] = true; state.field = ""; syncChips(); rebuild(true); } select(n, true); }
  });
  function syncChips() { document.querySelectorAll("#gTypes [data-t]").forEach((b) => b.setAttribute("aria-pressed", String(state.types[b.dataset.t]))); renderFieldChips(); }
  $("gTypes").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (!b) return; state.types[b.dataset.t] = !state.types[b.dataset.t]; if (!Object.values(state.types).some(Boolean)) state.types[b.dataset.t] = true; syncChips(); rebuild(true); fit(); });
  $("gFields").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; state.field = b.dataset.f; renderFieldChips(); rebuild(true); fit(); });
  let qt; $("gq").addEventListener("input", (e) => { state.q = e.target.value; clearTimeout(qt); qt = setTimeout(draw, 80); });
  $("gq").addEventListener("keydown", (e) => { if (e.key === "Enter") { const m = [...(matchSet() || [])][0]; if (m) select(m, true); } });
  new ResizeObserver(() => { resize(); }).observe(wrap);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") select(null); });

  /* ---------- indulás ---------- */
  syncChips(); resize(); rebuild(false);
  fit();
  const focus = byKey[p.get("focus")];
  if (focus && vis.includes(focus)) select(focus, true);
} catch (e) { showError(root, e); }
