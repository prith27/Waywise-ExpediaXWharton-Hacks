"""
Review Digest — compaction pipeline.

Converts N raw reviews (up to 1000+) into a fixed-size ~400-token digest
so GPT-5 has rich property context without blowing the context window.

Two-pass process:
  Pass 1 (pandas, no LLM): extract structured signals — topic frequencies,
          sentiment proxies, rating distributions, recency buckets, top quotes.
  Pass 2 (GPT-4.1-mini): write a compact prose digest from the structured data
          + 10 representative recent snippets.

The digest is cached at startup and invalidated with the gap cache when new
guest_answers or vendor_changes arrive.
"""

from __future__ import annotations

import json
import os
import re
from datetime import timedelta
from typing import Optional

import pandas as pd
from openai import OpenAI

from data.loader import get_reviews, get_recent_reviews, parse_rating

# Topic keywords (same mapping as gap_detector for consistency)
TOPIC_KEYWORDS: dict[str, list[str]] = {
    "spa":          ["spa", "massage", "sauna", "treatment", "wellness"],
    "pool":         ["pool", "swimming", "hot tub", "jacuzzi"],
    "checkin":      ["check-in", "check in", "checkin", "arrival", "front desk"],
    "breakfast":    ["breakfast", "buffet", "morning meal", "brunch"],
    "wifi":         ["wifi", "wi-fi", "internet", "connection"],
    "parking":      ["parking", "park", "garage", "valet"],
    "valueformoney":["value", "worth", "price", "expensive", "cheap", "affordable"],
    "noise":        ["noise", "noisy", "quiet", "loud", "sound"],
    "location":     ["location", "nearby", "walking", "central", "transport"],
    "staff":        ["staff", "service", "helpful", "friendly", "rude"],
    "cleanliness":  ["clean", "dirty", "hygiene", "spotless", "filthy"],
    "room":         ["room", "bed", "bathroom", "shower", "view"],
}

POSITIVE_WORDS = {"great", "excellent", "good", "perfect", "amazing", "love", "loved",
                  "wonderful", "fantastic", "best", "nice", "clean", "comfortable",
                  "friendly", "helpful", "highly", "recommend", "beautiful", "super",
                  "awesome", "outstanding", "pleasant"}

NEGATIVE_WORDS = {"bad", "terrible", "awful", "dirty", "rude", "disappointing",
                  "poor", "worst", "horrible", "not", "no", "couldn't", "failed",
                  "broken", "cold", "slow", "noisy", "overpriced", "small"}

_client: OpenAI | None = None


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(
            api_key=os.environ.get("OPENAI_API_KEY", ""),
            timeout=15.0,   # don't hang startup if API is slow
        )
    return _client


# ── Pass 1: pandas-only structured extraction ────────────────────────────────

def _extract_structured_signals(reviews: list[dict], recent_reviews: list[dict]) -> dict:
    """Pure pandas/Python extraction — no LLM, O(N), always succeeds."""
    total = len(reviews)
    if total == 0:
        return {"total": 0}

    # Topic mention counts and sentiment proxies
    topic_counts: dict[str, int] = {}
    topic_positive: dict[str, int] = {}
    topic_negative: dict[str, int] = {}
    topic_quotes: dict[str, str] = {}  # best short quote per topic

    for r in reviews:
        text = (str(r.get("review_text") or "") + " " + str(r.get("review_title") or "")).lower()
        words = set(re.findall(r'\b\w+\b', text))

        for topic, keywords in TOPIC_KEYWORDS.items():
            if any(kw in text for kw in keywords):
                topic_counts[topic] = topic_counts.get(topic, 0) + 1
                pos = len(words & POSITIVE_WORDS)
                neg = len(words & NEGATIVE_WORDS)
                if pos > neg:
                    topic_positive[topic] = topic_positive.get(topic, 0) + 1
                elif neg > pos:
                    topic_negative[topic] = topic_negative.get(topic, 0) + 1

                # Store a short representative quote (title preferred)
                if topic not in topic_quotes:
                    title = str(r.get("review_title") or "").strip()
                    if title and 5 < len(title) < 80:
                        topic_quotes[topic] = title

    # Rating distribution
    rating_totals: dict[str, list[float]] = {}
    for r in reviews:
        parsed = parse_rating(r.get("rating"))
        for k, v in parsed.items():
            if v and v > 0:
                rating_totals.setdefault(k, []).append(float(v))

    avg_ratings = {k: round(sum(v) / len(v), 1) for k, v in rating_totals.items() if v}

    # Sentiment summary per topic
    sentiment: dict[str, str] = {}
    for topic in topic_counts:
        cnt = topic_counts[topic]
        pos = topic_positive.get(topic, 0)
        neg = topic_negative.get(topic, 0)
        pct = round(pos / cnt * 100) if cnt else 0
        sentiment[topic] = f"{'positive' if pct >= 60 else 'negative' if pct < 40 else 'mixed'} ({pct}% positive, {cnt} mentions)"

    # Topics absent from recent 90-day reviews
    recent_text = " ".join(
        str(r.get("review_text") or "") + " " + str(r.get("review_title") or "")
        for r in recent_reviews
    ).lower()
    stale_topics = [t for t, kws in TOPIC_KEYWORDS.items()
                    if topic_counts.get(t, 0) > 0 and not any(kw in recent_text for kw in kws)]

    # Top 3 most-mentioned topics
    top_topics = sorted(topic_counts, key=topic_counts.get, reverse=True)[:6]

    return {
        "total": total,
        "recent_count": len(recent_reviews),
        "top_topics": top_topics,
        "sentiment": {t: sentiment[t] for t in top_topics if t in sentiment},
        "avg_ratings": avg_ratings,
        "stale_topics": stale_topics,
        "quotes": topic_quotes,
    }


