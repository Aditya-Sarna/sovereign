// The nudge: a small card in a closed shadow root, so page CSS cannot touch it and the
// page cannot read it. Dismissed with one click or Esc; never blocks the page.
import type { PromptReply } from "../core/messages";

type N = NonNullable<PromptReply["nudge"]>;
type Resp = "accepted" | "dismissed" | "snoozed_category" | "disabled";

const CSS = `
:host { all: initial; }
.card { position: fixed; right: 20px; bottom: 96px; z-index: 2147483647; max-width: 340px;
  font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1d1d1f; background: #fff;
  border: 1px solid #d6d6db; border-left: 4px solid #2f6f8f; border-radius: 10px; padding: 12px 14px;
  box-shadow: 0 6px 24px rgba(0,0,0,.12); }
@media (prefers-color-scheme: dark) { .card { background:#1f1f22; color:#f2f2f5; border-color:#3a3a40; border-left-color:#5fa7c9; } }
.title { font-weight: 600; font-size: 12px; letter-spacing: .02em; opacity: .7; margin-bottom: 4px; }
.msg { margin: 0 0 8px; }
.why { font-size: 12px; opacity: .75; margin: 0 0 8px; display: none; }
.row { display: flex; flex-wrap: wrap; gap: 6px; }
button { font: inherit; font-size: 13px; border-radius: 6px; border: 1px solid #c4c4cc; background: transparent;
  color: inherit; padding: 4px 10px; cursor: pointer; }
button.primary { background: #2f6f8f; border-color: #2f6f8f; color: #fff; }
button.link { border: none; padding: 0; text-decoration: underline; font-size: 12px; opacity: .8; }
button:focus-visible { outline: 2px solid #5fa7c9; outline-offset: 2px; }
`;

export function showToast(doc: Document, n: N, respond: (r: Resp) => void): () => void {
  const host = doc.createElement("div");
  host.setAttribute("data-sovereign", "toast");
  const root = host.attachShadow({ mode: "closed" });
  const style = doc.createElement("style");
  style.textContent = CSS;
  const card = doc.createElement("div");
  card.className = "card";
  card.setAttribute("role", "status");
  card.setAttribute("aria-live", "polite");
  card.lang = n.lang;
  const el = (tag: string, cls: string, text: string) => {
    const e = doc.createElement(tag);
    e.className = cls;
    e.textContent = text; // textContent only: no HTML injection
    return e;
  };
  const why = el("p", "why", n.why);
  card.append(el("div", "title", n.labels.toast_title), el("p", "msg", n.message), why);
  const row = doc.createElement("div");
  row.className = "row";
  let closed = false;
  const close = (r: Resp) => {
    if (closed) return;
    closed = true;
    host.remove();
    doc.removeEventListener("keydown", onEsc, true);
    respond(r);
  };
  const onEsc = (e: KeyboardEvent) => e.key === "Escape" && close("dismissed");
  const btn = (label: string, r: Resp, cls = "") => {
    const b = el("button", cls, label);
    b.addEventListener("click", () => close(r));
    return b;
  };
  row.append(btn(n.labels.btn_try, "accepted", "primary"), btn(n.labels.btn_not_now, "dismissed"));
  if (n.category) row.append(btn(n.labels.btn_not_this, "snoozed_category"));
  row.append(btn(n.labels.btn_off, "disabled"));
  const whyBtn = el("button", "link", n.labels.toast_why);
  whyBtn.addEventListener("click", () => {
    why.style.display = "block";
  });
  card.append(row, whyBtn);
  root.append(style, card);
  doc.documentElement.append(host);
  doc.addEventListener("keydown", onEsc, true);
  const timer = setTimeout(() => close("dismissed"), 45_000);
  return () => {
    clearTimeout(timer);
    close("dismissed");
  };
}
