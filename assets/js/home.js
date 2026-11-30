import { loadAll, store, renderChrome, esc, avatar, colorOf, lifespan, profileUrl, parseDate, startYear, showError, fieldChips } from "./core.js";

renderChrome("home");

// Egyszerű, napról napra változó „kiválasztás”: ugyanaz a tudós egész nap
function pickDaily(list) {
  const d = new Date();
  const seed = d.getFullYear() * 400 + (d.getMonth() + 1) * 31 + d.getDate();
  return list[(seed * 2654435761 >>> 0) % list.length];
}

try {
  const { scientists, fields } = await loadAll();

  // Statisztika
  const countries = new Set(scientists.flatMap((s) => s.countries));
  const minYear = Math.min(...scientists.map((s) => startYear(s)).filter((y) => y != null));
  const span = Math.round((new Date().getFullYear() - minYear) / 100) * 100;
  document.getElementById("stats").innerHTML = [
    [scientists.length, "tudós"], [fields.length, "szakterület"], [countries.size, "ország és régió"], [`${span.toLocaleString("hu-HU")}+`, "év tudománytörténete"]
  ].map(([n, l]) => `<div class="stat"><b>${typeof n === "number" ? n : esc(n)}</b><span>${l}</span></div>`).join("");

  // Gyors belépők
  const sample = ["Einstein", "Riemann", "Erdős", "Marie Curie", "Turing"];
  document.getElementById("quick").innerHTML += " " + sample.map((q) => `<a href="scientists.html?q=${encodeURIComponent(q)}">${esc(q)}</a>`).join("");

  // A nap tudósa + ezen a napon
  const feat = pickDaily(scientists);
  const now = new Date(), mm = now.getMonth() + 1, dd = now.getDate();
  const events = [];
  for (const s of scientists) {
    for (const [kind, iso] of [["született", s.born], ["elhunyt", s.died]]) {
      const p = parseDate(iso);
      if (p && p.m === mm && p.d === dd) events.push({ y: p.y, kind, s });
    }
  }
  events.sort((a, b) => a.y - b.y);
  const monthName = now.toLocaleDateString("hu-HU", { month: "long", day: "numeric" });
  document.getElementById("spotlight").innerHTML = `
    <a class="feature" href="${profileUrl(feat)}" style="--c:${colorOf(feat)}">
      ${avatar(feat, 132)}
      <div><span class="eyebrow">A nap tudósa</span>
        <h3>${esc(feat.name)}</h3><p class="years">${esc(lifespan(feat))} · ${esc(feat.countries.join(", "))}</p>
        <p class="bio">${esc(feat.bio)}</p><div class="chips" style="margin-top:12px">${fieldChips(feat)}</div></div>
    </a>
    <div class="card today"><h3>Ezen a napon</h3><p class="date">${esc(monthName)}</p>
      ${events.length ? `<ul>${events.slice(0, 6).map((e) => `<li><span class="y">${e.y}</span><span><a href="${profileUrl(e.s)}">${esc(e.s.name)}</a> <span class="kind">${e.kind}</span></span></li>`).join("")}</ul>`
        : `<p class="none">Ma nincs ismert évforduló a gyűjteményben. Nézd meg inkább a <a href="timeline.html">idővonalat</a>!</p>`}
    </div>`;

  // Szakterületek
  document.getElementById("fields").innerHTML = fields.map((f) => {
    const n = scientists.filter((s) => s.fields.includes(f.id)).length;
    return `<a class="card field-card" href="scientists.html?field=${f.id}" style="--c:${f.color}">
      <span class="ico" aria-hidden="true">${f.icon}</span><h3>${esc(f.name)}</h3><p>${esc(f.blurb)}</p><span class="count">${n} tudós →</span></a>`;
  }).join("");

  // Továbbvezetők
  const rnd = scientists[Math.floor(Math.random() * scientists.length)];
  document.getElementById("promos").innerHTML = `
    <a class="card promo" href="timeline.html"><h3>Idővonal</h3><p>Nézd meg egymás mellett, ki mikor élt, és kik voltak kortársak.</p><span class="go">Megnyitás →</span></a>
    <a class="card promo" href="theories.html"><h3>Elméletek és egyenletek</h3><p>A Maxwell-egyenletektől a Riemann-sejtésig: érthető magyarázatok, szép képletekkel.</p><span class="go">Böngészés →</span></a>
    <a class="card promo" href="inventions.html"><h3>Felfedezések és találmányok</h3><p>Az antibiotikumtól az atomreaktorig és a világhálóig: mit köszönhetünk a tudósoknak?</p><span class="go">Megnézem →</span></a>
    <a class="card promo" href="graph.html"><h3>Kapcsolatok térképe</h3><p>Interaktív hálózat tudósokról, elméletekről és felfedezésekről.</p><span class="go">Megnyitás →</span></a>
    <a class="card promo" href="pdf.html"><h3>Ismeretterjesztő anyagok</h3><p>Olvasmányok a villámokról, a kvantummechanikáról, az entrópiáról és az atomenergiáról.</p><span class="go">Olvasás →</span></a>
    <a class="card promo" href="${profileUrl(rnd)}"><h3>Véletlen tudós</h3><p>Ne tudd, kit nyitsz meg. Most például: ${esc(rnd.name)}.</p><span class="go">Ismerkedj meg vele →</span></a>`;
} catch (e) {
  showError(document.getElementById("spotlight"), e);
}
