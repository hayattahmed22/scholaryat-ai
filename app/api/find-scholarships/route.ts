import { NextResponse } from "next/server";

export const runtime = "nodejs";

const DEFAULT_WEBHOOK_URL = "https://hayat22.app.n8n.cloud/webhook/match-scholarships";
const MAX_TEXT_LENGTH = 30_000;
const UPSTREAM_TIMEOUT_MS = 90_000;

interface ScholarshipMatch {
  title: string;
  amount: string | null;
  deadline: string | null;
  link: string | null;
  reason: string;
  match_score: number | null;
  calendar_link?: string;
}

function asString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

// n8n can wrap its output in an array, or return `matches` as a JSON string.
function extractMatches(payload: unknown): unknown[] | null {
  let data = payload;
  if (Array.isArray(data)) {
    if (data.length === 1 && data[0] && typeof data[0] === "object" && "matches" in data[0]) {
      data = data[0];
    } else {
      return data;
    }
  }
  if (!data || typeof data !== "object") return null;

  let matches = (data as Record<string, unknown>).matches;
  if (typeof matches === "string") {
    try {
      matches = JSON.parse(matches);
    } catch {
      return null;
    }
  }
  return Array.isArray(matches) ? matches : null;
}

// All-day Google Calendar event on the deadline date, if the date is parseable.
function buildCalendarLink(title: string, deadline: string | null, link: string | null) {
  if (!deadline) return undefined;
  const time = Date.parse(deadline);
  if (Number.isNaN(time)) return undefined;

  const start = new Date(time);
  const end = new Date(time + 24 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Scholarship deadline: ${title}`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: link ? `Apply here: ${link}` : "Found with Scholaryat AI",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function normalizeMatch(raw: unknown): ScholarshipMatch | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const title = asString(m.title);
  if (!title) return null;

  const rawLink = asString(m.link);
  const link = rawLink && /^https?:\/\//i.test(rawLink) ? rawLink : null;
  const deadline = asString(m.deadline);
  const score = Number(m.match_score);

  return {
    title,
    amount: asString(m.amount),
    deadline,
    link,
    reason: asString(m.reason) ?? "",
    match_score:
      m.match_score != null && Number.isFinite(score)
        ? Math.max(0, Math.min(100, Math.round(score)))
        : null,
    calendar_link: asString(m.calendar_link) ?? buildCalendarLink(title, deadline, link),
  };
}

export async function POST(req: Request) {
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

  const webhookUrl = process.env.N8N_MATCH_WEBHOOK_URL || DEFAULT_WEBHOOK_URL;

  let upstream: Response;
  try {
    upstream = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pastedText: pastedText.slice(0, MAX_TEXT_LENGTH) }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    console.error("Matching service request failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        error: timedOut
          ? "The matching service took too long to respond. Please try again."
          : "Could not reach the matching service. Please try again later.",
      },
      { status: 502 }
    );
  }

  const text = await upstream.text();

  if (!upstream.ok) {
    console.error(`Matching service returned ${upstream.status}: ${text.slice(0, 300)}`);
    const offline = upstream.status === 404;
    return NextResponse.json(
      {
        error: offline
          ? "The matching service is offline right now. Please try again later."
          : "The matching service had a problem. Please try again.",
      },
      { status: offline ? 503 : 502 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    console.error("Matching service returned non-JSON:", text.slice(0, 300));
    return NextResponse.json(
      { error: "The matching service returned an unexpected response." },
      { status: 502 }
    );
  }

  const rawMatches = extractMatches(payload);
  if (!rawMatches) {
    console.error("Matching service response had no matches array:", text.slice(0, 300));
    return NextResponse.json(
      { error: "The matching service returned an unexpected response." },
      { status: 502 }
    );
  }

  const matches = rawMatches
    .map(normalizeMatch)
    .filter((m): m is ScholarshipMatch => m !== null)
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));

  return NextResponse.json({ matches });
}
