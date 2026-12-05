# Methods and limitations

## Classifier

* **Model.** Multinomial logistic regression over hashed features: character 2–4-grams, CJK unigrams, word unigrams and bigrams, FNV-1a hashed into 32,768 dimensions, binary and L2-normalised. Weights are quantised to int8 (213 KB), so it runs in about 0.1 ms per message on a laptop, offline. The feature code exists twice, in `model/features.py` and `extension/src/core/features.ts`; a parity test checks they match hash for hash and logit for logit.
* **Rules layer.** When the model's confidence is below 0.5, a few high-precision phrases ("don't give me the answer", "should I…", "I feel so lonely" in the four languages) can decide the label.
* **Real-message training (5 December).** 787 real WildChat messages (from people not in the test set), labelled by qwen2.5:14b, added to the templates at equal weight. Agreement with an independent rater on 400 other real messages rose from 43% to 65%; see `model/realworld/report.md`.
* **Training data.** 2,542 synthetic prompts generated from category templates in EN, ES, FR and ZH (`model/data/templates.py`), with light augmentation (greetings, casing, dropped punctuation). No real user data.
* **Evaluation.**
  * *Dev set v1*: 160 hand-written prompts. It was inspected during development, so it is not a clean estimate. Shipped accuracy: 0.85.
  * *Test set v2*: 120 hand-written prompts, written before the final template expansion and used once. Templates-only accuracy: EN 1.00, ES 0.93, FR 0.83, ZH 0.93; 0.925 overall. See `classifier-report.md` for per-class results and errors.
* **Why not an embedding model?** A multilingual sentence encoder (for example multilingual-E5-small) would likely generalise better, but means a download of over 100 MB, a WebGPU/WASM runtime in the extension, and slower cold starts. The linear model meets the brief's targets in 0.2 MB. The classifier interface (`Classifier.classify`) is the only thing an embedding model would need to implement, so swapping later is cheap.

## Honest limits of these numbers

1. **Same author for templates and test prompts.** The test prompts share my phrasing habits, so 0.925 (0.892 for the shipped model, which also learned from real messages) is optimistic. Expect lower accuracy on real users' messy, long, multi-part prompts.
2. **No inter-rater agreement yet.** All labels come from one person. The taxonomy needs the two-rater kappa study in the pilot protocol before any accuracy number is meaningful.
3. **Short test sets.** Six prompts per class per language: one error moves accuracy by 3 points.
4. **Native-speaker review pending.** The ES, FR and ZH interface strings and training templates were written by a fluent non-native author and need native review before public release.
5. **Site adapters are fragile.** Selectors for six sites with generic fallbacks; a site redesign can silently stop capture. The dashboard shows "no messages recorded" in that case. A health check in CI against live sites is not possible without accounts.

## Indicators and nudges

See `taxonomy.md` and `recommendations.md`. The reliance index is a transparent weighted share (goal categories weight 1, other higher-risk categories 0.25, emotional 0 unless opted in), always shown with its parts. It describes behaviour, not cognitive skill: a drop is not proof of better thinking.
