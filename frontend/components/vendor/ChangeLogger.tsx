"use client";

import { useState } from "react";
import { api } from "@/lib/api";

interface Props {
  propertyId: string;
  onLogged: () => void;
}

const CHANGE_TYPES = [
  {
    value: "amenity",
    label: "Amenity",
    description: "Added or changed a facility",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z" />
      </svg>
    ),
  },
  {
    value: "policy",
    label: "Policy",
    description: "Updated a rule or requirement",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
      </svg>
    ),
  },
  {
    value: "renovation",
    label: "Renovation",
    description: "Completed construction or refurb",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
      </svg>
    ),
  },
  {
    value: "other",
    label: "Other",
    description: "Any other change",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0zM12.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0zM18.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
      </svg>
    ),
  },
];

export default function ChangeLogger({ propertyId, onLogged }: Props) {
  const [changeType, setChangeType] = useState("amenity");
  const [description, setDescription] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setSubmitting(true);
    try {
      await api.logVendorChange(propertyId, changeType, description, effectiveDate);
      setSuccess(true);
      setDescription("");
      onLogged();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      {/* Header */}
      <div
        className="px-6 py-4 border-b"
        style={{ background: "var(--surface-muted)", borderColor: "var(--border-light)" }}
      >
        <h2 className="font-display font-semibold text-[15px]" style={{ color: "var(--text-primary)" }}>
          Log a Property Change
        </h2>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Guests who check in after the effective date will be asked about this change.
        </p>
      </div>

      <div className="p-6">
        {success && (
          <div
            className="flex items-start gap-3 rounded-xl px-4 py-3 mb-5 border"
            style={{ background: "var(--success-bg)", borderColor: "var(--success-border)" }}
          >
            <svg className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--success)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            <div>
              <p className="text-sm font-semibold" style={{ color: "var(--success)" }}>Change logged successfully</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--success)" }}>Future guests will be asked about this update.</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Change type */}
          <div>
            <label className="block text-sm font-semibold mb-2.5" style={{ color: "var(--text-primary)" }}>
              Change Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CHANGE_TYPES.map((type) => {
                const selected = changeType === type.value;
                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => setChangeType(type.value)}
                    className="flex items-start gap-2.5 p-3.5 rounded-xl border-2 text-left transition-all duration-150 cursor-pointer"
                    style={{
                      borderColor: selected ? "var(--brand)" : "var(--border)",
                      background: selected ? "var(--brand-light)" : "var(--surface)",
                    }}
                  >
                    <span
                      className="shrink-0 mt-0.5"
                      style={{ color: selected ? "var(--brand)" : "var(--text-tertiary)" }}
                    >
                      {type.icon}
                    </span>
                    <span>
                      <span
                        className="text-sm font-semibold block"
                        style={{ color: selected ? "var(--brand)" : "var(--text-primary)" }}
                      >
                        {type.label}
                      </span>
                      <span className="text-xs" style={{ color: "var(--text-tertiary)" }}>
                        {type.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                Description
              </label>
              <span className="text-xs tabular-nums" style={{ color: "var(--text-tertiary)" }}>
                {description.length} chars
              </span>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. New rooftop pool opened on the 5th floor"
              className="w-full rounded-xl border px-4 py-3 text-sm placeholder-[var(--text-tertiary)] focus:outline-none resize-none leading-relaxed transition-all"
              style={{
                borderColor: "var(--border)",
                color: "var(--text-primary)",
                background: "var(--surface)",
                boxShadow: "none",
              }}
              rows={3}
              required
              onFocus={e => { e.target.style.borderColor = "var(--brand)"; e.target.style.boxShadow = "0 0 0 3px rgba(196,98,45,0.1)"; }}
              onBlur={e => { e.target.style.borderColor = "var(--border)"; e.target.style.boxShadow = "none"; }}
            />
          </div>

          {/* Effective date */}
          <div>
            <label className="block text-sm font-semibold mb-1.5" style={{ color: "var(--text-primary)" }}>
              Effective Date
            </label>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full rounded-xl border px-4 py-3 text-sm focus:outline-none transition-all"
              style={{
                borderColor: "var(--border)",
                color: "var(--text-primary)",
                background: "var(--surface)",
              }}
              required
              onFocus={e => { e.target.style.borderColor = "var(--brand)"; e.target.style.boxShadow = "0 0 0 3px rgba(196,98,45,0.1)"; }}
              onBlur={e => { e.target.style.borderColor = "var(--border)"; e.target.style.boxShadow = ""; }}
            />
            <p className="text-xs mt-1.5" style={{ color: "var(--text-tertiary)" }}>
              Guests who stayed before this date won&apos;t be asked about this change.
            </p>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={!description.trim() || submitting}
            className="w-full font-semibold py-3 rounded-xl transition-all duration-200 text-sm flex items-center justify-center gap-2"
            style={{
              background: !description.trim() || submitting ? "var(--surface-muted)" : "var(--dark)",
              color: !description.trim() || submitting ? "var(--text-tertiary)" : "var(--dark-text)",
              cursor: !description.trim() || submitting ? "not-allowed" : "pointer",
            }}
          >
            {submitting ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" />
                </svg>
                Saving…
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                Log Change
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
