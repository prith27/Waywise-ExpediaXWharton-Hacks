"use client";

interface Props {
  question: string;
  gapType: string;
}

export default function QuestionCard({ question, gapType }: Props) {
  return (
    <div
      className="rounded-2xl p-5 relative overflow-hidden"
      style={{
        background: "linear-gradient(135deg, var(--surface-raised) 0%, rgba(196,98,45,0.06) 100%)",
        border: "1px solid rgba(196,98,45,0.2)",
      }}
    >
      <div
        className="absolute top-0 left-0 w-full h-0.5"
        style={{ background: "linear-gradient(90deg, var(--brand), transparent)" }}
      />
      <p
        className="text-xs font-bold uppercase tracking-widest mb-2.5"
        style={{ color: "var(--brand)" }}
      >
        {gapType.replace(/_/g, " ")}
      </p>
      <p className="font-semibold text-[15px] leading-relaxed" style={{ color: "var(--text-primary)" }}>
        {question}
      </p>
    </div>
  );
}
