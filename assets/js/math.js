// KaTeX betöltése és a képletek kirajzolása. A KaTeX a repóban van (assets/vendor/katex), külső szolgáltatás nélkül.
let ready;
function load() {
  ready ||= new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "assets/vendor/katex/katex.min.css";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "assets/vendor/katex/katex.min.js";
    js.onload = () => resolve(window.katex);
    js.onerror = reject;
    document.head.appendChild(js);
  });
  return ready;
}

// A `.math[data-tex]` elemeket rajzolja ki. Ha a KaTeX nem tölthető be, a nyers képlet marad olvasható szövegként.
export async function renderMath(root = document) {
  const nodes = [...root.querySelectorAll(".math[data-tex]")];
  if (!nodes.length) return;
  try {
    const katex = await load();
    for (const n of nodes) {
      katex.render(n.dataset.tex, n, { displayMode: n.dataset.display !== "inline", throwOnError: false, output: "htmlAndMathml" });
      n.classList.add("math--ready");
    }
  } catch (e) {
    console.warn("KaTeX nem tölthető be", e);
    nodes.forEach((n) => (n.textContent = n.dataset.tex));
  }
}

export const mathHtml = (tex, display = true) =>
  `<span class="math" data-tex="${tex.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}" data-display="${display ? "block" : "inline"}"></span>`;
