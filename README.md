# WayWise — Ask What Matters

**Live app**: [way-wise-wharton-hacks.vercel.app](https://way-wise-wharton-hacks.vercel.app)

WayWise is a hotel review intelligence system built for the Expedia Group challenge.
It detects what information is **missing or stale** for a hotel property and generates
targeted follow-up questions for reviewers — via voice or text.

## The Idea

Most AI review systems throw an LLM at the problem: "read all reviews, figure out what to ask." That's slow, expensive, and non-deterministic.

WayWise takes a fundamentally different approach: **math picks the topic, the LLM only writes the sentence.**

## How It Works

Every hotel aspect (parking, spa, wifi, etc.) gets a **risk score** computed from three mathematical dimensions:

| Dimension | What it measures | Formula |
|-----------|-----------------|---------|
| **Coverage (C)** | How few reviews mention this aspect | `C = exp(−N / 4.0)` |
| **Staleness (S)** | How old the existing evidence is | `S = 1 − exp(−avg_age / 90)` |
| **Uncertainty (U)** | How much guests disagree | `U = normalized Shannon entropy` |

```
combined_score = (C + S + U) / 3
```

The top 3 highest-scoring aspects are sent to a lightweight LLM (`gpt-5.4-nano`) that words 2 natural follow-up questions. **The LLM doesn't decide what to ask — our math does.**

```
Guest writes review
  → DeBERTa ABSA extracts aspect-level sentiment (free, offline, precomputed)
  → C + S + U math ranks all 15 aspects by urgency (zero cost, ~1ms SQLite lookup)
  → GPT-5.4-nano writes 2 questions from the top 3 aspects (~$0.00013, ~300ms)
  → Guest answers Q1, then Q2
  → Hotel state updated for future guests
```

## Why This Is Cost-Effective

| Approach | Cost per review | Latency | How it works |
|----------|----------------|---------|--------------|
| **Naive LLM** (read all reviews, decide what to ask) | ~$0.043 | 5–15s | Send 16K tokens to GPT-4o every time |
| **Re-run NLP every request** | $0.00 but... | 15s+ | DeBERTa on 15 aspects × 5 sentences = 75 inferences |
| **WayWise** | **~$0.00013** | **~300ms** | Precomputed math + one tiny LLM call |

At scale: **1 million reviews/month = ~$130 in LLM fees.** The same workload with a naive LLM approach would cost ~$43,000.

The secret: DeBERTa (free, open-source) does all the heavy sentiment analysis **once** at bootstrap. The mathematical scoring (C + S + U) ranks aspects at **zero cost**. The LLM is only called to phrase the final question — it receives a 3-row table of precomputed scores, not raw review history.

See [`docs/FORMULAS.md`](docs/FORMULAS.md) for full derivations and [`docs/COST.md`](docs/COST.md) for detailed projections.

## Documentation

| Document | What it covers |
|----------|---------------|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | **Main reference** — system design, pipeline stages, question logic, Mermaid diagrams, API routes, file map |
| [`docs/FORMULAS.md`](docs/FORMULAS.md) | In-depth math — every formula, constant derivation, worked examples, edge cases |
| [`docs/COST.md`](docs/COST.md) | Per-review cost breakdown, scale projections, comparison to alternatives |
| [`docs/PROBLEM.md`](docs/PROBLEM.md) | Challenge brief — what we're solving and why |
| [`docs/DATA_ANALYSIS.md`](docs/DATA_ANALYSIS.md) | Dataset analysis — gaps in descriptions, reviews, and ratings |
| [`docs/deployment.md`](docs/deployment.md) | Local setup, GCP Cloud Run + Vercel deployment, troubleshooting |

## Quick Start

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
echo "OPENAI_API_KEY=sk-..." > .env
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
echo "NEXT_PUBLIC_API_BASE=http://localhost:8000" > .env.local
npm run dev
```

Backend: `http://localhost:8000` · Frontend: `http://localhost:3000`

On first start, bootstrap runs in the background (5–15 min) to process historical reviews with DeBERTa. The server responds to requests immediately. Every subsequent restart skips bootstrap — results are persisted in SQLite.

## Project Layout

```text
frontend/   Next.js app — guest review flow, vendor dashboard, API proxy
backend/    FastAPI app — aspect pipeline, question generation, SQLite storage
data/       Source CSV files (Expedia historical reviews + descriptions)
docs/       Architecture, cost analysis, formulas, problem statement, deployment
```

## Tech Stack

| Layer | Technology | Cost |
|-------|-----------|------|
| Frontend | Next.js, React, TypeScript, Tailwind CSS | — |
| Voice input | Web Speech API (browser-native STT) | $0 |
| Aspect scoring | DeBERTa-v3 ABSA (open-source, CPU) | $0 |
| Ranking | C + S + U mathematical scoring | $0 |
| Question wording | GPT-5.4-nano (one call per review) | ~$0.00013 |
| Storage | SQLite | $0 |

## Live Deployment

| Component | URL | Platform |
|-----------|-----|----------|
| Frontend | [way-wise-wharton-hacks.vercel.app](https://way-wise-wharton-hacks.vercel.app) | Vercel (free) |
| Backend API | Google Cloud Run (us-central1) | GCP |

## Verification

```bash
curl https://waywise-backend-622182370728.us-central1.run.app/health
curl https://waywise-backend-622182370728.us-central1.run.app/properties
```
