import { compute, DAY, windows } from "../core/indicators";
import { pilotSummary } from "../core/pilot";
import { Store } from "../core/store";
import { CATEGORIES, type Category, GOALABLE, type Lang, LANGS } from "../core/taxonomy";
import type { Settings } from "../core/types";
import { resolveLang, t } from "../i18n";
import { download, h, kids, pct, svg } from "./dom";

const store = new Store();
const app = document.getElementById("app") as HTMLElement;
const LANG_NAMES: Record<Lang, string> = { en: "English", es: "Español", fr: "Français", zh: "中文" };

function mixChart(lang: Lang, cur: Record<Category, number>, base: Record<Category, number> | null): SVGElement {
  const W = 640, row = 38, left = 190, barW = W - left - 60;
  const root = svg("svg", { viewBox: `0 0 ${W} ${CATEGORIES.length * row + 10}`, role: "img", "aria-label": t(lang, "dash_mix"), width: "100%" });
  CATEGORIES.forEach((c, i) => {
    const y = 8 + i * row;
    root.append(svg("text", { x: 0, y: y + 15 }, t(lang, `cat_${c}`)));
    root.append(svg("rect", { x: left, y, width: Math.max(1, cur[c] * barW), height: 14, rx: 1, fill: "var(--accent)" }));
    root.append(svg("text", { x: left + cur[c] * barW + 6, y: y + 12 }, pct(cur[c])));
    if (base) {
      root.append(svg("rect", { x: left, y: y + 17, width: Math.max(1, base[c] * barW), height: 8, rx: 2, fill: "var(--muted)", opacity: 0.55 }));
      root.append(svg("text", { x: left + base[c] * barW + 6, y: y + 25, class: "muted" }, pct(base[c])));
    }
  });
  return root;
}

