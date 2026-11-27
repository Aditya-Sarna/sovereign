// The nudge: a small card in a closed shadow root, so page CSS cannot touch it and the
// page cannot read it. Dismissed with one click or Esc; never blocks the page.
import type { PromptReply } from "../core/messages";

type N = NonNullable<PromptReply["nudge"]>;
type Resp = "accepted" | "dismissed" | "snoozed_category" | "disabled";

const CSS = `
:host { all: initial; }
.card { position: fixed; right: 20px; bottom: 96px; z-index: 2147483647; max-width: 340px;
  font: 14px/1.45 "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif; color: #0a0a0a; background: #fff;
  border: 1px solid #e0e0e0; border-radius: 16px; padding: 14px 16px; box-shadow: 0 8px 24px rgba(0,0,0,.08);
  box-shadow: 0 6px 24px rgba(0,0,0,.12); }
.title { font-weight: 600; font-size: 12px; letter-spacing: .02em; opacity: .7; margin-bottom: 4px; }
.msg { margin: 0 0 8px; }
.why { font-size: 12px; opacity: .75; margin: 0 0 8px; display: none; }
.row { display: flex; flex-wrap: wrap; gap: 6px; }
button { font: inherit; font-size: 13px; border-radius: 999px; border: 0; background: #f1f1f1;
  color: inherit; padding: 5px 12px; cursor: pointer; }
button.primary { background: #0a0a0a; border-color: #0a0a0a; color: #fff; }
button.link { border: none; padding: 0; text-decoration: underline; font-size: 12px; opacity: .8; }
button:focus-visible { outline: 2px solid #0a0a0a; outline-offset: 2px; }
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
