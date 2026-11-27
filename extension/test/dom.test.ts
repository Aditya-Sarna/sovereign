// @vitest-environment jsdom
import { attach } from "../src/adapters/capture";
import { adapterFor } from "../src/adapters/sites";
import { showToast } from "../src/ui/toast";

function setup(html: string, host = "chatgpt.com") {
  document.body.innerHTML = html;
  const site = adapterFor(host)!;
  const prompts: { text: string; firstResort: boolean }[] = [];
  let copies = 0;
  let t = 1_000_000;
  const detach = attach(document, window, site, (p) => prompts.push(p), () => copies++, { now: () => t });
  return { prompts, get copies() { return copies; }, advance: (ms: number) => (t += ms), detach };
}

describe("capture", () => {
  it("captures Enter in the prompt box, not Shift+Enter, and dedupes", () => {
    const s = setup('<form><textarea id="prompt-textarea"></textarea><button data-testid="send-button">Send</button></form>');
    const ta = document.getElementById("prompt-textarea") as HTMLTextAreaElement;
    ta.value = "write my essay";
    ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true }));
    expect(s.prompts).toHaveLength(0);
    ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    (document.querySelector("button") as HTMLButtonElement).click(); // same text, immediately: deduped
    expect(s.prompts).toEqual([{ text: "write my essay", ts: 1_000_000, firstResort: true }]);
    s.advance(90_000);
    ta.value = "now explain it";
    (document.querySelector("button") as HTMLButtonElement).click();
    expect(s.prompts[1]).toMatchObject({ text: "now explain it", firstResort: false });
    s.detach();
  });
  it("works with contenteditable prompt boxes (Claude-style)", () => {
    const s = setup('<div class="ProseMirror" contenteditable="true"><p>should I quit?</p></div>', "claude.ai");
    const ed = document.querySelector(".ProseMirror") as HTMLElement;
    Object.defineProperty(ed, "innerText", { get: () => ed.textContent });
    ed.querySelector("p")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(s.prompts.map((p) => p.text)).toEqual(["should I quit?"]);
    s.detach();
  });
  it("counts copies only from assistant replies", () => {
    const s = setup('<div data-message-author-role="assistant"><p id="a">answer</p></div><p id="b">mine</p>');
    const select = (id: string) => {
      const r = document.createRange();
      r.selectNodeContents(document.getElementById(id)!);
      const sel = document.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(r);
      document.dispatchEvent(new Event("copy", { bubbles: true }));
    };
    select("a");
    select("b");
    expect(s.copies).toBe(1);
    s.detach();
  });
  it("knows the supported sites", () => {
    for (const h of ["chatgpt.com", "claude.ai", "gemini.google.com", "copilot.microsoft.com", "chat.mistral.ai", "chat.deepseek.com"])
      expect(adapterFor(h)).not.toBeNull();
    expect(adapterFor("example.com")).toBeNull();
  });
});

describe("toast", () => {
  it("renders safely and reports the response", () => {
    const responses: string[] = [];
    showToast(document, {
      id: 1, kind: "outline_first", category: "substitution", messageKey: "", evidenceKey: "", lang: "en",
      message: "<img src=x onerror=alert(1)>", why: "because",
      labels: { btn_try: "Try", btn_not_now: "Not now", btn_not_this: "Not this", btn_off: "Off", toast_why: "Why?", toast_title: "Sovereign" },
    }, (r) => responses.push(r));
    const host = document.querySelector('[data-sovereign="toast"]');
    expect(host).not.toBeNull();
    expect(document.querySelector("img")).toBeNull(); // text, not HTML; and shadow root is closed
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(responses).toEqual(["dismissed"]);
    expect(document.querySelector('[data-sovereign="toast"]')).toBeNull();
  });
});
