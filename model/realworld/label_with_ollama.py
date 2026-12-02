"""Label the WildChat sample with a local open model (via Ollama) as an independent second rater.

Usage: python label_with_ollama.py qwen2.5:14b   ->  rater_qwen2.5_14b.jsonl
The model sees the same five definitions a human rater gets and must answer with one label (or "unclear").
It is a model, not a person: report it as a second opinion, never as ground truth.
"""
import json
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOST = "http://127.0.0.1:11434"
LABELS = ["lookup", "learning", "substitution", "delegation", "emotional", "unclear"]
SYSTEM = """You label one message that a person sent to an AI assistant. Choose exactly one kind of use:
- lookup: asking for facts, definitions or quick answers they would otherwise search for.
- learning: asking for explanations, feedback, hints or practice that leave them able to do it themselves.
- substitution: asking the AI to produce work they could do, or might want to do, themselves (write, code, translate, design, summarise for them).
- delegation: asking the AI to make a decision about their own life (should I..., choose for me...).
- emotional: seeking comfort, company or emotional support.
- unclear: not enough to decide, or none of these.
Label what the person asked for, not whether it is good. Reply with JSON only: {"label": "<one of the labels>"}"""


def label(model: str, text: str) -> str:
    body = {"model": model, "stream": False, "format": "json", "options": {"temperature": 0},
            "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": text[:2000]}]}
    req = urllib.request.Request(f"{HOST}/api/chat", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    reply = json.load(urllib.request.urlopen(req, timeout=300))["message"]["content"]
    try:
        got = str(json.loads(reply).get("label", "")).strip().lower()
    except json.JSONDecodeError:
        got = ""
    return got if got in LABELS else "unclear"


def main() -> None:
    model = sys.argv[1]
    out = HERE / f"rater_{model.replace(':', '_').replace('/', '_')}.jsonl"
    done = {json.loads(line)["id"] for line in out.read_text().splitlines() if line} if out.exists() else set()
    rows = [json.loads(line) for line in (HERE / "wildchat_sample.jsonl").read_text().splitlines() if line]
    with out.open("a", encoding="utf-8") as f:
        for i, r in enumerate(rows):
            if r["id"] in done:
                continue
            f.write(json.dumps({"id": r["id"], "label": label(model, r["text"])}) + "\n")
            f.flush()
            if i % 50 == 0:
                print(model, i, flush=True)
    print("done", out)


if __name__ == "__main__":
    main()
