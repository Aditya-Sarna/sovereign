import { CATEGORIES, type Category } from "./taxonomy";
import type { CopyRecord, QueryRecord, Settings } from "./types";

export const DAY = 24 * 3600 * 1000;

export interface Indicators {
  total: number;
  mix: Record<Category, number>; // shares 0..1
  counts: Record<Category, number>;
  firstResortRate: number; // of substitution queries
  draftShare: number;
  medianLength: number;
  lateNightEmotional: number;
  unverifiedCopies: number;
  highRiskStreakDays: number;
  relianceIndex: number; // 0..100
  relianceParts: { category: Category; weight: number; share: number }[];
}

/** Weight of a category in the reliance index, from the user's own goals. */
export function weightFor(cat: Category, settings: Settings): number {
  if (settings.goals.includes(cat)) return 1;
  if (cat === "emotional" && !settings.emotionalFeatures) return 0;
  return cat === "substitution" || cat === "delegation" ? 0.25 : 0;
}

export function compute(records: QueryRecord[], copies: CopyRecord[], settings: Settings, now = Date.now()): Indicators {
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  for (const r of records) counts[r.category]++;
  const total = records.length;
  const mix = Object.fromEntries(CATEGORIES.map((c) => [c, total ? counts[c] / total : 0])) as Record<Category, number>;
  const subs = records.filter((r) => r.category === "substitution");
  const lengths = records.map((r) => r.length).sort((a, b) => a - b);
  const lateNight = records.filter((r) => {
    const h = new Date(r.ts).getHours();
    return r.category === "emotional" && (h >= 23 || h < 5);
  }).length;
  // streak of consecutive days (ending today) with any goal-category query
  let streak = 0;
  for (let d = 0; d < 60; d++) {
    const start = startOfDay(now) - d * DAY;
    const hit = records.some((r) => r.ts >= start && r.ts < start + DAY && settings.goals.includes(r.category));
    if (!hit) break;
    streak++;
  }
  const parts = CATEGORIES.map((c) => ({ category: c, weight: weightFor(c, settings), share: mix[c] })).filter(
    (p) => p.weight > 0,
  );
  const relianceIndex = Math.round(100 * parts.reduce((s, p) => s + p.weight * p.share, 0));
  return {
    total,
    mix,
    counts,
    firstResortRate: subs.length ? subs.filter((r) => r.firstResort).length / subs.length : 0,
    draftShare: total ? records.filter((r) => r.hasDraft).length / total : 0,
    medianLength: lengths.length ? lengths[Math.floor(lengths.length / 2)] : 0,
    lateNightEmotional: lateNight,
    unverifiedCopies: copies.filter((c) => c.followedUp === false).length,
    highRiskStreakDays: streak,
    relianceIndex,
    relianceParts: parts,
  };
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Baseline = the first `baselineDays` after install; current = the last 7 days. */
export function windows(settings: Settings, now = Date.now()) {
  const baselineEnd = settings.installedAt + settings.baselineDays * DAY;
  return {
    inBaseline: now < baselineEnd,
    baseline: [settings.installedAt, baselineEnd] as const,
    current: [now - 7 * DAY, now] as const,
  };
}
