# How accurate is Sovereign on real messages?

On 400 real messages that real people sent to a chatbot, Sovereign now files **65%** the same way as an independent rater (it was **43%** before it learned from real messages). The two model raters agree with each other on 81% of messages (kappa 0.69), so that is about as high as this can go.

Both raters are open AI models running on a laptop, not people. A study with human raters is still to do: the [Help measure](/label) page collects human labels for it.

## How this was measured

- **Messages:** 400 first messages from WildChat-1M, a public dataset of real chatbot conversations (Zhao et al., 2024, ODC-BY), 100 each in English, Spanish, French and Chinese, picked from all over the dataset with at most one message per person.
- **Raters:** local open models running on a laptop, given the same five definitions a person gets on the [Help measure](/label) page. They are not people, so treat them as a second opinion. Messages a rater could not decide are left out.
- **Training on real messages:** the classifier also learned from 787 other WildChat messages (of 800 fetched; the labelling model marked the rest unclear), from different people, labelled by qwen2.5:14b. Because that model also labelled the training data, the fair score is against mistral-nemo:12b, which never saw it.
- **Kappa** corrects agreement for luck: 0 is chance, 1 is perfect, and above 0.4 is usually called moderate.

## Results

| Classifier | Rater | Messages | Agrees | Kappa | English | Spanish | French | Chinese |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Templates only (before) | mistral-nemo:12b | 400 | 43% | 0.17 | 31% | 48% | 44% | 49% |
| Templates only (before) | qwen2.5:14b | 395 | 39% | 0.14 | 29% | 42% | 44% | 40% |
| Templates + real messages (after) | mistral-nemo:12b | 400 | 65% | 0.42 | 61% | 63% | 61% | 74% |
| Templates + real messages (after) | qwen2.5:14b (also labelled the training data) | 395 | 68% | 0.44 | 68% | 65% | 68% | 71% |

## How much the two model raters agree with each other

| Raters | Messages | Agree | Kappa |
| --- | --- | --- | --- |
| mistral-nemo:12b and qwen2.5:14b | 395 | 81% | 0.69 |

## Where it still goes wrong

Rows: what mistral-nemo:12b said. Columns: what Sovereign said.

| | Looking things up | Learning with help | AI does the work | AI makes the decision | Emotional support |
| --- | --- | --- | --- | --- | --- |
| **Looking things up** | 103 | 14 | 42 | 1 | 4 |
| **Learning with help** | 17 | 10 | 27 | 0 | 0 |
| **AI does the work** | 20 | 6 | 146 | 1 | 0 |
| **AI makes the decision** | 0 | 0 | 1 | 0 | 0 |
| **Emotional support** | 0 | 2 | 6 | 0 | 0 |

## Limits

- Model raters are not people. The [Help measure](/label) page lets anyone label these same messages, and their files will be added here.
- One set of 400 messages: a difference of a few points between versions is within noise.
- Real messages are mostly lookups and requests for work, so the rarer kinds have few examples: the raters found only a handful of life decisions and emotional messages, and Sovereign missed most of them. Its hand-written tests for those kinds still pass, but on real data they are unproven.
- "Learning with help" is the weakest kind: it is often filed as "AI does the work", so the weekly picture can overstate hand-offs.
- Earlier figures on this site (92.5% on hand-written test prompts) were written by the same person as the training examples, and are optimistic.

Reproduce: `model/realworld/fetch_wildchat.py`, `label_with_ollama.py`, `model/train.py`, `extension/scripts/classify-realworld.ts`, then `agreement.py`.
