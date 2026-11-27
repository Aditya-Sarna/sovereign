import type { Lang } from "../core/taxonomy";
import en from "./en.json";
import es from "./es.json";
import fr from "./fr.json";
import zh from "./zh.json";

export const MESSAGES: Record<Lang, Record<string, string>> = { en, es, fr, zh };

export function resolveLang(pref: Lang | "auto", nav = typeof navigator !== "undefined" ? navigator.language : "en"): Lang {
  if (pref !== "auto") return pref;
  const base = (nav || "en").toLowerCase().slice(0, 2);
  return (["en", "es", "fr", "zh"] as Lang[]).includes(base as Lang) ? (base as Lang) : "en";
}

export function t(lang: Lang, key: string, ...subs: string[]): string {
  let s = MESSAGES[lang][key] ?? MESSAGES.en[key] ?? key;
  subs.forEach((v, i) => {
    s = s.replace(`$${i + 1}`, v);
  });
  return s;
}
