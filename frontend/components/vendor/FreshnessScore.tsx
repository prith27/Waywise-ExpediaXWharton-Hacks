"use client";

interface Props {
  score: number;
}

export default function FreshnessScore({ score }: Props) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const fill = (score / 100) * circ;

  const color =
    score >= 70 ? "var(--success)"
    : score >= 40 ? "var(--warning)"
    : "var(--danger)";

  const trackColor =
    score >= 70 ? "var(--success-bg)"
    : score >= 40 ? "var(--warning-bg)"
    : "var(--danger-bg)";

  const label =
    score >= 70 ? "Fresh"
    : score >= 40 ? "Review"
    : "Stale";

  const desc =
    score >= 70 ? "Coverage is up to date"
    : score >= 40 ? "Some gaps need attention"
    : "Listing may be out of date";

  return (
    <div className="flex flex-col items-center gap-2 py-1">
      <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
        Freshness
      </p>

      <div className="relative" style={{ width: 100, height: 100 }}>
        <svg width={100} height={100} viewBox="0 0 100 100">
          {/* Track */}
          <circle cx={50} cy={50} r={r} fill="none" stroke={trackColor} strokeWidth={8} />
          {/* Fill */}
          <circle
            cx={50} cy={50} r={r}
            fill="none"
            stroke={color}
            strokeWidth={8}
            strokeDasharray={`${fill} ${circ}`}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            className="score-circle"
          />
          {/* Score number */}
          <text
            x={50} y={46}
            textAnchor="middle"
            fontSize="20"
            fontWeight="700"
            fill={color}
            fontFamily="var(--font-display), system-ui"
          >
            {score}
          </text>
          <text
            x={50} y={60}
            textAnchor="middle"
            fontSize="9"
            fontWeight="600"
            fill={color}
            opacity="0.65"
            fontFamily="var(--font-sans), system-ui"
          >
            / 100
          </text>
        </svg>
      </div>

      <div className="text-center">
        <span
          className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full mb-1"
          style={{ color, background: trackColor }}
        >
          {label}
        </span>
        <p className="text-[11px] leading-tight" style={{ color: "var(--text-tertiary)" }}>
          {desc}
        </p>
      </div>
    </div>
  );
}
