"""
Property About — one-time LLM generation of a structured hotel summary.

Called at startup for any hotel that doesn't yet have a row in property_about.
Never called again for the same hotel unless the row is deleted.
"""

from __future__ import annotations

import json
import os

from openai import OpenAI

_client: OpenAI | None = None


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(api_key=os.environ["OPENAI_API_KEY"], timeout=20.0)
    return _client


def generate_about(desc: dict) -> dict:
    """
    Takes raw description fields and returns a structured dict:
    {
      "headline": "Motel in Anaheim Gardens, California",
      "highlights": ["Free self parking", "Free WiFi", "24-hour front desk", ...],
      "amenities": ["Business center", "Laundry facilities", "Express check-out", ...],
      "policies": ["Check-in from 3:00 PM", "Check-out by 11:00 AM"],
      "short_description": "Two-sentence prose summary."
    }
    """
    # Pull the fields we care about — gracefully handle missing ones
    fields = {
        "city":               desc.get("city") or "",
        "province":           desc.get("province") or "",
        "country":            desc.get("country") or "",
        "star_rating":        desc.get("star_rating"),
        "property_type":      desc.get("property_type") or "",
        "property_description": desc.get("property_description") or "",
        "popular_amenities":  desc.get("popular_amenities_list") or "",
        "check_in_time":      desc.get("check_in_start_time") or "",
        "check_out_time":     desc.get("check_out_time") or "",
    }

    prompt = (
        "You are writing a structured hotel summary card for a travel app.\n"
        "Based on the raw hotel data below, return valid JSON with exactly these keys:\n"
        "  headline        — one line: property type + location (e.g. 'Motel in Anaheim, California')\n"
        "  highlights      — array of 4-6 short strings: the most guest-relevant features (free parking, free wifi, etc.)\n"
        "  amenities       — array of 4-8 short strings: other available facilities\n"
        "  policies        — array of 1-3 short strings: check-in/check-out times and any key policy\n"
        "  short_description — 2-sentence plain-English prose summary, warm and factual tone\n\n"
        "Rules:\n"
        "- Keep each highlight/amenity under 6 words\n"
        "- Do not invent information not present in the data\n"
        "- Return only valid JSON, no markdown, no extra keys\n\n"
        f"Hotel data:\n{json.dumps(fields, ensure_ascii=False)}"
    )

    client = _get_client()
    response = client.chat.completions.create(
        model="gpt-4.1-mini",
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
        max_tokens=400,
        temperature=0.3,
    )

    raw = response.choices[0].message.content or "{}"
    result = json.loads(raw)

    # Ensure all expected keys exist even if LLM skipped one
    result.setdefault("headline", f"Hotel in {fields['city']}")
    result.setdefault("highlights", [])
    result.setdefault("amenities", [])
    result.setdefault("policies", [])
    result.setdefault("short_description", "")

    return result
