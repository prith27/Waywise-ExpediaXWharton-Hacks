"""
Canonical taxonomy and alias mapping for the aspect pipeline.
"""

from __future__ import annotations

TAXONOMY_ALIASES: dict[str, list[str]] = {
    "location": [
        "location",
        "area",
        "neighborhood",
        "walkable",
        "walking distance",
        "nearby",
        "close to",
    ],
    "staff_service": [
        "staff",
        "service",
        "front desk",
        "reception",
        "host",
        "team",
    ],
    "wifi_internet": [
        "wifi",
        "wi-fi",
        "internet",
        "connection",
        "network",
    ],
    "parking": [
        "parking",
        "garage",
        "valet",
        "parking lot",
        "car park",
    ],
    "spa_wellness": [
        "spa",
        "sauna",
        "massage",
        "wellness",
        "hot tub",
        "jacuzzi",
    ],
    "food_drink": [
        "breakfast",
        "buffet",
        "restaurant",
        "food",
        "drink",
        "coffee",
        "bar",
    ],
    "activities": [
        "activities",
        "gym",
        "fitness",
        "shopping",
        "things to do",
    ],
    "outdoor_spaces": [
        "garden",
        "terrace",
        "balcony",
        "outdoor",
        "patio",
        "pool deck",
    ],
    "family": [
        "family",
        "kids",
        "children",
        "crib",
        "extra bed",
    ],
    "pet_friendliness": [
        "pet",
        "pets",
        "dog",
        "dogs",
        "cat",
        "pet fee",
    ],
    "accessibility": [
        "accessible",
        "accessibility",
        "wheelchair",
        "elevator",
        "lift",
    ],
    "business_facilities": [
        "business",
        "conference",
        "meeting room",
        "workspace",
    ],
    "convenience_amenities": [
        "vending machine",
        "laundry",
        "minibar",
        "safe",
        "housekeeping",
    ],
    "checkin_checkout": [
        "check-in",
        "check in",
        "checkin",
        "checkout",
        "check-out",
        "arrival",
        "front desk",
    ],
    "property_policies": [
        "policy",
        "policies",
        "rules",
        "deposit",
        "fee",
        "smoke-free",
        "after-hours",
    ],
}


def list_taxonomy() -> list[str]:
    return list(TAXONOMY_ALIASES.keys())

