import os

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./database.db")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass


def _ensure_review_aspect_evidence_source_column():
    inspector = inspect(engine)
    if "review_aspect_evidence" not in inspector.get_table_names():
        return
    column_names = {column["name"] for column in inspector.get_columns("review_aspect_evidence")}
    if "source" in column_names:
        return
    with engine.begin() as connection:
        connection.execute(
            text(
                "ALTER TABLE review_aspect_evidence "
                "ADD COLUMN source VARCHAR NOT NULL DEFAULT 'manual'"
            )
        )

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    from db.models import GuestAnswer, VendorChange, PropertyAbout  # noqa: F401
    from db.aspect_pipeline_models import (  # noqa: F401
        AspectBootstrapJob,
        HotelAspectState,
        ReviewAspectEvidence,
    )
    Base.metadata.create_all(bind=engine)
    _ensure_review_aspect_evidence_source_column()
