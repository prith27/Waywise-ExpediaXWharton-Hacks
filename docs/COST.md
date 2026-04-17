# WayWise — Cost Analysis

## $0.00013 Per Guest Review

That's the total cost to generate 2 intelligent, personalized follow-up questions for a hotel reviewer. At 1 million reviews per month, WayWise costs **~$130 in LLM fees** — compared to ~$43,000 for a naive LLM approach.

The reason: **WayWise doesn't use an LLM to think. It uses math.**

---

## How WayWise Keeps Costs Near Zero

The intelligence in WayWise lives in three layers — and only the last one costs money:

| Layer | What it does | Cost |
|-------|-------------|------|
| **DeBERTa ABSA** (open-source) | Aspect-conditioned sentiment analysis across all historical reviews | **$0** — free model, runs once at bootstrap, results stored in SQLite forever |
| **C + S + U scoring** (our math) | Ranks all 15 aspects by Coverage Deficiency, Staleness, and Uncertainty | **$0** — pure math over precomputed state, ~1ms SQLite lookup |
| **GPT-5.4-nano** (OpenAI) | Writes 2 natural follow-up questions from the top 3 ranked aspects | **~$0.00013** — the only paid call |

The key insight: most AI review systems ask an LLM to read all reviews and figure out what to ask. WayWise's mathematical ranking system (C + S + U) already knows what to ask — the LLM just phrases it as a natural question.

---

## The Only Paid Call: Question Wording

`gpt-5.4-nano` receives a tiny payload:

| Input component | Tokens |
|----------------|--------|
| Guest's review text | ~100–200 |
| Top 3 aspect candidates (precomputed scores) | ~150 |
| System prompt | ~100 |
| **Total input** | **~450** |
| **Total output** (2 questions + reasoning) | **~100** |

`gpt-5.4-nano` pricing: $0.15 / 1M input + $0.60 / 1M output

```
Cost per guest = (450 × 0.15 + 100 × 0.60) / 1,000,000
               = $0.000068 + $0.000060
               ≈ $0.00013 per review
```

The input is small because the LLM doesn't receive raw review history — just 3 rows of precomputed scores. All the analysis happened offline for free.

---

## Full Cost Breakdown Per Guest Review

| Step | What happens | Cost | Latency |
|------|-------------|------|---------|
| Aspect scoring | DeBERTa analyzes the new review (incremental) | $0.00 | ~200ms (CPU) |
| Ranking lookup | SQLite reads top 3 from `hotel_aspect_state` | $0.00 | ~1ms |
| Question generation | GPT-5.4-nano writes 2 questions | ~$0.00013 | ~300ms |
| State update | DeBERTa + math rebuilds hotel state | $0.00 | background |
| **Total** | | **~$0.00013** | **~500ms** |

---

## Scale Projections

| Reviews / month | Monthly LLM cost | Daily cost |
|---|---|---|
| 1,000 | ~$0.13 | < $0.01/day |
| 10,000 | ~$1.30 | ~$0.04/day |
| 100,000 | ~$13.00 | ~$0.43/day |
| 1,000,000 | ~$130.00 | ~$4.33/day |

For context: Expedia processes millions of reviews. At WayWise's per-review cost, adding intelligent follow-up questions to every single review on the platform would cost less than a junior developer's daily lunch.

---

## WayWise vs. Alternative Approaches

### Approach 1: LLM reads all reviews (naive)

The obvious solution: send all historical reviews to GPT and ask "what should I ask this guest?"

```
Per request:
  80 reviews × 200 tokens = 16,000 input tokens
  + system prompt + output ≈ 17,000 tokens

At gpt-4o ($2.50/1M input):
  → $0.043 per review
  → $43 per 1,000 reviews
  → $43,000 per 1,000,000 reviews
  → Latency: 5–15 seconds (reading 16K tokens)
```

**WayWise is 330× cheaper and 15× faster.**

### Approach 2: Re-run NLP on every request

Skip the LLM, but run DeBERTa in real time instead of precomputing.

```
Per request:
  15 aspects × 5 sentences = 75 DeBERTa inferences
  75 × 200ms = 15 seconds per request

Cost: $0.00 — but 15s latency per guest
```

Free but unusable. No guest waits 15 seconds for a follow-up question.

### Approach 3: WayWise

```
Per request:
  SQLite lookup:   ~1ms,  $0.00
  GPT-5.4-nano:    ~300ms, $0.00013
  Total:           ~300ms, $0.00013
```

| Metric | Naive LLM | Real-time NLP | WayWise |
|--------|----------|---------------|---------|
| Cost per review | $0.043 | $0.00 | **$0.00013** |
| Latency | 5–15s | 15s | **~300ms** |
| Cost at 1M reviews/mo | $43,000 | $0 | **$130** |
| Usable in production? | Barely | No | **Yes** |

---

## Infrastructure Cost

| Environment | Monthly cost |
|---|---|
| Local development | $0 |
| Railway Hobby (backend, 1 GB RAM) | ~$5/month |
| Vercel Hobby (frontend) | $0 (free tier) |
| **Total infrastructure** | **~$5/month** |

No GPU. No external ML API. No vector database. DeBERTa runs in-process on the same server as FastAPI. SQLite is the only database.

---

## Why This Architecture Is Possible

The cost story isn't an accident — it's a direct consequence of the system design:

| Design decision | Cost impact |
|----------------|------------|
| **Fixed 15-aspect taxonomy** | Bounded problem space → precomputable |
| **DeBERTa ABSA (free, open-source)** | All sentiment analysis at $0 |
| **Offline bootstrap** | Process 5,000+ reviews once, store results forever |
| **C + S + U mathematical ranking** | Topic selection at zero cost — no LLM needed |
| **SQLite precomputed state** | Online lookup in ~1ms, no recomputation |
| **GPT-5.4-nano (smallest model)** | LLM only writes the sentence, doesn't analyze or decide |
| **Strict JSON schema** | No retries, no parsing failures, no wasted tokens |

The system gets the quality of an LLM-powered product at the cost of a database lookup, because the intelligence lives in the math — not in the API call.
