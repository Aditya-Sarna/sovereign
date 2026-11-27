export const CATEGORIES = ["lookup", "learning", "substitution", "delegation", "emotional"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Default risk (0-3) when the user has not said otherwise. See docs/taxonomy.md. */
export const DEFAULT_RISK: Record<Category, number> = {
  lookup: 0,
  learning: 0,
  substitution: 2,
  delegation: 2,
  emotional: 2,
};

/** Categories a user can mark as "I want to keep doing this myself". */
export const GOALABLE: Category[] = ["substitution", "delegation", "emotional", "lookup"];

export type Lang = "en" | "es" | "fr" | "zh";
export const LANGS: Lang[] = ["en", "es", "fr", "zh"];
