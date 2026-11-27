# Pilot protocol (12–20 adults, 3–5 per language group)

**Design:** within-person A-B. Phase A (baseline, 7 days by default; 3 days minimum): tracking on, nudges off, dashboard available but the baseline banner says nudges have not started. Phase B (intervention, 4–7 days): nudges on.

**Eligibility:** 18+, uses an AI assistant on a supported site at least 3 times a week, reads one of EN/ES/FR/ZH.

**Procedure**

1. Information sheet and consent (`consent.md`) in the participant's language.
2. Pre-survey (`surveys.md`, part A) and goal setting during onboarding.
3. Install the unpacked extension (Chrome: `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`; Firefox: `about:debugging` → Load Temporary Add-on → `dist/firefox/manifest.json`; or a signed build).
4. Baseline phase. Mid-point check-in message (no data collected).
5. Intervention phase.
6. Post-survey (part B). The participant clicks *Export pilot summary*, looks at the file, and sends it if they agree. The file contains counts only, never message text.
7. Optional 20-minute interview (4–6 people).

**Measures:** see `docs/methods.md` and the summary schema `sovereign-pilot-summary/1` (daily category counts, baseline vs intervention indicators, nudge responses, label agreement).

**Analysis:** descriptive statistics per language; paired Wilcoxon signed-rank tests on baseline vs intervention goal-category share and first-resort rate, with effect sizes. No control group, so this is a feasibility study. State novelty effects as a limitation.

**Ethics:** adults only; withdrawal at any time with deletion (dashboard → Delete all); no text ever collected by researchers; emotional features are opt-in and the information sheet lists support resources. Seek review from the relevant institutional or advisory body before recruiting.
