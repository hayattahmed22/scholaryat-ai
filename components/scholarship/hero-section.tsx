"use client";

import { ScoreDial } from "@/components/scholarship/score-dial";

const STEPS = [
  { n: "01", title: "Add your resume", body: "PDF, Word, or pasted text." },
  { n: "02", title: "Add your transcript", body: "We read your GPA and major from it." },
  { n: "03", title: "Get ranked matches", body: "Open deadlines only, with a reason for each." },
];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-rule">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 pt-14 pb-12 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pt-20 lg:pb-16">
        <div className="rise">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-3">
            Scholarship matching for students
          </p>

          <h1 className="mt-5 font-display text-5xl leading-[1.02] font-medium tracking-tight text-ink sm:text-6xl lg:text-7xl">
            Scholarships that{" "}
            <span className="relative inline-block whitespace-nowrap">
              actually fit
              <svg
                aria-hidden="true"
                viewBox="0 0 300 24"
                preserveAspectRatio="none"
                className="absolute -bottom-2 left-0 h-3 w-full text-marigold"
              >
                <path
                  d="M3 16 C 60 4, 110 22, 160 12 S 260 6, 297 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="draw"
                  style={{ strokeDasharray: 320, strokeDashoffset: 320 }}
                />
              </svg>
            </span>{" "}
            you.
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-2">
            Upload your resume and transcript. Scholyat reads your GPA and major, checks
            each scholarship&apos;s eligibility rules, and tells you why you qualify, with
            deadlines you can drop straight into your calendar.
          </p>

          <ol className="mt-10 grid gap-px overflow-hidden rounded-xl border border-rule bg-rule sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.n} className="rise bg-sheet p-4" style={{ ["--i" as string]: i + 2 }}>
                <span className="font-mono text-xs text-marigold-deep">{step.n}</span>
                <p className="mt-1 font-medium text-ink">{step.title}</p>
                <p className="mt-0.5 text-sm text-ink-3">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <HeroIllustration />
      </div>
    </section>
  );
}

/** Morphing shapes behind two "paper" cards showing what a result looks like. */
function HeroIllustration() {
  return (
    <div aria-hidden="true" className="relative mx-auto hidden h-[380px] w-full max-w-[420px] lg:block">
      <div className="morph-blob absolute top-6 right-4 h-64 w-64 bg-marigold/80" />
      <div className="morph-blob-slow absolute bottom-4 left-0 h-56 w-56 border-2 border-cobalt/70" />
      <div className="morph-blob-slow absolute top-24 left-16 h-24 w-24 bg-cobalt/15" />

      {/* Profile card */}
      <div
        className="rise absolute top-10 left-6 w-60 rotate-[-4deg] rounded-xl border border-rule bg-sheet p-4 shadow-[0_18px_40px_-24px_rgba(29,27,22,0.45)]"
        style={{ ["--i" as string]: 3 }}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-3">Read from documents</p>
        <div className="mt-3 flex gap-2">
          <span className="rounded-md border border-ink/80 px-2 py-1 font-mono text-xs text-ink">GPA 3.8</span>
          <span className="rounded-md border border-ink/80 px-2 py-1 font-mono text-xs text-ink">Biology</span>
        </div>
      </div>

      {/* Match card */}
      <div
        className="rise absolute right-0 bottom-10 w-72 rotate-[3deg] rounded-xl border border-rule bg-sheet p-5 shadow-[0_24px_50px_-28px_rgba(29,27,22,0.55)]"
        style={{ ["--i" as string]: 5 }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-display text-lg leading-tight text-ink">Pre-Med Leaders Award</p>
          <ScoreDial score={92} size={44} />
        </div>
        <p className="mt-2 text-sm leading-snug text-ink-2">
          Biology major with a 3.8 GPA and hospital volunteering matches every requirement.
        </p>
        <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-ink-3">
          <span>$5,000</span>
          <span>Due Mar 15</span>
        </div>
        <p className="mt-3 border-t border-dashed border-rule pt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-3">
          Example result
        </p>
      </div>
    </div>
  );
}
