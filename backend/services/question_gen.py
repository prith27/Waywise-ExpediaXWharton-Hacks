"""
Question generation helpers for the new aspect pipeline.
"""

from __future__ import annotations

import json
import os

from openai import OpenAI
from pydantic import BaseModel

from services.aspect_pipeline.config import FOLLOW_UP_MODEL_ID, FOLLOW_UP_QUESTION_COUNT

_client: OpenAI | None = None


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
    return _client


class FollowUpQuestion(BaseModel):
    question: str
    reason: str


class FollowUpQuestionsEnvelope(BaseModel):
    questions: list[FollowUpQuestion]


def generate_structured_follow_up_questions(
    *,
    current_review_text: str,
    candidates: list[dict],
    model_id: str = FOLLOW_UP_MODEL_ID,
) -> list[dict[str, str]]:
    """
    Generate two structured follow-up questions from the top 3 candidates.
    The LLM must avoid asking for information already clearly present in
    current_review_text and must rely only on the provided candidate objects.
    """
    if not candidates:
        return []

    client = _get_client()
    system_prompt = (
        "You generate follow-up hotel review questions.\n"
        f"Return exactly {FOLLOW_UP_QUESTION_COUNT} follow-up questions as JSON.\n"
        "Use only the provided aspect candidates as the basis for the questions.\n"
        "Read the current review text carefully and do not ask for information the guest already clearly provided.\n"
        "Questions must be concise, natural, and non-redundant.\n"
        "Each item must contain `question` and `reason`.\n"
        "Return valid JSON only with this shape: "
        "{\"questions\": [{\"question\": \"...\", \"reason\": \"...\"}, {\"question\": \"...\", \"reason\": \"...\"}]}"
    )
    user_payload = {
        "current_review_text": current_review_text,
        "candidates": candidates,
    }
    response = client.responses.create(
        model=model_id,
        input=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": json.dumps(user_payload, ensure_ascii=True)},
        ],
        reasoning={"effort": "none"},
        max_output_tokens=400,
        text={
            "format": {
                "type": "json_schema",
                "name": "follow_up_questions",
                "strict": True,
                "schema": {
                    "type": "object",
                    "properties": {
                        "questions": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "question": {"type": "string"},
                                    "reason": {"type": "string"},
                                },
                                "required": ["question", "reason"],
                                "additionalProperties": False,
                            },
                            "minItems": FOLLOW_UP_QUESTION_COUNT,
                            "maxItems": FOLLOW_UP_QUESTION_COUNT,
                        }
                    },
                    "required": ["questions"],
                    "additionalProperties": False,
                },
            }
        },
    )
    content = response.output_text
    if not content or not content.strip():
        raise RuntimeError("Structured follow-up generation returned empty content")

    parsed = FollowUpQuestionsEnvelope.model_validate_json(content)
    if len(parsed.questions) != FOLLOW_UP_QUESTION_COUNT:
        raise RuntimeError(
            f"Expected exactly {FOLLOW_UP_QUESTION_COUNT} follow-up questions, got {len(parsed.questions)}"
        )
    return [item.model_dump() for item in parsed.questions]
