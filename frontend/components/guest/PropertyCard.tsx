"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

interface Props {
  propertyId: string;
  city?: string;
  country?: string;
  starRating?: number;
  avgRating?: number;
  description?: string;
  amenities: string[];
  checkInTime?: string;
  checkOutTime?: string;
}

function parseList(val: unknown): string[] {
  if (!val) return [];
  try {
    const parsed = typeof val === "string" ? JSON.parse(val) : val;
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {}
  return [];
}

export { parseList };

const DESCRIPTION_PREVIEW_LIMIT = 280;

function formatDescription(raw?: string): string {
  if (!raw) return "";

  return raw
    .replace(/<br\s*\/?>/gi, "\n\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<p>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\|MASK\|/g, "…")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
}

export default function PropertyCard({
  propertyId,
  city,
  country,
  starRating,
  avgRating,
  description,
  amenities,
  checkInTime,
  checkOutTime,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  const cleanedDescription = useMemo(() => formatDescription(description), [description]);
  const isLongDescription = cleanedDescription.length > DESCRIPTION_PREVIEW_LIMIT;
  const visibleDescription =
    !isLongDescription || expanded
      ? cleanedDescription
      : `${cleanedDescription.slice(0, DESCRIPTION_PREVIEW_LIMIT).trimEnd()}…`;

  const descriptionParagraphs = visibleDescription
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <div className="rounded-2xl border overflow-hidden scale-in" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      {/* Hero */}
      <div className="relative px-6 py-8 overflow-hidden" style={{ background: "var(--dark)" }}>
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{ backgroundImage: "radial-gradient(circle, #c4622d 1px, transparent 1px)", backgroundSize: "24px 24px" }}
        />
        <h1 className="font-display font-bold text-2xl mb-1 relative" style={{ color: "var(--dark-text)" }}>
          {city || "Hotel"}{country ? `, ${country}` : ""}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-2 relative">
          {starRating && (
            <span
              className="rounded-full border px-3 py-1 text-sm"
              style={{ background: "rgba(255,255,255,0.08)", borderColor: "var(--dark-border)", color: "var(--dark-text)" }}
            >
              {starRating}-star hotel
            </span>
          )}
          {avgRating && (
            <span
              className="rounded-full border px-3 py-1 text-sm font-bold"
              style={{ background: "rgba(255,255,255,0.12)", borderColor: "var(--dark-border)", color: "var(--dark-text)" }}
            >
              {Number(avgRating).toFixed(1)}/10
            </span>
          )}
        </div>
      </div>

      <div className="p-6 space-y-5">
        {cleanedDescription && (
          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-2.5" style={{ color: "var(--text-tertiary)" }}>About</p>
            <div className="space-y-3">
              {descriptionParagraphs.map((paragraph, index) => (
                <p key={`${index}-${paragraph.slice(0, 24)}`} className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {paragraph}
                </p>
              ))}
            </div>
            {isLongDescription && (
              <button
                type="button"
                onClick={() => setExpanded((current) => !current)}
                className="mt-3 text-sm font-medium transition-colors"
                style={{ color: "var(--brand)" }}
              >
                {expanded ? "Show less" : "Show more"}
              </button>
            )}
          </div>
        )}

        {amenities.length > 0 && (
          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-2.5" style={{ color: "var(--text-tertiary)" }}>Popular Amenities</p>
            <div className="flex flex-wrap gap-2">
              {amenities.map((a) => (
                <span
                  key={a}
                  className="text-xs px-3 py-1.5 rounded-full border"
                  style={{ background: "var(--brand-light)", color: "var(--brand)", borderColor: "rgba(196,98,45,0.2)" }}
                >
                  {a.replace(/_/g, " ")}
                </span>
              ))}
            </div>
          </div>
        )}

        {(checkInTime || checkOutTime) && (
          <div className="flex gap-6 text-sm pt-1 border-t" style={{ borderColor: "var(--border)" }}>
            {checkInTime && (
              <div className="pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide mb-0.5" style={{ color: "var(--text-tertiary)" }}>Check-in</p>
                <p className="font-medium" style={{ color: "var(--text-primary)" }}>{checkInTime}</p>
              </div>
            )}
            {checkOutTime && (
              <div className="pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide mb-0.5" style={{ color: "var(--text-tertiary)" }}>Check-out</p>
                <p className="font-medium" style={{ color: "var(--text-primary)" }}>{checkOutTime}</p>
              </div>
            )}
          </div>
        )}

        <Link
          href={`/guest/${propertyId}/review`}
          className="block w-full text-center font-semibold py-3.5 rounded-2xl transition-colors text-sm"
          style={{ background: "var(--brand)", color: "#fff" }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--brand-hover)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "var(--brand)"; }}
        >
          Write a Review
        </Link>
      </div>
    </div>
  );
}
