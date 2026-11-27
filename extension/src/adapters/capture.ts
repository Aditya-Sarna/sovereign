// DOM capture of the user's own prompts. Reads prompt text at send time; never reads replies.
import type { SiteAdapter } from "./sites";

export interface PromptEvent {
  text: string;
  ts: number;
  firstResort: boolean;
}

export interface CaptureOptions {
  now?: () => number;
  trackCopies?: boolean;
}

const FIRST_RESORT_MS = 60_000;

export function attach(
  doc: Document,
  win: Window,
  site: SiteAdapter,
  onPrompt: (p: PromptEvent) => void,
  onCopy: () => void,
  opts: CaptureOptions = {},
): () => void {
  const now = opts.now ?? (() => Date.now());
  const promptSel = site.prompt.join(",");
  const sendSel = site.send.join(",");
  const respSel = site.response.join(",");
  let last = { text: "", ts: 0 };
  let convStart = now();
  let promptsInConv = 0;
  let href = win.location.href;
  let lastPromptTs = 0;

  const textOf = (el: Element | null): string => {
    if (!el) return "";
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) return el.value;
    return (el as HTMLElement).innerText ?? el.textContent ?? "";
  };
  const findPrompt = (from?: EventTarget | null): Element | null => {
    if (from instanceof Element) {
      const own = from.closest(promptSel);
      if (own) return own;
      if ((from as HTMLElement).isContentEditable || from instanceof HTMLTextAreaElement) return from;
    }
    const all = Array.from(doc.querySelectorAll(promptSel));
    return all.find((e) => textOf(e).trim()) ?? null;
  };
  const emit = (raw: string) => {
    const text = raw.trim();
    const ts = now();
    if (!text || (text === last.text && ts - last.ts < 1500)) return;
    last = { text, ts };
    const firstResort = promptsInConv === 0 && ts - convStart < FIRST_RESORT_MS;
    promptsInConv++;
    lastPromptTs = ts;
    onPrompt({ text, ts, firstResort });
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.altKey) return;
    const el = findPrompt(e.target);
    if (el && (e.target === el || el.contains(e.target as Node))) emit(textOf(el));
  };
  const onClick = (e: MouseEvent) => {
    const t = e.target as Element | null;
    if (t?.closest?.(sendSel) && !t.closest(promptSel)) emit(textOf(findPrompt()));
  };
  const onCopyEvt = () => {
    if (opts.trackCopies === false) return;
    const sel = doc.getSelection();
    const node = sel?.anchorNode;
    const el = node instanceof Element ? node : node?.parentElement;
    if (el?.closest(respSel)) onCopy();
  };
  const timer = win.setInterval(() => {
    if (win.location.href !== href) {
      href = win.location.href;
      // sites change URL right after the first message of a new chat; ignore that
      if (now() - lastPromptTs > 5000) {
        convStart = now();
        promptsInConv = 0;
      }
    }
  }, 1000);

  doc.addEventListener("keydown", onKey, true);
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("copy", onCopyEvt, true);
  return () => {
    doc.removeEventListener("keydown", onKey, true);
    doc.removeEventListener("click", onClick, true);
    doc.removeEventListener("copy", onCopyEvt, true);
    win.clearInterval(timer);
  };
}
