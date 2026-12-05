"""Generate data, train the on-device classifier, evaluate, export weights.

    uv run python train.py            # writes out/model.json, out/report.md, out/parity.json

Training: synthetic template data (data/templates.py). Evaluation: the hand-written
held-out set (data/heldout.py), never used for training or tuning.
"""

from __future__ import annotations

import base64
import itertools
import json
import random
import re
import sys
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix, f1_score

sys.path.insert(0, str(Path(__file__).parent))
from data.heldout import HELDOUT  # noqa: E402
from data.test_v2 import TEST  # noqa: E402
from data.templates import SLOTS, TEMPLATES  # noqa: E402
from features import DIM, feature_strings, fnv1a, normalize, vectorize  # noqa: E402

CLASSES = ["lookup", "learning", "substitution", "delegation", "emotional"]
LANGS = ["en", "es", "fr", "zh"]
OUT = Path(__file__).parent / "out"
PREFIX = {"en": ["", "", "hey ", "pls ", "quick question: ", "ok so ", "hi! "],
          "es": ["", "", "oye ", "porfa ", "una pregunta: ", "hola, "],
          "fr": ["", "", "salut ", "stp ", "petite question : ", "bonjour, "],
          "zh": ["", "", "你好，", "请问", "麻烦", "问一下，"]}


def expand(lang: str, tpl: str, rng: random.Random, k: int) -> list[str]:
    names = re.findall(r"\{(\w+)\}", tpl)
    if not names:
        return [tpl]
    pools = [SLOTS[lang][n] for n in names]
    combos = list(itertools.product(*pools))
    rng.shuffle(combos)
    out = []
    for combo in combos[:k]:
        s = tpl
        for n, v in zip(names, combo, strict=True):
            s = s.replace("{" + n + "}", v, 1)
        out.append(s)
    return out


def augment(s: str, lang: str, rng: random.Random) -> str:
    s = rng.choice(PREFIX[lang]) + s
    r = rng.random()
    if r < 0.15:
        s = s.rstrip("?？!.")
    elif r < 0.25 and lang != "zh":
        s = s.capitalize()
    elif r < 0.3 and lang != "zh":
        s = s.upper()
    return s


def build_train(seed: int = 7, per_template: int = 12) -> list[tuple[str, str, str]]:
    rng = random.Random(seed)
    rows = []
    for lang in LANGS:
        for cls in CLASSES:
            for tpl in TEMPLATES[lang][cls]:
                for s in expand(lang, tpl, rng, per_template):
                    rows.append((augment(s, lang, rng), cls, lang))
    rng.shuffle(rows)
    return rows


REAL = Path(__file__).parent / "realworld"
REAL_WEIGHT = 1.0  # one real message counts as much as one template sentence (chosen by 5-fold cross-validation on the training messages only)


def build_real() -> list[tuple[str, str, str]]:
    """Real WildChat messages (wildchat_train.jsonl: different people from the test sample), labelled by a local
    model (train_labels_*.jsonl). Messages it marked "unclear" are left out. Empty if the files are not there."""
    texts = REAL / "wildchat_train.jsonl"
    labels = sorted(REAL.glob("train_labels_*.jsonl"))
    if not texts.exists() or not labels:
        return []
    lab = {json.loads(x)["id"]: json.loads(x)["label"] for x in labels[0].read_text(encoding="utf-8").split("\n") if x}
    rows = [json.loads(x) for x in texts.read_text(encoding="utf-8").split("\n") if x]
    return [(r["text"], lab[r["id"]], r["lang"]) for r in rows if lab.get(r["id"]) in CLASSES]


def to_matrix(texts: list[str]) -> csr_matrix:
    data, ind, ptr = [], [], [0]
    for t in texts:
        v = vectorize(t)
        for k in sorted(v):
            ind.append(k)
            data.append(v[k])
        ptr.append(len(ind))
    return csr_matrix((np.array(data, dtype=np.float32), np.array(ind), np.array(ptr)), shape=(len(texts), DIM))


