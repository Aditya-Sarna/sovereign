import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { compute, DAY } from "../src/core/indicators";
import { pilotSummary } from "../src/core/pilot";
import { type Context, blockedReason, decide, verifyNudge } from "../src/core/recommend";
import { Store } from "../src/core/store";
import { DEFAULT_SETTINGS, type QueryRecord, type Settings } from "../src/core/types";

const NOW = new Date("2026-12-20T14:00:00").getTime();
const settings = (p: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, installedAt: NOW - 10 * DAY, onboarded: true, ...p });
const rec = (p: Partial<QueryRecord> = {}): QueryRecord => ({ ts: NOW, site: "chatgpt", category: "substitution", confidence: 0.9, lang: "en", length: 40, hasDraft: false, firstResort: true, ...p });
const ctx = (p: Partial<Context> = {}): Context => ({ record: rec(), recent: [], nudgesToday: [], lastNudge: null, settings: settings(), now: NOW, ...p });

describe("recommendations", () => {
  it("suggests outlining first for goal substitution with no draft", () => {
    expect(decide(ctx())?.kind).toBe("outline_first");
  });
  it("stays quiet when the user included a draft or it is not a first resort", () => {
    expect(decide(ctx({ record: rec({ hasDraft: true }) }))).toBeNull();
    expect(decide(ctx({ record: rec({ firstResort: false }) }))).toBeNull();
  });
  it("never nudges about categories the user did not choose", () => {
    expect(decide(ctx({ settings: settings({ goals: [] }) }))).toBeNull();
  });
  it("respects baseline, daily cap, gap, snooze, pause and off switch", () => {
    expect(blockedReason(ctx({ settings: settings({ installedAt: NOW - DAY }) }))).toBe("baseline");
    const n = { ts: NOW - 5 * 3600e3, kind: "outline_first" as const, category: null };
    expect(blockedReason(ctx({ nudgesToday: [n, n] }))).toBe("daily_cap");
    expect(blockedReason(ctx({ lastNudge: { ...n, ts: NOW - 60e3 } }))).toBe("too_soon");
    expect(blockedReason(ctx({ settings: settings({ snoozedUntil: { substitution: NOW + DAY } }) }))).toBe("snoozed");
    expect(blockedReason(ctx({ settings: settings({ paused: true }) }))).toBe("paused");
    expect(blockedReason(ctx({ settings: settings({ nudgesEnabled: false }) }))).toBe("disabled");
  });
  it("delegation: nudges after repeated decisions even when not a goal", () => {
    const d = rec({ category: "delegation" });
    const recent = [d, { ...d, ts: NOW - DAY }, { ...d, ts: NOW - 2 * DAY }];
    expect(decide(ctx({ record: d, recent, settings: settings({ goals: [] }) }))?.kind).toBe("decide_first");
    expect(decide(ctx({ record: d, recent: [d], settings: settings({ goals: [] }) }))).toBeNull();
  });
  it("emotional: only signposts late at night and only when opted in", () => {
    const night = rec({ category: "emotional", ts: new Date("2026-12-20T23:30:00").getTime() });
    expect(decide(ctx({ record: night, now: night.ts }))).toBeNull();
    expect(decide(ctx({ record: night, now: night.ts, settings: settings({ emotionalFeatures: true }) }))?.kind).toBe("signpost");
    const day = rec({ category: "emotional" });
    expect(decide(ctx({ record: day, settings: settings({ emotionalFeatures: true, goals: ["emotional"] }) }))).toBeNull();
  });
  it("verification nudge after 3 unverified copies", () => {
    expect(verifyNudge(2, ctx())).toBeNull();
    expect(verifyNudge(3, ctx())?.kind).toBe("verify_one_claim");
  });
});

describe("indicators", () => {
  it("computes mix, first resort and reliance index from goals", () => {
    const rs = [rec(), rec({ category: "lookup", firstResort: false }), rec({ category: "learning" }), rec({ firstResort: false })];
    const i = compute(rs, [], settings({ goals: ["substitution"] }), NOW);
    expect(i.total).toBe(4);
    expect(i.mix.substitution).toBe(0.5);
    expect(i.firstResortRate).toBe(0.5);
    expect(i.relianceIndex).toBe(50);
    expect(compute(rs, [], settings({ goals: [] }), NOW).relianceIndex).toBe(13); // 0.25 * 0.5
  });
});

describe("store", () => {
  it("adds, queries, purges text and deletes", async () => {
    const s = new Store(new IDBFactory(), "t1");
    await s.addQuery(rec({ text: "secret essay", ts: NOW - 8 * DAY }));
    await s.addQuery(rec({ text: "fresh", ts: NOW }));
    expect((await s.queriesSince(NOW - DAY)).length).toBe(1);
    expect(await s.purgeText(NOW)).toBe(1);
    const all = await s.queriesSince(0);
    expect(all.find((r) => r.ts === NOW - 8 * DAY)?.text).toBeUndefined();
    expect(all.find((r) => r.ts === NOW)?.text).toBe("fresh");
    await s.saveSettings({ goals: ["delegation"] });
    expect((await s.settings()).goals).toEqual(["delegation"]);
    await s.deleteAll();
    expect(await s.queriesSince(0)).toEqual([]);
    expect((await s.settings()).goals).toEqual(DEFAULT_SETTINGS.goals);
  });
});

describe("pilot export", () => {
  it("contains counts only, never text", () => {
    const s = settings({ installedAt: NOW - 10 * DAY });
    const q = [rec({ text: "my private words", ts: NOW - 9 * DAY }), rec({ text: "more words", agree: true })];
    const out = JSON.stringify(pilotSummary(q, [], [{ ts: NOW, kind: "outline_first", category: "substitution", response: "accepted" }], s, NOW));
    expect(out).not.toContain("private words");
    expect(out).not.toContain("more words");
    const parsed = JSON.parse(out);
    expect(parsed.baseline.total).toBe(1);
    expect(parsed.intervention.total).toBe(1);
    expect(parsed.nudges.outline_first.accepted).toBe(1);
    expect(parsed.labelAgreement.agree).toBe(1);
  });
});
