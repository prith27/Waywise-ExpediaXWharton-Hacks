# WayWise — Formulas & Mathematical Logic

This document explains every formula in the WayWise aspect pipeline in depth —
what it computes, why it was chosen, what the constants mean, and how edge cases behave.

Read this alongside the code in `backend/services/aspect_pipeline/metrics.py` and
`backend/services/aspect_pipeline/evidence.py`.

---

## The Core Question

> For a given hotel and a given aspect (e.g. "parking"), how urgently does the
> platform need a fresh guest opinion?

The answer is a single number: **`combined_score ∈ [0, 1]`**. Higher = more urgent.
The top 3 aspects by `combined_score` become the candidates sent to the LLM for
question generation.

The score is built from three independent risk dimensions:

| Dimension | Symbol | Measures |
|-----------|--------|----------|
| Coverage Deficiency | **C** | How few reviews mention this aspect |
| Staleness | **S** | How old the existing evidence is |
| Uncertainty | **U** | How much guests disagree about this aspect |

```
combined_score = (C + S + U) / 3
```

Each dimension is in [0, 1]. They are weighted equally because no single risk factor
should dominate — a never-mentioned aspect (high C), a stale aspect (high S), and a
contested aspect (high U) are all equally worth asking about.

---

## Notation

For one hotel and one taxonomy label, let there be `n` evidence rows (one per historical review that mentioned this aspect).

For each evidence row `i`:

| Symbol | Meaning |
|--------|---------|
| `d_i` | Date the review was written (`acquisition_date`, or `created_at` if missing) |
| `a_i` | Age in days = `max(0, (as_of − d_i).days)` |
| `p_i⁺` | Stored positive polarity score for this review × aspect |
| `p_i⁰` | Stored neutral polarity score |
| `p_i⁻` | Stored negative polarity score |
| `as_of` | The aggregation reference date (usually today) |

---

## Step 1: Time-Decay Weights

### Formula

```
w_i = exp(−a_i / τ_r)
```

### Constants

| Constant | Value | Config key |
|----------|-------|------------|
| `τ_r` | **120 days** | `RECENCY_DECAY_TAU_DAYS` |

### What it does

Assigns a weight between 0 and 1 to each evidence row based on how old it is.
Recent evidence matters more. Old evidence fades.

### Why exponential decay?

- **Smooth**: No hard cutoff. A 121-day-old review doesn't suddenly disappear.
- **Memoryless**: The decay rate is proportional to the current value. This is the
  same function used in radioactive half-life, capacitor discharge, and moving averages.
- **Simple**: One parameter (`τ_r`) controls the entire curve.

### Decay curve

| Age (days) | Weight `w_i` | Interpretation |
|------------|-------------|----------------|
| 0 (today) | 1.000 | Full weight |
| 30 | 0.779 | Still very relevant |
| 60 | 0.607 | Moderately relevant |
| 90 | 0.472 | Starting to fade |
| 120 (= τ_r) | 0.368 | ~37% weight — the "half-life" point* |
| 180 | 0.223 | Fading fast |
| 240 | 0.135 | Barely contributing |
| 360 | 0.050 | Nearly gone |
| 720 (2 years) | 0.002 | Essentially zero |

*Note: τ_r is not a half-life in the traditional sense (half-life = τ × ln2 ≈ 83 days).
At `age = τ_r`, the weight is `1/e ≈ 0.368`.*

### Why 120 days?

Hotel amenities and conditions change on the scale of months, not weeks.
120 days (≈ 4 months) means:
- Last season's reviews still contribute meaningfully
- Reviews older than ~1 year contribute very little
- 2-year-old reviews are virtually ignored

### Code

```python
def _time_decay_weight(days_old: int) -> float:
    return exp(-float(days_old) / RECENCY_DECAY_TAU_DAYS)
```

---

## Step 2: Weighted Aggregation

### Formulas

Using the weights from Step 1, compute weighted totals across all `n` evidence rows:

```
N  = Σ w_i                     (weighted mention mass)
P⁺ = Σ w_i · p_i⁺              (weighted positive mass)
P⁰ = Σ w_i · p_i⁰              (weighted neutral mass)
P⁻ = Σ w_i · p_i⁻              (weighted negative mass)
A  = Σ w_i · a_i               (weighted age sum)
```

