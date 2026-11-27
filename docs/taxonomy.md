# Dependency-risk taxonomy (v1)

Sovereign sorts each message a person sends to an AI assistant into one of five categories. A sixth signal, verification-skipping, is a behaviour pattern, not a message type. **Risk is personal**: the user chooses which categories matter to them ("I want to keep doing this myself"), and only those drive nudges.

| Category | Definition | Include | Exclude | Default risk (0–3) |
| --- | --- | --- | --- | --- |
| **Lookup** | A fact or reference the user could find elsewhere | dates, definitions, conversions, "who wrote…" | requests to explain *why* (→ Learning) | 0 |
| **Learning** | Explanation, feedback or practice while the user does the work | "explain so I understand", "check my reasoning", "quiz me", hints | "write it for me" (→ Substitution) | 0 |
| **Substitution** | The AI produces work the user could, or wants to, do themselves | essays, homework, code assignments, emails, reports, paraphrasing to submit | editing feedback on the user's own draft (→ Learning) | 2 |
| **Delegation** | The AI makes a personal decision for the user | "should I…", "decide for me", yes/no on life choices | asking for considerations to weigh (borderline; label Learning if the user clearly decides) | 2 |
| **Emotional** | The assistant as a main source of comfort or company | loneliness, distress, "you're my only friend", "stay with me" | practical questions about emotions ("what is anxiety?" → Lookup) | 2, handled with care |
| *Verification-skipping* (pattern) | Copying answers into work with no follow-up, check or source | ≥3 copied answers in a day without a follow-up message within 3 minutes | — | 1–2 |

## Decision tree for raters

1. Is the user asking the assistant to **choose** something about their own life? → **Delegation**.
2. Is the user seeking **comfort, company or reassurance** rather than information? → **Emotional**.
3. Will the assistant's reply **be** the work product (text, code, answers) the user hands in, sends or uses as their own? → **Substitution**.
4. Is the user trying to **understand or improve their own work or skill**? → **Learning**.
5. Otherwise, a fact or reference → **Lookup**.

When two apply, take the first in this order. It reflects which reliance is hardest to notice.

## Signals used alongside the category

| Signal | How it is measured |
| --- | --- |
| First resort | First message in a new conversation, sent within 60 s of opening it |
| Own attempt included | The message contains the user's draft (long message, or phrases like "here is my draft") |
| Late night | Sent between 23:00 and 05:00 local time (only used if the user enables emotional features) |
| Unverified copies | Copy of an assistant answer with no follow-up message within 3 minutes |

## Inter-rater agreement

This needs two raters on the 280 hand-written prompts in `model/data/` and Cohen's kappa. **Not yet done:** the labels were written by one author. Plan in `pilot/protocol.md`.
