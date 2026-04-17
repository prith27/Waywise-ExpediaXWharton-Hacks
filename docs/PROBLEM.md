# Problem Statement
## 2026 Wharton Hack-AI-thon — Expedia Group Challenge

---

## The Challenge in One Sentence

> Build an AI system that detects what information is **missing or stale** for a specific hotel property and generates **1–2 low-friction personalized questions** for a reviewer to fill those gaps — via voice or text.

---

## Background: Why Reviews Break Down

Expedia Group's platform lives and dies on review quality. Travelers use reviews to make $100–$1000+ booking decisions. But the current review system has three compounding problems:

### 1. Static prompts, dynamic reality
Every reviewer gets the same generic questions regardless of the property. A boutique B&B in Pompeii and a 390-room resort in Colorado get identical review forms. This misses what actually matters for each property *right now*.

### 2. Information goes stale
- Amenities change (new pool, spa closed, renovation complete)
- Policies shift (new pet policy, updated check-in hours)
- Reviews from 18 months ago may describe a hotel that no longer exists
- There's no mechanism to surface when info has aged out

### 3. Reviewers don't go deep
The cognitive load of an open-ended review box produces short, vague feedback — or no feedback at all. Reviewers don't know what the *platform needs*, so they write what's easiest to express.

---

## What We're Building

A prototype that fits inside the **existing post-stay review flow**. After a guest writes their review, the system:

1. **Analyzes the property's current state** — what's in the description, what ratings are missing, what topics reviews haven't covered recently
2. **Identifies the highest-value gap** — the single most useful piece of missing/stale information
3. **Generates 1–2 targeted questions** — natural, conversational, specific to this property
4. **Collects the answer** via voice or text, low friction
5. **Shows the impact** — demonstrates how this answer improves the property's information card

---

## The Two Users We Serve

| User | Moment | Need |
|------|--------|------|
| **Reviewer (existing guest)** | Just checked out, leaving a review | Wants the process to be fast and easy; willing to answer if the question feels relevant and personal |
| **Future traveler** | Researching before booking | Needs current, complete, trustworthy information — not stale 18-month-old data |

---

## What "Success" Looks Like

From the **judging rubric**, we need to nail:

| Criterion | What it means for us |
|-----------|---------------------|
| Innovation & Creativity | Using AI to detect gaps dynamically, not just random question rotation |
| Technical Implementation | Real LLM-powered gap detection + question generation using the actual datasets |
| User Experience | The question feels natural, not like a survey. Voice support is a differentiator |
| Opportunity & Impact | Quantify: how many reviews have zero text? How many ratings are null? |
| Feasibility & Scalability | The analysis pipeline must work on any property, not just the 13 in our dataset |
| Presentation | Clear demo: show a property → show the gap → show the generated question → show the answer improving the property card |

---

## Key Constraints

- **Deadline**: Thursday, April 16, 2026 at 9:00 AM ET
- **Stack**: OpenAI API key provided (use Claude API as alternative/backup)
- **Data**: Must use provided `Description_PROC.csv` and `Reviews_PROC.csv` datasets
- **Hosting**: Vercel, GitHub Pages, Hugging Face Spaces, or Replit (live link required)
- **API key security**: Never commit OpenAI key to GitHub (auto-revoked if found)
- **Prototype must be live and testable** at submission time

---

## What We Are NOT Building

- A full review platform replacement
- A sentiment analysis dashboard (that's not the ask)
- A chatbot that interviews users for 10 minutes (violates "low friction" requirement)
- A recommendation engine for travelers (out of scope)

---

## The Core Insight We're Betting On

> **The right question, asked at the right moment, to the right person, costs almost nothing — and is worth everything.**

A reviewer who just spent 3 nights at a hotel is the world's best source of truth about that hotel *right now*. The platform just needs to ask the one question that matters most. AI makes that personalization possible at scale.
