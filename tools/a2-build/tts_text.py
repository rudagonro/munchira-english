#!/usr/bin/env python3
"""TTS input normalization. Keep in sync with src/public/speechText.js ttsText()."""
from __future__ import annotations
import re

def tts_text(text: str | None) -> str:
    s = str(text or "")
    s = re.sub(r"_{3,}", "...", s)
    s = s.replace("…", "...")
    # Accent labels (GB)/(US)/(UK) are not spoken; each variant is said with the shared complement.
    # "at (GB) / on (US) the weekend" → "at the weekend. on the weekend."
    def _dialect(m: re.Match[str]) -> str:
        a, b, rest = m.group(1), m.group(2), (m.group(3) or "").strip().rstrip(".,;:")
        return f"{a} {rest}. {b} {rest}." if rest else f"{a}. {b}"

    s = re.sub(
        r"\b([A-Za-z][A-Za-z'’-]*)\s*\(\s*(?:GB|UK|US)\s*\)\s*/\s*([A-Za-z][A-Za-z'’-]*)\s*\(\s*(?:GB|UK|US)\s*\)(?:\s+([^/·•]+))?",
        _dialect,
        s,
        flags=re.I,
    )
    # Speaker/option labels: "A:", "B:", "A)", "a)" — not a lone alphabet letter.
    s = re.sub(r"(^|[\s.?!])([A-Da-d])\s*[:)]\s+", r"\1", s)
    s = re.sub(r"([.!?])\s*/\s*", r"\1 ", s)
    s = re.sub(r",\s*/\s*", ". ", s)
    s = re.sub(r"\s*/\s*", ". ", s)
    s = re.sub(r"\s*\+\s*", " ", s)
    s = re.sub(r"\s*=\s*(?=\d)", " is ", s)
    s = re.sub(r"\s*=\s*", ". ", s)
    s = re.sub(r"\s*→\s*", ". ", s)
    s = re.sub(r"\s*\|\s*", ". ", s)
    s = re.sub(r"\s*&\s*", " and ", s)
    s = re.sub(r"[(\[{]", ", ", s)
    s = re.sub(r"[)\]}]", " ", s)
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r"\s+([,;:!?])", r"\1", s)
    s = re.sub(r"\s+\.(?!\.)", ".", s)
    s = re.sub(r",(?:\s*,)+", ",", s)
    s = re.sub(r"(^|[.!?]\s+)[,;]\s*", r"\1", s)
    return s.strip()


def has_read_aloud_marks(spoken: str | None) -> bool:
    s = str(spoken or "")
    if re.search(r"[/+=→|&()[\]{}…]|_{2,}", s):
        return True
    if re.search(r"(^|[\s.?!])[A-Da-d]\s*[:)]\s+", s):
        return True
    return False
