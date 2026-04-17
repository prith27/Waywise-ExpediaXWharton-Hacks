"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, type Chip } from "@/lib/api";
import ReviewForm from "@/components/guest/ReviewForm";

const QUICK_ANSWERS: Record<string, Chip[]> = {
  spa:           [{ text: "Yes, it was open and really nice",      sentiment: "positive" },
                  { text: "Wasn't available during my stay",        sentiment: "negative" }],
  pool:          [{ text: "Used it — clean and well-kept",         sentiment: "positive" },
                  { text: "Didn't use it / wasn't available",       sentiment: "negative" }],
  checkin:       [{ text: "Fast and friendly, no issues",           sentiment: "positive" },
                  { text: "Had to wait, could be smoother",         sentiment: "negative" }],
  breakfast:     [{ text: "Yes, good variety and fresh",            sentiment: "positive" },
                  { text: "Skipped it / wasn't impressed",          sentiment: "negative" }],
  wifi:          [{ text: "Fast and worked great",                  sentiment: "positive" },
                  { text: "Slow or kept disconnecting",             sentiment: "negative" }],
  parking:       [{ text: "Easy to find and secure",               sentiment: "positive" },
                  { text: "Difficult or not convenient",            sentiment: "negative" }],
  valueformoney: [{ text: "Yes, worth every penny",                 sentiment: "positive" },
                  { text: "Not quite — felt overpriced",            sentiment: "negative" }],
  noise:         [{ text: "Very quiet, slept great",               sentiment: "positive" },
                  { text: "Noisy — disrupted my rest",             sentiment: "negative" }],
  location:      [{ text: "Central and easy to get around",        sentiment: "positive" },
                  { text: "A bit out of the way",                   sentiment: "negative" }],
  staff:         [{ text: "Warm, helpful, went the extra mile",    sentiment: "positive" },
                  { text: "Could have been more attentive",         sentiment: "negative" }],
};

const DEFAULT_QUICK_ANSWERS: Chip[] = [
  { text: "Yes, it was great",              sentiment: "positive" },
  { text: "Not quite what I expected",      sentiment: "negative" },
];

type Phase = "writing" | "analyzing" | "followup" | "answering" | "done";

interface QuestionItem {
  question: string;
  gapType: string;
  gapReason: string;
  quickAnswers: Chip[];
}

interface FollowupState {
  questions: QuestionItem[];
  currentIndex: number;
  reviewText: string;
}

function getCurrentFollowup(state: FollowupState): QuestionItem {
  return state.questions[state.currentIndex];
}

const QUICK_CHIP_STYLES: Record<string, React.CSSProperties> = {
  positive: {
    background: "var(--success-bg)",
    color: "var(--success)",
    borderColor: "var(--success-border)",
  },
  negative: {
    background: "var(--danger-bg)",
    color: "var(--danger)",
    borderColor: "var(--danger-border)",
  },
  neutral: {
    background: "var(--surface-muted)",
    color: "var(--text-secondary)",
    borderColor: "var(--border)",
  },
};

// ── Step progress ──────────────────────────────────────────────
function StepDots({ phase, questionIndex, totalQuestions }: { phase: Phase; questionIndex: number; totalQuestions: number }) {
  const totalSteps = 1 + totalQuestions + 1;
  let activeIdx = 0;
  if (phase === "analyzing") activeIdx = 0;
  else if (phase === "followup") activeIdx = 1 + questionIndex;
  else if (phase === "answering") activeIdx = 1 + questionIndex;
  else if (phase === "done") activeIdx = totalSteps - 1;

  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div
          key={i}
          className="rounded-full transition-all duration-400"
          style={{
            width: i === activeIdx ? 28 : i < activeIdx ? 20 : 12,
            height: 6,
            background: i <= activeIdx ? "var(--brand)" : "var(--border)",
            opacity: i < activeIdx ? 0.5 : 1,
          }}
        />
      ))}
    </div>
  );
}

// ── Analyzing state ────────────────────────────────────────────
function AnalyzingState({ city }: { city: string }) {
  const messages = [
    `Reading your stay at ${city || "the property"}…`,
    "Checking what other guests said…",
    "Finding the most useful question…",
  ];
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setMsgIdx((i) => (i + 1) % messages.length), 1800);
    return () => clearInterval(t);
  }, [messages.length]);

  return (
    <div className="phase-enter flex flex-col items-center gap-6 py-12">
      <div className="relative w-14 h-14">
        <div
          className="absolute inset-0 rounded-full border-4 animate-spin"
          style={{ borderColor: "var(--brand-light)", borderTopColor: "var(--brand)" }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-4 h-4 rounded-full" style={{ background: "var(--brand-light)" }} />
        </div>
      </div>
      <div className="text-center space-y-1">
        <p className="text-sm font-medium transition-all duration-300" key={msgIdx} style={{ color: "var(--text-primary)" }}>
          {messages[msgIdx]}
        </p>
        <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>Powered by AI · Usually under 5 seconds</p>
      </div>
    </div>
  );
}

