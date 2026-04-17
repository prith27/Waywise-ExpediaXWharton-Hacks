"use client";

import { useState, useEffect, useRef } from "react";
import { api, type Chip } from "@/lib/api";

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface Props {
  propertyId: string;
  onSubmit: (reviewText: string, starRating: number) => Promise<void>;
  submitting: boolean;
  error: string | null;
}

const CHIP_STYLES: Record<string, React.CSSProperties> = {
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

const STAR_LABELS = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

function MicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
    </svg>
  );
}

export default function ReviewForm({ propertyId, onSubmit, submitting, error }: Props) {
  const [reviewText, setReviewText] = useState("");
  const [starRating, setStarRating] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [placeholder, setPlaceholder] = useState(
    "Tell us about your stay — what stood out, good or bad?"
  );
  const [chips, setChips] = useState<Chip[]>([]);
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    api.getPrompts(propertyId).then((p) => {
      setPlaceholder(p.placeholder);
      setChips(p.chips);
    }).catch(() => {});
  }, [propertyId]);

  const applyChip = (chip: Chip) => {
    setActiveChip(chip.text);
    setReviewText(chip.text);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const toggleVoice = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      alert("Speech recognition is not supported in this browser. Please type your review.");
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      const transcript = Array.from(
        { length: event.results.length },
        (_, i) => event.results[i][0].transcript
      ).join("");
      setReviewText(transcript);
      setActiveChip(null);
    };

    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim() || starRating === 0) return;
    onSubmit(reviewText, starRating);
  };

  const activeStar = hoveredStar || starRating;
  const canSubmit = reviewText.trim().length > 0 && starRating > 0 && !submitting;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">

      {/* Voice shortcut */}
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={toggleVoice}
          className="flex items-center gap-2.5 font-semibold px-6 py-3 rounded-full transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-lg"
          style={{
            background: listening ? "var(--brand)" : "var(--brand-light)",
            color: listening ? "#fff" : "var(--brand)",
            border: listening ? "1px solid var(--brand)" : "1px solid rgba(196,98,45,0.3)",
            boxShadow: listening ? "0 0 20px rgba(196,98,45,0.3)" : "none",
          }}
        >
          {listening ? (
            <>
              <span className="flex items-center gap-0.5">
                <span className="wave-bar" />
                <span className="wave-bar" />
                <span className="wave-bar" />
                <span className="wave-bar" />
                <span className="wave-bar" />
              </span>
              <span className="text-sm">Listening — tap to stop</span>
            </>
          ) : (
            <>
              <MicIcon className="w-4 h-4" />
              <span className="text-sm">Tap to speak</span>
            </>
          )}
        </button>
      </div>

      {/* Divider */}
      <div className="flex items-center gap-3 text-xs" style={{ color: "var(--text-tertiary)" }}>
        <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
        or type below
        <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
      </div>

      {/* Review text */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Your Review
          </label>
          <span
            className="text-xs tabular-nums transition-colors"
            style={{ color: reviewText.length > 20 ? "var(--brand)" : "var(--text-tertiary)" }}
          >
            {reviewText.length} chars
          </span>
        </div>

        <textarea
          ref={textareaRef}
          value={reviewText}
          onChange={(e) => { setReviewText(e.target.value); setActiveChip(null); }}
          placeholder={placeholder}
          className="w-full rounded-2xl border p-4 text-sm placeholder:text-[--text-tertiary] focus:outline-none resize-none transition-all duration-150 leading-relaxed"
          style={{
            borderColor: "var(--border)",
            background: "var(--surface)",
            color: "var(--text-primary)",
          }}
          rows={4}
          required
          onFocus={e => {
            e.target.style.borderColor = "var(--brand)";
            e.target.style.boxShadow = "0 0 0 3px rgba(196,98,45,0.1)";
          }}
          onBlur={e => {
            e.target.style.borderColor = "var(--border)";
            e.target.style.boxShadow = "none";
          }}
        />

        {/* Quick-start chips */}
        {chips.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium" style={{ color: "var(--text-tertiary)" }}>Quick start:</p>
            <div className="flex flex-wrap gap-2">
              {chips.map((chip) => (
                <button
                  key={chip.text}
                  type="button"
                  onClick={() => applyChip(chip)}
                  className="text-xs px-3 py-1.5 rounded-full border transition-all duration-150 font-medium cursor-pointer hover:opacity-80"
                  style={{
                    ...(CHIP_STYLES[chip.sentiment] ?? CHIP_STYLES.neutral),
                    outline: activeChip === chip.text ? "2px solid var(--brand)" : "none",
                    outlineOffset: "2px",
                    transform: activeChip === chip.text ? "scale(0.95)" : "scale(1)",
                  }}
                >
                  {chip.text}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Star rating */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          Overall Rating
        </label>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setStarRating(star)}
              onMouseEnter={() => setHoveredStar(star)}
              onMouseLeave={() => setHoveredStar(0)}
              className="p-0.5 transition-transform duration-100 hover:scale-110 focus:outline-none cursor-pointer"
            >
              <svg
                className="w-8 h-8 transition-colors duration-100"
                style={{ color: activeStar >= star ? "var(--warning)" : "var(--border)" }}
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            </button>
          ))}
          {activeStar > 0 && (
            <span className="ml-2 text-sm font-medium fade-in" style={{ color: "var(--text-secondary)" }}>
              {STAR_LABELS[activeStar]}
            </span>
          )}
        </div>
      </div>

      {/* Error */}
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

      {/* Submit */}
      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full font-semibold py-3.5 rounded-2xl transition-all duration-200 text-sm flex items-center justify-center gap-2"
        style={{
          background: canSubmit ? "var(--dark)" : "var(--surface-muted)",
          color: canSubmit ? "var(--dark-text)" : "var(--text-tertiary)",
          cursor: canSubmit ? "pointer" : "not-allowed",
          transform: "scale(1)",
        }}
        onMouseDown={e => { if (canSubmit) (e.currentTarget as HTMLElement).style.transform = "scale(0.98)"; }}
        onMouseUp={e => { (e.currentTarget as HTMLElement).style.transform = "scale(1)"; }}
      >
        {submitting ? (
          <>
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" />
            </svg>
            Analyzing your stay…
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
            </svg>
            Submit Review
          </>
        )}
      </button>
    </form>
  );
}
