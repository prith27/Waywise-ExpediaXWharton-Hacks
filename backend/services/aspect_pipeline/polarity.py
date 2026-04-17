from __future__ import annotations

from collections.abc import Mapping

from .config import MAX_LENGTH, MODEL_ID

_tokenizer = None
_model = None
_torch = None


def _load_runtime():
    global _tokenizer, _model, _torch
    if _tokenizer is not None and _model is not None and _torch is not None:
        return _tokenizer, _model, _torch

    try:
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer
    except Exception as exc:  # pragma: no cover - import env dependency
        raise RuntimeError(
            "Aspect polarity runtime is unavailable. Install torch and transformers."
        ) from exc

    device = "cuda" if torch.cuda.is_available() else "cpu"
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, use_fast=False)
    model = AutoModelForSequenceClassification.from_pretrained(MODEL_ID).to(device)
    model.eval()

    _tokenizer = tokenizer
    _model = model
    _torch = torch
    return _tokenizer, _model, _torch


def _canonical_scores(id2label: Mapping[int, str], probs: list[float]) -> dict[str, float]:
    out = {"positive": 0.0, "neutral": 0.0, "negative": 0.0}
    for idx, prob in enumerate(probs):
        raw_label = id2label.get(idx, str(idx)).strip().lower()
        if raw_label in out:
            out[raw_label] = float(prob)
    return out


def score_polarity(review_text: str, trigger_phrase: str) -> dict[str, object]:
    tokenizer, model, torch = _load_runtime()
    device = model.device

    encoded = tokenizer(
        review_text,
        trigger_phrase,
        truncation=True,
        max_length=MAX_LENGTH,
        return_tensors="pt",
    ).to(device)

    with torch.no_grad():
        logits = model(**encoded).logits[0]
        probs = torch.softmax(logits, dim=-1).detach().cpu().tolist()

    id2label_raw = model.config.id2label
    if isinstance(id2label_raw, dict):
        id2label = {int(k): v for k, v in id2label_raw.items()}
    else:
        id2label = dict(enumerate(id2label_raw))

    scores = _canonical_scores(id2label, probs)
    label = max(scores.items(), key=lambda item: item[1])[0]
    confidence = scores[label]

    return {
        "polarity_label": label,
        "polarity_confidence": confidence,
        "positive_score": scores["positive"],
        "neutral_score": scores["neutral"],
        "negative_score": scores["negative"],
    }

