"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import PropertyCard, { parseList } from "@/components/guest/PropertyCard";

interface Desc {
  city?: string;
  country?: string;
  star_rating?: number;
  guestrating_avg_expedia?: number;
  property_description?: string;
  popular_amenities_list?: string;
  check_in_start_time?: string;
  check_out_time?: string;
}

interface About {
  headline: string;
  highlights: string[];
  amenities: string[];
  policies: string[];
  short_description: string;
}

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

function ClockIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

export default function PropertyPage() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const [desc, setDesc] = useState<Desc | null>(null);
  const [about, setAbout] = useState<About | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    api.getProperty(propertyId)
      .then((d) => {
        if (cancelled) return;
        setDesc((d.description as Desc) ?? null);
        setAbout(d.about ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load the property.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [propertyId]);

  if (loading) {
    return (
      <div className="min-h-screen" style={{ background: "var(--background)" }}>
        <div className="border-b px-5 py-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="max-w-2xl mx-auto">
            <div className="h-5 w-28 shimmer rounded-lg" />
          </div>
        </div>
        <div className="max-w-2xl mx-auto px-5 py-8 space-y-4">
          <div className="h-40 shimmer rounded-2xl" />
          <div className="h-52 shimmer rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "var(--background)" }}>
        <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>
      </div>
    );
  }

  if (!desc) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--background)" }}>
        <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>Property not found.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      {/* Sticky nav */}
      <header
        className="sticky top-0 z-20 backdrop-blur-sm border-b"
        style={{ background: "rgba(26,23,20,0.85)", borderColor: "var(--border)" }}
      >
        <div className="max-w-2xl mx-auto px-5 py-4 flex items-center gap-3">
          <Link
            href="/guest"
            className="inline-flex items-center gap-2 transition-colors group text-sm font-medium"
            style={{ color: "var(--text-tertiary)" }}
          >
            <ArrowLeftIcon className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>All properties</span>
          </Link>
          {desc.city && (
            <>
              <span style={{ color: "var(--border-strong)" }}>/</span>
              <span className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                {desc.city}
              </span>
            </>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 py-8 space-y-4">
        {about ? (
          <div
            className="rounded-2xl border overflow-hidden shadow-sm scale-in"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            {/* Property hero */}
            <div
              className="relative px-6 py-8 overflow-hidden"
              style={{ background: "var(--dark)" }}
            >
              {/* Subtle dot pattern */}
              <div
                className="absolute inset-0 opacity-10 pointer-events-none"
                style={{
                  backgroundImage: "radial-gradient(circle, #c4622d 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              />
              <h1
                className="font-display font-bold mb-2 leading-tight relative"
                style={{ fontSize: "1.5rem", letterSpacing: "-0.02em", color: "var(--dark-text)" }}
              >
                {about.headline}
              </h1>
              {about.short_description && (
                <p className="text-sm mt-2 leading-relaxed max-w-prose relative" style={{ color: "var(--dark-muted)" }}>
                  {about.short_description}
                </p>
              )}
              {(desc.star_rating || desc.guestrating_avg_expedia) && (
                <div className="flex flex-wrap items-center gap-2 mt-4 relative">
                  {desc.star_rating && (
                    <span
                      className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm border"
                      style={{ background: "rgba(255,255,255,0.08)", borderColor: "var(--dark-border)", color: "var(--dark-text)" }}
                    >
                      <StarIcon className="w-3.5 h-3.5" style={{ color: "var(--warning)" } as React.CSSProperties} />
                      {desc.star_rating}-star hotel
                    </span>
                  )}
                  {desc.guestrating_avg_expedia && (
                    <span
                      className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold border"
                      style={{ background: "rgba(255,255,255,0.12)", borderColor: "var(--dark-border)", color: "var(--dark-text)" }}
                    >
                      <StarIcon className="w-3.5 h-3.5" style={{ color: "#22c55e" } as React.CSSProperties} />
                      {Number(desc.guestrating_avg_expedia).toFixed(1)} / 10
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Content */}
            <div className="p-6 space-y-5">
              {/* Highlights */}
              {about.highlights.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest mb-2.5" style={{ color: "var(--text-tertiary)" }}>
                    Highlights
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {about.highlights.map((h) => (
                      <span
                        key={h}
                        className="text-xs px-3 py-1.5 rounded-full font-semibold border"
                        style={{ background: "var(--brand-light)", color: "var(--brand)", borderColor: "rgba(196,98,45,0.2)" }}
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Amenities */}
              {about.amenities.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest mb-2.5" style={{ color: "var(--text-tertiary)" }}>
                    Amenities
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {about.amenities.map((a) => (
                      <span
                        key={a}
                        className="text-xs px-3 py-1.5 rounded-full border"
                        style={{ background: "var(--surface-muted)", color: "var(--text-secondary)", borderColor: "var(--border)" }}
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Check-in/out */}
              {(desc.check_in_start_time || desc.check_out_time) && (
                <div className="flex gap-6 pt-1">
                  {desc.check_in_start_time && (
                    <div className="flex items-center gap-2">
                      <ClockIcon className="w-4 h-4" style={{ color: "var(--text-tertiary)" }} />
                      <div>
                        <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>Check-in</p>
                        <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                          {desc.check_in_start_time}
                        </p>
                      </div>
                    </div>
                  )}
                  {desc.check_out_time && (
                    <div className="flex items-center gap-2">
                      <ClockIcon className="w-4 h-4" style={{ color: "var(--text-tertiary)" }} />
                      <div>
                        <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>Check-out</p>
                        <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                          {desc.check_out_time}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Policies */}
              {about.policies.length > 0 && (
                <div
                  className="flex flex-wrap gap-x-4 gap-y-1.5 pt-4"
                  style={{ borderTop: "1px solid var(--border-light)" }}
                >
                  {about.policies.map((pol) => (
                    <span key={pol} className="text-xs flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                      <span className="w-1 h-1 rounded-full" style={{ background: "var(--border-strong)" }} />
                      {pol}
                    </span>
                  ))}
                </div>
              )}

              {/* CTA */}
              <Link
                href={`/guest/${propertyId}/review`}
                className="flex items-center justify-center gap-2 w-full font-semibold py-3.5 rounded-xl text-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#c4622d]/20 active:translate-y-0"
                style={{ background: "var(--brand)", color: "#fff" }}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
                </svg>
                Write a Review
              </Link>
            </div>
          </div>
        ) : (
          <PropertyCard
            propertyId={propertyId}
            city={desc.city}
            country={desc.country}
            starRating={desc.star_rating}
            avgRating={desc.guestrating_avg_expedia}
            description={desc.property_description}
            amenities={parseList(desc.popular_amenities_list)}
            checkInTime={desc.check_in_start_time}
            checkOutTime={desc.check_out_time}
          />
        )}
      </main>
    </div>
  );
}
