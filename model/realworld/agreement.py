"""How accurate is Sovereign on real messages? Compares the classifier with independent raters on the WildChat test set.

Inputs (this folder):
  wildchat_sample.jsonl            the test messages (100 per language, from people not in the training file)
  predictions_<version>.jsonl      the shipped classifier (model + rules) per version, from extension/scripts/classify-realworld.ts
  rater_<model>.jsonl              labels from a local model; train_rater says which one labelled the training data
  human/*.json                     files from the site's /label page, when people send them
Output: report.md, shown on the website at /accuracy.

Messages a rater marked "unclear" are left out of that rater's comparisons.
"""
import json
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
CATS = ["lookup", "learning", "substitution", "delegation", "emotional"]
NAMES = {"lookup": "Looking things up", "learning": "Learning with help", "substitution": "AI does the work",
         "delegation": "AI makes the decision", "emotional": "Emotional support"}
LANGS = {"en": "English", "es": "Spanish", "fr": "French", "zh": "Chinese"}
TRAIN_RATER = "qwen2.5_14b"  # also labelled wildchat_train.jsonl, so it is not independent of the retrained model
VERSIONS = [("before", "Templates only (before)"), ("after", "Templates + real messages (after)")]


def jl(path: Path) -> list[dict]:
    return [json.loads(x) for x in path.read_text(encoding="utf-8").split("\n") if x.strip()]


def kappa(a: list[str], b: list[str]) -> float:
    n = len(a)
    if not n:
        return float("nan")
    po = sum(x == y for x, y in zip(a, b, strict=True)) / n
    ca, cb = Counter(a), Counter(b)
    pe = sum(ca[k] * cb[k] for k in set(a) | set(b)) / (n * n)
    return 1.0 if pe == 1 else (po - pe) / (1 - pe)


def compare(x: dict, y: dict, ids: list[str]) -> tuple[int, float, float]:
    keep = [i for i in ids if x.get(i) in CATS and y.get(i) in CATS]
    a, b = [x[i] for i in keep], [y[i] for i in keep]
    acc = sum(p == q for p, q in zip(a, b, strict=True)) / max(1, len(keep))
    return len(keep), acc, kappa(a, b)


