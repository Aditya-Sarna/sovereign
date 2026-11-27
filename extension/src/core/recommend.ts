// Transparent, rule-based nudges. Every rule is listed in docs/recommendations.md.
import { DAY, startOfDay, windows } from "./indicators";
import type { Category } from "./taxonomy";
import type { NudgeKind, NudgeRecord, QueryRecord, Settings } from "./types";

export interface Nudge {
  kind: NudgeKind;
  category: Category | null;
  messageKey: string; // i18n key
  evidenceKey: string; // i18n key for the one-line "why"
}

const MIN_GAP_MS = 2 * 3600 * 1000;

export interface Context {
  record: QueryRecord;
  recent: QueryRecord[]; // last 7 days, including record
  nudgesToday: NudgeRecord[];
  lastNudge: NudgeRecord | null;
  settings: Settings;
  now: number;
}

export function blockedReason(ctx: Context): string | null {
  const s = ctx.settings;
  if (s.paused) return "paused";
  if (!s.nudgesEnabled) return "disabled";
  if (windows(s, ctx.now).inBaseline) return "baseline";
  if (ctx.nudgesToday.length >= s.maxNudgesPerDay) return "daily_cap";
  if (ctx.lastNudge && ctx.now - ctx.lastNudge.ts < MIN_GAP_MS) return "too_soon";
  const snooze = s.snoozedUntil[ctx.record.category];
  if (snooze && snooze > ctx.now) return "snoozed";
  return null;
}

export function decide(ctx: Context): Nudge | null {
  const { record: r, settings: s } = ctx;
  if (blockedReason(ctx)) return null;
  const goal = s.goals.includes(r.category);

  if (r.category === "emotional" && s.emotionalFeatures) {
    const h = new Date(r.ts).getHours();
    if (h >= 23 || h < 5) {
      return { kind: "signpost", category: "emotional", messageKey: "nudge_signpost", evidenceKey: "why_signpost" };
    }
    return null; // never nudge someone away from support during the day
  }
  if (r.category === "substitution" && goal && r.firstResort && !r.hasDraft) {
    return { kind: "outline_first", category: r.category, messageKey: "nudge_outline_first", evidenceKey: "why_outline_first" };
  }
  if (r.category === "delegation") {
    const since = ctx.now - 3 * DAY;
    const n = ctx.recent.filter((q) => q.category === "delegation" && q.ts >= since).length;
    if (goal || n >= 3) {
      return { kind: "decide_first", category: r.category, messageKey: "nudge_decide_first", evidenceKey: "why_decide_first" };
    }
  }
  return null;
}

export function verifyNudge(unverifiedToday: number, ctx: Omit<Context, "record"> & { record?: QueryRecord }): Nudge | null {
  if (unverifiedToday < 3) return null;
  const fake = { ...(ctx.record ?? ({} as QueryRecord)), category: "lookup" as Category };
  if (blockedReason({ ...ctx, record: fake } as Context)) return null;
  return { kind: "verify_one_claim", category: null, messageKey: "nudge_verify", evidenceKey: "why_verify" };
}

export function dayStart(now: number): number {
  return startOfDay(now);
}
