"use client";

interface Props {
  oldInfo: string | null;
  updatedInfo: string;
  gapType: string;
}

const GAP_LABELS: Record<string, string> = {
  spa: "Spa & Wellness", pool: "Pool / Hot Tub", checkin: "Check-in",
  breakfast: "Breakfast", wifi: "Wi-Fi", parking: "Parking",
  valueformoney: "Value for Money", noise: "Noise Level", location: "Location",
  staff: "Staff Service", accessibility: "Accessibility",
};

export default function ImpactCard({ oldInfo, updatedInfo, gapType }: Props) {
  const label = GAP_LABELS[gapType] ?? gapType.replace(/_/g, " ");

  return (
    <div className="space-y-5 phase-enter">
      {/* Success header */}
      <div className="text-center">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ background: "var(--success-bg)" }}
        >
          <svg
            className="w-8 h-8"
            style={{ color: "var(--success)" }}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        </div>
        <h2
          className="font-display font-bold mb-2"
          style={{ fontSize: "1.25rem", letterSpacing: "-0.01em", color: "var(--text-primary)" }}
        >
          Thank you!
        </h2>
        <p className="text-sm max-w-xs mx-auto leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Your answer about{" "}
          <span className="font-semibold" style={{ color: "var(--text-primary)" }}>{label}</span>
          {" "}will help future guests make better decisions.
        </p>
      </div>

      {/* Before / after */}
      <div className="grid grid-cols-2 gap-3">
        {/* Before */}
        <div
          className="rounded-xl p-4 border"
          style={{ background: "var(--surface-raised)", borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-1.5 mb-2.5">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--text-tertiary)" }} />
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
              Before
            </p>
          </div>
          <p className="text-sm italic leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
            {oldInfo ? oldInfo.slice(0, 200) : "No information available"}
          </p>
        </div>

        {/* After */}
        <div
          className="rounded-xl p-4 border"
          style={{ background: "var(--success-bg)", borderColor: "var(--success-border)" }}
        >
          <div className="flex items-center gap-1.5 mb-2.5">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--success)" }} />
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--success)" }}>
              After
            </p>
          </div>
          <p className="text-sm font-medium leading-relaxed" style={{ color: "var(--text-primary)" }}>
            {updatedInfo}
          </p>
          <div
            className="flex items-center gap-1.5 mt-3 pt-3"
            style={{ borderTop: "1px solid var(--success-border)" }}
          >
            <svg
              className="w-3 h-3"
              style={{ color: "var(--success)" }}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-xs font-medium" style={{ color: "var(--success)" }}>
              Guest-verified · {new Date().toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
