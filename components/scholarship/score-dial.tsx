"use client";

import { useEffect, useState } from "react";

/** Circular match score whose ring fills from empty to the score when it appears. */
export function ScoreDial({ score, size = 48 }: { score: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 18;
  const circumference = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(clamped));
    return () => cancelAnimationFrame(id);
  }, [clamped]);

  const tone = clamped >= 80 ? "text-moss" : clamped >= 60 ? "text-marigold-deep" : "text-ink-3";

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${clamped}% match`}
    >
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="var(--rule)" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          className={tone}
          style={{
            strokeDasharray: circumference,
            strokeDashoffset: circumference * (1 - shown / 100),
            transition: "stroke-dashoffset 1s cubic-bezier(.6,0,.2,1) .2s",
          }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-medium text-ink">
        {clamped}
      </span>
    </div>
  );
}
