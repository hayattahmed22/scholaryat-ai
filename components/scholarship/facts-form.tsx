"use client";

import { cn } from "@/lib/utils";
import type { FactErrors } from "@/lib/profile-validation";

interface FactsFormProps {
  /** Which values the documents didn't state clearly (required). Null while editing. */
  needs: { gpa: boolean; major: boolean } | null;
  gpa: string;
  major: string;
  errors: FactErrors;
  loading: boolean;
  onGpaChange: (value: string) => void;
  onMajorChange: (value: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  /** Current values from the documents, shown as hints while editing. */
  current?: { gpa?: string; major?: string };
}

/** Asks the student for GPA and/or major when their documents don't state them clearly. */
export function FactsForm({
  needs,
  gpa,
  major,
  errors,
  loading,
  onGpaChange,
  onMajorChange,
  onSubmit,
  onCancel,
  current,
}: FactsFormProps) {
  const missing = needs ? [needs.gpa && "GPA", needs.major && "major"].filter(Boolean) : [];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={cn(
        "rise rounded-xl border-2 p-5",
        needs ? "nudge border-brick/60 bg-brick-soft/30" : "border-ink/15 bg-paper/70"
      )}
      aria-labelledby="facts-heading"
    >
      <h3 id="facts-heading" className="font-display text-xl font-medium text-ink">
        {needs ? "We need your GPA and major to find scholarships" : "Correct your GPA or major"}
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-ink-2">
        {needs
          ? `Most scholarships have GPA and major requirements. We couldn't find your ${missing.join(
              " or "
            )} clearly in your resume or transcript, so please enter it below.`
          : "Leave a box empty to keep what we read from your documents. Anything you enter replaces it."}
      </p>

      {/* When asking for missing values, show only those; when editing, show both. */}
      <div className={cn("mt-4 grid gap-4", (!needs || (needs.gpa && needs.major)) && "sm:grid-cols-[9rem_1fr]")}>
        {(!needs || needs.gpa) && (
          <Field
            id="gpa-input"
            label="GPA"
            required={!!needs?.gpa}
            value={gpa}
            placeholder={current?.gpa ? `${current.gpa} (from documents)` : "3.6 or 3.6/4.0"}
            inputMode="decimal"
            error={errors.gpa}
            onChange={onGpaChange}
          />
        )}
        {(!needs || needs.major) && (
          <Field
            id="major-input"
            label="Major"
            required={!!needs?.major}
            value={major}
            placeholder={current?.major ? `${current.major} (from documents)` : "Information Technology"}
            error={errors.major}
            onChange={onMajorChange}
          />
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-sheet transition-colors hover:bg-ink-2 disabled:opacity-60"
        >
          {loading ? "Searching…" : "Find my scholarships"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-sm text-ink-3 hover:text-ink">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  required,
  value,
  placeholder,
  inputMode,
  error,
  onChange,
}: {
  id: string;
  label: string;
  required: boolean;
  value: string;
  placeholder: string;
  inputMode?: "decimal";
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">
        {label} {required && <span className="text-brick">*</span>}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          "mt-1.5 w-full rounded-lg border bg-sheet px-3 py-2.5 text-ink outline-none transition-colors placeholder:text-ink-3/70 focus:border-ink",
          error ? "border-brick" : "border-rule"
        )}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-brick">
          {error}
        </p>
      )}
    </div>
  );
}
