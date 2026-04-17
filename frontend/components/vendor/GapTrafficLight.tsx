"use client";

import { Gap } from "@/lib/api";

const GAP_LABELS: Record<string, string> = {
  spa: "Spa & Wellness", pool: "Pool / Hot Tub", checkin: "Check-in",
  breakfast: "Breakfast", wifi: "Wi-Fi", parking: "Parking",
  valueformoney: "Value for Money", noise: "Noise Level", location: "Location",
  staff: "Staff Service", accessibility: "Accessibility", activities: "Activities",
  family: "Family Amenities", outdoor: "Outdoor Spaces", pet_policy: "Pet Policy",
  roomcleanliness: "Room Cleanliness", service: "Service", roomcomfort: "Room Comfort",
  hotelcondition: "Hotel Condition", roomquality: "Room Quality",
  convenienceoflocation: "Location Convenience", neighborhoodsatisfaction: "Neighborhood",
  roomamenitiesscore: "Room Amenities", communication: "Communication",
  ecofriendliness: "Eco-Friendliness", onlinelisting: "Online Listing",
  business: "Business Services", conveniences: "Conveniences",
};

// Gap type icons
const GAP_ICONS: Record<string, React.ReactNode> = {
  wifi: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1" fill="currentColor"/></svg>,
  parking: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/></svg>,
  spa: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 22C6.5 22 2 17.5 2 12c0-1.6.4-3.1 1-4.4C4.8 10.5 8.2 13 12 13s7.2-2.5 9-5.4c.6 1.3 1 2.8 1 4.4 0 5.5-4.5 10-10 10z"/><path d="M12 13c0-5 3.5-9.3 8.3-10.3"/></svg>,
  pool: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h20M2 19h20M2 5h20"/><path d="M6 12v-7M10 12V5M14 12V5M18 12V5"/></svg>,
  breakfast: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>,
  checkin: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>,
};

function getGapIcon(gapType: string): React.ReactNode {
  const icon = GAP_ICONS[gapType];
  if (icon) return icon;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}

interface Props {
  gap: Gap;
  rank?: number;
}

type PriorityLevel = "high" | "medium" | "low";

function getPriorityLevel(priority: number): PriorityLevel {
  if (priority >= 0.75) return "high";
  if (priority >= 0.5) return "medium";
  return "low";
}

// LOW = blue/slate (informational), not green (green = success/all clear)
const PRIORITY_CONFIG: Record<PriorityLevel, {
  label: string;
  dot: string;
  labelColor: string;
  labelBg: string;
  rankBg: string;
  leftBar: string;
}> = {
  high: {
    label: "Needs Attention",
    dot: "#f87171",
    labelColor: "#f87171",
    labelBg: "rgba(248,113,113,0.1)",
    rankBg: "#f87171",
    leftBar: "#f87171",
  },
  medium: {
    label: "Worth Reviewing",
    dot: "#f59e0b",
    labelColor: "#f59e0b",
    labelBg: "rgba(245,158,11,0.1)",
    rankBg: "#f59e0b",
    leftBar: "#f59e0b",
  },
  low: {
    label: "Low Priority",
    dot: "#60a5fa",
    labelColor: "#60a5fa",
    labelBg: "rgba(96,165,250,0.1)",
    rankBg: "#60a5fa",
    leftBar: "var(--border)",
  },
};

function getProblemType(gap: Gap): string {
  if (gap.layer === 3) return "Outdated";
  if (gap.layer === 2) return "Unvalidated";
  return "Missing";
}

function getVendorSummary(gap: Gap): string {
  const label = GAP_LABELS[gap.gap_type] ?? gap.gap_type.replace(/_/g, " ");
  const reasons = gap.reason.toLowerCase();
  const fragments: string[] = [];

  if (reasons.includes("little recent review evidence") || reasons.includes("sparse")) {
    fragments.push(`Recent guests aren't giving you much signal on ${label.toLowerCase()}.`);
  }
  if (reasons.includes("stale")) {
    fragments.push("This information may be out of date.");
  }
  if (reasons.includes("do not align")) {
    fragments.push("Your listing and guest feedback may not match.");
  }
  if (reasons.includes("mixed")) {
    fragments.push("Guest feedback is mixed — worth a follow-up.");
  }
  if (fragments.length === 0) {
    fragments.push("Worth validating with upcoming guests.");
  }
  return fragments.join(" ");
}

function getEvidenceChips(gap: Gap): string[] {
  const reasons = gap.reason.toLowerCase();
  const chips: string[] = [];
  if (reasons.includes("little recent review evidence") || reasons.includes("sparse")) chips.push("Low coverage");
  if (reasons.includes("stale")) chips.push("Out of date");
  if (reasons.includes("do not align")) chips.push("Listing mismatch");
  if (reasons.includes("mixed")) chips.push("Mixed signals");
  if (gap.field) chips.push("Has listing data");
  return chips;
}

function getNextStep(gap: Gap): string {
  const label = GAP_LABELS[gap.gap_type] ?? gap.gap_type.replace(/_/g, " ");
  if (gap.layer === 3) return `Ask upcoming guests whether ${label.toLowerCase()} is still accurate.`;
  if (gap.layer === 2) return `Confirm with the next few guest responses how ${label.toLowerCase()} is experienced.`;
  return `Update your listing and validate with upcoming guests.`;
}

export default function GapTrafficLight({ gap, rank }: Props) {
  const level = getPriorityLevel(gap.priority);
  const config = PRIORITY_CONFIG[level];
  const chips = getEvidenceChips(gap);

  return (
    <div
      className="rounded-xl border overflow-hidden transition-all duration-200 hover:shadow-lg cursor-default"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      {/* Left accent bar — only for high/medium */}
      <div className="flex">
        <div
          className="w-1 shrink-0 rounded-l-xl"
          style={{ background: level === "low" ? "transparent" : config.leftBar }}
        />

        <div className="flex-1 p-4">
          {/* Top row */}
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-3 min-w-0">
              {/* Icon */}
              <div
                className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: config.labelBg, color: config.labelColor }}
              >
                <div className="w-4 h-4">{getGapIcon(gap.gap_type)}</div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {typeof rank === "number" && (
                    <span className="text-xs font-bold tabular-nums" style={{ color: "var(--text-tertiary)" }}>
                      #{rank}
                    </span>
                  )}
                  <h3 className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
                    {GAP_LABELS[gap.gap_type] ?? gap.gap_type.replace(/_/g, " ")}
                  </h3>
                </div>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-tertiary)" }}>
                  {getProblemType(gap)}
                </p>
              </div>
            </div>

            {/* Priority badge */}
            <span
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
              style={{ color: config.labelColor, background: config.labelBg }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: config.dot }} />
              {config.label}
            </span>
          </div>

          {/* Summary */}
          <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--text-secondary)" }}>
            {getVendorSummary(gap)}
          </p>

          {/* Evidence chips */}
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {chips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                  style={{ background: "var(--surface-muted)", color: "var(--text-tertiary)" }}
                >
                  {chip}
                </span>
              ))}
            </div>
          )}

          {/* Next step */}
          <div
            className="flex gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border)" }}
          >
            <svg className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: config.dot }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 8.25L21 12m0 0l-3.75 3.75M21 12H3" />
            </svg>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
              {getNextStep(gap)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
