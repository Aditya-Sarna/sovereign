import { compute, startOfDay, windows } from "../core/indicators";
import { Store } from "../core/store";
import { resolveLang, t } from "../i18n";
import { h, kids } from "./dom";

const store = new Store();
const app = document.getElementById("app") as HTMLElement;

async function render(): Promise<void> {
  const s = await store.settings();
  const lang = resolveLang(s.uiLang);
  const now = Date.now();
  const today = await store.queriesSince(startOfDay(now));
  const week = compute(await store.queriesSince(now - 7 * 864e5), [], s, now);
  const w = windows(s, now);
  app.replaceChildren(...kids(
    h("div", { class: "brandline" }, h("strong", {}, "Sovereign"), s.paused ? h("span", { class: "badge" }, t(lang, "popup_paused")) : null),
    h("div", { class: "stat" }, h("div", { class: "n" }, String(today.length)), h("div", { class: "l" }, `${t(lang, "popup_today")}: ${t(lang, "popup_queries")}`)),
    h("div", { class: "stat", style: "margin-top:8px" }, h("div", { class: "n" }, String(week.relianceIndex), h("span", { class: "of" }, "/100")), h("div", { class: "l" }, t(lang, "popup_index"))),
    w.inBaseline ? h("p", { class: "muted" }, t(lang, "popup_baseline", new Date(w.baseline[1]).toLocaleDateString(lang))) : null,
    h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") }) }, t(lang, "popup_open")),
    h("button", { onclick: async () => { await store.saveSettings({ paused: !s.paused }); render(); } }, t(lang, s.paused ? "popup_resume" : "popup_pause"))),
  ));
}
render();
