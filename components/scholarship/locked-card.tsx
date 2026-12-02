"use client";

import { Lock } from "lucide-react";

interface LockedCardProps {
  lockedCount: number;
  onUpgrade: () => void;
}

export function LockedCard({ lockedCount, onUpgrade }: LockedCardProps) {
  return (
    <div className="rise relative overflow-hidden rounded-xl border border-dashed border-ink/25 bg-paper p-6">
      <div aria-hidden="true" className="morph-blob absolute -top-10 -right-10 h-32 w-32 bg-marigold-soft" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink-3">
            <Lock className="h-3.5 w-3.5" /> {lockedCount} more {lockedCount === 1 ? "match" : "matches"}
          </p>
          <p className="mt-1 font-display text-xl text-ink">See every scholarship you qualify for</p>
          <p className="mt-1 text-sm text-ink-3">Pro shows up to 15 matches. Premium shows 30 or more.</p>
        </div>
        <button
          type="button"
          onClick={onUpgrade}
          className="shrink-0 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-sheet transition-colors hover:bg-ink-2"
        >
          Unlock all matches
        </button>
      </div>
    </div>
  );
}
