# WayWise — Deployment Guide

## Live URLs

| Component | URL | Platform |
|-----------|-----|----------|
| **Frontend** | [way-wise-wharton-hacks.vercel.app](https://way-wise-wharton-hacks.vercel.app) | Vercel (free tier) |
| **Backend API** | Google Cloud Run (us-central1) | GCP (free credits) |

---

## Architecture in Production

```
Browser (way-wise-wharton-hacks.vercel.app)
  → Vercel serverless function (/api/* proxy)
    → Google Cloud Run backend
      → SQLite (pre-bootstrapped, baked into Docker image)
      → DeBERTa ABSA (pre-downloaded, baked into Docker image)
      → OpenAI API (gpt-5.4-nano for question generation)
```

The backend URL is never exposed to the browser — only the Vercel proxy knows it.

---

## How the Production Deploy Works

### Backend (Google Cloud Run)

The backend runs as a Docker container on GCP Cloud Run with 2 GB RAM.

**Key design decisions:**
- **Pre-bootstrapped database**: The SQLite database with all precomputed aspect state (60 rows of C/S/U scores) is baked into the Docker image as `database.seed.db`. Bootstrap sees existing state on startup and skips — DeBERTa doesn't need to process historical reviews.
- **DeBERTa pre-downloaded**: The model weights (~750 MB) are downloaded during the Docker build and stored in `/opt/hf_cache`. No HuggingFace download on boot.
- **CPU-only PyTorch**: The image uses `torch` from the CPU-only index, saving ~2 GB vs the full CUDA build.
- **Min instances = 1**: The container is always warm — no cold starts for judges.

**Cloud Run settings:**

| Setting | Value |
|---------|-------|
| Memory | 2 GB |
| CPU | 1 |
| Min instances | 1 |
| Max instances | 1 |
| Port | 8080 |
| Region | us-central1 |
| Auth | Allow unauthenticated |

**Environment variables (set in Cloud Run):**

| Variable | Purpose |
|----------|---------|
| `OPENAI_API_KEY` | GPT-5.4-nano for question generation |

### Frontend (Vercel)

The frontend is a standard Next.js deployment on Vercel's free Hobby tier.

**Environment variables (set in Vercel dashboard):**

| Variable | Value |
|----------|-------|
| `API_URL` | `https://waywise-backend-622182370728.us-central1.run.app` |

This is a **server-side** variable used by the API proxy route (`frontend/app/api/[...path]/route.ts`). The browser makes requests to `/api/*` on the Vercel domain, and the proxy forwards them to Cloud Run. No CORS needed.

---

## Redeploying

### Backend

Requires `gcloud` CLI authenticated to the `waywise-493418` project.

```bash
# From the repo root
gcloud builds submit --config=cloudbuild.yaml

# After build succeeds, deploy the new image
gcloud run deploy waywise-backend \
  --image us-central1-docker.pkg.dev/waywise-493418/waywise/backend \
  --region us-central1 \
  --memory 2Gi \
  --cpu 1 \
  --min-instances 1 \
  --max-instances 1 \
  --port 8080 \
  --set-env-vars "OPENAI_API_KEY=sk-your-key" \
  --allow-unauthenticated
```

### Frontend

Vercel auto-deploys on every push to the `main` branch of the GitHub fork. No manual steps needed.

To manually trigger: go to the Vercel dashboard → Deployments → Redeploy.

---

## Local Development Setup

### Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Python | 3.11+ | 3.12 works fine |
| Node.js | 20+ | LTS recommended |
| npm | any current | used for frontend |
| OpenAI API key | — | for question generation |
| ~2 GB free disk | — | DeBERTa model weights cached by HuggingFace |

No GPU required. Everything runs on CPU.

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # then edit with your real OPENAI_API_KEY
uvicorn main:app --reload --port 8000
```

**On first start**, three background tasks run (server responds immediately):
1. Property about generation (GPT-4.1-mini, once per hotel, persisted to SQLite)
2. Review digest cache
3. Bootstrap (DeBERTa processes all historical reviews, 5–15 min on CPU, skipped on subsequent restarts)

Check bootstrap progress: `curl http://localhost:8000/aspect-pipeline/bootstrap/jobs/1`

### Frontend

Open a **new terminal** (keep the backend running):

```bash
cd frontend
npm install
cp .env.local.example .env.local    # points to http://localhost:8000 by default
npm run dev
```

Frontend: `http://localhost:3000` · Backend: `http://localhost:8000`

### Verify

| Check | Command | Expected |
|---|---|---|
| Backend health | `curl http://localhost:8000/health` | `{"status": "ok"}` |
| Properties | `curl http://localhost:8000/properties` | JSON array of 13 hotels |
| Bootstrap | `curl http://localhost:8000/aspect-pipeline/bootstrap/jobs/1` | Job object with status |
| Frontend | Open `http://localhost:3000` | Landing page |

---

## Database

SQLite at `backend/database.db`. Created on first run, persists across restarts.

| Table | Contents |
|---|---|
| `review_aspect_evidence` | Per-review aspect evidence (from bootstrap + incremental) |
| `hotel_aspect_state` | Aggregated ranking scores (the online lookup table) |
| `aspect_bootstrap_jobs` | Bootstrap job tracking |
| `guest_answers` | Guest follow-up answers |
| `vendor_changes` | Vendor property change log |
| `property_about` | Structured hotel summaries (generated once) |

**Full reset**: `rm backend/database.db` then restart.

**Pipeline-only reset** (keep answers):

```bash
sqlite3 backend/database.db \
  "DELETE FROM review_aspect_evidence; DELETE FROM hotel_aspect_state; DELETE FROM aspect_bootstrap_jobs;"
```

---

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `pip install` fails on torch | Platform/version mismatch | Use Python 3.11 or 3.12 |
| Bootstrap takes forever | DeBERTa processes ~3,900 reviews serially | Normal — 5–15 min on CPU. Check terminal for progress. |
| `POST /follow-up-questions` returns 404 | Bootstrap not done for that hotel | Wait for bootstrap or check job status |
| Frontend "Could not load" | Backend unreachable | Check backend is running, check env vars |
| `ModuleNotFoundError` | Virtual env not activated | `source .venv/bin/activate` |
| DeBERTa download hangs | Slow network | Retry, or pre-download with the `python -c` command above |
