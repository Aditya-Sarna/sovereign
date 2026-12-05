// Run the shipped classifier (model + rules, exactly as in the extension) over the WildChat real-world sample.
// Usage (writes realworld/<out>, default classifier_predictions.jsonl): npx esbuild scripts/classify-realworld.ts --bundle --platform=node --outfile=/tmp/x.mjs --format=esm && node /tmp/x.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Classifier, type ModelJson } from "../src/core/classifier";

const root = join(process.cwd(), "..", "model");
const model = JSON.parse(readFileSync(join(root, "out", "model.json"), "utf8")) as ModelJson;
const clf = new Classifier(model);
const rows = readFileSync(join(root, "realworld", "wildchat_sample.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const out = rows.map((r) => {
  const c = clf.classify(r.text);
  return { id: r.id, lang: r.lang, detected: c.lang, category: c.category, confidence: Number(c.confidence.toFixed(3)), source: c.source };
});
const outName = process.argv[2] ?? "classifier_predictions.jsonl";
writeFileSync(join(root, "realworld", outName), out.map((o) => JSON.stringify(o)).join("\n") + "\n");
const count: Record<string, number> = {};
for (const o of out) count[o.category] = (count[o.category] ?? 0) + 1;
console.log(out.length, "classified", count, "lang mismatch", out.filter((o) => o.lang !== o.detected).length);
