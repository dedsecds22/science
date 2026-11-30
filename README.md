# Híres Tudósok

Statikus, GitHub Pages-en futó tudósgyűjtemény: 200 tudós életútja, felfedezései és művei, szűrhető böngészővel, profiloldalakkal, idővonallal és ismeretterjesztő PDF-ekkel. Nincs build lépés és nincs függőség (a PDF-megjelenítő a cdnjs-ről tölti a pdf.js-t).

## Felépítés

```
index.html          Főoldal (a nap tudósa, évfordulók, szakterületek)
scientists.html     Tudósok böngészője (keresés, szűrők, rendezés, kártya/lista nézet)
scientist.html      Egy tudós profilja (?id=azonosító)
timeline.html       Idővonal
pdf.html            Ismeretterjesztő PDF-ek
theories.html       Elméletek listája, keresővel és szűrőkkel
theory.html          Egy elmélet részletes oldala (?id=...)
inventions.html      Felfedezések és találmányok listája
invention.html       Egy felfedezés részletes oldala (?id=...)
graph.html           Kapcsolati térkép
details.html        Átirányítás a régi hivatkozásokról
data/
  scientists.json   A tudósok adatai (itt kell szerkeszteni)
  fields.json       Szakterületek (név, szín, ikon)
  pdfs.json         A PDF-ek listája
  theories.json     Elméletek és egyenletek
assets/css/style.css, assets/js/*.js, assets/img/
uploads/            Tudósok képei
pdf/                PDF dokumentumok
tools/validate.mjs  Adatellenőrző (a telepítés előtt automatikusan lefut)
```

## Új tudós hozzáadása

Vegyél fel egy objektumot a `data/scientists.json`-ba:

```json
{
  "id": "emmy-noether",
  "name": "Emmy Noether",
  "sortName": "Noether",
  "fields": ["matematika", "fizika"],
  "specialties": ["Absztrakt algebra"],
  "countries": ["Németország", "Egyesült Államok"],
  "born": "1882-03-23",
  "died": "1935-04-14",
  "image": "uploads/emmy_noether.jpg",
  "bio": "Néhány mondat a munkásságáról…",
  "discoveries": ["Noether-tétel"],
  "works": ["Invariante Variationsprobleme (1918)"],
  "aliases": []
}
```

- `fields`: az első a fő szakterület (azonosítók: `data/fields.json`).
- `born` / `died`: `ÉÉÉÉ-HH-NN` vagy csak `ÉÉÉÉ`; i. e. évhez negatív szám (`-0287`). Bizonytalan adatnál `"approx": true`. Élő tudósnál `"died": null`.
- `image`: elhagyható, ilyenkor monogram jelenik meg. Az új képeket az `uploads/` mappába tedd.
- Ellenőrzés: `node tools/validate.mjs`

## Helyi futtatás

A böngészők fájlból megnyitva letiltják az adatbetöltést, ezért kell egy helyi szerver:

```
python3 -m http.server 8000
```

Majd: http://localhost:8000

## Elméletek és egyenletek

Az adatok a `data/theories.json` fájlban vannak (jelenleg 54 elmélet). Az egyenleteket LaTeX-szintaxissal kell megadni, a megjelenítést a saját tárhelyről betöltött KaTeX végzi (`assets/vendor/katex`, nincs külső CDN). Új elmélet felvétele: egy új objektum a listába:

```json
{
  "id": "navier-stokes",
  "title": "Navier–Stokes-egyenletek",
  "field": "fizika",
  "year": "1822–1845",
  "sortYear": 1822,
  "equation": ["\\rho\\,\\dot u = -\\nabla p + \\mu\\nabla^2 u", "\\nabla\\cdot u = 0"],
  "summary": "Egy mondatos összefoglaló.",
  "explanation": "Bővebb magyarázat.",
  "applications": ["Időjárás-előrejelzés"],
  "scientists": ["claude-louis-navier", "george-gabriel-stokes"],
  "related": ["bernoulli-egyenlet"]
}
```

Az `equation` lehet egy szöveg, egy lista, vagy el is hagyható. A `scientists` a tudósok azonosítói, a `related` más elméletek azonosítói; a `node tools/validate.mjs` ellenőrzi, hogy léteznek-e. A tudósok profilján a „Kapcsolódó elméletek” automatikusan megjelenik.

## Felfedezések és találmányok

Adatforrás: `data/inventions.json` (jelenleg 73 bejegyzés). Mezők: `id`, `title`, `kind` (`felfedezés` vagy `találmány`), `field`, `year`, `sortYear`, `summary`, `story`, `today` (lista: mit köszönhetünk neki ma), `scientists` (tudósok azonosítói), `theories` (elméletek azonosítói). A validátor ellenőrzi a hivatkozásokat. A bejegyzések megjelennek a tudósok és az elméletek oldalán is.

## Kapcsolatok térképe

A `graph.html` a tudósokat, elméleteket és felfedezéseket egy interaktív, erővezérelt hálóban mutatja (külső könyvtár nélkül, `canvas`-szal). A kapcsolatokat a `scientists`, `theories` és `related` mezők adják, ezért új bejegyzés felvételekor a gráf automatikusan frissül. Mélylink egy elemre: `graph.html?focus=s:albert-einstein` (`s:` tudós, `t:` elmélet, `i:` felfedezés).

## Telepítés

A `main` ágra való push után a GitHub Actions lefuttatja az adatellenőrzést, majd közzéteszi az oldalt (`.github/workflows/static.yml`).
