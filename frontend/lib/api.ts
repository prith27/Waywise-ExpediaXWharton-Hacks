const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "/api";

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: string };
    if (body?.detail) return body.detail;
  } catch {
    // fall through to status text
  }
  return `${res.status} ${res.statusText}`.trim();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} failed: ${await parseError(res)}`);
  return res.json();
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path} failed: ${await parseError(res)}`);
  return res.json();
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface Property {
  id: string;
  city: string;
  province: string;
  country: string;
  star_rating: number | null;
  avg_rating: number | null;
  review_count: number;
}

export interface Gap {
  gap_type: string;
  layer: number;
  priority: number;
  reason: string;
  field: string | null;
}

export interface GapsResponse {
  gaps: Gap[];
  all_gaps: Gap[];
}

export interface Chip {
  text: string;
  sentiment: "positive" | "negative" | "neutral";
}

export interface PromptsResponse {
  placeholder: string;
  chips: Chip[];
  quick_answers: Chip[];
  gap_type: string;
  gap_reason: string;
  city: string;
}

export interface FollowUpQuestion {
  question: string;
  reason: string;
}

export interface AspectCandidate {
  aspect: string;
  combined_score: number;
  coverage_deficiency: number;
  staleness: number;
  uncertainty: number;
  dominant_polarity: string;
  evidence_rows: number;
}

export interface FollowUpQuestionsApiResponse {
  hotel_id: string;
  candidate_count: number;
  candidates: AspectCandidate[];
  questions: FollowUpQuestion[];
}

export interface VendorDashboard {
  property_id: string;
  city: string;
  country: string;
  freshness_score: number;
  layer1_gaps: Gap[];
  layer2_gaps: Gap[];
  layer3_gaps: Gap[];
  recent_answers: {
    id: number;
    gap_type: string;
    question: string | null;
    answer: string;
    submitted_at: string;
  }[];
  vendor_changes: {
    id: number;
    change_type: string;
    description: string;
    effective_date: string;
    logged_at: string;
  }[];
}

// ── API calls ────────────────────────────────────────────────────────────────

export const api = {
  getProperties: () => get<Property[]>("/properties"),

  getPrompts: (property_id: string) =>
    get<PromptsResponse>(`/prompts/${property_id}`),

  getProperty: (id: string) =>
    get<{
      description: Record<string, unknown>;
      recent_reviews: unknown[];
      about: {
        headline: string;
        highlights: string[];
        amenities: string[];
        policies: string[];
        short_description: string;
      } | null;
    }>(`/property/${id}`),

  getGaps: (property_id: string, review_text: string) =>
    post<GapsResponse>("/gaps", { property_id, review_text }),

  getQuestion: (
    property_id: string,
    gap_type: string,
    gap_reason: string,
    review_text: string
  ) =>
    post<{ question: string }>("/question", {
      property_id,
      gap_type,
      gap_reason,
      review_text,
    }),

  getImpact: (
    property_id: string,
    gap_type: string,
    question: string,
    answer: string
  ) =>
    post<{ updated_info: string; old_info: string | null }>("/impact", {
      property_id,
      gap_type,
      question,
      answer,
    }),

  submitAnswer: (
    property_id: string,
    gap_type: string,
    question: string,
    answer: string
  ) =>
    post<{ id: number }>("/answer", {
      property_id,
      gap_type,
      question,
      answer,
    }),

  getFollowUpQuestions: (hotel_id: string, review_text: string) =>
    post<FollowUpQuestionsApiResponse>("/aspect-pipeline/follow-up-questions", {
      hotel_id,
      current_review_text: review_text,
    }),

  incrementalReview: (hotel_id: string, review_text: string, review_id?: string) =>
    post<unknown>("/aspect-pipeline/incremental-review", {
      hotel_id,
      review_text,
      review_id,
    }),

  getVendorDashboard: (property_id: string) =>
    get<VendorDashboard>(`/vendor/dashboard/${property_id}`),

  logVendorChange: (
    property_id: string,
    change_type: string,
    description: string,
    effective_date: string
  ) =>
    post<unknown>("/vendor/change", {
      property_id,
      change_type,
      description,
      effective_date,
    }),
};
