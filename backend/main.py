"""
FastAPI entry point.
Startup: initialise SQLite tables + pre-load all CSV data.
"""

import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()  # reads backend/.env

from db.database import init_db
from data.loader import load_data, warm_gap_cache, warm_digest_cache, warm_property_about
from routers import properties, guest, vendor, aspect_pipeline

_executor = ThreadPoolExecutor(max_workers=1)


def _auto_bootstrap():
    """
    If the aspect pipeline has never been bootstrapped (no hotel_aspect_state rows),
    kick off a full bootstrap in the background so the /aspect-pipeline/* routes
    are ready without any manual step.
    """
    from datetime import date
    from db.database import SessionLocal
    from db.aspect_pipeline_models import HotelAspectState
    from services.aspect_pipeline.bootstrap import start_bootstrap_job

    db = SessionLocal()
    try:
        existing = db.query(HotelAspectState).first()
        if existing is None:
            print("[bootstrap] No aspect state found — starting full bootstrap automatically")
            start_bootstrap_job(db, target_hotel_id=None, as_of=date.today())
        else:
            print("[bootstrap] Aspect state already exists — skipping auto-bootstrap")
    except Exception as e:
        print(f"[bootstrap] Auto-bootstrap check failed (non-fatal): {e}")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    load_data()
    warm_gap_cache()   # fast: pure pandas + rules, no LLM, completes in < 1s

    loop = asyncio.get_event_loop()
    # warm_digest_cache: 13 sequential OpenAI calls — background so server starts immediately
    loop.run_in_executor(_executor, warm_digest_cache)
    # warm_property_about: generate structured about summaries once, skip if already saved
    loop.run_in_executor(_executor, warm_property_about)
    # auto-bootstrap: runs aspect pipeline if DB is empty
    loop.run_in_executor(_executor, _auto_bootstrap)

    yield


app = FastAPI(title="WayWise API", lifespan=lifespan)

_cors_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
_extra_origins = os.environ.get("CORS_ORIGINS", "")
if _extra_origins:
    _cors_origins.extend(o.strip() for o in _extra_origins.split(",") if o.strip())

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(properties.router)
app.include_router(guest.router)
app.include_router(vendor.router)
app.include_router(aspect_pipeline.router, tags=["aspect-pipeline"])


@app.get("/health")
def health():
    return {"status": "ok"}
