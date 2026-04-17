from __future__ import annotations

import re
from typing import Iterable

from .taxonomy import TAXONOMY_ALIASES
from .types import TriggerMatch

try:
    from rapidfuzz import fuzz
except Exception:  # pragma: no cover - optional dependency gate
    fuzz = None


def normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", str(text or "").strip())


def _find_exact_matches(text: str, phrase: str) -> list[TriggerMatch]:
    matches: list[TriggerMatch] = []
    for m in re.finditer(re.escape(phrase), text, flags=re.IGNORECASE):
        matches.append(
            TriggerMatch(
                taxonomy_label="",
                trigger_phrase=text[m.start() : m.end()],
                start=m.start(),
                end=m.end(),
                match_score=100.0,
                match_type="exact",
            )
        )
    return matches


def _locate_best_fuzzy_window(text: str, phrase: str, threshold: int) -> TriggerMatch | None:
    if fuzz is None:
        return None
    tokens = text.split()
    phrase_tokens = phrase.split()
    if not tokens or not phrase_tokens:
        return None

    best: TriggerMatch | None = None
    min_window = max(1, len(phrase_tokens) - 1)
    max_window = min(len(tokens), max(len(phrase_tokens), len(phrase_tokens) + 2))

    for window_size in range(min_window, max_window + 1):
        for i in range(0, len(tokens) - window_size + 1):
            candidate = " ".join(tokens[i : i + window_size])
            score = float(fuzz.partial_ratio(candidate.lower(), phrase.lower()))
            if best is not None and score <= best.match_score:
                continue
            start = text.lower().find(candidate.lower())
            if start < 0:
                continue
            best = TriggerMatch(
                taxonomy_label="",
                trigger_phrase=text[start : start + len(candidate)],
                start=start,
                end=start + len(candidate),
                match_score=score,
                match_type="fuzzy",
            )

    if best and best.match_score >= threshold:
        return best
    return None


def _pick_best(
    text: str,
    aliases: Iterable[str],
    use_fuzzy: bool,
    fuzzy_threshold: int,
) -> TriggerMatch | None:
    best: TriggerMatch | None = None
    for alias in aliases:
        exact_hits = _find_exact_matches(text, alias)
        if exact_hits:
            candidate = max(exact_hits, key=lambda row: row.match_score)
            if best is None or candidate.match_score > best.match_score:
                best = candidate
            continue
        if not use_fuzzy:
            continue
        fuzzy_hit = _locate_best_fuzzy_window(text, alias, fuzzy_threshold)
        if fuzzy_hit and (best is None or fuzzy_hit.match_score > best.match_score):
            best = fuzzy_hit
    return best


def match_aspects(review_text: str, use_fuzzy: bool, fuzzy_threshold: int) -> list[TriggerMatch]:
    text = normalize_text(review_text)
    if not text:
        return []

    out: list[TriggerMatch] = []
    for taxonomy_label, aliases in TAXONOMY_ALIASES.items():
        best = _pick_best(text, aliases, use_fuzzy, fuzzy_threshold)
        if best is None:
            continue
        best.taxonomy_label = taxonomy_label
        out.append(best)

    out.sort(key=lambda row: (row.start, -row.match_score))
    return out

