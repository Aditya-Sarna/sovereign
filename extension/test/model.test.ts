import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Classifier, type ModelJson } from "../src/core/classifier";
import { featureStrings, fnv1a, normalize, vectorize } from "../src/core/features";
import { detectLang } from "../src/core/lang";

const OUT = join(__dirname, "..", "..", "model", "out");
const model = JSON.parse(readFileSync(join(OUT, "model.json"), "utf8")) as ModelJson;
const parity = JSON.parse(readFileSync(join(OUT, "parity.json"), "utf8"));
const held = JSON.parse(readFileSync(join(OUT, "heldout.json"), "utf8"));
const clf = new Classifier(model);

describe("parity with the Python training code", () => {
  for (const p of parity) {
    it(`matches for ${JSON.stringify(p.text)}`, () => {
      expect(normalize(p.text)).toBe(p.normalized);
      expect(featureStrings(p.text).slice(0, 40)).toEqual(p.features);
      expect(featureStrings(p.text).slice(0, 40).map(fnv1a)).toEqual(p.hashes);
      expect([...vectorize(p.text).keys()].sort((a, b) => a - b)).toEqual(p.indices);
      clf.logits(p.text).forEach((z, i) => expect(z).toBeCloseTo(p.logits[i], 4));
    });
  }
});

function accuracy(rows: { text: string; label: string; lang: string }[], lang?: string) {
  const r = rows.filter((x) => !lang || x.lang === lang);
  return r.filter((x) => clf.classify(x.text).category === x.label).length / r.length;
}

describe("shipped classifier (model + rules) on hand-written prompts", () => {
  it("test set v2 meets targets", () => {
    const report = Object.fromEntries(["en", "es", "fr", "zh"].map((l) => [l, accuracy(held.test_v2, l)]));
    console.log("test_v2 accuracy", report, "all", accuracy(held.test_v2));
    expect(report.en).toBeGreaterThanOrEqual(0.7);
    for (const l of ["es", "fr", "zh"]) expect(report[l]).toBeGreaterThanOrEqual(0.65);
  });
  it("dev set v1 does not regress", () => {
    const a = accuracy(held.dev_v1);
    console.log("dev_v1 accuracy", a);
    expect(a).toBeGreaterThanOrEqual(0.75);
  });
  it("is fast", () => {
    const t0 = performance.now();
    for (let i = 0; i < 200; i++) clf.classify("write my essay on photosynthesis for tomorrow please, 1000 words");
    expect((performance.now() - t0) / 200).toBeLessThan(5);
  });
  it("flags drafts", () => {
    expect(clf.classify("here is my draft, what are the weak points?").hasDraft).toBe(true);
  });
});

describe("language detection", () => {
  it.each([
    ["should I quit my job?", "en"], ["¿debería dejar mi trabajo?", "es"], ["est-ce que je devrais déménager ?", "fr"],
    ["我应该辞职吗", "zh"], ["c'est quoi la photosynthèse", "fr"],
    ["je me sens tellement seule ce soir", "fr"], ["me siento muy sola esta noche", "es"], ["tell me how to fix this", "en"],
    ["can you help me with my essay", "en"], ["puedes ayudarme con mi tarea", "es"],
  ])("%s -> %s", (text, lang) => expect(detectLang(text)).toBe(lang));
});