// ── Mic icon (shared) ──────────────────────────────────────────
function MicIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
    </svg>
  );
}

// ── Follow-up input (unified voice + text) ────────────────────
function FollowupInput({
  item,
  questionLabel,
  textAnswer,
  setTextAnswer,
  onSubmit,
  error,
}: {
  item: QuestionItem;
  questionLabel: string;
  textAnswer: string;
  setTextAnswer: (v: string) => void;
  onSubmit: (answer: string) => void;
  error: string | null;
}) {
  const [listening, setListening] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const toggleVoice = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = Array.from(
        { length: event.results.length },
        (_, i) => event.results[i][0].transcript
      ).join("");
      setTextAnswer(transcript);
    };

    recognition.onend = () => {
      setListening(false);
      setTimeout(() => textareaRef.current?.focus(), 50);
    };
    recognition.onerror = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const hasAnswer = textAnswer.trim().length > 0;

  return (
    <div className="phase-enter space-y-5">
      {/* Question card */}
      <div
        className="rounded-2xl p-5 relative overflow-hidden"
        style={{
          background: "linear-gradient(135deg, var(--surface-raised) 0%, rgba(196,98,45,0.06) 100%)",
          border: "1px solid rgba(196,98,45,0.2)",
        }}
      >
        <div
          className="absolute top-0 left-0 w-full h-0.5"
          style={{ background: "linear-gradient(90deg, var(--brand), transparent)" }}
        />
        <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--brand)" }}>
          {item.gapType.replace(/_/g, " ")}
        </p>
        <p className="text-[10px] font-semibold mb-2.5" style={{ color: "var(--text-tertiary)" }}>
          {questionLabel}
        </p>
        <p className="font-semibold text-[15px] leading-relaxed" style={{ color: "var(--text-primary)" }}>
          {item.question}
        </p>
      </div>

      {/* Quick chips — instant submit */}
      {item.quickAnswers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {item.quickAnswers.map((chip) => (
            <button
              key={chip.text}
              type="button"
              onClick={() => onSubmit(chip.text)}
              className="text-sm px-4 py-2.5 rounded-xl border transition-all duration-150 font-medium cursor-pointer hover:opacity-90 active:scale-[0.97]"
              style={QUICK_CHIP_STYLES[chip.sentiment] ?? QUICK_CHIP_STYLES.neutral}
            >
              {chip.text}
            </button>
          ))}
        </div>
      )}

      {/* Voice + text — single input area */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
            Your answer
          </p>
          <button
            type="button"
            onClick={toggleVoice}
            className="flex items-center gap-1.5 font-semibold px-3.5 py-1.5 rounded-full transition-all duration-200 cursor-pointer text-xs"
            style={{
              background: listening ? "var(--brand)" : "var(--brand-light)",
              color: listening ? "#fff" : "var(--brand)",
              border: listening ? "1px solid var(--brand)" : "1px solid rgba(196,98,45,0.3)",
              boxShadow: listening ? "0 0 16px rgba(196,98,45,0.3)" : "none",
            }}
          >
            {listening ? (
              <>
                <span className="flex items-center gap-px">
                  <span className="wave-bar" style={{ width: 2, height: 10 }} />
                  <span className="wave-bar" style={{ width: 2, height: 10 }} />
                  <span className="wave-bar" style={{ width: 2, height: 10 }} />
                </span>
                Listening…
              </>
            ) : (
              <>
                <MicIcon className="w-3.5 h-3.5" />
                Tap to speak
              </>
            )}
          </button>
        </div>

        <textarea
          ref={textareaRef}
          value={textAnswer}
          onChange={(e) => setTextAnswer(e.target.value)}
          placeholder={item.question}
          className="w-full rounded-2xl border p-4 text-sm placeholder:text-[--text-tertiary] focus:outline-none resize-none leading-relaxed transition-all"
          style={{
            borderColor: "var(--border)",
            background: "var(--surface)",
            color: "var(--text-primary)",
          }}
          rows={3}
          onFocus={e => { e.target.style.borderColor = "var(--brand)"; e.target.style.boxShadow = "0 0 0 3px rgba(196,98,45,0.1)"; }}
          onBlur={e => { e.target.style.borderColor = "var(--border)"; e.target.style.boxShadow = "none"; }}
        />

        <button
          onClick={() => onSubmit(textAnswer)}
          disabled={!hasAnswer}
          className="w-full font-semibold py-3.5 rounded-2xl transition-all duration-200 text-sm flex items-center justify-center gap-2"
          style={{
            background: hasAnswer ? "var(--brand)" : "var(--surface-muted)",
            color: hasAnswer ? "#fff" : "var(--text-tertiary)",
            cursor: hasAnswer ? "pointer" : "not-allowed",
          }}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
          </svg>
          Submit Answer
        </button>
      </div>

      {error && (
        <div
          className="flex items-start gap-2 text-sm rounded-xl px-4 py-3 border"
          style={{ background: "var(--danger-bg)", borderColor: "var(--danger-border)", color: "var(--danger)" }}
        >
          <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          {error}
        </div>
      )}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────
export default function ReviewPage() {
  const { propertyId } = useParams<{ propertyId: string }>();

  const [phase, setPhase] = useState<Phase>("writing");
  const [city, setCity] = useState("");
  const [followup, setFollowup] = useState<FollowupState | null>(null);
  const [textAnswer, setTextAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!propertyId) return;
    api.getPrompts(propertyId)
      .then((p) => setCity(p.city))
      .catch(() => setCity(""));
  }, [propertyId]);

  const handleReviewSubmit = useCallback(async (reviewText: string, starRating: number) => {
    void starRating;
    setPhase("analyzing");
    setError(null);

    try {
      const res = await api.getFollowUpQuestions(propertyId, reviewText);

      if (!res.questions.length) {
        window.location.href = `/guest/${propertyId}`;
        return;
      }

      const items: QuestionItem[] = res.questions.map((q, i) => {
        const gapType = res.candidates[i]?.aspect ?? "general";
        return {
          question: q.question,
          gapType,
          gapReason: q.reason,
          quickAnswers: QUICK_ANSWERS[gapType] ?? DEFAULT_QUICK_ANSWERS,
        };
      });

      setFollowup({ questions: items, currentIndex: 0, reviewText });
      setPhase("followup");
    } catch {
      setError("Something went wrong analyzing your review. Please try again.");
      setPhase("writing");
    }
  }, [propertyId]);

  const submitAnswer = useCallback(async (answer: string) => {
    if (!followup || !answer.trim()) return;
    const current = getCurrentFollowup(followup);
    setPhase("answering");
    setError(null);

    try {
      await api.submitAnswer(propertyId, current.gapType, current.question, answer);

      const nextIndex = followup.currentIndex + 1;
      if (nextIndex < followup.questions.length) {
        setFollowup({ ...followup, currentIndex: nextIndex });
        setTextAnswer("");
        setPhase("followup");
      } else {
        setPhase("done");
      }
    } catch {
      setError("Could not save your answer. Please try again.");
      setPhase("followup");
    }
  }, [propertyId, followup]);

  const isSubmitting = phase === "analyzing";

  return (
    <div className="min-h-screen" style={{ background: "var(--surface-raised)" }}>
      {/* Sticky header */}
      <header
        className="sticky top-0 z-10 backdrop-blur-sm border-b"
        style={{ background: "rgba(26,23,20,0.85)", borderColor: "var(--border)" }}
      >
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center justify-between">
          {phase === "writing" ? (
            <Link
              href={`/guest/${propertyId}`}
              className="inline-flex items-center gap-1.5 transition-colors group text-sm"
              style={{ color: "var(--text-tertiary)" }}
            >
              <svg className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
              </svg>
              <span className="font-medium">Back</span>
            </Link>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-[#3d3a35] flex items-center justify-center">
              <svg className="w-3 h-3 text-[#c4622d]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </div>
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
              {phase === "writing" && "Your Review"}
              {(phase === "analyzing" || phase === "followup") && "Follow-up"}
              {phase === "answering" && "Saving…"}
              {phase === "done" && "Complete"}
            </span>
          </div>

          <div className="w-14" />
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-8">
        <div
          className="rounded-3xl border overflow-hidden shadow-lg"
          style={{
            background: "var(--surface)",
            borderColor: "var(--border)",
            boxShadow: "0 8px 32px rgba(0,0,0,0.25), 0 0 0 1px var(--border)",
          }}
        >
          {/* Card header */}
          <div className="px-7 pt-7 pb-0">
            <StepDots phase={phase} questionIndex={followup?.currentIndex ?? 0} totalQuestions={followup?.questions.length ?? 1} />

            {phase === "writing" && (
              <div className="phase-enter mb-6">
                <h1
                  className="font-display font-bold mb-1"
                  style={{ fontSize: "1.25rem", letterSpacing: "-0.02em", color: "var(--text-primary)" }}
                >
                  Share Your Stay
                </h1>
                <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>
                  Your experience helps future guests make better decisions.
                </p>
              </div>
            )}

            {phase === "followup" && followup && (
              <div className="phase-enter mb-6" key={followup.currentIndex}>
                {followup.currentIndex === 0 && (
                  <div className="flex items-center gap-2 mb-3">
                    <div
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: "var(--success-bg)" }}
                    >
                      <svg className="w-3 h-3" style={{ color: "var(--success)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    </div>
                    <span className="text-sm font-semibold" style={{ color: "var(--success)" }}>Review submitted</span>
                  </div>
                )}
                <h2
                  className="font-display font-bold mb-1"
                  style={{ fontSize: "1.25rem", letterSpacing: "-0.02em", color: "var(--text-primary)" }}
                >
                  {followup.questions.length > 1
                    ? `Quick question ${followup.currentIndex + 1} of ${followup.questions.length}`
                    : "One quick question…"}
                </h2>
                <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>
                  {followup.currentIndex === 0
                    ? "Based on your stay, we have a couple of targeted questions."
                    : "Almost done — one more and you're all set."}
                </p>
              </div>
            )}

            {phase === "done" && (
              <div className="phase-enter mb-6">
                <h2
                  className="font-display font-bold mb-1"
                  style={{ fontSize: "1.25rem", letterSpacing: "-0.02em", color: "var(--text-primary)" }}
                >
                  All done!
                </h2>
                <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>
                  Your contribution helps future guests find the right stay.
                </p>
              </div>
            )}
          </div>

          {/* Card body */}
          <div className="px-7 pb-7">

            {/* PHASE: writing */}
            {phase === "writing" && (
              <div className="phase-enter">
                <ReviewForm
                  propertyId={propertyId}
                  onSubmit={handleReviewSubmit}
                  submitting={isSubmitting}
                  error={error}
                />
              </div>
            )}

            {/* PHASE: analyzing */}
            {phase === "analyzing" && (
              <AnalyzingState city={city} />
            )}

            {/* PHASE: followup */}
            {phase === "followup" && followup && (
              <FollowupInput
                key={followup.currentIndex}
                item={getCurrentFollowup(followup)}
                questionLabel={followup.questions.length > 1 ? `Question ${followup.currentIndex + 1} of ${followup.questions.length}` : ""}
                textAnswer={textAnswer}
                setTextAnswer={setTextAnswer}
                onSubmit={submitAnswer}
                error={error}
              />
            )}

            {/* PHASE: answering */}
            {phase === "answering" && (
              <div className="phase-enter flex flex-col items-center gap-5 py-12">
                <div
                  className="w-14 h-14 rounded-full border-4 animate-spin"
                  style={{ borderColor: "var(--success-bg)", borderTopColor: "var(--success)" }}
                />
                <p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
                  Updating the property profile…
                </p>
              </div>
            )}

            {/* PHASE: done */}
            {phase === "done" && (
              <div className="phase-enter space-y-6">
                <div className="text-center">
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
                    style={{ background: "var(--success-bg)" }}
                  >
                    <svg className="w-8 h-8" style={{ color: "var(--success)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                  </div>
                  <h2 className="font-display font-bold mb-2" style={{ fontSize: "1.25rem", color: "var(--text-primary)" }}>
                    Thank you!
                  </h2>
                  <p className="text-sm max-w-xs mx-auto leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    Your insights help future guests make more confident decisions about this property.
                  </p>
                </div>

                {/* Topics helped with */}
                {followup && followup.questions.length > 0 && (
                  <div
                    className="rounded-2xl p-4 border"
                    style={{ background: "var(--surface-raised)", borderColor: "var(--border)" }}
                  >
                    <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--text-tertiary)" }}>
                      You helped with
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {followup.questions.map((q) => (
                        <span
                          key={q.gapType}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
                          style={{ background: "var(--success-bg)", color: "var(--success)", border: "1px solid var(--success-border)" }}
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                          </svg>
                          {q.gapType.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <Link
                  href="/guest"
                  className="flex items-center justify-center gap-2 text-sm font-semibold py-3 rounded-2xl border-2 transition-all duration-200"
                  style={{
                    color: "var(--brand)",
                    borderColor: "rgba(196,98,45,0.2)",
                    background: "transparent",
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--brand-light)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                  </svg>
                  Review another property
                </Link>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
