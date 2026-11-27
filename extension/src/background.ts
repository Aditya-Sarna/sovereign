// Service worker: classifies prompts on-device, stores records locally, decides nudges.
// It makes exactly one fetch: the bundled model file from the extension package itself.
import { Classifier, type ModelJson } from "./core/classifier";
import { DAY, startOfDay } from "./core/indicators";
import type { PromptReply, ToBackground } from "./core/messages";
import { decide, verifyNudge } from "./core/recommend";
import { Store } from "./core/store";
import type { Category } from "./core/taxonomy";
import type { QueryRecord } from "./core/types";
import { resolveLang, t } from "./i18n";

const store = new Store();
let classifierP: Promise<Classifier> | null = null;
const FOLLOW_UP_MS = 3 * 60 * 1000;

function classifier(): Promise<Classifier> {
  classifierP ??= fetch(chrome.runtime.getURL("model.json"))
    .then((r) => r.json() as Promise<ModelJson>)
    .then((m) => new Classifier(m));
  return classifierP;
}

async function settleCopies(site: string, now: number, prompted: boolean): Promise<number> {
  const copies = await store.copiesSince(now - DAY);
  let unverifiedToday = 0;
  for (const c of copies) {
    if (c.followedUp === undefined && c.id !== undefined) {
      if (prompted && c.site === site && now - c.ts <= FOLLOW_UP_MS) {
        await store.update("copies", c.id, { followedUp: true });
        c.followedUp = true;
      } else if (now - c.ts > FOLLOW_UP_MS) {
        await store.update("copies", c.id, { followedUp: false });
        c.followedUp = false;
      }
    }
    if (c.followedUp === false && c.ts >= startOfDay(now)) unverifiedToday++;
  }
  return unverifiedToday;
}

async function onPrompt(msg: Extract<ToBackground, { type: "prompt" }>): Promise<PromptReply> {
  const settings = await store.settings();
  if (settings.paused || settings.disabledSites.includes(msg.site)) return { nudge: null };
  const c = (await classifier()).classify(msg.text);
  const record: QueryRecord = {
    ts: msg.ts,
    site: msg.site,
    category: c.category,
    confidence: Math.round(c.confidence * 100) / 100,
    lang: c.lang,
    length: msg.text.length,
    hasDraft: c.hasDraft,
    firstResort: msg.firstResort,
    ...(settings.keepText ? { text: msg.text } : {}),
  };
  record.id = await store.addQuery(record);
  const unverifiedToday = await settleCopies(msg.site, msg.ts, true);
  const recent = await store.queriesSince(msg.ts - 7 * DAY);
  const nudgesToday = await store.nudgesSince(startOfDay(msg.ts));
  const all = await store.nudgesSince(msg.ts - DAY);
  const ctx = { record, recent, nudgesToday, lastNudge: all.at(-1) ?? null, settings, now: msg.ts };
  const nudge = decide(ctx) ?? verifyNudge(unverifiedToday, ctx);
  if (!nudge) return { nudge: null };
  const id = await store.addNudge({ ts: msg.ts, kind: nudge.kind, category: nudge.category });
  const lang = resolveLang(settings.uiLang, self.navigator?.language);
  const labels = Object.fromEntries(
    ["btn_try", "btn_not_now", "btn_not_this", "btn_off", "toast_why", "toast_title"].map((k) => [k, t(lang, k)]),
  );
  return { nudge: { ...nudge, id, lang, message: t(lang, nudge.messageKey), why: t(lang, nudge.evidenceKey), labels } };
}

async function onNudgeResponse(msg: Extract<ToBackground, { type: "nudgeResponse" }>): Promise<void> {
  await store.update("nudges", msg.nudgeId, { response: msg.response });
  if (msg.response === "snoozed_category" && msg.category) {
    const s = await store.settings();
    await store.saveSettings({ snoozedUntil: { ...s.snoozedUntil, [msg.category as Category]: Date.now() + 7 * DAY } });
  }
  if (msg.response === "disabled") await store.saveSettings({ nudgesEnabled: false });
}

chrome.runtime.onMessage.addListener((msg: ToBackground, _sender, sendResponse) => {
  const work =
    msg.type === "prompt"
      ? onPrompt(msg)
      : msg.type === "copy"
        ? store.settings().then((s) => (s.trackCopies && !s.paused ? store.addCopy({ ts: msg.ts, site: msg.site }) : 0))
        : onNudgeResponse(msg);
  work.then(sendResponse, (err) => {
    console.error("Sovereign:", err);
    sendResponse({ nudge: null });
  });
  return true; // async response
});

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    await store.saveSettings({ installedAt: Date.now() });
    await chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
  }
  chrome.alarms.create("purge", { periodInMinutes: 60 * 6 });
});

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== "purge") return;
  const s = await store.settings();
  await store.purgeText(Date.now(), !s.keepText);
});
