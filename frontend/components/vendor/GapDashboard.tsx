"use client";

import { useState } from "react";
import { VendorDashboard } from "@/lib/api";
import FreshnessScore from "./FreshnessScore";
import GapTrafficLight from "./GapTrafficLight";
import ChangeLogger from "./ChangeLogger";

const GAP_LABELS: Record<string, string> = {
  spa: "Spa & Wellness", pool: "Pool / Hot Tub", checkin: "Check-in",
  breakfast: "Breakfast", wifi: "Wi-Fi", parking: "Parking",
  valueformoney: "Value for Money", noise: "Noise Level", location: "Location",
  staff: "Staff Service", accessibility: "Accessibility", activities: "Activities",
  family: "Family Amenities", outdoor: "Outdoor Spaces", pet_policy: "Pet Policy",
};

type Tab = "missing" | "stale" | "answers" | "log";

interface Props {
  data: VendorDashboard;
  onRefresh: () => void;
}

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function MessageIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
    </svg>
  );
}

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
    </svg>
  );
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
    </svg>
  );
}

function EmptyState({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div
      className="rounded-2xl border py-14 text-center"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div
        className="w-11 h-11 rounded-full flex items-center justify-center mx-auto mb-3"
        style={{ background: "var(--surface-muted)" }}
      >
        {icon}
      </div>
      <p className="font-display font-semibold mb-1" style={{ color: "var(--text-primary)" }}>{title}</p>
      <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>{desc}</p>
    </div>
  );
}

