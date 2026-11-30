// Közös segédfüggvények és az oldalkeret (fejléc/lábléc). Minden oldal ezt importálja.

export const SITE = {
  name: "Híres Tudósok",
  repo: "https://github.com/dedsecds22/science"
};

// A főmenü. Új fül hozzáadásához elég ide felvenni egy sort (és létrehozni az oldalt).
// A `soon: true` jelölés „Hamarosan” címkét tesz a menüpont mellé.
export const NAV = [
  { id: "home", href: "index.html", label: "Főoldal" },
  { id: "scientists", href: "scientists.html", label: "Tudósok" },
  { id: "timeline", href: "timeline.html", label: "Idővonal" },
  { id: "theories", href: "theories.html", label: "Elméletek" },
  { id: "inventions", href: "inventions.html", label: "Felfedezések" },
  { id: "graph", href: "graph.html", label: "Kapcsolatok" },
  { id: "library", href: "pdf.html", label: "Ismeretterjesztés" }
];

/* ---------- Szöveg ---------- */
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Ékezet- és kisbetű-független összehasonlításhoz (pl. „Erdos” megtalálja az „Erdős”-t)
export const norm = (s) =>
  String(s ?? "").toLowerCase().replace(/ø/g, "o").replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ---------- Dátumok ---------- */
const MONTHS = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];

// „1879-03-14”, „1879”, „-0287” → { y, m, d }
export function parseDate(iso) {
  if (iso == null) return null;
  const m = /^(-?\d{1,4})(?:-(\d{2})-(\d{2}))?$/.exec(iso);
  return m ? { y: +m[1], m: m[2] ? +m[2] : null, d: m[3] ? +m[3] : null } : null;
}
const yr = (y) => (y < 0 ? `i. e. ${-y}` : String(y));

export function formatDate(iso, approx = false) {
  const p = parseDate(iso);
  if (!p) return "";
  const pre = approx ? "kb. " : "";
  return p.m ? `${p.y}. ${MONTHS[p.m - 1]} ${p.d}.` : pre + yr(p.y);
}

export function lifespan(s) {
  const b = parseDate(s.born), d = parseDate(s.died);
  if (!b) return s.period || "";
  const pre = s.approx ? "kb. " : "";
  if (!d) return `${pre}${yr(b.y)}–`;
  if (b.y < 0 && d.y < 0) return `${pre}i. e. ${-b.y}–${-d.y}`;
  return `${pre}${yr(b.y)}–${yr(d.y)}`;
}

export const startYear = (s) => parseDate(s.born)?.y ?? s.sortYear ?? null;
export const endYear = (s) => parseDate(s.died)?.y ?? null;
export const isLiving = (s) => !s.died && !!s.born;

export function ageAtDeath(s) {
  const b = parseDate(s.born), d = parseDate(s.died);
  if (!b || !d || s.approx) return null;
  let age = d.y - b.y;
  if (b.m && d.m && (d.m < b.m || (d.m === b.m && d.d < b.d))) age--;
  return age;
}

export function currentAge(s) {
  const b = parseDate(s.born);
  if (!b || s.died) return null;
  const now = new Date();
  let age = now.getFullYear() - b.y;
  if (b.m && (now.getMonth() + 1 < b.m || (now.getMonth() + 1 === b.m && now.getDate() < b.d))) age--;
  return age;
}

/* ---------- Adatok ---------- */
let dataPromise;
export const store = { scientists: [], fields: [], fieldById: {}, bySlug: {}, legacy: {} };

export function loadAll() {
  dataPromise ||= (async () => {
    const [scientists, fields] = await Promise.all([
      fetch("data/scientists.json").then((r) => { if (!r.ok) throw new Error("scientists.json: " + r.status); return r.json(); }),
      fetch("data/fields.json").then((r) => { if (!r.ok) throw new Error("fields.json: " + r.status); return r.json(); })
    ]);
    store.scientists = scientists;
    store.fields = fields;
    store.fieldById = Object.fromEntries(fields.map((f) => [f.id, f]));
    for (const s of scientists) {
      store.bySlug[s.id] = s;
      if (s.legacyId) store.legacy[s.legacyId] = s;
      s._hay = norm([s.name, ...(s.aliases || []), ...(s.specialties || []), ...s.countries,
        ...s.fields.map((f) => store.fieldById[f]?.name || f), s.bio, ...(s.discoveries || []), ...(s.works || [])].join(" | "));
      s._name = norm([s.name, ...(s.aliases || [])].join(" | "));
    }
    return store;
  })();
  return dataPromise;
}

// Valamennyi lekérés ugyanazt a hibakezelést használja
export function showError(el, err) {
  console.error(err);
  el.innerHTML = `<div class="empty"><strong>Az adatok betöltése nem sikerült</strong>
    Ha az oldalt a saját gépeden nyitod meg, indíts egy helyi szervert (pl. <code>python3 -m http.server</code>),
    mert a böngészők a fájlból megnyitott oldalakon letiltják az adatfájlok betöltését.</div>`;
}

export const primaryField = (s) => store.fieldById[s.fields[0]];
export const colorOf = (s) => primaryField(s)?.color || "#7aa7ff";

export function fieldChips(s, limit = 3) {
  return s.fields.slice(0, limit).map((id) => {
    const f = store.fieldById[id];
    return f ? `<span class="chip" style="--c:${f.color}">${esc(f.name)}</span>` : "";
  }).join("");
}

