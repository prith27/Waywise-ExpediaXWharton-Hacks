# Data Analysis
## Understanding the Datasets & What They Tell Us

---

## What Are These 3 Files?

| File | What it is | Who fills it in | Shape |
|------|-----------|----------------|-------|
| `DICTIONARY.md` | The key/legend — explains what every column name means | Competition organizers | Reference doc, not analyzed |
| `Description_PROC.csv` | The **official property profile** — what the hotel claims/promises | Hotel + Expedia platform | 13 rows × 31 columns |
| `Reviews_PROC.csv` | The **guest experience record** — what travelers actually found | Guests (user-generated) | 5,999 rows × 6 columns |

The two CSVs link on `eg_property_id` — every property has exactly one description row and many review rows.

---

## The Fundamental Difference

> **Description = what the hotel says it is.
> Reviews = what guests say it was.**

This is not a size difference — it's a *source* difference.

### Description_PROC — The Hotel's "Promise"

Static, managed profile. Filled in once at onboarding and rarely updated. **One row per property.**

| Columns | Filled by |
|---------|-----------|
| `star_rating`, `check_in_*`, `check_out_*`, `pet_policy`, `children_and_extra_bed_policy`, `check_in_instructions`, `know_before_you_go` | **Hotel directly** — their own policies |
| `area_description`, `property_description`, `property_amenity_*`, `popular_amenities_list` | **Expedia** — curated/scraped from hotel info |
| `guestrating_avg_expedia` | **Expedia** — computed aggregate across all reviews |

**The problem with it**: Written once, becomes stale. Spa closes for renovation? Still shows spa. Policy changed? Nobody updates it.

### Reviews_PROC — The Guest's "Reality"

Dynamic, user-generated content. A new row is added every time a guest submits a review. **Many rows per property** (8–1,094).

| Columns | Filled by |
|---------|-----------|
| `rating` | **Guest** — JSON with up to 14 sub-category scores (1–5, with 0 = not rated) |
| `review_title` | **Guest** — optional headline (93% left it blank) |
| `review_text` | **Guest** — free-text review (29% left it blank) |
| `acquisition_date` | **Expedia platform** — when submitted |
| `lob` | **Expedia platform** — line of business (all 5,999 are `HOTEL`) |

**The problem with it**: Guests write what's top of mind. Some dimensions never get mentioned. Content is short, unstructured, and clustered around the same few topics.

### The Critical Insight

> **Description has 31 structured fields but many are empty or stale. Reviews have 6 fields but most are empty or vague. Neither source alone tells the full story.**

The gap between what Description *claims* and what Reviews *confirm* is exactly what our product targets.

---

## How They Join

```
Description_PROC (1 row per property)        Reviews_PROC (many rows per property)
─────────────────────────────────────        ─────────────────────────────────────
eg_property_id: abc123...              ←──   eg_property_id: abc123...  (review 1)
city: Broomfield, Colorado             ←──   eg_property_id: abc123...  (review 2)
star_rating: 4.0                             ...
spa: [6 treatment rooms...]            ←──   eg_property_id: abc123...  (review 1006)
pet_policy: dogs allowed
```

Join on `eg_property_id`. All 13 IDs match across both files (verified).

---

## The 13 Properties

| City | Country | Stars | Reviews |
|------|---------|-------|---------|
| Bell Gardens | United States | 2.0 | 1,094 |
| Frisco | United States | 3.5 | 1,065 |
| Broomfield | United States | 4.0 | 1,006 |
| Rome | Italy | N/A | 772 |
| Ocala | United States | 2.5 | 765 |
| Monterey | United States | 2.5 | 728 |
| Bochum | Germany | N/A | 152 |
| New Smyrna Beach | United States | 2.0 | 152 |
| Pompei | Italy | N/A | 146 |
| San Isidro de El General | Costa Rica | 3.5 | 51 |
| Bangkok | Thailand | 3.0 | 50 |
| Mbombela | South Africa | 3.5 | 10 |
| Freudenstadt | Germany | N/A | 8 |

N/A star ratings = genuinely missing in the data (not zero).

**Note**: Property names in `area_description` and `property_description` are replaced with `|MASK|` tokens — intentional anonymization. Our system works from surrounding context, not brand names.

---

## Finding 1 — Description Profiles Are Structurally Incomplete

Even the hotel's own profile has gaps:

| Missing Field | Properties Affected |
|---------------|-------------------|
| `property_amenity_spa` | **12 / 13 (92%)** |
| `property_amenity_activities_nearby` | 7 / 13 (54%) |
| `property_amenity_business_services` | 5 / 13 (38%) |
| `star_rating` | 4 / 13 (31%) |
| `property_amenity_things_to_do` | 4 / 13 (31%) |
| `property_amenity_outdoor` | 3 / 13 (23%) |
| `property_amenity_food_and_drink` | 2 / 13 (15%) |

