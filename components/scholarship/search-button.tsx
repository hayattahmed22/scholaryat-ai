"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  "Reading your documents",
  "Finding your GPA and major",
  "Checking each scholarship's rules",
  "Ranking your matches",
];

/** The main button; while searching it morphs into a progress bar that narrates each step. */
export function SearchButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!loading) {
      setStep(0);
      return;
    }
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1800);
    return () => clearInterval(id);
  }, [loading]);

  const lastStep = step === STEPS.length - 1;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-busy={loading}
      className={cn(
        "group relative flex h-14 w-full items-center justify-center overflow-hidden text-base font-medium transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
        loading
          ? "cursor-progress rounded-xl border border-rule bg-paper-deep text-ink"
          : "rounded-full bg-ink text-sheet shadow-[0_14px_30px_-18px_rgba(29,27,22,0.8)] hover:bg-ink-2"
      )}
    >
      {loading && (
        <>
          <span className="sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-marigold-soft/80" />
          <span
            className="absolute bottom-0 left-0 h-[3px] bg-marigold transition-[width] duration-700 ease-out"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </>
      )}

      <span aria-live="polite" className="relative">
        {loading ? (
          <span key={step} className={cn("block", lastStep ? "rise" : "text-swap")}>
            {STEPS[step]}…
          </span>
        ) : (
          <span className="flex items-center gap-2">
            Find my scholarships
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </span>
        )}
      </span>
    </button>
  );
}
