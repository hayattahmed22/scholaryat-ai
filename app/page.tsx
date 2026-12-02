"use client";

import { useEffect, useRef, useState } from "react";
import { HeroSection } from "@/components/scholarship/hero-section";
import { FileDropzone } from "@/components/scholarship/file-dropzone";
import { MatchCard } from "@/components/scholarship/match-card";
import { EmptyState } from "@/components/scholarship/empty-state";
import {
  PricingSection,
  getPlanLimit,
  type PlanType,
} from "@/components/scholarship/pricing-section";
import { LockedCard } from "@/components/scholarship/locked-card";
import {
  ProfileSummary,
  formatGpa,
  type StudentProfile,
} from "@/components/scholarship/profile-summary";
import { FactsForm } from "@/components/scholarship/facts-form";
import { SearchButton } from "@/components/scholarship/search-button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  GPA_ERROR,
  MAJOR_ERROR,
  hasProfileErrors,
  isValidGpaInput,
  isValidMajorInput,
  validateProfile,
  type FactErrors,
  type ProfileErrors,
} from "@/lib/profile-validation";

interface ScholarshipMatch {
  title: string;
  amount?: string | null;
  deadline?: string | null;
  reason: string;
  link?: string | null;
  calendar_link?: string;
  match_score?: number | null;
}

type Needs = { gpa: boolean; major: boolean };

