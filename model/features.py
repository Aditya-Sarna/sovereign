"""Feature extraction shared with the extension (extension/src/core/features.ts).

The two implementations MUST stay identical; extension/test/parity.test.ts checks
hashes and vectors produced here (model/out/parity.json) against the TypeScript code.
"""

from __future__ import annotations

import re
import unicodedata

DIM = 1 << 15
_WORD = re.compile(r"[^\W_]+(?:'[^\W_]+)*")
_CJK = re.compile(r"[㐀-鿿豈-﫿]")


def normalize(text: str) -> str:
    t = unicodedata.normalize("NFKC", text).lower()
    t = t.replace("’", "'")
    return re.sub(r"\s+", " ", t).strip()


def fnv1a(s: str) -> int:
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def feature_strings(text: str) -> list[str]:
    t = normalize(text)
    feats: list[str] = []
    padded = f" {t} "
    cps = list(padded)
    for n in (2, 3, 4):
        for i in range(len(cps) - n + 1):
            feats.append("c" + str(n) + ":" + "".join(cps[i : i + n]))
    for ch in t:
        if _CJK.match(ch):
            feats.append("u:" + ch)
    words = _WORD.findall(t)
    for w in words:
        feats.append("w:" + w)
    for a, b in zip(words, words[1:], strict=False):
        feats.append("b:" + a + "_" + b)
    return feats


def vectorize(text: str) -> dict[int, float]:
    idx: dict[int, float] = {}
    for f in feature_strings(text):
        idx[fnv1a(f) % DIM] = 1.0
    norm = len(idx) ** 0.5 or 1.0
    return {k: 1.0 / norm for k in idx}
