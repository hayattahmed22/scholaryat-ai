"use client";

export function EmptyState() {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div aria-hidden="true" className="relative h-32 w-40">
        <div className="morph-blob absolute inset-2 bg-marigold-soft" />
        <div className="absolute top-5 left-7 h-24 w-20 -rotate-6 rounded-md border border-rule bg-sheet shadow-sm">
          <div className="mx-3 mt-4 h-1.5 rounded bg-rule" />
          <div className="mx-3 mt-2 h-1.5 w-10 rounded bg-rule" />
          <div className="mx-3 mt-2 h-1.5 rounded bg-rule" />
        </div>
        <div className="absolute top-3 left-16 h-24 w-20 rotate-6 rounded-md border border-rule bg-sheet shadow-sm">
          <p className="mt-3 text-center font-mono text-[9px] text-ink-3">GPA ___</p>
          <p className="mt-1 text-center font-mono text-[9px] text-ink-3">MAJOR ___</p>
          <div className="mx-3 mt-3 h-1.5 rounded bg-rule" />
        </div>
      </div>
      <h3 className="mt-6 font-display text-2xl font-medium text-ink">Nothing matched yet</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-3">
        Add your resume and transcript, then press{" "}
        <span className="font-medium text-ink">Find my scholarships</span>. Your GPA, major, and
        ranked matches show up here.
      </p>
    </div>
  );
}
