import { Classifier, type ModelJson } from "../extension/src/core/classifier";
import { DEFAULT_RISK, CATEGORIES } from "../extension/src/core/taxonomy";
import { t } from "../extension/src/i18n";

const q = document.getElementById("q") as HTMLTextAreaElement;
const out = document.getElementById("out") as HTMLElement;
fetch("model.json").then((r) => r.json() as Promise<ModelJson>).then((m) => {
  const clf = new Classifier(m);
  const run = () => {
    const c = clf.classify(q.value);
    const lang = c.lang;
    out.replaceChildren();
    const head = document.createElement("p");
    head.innerHTML = "";
    head.append(Object.assign(document.createElement("strong"), { textContent: t(lang, `cat_${c.category}`) }),
      ` — ${t(lang, `catdesc_${c.category}`)} (confidence ${Math.round(c.confidence * 100)}%, default risk ${DEFAULT_RISK[c.category]}/3, language ${lang}${c.source === "rule" ? ", rule" : ""}${c.hasDraft ? ", includes own draft" : ""})`);
    out.append(head);
    for (const cat of CATEGORIES) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;gap:8px;align-items:center;font-size:13px";
      const bar = document.createElement("div");
      bar.style.cssText = `height:10px;border-radius:3px;background:var(--accent);width:${Math.round(c.probs[cat] * 300)}px`;
      row.append(Object.assign(document.createElement("span"), { textContent: t(lang, `cat_${cat}`), style: "width:180px" }), bar,
        `${Math.round(c.probs[cat] * 100)}%`);
      out.append(row);
    }
  };
  q.addEventListener("input", run);
  document.querySelectorAll<HTMLButtonElement>("button[data-ex]").forEach((b) => b.addEventListener("click", () => { q.value = b.dataset.ex ?? ""; run(); }));
  run();
});
