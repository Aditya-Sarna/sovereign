// Classifier demo for the website: the same on-device model the extension ships, running in this page.
import { Classifier, type ModelJson } from "../src/core/classifier";
import { CATEGORIES } from "../src/core/taxonomy";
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
      if (!text) { out.replaceChildren(el("p", "muted", "Type a message to see how Sovereign would file it.")); return; }
      const c = clf.classify(text);
      const lang = c.lang;
      const head = el("p");
      head.append(el("strong", "", t(lang, `cat_${c.category}`)), ` (${t(lang, `catdesc_${c.category}`)})`);
      const LANG: Record<string, string> = { en: "English", es: "Spanish", fr: "French", zh: "Chinese" };
      const meta = el("p", "muted small", `${Math.round(c.confidence * 100)}% sure · read as ${LANG[lang] ?? lang}${c.hasDraft ? " · includes your own draft" : ""}`);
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
  .catch(() => { out.replaceChildren(el("p", "bad", "Something went wrong. Reload the page to try again.")); });
