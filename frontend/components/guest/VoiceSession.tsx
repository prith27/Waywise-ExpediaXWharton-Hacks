"use client";

import { useState, useRef, useEffect } from "react";

// Web Speech API type declarations (not in standard TS lib)
interface SpeechRecognitionType {
  new(): SpeechRecognitionInstance;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition: SpeechRecognitionType;
    webkitSpeechRecognition: SpeechRecognitionType;
  }
}

type VoiceState = "idle" | "listening" | "done" | "unsupported" | "error";

interface Props {
  question: string;
  onAnswer: (transcript: string) => void;
}

export default function VoiceSession({ question, onAnswer }: Props) {
  const [state, setState] = useState<VoiceState>("idle");
  const [transcript, setTranscript] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Check support on mount
  useEffect(() => {
    const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!SR) setState("unsupported");
  }, []);

  const startListening = () => {
    const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!SR) { setState("unsupported"); return; }

    setTranscript("");
    setState("listening");

    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "";
    recognitionRef.current = recognition;

    let finalText = "";

    recognition.onresult = (e: { resultIndex: number; results: SpeechRecognitionResultList }) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else interim += t;
      }
      setTranscript(finalText + interim);
    };

    recognition.onerror = (e: { error: string }) => {
      if (e.error === "no-speech") {
        setState("idle");
      } else if (e.error === "not-allowed") {
        setErrorMsg("Microphone access was denied. Please allow microphone access and try again.");
        setState("error");
      } else {
        setErrorMsg("Could not capture audio. Please try typing your answer.");
        setState("error");
      }
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      const final = finalText.trim();
      if (final) {
        setTranscript(final);
        setState("done");
      } else {
        setState("idle");
      }
    };

    recognition.start();
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    // onend will fire and handle state transition
  };

  const confirmAnswer = () => {
    if (transcript.trim()) onAnswer(transcript.trim());
  };

  const reRecord = () => {
    setTranscript("");
    setState("idle");
  };

  if (state === "unsupported") return null; // Hide silently — user still has text input below

  return (
    <div className="flex flex-col items-center gap-4 py-1">

      {/* ── Idle: invite to speak ── */}
      {state === "idle" && (
        <button
          onClick={startListening}
          className="flex items-center gap-2.5 font-semibold px-6 py-3 rounded-full transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-lg"
          style={{
            background: "var(--brand-light)",
            color: "var(--brand)",
            border: "1px solid rgba(196,98,45,0.3)",
          }}
        >
          <MicIcon className="w-4 h-4" />
          <span className="text-sm">Tap to speak</span>
        </button>
      )}

      {/* ── Listening: pulsing mic + live transcript ── */}
      {state === "listening" && (
        <div className="flex flex-col items-center gap-3 w-full">
          <button
            onClick={stopListening}
            className="flex items-center gap-2.5 font-semibold px-6 py-3 rounded-full transition-all duration-200 cursor-pointer"
            style={{
              background: "var(--brand)",
              color: "#fff",
              border: "1px solid var(--brand)",
              boxShadow: "0 0 20px rgba(196,98,45,0.3)",
            }}
            title="Tap to stop"
          >
            <span className="flex items-center gap-0.5">
              <span className="wave-bar" />
              <span className="wave-bar" />
              <span className="wave-bar" />
              <span className="wave-bar" />
              <span className="wave-bar" />
            </span>
            <span className="text-sm">Listening — tap to stop</span>
          </button>
          {transcript && (
            <div
              className="w-full rounded-xl px-4 py-3 text-sm italic leading-relaxed"
              style={{ background: "var(--surface-muted)", color: "var(--text-secondary)" }}
            >
              &ldquo;{transcript}&rdquo;
            </div>
          )}
        </div>
      )}

      {/* ── Done: show transcript + confirm / re-record ── */}
      {state === "done" && (
        <div className="flex flex-col gap-3 w-full">
          <div
            className="rounded-xl px-4 py-3 text-sm leading-relaxed"
            style={{ background: "var(--surface-muted)", borderLeft: "3px solid var(--brand)", color: "var(--text-primary)" }}
          >
            &ldquo;{transcript}&rdquo;
          </div>
          <div className="flex gap-2">
            <button
              onClick={confirmAnswer}
              className="flex-1 text-sm font-semibold py-2.5 rounded-xl transition-all duration-200 cursor-pointer hover:shadow-md"
              style={{ background: "var(--brand)", color: "#fff" }}
            >
              Use this answer
            </button>
            <button
              onClick={reRecord}
              className="px-4 text-sm font-medium rounded-xl transition-colors cursor-pointer"
              style={{ background: "var(--surface-muted)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
            >
              Re-record
            </button>
          </div>
        </div>
      )}

      {/* ── Error state ── */}
      {state === "error" && (
        <div className="flex flex-col items-center gap-2 w-full">
          <p className="text-xs text-center" style={{ color: "var(--danger)" }}>{errorMsg}</p>
          <button
            onClick={() => setState("idle")}
            className="text-xs cursor-pointer transition-colors"
            style={{ color: "var(--text-tertiary)" }}
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

function MicIcon({ className = "w-5 h-5", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
    </svg>
  );
}
