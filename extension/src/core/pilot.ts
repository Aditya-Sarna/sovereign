// Aggregate, text-free summary for research pilots. The participant sees the file before sending it.
import { compute, DAY, startOfDay } from "./indicators";
import { CATEGORIES } from "./taxonomy";
import type { CopyRecord, NudgeRecord, QueryRecord, Settings } from "./types";

export function pilotSummary(q: QueryRecord[], copies: CopyRecord[], nudges: NudgeRecord[], s: Settings, now = Date.now()) {
  const days: Record<string, Record<string, number>> = {};
  for (const r of q) {
    const d = new Date(startOfDay(r.ts)).toISOString().slice(0, 10);
    days[d] ??= Object.fromEntries([...CATEGORIES.map((c) => [c, 0]), ["firstResort", 0], ["withDraft", 0]]);
    days[d][r.category]++;
    if (r.firstResort) days[d].firstResort++;
    if (r.hasDraft) days[d].withDraft++;
  }
  const baselineEnd = s.installedAt + s.baselineDays * DAY;
  const phase = (ts: number) => (ts < baselineEnd ? "baseline" : "intervention");
  const byPhase = (p: string) => compute(q.filter((r) => phase(r.ts) === p), copies.filter((c) => phase(c.ts) === p), s, now);
  const strip = (i: ReturnType<typeof compute>) => ({ ...i, relianceParts: undefined });
  const rated = q.filter((r) => r.agree !== undefined);
  return {
    schema: "sovereign-pilot-summary/1",
    generatedAt: new Date(now).toISOString(),
    goals: s.goals,
    settings: { maxNudgesPerDay: s.maxNudgesPerDay, baselineDays: s.baselineDays, emotionalFeatures: s.emotionalFeatures },
    languages: Object.fromEntries(["en", "es", "fr", "zh"].map((l) => [l, q.filter((r) => r.lang === l).length])),
    daily: days,
    baseline: strip(byPhase("baseline")),
    intervention: strip(byPhase("intervention")),
    nudges: Object.fromEntries(
      ["outline_first", "decide_first", "verify_one_claim", "signpost"].map((k) => {
        const ns = nudges.filter((n) => n.kind === k);
        return [k, { shown: ns.length, accepted: ns.filter((n) => n.response === "accepted").length,
          dismissed: ns.filter((n) => n.response === "dismissed").length,
          snoozed: ns.filter((n) => n.response === "snoozed_category").length,
          disabled: ns.filter((n) => n.response === "disabled").length }];
      }),
    ),
    labelAgreement: { rated: rated.length, agree: rated.filter((r) => r.agree).length,
      byCategory: Object.fromEntries(CATEGORIES.map((c) => {
        const rc = rated.filter((r) => r.category === c);
        return [c, { rated: rc.length, agree: rc.filter((r) => r.agree).length }];
      })) },
  };
}
