import { renderChrome, esc, loadAll, store, getParams, setMeta, showError, avatar, colorOf, lifespan, profileUrl } from "./core.js";

renderChrome("inventions");
const root = document.getElementById("invention");

try {
  await loadAll();
  const [items, theories] = await Promise.all([fetch("data/inventions.json").then((r) => r.json()), fetch("data/theories.json").then((r) => r.json())]);
  const i = items.find((x) => x.id === getParams().get("id"));
  if (!i) {
    setMeta({ title: "Bejegyzés nem található – Híres Tudósok" });
    root.innerHTML = `<div class="empty" style="margin-top:60px"><strong>Ez a bejegyzés nem található</strong><a href="inventions.html">Vissza a felfedezésekhez</a></div>`;
  } else {
    setMeta({ title: `${i.title} – Híres Tudósok`, description: i.summary });
    const f = store.fieldById[i.field];
    const c = f?.color || "#7aa7ff";
    const sci = (i.scientists || []).map((id) => store.bySlug[id]).filter(Boolean);
    const th = (i.theories || []).map((id) => theories.find((x) => x.id === id)).filter(Boolean);
    const same = items.filter((x) => x.id !== i.id && (x.scientists || []).some((s) => (i.scientists || []).includes(s))).slice(0, 6);
    const mini = (o) => `<li><a href="${profileUrl(o)}" style="--c:${colorOf(o)}">${avatar(o, 36)}<span>${esc(o.name)}<small>${esc(lifespan(o))}</small></span></a></li>`;
    root.innerHTML = `
      <div class="theory-hero" style="--c:${c}">
        <p class="crumbs"><a href="inventions.html">Felfedezések</a>${f ? ` › <a href="inventions.html?field=${f.id}">${esc(f.name)}</a>` : ""}</p>
        <h1>${esc(i.title)}</h1><p class="lead">${esc(i.summary)}</p>
        <div class="chips"><span class="chip">${esc(i.kind)}</span>${f ? `<span class="chip chip--muted">${esc(f.name)}</span>` : ""}<span class="chip chip--muted">${esc(i.year)}</span></div>
      </div>
      <div class="profile-layout" style="--c:${c}">
        <article>
          <div class="prose"><p>${esc(i.story)}</p></div>
          ${i.today?.length ? `<section class="block"><h2>Mit köszönhetünk neki ma?</h2><ul class="tick-list">${i.today.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></section>` : ""}
          ${th.length ? `<section class="block"><h2>Mögötte álló elméletek</h2><div class="chips">${th.map((t) => `<a class="chip" href="theory.html?id=${encodeURIComponent(t.id)}">${esc(t.title)}</a>`).join("")}</div></section>` : ""}
          ${same.length ? `<section class="block"><h2>Ugyanazoktól a tudósoktól</h2><div class="chips">${same.map((t) => `<a class="chip chip--muted" href="invention.html?id=${encodeURIComponent(t.id)}">${esc(t.title)}</a>`).join("")}</div></section>` : ""}
        </article>
        <aside>${sci.length ? `<div class="card aside-card"><h3>Tudósok</h3><ul class="mini-list">${sci.map(mini).join("")}</ul></div>` : ""}</aside>
      </div>`;
  }
} catch (e) { showError(root, e); }
