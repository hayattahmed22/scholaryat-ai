// Server-only: matches a student profile to scholarships stored in Supabase,
// ranked by an OpenAI model. Uses plain fetch, so no SDKs are needed.

export interface ScholarshipMatch {
  title: string;
  amount: string | null;
  deadline: string | null;
  link: string | null;
  reason: string;
  match_score: number | null;
  calendar_link?: string;
}

interface Scholarship {
  id: number;
  title: string;
  amount: string | null;
  deadline: string | null;
  eligibility: string | null;
  description: string | null;
  link: string | null;
}

/** Thrown when a required environment variable is missing. */
export class MatchingConfigError extends Error {}

/** Thrown when Supabase or OpenAI fails; `userMessage` is safe to show users. */
export class MatchingServiceError extends Error {
  constructor(
    message: string,
    public userMessage: string
  ) {
    super(message);
  }
}

const MAX_CANDIDATES = 150; // scholarships sent to the model per request
const MAX_MATCHES = 20;
const SUPABASE_TIMEOUT_MS = 15_000;
const OPENAI_TIMEOUT_MS = 50_000;

function env(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

function getConfig() {
  // Also accepts the variable names Vercel's Supabase integration creates.
  const supabaseUrl = env("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL");
  const supabaseKey = env(
    "SUPABASE_SECRET_KEY", // new-style sb_secret_... key
    "SUPABASE_SERVICE_ROLE_KEY", // legacy JWT key
    "SUPABASE_KEY",
    "SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY"
  );
  const openaiKey = env("OPENAI_API_KEY");

  const missing = [
    !supabaseUrl && "SUPABASE_URL",
    !supabaseKey && "SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)",
    !openaiKey && "OPENAI_API_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new MatchingConfigError(`Missing environment variables: ${missing.join(", ")}`);
  }

  return {
    supabaseUrl: supabaseUrl!.replace(/\/+$/, ""),
    supabaseKey: supabaseKey!,
    table: env("SUPABASE_SCHOLARSHIPS_TABLE") ?? "scholarships",
    openaiKey: openaiKey!,
    openaiModel: env("OPENAI_MODEL") ?? "gpt-4o-mini",
    openaiBaseUrl: (env("OPENAI_BASE_URL") ?? "https://api.openai.com/v1").replace(/\/+$/, ""),
  };
}

function asText(value: unknown, maxLength = 600): string | null {
  if (value == null) return null;
  let text: string;
  if (typeof value === "string") text = value;
  else if (typeof value === "number" || typeof value === "boolean") text = String(value);
  else text = JSON.stringify(value);
  text = text.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

function formatAmount(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return `$${value.toLocaleString("en-US")}`;
  }
  return asText(value, 80);
}

function isPastDeadline(deadline: string | null): boolean {
  if (!deadline) return false;
  const time = Date.parse(deadline);
  if (Number.isNaN(time)) return false; // e.g. "Rolling" — keep it
  const today = new Date();
  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return time < startOfToday;
}

function safeLink(value: unknown): string | null {
  const link = asText(value, 2000);
  return link && /^https?:\/\//i.test(link) ? link : null;
}

// All-day Google Calendar event on the deadline date, if the date is parseable.
export function buildCalendarLink(title: string, deadline: string | null, link: string | null) {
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

async function loadScholarships(config: ReturnType<typeof getConfig>): Promise<Scholarship[]> {
  // New-style keys (sb_secret_... / sb_publishable_...) go only in the apikey header.
  // Legacy keys are JWTs ("eyJ...") and must also be sent as a Bearer token.
  const headers: Record<string, string> = {
    apikey: config.supabaseKey,
    Accept: "application/json",
  };
  if (config.supabaseKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${config.supabaseKey}`;
  }

  let res: Response;
  try {
    res = await fetch(
      `${config.supabaseUrl}/rest/v1/${encodeURIComponent(config.table)}?select=*`,
      {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
      }
    );
  } catch (err) {
    throw new MatchingServiceError(
      `Supabase request failed: ${err instanceof Error ? err.message : err}`,
      "Could not load scholarships right now. Please try again later."
    );
  }

  if (!res.ok) {
    throw new MatchingServiceError(
      `Supabase returned ${res.status}: ${(await res.text()).slice(0, 300)}`,
      "Could not load scholarships right now. Please try again later."
    );
  }

  const rows: unknown = await res.json();
  if (!Array.isArray(rows)) {
    throw new MatchingServiceError(
      "Supabase returned a non-array response",
      "Could not load scholarships right now. Please try again later."
    );
  }

  const scholarships: Scholarship[] = [];
  rows.forEach((raw) => {
    if (!raw || typeof raw !== "object") return;
    const r = raw as Record<string, unknown>;
    const title = asText(r.title ?? r.name, 200);
    if (!title) return;
    const deadline = asText(r.deadline, 60);
    if (isPastDeadline(deadline)) return;

    scholarships.push({
      id: scholarships.length,
      title,
      amount: formatAmount(r.amount),
      deadline,
      eligibility: asText(r.eligibility ?? r.requirements),
      description: asText(r.description ?? r.summary, 400),
      link: safeLink(r.link ?? r.url),
    });
  });
  return scholarships;
}

// With a large table, send the model only the scholarships that share the most
// words with the student's profile.
function pickCandidates(scholarships: Scholarship[], profile: string): Scholarship[] {
  if (scholarships.length <= MAX_CANDIDATES) return scholarships;

  const words = new Set(profile.toLowerCase().match(/[a-z]{4,}/g) ?? []);
  return scholarships
    .map((s) => {
      const text = `${s.title} ${s.eligibility ?? ""} ${s.description ?? ""}`.toLowerCase();
      const overlap = (text.match(/[a-z]{4,}/g) ?? []).filter((w) => words.has(w)).length;
      return { s, overlap };
    })
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, MAX_CANDIDATES)
    .map(({ s }) => s);
}

const SYSTEM_PROMPT = `You are Scholaryat, an AI scholarship matching assistant.
You match a real student's profile (resume and transcript text) to a list of scholarships.

Rules:
- Only use scholarships from the provided list, referenced by their "id".
- Skip scholarships the student is clearly not eligible for (major, GPA, citizenship, level of study, location, demographics).
- Rank by eligibility fit first, then major/interests fit, then GPA/merit fit.
- match_score is an integer from 0 to 100.
- reason is 1-2 sentences that cite specific facts from the student's profile.
- Return at most ${MAX_MATCHES} matches, best first. Return fewer if few are a good fit.
- Respond with JSON only, in this shape:
{"matches":[{"id":0,"match_score":0,"reason":""}]}`;

async function rankWithOpenAI(
  config: ReturnType<typeof getConfig>,
  profile: string,
  candidates: Scholarship[]
): Promise<{ id: number; match_score: number | null; reason: string }[]> {
  const scholarshipsForModel = candidates.map(({ id, title, amount, deadline, eligibility, description }) => ({
    id,
    title,
    amount,
    deadline,
    eligibility,
    description,
  }));

  const userPrompt = `Today is ${new Date().toISOString().slice(0, 10)}.

Student profile:
"""
${profile}
"""

Scholarships:
${JSON.stringify(scholarshipsForModel)}`;

  let res: Response;
  try {
    res = await fetch(`${config.openaiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.openaiKey}`,
      },
      body: JSON.stringify({
        model: config.openaiModel,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    throw new MatchingServiceError(
      `OpenAI request failed: ${err instanceof Error ? err.message : err}`,
      timedOut
        ? "Matching took too long. Please try again."
        : "Could not reach the AI matching service. Please try again later."
    );
  }

  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new MatchingServiceError(
      `OpenAI returned ${res.status}: ${body}`,
      res.status === 429
        ? "The AI matching service is busy right now. Please try again in a minute."
        : "The AI matching service had a problem. Please try again."
    );
  }

  const data = await res.json();
  const content: unknown = data?.choices?.[0]?.message?.content;
  let parsed: unknown;
  try {
    parsed = typeof content === "string" ? JSON.parse(content) : null;
  } catch {
    parsed = null;
  }

  const matches = (parsed as { matches?: unknown } | null)?.matches;
  if (!Array.isArray(matches)) {
    throw new MatchingServiceError(
      `OpenAI response had no matches array: ${String(content).slice(0, 300)}`,
      "The AI returned an unexpected response. Please try again."
    );
  }

  return matches.flatMap((m) => {
    if (!m || typeof m !== "object") return [];
    const { id, match_score, reason } = m as Record<string, unknown>;
    const score = Number(match_score);
    return [
      {
        id: Number(id),
        match_score:
          match_score != null && Number.isFinite(score)
            ? Math.max(0, Math.min(100, Math.round(score)))
            : null,
        reason: asText(reason, 500) ?? "",
      },
    ];
  });
}

export async function matchScholarships(profile: string): Promise<ScholarshipMatch[]> {
  const config = getConfig();
  const scholarships = await loadScholarships(config);
  if (scholarships.length === 0) return [];

  const candidates = pickCandidates(scholarships, profile);
  const ranked = await rankWithOpenAI(config, profile, candidates);

  const byId = new Map(candidates.map((s) => [s.id, s]));
  const seen = new Set<number>();
  const results: ScholarshipMatch[] = [];

  for (const r of ranked) {
    const s = byId.get(r.id);
    if (!s || seen.has(r.id)) continue; // ignore ids the model made up or repeated
    seen.add(r.id);
    results.push({
      title: s.title,
      amount: s.amount,
      deadline: s.deadline,
      link: s.link,
      reason: r.reason,
      match_score: r.match_score,
      calendar_link: buildCalendarLink(s.title, s.deadline, s.link),
    });
  }

  return results
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0))
    .slice(0, MAX_MATCHES);
}