def _pick_representative_reviews(reviews: list[dict], n: int = 10) -> list[str]:
    """Pick n recent reviews with non-empty text, capped at 120 chars each."""
    snippets = []
    for r in reversed(reviews):  # most recent first
        text = str(r.get("review_text") or "").strip()
        if text and len(text) > 20:
            snippets.append(text[:120])
        if len(snippets) >= n:
            break
    return snippets


# ── Pass 2: GPT-4.1-mini prose digest ───────────────────────────────────────

def _llm_compact(signals: dict, snippets: list[str], city: str) -> str:
    """
    Ask GPT-4.1-mini to write a ~300-word compact digest from structured signals
    + recent snippets. Falls back to a JSON summary if the API call fails.
    """
    try:
        client = _get_client()
        snippets_text = "\n".join(f"- {s}" for s in snippets[:10])
        prompt = (
            f"You are summarising guest reviews for a hotel in {city}.\n\n"
            f"Structured signals extracted from {signals['total']} reviews:\n"
            f"{json.dumps(signals, indent=2)}\n\n"
            f"Recent guest snippets (last 90 days):\n{snippets_text}\n\n"
            f"Write a compact property review digest in exactly 3 short paragraphs "
            f"(max 300 words total):\n"
            f"1. Overall impression and top praised aspects\n"
            f"2. Recurring complaints or gaps guests mention\n"
            f"3. What topics have gone stale / not discussed recently\n\n"
            f"Be specific and factual. Use numbers where available. "
            f"Return only the 3 paragraphs, no headers."
        )
        response = client.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=400,
            temperature=0.3,
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print(f"[review_digest] LLM compaction failed ({e}), using structured fallback")
        return _fallback_prose(signals, city)


def _fallback_prose(signals: dict, city: str) -> str:
    """Pure-Python fallback digest if LLM is unavailable."""
    total = signals.get("total", 0)
    top = ", ".join(signals.get("top_topics", [])[:4]) or "no dominant themes"
    stale = ", ".join(signals.get("stale_topics", [])[:4]) or "none"
    sentiment_lines = "; ".join(
        f"{t}: {v}" for t, v in list(signals.get("sentiment", {}).items())[:4]
    ) or "no sentiment data"
    return (
        f"This property in {city} has {total} guest reviews. "
        f"Most frequently discussed topics: {top}. "
        f"Sentiment breakdown: {sentiment_lines}. "
        f"Topics not appearing in recent 90-day reviews (stale): {stale}."
    )


# ── Public API ───────────────────────────────────────────────────────────────

def build_digest(property_id: str, city: str = "") -> dict:
    """
    Build a ReviewDigest for one property.
    Returns a dict with 'prose' (the compact text) + 'signals' (structured data).
    """
    reviews = get_reviews(property_id)
    recent_reviews = get_recent_reviews(property_id, days=90)

    signals = _extract_structured_signals(reviews, recent_reviews)
    snippets = _pick_representative_reviews(reviews)
    prose = _llm_compact(signals, snippets, city or property_id[:8])

    return {
        "property_id": property_id,
        "city": city,
        "total_reviews": signals.get("total", 0),
        "signals": signals,
        "prose": prose,
    }


def digest_to_context(digest: dict) -> str:
    """
    Convert a ReviewDigest into a compact context string to pass to GPT-5.
    Always stays under 500 tokens.
    """
    if not digest:
        return "No review history available."
    signals = digest.get("signals", {})
    stale = ", ".join(signals.get("stale_topics", [])[:5]) or "none"
    top = ", ".join(signals.get("top_topics", [])[:5]) or "n/a"
    return (
        f"=== Review Context ({digest.get('total_reviews', 0)} total reviews) ===\n"
        f"{digest.get('prose', '')}\n\n"
        f"Top discussed topics: {top}\n"
        f"Stale topics (not mentioned recently): {stale}"
    )
