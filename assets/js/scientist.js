import { loadAll, store, renderChrome, esc, avatar, colorOf, fieldChips, lifespan, formatDate, ageAtDeath, currentAge, startYear, endYear, profileUrl, getParams, setMeta, showError, parseDate } from "./core.js";

renderChrome("scientists");
const root = document.getElementById("profile");

try {
  await loadAll();
  const id = getParams().get("id");
  const s = store.bySlug[id] || store.legacy[id];
  if (!s) {
    setMeta({ title: "Tudós nem található – Híres Tudósok" });
    root.innerHTML = `<div class="empty" style="margin-top:60px"><strong>Ez a tudós nem található</strong><a href="scientists.html">Vissza a tudósok listájához</a></div>`;
  } else {
    if (id !== s.id) history.replaceState(null, "", profileUrl(s));
    setMeta({ title: `${s.name} – Híres Tudósok`, description: s.bio.slice(0, 160) });

    // Kapcsolódó elméletek (ha a későbbi „Elméletek” fül adata már létezik)
    let theories = [];
    try { const r = await fetch("data/theories.json"); if (r.ok) theories = (await r.json()).filter((t) => (t.scientists || []).includes(s.id)); } catch {}

    let inventions = [];
    try { const r = await fetch("data/inventions.json"); if (r.ok) inventions = (await r.json()).filter((t) => (t.scientists || []).includes(s.id)); } catch {}

    const all = store.scientists;
    const sy = startYear(s), ey = endYear(s) ?? new Date().getFullYear();
    const contemporaries = all.filter((o) => o !== s && o.fields[0] === s.fields[0] && startYear(o) != null && sy != null && startYear(o) <= ey && (endYear(o) ?? 9999) >= sy)
      .sort((a, b) => Math.abs(startYear(a) - sy) - Math.abs(startYear(b) - sy)).slice(0, 5);
    const related = all.filter((o) => o !== s && o.fields.some((f) => s.fields.includes(f)) && !contemporaries.includes(o))
      .sort((a, b) => Math.abs((startYear(a) ?? 0) - (sy ?? 0)) - Math.abs((startYear(b) ?? 0) - (sy ?? 0))).slice(0, 4);
    const sorted = [...all].sort((a, b) => a.sortName.localeCompare(b.sortName, "hu"));
    const i = sorted.indexOf(s), prev = sorted[(i - 1 + sorted.length) % sorted.length], next = sorted[(i + 1) % sorted.length];

    const age = ageAtDeath(s), living = currentAge(s);
    const mini = (o) => `<li><a href="${profileUrl(o)}" style="--c:${colorOf(o)}">${avatar(o, 36)}<span>${esc(o.name)}<small>${esc(lifespan(o))}</small></span></a></li>`;
    const fieldNames = s.fields.map((f) => store.fieldById[f]?.name).filter(Boolean);
    const wiki = `https://hu.wikipedia.org/w/index.php?search=${encodeURIComponent(s.name)}`;

    root.innerHTML = `
    <div class="profile-hero" style="--c:${colorOf(s)}">
      ${avatar(s, 168)}
      <div>
        <p class="crumbs"><a href="scientists.html">Tudósok</a> › <a href="scientists.html?field=${s.fields[0]}">${esc(fieldNames[0] || "")}</a></p>
        <h1>${esc(s.name)}</h1>
        <p class="lifespan">${esc(lifespan(s))} · ${esc(s.countries.join(", "))}</p>
        <div class="chips" style="margin-top:12px">${fieldChips(s, 4)}${(s.specialties || []).slice(0, 4).map((x) => `<span class="chip chip--muted">${esc(x)}</span>`).join("")}</div>
      </div>
    </div>
    <div class="profile-layout" style="--c:${colorOf(s)}">
      <article>
        <div class="prose"><p>${esc(s.bio)}</p></div>
        ${s.discoveries?.length ? `<section class="block"><h2>Főbb eredmények</h2><ul class="tick-list">${s.discoveries.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></section>` : ""}
        ${s.works?.length ? `<section class="block"><h2>Jelentős művek</h2><ul class="works-list">${s.works.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></section>` : ""}
        ${theories.length ? `<section class="block"><h2>Kapcsolódó elméletek</h2><div class="chips">${theories.map((t) => `<a class="chip" href="theory.html?id=${encodeURIComponent(t.id)}">${esc(t.title)}</a>`).join("")}</div></section>` : ""}
        ${inventions.length ? `<section class="block"><h2>Felfedezések és találmányok</h2><div class="chips">${inventions.map((t) => `<a class="chip" href="invention.html?id=${encodeURIComponent(t.id)}">${esc(t.title)}</a>`).join("")}</div></section>` : ""}
        <nav class="pager" aria-label="Szomszédos tudósok">
          <a class="card" href="${profileUrl(prev)}"><small>← Előző (ABC)</small>${esc(prev.name)}</a>
          <a class="card next" href="${profileUrl(next)}"><small>Következő (ABC) →</small>${esc(next.name)}</a>
        </nav>
      </article>
      <aside>
        <div class="card aside-card"><h3>Adatok</h3><dl class="facts">
          ${s.born ? `<div><dt>Született</dt><dd>${esc(formatDate(s.born, s.approx))}</dd></div>` : s.period ? `<div><dt>Időszak</dt><dd>${esc(s.period)}</dd></div>` : ""}
          ${s.died ? `<div><dt>Elhunyt</dt><dd>${esc(formatDate(s.died, s.approx))}${age != null ? ` (${age} évesen)` : ""}</dd></div>` : living != null ? `<div><dt>Életkor</dt><dd>${living} év (él)</dd></div>` : ""}
          <div><dt>Ország</dt><dd>${esc(s.countries.join(", "))}</dd></div>
          <div><dt>Szakterület</dt><dd>${esc(fieldNames.join(", "))}</dd></div>
        </dl><p style="margin-top:16px"><a class="btn btn--sm" href="${wiki}" target="_blank" rel="noopener">Tudj meg többet (Wikipédia)</a></p></div>
        ${contemporaries.length ? `<div class="card aside-card"><h3>Kortársak a területen</h3><ul class="mini-list">${contemporaries.map(mini).join("")}</ul></div>` : ""}
        ${related.length ? `<div class="card aside-card"><h3>Hasonló terület</h3><ul class="mini-list">${related.map(mini).join("")}</ul></div>` : ""}
      </aside>
    </div>`;
  }
} catch (e) { showError(root, e); }