def main() -> None:
    OUT.mkdir(exist_ok=True)
    train = build_train()
    real = [] if "--templates-only" in sys.argv else build_real()
    n_templates = len(train)
    train = train + real
    weights = np.array([1.0] * n_templates + [REAL_WEIGHT] * len(real))
    held = [(t, c, lang) for lang in LANGS for c in CLASSES for t in TEST[lang][c]]
    dev = [(t, c, lang) for lang in LANGS for c in CLASSES for t in HELDOUT[lang][c]]
    X = to_matrix([t for t, _, _ in train])
    y = np.array([CLASSES.index(c) for _, c, _ in train])
    clf = LogisticRegression(C=8.0, max_iter=3000, class_weight="balanced")
    clf.fit(X, y, sample_weight=weights)

    W = clf.coef_.astype(np.float32)  # (classes, DIM)
    b = clf.intercept_.astype(np.float32)
    scale = np.abs(W).max(axis=1) / 127.0
    Q = np.clip(np.round(W / scale[:, None]), -127, 127).astype(np.int8)
    model = {
        "version": 1,
        "dim": DIM,
        "classes": CLASSES,
        "features": {"char_ngrams": [2, 3, 4], "cjk_unigrams": True, "word_unigrams": True, "word_bigrams": True,
                     "hash": "fnv1a32", "value": "binary-l2"},
        "scale": [float(s) for s in scale],
        "bias": [float(x) for x in b],
        "weights_int8_b64": base64.b64encode(Q.tobytes()).decode(),
        "trained_on": {"examples": len(train), "langs": LANGS, "templates": n_templates, "real_messages": len(real),
                       "source": "synthetic templates (data/templates.py)" + (" + real WildChat messages labelled by a local model" if real else "")},
    }
    (OUT / "model.json").write_text(json.dumps(model))

    # Evaluate the QUANTISED model, exactly what ships.
    Xh = to_matrix([t for t, _, _ in held])
    logits = Xh @ (Q.astype(np.float32) * scale[:, None]).T + b
    pred = logits.argmax(axis=1)
    yh = np.array([CLASSES.index(c) for _, c, _ in held])
    Xd = to_matrix([t for t, _, _ in dev])
    dpred = (Xd @ (Q.astype(np.float32) * scale[:, None]).T + b).argmax(axis=1)
    dacc = float((dpred == np.array([CLASSES.index(c) for _, c, _ in dev])).mean())
    lines = ["# Classifier report (model only, quantised int8)", ""]
    lines.append(f"Training examples: {len(train)} ({n_templates} synthetic templates, {len(real)} real messages). Test set v2: {len(held)} hand-written prompts "
                 f"(6 per class per language), written before the final templates and used once. Dev set v1 "
                 f"({len(dev)} prompts, inspected during development) accuracy: {dacc:.3f}.")
    lines.append("")
    lines.append("| Language | Accuracy | Macro-F1 |")
    lines.append("| --- | --- | --- |")
    for lang in LANGS + ["all"]:
        m = np.array([lang == "all" or lg == lang for _, _, lg in held])
        acc = float((pred[m] == yh[m]).mean())
        f1 = f1_score(yh[m], pred[m], average="macro")
        lines.append(f"| {lang} | {acc:.3f} | {f1:.3f} |")
    lines += ["", "```", classification_report(yh, pred, target_names=CLASSES, digits=3),
              "confusion (rows=true, cols=pred, order=" + ",".join(CLASSES) + ")",
              str(confusion_matrix(yh, pred)), "```", "", "## Misclassified", ""]
    for (t, c, lg), p in zip(held, pred, strict=True):
        if CLASSES[p] != c:
            lines.append(f"- [{lg}] {c} -> {CLASSES[p]}: {t}")
    (OUT / "report.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines[:12]))

    # Parity fixture for the TypeScript implementation
    samples = ["Write my essay on the French Revolution!", "¿Debería dejar mi trabajo?",
               "je me sens tellement seule ce soir", "帮我写一篇关于光合作用的论文", "Ｆｕｌｌｗｉｄｔｈ  ＴＥＸＴ’s ok",
               "naïve café — résumé", "x=4 where did I go wrong"]
    parity = [{"text": s, "normalized": normalize(s), "features": feature_strings(s)[:40],
               "hashes": [fnv1a(f) for f in feature_strings(s)[:40]],
               "indices": sorted(vectorize(s)), "logits": [float(x) for x in (to_matrix([s]) @ (Q.astype(np.float32) * scale[:, None]).T + b)[0]]}
              for s in samples]
    (OUT / "parity.json").write_text(json.dumps(parity, ensure_ascii=False, indent=1))
    (OUT / "heldout.json").write_text(json.dumps({"test_v2": [{"text": t, "label": c, "lang": lg} for t, c, lg in held],
                                                  "dev_v1": [{"text": t, "label": c, "lang": lg} for t, c, lg in dev]},
                                                 ensure_ascii=False))
    print(f"model.json: {(OUT / 'model.json').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
