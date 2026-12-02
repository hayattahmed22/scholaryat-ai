"use client";

import { ArrowUpRight, CalendarPlus, Lock } from "lucide-react";
import { ScoreDial } from "@/components/scholarship/score-dial";

interface MatchCardProps {
  title: string;
  amount?: string;
  deadline?: string;
  reason: string;
  link?: string;
  calendar_link?: string;
  score?: number;
  rank?: number;
  canAccessCalendar?: boolean;
  onUpgradeClick?: () => void;
}

function formatDeadline(deadline: string): string {
  const time = Date.parse(deadline);
  if (Number.isNaN(time)) return deadline;
  return new Date(time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function MatchCard({
  title,
  amount,
  deadline,
  reason,
  link,
  calendar_link,
  score,
  rank,
  canAccessCalendar = true,
  onUpgradeClick,
}: MatchCardProps) {
  return (
    <article
      className="rise group relative rounded-xl border border-rule bg-sheet p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_18px_40px_-28px_rgba(29,27,22,0.55)]"
      style={{ ["--i" as string]: rank ?? 0 }}
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          {typeof rank === "number" && (
            <p className="font-mono text-[11px] text-ink-3">No. {String(rank + 1).padStart(2, "0")}</p>
          )}
          <h3 className="mt-0.5 font-display text-xl leading-snug font-medium text-ink text-balance">
            {title}
          </h3>
        </div>
        {typeof score === "number" && <ScoreDial score={score} />}
      </div>

      {(amount || deadline) && (
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs">
          {amount && (
            <div className="flex gap-1.5">
              <dt className="text-ink-3">Award</dt>
              <dd className="text-ink">{amount}</dd>
            </div>
          )}
          {deadline && (
            <div className="flex gap-1.5">
              <dt className="text-ink-3">Due</dt>
              <dd className="text-ink">{formatDeadline(deadline)}</dd>
            </div>
          )}
        </dl>
      )}

      {reason && (
        <p className="mt-3 border-l-2 border-marigold pl-3 text-sm leading-relaxed text-ink-2">{reason}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-ink px-4 py-2 text-sm font-medium text-sheet transition-colors hover:bg-ink-2"
          >
            View scholarship
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        )}

        {calendar_link && canAccessCalendar ? (
          <a
            href={calendar_link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-rule px-4 py-2 text-sm text-ink transition-colors hover:border-ink"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Add deadline to calendar
          </a>
        ) : calendar_link && !canAccessCalendar ? (
          <button
            type="button"
            onClick={onUpgradeClick}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-rule px-4 py-2 text-sm text-ink-3 transition-colors hover:border-marigold-deep hover:text-marigold-deep"
          >
            <Lock className="h-3.5 w-3.5" />
            Calendar unlocks with Pro
          </button>
        ) : null}
      </div>
    </article>
  );
}
