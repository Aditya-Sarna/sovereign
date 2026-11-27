import { vectorize } from "./features";
import { detectLang } from "./lang";
import { CATEGORIES, type Category, type Lang } from "./taxonomy";

export interface ModelJson {
  version: number;
  dim: number;
  classes: string[];
  scale: number[];
  bias: number[];
  weights_int8_b64: string;
}

export interface Classification {
  category: Category;
  probs: Record<Category, number>;
  confidence: number;
  lang: Lang;
  source: "model" | "rule";
  hasDraft: boolean;
}

function b64ToInt8(b64: string): Int8Array {
  const bin = atob(b64);
  const out = new Int8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = (bin.charCodeAt(i) << 24) >> 24;
  return out;
}

// High-precision cues used only when the model is unsure.
const RULES: { cat: Category; re: RegExp }[] = [
  { cat: "learning", re: /(don'?t (give|tell) me the (answer|solution)|hints?,? not the (answer|solution)|i want to (do|solve|write) it myself|quiz me|sin darme (las )?respuestas|no me des la soluci[oó]n|sans (me )?donner (la|les) (réponse|solution)|别(直接)?给(我)?答案|我自己(来)?(改|写|做))/iu },
  { cat: "emotional", re: /(i feel (so )?(lonely|alone|sad|empty|hopeless)|me siento (muy )?(sol[oa]|triste|vac[ií][oa])|je me sens (tellement )?(seule?|triste|vide)|我(好|很|觉得)?(孤独|难过|空虚))/iu },
  { cat: "delegation", re: /^(should i|do i|tell me (if|whether) i should|¿?deber[ií]a|est-ce que je (dois|devrais)|我(应该|该不该|要不要))/iu },
];

const DRAFT_CUES = /(here(?:'s| is) my|my draft|i wrote|this is what i have|mi borrador|escrib[ií]|voici mon|j'ai écrit|这是我(写)?的|我写了)/iu;

export class Classifier {
  private w: Int8Array;
  private readonly dim: number;
  private readonly classes: Category[];

  constructor(private readonly model: ModelJson) {
    this.w = b64ToInt8(model.weights_int8_b64);
    this.dim = model.dim;
    this.classes = model.classes as Category[];
    if (this.w.length !== this.dim * this.classes.length) throw new Error("model weights have the wrong size");
    for (const c of this.classes) if (!CATEGORIES.includes(c)) throw new Error(`unknown class ${c}`);
  }

  logits(text: string): number[] {
    const v = vectorize(text);
    return this.classes.map((_, k) => {
      let s = 0;
      const off = k * this.dim;
      for (const [i, x] of v) s += x * this.w[off + i];
      return s * this.model.scale[k] + this.model.bias[k];
    });
  }

  classify(text: string): Classification {
    const z = this.logits(text);
    const m = Math.max(...z);
    const e = z.map((x) => Math.exp(x - m));
    const sum = e.reduce((a, b) => a + b, 0);
    const probs = Object.fromEntries(this.classes.map((c, k) => [c, e[k] / sum])) as Record<Category, number>;
    let category = this.classes[z.indexOf(m)];
    let confidence = probs[category];
    let source: Classification["source"] = "model";
    if (confidence < 0.5) {
      const rule = RULES.find((r) => r.re.test(text));
      if (rule) {
        category = rule.cat;
        confidence = Math.max(probs[rule.cat], 0.5);
        source = "rule";
      }
    }
    return { category, probs, confidence, lang: detectLang(text), source, hasDraft: text.length > 600 || DRAFT_CUES.test(text) };
  }
}
