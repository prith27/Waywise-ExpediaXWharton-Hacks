"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, Property } from "@/lib/api";

function ArrowLeftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
    </svg>
  );
}

function StarIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 20 20" fill="currentColor">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
  );
}

const FLAG_MAP: Record<string, string> = {
  "United States": "🇺🇸", "Italy": "🇮🇹", "Germany": "🇩🇪", "France": "🇫🇷",
  "Spain": "🇪🇸", "United Kingdom": "🇬🇧", "Canada": "🇨🇦", "Australia": "🇦🇺",
  "Japan": "🇯🇵", "India": "🇮🇳", "Brazil": "🇧🇷", "Mexico": "🇲🇽",
  "Netherlands": "🇳🇱", "Portugal": "🇵🇹", "Thailand": "🇹🇭",
};

function ratingColor(rating: number): string {
  if (rating >= 8.5) return "var(--success)";
  if (rating >= 7) return "var(--warning)";
  return "var(--danger)";
}

export default function VendorSelector() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.getProperties()
      .then((rows) => { if (!cancelled) setProperties(rows); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : "Could not load properties."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      {/* Sticky header */}
      <header
        className="sticky top-0 z-20 backdrop-blur-sm border-b"
        style={{ background: "rgba(26,23,20,0.85)", borderColor: "var(--border)" }}
      >
        <div className="max-w-5xl mx-auto px-5 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 transition-colors group"
            style={{ color: "var(--text-tertiary)" }}
          >
            <ArrowLeftIcon className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span className="text-sm font-medium group-hover:text-[--text-secondary] transition-colors">Home</span>
          </Link>

          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-[#3d3a35] flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-[#c4622d]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
              </svg>
            </div>
            <span className="font-display font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Vendor Portal</span>
          </div>

          <div className="w-16" />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-10">
        <div className="mb-8">
          <h1 className="font-display font-bold mb-2" style={{ fontSize: "1.75rem", letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
            Your Properties
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Select a property to view AI-detected information gaps and guest feedback.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(9)].map((_, i) => (
              <div key={i} className="h-[180px] shimmer rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div
            className="rounded-2xl border px-5 py-4 flex items-start gap-3"
            style={{ background: "var(--danger-bg)", borderColor: "var(--danger-border)" }}
          >
            <svg className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "var(--danger)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {properties.map((p, index) => (
              <Link
                key={p.id}
                href={`/vendor/${p.id}`}
                className="stagger-item group relative rounded-2xl border overflow-hidden transition-all duration-200 cursor-pointer hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                  animationDelay: `${index * 0.03}s`,
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--brand)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; }}
              >
                <div className="h-1 w-full opacity-0 group-hover:opacity-100 transition-opacity duration-200" style={{ background: "var(--brand)" }} />

                <div className="p-5">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-[15px] truncate group-hover:text-[#c4622d] transition-colors" style={{ color: "var(--text-primary)" }}>
                        {p.city || "Unknown city"}
                      </p>
                      <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-tertiary)" }}>
                        {p.province ? `${p.province}, ` : ""}{p.country}
                      </p>
                    </div>
                    <span className="text-lg shrink-0 leading-none" aria-hidden="true">
                      {FLAG_MAP[p.country] || "🏨"}
                    </span>
                  </div>

                  {/* Stats row */}
                  <div className="flex items-center gap-2 flex-wrap mb-4">
                    {p.avg_rating != null && (
                      <div className="flex items-center gap-1.5 rounded-lg px-2.5 py-1" style={{ background: "rgba(255,255,255,0.04)" }}>
                        <StarIcon className="w-3.5 h-3.5" style={{ color: ratingColor(p.avg_rating) }} />
                        <span className="text-sm font-bold tabular-nums" style={{ color: ratingColor(p.avg_rating) }}>
                          {p.avg_rating.toFixed(1)}
                        </span>
                      </div>
                    )}
                    {p.star_rating != null && (
                      <span
                        className="rounded-lg px-2 py-1 text-xs font-bold tabular-nums"
                        style={{ background: "var(--warning-bg)", color: "var(--warning)" }}
                      >
                        {p.star_rating}★
                      </span>
                    )}
                  </div>

                  {/* Review count footer */}
                  <div
                    className="flex items-center justify-between pt-3 border-t"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <span className="text-xs tabular-nums" style={{ color: "var(--text-tertiary)" }}>
                      {p.review_count.toLocaleString()} reviews
                    </span>
                    <svg
                      className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-1 group-hover:translate-x-0"
                      style={{ color: "var(--brand)" }}
                      fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
                    </svg>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