export default function GapDashboard({ data, onRefresh }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("missing");

  const allGaps = [...data.layer1_gaps, ...data.layer2_gaps, ...data.layer3_gaps];
  const missingGaps = [...data.layer1_gaps, ...data.layer2_gaps];
  const highPriority = allGaps.filter((g) => g.priority >= 0.75).length;
  const medPriority = allGaps.filter((g) => g.priority >= 0.5 && g.priority < 0.75).length;
  const lowPriority = allGaps.filter((g) => g.priority < 0.5).length;

  const tabConfig: { id: Tab; label: string; count: number | null; icon: React.ReactNode }[] = [
    { id: "missing", label: "Missing Info", count: missingGaps.length, icon: <AlertIcon className="w-3.5 h-3.5" /> },
    { id: "stale",   label: "Stale",        count: data.layer3_gaps.length, icon: <ClockIcon className="w-3.5 h-3.5" /> },
    { id: "answers", label: "Answers",      count: data.recent_answers.length, icon: <MessageIcon className="w-3.5 h-3.5" /> },
    { id: "log",     label: "Log Change",   count: null, icon: <PencilIcon className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-6">

      {/* ── Dashboard header ── */}
      <div
        className="rounded-2xl overflow-hidden relative"
        style={{
          background: "linear-gradient(135deg, #2c2924 0%, #232118 60%, #1e1c19 100%)",
          border: "1px solid #4a4640",
        }}
      >
        {/* Subtle grid texture */}
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        {/* Brand accent glow */}
        <div
          className="absolute top-0 right-0 w-48 h-48 pointer-events-none opacity-20"
          style={{
            background: "radial-gradient(circle at top right, #c4622d, transparent 70%)",
          }}
        />
        <div className="relative px-6 py-5 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md"
                style={{ background: "var(--brand-light)", color: "var(--brand)" }}
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--brand)" }} />
                Live Dashboard
              </span>
            </div>
            <h1
              className="font-display font-bold mb-1 leading-tight"
              style={{ fontSize: "1.5rem", letterSpacing: "-0.02em", color: "var(--text-primary)" }}
            >
              {data.city || "Property"}{data.country ? `, ${data.country}` : ""}
            </h1>
            <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>
              AI-powered information gap analysis
            </p>
          </div>
          <button
            onClick={onRefresh}
            className="shrink-0 flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border transition-all duration-150 cursor-pointer hover:border-[#c4622d] hover:text-[#c4622d]"
            style={{
              color: "var(--text-tertiary)",
              borderColor: "var(--border)",
              background: "var(--surface-muted)",
            }}
            title="Refresh dashboard"
          >
            <RefreshIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-xs font-medium">Refresh</span>
          </button>
        </div>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Freshness */}
        <div
          className="rounded-2xl border p-4 flex flex-col items-center justify-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <FreshnessScore score={data.freshness_score} />
        </div>

        {/* Gaps */}
        <div
          className="rounded-2xl border p-4"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--text-tertiary)" }}>
            Info Gaps
          </p>
          <p className="font-display font-bold tabular-nums mb-3" style={{ fontSize: "2rem", lineHeight: 1, color: "var(--text-primary)" }}>
            {allGaps.length}
          </p>
          {allGaps.length === 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--success)" }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--success)" }} />
              All clear
            </span>
          ) : (
            <div className="space-y-1.5">
              {highPriority > 0 && (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--surface-muted)" }}>
                    <div className="h-full rounded-full" style={{ background: "var(--danger)", width: `${(highPriority / allGaps.length) * 100}%` }} />
                  </div>
                  <span className="text-[11px] font-bold tabular-nums w-4 text-right" style={{ color: "var(--danger)" }}>{highPriority}</span>
                </div>
              )}
              {medPriority > 0 && (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--surface-muted)" }}>
                    <div className="h-full rounded-full" style={{ background: "var(--warning)", width: `${(medPriority / allGaps.length) * 100}%` }} />
                  </div>
                  <span className="text-[11px] font-bold tabular-nums w-4 text-right" style={{ color: "var(--warning)" }}>{medPriority}</span>
                </div>
              )}
              {lowPriority > 0 && (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--surface-muted)" }}>
                    <div className="h-full rounded-full" style={{ background: "#60a5fa", width: `${(lowPriority / allGaps.length) * 100}%` }} />
                  </div>
                  <span className="text-[11px] font-bold tabular-nums w-4 text-right" style={{ color: "#60a5fa" }}>{lowPriority}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Answers */}
        <div
          className="rounded-2xl border p-4"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--text-tertiary)" }}>
            Guest Input
          </p>
          <p className="font-display font-bold tabular-nums mb-2" style={{ fontSize: "2rem", lineHeight: 1, color: "var(--text-primary)" }}>
            {data.recent_answers.length}
          </p>
          {data.recent_answers.length > 0 ? (
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
              Latest {new Date(data.recent_answers[0].submitted_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </p>
          ) : (
            <p className="text-[11px]" style={{ color: "var(--text-tertiary)" }}>No answers yet</p>
          )}
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div
        className="flex border-b"
        style={{ borderColor: "var(--border)" }}
      >
        {tabConfig.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="relative flex items-center gap-1.5 px-4 py-3 text-xs font-semibold transition-colors cursor-pointer"
            style={{
              color: activeTab === tab.id ? "var(--brand)" : "var(--text-tertiary)",
            }}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
            {tab.count !== null && tab.count > 0 && (
              <span
                className="ml-0.5 text-[10px] px-1.5 py-0 rounded-full font-bold tabular-nums"
                style={{
                  background: activeTab === tab.id ? "var(--brand-light)" : "var(--surface-muted)",
                  color: activeTab === tab.id ? "var(--brand)" : "var(--text-tertiary)",
                }}
              >
                {tab.count}
              </span>
            )}
            {/* Active underline */}
            {activeTab === tab.id && (
              <span
                className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                style={{ background: "var(--brand)" }}
              />
            )}
          </button>
        ))}
      </div>

      {/* ── Tab content ── */}
      <div className="phase-enter" key={activeTab}>
        {activeTab === "missing" && (
          missingGaps.length === 0 ? (
            <EmptyState
              icon={<svg className="w-5 h-5" style={{ color: "var(--success)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>}
              title="All info fields are complete"
              desc="No missing information detected for this property."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {missingGaps.map((g, index) => (
                <div key={g.gap_type} className="stagger-item" style={{ animationDelay: `${index * 0.04}s` }}>
                  <GapTrafficLight gap={g} rank={index + 1} />
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === "stale" && (
          data.layer3_gaps.length === 0 ? (
            <EmptyState
              icon={<svg className="w-5 h-5" style={{ color: "var(--success)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>}
              title="No stale topics detected"
              desc="Guest coverage for this property is current."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.layer3_gaps.map((g, index) => (
                <div key={g.gap_type} className="stagger-item" style={{ animationDelay: `${index * 0.04}s` }}>
                  <GapTrafficLight gap={g} rank={index + 1} />
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === "answers" && (
          data.recent_answers.length === 0 ? (
            <EmptyState
              icon={<MessageIcon className="w-5 h-5" />}
              title="No guest answers yet"
              desc="Answers appear here in real time as guests submit them."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.recent_answers.map((a, index) => (
                <div
                  key={a.id}
                  className="stagger-item rounded-2xl border p-4"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                    animationDelay: `${index * 0.04}s`,
                  }}
                >
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border capitalize"
                      style={{ background: "var(--brand-light)", color: "var(--brand)", borderColor: "rgba(196,98,45,0.2)" }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--brand)" }} />
                      {GAP_LABELS[a.gap_type] ?? a.gap_type.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs shrink-0 tabular-nums" style={{ color: "var(--text-tertiary)" }}>
                      {new Date(a.submitted_at).toLocaleDateString()}
                    </span>
                  </div>
                  {a.question && (
                    <p className="text-xs italic mb-2 leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
                      &ldquo;{a.question}&rdquo;
                    </p>
                  )}
                  <p className="text-sm font-medium leading-relaxed" style={{ color: "var(--text-primary)" }}>{a.answer}</p>
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === "log" && (
          <ChangeLogger propertyId={data.property_id} onLogged={onRefresh} />
        )}
      </div>
    </div>
  );
}
