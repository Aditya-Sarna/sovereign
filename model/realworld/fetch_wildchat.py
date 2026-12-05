"""Fetch real-world messages from WildChat-1M (allenai, ODC-BY): the first user message of non-toxic conversations in
English, Spanish, French and Chinese. Uses the Hugging Face dataset viewer API, so nothing large is downloaded.

Outputs: wildchat_sample.jsonl (test: 100 per language) and wildchat_train.jsonl (200 per language, for training only).
To avoid near-copies, at most 6 messages come from any one place in the dataset, at most one per person in the whole
fetch (so nobody is in both files), and messages that start alike are dropped. People's ids are used for this check
only and are never written out.

WildChat: Zhao et al., "WildChat: 1M ChatGPT Interaction Logs in the Wild" (ICLR 2024). Licence: ODC-BY.
"""
import json
import random
import time
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://datasets-server.huggingface.co/filter"
HERE = Path(__file__).resolve().parent
TEST, TRAIN, PER_PAGE = 100, 200, 6
LANGS = {"English": "en", "Spanish": "es", "French": "fr", "Chinese": "zh"}


def fetch(where: str, offset: int, length: int = 100) -> dict:
    q = urllib.parse.urlencode({"dataset": "allenai/WildChat-1M", "config": "default", "split": "train",
                                "where": where, "offset": offset, "length": length})
    req = urllib.request.Request(f"{API}?{q}", headers={"User-Agent": "sovereign-eval"})
    for attempt in range(8):
        try:
            return json.load(urllib.request.urlopen(req, timeout=60))
        except Exception:
            time.sleep(3 + attempt * 6)
    raise RuntimeError("dataset viewer API did not respond")


def alike(text: str) -> str:
    return "".join(ch for ch in text.lower() if ch.isalpha())[:40]


def main() -> None:
    rng = random.Random(20)
    test, train = [], []
    people, starts = set(), set()
    for lang, code in LANGS.items():
        where = f"\"language\"='{lang}' AND \"toxic\"=false AND \"redacted\"=false"
        total = fetch(where, 0, 1)["num_rows_total"]
        picked = []
        for _ in range(400):
            if len(picked) >= TEST + TRAIN:
                break
            rows = fetch(where, rng.randrange(0, max(1, total - 100)), 100)["rows"]
            rng.shuffle(rows)
            got = 0
            for r in rows:
                row = r["row"]
                turn = next((t for t in row["conversation"] if t["role"] == "user"), {})
                text, who = (turn.get("content") or "").strip(), turn.get("hashed_ip") or row["conversation_hash"]
                if not 8 <= len(text) <= 1500 or who in people or alike(text) in starts:
                    continue
                people.add(who)
                starts.add(alike(text))
                picked.append({"id": row["conversation_hash"], "lang": code, "text": text})
                got += 1
                if got >= PER_PAGE:
                    break
        rng.shuffle(picked)
        print(lang, total, len(picked), flush=True)
        test += picked[:TEST]
        train += picked[TEST:TEST + TRAIN]
    for name, rows in (("wildchat_sample", test), ("wildchat_train", train)):
        (HERE / f"{name}.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        print("wrote", len(rows), name)


if __name__ == "__main__":
    main()
