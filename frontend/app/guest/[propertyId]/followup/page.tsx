"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import QuestionCard from "@/components/guest/QuestionCard";
import ImpactCard from "@/components/guest/ImpactCard";

interface ImpactData {
  old_info: string | null;
  updated_info: string;
}

function MicIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
    </svg>
  );
}

function FollowupContent() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const searchParams = useSearchParams();

  const gapType = searchParams.get("gap_type") ?? "";
  const reviewText = searchParams.get("review_text") ?? "";

  const [step, setStep] = useState<"loading" | "question" | "answering" | "done">("loading");
  const [question, setQuestion] = useState("");
  const [textAnswer, setTextAnswer] = useState("");
  const [listening, setListening] = useState(false);
  const [impact, setImpact] = useState<ImpactData | null>(null);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!propertyId || !reviewText) return;
    api.getFollowUpQuestions(propertyId, reviewText)
      .then((r) => {
        const match = r.questions[0];
        setQuestion(match?.question ?? "How was your overall experience?");
        setStep("question");
      })
      .catch(() => {
        setError("Could not generate a question. Please try again.");
        setStep("question");
      });
  }, [propertyId, reviewText, gapType]);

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

  const submitAnswer = async (answer: string) => {
    if (!answer.trim()) return;
    setStep("answering");
    try {
      await api.submitAnswer(propertyId, gapType, question, answer);
      setImpact({ old_info: null, updated_info: answer });
      setStep("done");
    } catch {
      setError("Could not save your answer. Please try again.");
      setStep("question");
    }
  };

  if (step === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-16">
        <svg className="animate-spin h-7 w-7" style={{ color: "var(--brand)" }} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" />
        </svg>
        <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>Analyzing your stay…</p>
      </div>
    );
  }

  if (step === "done" && impact) {
    return (
      <div className="space-y-6">
        <ImpactCard oldInfo={impact.old_info} updatedInfo={impact.updated_info} gapType={gapType} />
        <Link
          href="/guest"
          className="block text-center text-sm font-medium transition-colors"
          style={{ color: "var(--brand)" }}
        >
          Review another property
        </Link>
      </div>
    );
  }

  const hasAnswer = textAnswer.trim().length > 0;

  return (
    <div className="space-y-5">
      <QuestionCard question={question} gapType={gapType} />

      {/* Unified voice + text input */}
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
          placeholder={question}
          className="w-full rounded-2xl border p-4 text-sm placeholder:text-[--text-tertiary] focus:outline-none resize-none leading-relaxed transition-all"
          style={{
            borderColor: "var(--border)",
            background: "var(--surface-muted)",
            color: "var(--text-primary)",
          }}
          onFocus={(e) => { e.target.style.borderColor = "var(--brand)"; e.target.style.boxShadow = "0 0 0 3px rgba(196,98,45,0.1)"; }}
          onBlur={(e) => { e.target.style.borderColor = "var(--border)"; e.target.style.boxShadow = "none"; }}
          rows={3}
          disabled={step === "answering"}
        />

        <button
          onClick={() => submitAnswer(textAnswer)}
          disabled={!hasAnswer || step === "answering"}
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
          {step === "answering" ? "Saving…" : "Submit Answer"}
        </button>
      </div>

      {error && (
        <div
          className="rounded-xl px-4 py-3 text-sm text-center"
          style={{ background: "var(--danger-bg)", color: "var(--danger)", border: "1px solid var(--danger-border)" }}
        >
          {error}
        </div>
      )}
    </div>
  );
}

export default function FollowupPage() {
  const { propertyId } = useParams<{ propertyId: string }>();

  return (
    <main className="min-h-screen py-10 px-4" style={{ background: "var(--background)" }}>
      <div className="max-w-xl mx-auto">
        <Link
          href={`/guest/${propertyId}/review`}
          className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors"
          style={{ color: "var(--text-tertiary)" }}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          Back
        </Link>
        <div
          className="rounded-2xl border p-6"
          style={{
            background: "var(--surface)",
            borderColor: "var(--border)",
            boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
          }}
        >
          <Suspense fallback={
            <div className="flex justify-center py-12">
              <svg className="animate-spin h-7 w-7" style={{ color: "var(--brand)" }} viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" />
              </svg>
            </div>
          }>
            <FollowupContent />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
