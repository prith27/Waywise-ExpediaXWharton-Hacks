FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/opt/hf_cache \
    TRANSFORMERS_CACHE=/opt/hf_cache

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    gcc \
    g++ \
    curl \
    ca-certificates \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /tmp/requirements.txt

# Install CPU-only PyTorch first (saves ~2 GB vs full CUDA build), then the rest
RUN python -m pip install --upgrade pip setuptools wheel \
    && python -m pip install torch --index-url https://download.pytorch.org/whl/cpu \
    && python -m pip install -r /tmp/requirements.txt

COPY backend /app/backend
COPY data /app/data

# Pre-download DeBERTa model (baked into image, ~750 MB)
RUN mkdir -p /opt/hf_cache \
    && python -c "from transformers import AutoModelForSequenceClassification, AutoTokenizer; AutoTokenizer.from_pretrained('yangheng/deberta-v3-base-absa-v1.1', use_fast=False); AutoModelForSequenceClassification.from_pretrained('yangheng/deberta-v3-base-absa-v1.1')"

# Bundle pre-bootstrapped database so bootstrap is skipped on start
COPY backend/database.seed.db /app/backend/database.db

WORKDIR /app/backend

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -fsS http://127.0.0.1:${PORT:-8080}/health || exit 1

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}"]
