import { NextResponse } from "next/server";
import {
  matchScholarships,
  MatchingConfigError,
  MatchingServiceError,
} from "@/lib/scholarship-matching";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TEXT_LENGTH = 30_000;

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
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many searches. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  let pastedText: unknown;
  try {
    ({ pastedText } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof pastedText !== "string" || !pastedText.trim()) {
    return NextResponse.json(
      { error: "Please add your resume or transcript first." },
      { status: 400 }
    );
  }

  try {
    const matches = await matchScholarships(pastedText.trim().slice(0, MAX_TEXT_LENGTH));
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