Then normalize the polarity distribution:

```
q⁺ = P⁺ / N
q⁰ = P⁰ / N
q⁻ = P⁻ / N
```

And compute the weighted average age:

```
avg_age = A / N
```

### What `N` means

`N` is **not** a raw count. It's the sum of time-decayed weights. Think of it as
"effective recent mentions."

- 10 reviews from today: N = 10.0
- 10 reviews from 120 days ago: N ≈ 3.68
- 10 reviews from 360 days ago: N ≈ 0.50

This is why `N` drives Coverage Deficiency — it measures how many *recent* reviews
discuss this aspect, not how many *total* reviews ever did.

### What `q⁺, q⁰, q⁻` mean

These are the normalized polarity probabilities, weighted by recency. They answer:
"Among recent reviews that mention this aspect, what fraction are positive / neutral / negative?"

```
q⁺ + q⁰ + q⁻ = 1.0  (always, by construction)
```

### Dominant polarity

```
dominant_polarity = argmax(q⁺, q⁰, q⁻)
```

This is stored as a human-readable label ("positive", "neutral", "negative") and
passed to the LLM so it knows the current guest sentiment trend for each aspect.

---

## Dimension 1: Coverage Deficiency (C)

### Formula

```
C = exp(−N / τ_c)
```

### Constants

| Constant | Value | Config key |
|----------|-------|------------|
| `τ_c` | **4.0** | `COVERAGE_TAU` |

### What it measures

How under-reviewed is this aspect? If guests rarely talk about parking, Coverage Deficiency
is high — meaning we should ask about parking.

### Behavior

| Weighted mentions (N) | C | Meaning |
|-----------------------|---|---------|
| 0 (never mentioned) | **1.000** | Maximum data gap — no one has ever talked about this |
| 1 | 0.779 | Mentioned once recently — still a big gap |
| 2 | 0.607 | A couple of mentions |
| 4 (= τ_c) | 0.368 | Moderate coverage |
| 8 | 0.135 | Well covered |
| 12 | 0.050 | Very well covered |
| 20 | 0.007 | Exhaustively covered — no need to ask |

### Why τ_c = 4.0?

This means it takes about 4 weighted recent mentions before Coverage Deficiency drops to 37%.
For our dataset (hotels with 8–1,094 reviews across 15 aspects), most aspects have
fewer than 10 recent weighted mentions. Setting τ_c = 4.0 provides good discrimination
in that range:
- 0–2 mentions: C is high (gap worth asking about)
- 4–8 mentions: C is moderate (might ask if S or U is also high)
- 10+ mentions: C is low (well-covered, not worth asking)

### Why not just count raw mentions?

Raw counts don't account for recency. An aspect mentioned 50 times in 2024 but
zero times in 2025 would show 50 mentions — looks well-covered. But the weighted
mention mass `N` would be near 0, correctly flagging it as a gap.

### Code

```python
def _coverage_deficiency(weighted_mentions: float) -> float:
    return exp(-weighted_mentions / COVERAGE_TAU)
```

---

## Dimension 2: Staleness (S)

### Formula

```
avg_age = A / N = Σ(w_i · a_i) / Σ(w_i)

S = 1 − exp(−avg_age / τ_s)
```

### Constants

| Constant | Value | Config key |
|----------|-------|------------|
| `τ_s` | **90 days** | `STALENESS_TAU_DAYS` |

### What it measures

How old is the evidence we have? Even if an aspect is well-covered (low C), the
information might be outdated. Staleness captures this: "we had data, but it's old."

### Behavior

| Weighted avg age (days) | S | Meaning |
|-------------------------|---|---------|
| 0 (all evidence from today) | **0.000** | Perfectly fresh |
| 30 | 0.283 | Reasonably fresh |
| 60 | 0.487 | Getting stale |
| 90 (= τ_s) | 0.632 | Moderately stale |
| 120 | 0.736 | Stale |
| 180 | 0.865 | Very stale |
| 365 | 0.983 | Extremely stale |

