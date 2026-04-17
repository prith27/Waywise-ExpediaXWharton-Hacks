"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, VendorDashboard } from "@/lib/api";
import GapDashboard from "@/components/vendor/GapDashboard";

function ArrowLeftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
    </svg>
  );
}

export default function VendorDashboardPage() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const [data, setData] = useState<VendorDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!propertyId) return;

    let cancelled = false;

    api.getVendorDashboard(propertyId)
      .then((result) => {
        if (cancelled) return;
        setData(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setData(null);
        setError(err instanceof Error ? err.message : "Could not load the vendor dashboard.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [propertyId, reloadToken]);

  if (loading) {
    return (
      <div className="min-h-screen" style={{ background: "var(--background)" }}>
        <div
          className="border-b px-5 py-4"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <div className="max-w-5xl mx-auto flex items-center gap-4">
            <div className="h-5 w-20 shimmer rounded-lg" />
            <div className="h-5 w-40 shimmer rounded-lg" />
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-5 py-8 space-y-5">
          <div className="h-28 shimmer rounded-2xl" />
          <div className="grid grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-32 shimmer rounded-2xl" />
            ))}
          </div>
          <div className="h-10 shimmer rounded-xl" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-36 shimmer rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "var(--background)" }}>
        <div
          className="max-w-sm w-full rounded-2xl border p-6 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--danger-border)" }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
            style={{ background: "var(--danger-bg)" }}
          >
            <svg className="w-6 h-6" style={{ color: "var(--danger)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <p className="font-display font-semibold mb-1" style={{ color: "var(--text-primary)" }}>
            Failed to load dashboard
          </p>
          <p className="text-sm mb-4" style={{ color: "var(--danger)" }}>{error}</p>
          <button
            onClick={load}
            className="text-sm font-semibold transition-colors cursor-pointer"
            style={{ color: "var(--brand)" }}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--background)" }}>
        <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>Property not found.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      {/* Sticky top nav */}
      <header
        className="sticky top-0 z-20 backdrop-blur-sm border-b"
        style={{ background: "rgba(26,23,20,0.85)", borderColor: "var(--border)" }}
      >
        <div className="max-w-5xl mx-auto px-5 py-4 flex items-center gap-3">
          <Link
            href="/vendor"
            className="inline-flex items-center gap-2 transition-colors group text-sm font-medium"
            style={{ color: "var(--text-tertiary)" }}
          >
            <ArrowLeftIcon className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span className="group-hover:text-[--text-secondary] transition-colors">All properties</span>
          </Link>
          <span style={{ color: "var(--border-strong)" }}>/</span>
          <span className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
            {data.city || "Property"}
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-8">
        <GapDashboard data={data} onRefresh={load} />
      </main>
    </div>
  );
}
