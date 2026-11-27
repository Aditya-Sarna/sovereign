import type { Category, Lang } from "./taxonomy";

export interface QueryRecord {
  id?: number;
  ts: number;
  site: string;
  category: Category;
  confidence: number;
  lang: Lang;
  length: number;
  hasDraft: boolean;
  firstResort: boolean;
  /** Only present if the user opted in to keeping text; purged after 7 days. */
  text?: string;
  /** User's verdict in the weekly review: true = label correct. */
  agree?: boolean;
}

export interface CopyRecord {
  id?: number;
  ts: number;
  site: string;
  followedUp?: boolean;
}

export type NudgeKind = "outline_first" | "decide_first" | "verify_one_claim" | "signpost" | "weekly_review";

export interface NudgeRecord {
  id?: number;
  ts: number;
  kind: NudgeKind;
  category: Category | null;
  response?: "accepted" | "dismissed" | "snoozed_category" | "disabled";
}

export interface Settings {
  onboarded: boolean;
  installedAt: number;
  uiLang: Lang | "auto";
  goals: Category[];
  nudgesEnabled: boolean;
  maxNudgesPerDay: number;
  baselineDays: number;
  keepText: boolean;
  emotionalFeatures: boolean;
  trackCopies: boolean;
  snoozedUntil: Partial<Record<Category, number>>;
  disabledSites: string[];
  paused: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  installedAt: 0,
  uiLang: "auto",
  goals: ["substitution", "delegation"],
  nudgesEnabled: true,
  maxNudgesPerDay: 2,
  baselineDays: 7,
  keepText: false,
  emotionalFeatures: false,
  trackCopies: true,
  snoozedUntil: {},
  disabledSites: [],
  paused: false,
};