> Even if reviews were perfect, travelers would still be missing info — the hotel's own profile is incomplete.

---

## Finding 2 — Guest Reviews Are Mostly Empty

| Metric | Value |
|--------|-------|
| Reviews with **no text at all** | 1,740 / 5,999 = **29%** |
| Reviews with **no title** | 5,560 / 5,999 = **93%** |
| Average review text length | **160 characters** (= one tweet) |
| Shortest review | 1 character |
| Longest review | 1,500 characters |

> A guest stayed 3 nights and submitted a star rating with no words. Nearly 1 in 3 did exactly that. The platform collected a number, not an insight.

---

## Finding 3 — The Rating System Barely Works

The `rating` field is a JSON object with 14 sub-categories. Rate of 0 means not rated (per data dictionary):

| Rating Dimension | NULL Rate | Status |
|-----------------|-----------|--------|
| `roomquality` | 100% | Dead — never used |
| `valueformoney` | 100% | Dead — never used |
| `checkin` | 100% | Dead — never used |
| `onlinelisting` | 100% | Dead — never used |
| `location` | 100% | Dead — never used |
| `convenienceoflocation` | ~100% | Dead — never used |
| `neighborhoodsatisfaction` | ~100% | Dead — never used |
| `communication` | ~100% | Dead — never used |
| `roomcomfort` | 87% | Mostly missing |
| `ecofriendliness` | 68% | Often skipped |
| `roomamenitiesscore` | 48% | Patchy |
| `service` | 23% | Partially filled |
| `hotelcondition` | 20% | Partially filled |
| `roomcleanliness` | 19% | Best filled |

> **8 of 14 rating dimensions are dead.** The platform asks for `valueformoney`, `checkin`, and `location` ratings and gets zero responses — every single time. These are exactly what future travelers most want to know.

---

## Finding 4 — Review Topic Coverage Is Lopsided

What guests write about clusters on the same few topics:
- **Over-covered**: cleanliness, staff/service, rooms
- **Under-covered**: spa, parking, value for money, noise, sustainability, check-in

Long-tail properties (8–50 reviews) are worst off — they may have gone a year without anyone mentioning specific amenities.

---

## Gap Categories: What the AI Should Target

Four distinct gap types, each requiring a different question strategy:

### Type 1 — Dead Rating Dimensions
Target: `valueformoney`, `checkin`, `location`, `communication` (100% null).

**Example**: *"How did check-in go — was it quick and smooth, or did you wait?"*

### Type 2 — Missing Amenity Documentation
Target: spa (92% missing), nearby activities (54%), business services (38%).

**Example**: *"Did you use the spa? We don't have recent info about it — was it open and worth visiting?"*

### Type 3 — Stale Review Coverage
Target: topics last mentioned >6 months ago across all reviews for this property.

**Example**: *"We noticed most reviews mention the pool, but nothing recent — is it still a highlight?"*

### Type 4 — Empty Reviews
Target: the 29% of reviewers who submitted a star rating with zero text.

**Example voice prompt**: *"In one sentence — what's the one thing you'd tell a friend about this place?"*

---

## The Three-Layer Analysis Per Property

Before generating any question, the system reads all three layers:

```
Layer 1 — Description gaps      What did the hotel FORGET to fill in?
          → "Spa is missing from profile"

Layer 2 — Review rating gaps    What did guests NEVER rate?
          → "Value for money: 0 ratings across 1,006 reviews"

Layer 3 — Review text gaps      What topics haven't been written about recently?
          → "Spa last mentioned 14 months ago"
```

LLM ranks across all three layers and selects the 1–2 highest-value gaps to ask about.

---

## Key Numbers for the Pitch Deck

- **29%** of reviews have zero text — nearly 1 in 3 is a silent star rating
- **93%** have no title — almost nobody writes a headline
- **8/14** rating dimensions are 100% null — structured data barely collected
- **160 chars** average review length — the length of a tweet
- **12/13** properties have no spa documentation — most under-covered amenity
- Reviews span **Jan 2024–Sep 2025** — older reviews describe hotels that may have changed

---

## Where to Go Next

| Document | What it covers |
|----------|---------------|
| [PROBLEM.md](PROBLEM.md) | Full challenge brief and problem framing |
| [IDEATION.md](IDEATION.md) | Product concepts including vendor-side loop |
| [FINAL_PIPELINE.md](FINAL_PIPELINE.md) | Current backend pipeline, route surface, and frontend integration contract |
| [../analysis/data_exploration.ipynb](../analysis/data_exploration.ipynb) | Reproducible notebook — run to verify all numbers above |
