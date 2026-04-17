# WayWise — Architecture & Logic

**Live app**: [way-wise-wharton-hacks.vercel.app](https://way-wise-wharton-hacks.vercel.app)

This is the main technical reference for the WayWise aspect pipeline.
It covers the end-to-end system: how reviews are analyzed, how aspects are ranked,
how follow-up questions are generated, and how the guest and vendor flows work.

---

## System Overview

WayWise is a hotel review intelligence system built for the Expedia Group challenge.
The core idea: **detect what information is missing or stale for a hotel, then ask
the right follow-up question to the right guest at the right moment.**

The system is split into two halves:

1. **Offline** — DeBERTa ABSA runs once over historical reviews and stores results in SQLite
2. **Online** — runtime requests read precomputed state and make one cheap LLM call

```mermaid
flowchart LR
    subgraph Offline["Offline (runs once)"]
        CSV["Historical CSV Reviews"] --> Match["Aspect Matching"]
        Match --> ABSA["DeBERTa ABSA\nPolarity Scoring"]
        ABSA --> Evidence["review_aspect_evidence\n(SQLite)"]
        Evidence --> Metrics["C + S + U\nMetric Computation"]
        Metrics --> State["hotel_aspect_state\n(SQLite)"]
    end

    subgraph Online["Online (per guest review)"]
        Review["Guest writes review"] --> Rank["Top-3 Aspect Lookup\n(SQLite read)"]
        State --> Rank
        Rank --> LLM["GPT-5.4-nano\nQuestion Generation"]
        LLM --> Q["2 Follow-Up Questions"]
        Q --> Answer["Guest answers Q1, Q2"]
        Answer --> Incr["Incremental Update:\nDeBERTa re-scores new text\n→ rebuild hotel state"]
        Incr -->|"updated scores\nfeed next guest"| State
    end

    style Offline fill:#1a1a2e,stroke:#c4622d,color:#e8dcc8
    style Online fill:#1a1a2e,stroke:#16a34a,color:#e8dcc8
```

---

## Guest Review Flow (End-to-End)

This is the complete journey from a guest landing on the review page to completion.

```mermaid
sequenceDiagram
    participant G as Guest (Browser)
    participant FE as Next.js Frontend
    participant BE as FastAPI Backend
    participant DB as SQLite
    participant LLM as GPT-5.4-nano

    G->>FE: Write free-text review (voice or text)
    FE->>BE: POST /aspect-pipeline/follow-up-questions
    BE->>DB: SELECT top 3 from hotel_aspect_state ORDER BY combined_score DESC
    DB-->>BE: 3 aspect candidates
    BE->>LLM: review_text + 3 candidates
    LLM-->>BE: 2 structured questions (JSON)
    BE-->>FE: questions + candidates
    FE->>G: Show Question 1 of 2
    G->>FE: Answer Q1 (voice or text)
    FE->>G: Show Question 2 of 2
    G->>FE: Answer Q2 (voice or text)
    FE->>BE: POST /aspect-pipeline/incremental-review
    BE->>DB: Store new evidence + rebuild hotel state
    FE->>G: "Thank you!" with topics helped
```

### Step-by-step breakdown

| Step | What happens | Who does the work |
|------|-------------|-------------------|
| 1. **Write review** | Guest writes free-text review via keyboard or Web Speech API (voice). Generic starter chips shown — no aspect targeting yet. | Browser |
| 2. **Generate questions** | Frontend sends review text + hotel_id to backend. Backend looks up top 3 highest-scoring aspects from precomputed state. GPT-5.4-nano generates exactly 2 follow-up questions. | Backend + LLM |
| 3. **Answer Q1** | Guest sees question 1 with quick-answer chips and a text/voice input area. They answer via text, voice, or chip tap. | Browser |
| 4. **Answer Q2** | Same flow for question 2. Progress dots show "Q1 → Q2 → Done". | Browser |
| 5. **Submit** | Answers are sent as an incremental review. DeBERTa analyzes the new text, stores evidence, and rebuilds hotel state. | Backend |
| 6. **Done** | Guest sees "Thank you" with a summary of all topics they helped with. | Browser |

### Why the first review is unbiased

The initial review form shows **generic** starter chips ("Room was spotless", "Great location", etc.) — not aspect-targeted ones. Aspect targeting only kicks in after the guest submits and `POST /follow-up-questions` runs. This ensures the free-text review captures what the guest genuinely thought, uninfluenced by what the system wants to know.

---

## The Aspect Pipeline (Offline)

### Fixed Taxonomy (15 aspects)

Every review is matched against a fixed set of 15 aspect labels:

| # | Label | Example aliases |
|---|-------|----------------|
| 1 | `location` | location, nearby, central, transport |
| 2 | `staff_service` | staff, service, helpful, friendly |
| 3 | `wifi_internet` | wifi, wi-fi, internet, connection |
| 4 | `parking` | parking, garage, valet |
| 5 | `spa_wellness` | spa, sauna, massage, hot tub, jacuzzi |
| 6 | `food_drink` | food, restaurant, bar, breakfast |
| 7 | `activities` | gym, fitness, pool, tennis |
| 8 | `outdoor_spaces` | garden, terrace, balcony, view |
| 9 | `family` | kids, children, family, playground |
| 10 | `pet_friendliness` | pet, dog, cat, animal |
| 11 | `accessibility` | wheelchair, accessible, elevator |
| 12 | `business_facilities` | business center, conference, meeting |
| 13 | `convenience_amenities` | laundry, shuttle, ATM |
| 14 | `checkin_checkout` | check-in, check in, front desk, arrival |
| 15 | `property_policies` | policy, deposit, rules, fees |

Full alias map: `backend/services/aspect_pipeline/taxonomy.py`

**Why fixed?** Deterministic, auditable, and the scoring math works on a known set.

### Stage 1: Aspect Matching

For each review, scan text for alias phrases.

```mermaid
flowchart TD
    R["Review text"] --> Norm["Normalize whitespace"]
    Norm --> Exact["Exact regex match\nfor each alias phrase"]
    Exact --> Best["Best-match rule:\none trigger per taxonomy label"]
    Best --> Triggers["List of TriggerMatch rows"]

    style R fill:#2d2d44,stroke:#c4622d,color:#e8dcc8
    style Triggers fill:#2d2d44,stroke:#16a34a,color:#e8dcc8
```

- **Normalization**: `re.sub(r"\s+", " ", str(text).strip())` — null-safe, whitespace-collapsed
- **Exact matching**: `re.finditer(re.escape(phrase), text, flags=re.IGNORECASE)`
- **Fuzzy matching**: Disabled by default (`DEFAULT_USE_FUZZY = False`). If enabled, uses `rapidfuzz` on sliding token windows. Exact always wins over fuzzy.
- **Best-match rule**: Per taxonomy label, only the single best trigger is kept. If "spa", "hot tub", and "sauna" all match `spa_wellness`, only the strongest one is used.

Code: `backend/services/aspect_pipeline/matching.py`

### Stage 2: Aspect-Conditioned Polarity Scoring (DeBERTa)

Model: **`yangheng/deberta-v3-base-absa-v1.1`** — a DeBERTa-v3 fine-tuned for Aspect-Based Sentiment Analysis (ABSA).

This is **not** sentence-level sentiment. The input is a text pair:

```
(full_review_text, trigger_phrase)
```

So `"parking was a nightmare but the pool was amazing"` produces:
- `(text, "parking")` → **negative**
- `(text, "pool")` → **positive**

Output: softmax over 3 classes → `positive_score`, `neutral_score`, `negative_score`.

- Free, open-weights model (MIT license, HuggingFace)
- Runs on CPU, no GPU needed
- ~750 MB download, cached locally after first run
- $0.00 per inference

Code: `backend/services/aspect_pipeline/polarity.py`

### Stage 3: Collapse Triggers → One Evidence Row

Multiple triggers for the same taxonomy label in one review are collapsed:

```
pos = mean(positive_score_i)
neu = mean(neutral_score_i)
neg = mean(negative_score_i)
final_label = argmax(pos, neu, neg)
```

One row in `review_aspect_evidence` per `(hotel_id, review_id, taxonomy_label)`.

Code: `backend/services/aspect_pipeline/evidence.py`

### Stage 4: Hotel-Level Metric Computation (C + S + U)

All evidence rows for one hotel aggregate into a **risk score** per `(hotel, aspect)`.

```mermaid
flowchart LR
    E["All evidence rows\nfor one hotel"] --> C["C: Coverage\nDeficiency"]
    E --> S["S: Staleness"]
    E --> U["U: Uncertainty"]
    C --> Score["combined_score\n= (C + S + U) / 3"]
    S --> Score
    U --> Score
    Score --> State["hotel_aspect_state\n(SQLite)"]

    style E fill:#2d2d44,stroke:#c4622d,color:#e8dcc8
    style State fill:#2d2d44,stroke:#16a34a,color:#e8dcc8
```

#### Time-decay weight

```
w_i = exp(−age_days / 120)
```

A review from today has weight 1.0. A review 120 days old has weight ≈ 0.37. Reviews 2+ years old contribute almost nothing.

#### C — Coverage Deficiency

*How under-reviewed is this aspect?*

```
N = Σ w_i                     (weighted mention mass)
C = exp(−N / 4.0)
```

| Weighted mentions | C | Meaning |
|---|---|---|
| 0 (never mentioned) | 1.0 | Maximum data gap |
| 4 | 0.37 | Moderate coverage |
| 12 | 0.05 | Well-covered |

#### S — Staleness

*How old is the evidence?*

```
avg_age = Σ(w_i · age_i) / N
S = 1 − exp(−avg_age / 90)
```

| Avg age | S | Meaning |
|---|---|---|
| 30 days | 0.28 | Fresh |
| 90 days | 0.63 | Getting stale |
| 180 days | 0.86 | Very stale |

#### U — Uncertainty

*How much do guests disagree?*

```
U = −Σ (q_k · log(q_k + ε)) / log(3)    k ∈ {pos, neu, neg}
```

Normalized Shannon entropy. U ≈ 0 when one polarity dominates; U ≈ 1 when guests are split evenly.

#### Combined Score

```
combined_score = (C + S + U) / 3
```

All three dimensions are in [0, 1]. Higher score = more valuable to ask about.

| Scenario | C | S | U | Score |
|---|---|---|---|---|
| Spa listed, 0 reviews ever | 1.0 | 1.0 | 0.0 | 0.67 |
| Wifi last reviewed 2 yrs ago, mixed | 0.3 | 0.9 | 0.8 | 0.67 |
| Pool reviewed last week, all positive | 0.1 | 0.1 | 0.0 | 0.07 |
| Parking mentioned once 8 months ago | 0.7 | 0.7 | 0.1 | 0.50 |

For full formula derivations, worked examples, and constant explanations, see [`FORMULAS.md`](FORMULAS.md).

Code: `backend/services/aspect_pipeline/metrics.py`

### Stage 5: Rebuild hotel_aspect_state

One row per `(hotel_id, taxonomy_label)` in `hotel_aspect_state`. Rebuild is a full refresh for one hotel — upserts new rows, deletes stale ones.

Only `source = "bootstrap"` or `source = "incremental"` evidence counts toward production state.

Code: `backend/services/aspect_pipeline/state_store.py`

### Stage 6: Bootstrap (Historical Data)

Processes all historical CSV reviews through stages 1–5 in a background thread.

- Runs automatically on first server start (if `hotel_aspect_state` is empty)
- ~13 hotels × ~100 reviews × ~3 aspect hits = ~3,900 DeBERTa inferences
- Takes 5–15 minutes on CPU, non-blocking — server responds immediately
- Subsequent restarts: 0 cost, reads from SQLite

Code: `backend/services/aspect_pipeline/bootstrap.py`

### Stage 7: Incremental Update (Live Feedback Loop)

When a guest submits a new review (or answers follow-up questions), their response
updates the hotel's aspect state in real time — so the **next** guest gets better questions.

```mermaid
flowchart TD
    New["New guest review or\nfollow-up answer"] --> Analyze["DeBERTa ABSA\nanalyzes the new text"]
    Analyze --> Evidence["New evidence rows\nstored with source = 'incremental'"]
    Evidence --> Rebuild["Rebuild hotel_aspect_state\nfor this hotel only"]
    Rebuild --> Updated["C + S + U scores\nupdated for all aspects"]
    Updated --> Next["Next guest gets\nbetter-ranked questions"]

    Next -.->|"cycle repeats"| New

    style New fill:#2d2d44,stroke:#c4622d,color:#e8dcc8
    style Updated fill:#2d2d44,stroke:#16a34a,color:#e8dcc8
    style Next fill:#2d2d44,stroke:#16a34a,color:#e8dcc8
```

**How it works step by step:**

1. Frontend sends `POST /aspect-pipeline/incremental-review` with the hotel_id, review text, and a stable review_id
2. Backend runs DeBERTa aspect matching + polarity scoring on the new text (same stages 1–3 as bootstrap)
3. Any prior incremental evidence with the same review_id is deleted (idempotent replacement)
4. New collapsed evidence rows are stored with `source = "incremental"`
5. `hotel_aspect_state` is rebuilt **for that single hotel only** — all C, S, U scores are recalculated
6. The next guest who submits a review for this hotel will get follow-up questions based on the updated state

**What this means in practice:**

- If 5 guests in a row answer questions about parking, the parking aspect's Coverage Deficiency (C) drops. The system stops asking about parking and moves to the next most urgent aspect.
- Fresh answers reduce Staleness (S) for that aspect.
- Consistent answers reduce Uncertainty (U).
- The system self-corrects over time — it always asks about whatever is most valuable *right now*.

**Important**: The rebuild is per-hotel and takes milliseconds (it's just math over SQLite rows). It does **not** re-run bootstrap or re-process historical reviews. Only the new text goes through DeBERTa.

Code: `backend/routers/aspect_pipeline.py` (`process_incremental_review`)

---

## Question Generation Logic

This is the only LLM call on the live request path.

### What the LLM receives

```mermaid
flowchart TD
    subgraph Input
        RT["Guest's review text\n~100–200 tokens"]
        C1["Candidate 1: aspect, scores, polarity"]
        C2["Candidate 2: aspect, scores, polarity"]
        C3["Candidate 3: aspect, scores, polarity"]
    end

    subgraph LLM["GPT-5.4-nano"]
        SP["System prompt:\n- Generate exactly 2 questions\n- Use only provided candidates\n- Don't ask what's already in review\n- Return JSON with question + reason"]
    end

    subgraph Output
        Q1["Question 1 + reason"]
        Q2["Question 2 + reason"]
    end

    Input --> LLM --> Output

    style Input fill:#2d2d44,stroke:#c4622d,color:#e8dcc8
    style LLM fill:#2d2d44,stroke:#e8dcc8,color:#e8dcc8
    style Output fill:#2d2d44,stroke:#16a34a,color:#e8dcc8
```

### Model & config

| Setting | Value |
|---|---|
| Model | `gpt-5.4-nano` |
| Questions per review | 2 |
| Output format | Strict JSON schema enforcement |
| Reasoning effort | `none` (fast, no chain-of-thought) |
| Max output tokens | 400 |

### System prompt rules

1. Return **exactly 2** questions as JSON
2. Use **only** the provided aspect candidates
3. Read the review text and **do not ask** for information already clearly present
4. Each item must have `question` (shown to guest) and `reason` (internal, for debugging)
5. Questions must be concise, natural, and non-redundant

### Strict JSON schema

```json
{
  "questions": [
    { "question": "...", "reason": "..." },
    { "question": "...", "reason": "..." }
  ]
}
```

If the LLM returns invalid output or the wrong number of questions, the backend returns `502`.

### Why this design works

| Design choice | Why |
|---|---|
| Score aspects offline, not at request time | DeBERTa is slow (~200ms/pair). Precomputing avoids 15s+ latency per request. |
| GPT only writes the question, not picks the topic | Cheaper, faster, more consistent. The math picks the topic. |
| Top 3 candidates, not all 15 | Focuses the LLM. Reduces input tokens. Prevents irrelevant questions. |
| 2 questions, not 1 | Doubles information gain per guest interaction with minimal friction. |
| Strict JSON schema | Eliminates parsing failures. Backend validates shape + count. |

Code: `backend/services/question_gen.py`, `backend/routers/aspect_pipeline.py`

---

## Vendor Dashboard

The vendor (hotel operator) sees a dashboard with:

- **KPI cards**: Freshness score, gap count, recent answers count, stale aspects
- **Gap cards**: Layer 1 (description gaps), Layer 2 (rating gaps), Layer 3 (review text gaps)
- **Recent guest answers**: What guests told you in follow-up questions
- **Change log**: Vendor-submitted property updates

```mermaid
flowchart TD
    subgraph Vendor Flow
        V["Vendor selects property"] --> Dash["GET /vendor/dashboard/:id"]
        Dash --> KPI["KPI Cards\nFreshness · Gaps · Answers"]
        Dash --> Gaps["Gap Cards\nDescription · Rating · Text"]
        Dash --> Answers["Recent Guest Answers"]
        Dash --> Log["Vendor Change Log"]
    end

    style Vendor Flow fill:#1a1a2e,stroke:#c4622d,color:#e8dcc8
```

---

## API Route Surface

### Guest review flow

| Method | Route | Purpose |
|--------|-------|---------|
| `GET` | `/properties` | List all hotels |
| `GET` | `/property/:id` | Hotel details + about summary + recent reviews |
| `POST` | `/aspect-pipeline/follow-up-questions` | Generate 2 follow-up questions for a review |
| `POST` | `/aspect-pipeline/incremental-review` | Submit new review → update hotel state |

### Vendor flow

| Method | Route | Purpose |
|--------|-------|---------|
| `GET` | `/vendor/dashboard/:id` | Full vendor dashboard data |
| `POST` | `/vendor/change` | Log a property change |

### Pipeline management

| Method | Route | Purpose |
|--------|-------|---------|
| `POST` | `/aspect-pipeline/bootstrap/start` | Trigger bootstrap (auto on first start) |
| `GET` | `/aspect-pipeline/bootstrap/jobs/:id` | Check bootstrap progress |
| `GET` | `/aspect-pipeline/top-candidates/:id` | Inspect top aspects for a hotel |
| `POST` | `/aspect-pipeline/hotel-state/:id/rebuild` | Force-rebuild one hotel's state |

---

## SQLite Tables

| Table | Purpose | Rows |
|-------|---------|------|
| `review_aspect_evidence` | Per-review per-taxonomy evidence (polarity, triggers) | ~5,000+ |
| `hotel_aspect_state` | Aggregated per-hotel per-taxonomy ranking state | ~195 (13 × 15) |
| `aspect_bootstrap_jobs` | Bootstrap job tracking | 1 per run |
| `guest_answers` | Guest follow-up answers | grows with usage |
| `vendor_changes` | Vendor property change log | grows with usage |
| `property_about` | Structured hotel summaries (generated once) | 13 |

---

## Tech Stack

```mermaid
flowchart TB
    subgraph Frontend["Frontend — Vercel"]
        Next["Next.js (App Router)"]
        React["React + TypeScript"]
        TW["Tailwind CSS"]
        Voice["Web Speech API\n(browser-native STT)"]
    end

    subgraph Backend["Backend — Google Cloud Run"]
        FastAPI["FastAPI (Python)"]
        DeBERTa["DeBERTa-v3 ABSA\n(HuggingFace, CPU)"]
        SQLite["SQLite"]
        OpenAI["GPT-5.4-nano\n(OpenAI API)"]
    end

    Next -->|"/api/* proxy"| FastAPI
    Voice -->|transcript| Next
    FastAPI --> DeBERTa
    FastAPI --> SQLite
    FastAPI --> OpenAI

    style Frontend fill:#1a1a2e,stroke:#c4622d,color:#e8dcc8
    style Backend fill:#1a1a2e,stroke:#16a34a,color:#e8dcc8
```

| Layer | Technology | Role |
|-------|-----------|------|
| Frontend | Next.js 14, React, TypeScript, Tailwind | Guest + Vendor UI |
| Voice input | Web Speech API (SpeechRecognition) | Browser-native speech-to-text, no server cost |
| Backend | FastAPI, Python 3.11+ | API server, pipeline orchestration |
| NLP | DeBERTa-v3-base ABSA | Aspect-conditioned sentiment (free, offline, CPU) |
| LLM | GPT-5.4-nano | Question wording only (one call per review) |
| Storage | SQLite | Evidence, state, answers, vendor changes |
| Data | Expedia CSV files | Historical reviews + property descriptions |

---

## File Map

### Backend — Core pipeline

| File | Purpose |
|------|---------|
| `backend/services/aspect_pipeline/taxonomy.py` | Fixed 15-aspect taxonomy + alias map |
| `backend/services/aspect_pipeline/matching.py` | Stage 1: aspect matching (exact + optional fuzzy) |
| `backend/services/aspect_pipeline/polarity.py` | Stage 2: DeBERTa ABSA polarity scoring |
| `backend/services/aspect_pipeline/evidence.py` | Stage 3: collapse triggers → evidence rows |
| `backend/services/aspect_pipeline/metrics.py` | Stage 4: C + S + U metric computation |
| `backend/services/aspect_pipeline/state_store.py` | Stage 5: rebuild hotel_aspect_state |
| `backend/services/aspect_pipeline/bootstrap.py` | Stage 6: offline bootstrap from CSV |
| `backend/services/aspect_pipeline/online.py` | Stage 7: top-k candidate lookup |
| `backend/services/aspect_pipeline/config.py` | All pipeline constants and thresholds |
| `backend/services/question_gen.py` | GPT-5.4-nano question generation |
| `backend/routers/aspect_pipeline.py` | API routes for the pipeline |

### Backend — Supporting

| File | Purpose |
|------|---------|
| `backend/main.py` | FastAPI entrypoint, startup lifecycle |
| `backend/data/loader.py` | CSV loading, gap/digest/about warmers |
| `backend/routers/properties.py` | Property listing + detail routes |
| `backend/routers/guest.py` | Legacy guest routes + answer submission |
| `backend/routers/vendor.py` | Vendor dashboard + change log routes |
| `backend/db/database.py` | SQLAlchemy engine + session factory |
| `backend/db/aspect_pipeline_models.py` | SQLAlchemy models for pipeline tables |
| `backend/db/aspect_pipeline_schemas.py` | Pydantic schemas for API request/response |

### Frontend

| File | Purpose |
|------|---------|
| `frontend/app/page.tsx` | Landing page |
| `frontend/app/guest/page.tsx` | Guest property selection (card grid) |
| `frontend/app/guest/[propertyId]/review/page.tsx` | Review + follow-up questions flow |
| `frontend/app/vendor/page.tsx` | Vendor property selection |
| `frontend/app/vendor/[propertyId]/page.tsx` | Vendor dashboard |
| `frontend/lib/api.ts` | API client with TypeScript types |
| `frontend/components/guest/ReviewForm.tsx` | Review text input (voice + text) |
| `frontend/components/guest/VoiceSession.tsx` | Voice input component |
| `frontend/components/vendor/GapDashboard.tsx` | Vendor gap/KPI dashboard |

---

## Production Deployment

```mermaid
flowchart LR
    Browser["Browser\n(way-wise-wharton-hacks.vercel.app)"]
    Vercel["Vercel Serverless\n(/api/* proxy)"]
    CloudRun["Google Cloud Run\n(us-central1, 2 GB RAM)"]
    SQLite2["SQLite\n(pre-bootstrapped)"]
    DeBERTa2["DeBERTa ABSA\n(baked into image)"]
    OpenAI2["GPT-5.4-nano\n(OpenAI API)"]

    Browser -->|"HTTPS"| Vercel
    Vercel -->|"server-side proxy"| CloudRun
    CloudRun --> SQLite2
    CloudRun --> DeBERTa2
    CloudRun --> OpenAI2
```

| Component | Platform | Key Details |
|-----------|----------|-------------|
| **Frontend** | Vercel (free Hobby tier) | Auto-deploys on push to `main`. Server-side proxy hides backend URL from browser. |
| **Backend** | Google Cloud Run | 2 GB RAM, min 1 instance (always warm), pre-bootstrapped SQLite + pre-downloaded DeBERTa baked into Docker image. |
| **Database** | SQLite in Docker image | `database.seed.db` copied at build time. Contains all precomputed C/S/U state — no bootstrap needed on deploy. |
| **Model cache** | `/opt/hf_cache` in Docker image | DeBERTa weights downloaded during `docker build`, not at runtime. |

See [`docs/deployment.md`](deployment.md) for full redeployment commands and local setup instructions.

---

## Constants Reference

| Constant | Value | Purpose |
|----------|-------|---------|
| `RECENCY_DECAY_TAU_DAYS` | 120 | Time-decay half-life for evidence weighting |
| `COVERAGE_TAU` | 4.0 | Coverage deficiency decay constant |
| `STALENESS_TAU_DAYS` | 90 | Staleness growth constant |
| `UNCERTAINTY_EPSILON` | 1e-12 | Entropy numerical stability |
| `CONFLICT_MARGIN` | 0.15 | Polarity conflict threshold |
| `ONLINE_CANDIDATE_LIMIT` | 3 | Top-k aspects sent to LLM |
| `FOLLOW_UP_QUESTION_COUNT` | 2 | Questions generated per review |
| `FOLLOW_UP_MODEL_ID` | gpt-5.4-nano | LLM for question generation |
| `MODEL_ID` | yangheng/deberta-v3-base-absa-v1.1 | ABSA model |
| `MAX_LENGTH` | 512 | DeBERTa tokenizer max tokens |
