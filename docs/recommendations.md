# Recommendation rules

All nudges come from the transparent rules in `extension/src/core/recommend.ts`. There is no model in this step.

## Guards (checked first, in order)

| Guard | Effect |
| --- | --- |
| Paused or nudges off | No nudge |
| Baseline period (first 7 days after install, configurable) | No nudge: Sovereign only observes |
| Daily cap (default 2, user can set 1–3) | No nudge |
| Less than 2 hours since the last nudge | No nudge |
| Category snoozed ("not for this kind of task", 7 days) | No nudge |

## Rules

| Trigger | Nudge | Technique | Evidence |
| --- | --- | --- | --- |
| Substitution, in the user's goals, first resort, no draft | "Want to try a 2-minute outline first? Then ask for feedback on it." | Implementation intention + cognitive forcing | Gollwitzer 1999; Buçinca et al. 2021 |
| Delegation in goals, or 3+ delegation messages in 3 days | "Before reading the answer, jot down what you'd decide and why. Then compare." | Decide-first forcing function | Buçinca et al. 2021 |
| 3+ copied answers today without a follow-up | "Pick one claim from that answer and check it in a second source." | Verification prompt against automation bias | Parasuraman & Manzey 2010 |
| Emotional, opted in, 23:00–05:00 | Signposting to people and helplines, never "stop" | Signposting | OpenAI & MIT Media Lab affective-use studies, 2025 |

Emotional conversations are **never** discouraged and never trigger a nudge during the day. Every nudge has: *I'll try it*, *Not now*, *Not for this kind of task*, *Turn off nudges*, plus *Why am I seeing this?* with a one-line reason. Each response is logged locally for the user's own review and for pilot summaries.
