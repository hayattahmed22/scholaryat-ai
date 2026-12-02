import { NextResponse } from "next/server";
import {
  matchScholarships,
  MatchingConfigError,
  MatchingServiceError,
} from "@/lib/scholarship-matching";
import { hasProfileErrors, PROFILE_MAX_CHARS, validateProfile } from "@/lib/profile-validation";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TEXT_LENGTH = 2 * PROFILE_MAX_CHARS + 100; // both fields at their max, plus labels

// Best-effort per-IP limit so the public endpoint can't burn through OpenAI credits.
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

export async function POST(req: Request) {
  let resume: unknown;
  let transcript: unknown;
  try {
    ({ resume, transcript } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Validate before rate limiting, so fixing a form mistake never uses up searches.
  const fieldErrors = validateProfile(resume, transcript);
  if (hasProfileErrors(fieldErrors)) {
    return NextResponse.json(
      { error: "Please check your resume and transcript below.", fieldErrors },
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

  const profile = `Resume:\n${String(resume).trim()}\n\nTranscript:\n${String(transcript).trim()}`;

  try {
    const matches = await matchScholarships(profile.slice(0, MAX_TEXT_LENGTH));
    return NextResponse.json({ matches });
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