async function render(): Promise<void> {
  const s = await store.settings();
  const lang = resolveLang(s.uiLang);
  document.documentElement.lang = lang;
  const now = Date.now();
  const all = await store.queriesSince(0);
  const copies = await store.copiesSince(0);
  const w = windows(s, now);
  const curQ = all.filter((r) => r.ts >= w.current[0]);
  const baseQ = all.filter((r) => r.ts >= w.baseline[0] && r.ts < w.baseline[1]);
  const cur = compute(curQ, copies.filter((c) => c.ts >= w.current[0]), s, now);
  const base = baseQ.length && !w.inBaseline ? compute(baseQ, copies.filter((c) => c.ts < w.baseline[1]), s, now) : null;
  const save = async (patch: Partial<Settings>) => {
    await store.saveSettings(patch);
    if (patch.keepText === false) await store.purgeText(Date.now(), true);
    render();
  };

  const langSel = h("select", { "aria-label": t(lang, "onb_language"), onchange: (e: Event) => save({ uiLang: (e.target as HTMLSelectElement).value as Lang | "auto" }) },
    ...(["auto", ...LANGS] as (Lang | "auto")[]).map((l) => h("option", { value: l, selected: s.uiLang === l }, l === "auto" ? "Auto" : LANG_NAMES[l])));

  const toggle = (key: keyof Settings, labelKey: string) =>
    h("label", { class: "row" }, h("input", { type: "checkbox", checked: Boolean(s[key]), onchange: (e: Event) => save({ [key]: (e.target as HTMLInputElement).checked } as Partial<Settings>) }), t(lang, labelKey));

  const review = s.keepText
    ? curQ.filter((r) => r.text && r.agree === undefined).slice(-10).reverse().map((r) =>
        h("div", { class: "review" }, h("q", {}, r.text ?? ""), h("span", { class: "muted" }, t(lang, `cat_${r.category}`), " "),
          h("button", { onclick: async () => { await store.update("queries", r.id as number, { agree: true }); render(); } }, t(lang, "btn_agree")), " ",
          h("button", { onclick: async () => { await store.update("queries", r.id as number, { agree: false }); render(); } }, t(lang, "btn_disagree"))))
    : [];

  app.replaceChildren(...kids(
    h("div", { class: "topbar" }, h("h1", {}, t(lang, "dash_title")), langSel),
    h("p", { class: "muted" }, t(lang, "dash_privacy")),
    w.inBaseline ? h("div", { class: "card banner" }, t(lang, "popup_baseline", new Date(w.baseline[1]).toLocaleDateString(lang))) : null,
    cur.total === 0 ? h("div", { class: "card" }, t(lang, "dash_empty")) : null,
    h("div", { class: "card" },
      h("div", { class: "muted" }, t(lang, "dash_index")),
      h("div", { class: "big" }, String(cur.relianceIndex), base ? h("span", { class: "muted", style: "font-size:16px;font-weight:400;letter-spacing:0;margin-left:12px" }, `${t(lang, "dash_baseline")}: ${base.relianceIndex}`) : null),
      h("p", { class: "muted" }, t(lang, "dash_index_help")),
      h("p", { class: "muted" }, cur.relianceParts.map((p) => `${t(lang, `cat_${p.category}`)} ${pct(p.share)}${p.weight < 1 ? " (×¼)" : ""}`).join(" · "))),
    h("h2", {}, t(lang, "dash_mix")),
    h("div", { class: "card" }, mixChart(lang, cur.mix, base?.mix ?? null),
      h("div", { class: "legend" }, h("span", {}, h("span", { class: "sw", style: "background:var(--accent)" }), t(lang, "dash_this_week"), ` (${cur.total})`),
        base ? h("span", {}, h("span", { class: "sw", style: "background:var(--muted)" }), t(lang, "dash_baseline"), ` (${base.total})`) : null)),
    h("div", { class: "grid" },
      ...[[pct(cur.firstResortRate), "dash_first_resort"], [pct(cur.draftShare), "dash_drafts"], [String(cur.unverifiedCopies), "dash_unverified"], [String(cur.highRiskStreakDays), "dash_streak"]]
        .map(([n, k]) => h("div", { class: "card stat", title: k === "dash_first_resort" ? t(lang, "dash_first_resort_help") : "" }, h("div", { class: "n" }, n), h("div", { class: "l" }, t(lang, k))))),
    h("h2", {}, t(lang, "dash_goals")),
    h("div", { class: "card" }, h("p", { class: "muted" }, t(lang, "dash_goals_help")),
      ...GOALABLE.map((c) => h("label", { class: "row" },
        h("input", { type: "checkbox", checked: s.goals.includes(c), onchange: (e: Event) => {
          const on = (e.target as HTMLInputElement).checked;
          save({ goals: on ? [...new Set([...s.goals, c])] : s.goals.filter((g) => g !== c) });
        } }),
        h("span", {}, h("strong", {}, t(lang, `cat_${c}`)), h("br"), h("span", { class: "muted" }, t(lang, `catdesc_${c}`)))))),
    h("h2", {}, t(lang, "dash_settings")),
    h("div", { class: "card" }, toggle("nudgesEnabled", "set_nudges"),
      h("label", { class: "row" }, t(lang, "set_max"), " ",
        h("select", { onchange: (e: Event) => save({ maxNudgesPerDay: Number((e.target as HTMLSelectElement).value) }) },
          ...[1, 2, 3].map((n) => h("option", { value: String(n), selected: s.maxNudgesPerDay === n }, String(n))))),
      toggle("keepText", "set_keep_text"), toggle("trackCopies", "set_copies"), toggle("emotionalFeatures", "set_emotional")),
    s.keepText ? h("h2", {}, t(lang, "dash_check")) : null,
    s.keepText ? h("div", { class: "card" }, h("p", { class: "muted" }, t(lang, "dash_check_help")), ...review) : null,
    h("h2", {}, t(lang, "dash_data")),
    h("div", { class: "card" },
      h("button", { onclick: async () => download("sovereign-export.json", await store.exportAll()) }, t(lang, "btn_export")), " ",
      h("button", { onclick: async () => download("sovereign-pilot-summary.json",
        pilotSummary(await store.queriesSince(0), await store.copiesSince(0), await store.nudgesSince(0), await store.settings())) }, t(lang, "btn_export_pilot")), " ",
      h("button", { class: "danger", onclick: async () => {
        if (confirm(t(lang, "confirm_delete"))) { await store.deleteAll(); await store.saveSettings({ installedAt: Date.now(), onboarded: true }); render(); }
      } }, t(lang, "btn_delete"))),
    h("h2", {}, t(lang, "dash_support")),
    h("div", { class: "card" }, t(lang, "dash_support_text")),
    h("p", { class: "muted" }, t(lang, "sites")),
  ));
  void DAY;
}

render();
