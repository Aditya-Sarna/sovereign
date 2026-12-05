# Sovereign

**Website and live demo:** https://sovereign-ai-habits.vercel.app

**A privacy-first browser extension that helps people notice when their use of AI assistants shifts from support to dependency.** It classifies each message you send to ChatGPT, Claude, Gemini, Copilot, Mistral Le Chat or DeepSeek into five categories (lookup, learning, substitution, delegation, emotional). It shows a weekly review against goals you set, and offers at most a couple of gentle, specific suggestions a day. **Everything runs on your device. There is no server.** Interface and classifier in English, Spanish, French and Chinese.

| Part | Where |
| --- | --- |
| MV3 extension (Chrome + Firefox) | `extension/` → `npm run build` → `extension/dist/{chrome,firefox}` |
| On-device classifier (training, evaluation, export) | `model/` |
| Web demo (same classifier, no install) | `extension/dist/demo` |
| Taxonomy, recommendation rules, privacy, methods and limits | `docs/` |
| Pilot protocol, consent, surveys | `pilot/` |

## Install (developer build)

```bash
cd model && uv run python train.py          # trains and exports model/out/model.json (≈ 1 minute)
cd ../extension && npm ci && npm run build   # → dist/chrome, dist/firefox, dist/demo
```

* **Chrome / Edge:** `chrome://extensions` → Developer mode → *Load unpacked* → `extension/dist/chrome`.
* **Firefox (115+):** `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on* → `extension/dist/firefox/manifest.json`.

## How it works

```text
you press Enter on chatgpt.com ─▶ content script reads YOUR prompt text ─▶ service worker
  ─▶ on-device classifier (char n-grams → int8 linear model, 213 KB) ─▶ IndexedDB record (no text by default)
  ─▶ transparent rules (goals, first resort, own draft, caps, snoozes) ─▶ optional nudge card on the page
```

* **Privacy by construction:** permissions are only `alarms` plus content scripts on the six AI sites. The CSP allows `connect-src 'self'`. Tests fail the build if any bundle contains a remote URL or network API. See [docs/privacy.md](docs/privacy.md).
* **Respectful nudges:** the first 7 days are a silent baseline. After that, at most 2 nudges a day (configurable), with "not now", "not for this kind of task" and "turn off" on every card. Emotional conversations are never discouraged; with opt-in, late-night ones get signposting to people and helplines. See [docs/recommendations.md](docs/recommendations.md).
* **Personal risk:** the user chooses what they want to keep doing themselves. Only those categories count fully in the reliance index and trigger nudges.

## Classifier quality

**On real messages** (the number that matters): 400 first messages from WildChat, real people talking to a chatbot, 100
each in English, Spanish, French and Chinese. Labelled by two local open models; the score below is against the one that
never labelled any training data. Full report: [model/realworld/report.md](model/realworld/report.md), also on the site at [/accuracy](https://sovereign-ai-habits.vercel.app/accuracy).

| Classifier | Agrees with independent rater | Kappa | EN | ES | FR | ZH |
| --- | --- | --- | --- | --- | --- | --- |
| Templates only (before) | 43% | 0.17 | 31% | 48% | 44% | 49% |
| **Templates + 787 real messages (shipped)** | **65%** | **0.42** | 61% | 63% | 61% | 74% |
| Ceiling: the two LLM raters with each other | 81% | 0.69 | | | | |

Both raters are local open models (mistral-nemo:12b and qwen2.5:14b), not people: the inter-rater study with human raters
is still to do (the site's /label page collects human labels for it). Of 800 training messages fetched, 787 were used; the
labelling model marked 13 as unclear. The real training messages come from different people than the test messages, were labelled by qwen2.5:14b, and get
the same weight as a template sentence (chosen by cross-validation on the training messages only). Still weak:
"learning with help" is often filed as "AI does the work", and the few emotional messages in real data are missed.

**On hand-written prompts** (120, written by the author, used once): EN 0.93 · ES 0.93 · FR 0.87 · ZH 0.83 · **0.892**
(0.925 before the real messages were added; these share the author's phrasing, so they are optimistic). Read
[docs/methods.md](docs/methods.md) before quoting any number.

## Tests

```bash
cd extension && npm run typecheck && npm run build && npm test
```

41 tests check Python↔TypeScript feature and logit parity, shipped accuracy thresholds per language, recommendation guards, indicators, IndexedDB storage and text purging, pilot export (no text), DOM capture on textarea and contenteditable prompt boxes, copy detection, the toast (XSS-safe, closed shadow root), manifest permissions, absence of network code in bundles, and translation completeness.

## Website

`extension/site/` builds the public site (landing page, in-browser classifier demo, docs, extension downloads)
into `extension/site-dist/`, served by Vercel with a strict Content-Security-Policy. After
`vercel link --project sovereign-ai-habits` once in `extension/`:

```bash
cd extension && npm run deploy   # typecheck, tests, build, site, vercel deploy --prod
```

## Status

Built and tested: the extension, classifier, dashboard, onboarding, popup, demo, docs and pilot kit.
**Not yet done:** loading on the live AI sites (selectors are best-effort and need checking per site), native-speaker review of the ES/FR/ZH strings, the inter-rater agreement study, store submission, and the pilot itself.

Licence: MIT.
