// Az adatok ellenőrzése telepítés előtt:  node tools/validate.mjs
// Hiba esetén nem nulla kilépési kóddal áll meg (a GitHub Actions így nem telepít hibás adatot).
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);

const fields = read("data/fields.json");
const fieldIds = new Set(fields.map((f) => f.id));
const sci = read("data/scientists.json");
const dateRe = /^-?\d{1,4}(-\d{2}-\d{2})?$/;
const ids = new Set();

for (const s of sci) {
  const w = `[${s.id || s.name || "?"}]`;
  if (!s.id || !/^[a-z0-9-]+$/.test(s.id)) err(`${w} hibás azonosító (csak a-z, 0-9, kötőjel)`);
  if (ids.has(s.id)) err(`${w} ismétlődő azonosító`);
  ids.add(s.id);
  if (!s.name) err(`${w} hiányzik a név`);
  if (!s.sortName) err(`${w} hiányzik a sortName (a rendezéshez használt vezetéknév)`);
  if (!Array.isArray(s.fields) || !s.fields.length) err(`${w} nincs szakterület`);
  else s.fields.forEach((f) => !fieldIds.has(f) && err(`${w} ismeretlen szakterület: ${f}`));
  if (!Array.isArray(s.countries) || !s.countries.length) err(`${w} nincs ország`);
  if (s.born != null && !dateRe.test(s.born)) err(`${w} hibás születési dátum: ${s.born}`);
  if (s.died != null && !dateRe.test(s.died)) err(`${w} hibás halálozási dátum: ${s.died}`);
  if (s.born == null && s.sortYear == null) err(`${w} nincs születési dátum és sortYear sem`);
  if (s.born && s.died && parseInt(s.died) < parseInt(s.born)) err(`${w} a halálozás korábbi, mint a születés`);
  if (!s.bio || s.bio.length < 80) err(`${w} hiányzó vagy túl rövid leírás (bio)`);
  if (s.bio && s.bio.length > 900) warn(`${w} nagyon hosszú leírás`);
  ["discoveries", "works"].forEach((k) => !Array.isArray(s[k]) && err(`${w} a(z) ${k} nem lista`));
  if (s.image && !fs.existsSync(path.join(root, s.image))) err(`${w} hiányzó képfájl: ${s.image}`);
  if (!s.image) warn(`${w} nincs kép (monogram jelenik meg)`);
}

const pdfs = read("data/pdfs.json");
pdfs.forEach((p) => !fs.existsSync(path.join(root, "pdf", p.file)) && err(`hiányzó PDF: ${p.file}`));

let th0n = 0;
if (fs.existsSync(path.join(root, "data/theories.json"))) {
  const th = read("data/theories.json");
  th0n = th.length;
  const tid = new Set();
  th.forEach((t) => {
    if (!t.id || !t.title) err(`elmélet: hiányzik az id vagy a title`);
    if (tid.has(t.id)) err(`elmélet: ismétlődő id: ${t.id}`);
    tid.add(t.id);
    if (t.field && !fieldIds.has(t.field)) err(`elmélet ${t.id}: ismeretlen szakterület`);
    (t.scientists || []).forEach((x) => !ids.has(x) && err(`elmélet ${t.id}: ismeretlen tudós: ${x}`));
    if (!t.summary || !t.explanation) err(`elmélet ${t.id}: hiányzik a summary vagy az explanation`);
  });
  th.forEach((t) => (t.related || []).forEach((r) => !tid.has(r) && err(`elmélet ${t.id}: ismeretlen kapcsolódó elmélet: ${r}`)));
}

let invN = 0;
if (fs.existsSync(path.join(root, "data/inventions.json"))) {
  const inv = read("data/inventions.json"), iid = new Set(), tset = new Set((fs.existsSync(path.join(root, "data/theories.json")) ? read("data/theories.json") : []).map((t) => t.id));
  invN = inv.length;
  inv.forEach((i) => {
    if (!i.id || !i.title) err("felfedezés: hiányzik az id vagy a title");
    if (iid.has(i.id)) err(`felfedezés: ismétlődő id: ${i.id}`);
    iid.add(i.id);
    if (!["felfedezés", "találmány"].includes(i.kind)) err(`felfedezés ${i.id}: a kind csak "felfedezés" vagy "találmány" lehet`);
    if (!fieldIds.has(i.field)) err(`felfedezés ${i.id}: ismeretlen szakterület`);
    if (!i.summary || !i.story) err(`felfedezés ${i.id}: hiányzik a summary vagy a story`);
    (i.scientists || []).forEach((x) => !ids.has(x) && err(`felfedezés ${i.id}: ismeretlen tudós: ${x}`));
    (i.theories || []).forEach((x) => !tset.has(x) && err(`felfedezés ${i.id}: ismeretlen elmélet: ${x}`));
  });
}

const noImg = warnings.filter((w) => w.includes("nincs kép")).length;
warnings.filter((w) => !w.includes("nincs kép")).forEach((w) => console.warn("Figyelmeztetés:", w));
if (noImg) console.warn(`Megjegyzés: ${noImg} tudóshoz még nincs kép (monogrammal jelennek meg).`);
if (errors.length) { errors.forEach((e) => console.error("HIBA:", e)); process.exit(1); }
console.log(`Rendben: ${sci.length} tudós, ${pdfs.length} PDF, ${fields.length} szakterület, ${th0n} elmélet, ${invN} felfedezés.`);
