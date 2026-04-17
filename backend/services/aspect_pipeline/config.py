from __future__ import annotations

MODEL_ID = "yangheng/deberta-v3-base-absa-v1.1"

# Matching defaults (Story 3 lock)
DEFAULT_USE_FUZZY = False
DEFAULT_FUZZY_THRESHOLD = 88

# Tokenization / model
MAX_LENGTH = 512

# Story 4 placeholder threshold for contradiction metadata.
# Kept configurable; exact threshold policy is intentionally deferred.
CONFLICT_MARGIN = 0.15

# Story 5 metric defaults
RECENCY_DECAY_TAU_DAYS = 120.0
COVERAGE_TAU = 4.0
STALENESS_TAU_DAYS = 90.0
UNCERTAINTY_EPSILON = 1e-12

# Equal-weight scalarization for MVP.
WEIGHT_COVERAGE_DEFICIENCY = 1.0 / 3.0
WEIGHT_STALENESS = 1.0 / 3.0
WEIGHT_UNCERTAINTY = 1.0 / 3.0

# Story 9/11 online ranking and question handoff
ONLINE_CANDIDATE_LIMIT = 3
FOLLOW_UP_QUESTION_COUNT = 2
FOLLOW_UP_MODEL_ID = "gpt-5.4-nano"