### Why `1 − exp(−x)` instead of `exp(−x)`?

Coverage Deficiency uses `exp(−x)` because more mentions = lower urgency (approaching 0).
Staleness inverts this: more age = higher urgency (approaching 1).

- `exp(−x)`: starts at 1, decays toward 0 → good for "more is better" (mentions)
- `1 − exp(−x)`: starts at 0, grows toward 1 → good for "more is worse" (age)

### Why τ_s = 90 days?

Three months is a natural staleness threshold for hotel information:
- New restaurant opened? Relevant after 3 months.
- Pool closed for renovation? Definitely stale after 3 months.
- Check-in process changed? Guests need to know within a season.

At 90 days, S = 0.63 — solidly in the "ask about this" range. At 180 days, S = 0.87 — very urgent.

### Why weighted average age, not just "days since last mention"?

`days_since_last_mention` is stored separately but is **not** what drives Staleness.
Consider:

- **Scenario A**: 1 mention yesterday, 50 mentions 2 years ago
  - `days_since_last_mention` = 1 (looks fresh!)
  - `avg_age` ≈ 1 day (recent mention dominates because old ones have near-zero weight)

- **Scenario B**: 3 mentions 6 months ago, nothing since
  - `days_since_last_mention` = 180
  - `avg_age` ≈ 180 days

The weighted average gives a more honest picture because old evidence naturally
fades via time-decay weights — you can't game staleness with a single ancient review.

### Edge case: no evidence at all

If `N = 0` (no evidence), the function returns S = 1.0 (maximum staleness).
This is correct: absence of evidence is the ultimate staleness.

### Code

```python
def _staleness(average_age_days: float) -> float:
    return 1.0 - exp(-average_age_days / STALENESS_TAU_DAYS)
```

---

## Dimension 3: Uncertainty (U)

### Formula

```
U = −Σ_k (q_k · log(q_k + ε)) / log(3)     where k ∈ {+, 0, −}
```

### Constants

| Constant | Value | Config key |
|----------|-------|------------|
| `ε` | **1e-12** | `UNCERTAINTY_EPSILON` |

### What it measures

How much do guests disagree about this aspect? If 80% say positive and 20% say
negative, that's low uncertainty — the consensus is positive. If it's 35% / 30% / 35%,
uncertainty is very high — future guests have no reliable signal.

### Why Shannon entropy?

Shannon entropy is the standard information-theoretic measure of "how spread out is
a probability distribution?"

Raw entropy for a 3-class distribution:

```
H = −Σ q_k · log(q_k)
```

H ranges from 0 (one class has all the mass) to log(3) ≈ 1.099 (uniform distribution).

We normalize by dividing by `log(3)` so the result is always in [0, 1]:

```
U = H / log(3)
```

### Behavior

| Distribution (pos, neu, neg) | U | Meaning |
|------------------------------|---|---------|
| (1.0, 0.0, 0.0) | **0.000** | Perfect consensus — everyone agrees it's positive |
| (0.8, 0.1, 0.1) | 0.440 | Strong consensus with some noise |
| (0.5, 0.3, 0.2) | 0.876 | Mixed opinions |
| (0.4, 0.2, 0.4) | 0.920 | Guests split between positive and negative |
| (0.33, 0.33, 0.33) | **1.000** | Maximum uncertainty — perfectly even split |

### Why does uncertainty matter for question generation?

Consider the parking aspect for a hotel:
- If 90% of guests say parking is great → low U → no need to ask
- If 50% say great, 50% say terrible → high U → worth asking the current guest
  to break the tie

Uncertainty identifies **contested aspects** where one more data point adds the most
informational value.

### Why ε = 1e-12?

The `log(0)` is undefined. When a class probability is exactly 0 (e.g., no guest
ever said neutral), we need a tiny epsilon to avoid `log(0)`. `1e-12` is small
enough to not affect the result but large enough to prevent numerical errors.

`q · log(q + ε)` when `q = 0`: `0 · log(1e-12) = 0` — contributes nothing, as expected.

### Code

