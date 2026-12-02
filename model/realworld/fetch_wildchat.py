"""Fetch a small real-world test set from WildChat-1M (allenai, ODC-BY): the first user message of 100 non-toxic
conversations per language (English, Spanish, French, Chinese), spread across the dataset. Uses the Hugging Face
dataset viewer API, so nothing large is downloaded. Output: realworld/wildchat_sample.jsonl.

WildChat: Zhao et al., "WildChat: 1M ChatGPT Interaction Logs in the Wild" (ICLR 2024). Licence: ODC-BY.
"""
import json
import random
import time
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://datasets-server.huggingface.co/filter"
OUT = Path(__file__).resolve().parent / "wildchat_sample.jsonl"
PER_LANG = 100
LANGS = {"English": "en", "Spanish": "es", "French": "fr", "Chinese": "zh"}


def fetch(where: str, offset: int, length: int = 100) -> dict:
    q = urllib.parse.urlencode({"dataset": "allenai/WildChat-1M", "config": "default", "split": "train",
                                "where": where, "offset": offset, "length": length})
    req = urllib.request.Request(f"{API}?{q}", headers={"User-Agent": "sovereign-eval"})
    for attempt in range(4):
        try:
            return json.load(urllib.request.urlopen(req, timeout=60))
        except Exception:
            time.sleep(2 + attempt * 3)
    raise RuntimeError("dataset viewer API did not respond")


def main() -> None:
    rng = random.Random(7)
    rows = []
    for lang, code in LANGS.items():
        where = f"\"language\"='{lang}' AND \"toxic\"=false AND \"redacted\"=false"
        total = fetch(where, 0, 1)["num_rows_total"]
        picked, seen = [], set()
        while len(picked) < PER_LANG:
            page = fetch(where, rng.randrange(0, max(1, total - 100)), 100)
            for r in page["rows"]:
                row = r["row"]
                first = next((t["content"] for t in row["conversation"] if t["role"] == "user"), "").strip()
                if not first or row["conversation_hash"] in seen or len(first) > 1500 or len(first) < 8:
                    continue
                seen.add(row["conversation_hash"])
                picked.append({"id": row["conversation_hash"], "lang": code, "text": first})
                if len(picked) >= PER_LANG:
                    break
        print(lang, total, len(picked))
        rows += picked
    OUT.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
    print("wrote", len(rows), "to", OUT)


if __name__ == "__main__":
    main()
