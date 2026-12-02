"use client";

import { cn } from "@/lib/utils";

export interface StudentProfile {
  gpa: number | null;
  gpaScale: number | null;
  major: string | null;
  gpaSource: "documents" | "student" | null;
  majorSource: "documents" | "student" | null;
}

export function formatGpa(gpa: number): string {
  return Number.isInteger(gpa) ? gpa.toFixed(1) : String(gpa);
}

const SOURCE_LABEL = {
  documents: "from your documents",
  student: "entered by you",
} as const;

/** GPA and major "stamps" shown at the top of the results. */
export function ProfileSummary({
  profile,
  onEdit,
}: {
  profile: StudentProfile;
  onEdit?: () => void;
}) {
  return (
    <section aria-label="Your GPA and major" className="rounded-xl border border-rule bg-paper/70 p-4">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-3">Matching on</p>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3 underline decoration-dotted underline-offset-4 hover:text-ink"
          >
            Edit
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-3">
        <Stamp
          label="GPA"
          value={profile.gpa !== null ? formatGpa(profile.gpa) : null}
          suffix={profile.gpa !== null && profile.gpaScale ? `/ ${formatGpa(profile.gpaScale)}` : undefined}
          source={profile.gpaSource}
          tilt="-2.5deg"
          index={0}
        />
        <Stamp
          label="Major"
          value={profile.major}
          source={profile.majorSource}
          tilt="1.5deg"
          index={1}
        />
      </div>
    </section>
  );
}

function Stamp({
  label,
  value,
  suffix,
  source,
  tilt,
  index,
}: {
  label: string;
  value: string | null;
  suffix?: string;
  source: "documents" | "student" | null;
  tilt: string;
  index: number;
}) {
  const missing = value === null;
  return (
    <div
      className={cn(
        "stamp min-w-[8.5rem] max-w-full rounded-lg border-2 px-4 py-2.5",
        missing ? "border-dashed border-brick/70 bg-brick-soft/40" : "border-ink bg-sheet"
      )}
      style={{ ["--tilt" as string]: tilt, ["--i" as string]: index }}
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-3">{label}</p>
      <p className={cn("font-display text-2xl leading-tight font-medium", missing ? "text-brick" : "text-ink")}>
        {missing ? "Needed" : value}
        {suffix && <span className="ml-1 font-mono text-sm text-ink-3">{suffix}</span>}
      </p>
      <p className="mt-0.5 font-mono text-[10px] text-ink-3">
        {missing ? "not found in your documents" : source ? SOURCE_LABEL[source] : ""}
      </p>
    </div>
  );
}