```python
def _normalized_entropy(probabilities: list[float]) -> float:
    k = len(probabilities)
    if k <= 1:
        return 0.0
    entropy = -sum(p * log(p + UNCERTAINTY_EPSILON) for p in probabilities)
    return entropy / log(float(k))
```

---

## Combined Score

### Formula

```
combined_score = (w_C · C + w_S · S + w_U · U) / (w_C + w_S + w_U)
```

### Constants

| Constant | Value | Config key |
|----------|-------|------------|
| `w_C` | **1/3** | `WEIGHT_COVERAGE_DEFICIENCY` |
| `w_S` | **1/3** | `WEIGHT_STALENESS` |
| `w_U` | **1/3** | `WEIGHT_UNCERTAINTY` |

Since all weights are equal:

```
combined_score = (C + S + U) / 3
```

### Range

All three dimensions are in [0, 1], so `combined_score ∈ [0, 1]`.

- **0.0** = perfectly covered, fresh, unanimous → no need to ask
- **1.0** = never mentioned, ancient, maximally conflicted → urgently ask

### Why equal weights?

Each dimension captures a genuinely different risk:

| Risk | Without it, you'd miss... |
|------|--------------------------|
| C (coverage) | Aspects no guest has ever talked about |
| S (staleness) | Aspects that were well-known 2 years ago but may have changed |
| U (uncertainty) | Aspects guests actively disagree about |

Equal weighting is the safest default when there's no empirical data on which risk
matters more. The weights are configurable in `config.py` if future experiments
suggest otherwise.

### Worked examples

**Example 1: Spa never mentioned**

```
N = 0, avg_age = 0, q = (0, 0, 0)

C = exp(0 / 4.0) = 1.000
S = 1.0 (no evidence → max staleness)
U = 0.0 (no distribution to be uncertain about)

combined_score = (1.0 + 1.0 + 0.0) / 3 = 0.667
```

High score. The system should ask about the spa.

**Example 2: Parking mentioned once, 8 months ago, negative**

```
N = exp(-240/120) = 0.135
avg_age ≈ 240 days
q = (0.05, 0.10, 0.85) (strongly negative)

C = exp(-0.135 / 4.0) = 0.967
S = 1 - exp(-240 / 90) = 0.930
U = -[0.05·log(0.05) + 0.10·log(0.10) + 0.85·log(0.85)] / log(3)
  ≈ 0.493

combined_score = (0.967 + 0.930 + 0.493) / 3 = 0.797
```

Very high. Under-covered, stale, and somewhat uncertain. This is a strong
candidate for a follow-up question.

**Example 3: Location reviewed frequently, last week, guests all agree it's great**

```
N ≈ 8.5 (many recent mentions)
avg_age ≈ 25 days
q = (0.85, 0.10, 0.05)

C = exp(-8.5 / 4.0) = 0.119
S = 1 - exp(-25 / 90) = 0.243
U ≈ 0.493

combined_score = (0.119 + 0.243 + 0.493) / 3 = 0.285
```

Low score. Well-covered, fresh, and reasonably agreed upon.
The system won't waste the guest's time asking about location.

---

## Evidence Collapse Formulas

Before the hotel-level metrics, individual reviews go through a collapse stage.
A single review might mention "spa", "hot tub", and "sauna" — all mapping to
the `spa_wellness` taxonomy label. These are collapsed into one evidence row.

### Trigger-level scoring

Each matched trigger phrase is scored by DeBERTa:

```
input = (full_review_text, trigger_phrase)
output = softmax → (positive_score, neutral_score, negative_score)
```

### Collapse across triggers for one taxonomy

For triggers `t_1, t_2, ..., t_n` all belonging to the same taxonomy label:

```
pos = mean(positive_score_1, ..., positive_score_n)
neu = mean(neutral_score_1, ..., neutral_score_n)
neg = mean(negative_score_1, ..., negative_score_n)

final_label = argmax(pos, neu, neg)
```

### Why mean, not max?

If a guest mentions "spa" positively and "hot tub" negatively in the same review,
the mean captures the mixed sentiment. Max would lose this signal — it would pick
whichever trigger was strongest and ignore the other.

### Conflict detection

