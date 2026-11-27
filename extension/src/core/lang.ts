import type { Lang } from "./taxonomy";

const STOP: Record<Exclude<Lang, "zh">, string[]> = {
  en: ["the", "and", "is", "you", "my", "to", "of", "what", "how", "should", "i", "it", "for", "this", "can", "me"],
  es: ["el", "la", "de", "que", "y", "en", "mi", "es", "por", "para", "cómo", "qué", "me", "una", "un", "los", "debería", "las", "con", "pero", "muy", "estoy", "soy", "tengo", "puedo", "sobre", "del", "al", "lo", "se", "su", "porque"],
  fr: ["le", "la", "de", "et", "est", "je", "mon", "ma", "que", "pour", "pas", "une", "des", "les", "tu", "moi", "est-ce", "me", "te", "se", "ce", "suis", "sur", "avec", "dans", "du", "au", "il", "elle", "nous", "vous", "ne", "mais", "très", "tellement", "comment", "pourquoi"],
};

/** Script + stop-word language guess. Returns "en" when unsure. */
export function detectLang(text: string): Lang {
  const cjk = (text.match(/[㐀-鿿]/g) ?? []).length;
  if (cjk >= 2 && cjk / Math.max(1, text.replace(/\s/g, "").length) > 0.2) return "zh";
  const words = text.toLowerCase().match(/[\p{L}'-]+/gu) ?? [];
  let best: Lang = "en";
  let bestScore = 0;
  for (const [lang, list] of Object.entries(STOP) as [Lang, string[]][]) {
    const set = new Set(list);
    let score = words.filter((w) => set.has(w)).length;
    if (lang === "es" && /[ñ¿¡]/.test(text)) score += 2;
    if (lang === "fr" && /[çœ]|\b(qu'|c'est|j'ai|n'|l')/.test(text.toLowerCase())) score += 2;
    if (score > bestScore) {
      best = lang;
      bestScore = score;
    }
  }
  return best;
}
