// Classifier demo for the website: the same on-device model the extension ships, running in this page.
import { Classifier, type ModelJson } from "../src/core/classifier";
import { CATEGORIES, DEFAULT_RISK } from "../src/core/taxonomy";
import { t } from "../src/i18n";

const q = document.getElementById("q") as HTMLTextAreaElement;
const out = document.getElementById("out") as HTMLElement;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

fetch("/model.json")
  .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<ModelJson>; })
  .then((m) => {
    const clf = new Classifier(m);
    const run = () => {
      const text = q.value.trim();
      if (!text) { out.replaceChildren(el("p", "muted", "Type a message to see how it is classified.")); return; }
      const c = clf.classify(text);
      const lang = c.lang;
      const head = el("p");
      head.append(el("strong", "", t(lang, `cat_${c.category}`)), ` (${t(lang, `catdesc_${c.category}`)})`);
      const meta = el("p", "muted small",
        `Confidence ${Math.round(c.confidence * 100)}% · default reliance risk ${DEFAULT_RISK[c.category]}/3 · language ${lang}` +
        `${c.source === "rule" ? " · decided by a rule" : ""}${c.hasDraft ? " · includes your own draft" : ""}`);
      const rows = CATEGORIES.map((cat) => {
        const row = el("div", "prob");
        const bar = el("div", "bar");
        bar.style.width = `${Math.max(1, Math.round(c.probs[cat] * 100))}%`;
        const track = el("div", "track");
        track.append(bar);
        row.append(el("span", "lbl", t(lang, `cat_${cat}`)), track, el("span", "pct", `${Math.round(c.probs[cat] * 100)}%`));
        return row;
      });
      out.replaceChildren(head, meta, ...rows);
    };
    q.addEventListener("input", run);
    document.querySelectorAll<HTMLButtonElement>("button[data-ex]").forEach((b) => b.addEventListener("click", () => { q.value = b.dataset.ex ?? ""; run(); q.focus(); }));
    run();
  })
  .catch(() => { out.replaceChildren(el("p", "bad", "The model could not be loaded. Reload the page to try again.")); });
