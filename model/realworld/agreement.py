"""Compare the shipped classifier with every rater on the WildChat real-world sample.

Inputs (all in this folder):
  classifier_predictions.jsonl   from extension/scripts/classify-realworld.ts
  rater_*.jsonl                  model raters: {"id", "label"} per line (see label_with_ollama.py)
  human/*.json                   files downloaded from the site's /label page
Output: report.md (accuracy and Cohen's kappa, per language, plus the confusion matrix and disagreements).

Messages a rater marked "unclear" are left out of that rater's comparisons.
"""
import json
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
CATS = ["lookup", "learning", "substitution", "delegation", "emotional"]


def kappa(a: list[str], b: list[str]) -> float:
    n = len(a)
    if n == 0:
        return float("nan")
    po = sum(x == y for x, y in zip(a, b, strict=True)) / n
    ca, cb = Counter(a), Counter(b)
    pe = sum(ca[k] * cb[k] for k in set(a) | set(b)) / (n * n)
    return 1.0 if pe == 1 else (po - pe) / (1 - pe)


def load() -> tuple[dict, dict, dict]:
    sample = {json.loads(line)["id"]: json.loads(line) for line in (HERE / "wildchat_sample.jsonl").read_text().splitlines() if line}
    clf = {json.loads(line)["id"]: json.loads(line)["category"] for line in (HERE / "classifier_predictions.jsonl").read_text().splitlines() if line}
    raters: dict[str, dict[str, str]] = {}
    for f in sorted(HERE.glob("rater_*.jsonl")):
        raters[f.stem.removeprefix("rater_")] = {json.loads(line)["id"]: json.loads(line)["label"] for line in f.read_text().splitlines() if line}
    for f in sorted((HERE / "human").glob("*.json")) if (HERE / "human").exists() else []:
        d = json.loads(f.read_text())
        name = f"human:{d.get('rater', 'anon')}:set{d.get('set')}"
        raters[name] = {x["id"]: x["label"] for x in d["labels"]}
    return sample, clf, raters


def main() -> None:
    sample, clf, raters = load()
    lines = ["# Sovereign on real messages (WildChat sample)", "",
             f"{len(sample)} first messages from WildChat-1M (ODC-BY), 100 each in English, Spanish, French and Chinese.",
             "Each rater's labels are compared with the shipped classifier (model + rules). Messages a rater marked",
             "\"unclear\" are left out. Model raters are local open models, not people: treat them as a second opinion.", ""]
    lines += ["| Rater | Labelled | Agrees with classifier | Cohen's kappa | EN | ES | FR | ZH |", "| --- | --- | --- | --- | --- | --- | --- | --- |"]
    for name, lab in raters.items():
        ids = [i for i in lab if i in clf and lab[i] in CATS]
        a = [lab[i] for i in ids]
        b = [clf[i] for i in ids]
        acc = sum(x == y for x, y in zip(a, b, strict=True)) / max(1, len(ids))
        per = {}
        for lang in ("en", "es", "fr", "zh"):
            li = [i for i in ids if sample[i]["lang"] == lang]
            per[lang] = f"{sum(lab[i] == clf[i] for i in li) / len(li):.2f}" if li else "–"
        lines.append(f"| {name} | {len(ids)} | {acc:.2f} | {kappa(a, b):.2f} | {per['en']} | {per['es']} | {per['fr']} | {per['zh']} |")
    names = list(raters)
    if len(names) >= 2:
        lines += ["", "## Agreement between raters", "", "| Raters | Both labelled | Agree | Cohen's kappa |", "| --- | --- | --- | --- |"]
        for i in range(len(names)):
            for j in range(i + 1, len(names)):
                x, y = raters[names[i]], raters[names[j]]
                ids = [k for k in x if k in y and x[k] in CATS and y[k] in CATS]
                if ids:
                    a, b = [x[k] for k in ids], [y[k] for k in ids]
                    lines.append(f"| {names[i]} vs {names[j]} | {len(ids)} | {sum(p == q for p, q in zip(a, b, strict=True)) / len(ids):.2f} | {kappa(a, b):.2f} |")
    for name, lab in raters.items():
        conf = defaultdict(Counter)
        for i, l in lab.items():
            if i in clf and l in CATS:
                conf[l][clf[i]] += 1
        lines += ["", f"## Confusion: {name} (rows) vs classifier (columns)", "", "| | " + " | ".join(CATS) + " |", "|" + " --- |" * (len(CATS) + 1)]
        for r in CATS:
            lines.append(f"| {r} | " + " | ".join(str(conf[r][c]) for c in CATS) + " |")
    (HERE / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[:12 + len(raters)]))


if __name__ == "__main__":
    main()