def main() -> None:
    sample = {r["id"]: r for r in jl(HERE / "wildchat_sample.jsonl")}
    ids = list(sample)
    raters = {f.stem.removeprefix("rater_"): {r["id"]: r["label"] for r in jl(f)} for f in sorted(HERE.glob("rater_*.jsonl"))}
    for f in sorted((HERE / "human").glob("*.json")) if (HERE / "human").exists() else []:
        d = json.loads(f.read_text())
        raters[f"person {d.get('rater', 'anon')} (set {d.get('set')})"] = {x["id"]: x["label"] for x in d["labels"]}
    preds = {v: {r["id"]: r["category"] for r in jl(HERE / f"predictions_{v}.jsonl")} for v, _ in VERSIONS if (HERE / f"predictions_{v}.jsonl").exists()}
    independent = [r for r in raters if r != TRAIN_RATER]
    main_rater = independent[0] if independent else TRAIN_RATER

    L = ["# How accurate is Sovereign on real messages?", ""]
    if preds and main_rater in raters:
        n, acc_b, k_b = compare(preds.get("before", {}), raters[main_rater], ids)
        n2, acc_a, k_a = compare(preds.get("after", {}), raters[main_rater], ids)
        ceil = compare(raters[main_rater], raters.get(TRAIN_RATER, {}), ids) if TRAIN_RATER in raters else None
        L += [f"On {len(ids)} real messages that real people sent to a chatbot, Sovereign now files **{acc_a:.0%}** the same way as an "
              f"independent rater (it was **{acc_b:.0%}** before it learned from real messages)."
              + (f" The two model raters agree with each other on {ceil[1]:.0%} of messages (kappa {ceil[2]:.2f}), so that is about as high as this can go." if ceil else ""), "",
              "Both raters are open AI models running on a laptop, not people. A study with human raters is still to do: the [Help measure](/label) page collects human labels for it.", ""]
    L += ["## How this was measured", "",
          f"- **Messages:** {len(ids)} first messages from WildChat-1M, a public dataset of real chatbot conversations (Zhao et al., 2024, ODC-BY), "
          "100 each in English, Spanish, French and Chinese, picked from all over the dataset with at most one message per person.",
          "- **Raters:** local open models running on a laptop, given the same five definitions a person gets on the [Help measure](/label) page. "
          "They are not people, so treat them as a second opinion. Messages a rater could not decide are left out.",
          f"- **Training on real messages:** the classifier also learned from {sum(1 for f in HERE.glob('train_labels_*.jsonl') for r in jl(f) if r['label'] in CATS)} other WildChat messages (of 800 fetched; the labelling model marked the rest unclear), from different people, "
          f"labelled by {TRAIN_RATER.replace('_', ':')}. Because that model also labelled the training data, the fair score is against "
          f"{main_rater.replace('_', ':')}, which never saw it.",
          "- **Kappa** corrects agreement for luck: 0 is chance, 1 is perfect, and above 0.4 is usually called moderate.", ""]

    L += ["## Results", "", "| Classifier | Rater | Messages | Agrees | Kappa | " + " | ".join(LANGS.values()) + " |",
          "| --- | --- | --- | --- | --- |" + " --- |" * len(LANGS)]
    for v, label in VERSIONS:
        if v not in preds:
            continue
        for r in [main_rater] + [x for x in raters if x != main_rater]:
            n, acc, k = compare(preds[v], raters[r], ids)
            per = [f"{compare(preds[v], raters[r], [i for i in ids if sample[i]['lang'] == lg])[1]:.0%}" for lg in LANGS]
            note = " (also labelled the training data)" if r == TRAIN_RATER and v == "after" else ""
            L.append(f"| {label} | {r.replace('_', ':')}{note} | {n} | {acc:.0%} | {k:.2f} | " + " | ".join(per) + " |")
    names = list(raters)
    if len(names) >= 2:
        L += ["", "## How much the two model raters agree with each other", "", "| Raters | Messages | Agree | Kappa |", "| --- | --- | --- | --- |"]
        for i in range(len(names)):
            for j in range(i + 1, len(names)):
                n, acc, k = compare(raters[names[i]], raters[names[j]], ids)
                L.append(f"| {names[i].replace('_', ':')} and {names[j].replace('_', ':')} | {n} | {acc:.0%} | {k:.2f} |")
    if "after" in preds and main_rater in raters:
        conf = defaultdict(Counter)
        for i in ids:
            if raters[main_rater].get(i) in CATS:
                conf[raters[main_rater][i]][preds["after"][i]] += 1
        L += ["", f"## Where it still goes wrong", "", f"Rows: what {main_rater.replace('_', ':')} said. Columns: what Sovereign said.", "",
              "| | " + " | ".join(NAMES[c] for c in CATS) + " |", "|" + " --- |" * (len(CATS) + 1)]
        for r in CATS:
            L.append(f"| **{NAMES[r]}** | " + " | ".join(str(conf[r][c]) for c in CATS) + " |")
    L += ["", "## Limits", "",
          "- Model raters are not people. The [Help measure](/label) page lets anyone label these same messages, and their files will be added here.",
          "- One set of 400 messages: a difference of a few points between versions is within noise.",
          "- Real messages are mostly lookups and requests for work, so the rarer kinds have few examples: the raters found only a handful of "
          "life decisions and emotional messages, and Sovereign missed most of them. Its hand-written tests for those kinds still pass, but on real data they are unproven.",
          "- \"Learning with help\" is the weakest kind: it is often filed as \"AI does the work\", so the weekly picture can overstate hand-offs.",
          "- Earlier figures on this site (92.5% on hand-written test prompts) were written by the same person as the training examples, and are optimistic.",
          "", "Reproduce: `model/realworld/fetch_wildchat.py`, `label_with_ollama.py`, `model/train.py`, `extension/scripts/classify-realworld.ts`, then `agreement.py`."]
    (HERE / "report.md").write_text("\n".join(L) + "\n", encoding="utf-8")
    print("\n".join(L[:4]))


if __name__ == "__main__":
    main()
