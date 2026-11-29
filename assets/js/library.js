import { renderChrome, esc } from "./core.js";

renderChrome("library");
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js";
const WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js";
const $ = (id) => document.getElementById(id);
let pdfjs, doc, token = 0, zoom = 1, current = null;

const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
async function ensurePdfjs() {
  if (pdfjs) return pdfjs;
  await loadScript(PDFJS);
  pdfjs = window.pdfjsLib; pdfjs.GlobalWorkerOptions.workerSrc = WORKER;
  return pdfjs;
}

async function renderPages() {
  if (!doc) return;
  const my = ++token, host = $("pages");
  host.innerHTML = "";
  const width = Math.max(host.clientWidth - 36, 260), dpr = window.devicePixelRatio || 1;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    if (my !== token) return;
    const base = page.getViewport({ scale: 1 });
    const scale = (width / base.width) * zoom;
    const vp = page.getViewport({ scale: scale * dpr });
    const c = document.createElement("canvas");
    c.width = vp.width; c.height = vp.height; c.style.width = vp.width / dpr + "px"; c.style.height = vp.height / dpr + "px";
    c.setAttribute("role", "img"); c.setAttribute("aria-label", `${n}. oldal`);
    host.appendChild(c);
    await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
  }
  $("pageInfo").textContent = `Összesen: ${doc.numPages} oldal`;
  $("zoomInfo").textContent = `Nagyítás: ${Math.round(zoom * 100)}%`;
}

async function open(p, btn) {
  current = p;
  document.querySelectorAll(".pdf-item").forEach((b) => b.setAttribute("aria-current", String(b === btn)));
  const url = encodeURI("pdf/" + p.file);
  $("vTitle").textContent = p.title; $("vDesc").textContent = p.description;
  for (const id of ["open", "dl"]) { $(id).href = url; $(id).hidden = false; }
  $("pages").innerHTML = `<p class="placeholder">Betöltés…</p>`;
  zoom = 1;
  try {
    await ensurePdfjs();
    doc = await pdfjs.getDocument(url).promise;
    ["zIn", "zOut", "fs"].forEach((id) => ($(id).disabled = false));
    await renderPages();
  } catch (e) {
    console.error(e);
    $("pages").innerHTML = `<p class="placeholder">A megjelenítő nem töltődött be. Használd a „Megnyitás új lapon” vagy a „Letöltés” gombot.</p>`;
  }
}

try {
  const pdfs = await fetch("data/pdfs.json").then((r) => r.json());
  $("pdfList").innerHTML = pdfs.map((p, i) => `<button class="card pdf-item" type="button" data-i="${i}" aria-current="false" role="listitem"><b>📄 ${esc(p.title)}</b><span>${esc(p.description)}</span></button>`).join("");
  $("pdfList").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) open(pdfs[b.dataset.i], b); });
  $("zIn").addEventListener("click", () => { zoom = Math.min(zoom + 0.2, 2.6); renderPages(); });
  $("zOut").addEventListener("click", () => { zoom = Math.max(zoom - 0.2, 0.6); renderPages(); });
  $("fs").addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : $("pages").requestFullscreen?.()));
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(renderPages, 250); });
} catch (e) { $("pdfList").innerHTML = `<div class="empty">Az anyagok listája nem tölthető be.</div>`; }
