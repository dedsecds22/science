import { renderChrome, esc, loadAll, store, getParams, setMeta, showError, avatar, colorOf, lifespan, profileUrl } from "./core.js";
import { renderMath, mathHtml } from "./math.js";

renderChrome("theories");
const root = document.getElementById("theory");

try {
  await loadAll();
  const [theories, inventions] = await Promise.all([fetch("data/theories.json").then((r) => r.json()), fetch("data/inventions.json").then((r) => r.json())]);
  const t = theories.find((x) => x.id === getParams().get("id"));
  if (!t) {
    setMeta({ title: "Elmélet nem található – Híres Tudósok" });
    root.innerHTML = `<div class="empty" style="margin-top:60px"><strong>Ez az elmélet nem található</strong><a href="theories.html">Vissza az elméletekhez</a></div>`;
  } else {
    setMeta({ title: `${t.title} – Híres Tudósok`, description: t.summary });
    const f = store.fieldById[t.field];
    const eqs = [].concat(t.equation || []);
    const sci = (t.scientists || []).map((id) => store.bySlug[id]).filter(Boolean);
    const inv = inventions.filter((x) => (x.theories || []).includes(t.id));
    const rel = (t.related || []).map((id) => theories.find((x) => x.id === id)).filter(Boolean);
    const mini = (o) => `<li><a href="${profileUrl(o)}" style="--c:${colorOf(o)}">${avatar(o, 36)}<span>${esc(o.name)}<small>${esc(lifespan(o))}</small></span></a></li>`;
    root.innerHTML = `
      <div class="theory-hero" style="--c:${f?.color || "#7aa7ff"}">
        <p class="crumbs"><a href="theories.html">Elméletek</a>${f ? ` › <a href="theories.html?field=${f.id}">${esc(f.name)}</a>` : ""}</p>
        <h1>${esc(t.title)}</h1>
        <p class="lead">${esc(t.summary)}</p>
        <div class="chips">${f ? `<span class="chip">${esc(f.name)}</span>` : ""}<span class="chip chip--muted">${esc(t.year || "")}</span></div>
      </div>
      <div class="profile-layout" style="--c:${f?.color || "#7aa7ff"}">
        <article>
          ${eqs.length ? `<div class="eq-hero">${eqs.map((e) => mathHtml(e, true)).join("")}</div>` : ""}
          <div class="prose"><p>${esc(t.explanation)}</p></div>
          ${t.applications?.length ? `<section class="block"><h2>Hol találkozunk vele?</h2><ul class="tick-list">${t.applications.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></section>` : ""}
          ${rel.length ? `<section class="block"><h2>Kapcsolódó elméletek</h2><div class="chips">${rel.map((r) => `<a class="chip" href="theory.html?id=${encodeURIComponent(r.id)}">${esc(r.title)}</a>`).join("")}</div></section>` : ""}
          ${inv.length ? `<section class="block"><h2>Felfedezések és találmányok, amelyek erre épülnek</h2><div class="chips">${inv.map((r) => `<a class="chip chip--muted" href="invention.html?id=${encodeURIComponent(r.id)}">${esc(r.title)}</a>`).join("")}</div></section>` : ""}
        </article>
        <aside>${sci.length ? `<div class="card aside-card"><h3>Tudósok</h3><ul class="mini-list">${sci.map(mini).join("")}</ul></div>` : ""}</aside>
      </div>`;
    renderMath(root);
  }
} catch (e) { showError(root, e); }
