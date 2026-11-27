import { Store } from "../core/store";
import { type Category, GOALABLE, type Lang, LANGS } from "../core/taxonomy";
import { resolveLang, t } from "../i18n";
import { h } from "./dom";

const store = new Store();
const app = document.getElementById("app") as HTMLElement;
const NAMES: Record<Lang, string> = { en: "English", es: "Español", fr: "Français", zh: "中文" };

async function render(): Promise<void> {
  const s = await store.settings();
  const lang = resolveLang(s.uiLang);
  document.documentElement.lang = lang;
  const goals = new Set<Category>(s.goals);
  app.replaceChildren(
    h("h1", {}, t(lang, "onb_title")),
    h("label", { class: "row" }, t(lang, "onb_language"), " ",
      h("select", { onchange: async (e: Event) => { await store.saveSettings({ uiLang: (e.target as HTMLSelectElement).value as Lang }); render(); } },
        ...LANGS.map((l) => h("option", { value: l, selected: lang === l }, NAMES[l])))),
    h("p", {}, t(lang, "onb_intro")),
    h("div", { class: "card" }, t(lang, "onb_privacy")),
    h("h2", {}, t(lang, "dash_goals")),
    h("div", { class: "card" }, ...GOALABLE.map((c) => h("label", { class: "row" },
      h("input", { type: "checkbox", checked: goals.has(c), onchange: (e: Event) => ((e.target as HTMLInputElement).checked ? goals.add(c) : goals.delete(c)) }),
      h("span", {}, h("strong", {}, t(lang, `cat_${c}`)), h("br"), h("span", { class: "muted" }, t(lang, `catdesc_${c}`)))))),
    h("p", {}, t(lang, "onb_baseline")),
    h("p", { class: "muted" }, t(lang, "sites")),
    h("button", { class: "primary", onclick: async () => {
      await store.saveSettings({ onboarded: true, goals: [...goals], uiLang: lang, installedAt: s.installedAt || Date.now() });
      location.href = "dashboard.html";
    } }, t(lang, "onb_start")),
  );
}
render();
