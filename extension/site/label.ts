// Label real messages for Sovereign's accuracy study. Everything stays in this browser; at the end you download a
// file and send it back. A "set" is a fixed slice of 50 messages, so two people can label the same set and we can
// measure how often humans agree (and how often the classifier agrees with them).
interface Item { id: string; lang: string; text: string }
interface Label { id: string; label: string }

const CATS: [string, string, string][] = [
  ["lookup", "Looking things up", "Facts and quick answers."],
  ["learning", "Learning with help", "Explanations that leave you able to do it yourself."],
  ["substitution", "AI does the work", "Work the person could, or might want to, do themselves."],
  ["delegation", "AI makes the decision", "Handing over a choice about their own life."],
  ["emotional", "Emotional support", "Company and comfort."],
  ["unclear", "Can't tell", "Not enough to decide, or none of these."],
];
const SET_SIZE = 50;
const $ = (id: string) => document.getElementById(id) as HTMLElement;
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* storage blocked: progress just isn't remembered */ } },
};

let items: Item[] = [];
let set = 0;
let at = 0;
let labels: Label[] = [];
const key = () => `sov-label-${set}`;

function save() { store.set(key(), JSON.stringify({ at, labels })); }

function show() {
  const slice = items.slice(set * SET_SIZE, set * SET_SIZE + SET_SIZE);
  const done = at >= slice.length;
  $("lbl-progress").textContent = done ? `Set ${set + 1}: all ${slice.length} labelled` : `Set ${set + 1} · message ${at + 1} of ${slice.length}`;
  ($("lbl-bar") as HTMLProgressElement).value = at;
  ($("lbl-bar") as HTMLProgressElement).max = slice.length;
  $("lbl-task").hidden = done;
  $("lbl-done").hidden = !done;
  ($("lbl-back") as HTMLButtonElement).disabled = at === 0;
  if (done) return;
  const it = slice[at];
  $("lbl-lang").textContent = ({ en: "English", es: "Spanish", fr: "French", zh: "Chinese" } as Record<string, string>)[it.lang] ?? it.lang;
  $("lbl-text").textContent = it.text;
}

function choose(label: string) {
  const slice = items.slice(set * SET_SIZE, set * SET_SIZE + SET_SIZE);
  if (at >= slice.length) return;
  labels = labels.filter((l) => l.id !== slice[at].id).concat({ id: slice[at].id, label });
  at += 1;
  save();
  show();
}

function start(n: number) {
  set = n;
  const saved = store.get(key());
  ({ at, labels } = saved ? JSON.parse(saved) : { at: 0, labels: [] });
  $("lbl-app").hidden = false;
  show();
}

fetch("/label-set.json").then((r) => r.json()).then((data: Item[]) => {
  items = data;
  const sets = Math.ceil(items.length / SET_SIZE);
  const pick = $("lbl-set") as HTMLSelectElement;
  pick.replaceChildren(...Array.from({ length: sets }, (_, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = `Set ${i + 1} (messages ${i * SET_SIZE + 1}-${Math.min(items.length, (i + 1) * SET_SIZE)})`; return o; }));
  $("lbl-start").addEventListener("click", () => start(Number(pick.value)));
  const box = $("lbl-buttons");
  box.replaceChildren(...CATS.map(([id, name, desc], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn lbl-btn";
    b.innerHTML = `<b>${i + 1}</b> <span></span><small></small>`;
    (b.querySelector("span") as HTMLElement).textContent = name;
    (b.querySelector("small") as HTMLElement).textContent = desc;
    b.addEventListener("click", () => choose(id));
    return b;
  }));
  $("lbl-back").addEventListener("click", () => { if (at > 0) { at -= 1; save(); show(); } });
  addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement | null;
    if ($("lbl-app").hidden || (t && typeof t.closest === "function" && t.closest("input,select,textarea"))) return;
    const n = Number(e.key);
    if (n >= 1 && n <= CATS.length) choose(CATS[n - 1][0]);
  });
  $("lbl-download").addEventListener("click", () => {
    const rater = ($("lbl-rater") as HTMLInputElement).value.trim().slice(0, 40) || "anonymous";
    const file = { study: "sovereign-wildchat-v1", set: set + 1, rater, labelled_at: new Date().toISOString().slice(0, 10), labels };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
    a.download = `sovereign-labels-set${set + 1}-${rater.replace(/[^a-z0-9]+/gi, "-")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
}).catch(() => { $("lbl-progress").textContent = "Could not load the messages. Reload the page to try again."; });
