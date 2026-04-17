"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

// ── Rotating hero questions ───────────────────────────────────
const QUESTIONS = [
  "Is the pool heated in November?",
  "Does the spa require a booking?",
  "Is the Wi-Fi fast enough for video calls?",
  "Is breakfast actually worth it?",
  "How close is it to the beach, really?",
];

function HeroRotator() {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIdx((i) => (i + 1) % QUESTIONS.length);
        setVisible(true);
      }, 350);
    }, 3200);
    return () => clearInterval(interval);
  }, []);

  return (
    <span
      className="block font-display text-[#c4622d]"
      style={{
        transition: "opacity 0.35s ease, transform 0.35s cubic-bezier(0.16,1,0.3,1)",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(-12px)",
        minHeight: "1.3em",
      }}
    >
      &ldquo;{QUESTIONS[idx]}&rdquo;
    </span>
  );
}

// ── Animated demo reel ────────────────────────────────────────
function DemoReel() {
  return (
    <div className="relative bg-[#1a1714] rounded-2xl overflow-hidden border border-[#3d3a35] shadow-2xl">
      {/* Window chrome */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-[#3d3a35]">
        <div className="w-3 h-3 rounded-full bg-[#ef4444]/60" />
        <div className="w-3 h-3 rounded-full bg-[#f59e0b]/60" />
        <div className="w-3 h-3 rounded-full bg-[#22c55e]/60" />
        <span className="ml-3 text-xs text-[#6b6560] font-mono">waywise.ai — live demo</span>
      </div>

      <div className="p-5 space-y-4 min-h-[280px]">
        {/* Step 1 - Guest review */}
        <div
          className="space-y-2"
          style={{ animation: "demoStep 12s ease-in-out infinite" }}
        >
          <p className="text-xs font-semibold text-[#9c948c] uppercase tracking-widest">Guest Review</p>
          <div className="bg-[#2c2924] rounded-xl p-4 border border-[#3d3a35]">
            <p className="text-sm text-[#f0ebe3] leading-relaxed">
              &ldquo;Loved the location and the staff was great. The room was comfortable. Not sure
              if the rooftop pool is still open though — it was closed when we arrived…&rdquo;
            </p>
            <div className="flex items-center gap-1 mt-3">
              {[1,2,3,4].map(s => (
                <svg key={s} className="w-3.5 h-3.5 text-[#c4622d]" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
              <svg className="w-3.5 h-3.5 text-[#3d3a35]" viewBox="0 0 20 20" fill="currentColor">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Step 2 - AI detecting gap */}
        <div
          className="flex items-center gap-3"
          style={{ animation: "demoStep 12s ease-in-out 1.2s infinite" }}
        >
          <div className="flex items-center gap-2 bg-[#c4622d]/10 border border-[#c4622d]/30 rounded-full px-3 py-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-[#c4622d] animate-pulse" />
            <span className="text-xs font-semibold text-[#c4622d]">AI detected gap: Pool / Hot Tub</span>
          </div>
          <svg className="w-3.5 h-3.5 text-[#6b6560]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
          </svg>
        </div>

        {/* Step 3 - Vendor dashboard insight */}
        <div
          className="bg-[#2c2924] rounded-xl p-4 border border-[#3d3a35]"
          style={{ animation: "demoStep 12s ease-in-out 2.4s infinite" }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#9c948c] uppercase tracking-widest">Vendor Dashboard</span>
            <div className="flex items-center gap-1.5 bg-[#c4622d]/10 rounded-full px-2 py-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#c4622d]" />
              <span className="text-xs text-[#c4622d] font-semibold">High priority</span>
            </div>
          </div>
          <p className="text-sm font-semibold text-[#f0ebe3]">Pool / Hot Tub</p>
          <p className="text-xs text-[#8a8278] mt-1 leading-relaxed">
            Guests aren&apos;t getting a clear signal on pool access. 3 recent reviews mention uncertainty.
          </p>
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#3d3a35]">
            <svg className="w-3.5 h-3.5 text-[#2d7a47]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
            </svg>
            <span className="text-xs text-[#2d7a47] font-medium">Ask next guests about pool availability</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── How it works step ─────────────────────────────────────────
function Step({ num, title, desc, delay }: { num: string; title: string; desc: string; delay: string }) {
  return (
    <div
      className="flex gap-5 stagger-item"
      style={{ animationDelay: delay }}
    >
      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-[#c4622d] flex items-center justify-center">
        <span className="font-display font-bold text-sm text-white">{num}</span>
      </div>
      <div>
        <p className="font-display font-semibold text-[15px] mb-1" style={{ color: "var(--text-primary)" }}>{title}</p>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>{desc}</p>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────
export default function Home() {
  return (
    <main className="min-h-screen" style={{ background: "var(--background)" }}>

      {/* ── HERO ── */}
      <section
        className="relative overflow-hidden min-h-[100svh] flex flex-col"
        style={{ background: "var(--dark)" }}
      >
        {/* Subtle dot grid texture */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(circle, #c4622d 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        {/* Nav */}
        <nav className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-7 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#c4622d] flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </div>
            <span className="font-display font-bold text-[#f0ebe3] text-lg tracking-tight">WayWise</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/vendor"
              className="hidden sm:block text-sm text-[#8a8278] hover:text-[#f0ebe3] transition-colors font-medium"
            >
              Vendor Portal
            </Link>
            <Link
              href="/guest"
              className="text-sm font-semibold bg-[#c4622d] hover:bg-[#ad5426] text-white px-4 py-2 rounded-full transition-colors"
            >
              Write a Review
            </Link>
          </div>
        </nav>

        {/* Hero content */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 sm:px-10 py-16">

          {/* Badge */}
          <div
            className="inline-flex items-center gap-2 mb-8 px-4 py-1.5 rounded-full bg-[#2c2924] border border-[#3d3a35] fade-in"
            style={{ animationDelay: "0.1s" }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[#c4622d] animate-pulse" />
            <span className="text-xs font-semibold text-[#8a8278] tracking-wide">AI-powered guest intelligence</span>
          </div>

          {/* Main headline */}
          <h1
            className="font-display font-extrabold text-[#f0ebe3] mb-5 reveal-up"
            style={{
              fontSize: "clamp(2.5rem, 7vw, 5.5rem)",
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              animationDelay: "0.2s",
            }}
          >
            What guests wonder about.
          </h1>

          {/* Rotating question */}
          <div
            className="mb-10 reveal-up"
            style={{
              fontSize: "clamp(1rem, 2.5vw, 1.35rem)",
              animationDelay: "0.35s",
            }}
          >
            <HeroRotator />
          </div>

          {/* Description */}
          <p
            className="text-[#8a8278] max-w-md mx-auto text-base leading-relaxed mb-12 fade-in"
            style={{ animationDelay: "0.45s" }}
          >
            WayWise finds the gaps between what hotels list and what guests actually
            experience — then fills them, one targeted conversation at a time.
          </p>

          {/* CTA — single scroll-down prompt */}
          <div
            className="fade-in"
            style={{ animationDelay: "0.55s" }}
          >
            <button
              onClick={() => document.getElementById("portal-section")?.scrollIntoView({ behavior: "smooth" })}
              className="flex items-center justify-center gap-2 bg-[#c4622d] hover:bg-[#ad5426] text-white font-semibold px-7 py-3.5 rounded-full transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 text-sm cursor-pointer"
            >
              Get started
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" />
              </svg>
            </button>
          </div>
        </div>

        {/* Scroll hint */}
        <div className="relative z-10 flex justify-center pb-8 fade-in" style={{ animationDelay: "1s" }}>
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-5 h-8 rounded-full border border-[#3d3a35] flex items-start justify-center p-1.5">
              <div className="w-1 h-2 rounded-full bg-[#8a8278]" style={{ animation: "float 1.8s ease-in-out infinite" }} />
            </div>
          </div>
        </div>
      </section>

      {/* ── DEMO REEL ── */}
      <section style={{ background: "var(--background)" }} className="py-20 px-6 sm:px-10">
        <div className="max-w-5xl mx-auto">

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Left — copy */}
            <div className="space-y-8">
              <div>
                <p className="text-xs font-bold text-[#c4622d] uppercase tracking-widest mb-3">How it works</p>
                <h2 className="font-display font-bold mb-4" style={{ fontSize: "clamp(1.75rem, 4vw, 2.5rem)", lineHeight: 1.1, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
                  From review to insight in seconds.
                </h2>
                <p className="leading-relaxed text-base" style={{ color: "var(--text-secondary)" }}>
                  WayWise reads every guest review, detects the information gap that matters most,
                  and asks a single targeted follow-up — so vendors get real answers, not noise.
                </p>
              </div>

              <div className="space-y-5">
                <Step num="1" title="Guest leaves a review" desc="A traveler shares their stay. WayWise reads every detail — the good, the vague, and the missing." delay="0s" />
                <Step num="2" title="AI spots the gap" desc="Not every review mentions everything. Our model finds what's unresolved and surfaces it as a signal." delay="0.08s" />
                <Step num="3" title="One question, one answer" desc="We ask the next guest one targeted question. No surveys — just a natural follow-up." delay="0.16s" />
                <Step num="4" title="Vendor sees the truth" desc="The dashboard shows exactly what guests don't know, ranked by priority and backed by evidence." delay="0.24s" />
              </div>
            </div>

            {/* Right — demo */}
            <DemoReel />
          </div>
        </div>
      </section>

      {/* ── MARQUEE ── */}
      <div
        className="overflow-hidden py-4 border-y"
        style={{ borderColor: "var(--border)", background: "var(--surface-muted)" }}
      >
        <div className="marquee-track">
          {[
            "Pool access",
            "Wi-Fi speed",
            "Breakfast quality",
            "Spa availability",
            "Check-in experience",
            "Parking convenience",
            "Noise levels",
            "Value for money",
            "Staff service",
            "Location accuracy",
            "Room cleanliness",
            "Amenity accuracy",
            "Pool access",
            "Wi-Fi speed",
            "Breakfast quality",
            "Spa availability",
            "Check-in experience",
            "Parking convenience",
            "Noise levels",
            "Value for money",
            "Staff service",
            "Location accuracy",
            "Room cleanliness",
            "Amenity accuracy",
          ].map((item, i) => (
            <span key={i} className="mx-6 text-sm font-medium text-[#9c948c] whitespace-nowrap flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-[#c4622d]/50 flex-shrink-0" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* ── PORTAL SECTION ── */}
      <section id="portal-section" style={{ background: "var(--surface-raised)" }} className="py-20 px-6 sm:px-10">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-display font-bold mb-3" style={{ fontSize: "clamp(1.5rem, 3.5vw, 2.25rem)", letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
              Who are you?
            </h2>
            <p className="text-base" style={{ color: "var(--text-secondary)" }}>
              Choose your path to get started.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Guest card */}
            <Link
              href="/guest"
              className="group relative bg-[#1a1714] rounded-2xl p-8 overflow-hidden hover:-translate-y-1 transition-all duration-300 hover:shadow-2xl"
            >
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                style={{ background: "radial-gradient(circle at 30% 50%, rgba(196,98,45,0.15) 0%, transparent 70%)" }}
              />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-xl bg-[#c4622d] flex items-center justify-center mb-6">
                  <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
                  </svg>
                </div>
                <p className="font-display font-bold text-[#f0ebe3] text-xl mb-2 leading-tight group-hover:text-white transition-colors">
                  I just stayed somewhere
                </p>
                <p className="text-sm text-[#8a8278] leading-relaxed mb-6">
                  Share your experience and help future guests make better, more confident decisions.
                </p>
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#c4622d] group-hover:gap-3 transition-all duration-200">
                  Write a review
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
                  </svg>
                </div>
              </div>
            </Link>

            {/* Vendor card */}
            <Link
              href="/vendor"
              className="group relative rounded-2xl p-8 overflow-hidden hover:-translate-y-1 transition-all duration-300 hover:shadow-xl border"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                style={{ background: "radial-gradient(circle at 70% 50%, rgba(196,98,45,0.06) 0%, transparent 70%)" }}
              />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-6" style={{ background: "var(--surface-muted)" }}>
                  <svg className="w-6 h-6 text-[#6b6560]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                  </svg>
                </div>
                <p className="font-display font-bold text-xl mb-2 leading-tight group-hover:text-[#c4622d] transition-colors" style={{ color: "var(--text-primary)" }}>
                  I manage a property
                </p>
                <p className="text-sm leading-relaxed mb-6" style={{ color: "var(--text-secondary)" }}>
                  See exactly what information guests are missing and track your property freshness score.
                </p>
                <div className="inline-flex items-center gap-2 text-sm font-semibold group-hover:text-[#c4622d] group-hover:gap-3 transition-all duration-200" style={{ color: "var(--text-tertiary)" }}>
                  Open dashboard
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
                  </svg>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer
        className="py-8 px-6 sm:px-10 text-center border-t"
        style={{ borderColor: "var(--border)", background: "var(--background)" }}
      >
        <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>
          <span className="font-display font-semibold" style={{ color: "var(--text-secondary)" }}>WayWise</span>
          {" "}· Smarter stays through real guest intelligence.
        </p>
      </footer>
    </main>
  );
}
