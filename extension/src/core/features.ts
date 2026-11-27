// Feature extraction. MUST match model/features.py exactly (checked by test/parity.test.ts).
export const DIM = 1 << 15;
const WORD = /[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu;
const CJK = /[㐀-鿿豈-﫿]/;
const enc = new TextEncoder();

export function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
}

export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (const b of enc.encode(s)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function featureStrings(text: string): string[] {
  const t = normalize(text);
  const feats: string[] = [];
  const cps = Array.from(` ${t} `);
  for (const n of [2, 3, 4]) {
    for (let i = 0; i + n <= cps.length; i++) feats.push(`c${n}:` + cps.slice(i, i + n).join(""));
  }
  for (const ch of t) if (CJK.test(ch)) feats.push("u:" + ch);
  const words = t.match(WORD) ?? [];
  for (const w of words) feats.push("w:" + w);
  for (let i = 0; i + 1 < words.length; i++) feats.push("b:" + words[i] + "_" + words[i + 1]);
  return feats;
}

export function vectorize(text: string): Map<number, number> {
  const idx = new Set<number>();
  for (const f of featureStrings(text)) idx.add(fnv1a(f) % DIM);
  const v = 1 / Math.sqrt(idx.size || 1);
  return new Map([...idx].map((i) => [i, v]));
}