export default function ScholarshipMatcher() {
  const [resume, setResume] = useState("");
  const [transcript, setTranscript] = useState("");
  const [, setResumeFile] = useState<File | null>(null);
  const [, setTranscriptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState<ScholarshipMatch[]>([]);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ProfileErrors>({});

  // GPA and major: read from the documents, or typed in when they're unclear.
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [needs, setNeeds] = useState<Needs | null>(null);
  const [showFacts, setShowFacts] = useState(false);
  const [gpaInput, setGpaInput] = useState("");
  const [majorInput, setMajorInput] = useState("");
  const [factErrors, setFactErrors] = useState<FactErrors>({});

  const [currentPlan, setCurrentPlan] = useState<PlanType>("free");
  const [showPricing, setShowPricing] = useState(false);
  const pricingRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  // The pricing section renders above the results, so bring it into view when opened.
  useEffect(() => {
    if (showPricing) {
      pricingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [showPricing]);

  function openPricing() {
    if (showPricing) {
      pricingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      setShowPricing(true);
    }
  }

  const planLimit = getPlanLimit(currentPlan);
  const visibleMatches = matches.slice(0, planLimit);
  const lockedCount = Math.max(0, matches.length - planLimit);

  function updateResume(text: string) {
    setResume(text);
    if (fieldErrors.resume) setFieldErrors((e) => ({ ...e, resume: undefined }));
  }

  function updateTranscript(text: string) {
    setTranscript(text);
    if (fieldErrors.transcript) setFieldErrors((e) => ({ ...e, transcript: undefined }));
  }

  function openFactsEditor() {
    setGpaInput(profile?.gpa != null && profile.gpaSource === "student" ? formatGpa(profile.gpa) : "");
    setMajorInput(profile?.majorSource === "student" ? (profile.major ?? "") : "");
    setFactErrors({});
    setNeeds(null);
    setShowFacts(true);
  }

  function checkFactInputs(): FactErrors {
    const errors: FactErrors = {};
    const gpa = gpaInput.trim();
    const major = majorInput.trim();
    if (needs?.gpa && !gpa) errors.gpa = GPA_ERROR;
    else if (gpa && !isValidGpaInput(gpa)) errors.gpa = GPA_ERROR;
    if (needs?.major && !major) errors.major = MAJOR_ERROR;
    else if (major && !isValidMajorInput(major)) errors.major = MAJOR_ERROR;
    return errors;
  }

  async function findScholarships() {
    setError("");

    // Both documents are required; check before calling the API.
    const docErrors = validateProfile(resume, transcript);
    setFieldErrors(docErrors);
    if (hasProfileErrors(docErrors)) {
      setError("Please check your resume and transcript.");
      return;
    }

    const inputErrors = showFacts ? checkFactInputs() : {};
    setFactErrors(inputErrors);
    if (inputErrors.gpa || inputErrors.major) {
      setError("Please check your GPA and major.");
      return;
    }

    setLoading(true);
    setMatches([]);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const response = await fetch("/api/find-scholarships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume,
          transcript,
          gpa: showFacts ? gpaInput.trim() || undefined : undefined,
          major: showFacts ? majorInput.trim() || undefined : undefined,
        }),
      });

      const data = await response.json().catch(() => null);

      if (response.status === 422 && data?.needs) {
        // GPA or major couldn't be read: show what we found and ask for the rest.
        setProfile(data.profile ?? null);
        setNeeds(data.needs);
        setFactErrors(data.factErrors ?? {});
        // Only the missing values are asked for; values found in the documents aren't resent.
        if (!data.needs.gpa) setGpaInput("");
        if (!data.needs.major) setMajorInput("");
        setShowFacts(true);
        setError(data.error);
        return;
      }

      if (!response.ok) {
        if (data?.fieldErrors) setFieldErrors(data.fieldErrors);
        if (data?.factErrors) setFactErrors(data.factErrors);
        throw new Error(data?.error || "Something went wrong. Please try again.");
      }

      if (!data || !Array.isArray(data.matches)) {
        throw new Error("Received an unexpected response. Please try again.");
      }

      setProfile(data.profile ?? null);
      setNeeds(null);
      setShowFacts(false);
      setMatches(data.matches);
      if (data.matches.length === 0) {
        setError("No open scholarships fit this profile yet. Try adding more detail.");
      }
    } catch (err) {
      const message =
        err instanceof TypeError
          ? "Network error. Check your connection and try again."
          : err instanceof Error
            ? err.message
            : "Something went wrong. Please try again.";
      setError(message);
      console.error("Scholarship matcher error:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <nav className="sticky top-0 z-50 border-b border-rule bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="#" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="" className="h-9 w-9 object-contain" />
            <span className="font-display text-xl font-semibold tracking-tight text-ink">
              Scholyat
              <span className="ml-1 align-top font-mono text-[10px] font-medium tracking-wider text-ink-3">AI</span>
            </span>
          </a>

          <div className="flex items-center gap-2 sm:gap-4">
            <a href="#match" className="hidden text-sm text-ink-2 hover:text-ink sm:block">
              Find matches
            </a>
            <button
              type="button"
              onClick={() => setShowPricing(!showPricing)}
              className="text-sm text-ink-2 hover:text-ink"
            >
              Pricing
            </button>
            <span className="rounded-full border border-rule bg-sheet px-3 py-1 font-mono text-[11px] text-ink-2">
              Plan: <span className="font-medium text-ink capitalize">{currentPlan}</span>
            </span>
          </div>
        </div>
      </nav>

      <HeroSection />

      {showPricing && (
        <div ref={pricingRef} className="scroll-mt-16">
          <PricingSection
            currentPlan={currentPlan}
            onSelectPlan={(plan) => {
              setCurrentPlan(plan);
              setShowPricing(false);
            }}
          />
        </div>
      )}

      <main id="match" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-14 sm:px-8 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-start">
          {/* Documents */}
          <section aria-labelledby="docs-heading" className="rounded-2xl border border-rule bg-sheet p-6 sm:p-8">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-3">Your documents</p>
            <h2 id="docs-heading" className="mt-2 font-display text-3xl font-medium tracking-tight text-ink">
              Tell us about you
            </h2>
            <p className="mt-2 text-sm text-ink-3">
              Both are required. Upload a file or paste the text, then check it looks right.
            </p>

            <div className="mt-8 space-y-8">
              <DocumentField
                number="01"
                id="resume-text"
                label="Resume"
                error={fieldErrors.resume}
              >
                <FileDropzone
                  label="Drop your resume here"
                  description="PDF, DOCX, or TXT · up to 4 MB"
                  onFileContent={updateResume}
                  onFileUpload={setResumeFile}
                  hasContent={!!resume.trim()}
                />
                <Textarea
                  id="resume-text"
                  value={resume}
                  onChange={(e) => updateResume(e.target.value)}
                  placeholder="Or paste your resume text here…"
                  aria-invalid={!!fieldErrors.resume}
                  aria-describedby={fieldErrors.resume ? "resume-text-error" : undefined}
                  className={cn(
                    "min-h-[120px] resize-y rounded-xl border-rule bg-paper/40 text-sm leading-relaxed focus-visible:border-ink focus-visible:ring-0",
                    fieldErrors.resume && "border-brick"
                  )}
                />
              </DocumentField>

              <DocumentField
                number="02"
                id="transcript-text"
                label="Transcript"
                error={fieldErrors.transcript}
              >
                <FileDropzone
                  label="Drop your transcript here"
                  description="PDF, DOCX, or TXT · up to 4 MB"
                  onFileContent={updateTranscript}
                  onFileUpload={setTranscriptFile}
                  hasContent={!!transcript.trim()}
                />
                <Textarea
                  id="transcript-text"
                  value={transcript}
                  onChange={(e) => updateTranscript(e.target.value)}
                  placeholder="Or paste your transcript text here…"
                  aria-invalid={!!fieldErrors.transcript}
                  aria-describedby={fieldErrors.transcript ? "transcript-text-error" : undefined}
                  className={cn(
                    "min-h-[120px] resize-y rounded-xl border-rule bg-paper/40 text-sm leading-relaxed focus-visible:border-ink focus-visible:ring-0",
                    fieldErrors.transcript && "border-brick"
                  )}
                />
              </DocumentField>
            </div>

            <div className="mt-9">
              <SearchButton loading={loading} onClick={findScholarships} />
              {error && (
                <p role="alert" className="rise mt-4 rounded-lg border border-brick/40 bg-brick-soft/40 px-4 py-3 text-sm text-brick">
                  {error}
                </p>
              )}
            </div>
          </section>

          {/* Results */}
          <section
            ref={resultsRef}
            aria-labelledby="matches-heading"
            className="scroll-mt-24 rounded-2xl border border-rule bg-sheet/70 p-6 sm:p-8"
          >
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-3">Results</p>
                <h2 id="matches-heading" className="mt-2 font-display text-3xl font-medium tracking-tight text-ink">
                  Your matches
                </h2>
              </div>
              {matches.length > 0 && (
                <p className="font-mono text-xs text-ink-3">
                  <span className="text-ink">{visibleMatches.length}</span> of {matches.length} shown
                </p>
              )}
            </div>

            <div className="mt-6 space-y-4">
              {profile && !loading && (
                <ProfileSummary profile={profile} onEdit={!showFacts ? openFactsEditor : undefined} />
              )}

              {showFacts && !loading && (
                <FactsForm
                  needs={needs}
                  gpa={gpaInput}
                  major={majorInput}
                  errors={factErrors}
                  loading={loading}
                  onGpaChange={(v) => {
                    setGpaInput(v);
                    if (factErrors.gpa) setFactErrors((e) => ({ ...e, gpa: undefined }));
                  }}
                  onMajorChange={(v) => {
                    setMajorInput(v);
                    if (factErrors.major) setFactErrors((e) => ({ ...e, major: undefined }));
                  }}
                  onSubmit={findScholarships}
                  onCancel={needs ? undefined : () => setShowFacts(false)}
                  current={{
                    gpa: profile?.gpa != null && profile.gpaSource === "documents" ? formatGpa(profile.gpa) : undefined,
                    major: profile?.majorSource === "documents" ? (profile.major ?? undefined) : undefined,
                  }}
                />
              )}

              {loading ? (
                <LoadingCards />
              ) : visibleMatches.length > 0 ? (
                <>
                  {visibleMatches.map((match, index) => (
                    <MatchCard
                      key={`${match.title}-${index}`}
                      rank={index}
                      title={match.title}
                      amount={match.amount || undefined}
                      deadline={match.deadline || undefined}
                      reason={match.reason}
                      link={match.link || undefined}
                      calendar_link={match.calendar_link}
                      canAccessCalendar={currentPlan !== "free"}
                      onUpgradeClick={openPricing}
                      score={match.match_score ?? undefined}
                    />
                  ))}
                  {lockedCount > 0 && <LockedCard lockedCount={lockedCount} onUpgrade={openPricing} />}
                </>
              ) : (
                !showFacts && <EmptyState />
              )}
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            <span className="font-display text-base text-ink">Scholyat</span> · Helping students find
            scholarships they actually qualify for.
          </p>
          <p className="font-mono text-xs">
            Built by{" "}
            <a
              href="https://github.com/hayattahmed22/scholaryat-ai"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink underline decoration-marigold decoration-2 underline-offset-4 hover:decoration-ink"
            >
              Hayat Ahmed
            </a>{" "}
            · © 2026
          </p>
        </div>
      </footer>
    </div>
  );
}

function DocumentField({
  number,
  id,
  label,
  error,
  children,
}: {
  number: string;
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-3 flex items-baseline gap-3">
        <span className="font-mono text-xs text-marigold-deep">{number}</span>
        <label htmlFor={id} className="font-medium text-ink">
          {label} <span className="text-brick">*</span>
        </label>
      </div>
      <div className="space-y-3">{children}</div>
      {error && (
        <p id={`${id}-error`} className="rise mt-2 text-sm text-brick">
          {error}
        </p>
      )}
    </div>
  );
}

function LoadingCards() {
  return (
    <div className="space-y-4" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rise relative overflow-hidden rounded-xl border border-rule bg-sheet p-5"
          style={{ ["--i" as string]: i }}
        >
          <div className="flex items-start gap-4">
            <div className="flex-1 space-y-2.5">
              <div className="h-2.5 w-12 rounded bg-paper-deep" />
              <div className="h-5 w-3/4 rounded bg-paper-deep" />
              <div className="h-3 w-1/2 rounded bg-paper-deep" />
            </div>
            <div className="morph-blob h-11 w-11 bg-marigold-soft" />
          </div>
          <span className="sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-sheet/70 to-transparent" />
        </div>
      ))}
    </div>
  );
}