```
has_conflict = True  if  pos > neu  AND  neg > neu  AND  abs(pos - neg) ≤ 0.15
```

This flags reviews where the guest expressed both positive and negative sentiment
about the same aspect with roughly equal strength. `has_conflict` is metadata only
— it doesn't change the final label (which is still `argmax`). It's a signal for
the Uncertainty dimension at the hotel level.

| Constant | Value | Config key |
|----------|-------|------------|
| Conflict margin | **0.15** | `CONFLICT_MARGIN` |

---

## Online Ranking

At request time, the system reads the top candidates directly from SQLite:

```sql
SELECT * FROM hotel_aspect_state
WHERE hotel_id = ?
ORDER BY combined_score DESC
LIMIT 3
```

| Constant | Value | Config key |
|----------|-------|------------|
| Candidate limit | **3** | `ONLINE_CANDIDATE_LIMIT` |

This is a pure database read. No recomputation of metrics, no DeBERTa calls,
no re-reading of historical reviews. The entire online path is:

```
SQLite lookup (~1ms) → GPT-5.4-nano (~300ms) → response
```

### Why top 3, not top 1 or top 5?

- **Top 1**: The LLM gets only one aspect, limiting the quality and diversity of
  questions. If the guest already covered that aspect in their review, the LLM
  has no fallback.
- **Top 5**: Adds noise. The LLM might get confused by low-scoring candidates
  that aren't really worth asking about. Also increases input tokens and cost.
- **Top 3**: Sweet spot — gives the LLM enough to pick from while keeping input
  focused. The LLM generates 2 questions from 3 candidates, so it naturally
  drops the least relevant one.

---

## Full Constants Reference

| Constant | Symbol | Value | Unit | Purpose |
|----------|--------|-------|------|---------|
| `RECENCY_DECAY_TAU_DAYS` | τ_r | 120 | days | Time-decay half-life for evidence weighting |
| `COVERAGE_TAU` | τ_c | 4.0 | weighted mentions | Coverage deficiency decay |
| `STALENESS_TAU_DAYS` | τ_s | 90 | days | Staleness growth rate |
| `UNCERTAINTY_EPSILON` | ε | 1e-12 | — | Numerical stability for log(0) |
| `CONFLICT_MARGIN` | — | 0.15 | probability | Polarity conflict threshold |
| `WEIGHT_COVERAGE_DEFICIENCY` | w_C | 1/3 | — | Combined score weight for C |
| `WEIGHT_STALENESS` | w_S | 1/3 | — | Combined score weight for S |
| `WEIGHT_UNCERTAINTY` | w_U | 1/3 | — | Combined score weight for U |
| `ONLINE_CANDIDATE_LIMIT` | — | 3 | aspects | Top-k sent to LLM |
| `FOLLOW_UP_QUESTION_COUNT` | — | 2 | questions | Output count per review |
| `FOLLOW_UP_MODEL_ID` | — | gpt-5.4-nano | — | LLM for question wording |
| `MODEL_ID` | — | yangheng/deberta-v3-base-absa-v1.1 | — | ABSA polarity model |
| `MAX_LENGTH` | — | 512 | tokens | DeBERTa tokenizer truncation |

All constants live in `backend/services/aspect_pipeline/config.py`.

---

## Summary: From Review to Score

```
                     ┌─────────────────────────┐
                     │    Historical review     │
                     │ "The spa was great but   │
                     │  parking was a nightmare"│
                     └────────────┬────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │   Stage 1: Aspect Match    │
                    │  spa_wellness → "spa"      │
                    │  parking → "parking"       │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │  Stage 2: DeBERTa ABSA     │
                    │  (text, "spa") → positive  │
                    │  (text, "parking") → neg   │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │  Stage 3: Collapse          │
                    │  1 row per taxonomy label  │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │  Stage 4: Aggregate         │
                    │  C + S + U → combined_score │
                    │  per (hotel, aspect)        │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │  Online: SELECT top 3       │
                    │  ORDER BY combined_score    │
                    │  DESC LIMIT 3               │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │  GPT-5.4-nano → 2 questions │
                    └─────────────────────────────┘
```