export function initials(name) {
  const words = name.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  const first = words[0]?.[0] || "?";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export function avatar(s, size) {
  const style = `--c:${colorOf(s)}${size ? `;width:${size}px;height:${size}px;font-size:${Math.round(size * 0.34)}px` : ""}`;
  const ini = esc(initials(s.name));
  if (s.image) {
    return `<span class="avatar" style="${style}" data-initials="${ini}"><img src="${esc(s.image)}" alt="" loading="lazy" decoding="async" width="150" height="150"></span>`;
  }
  return `<span class="avatar avatar--initials" style="${style}" aria-hidden="true">${ini}</span>`;
}

// Hiányzó vagy hibás kép esetén monogram jelenik meg
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img instanceof HTMLImageElement && img.parentElement?.classList.contains("avatar")) {
    const box = img.parentElement;
    box.classList.add("avatar--initials");
    box.textContent = box.dataset.initials || "?";
  }
}, true);

export const profileUrl = (s) => `scientist.html?id=${encodeURIComponent(s.id)}`;

/* ---------- URL-paraméterek ---------- */
export const getParams = () => new URLSearchParams(location.search);
export function setParams(obj) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) if (v) p.set(k, v);
  const qs = p.toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
}

/* ---------- Oldalkeret ---------- */
const LOGO = `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7aa7ff"/><stop offset="1" stop-color="#b79cff"/></linearGradient></defs>
<g fill="none" stroke="url(#lg)" stroke-width="2.4"><ellipse cx="24" cy="24" rx="20" ry="8"/><ellipse cx="24" cy="24" rx="20" ry="8" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="20" ry="8" transform="rotate(120 24 24)"/></g><circle cx="24" cy="24" r="3.6" fill="#f5c76b"/></svg>`;
const SEARCH_ICON = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>`;

export function renderChrome(active) {
  const nav = NAV.map((n) =>
    `<a href="${n.href}"${n.id === active ? ' aria-current="page"' : ""}>${esc(n.label)}${n.soon ? '<span class="soon">hamarosan</span>' : ""}</a>`).join("");
  document.getElementById("site-header").outerHTML = `
  <header class="site-header" id="siteHeader" data-open="false">
    <div class="container site-header__inner">
      <a class="brand" href="index.html">${LOGO}<span>${esc(SITE.name)}</span></a>
      <nav class="nav" id="nav" aria-label="Fő navigáció">${nav}</nav>
      <form class="header-search" role="search" action="scientists.html">
        ${SEARCH_ICON}
        <input type="search" name="q" placeholder="Tudós keresése…  ( / )" aria-label="Tudós keresése" autocomplete="off">
      </form>
      <button class="nav-toggle" type="button" aria-label="Menü megnyitása" aria-expanded="false" aria-controls="nav">
        <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 5h14M3 10h14M3 15h14"/></svg>
      </button>
    </div>
  </header>`;
  document.getElementById("site-footer").outerHTML = `
  <footer class="site-footer">
    <div class="container site-footer__inner">
      <div><div class="brand" style="margin-bottom:10px">${LOGO}<span>${esc(SITE.name)}</span></div>
        <p>Nyílt, ingyenes tudósgyűjtemény azoknak, akik szeretik a tudományt és a mögötte álló embereket.</p></div>
      <div><h4>Oldalak</h4><ul>${NAV.map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join("")}</ul></div>
      <div><h4>Projekt</h4><ul>
        <li><a href="${SITE.repo}" rel="noopener">Forráskód a GitHubon</a></li>
        <li><a href="${SITE.repo}/issues" rel="noopener">Hiba vagy javaslat jelzése</a></li></ul></div>
      <p class="legal">A leírások rövid, tájékoztató jellegű összefoglalók; a részletekért érdemes további forrásokat is megnézni.
      Az életrajzi adatok esetenként közelítő értékek (kb.).</p>
    </div>
  </footer>`;

  const header = document.getElementById("siteHeader");
  const toggle = header.querySelector(".nav-toggle");
  toggle.addEventListener("click", () => {
    const open = header.dataset.open !== "true";
    header.dataset.open = String(open);
    toggle.setAttribute("aria-expanded", String(open));
  });

  // „/” billentyű: ugrás a kereső mezőre
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    const target = document.getElementById("q") || header.querySelector(".header-search input");
    if (target && target.offsetParent !== null) { e.preventDefault(); target.focus(); target.select?.(); }
  });
}

/* ---------- Kártya ---------- */
export function sciCard(s) {
  const countries = s.countries.join(", ");
  return `<a class="card sci-card" href="${profileUrl(s)}" style="--c:${colorOf(s)}">
    ${avatar(s)}
    <div class="sci-card__body">
      <h3>${esc(s.name)}</h3>
      <p class="meta">${esc(lifespan(s))} · ${esc(countries)}</p>
      <p class="bio">${esc(s.bio)}</p>
      <div class="chips">${fieldChips(s)}</div>
    </div></a>`;
}

export function setMeta({ title, description }) {
  if (title) document.title = title;
  if (description) {
    let m = document.querySelector('meta[name="description"]');
    if (!m) { m = document.createElement("meta"); m.name = "description"; document.head.appendChild(m); }
    m.content = description;
  }
}
