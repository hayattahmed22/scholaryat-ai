import { NextResponse } from "next/server";
import {
  matchScholarships,
  MatchingConfigError,
  MatchingServiceError,
} from "@/lib/scholarship-matching";
import {
  hasProfileErrors,
  validateFactInputs,
  validateProfile,
  type FactErrors,
} from "@/lib/profile-validation";

export const runtime = "nodejs";
export const maxDuration = 60;

// Best-effort per-IP limit so the public endpoint can't burn through AI quota.
// It's in memory, so each server instance keeps its own count.
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }
  const entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

const asString = (value: unknown) =>
  typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const { resume, transcript, gpa, major } = body ?? {};

  // Validate before rate limiting, so fixing a form mistake never uses up searches.
  const fieldErrors = validateProfile(resume, transcript);
  if (hasProfileErrors(fieldErrors)) {
    return NextResponse.json(
      { error: "Please check your resume and transcript below.", fieldErrors },
      { status: 400 }
    );
  }
  const factErrors = validateFactInputs(gpa, major);
  if (factErrors.gpa || factErrors.major) {
    return NextResponse.json(
      { error: "Please check your GPA and major.", factErrors },
      { status: 400 }
    );
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many searches. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  try {
    const result = await matchScholarships({
      resume: asString(resume),
      transcript: asString(transcript),
      gpa: asString(gpa) || undefined,
      major: asString(major) || undefined,
    });

    // GPA and major drive eligibility, so both are required to match.
    if (result.missing.gpa || result.missing.major) {
      const missingErrors: FactErrors = {};
      if (result.missing.gpa) {
        missingErrors.gpa = "We couldn't find a clear GPA in your resume or transcript. Please enter it.";
      }
      if (result.missing.major) {
        missingErrors.major = "We couldn't find a clear major in your resume or transcript. Please enter it.";
      }
      return NextResponse.json(
        {
          error: "We need your GPA and major to find scholarships.",
          needs: result.missing,
          profile: result.profile,
          factErrors: missingErrors,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ profile: result.profile, matches: result.matches });
  } catch (err) {
    if (err instanceof MatchingConfigError) {
      console.error("Scholarship matching is not configured:", err.message);
      return NextResponse.json(
        { error: "Scholarship matching isn't set up yet. Please try again later." },
        { status: 503 }
      );
    }
    if (err instanceof MatchingServiceError) {
      console.error("Scholarship matching failed:", err.message);
      return NextResponse.json({ error: err.userMessage }, { status: 502 });
    }
    console.error("Unexpected matching error:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
