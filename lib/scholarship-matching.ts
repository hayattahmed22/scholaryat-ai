// Server-only: matches a student profile to scholarships stored in Supabase,
// ranked by Google Gemini (or OpenAI). Uses plain fetch, so no SDKs are needed.

import {
  extractFactsFromText,
  gpaAppearsInText,
  majorAppearsInText,
  parseGpa,
  type ProfileFacts,
} from "@/lib/profile-facts";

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
    public userMessage: string,
    public status?: number
  ) {
    super(message);
  }
}

const MAX_CANDIDATES = 150; // scholarships sent to the model per request
const MAX_MATCHES = 20;
// Below this the model is effectively saying "not eligible"; never show those as matches.
const MIN_MATCH_SCORE = 40;
const SUPABASE_TIMEOUT_MS = 15_000;
const AI_TIMEOUT_MS = 50_000;
const GEMINI_ATTEMPT_TIMEOUT_MS = 25_000;
const GEMINI_RETRY_WINDOW_MS = 35_000; // don't start another model after this (route limit is 60s)
// Other free-tier models to try when the main one is overloaded or rate-limited.
const DEFAULT_GEMINI_FALLBACKS = ["gemini-3.6-flash", "gemini-3.5-flash-lite"];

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
  // Gemini is used when its key is set; otherwise OpenAI.
  const geminiKey = env("GEMINI_API_KEY", "GOOGLE_API_KEY");
  const openaiKey = env("OPENAI_API_KEY");

  const missing = [
    !supabaseUrl && "SUPABASE_URL",
    !supabaseKey && "SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)",
    !geminiKey && !openaiKey && "GEMINI_API_KEY (or OPENAI_API_KEY)",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new MatchingConfigError(`Missing environment variables: ${missing.join(", ")}`);
  }

  const ai: AiConfig = geminiKey
    ? {
        provider: "gemini",
        apiKey: geminiKey,
        model: env("GEMINI_MODEL") ?? "gemini-3.8-flash",
        fallbackModels:
          env("GEMINI_FALLBACK_MODELS")?.split(",").map((m) => m.trim()).filter(Boolean) ??
          DEFAULT_GEMINI_FALLBACKS,
        baseUrl: (env("GEMINI_BASE_URL") ?? "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, ""),
      }
    : {
        provider: "openai",
        apiKey: openaiKey!,
        model: env("OPENAI_MODEL") ?? "gpt-4o-mini",
        fallbackModels: [],
        baseUrl: (env("OPENAI_BASE_URL") ?? "https://api.openai.com/v1").replace(/\/+$/, ""),
      };

  return {
    supabaseUrl: supabaseUrl!.replace(/\/+$/, ""),
    supabaseKey: supabaseKey!,
    table: env("SUPABASE_SCHOLARSHIPS_TABLE") ?? "scholarships",
    ai,
  };
}

interface AiConfig {
  provider: "gemini" | "openai";
  apiKey: string;
  model: string;
  fallbackModels: string[];
  baseUrl: string;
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

First, read the student's GPA and major from their documents:
- gpa: the cumulative/overall GPA as a number, exactly as written. If several are listed, use the cumulative one.
- gpa_scale: the scale it is out of (e.g. 4.0) if written, else null.
- major: the field of study (or intended major for high school students), using the wording from the documents.
- Never guess or infer. If a value is not clearly written, use null.
- If the student confirmed a GPA or major separately, use that value.

Then match scholarships:
- Only use scholarships from the provided list, referenced by their "id".
- Leave out every scholarship the student is not eligible for (major, GPA, citizenship, level of study, location, demographics). Do not include them with a low score.
- Rank by eligibility fit first, then major/interests fit, then GPA/merit fit.
- match_score is an integer from 0 to 100.
- reason is 1-2 sentences that cite specific facts from the student's profile.
- Return at most ${MAX_MATCHES} matches, best first. Return fewer if few are a good fit.

Respond with JSON only, in this shape:
{"profile":{"gpa":null,"gpa_scale":null,"major":null},"matches":[{"id":0,"match_score":0,"reason":""}]}`;

type RankedMatch = { id: number; match_score: number | null; reason: string };

async function postJson(
  label: string,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs = AI_TIMEOUT_MS
) {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    throw new MatchingServiceError(
      `${label} request failed: ${err instanceof Error ? err.message : err}`,
      timedOut
        ? "Matching took too long. Please try again."
        : "Could not reach the AI matching service. Please try again later.",
      timedOut ? 504 : undefined
    );
  }

  if (!res.ok) {
    const text = (await res.text()).slice(0, 500);
    // 429 is either a rate limit (retry soon) or an exhausted quota / no credits.
    const outOfCredit = /insufficient_quota|billing|credit/i.test(text);
    const busy = res.status === 503 || (res.status === 429 && !outOfCredit);
    throw new MatchingServiceError(
      `${label} returned ${res.status}: ${text}`,
      busy
        ? "The AI matching service is very busy right now. Please try again in a minute."
        : "Scholarship matching is temporarily unavailable. Please try again later.",
      res.status
    );
  }
  return res.json();
}

// Overloaded (503), rate-limited (429), timed out (504), server error (500)
// or unknown model (404): worth trying the next Gemini model.
function shouldTryNextModel(err: unknown): boolean {
  const status = err instanceof MatchingServiceError ? err.status : undefined;
  return status === 503 || status === 429 || status === 504 || status === 500 || status === 404;
}

async function callGemini(ai: AiConfig, userPrompt: string): Promise<string> {
  const models = [ai.model, ...ai.fallbackModels.filter((m) => m !== ai.model)];
  const started = Date.now();
  let lastError: unknown;

  for (const model of models) {
    if (lastError && Date.now() - started > GEMINI_RETRY_WINDOW_MS) break;
    try {
      const data = await postJson(
        `Gemini ${model}`,
        `${ai.baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
        { "x-goog-api-key": ai.apiKey },
        {
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        },
        GEMINI_ATTEMPT_TIMEOUT_MS
      );

      const blockReason = data?.promptFeedback?.blockReason;
      if (blockReason) {
        throw new MatchingServiceError(
          `Gemini blocked the prompt: ${blockReason}`,
          "The AI couldn't process this profile. Try removing unusual content and search again."
        );
      }
      if (lastError) console.info(`Gemini fallback model ${model} answered.`);

      const parts: unknown = data?.candidates?.[0]?.content?.parts;
      // Skip "thought" parts; join the answer text.
      return Array.isArray(parts)
        ? parts
            .filter((p) => p && typeof p === "object" && !(p as { thought?: boolean }).thought)
            .map((p) => (p as { text?: unknown }).text)
            .filter((t): t is string => typeof t === "string")
            .join("")
        : "";
    } catch (err) {
      lastError = err;
      if (!shouldTryNextModel(err)) throw err;
      console.warn(`Gemini model ${model} unavailable, trying the next one:`, err instanceof Error ? err.message.slice(0, 200) : err);
    }
  }
  throw lastError;
}

// Returns the model's raw text reply (expected to be a JSON object).
async function callModel(ai: AiConfig, userPrompt: string): Promise<string> {
  if (ai.provider === "gemini") return callGemini(ai, userPrompt);

  const data = await postJson(
    "OpenAI",
    `${ai.baseUrl}/chat/completions`,
    { Authorization: `Bearer ${ai.apiKey}` },
    {
      model: ai.model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    }
  );
  const content: unknown = data?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content : "";
}

function parseJsonObject(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function rankScholarships(
  ai: AiConfig,
  profile: string,
  candidates: Scholarship[]
): Promise<{ ranked: RankedMatch[]; facts: ProfileFacts }> {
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

  const text = await callModel(ai, userPrompt);
  const parsed = parseJsonObject(text) as { matches?: unknown; profile?: unknown } | null;
  const matches = parsed?.matches;
  if (!Array.isArray(matches)) {
    throw new MatchingServiceError(
      `${ai.provider} response had no matches array: ${text.slice(0, 300)}`,
      "The AI returned an unexpected response. Please try again."
    );
  }

  const p = (parsed?.profile ?? {}) as Record<string, unknown>;
  const aiGpa = parseGpa(typeof p.gpa === "number" ? p.gpa : asText(p.gpa, 20));
  const aiScale = Number(p.gpa_scale);
  const facts: ProfileFacts = {
    gpa: aiGpa?.gpa ?? null,
    gpaScale: aiGpa?.scale ?? (Number.isFinite(aiScale) && aiScale > 0 && aiScale <= 5 ? aiScale : null),
    major: asText(p.major, 60),
  };

  const ranked = matches.flatMap((m) => {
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
  return { ranked, facts };
}

export interface StudentInput {
  resume: string;
  transcript: string;
  /** Typed by the student when the documents don't state it clearly. */
  gpa?: string;
  major?: string;
}

export type FactSource = "documents" | "student";

export interface ResolvedProfile {
  gpa: number | null;
  gpaScale: number | null;
  major: string | null;
  gpaSource: FactSource | null;
  majorSource: FactSource | null;
}

export interface MatchResult {
  profile: ResolvedProfile;
  /** GPA and major are required; when either is missing no matches are returned. */
  missing: { gpa: boolean; major: boolean };
  matches: ScholarshipMatch[];
}

export async function matchScholarships(input: StudentInput): Promise<MatchResult> {
  const documents = `Resume:\n${input.resume.trim()}\n\nTranscript:\n${input.transcript.trim()}`;
  const studentGpa = input.gpa?.trim() ? parseGpa(input.gpa) : null;
  const studentMajor = input.major?.trim() || null;

  const confirmed = [
    studentGpa && `GPA: ${studentGpa.gpa}${studentGpa.scale ? ` / ${studentGpa.scale}` : ""}`,
    studentMajor && `Major: ${studentMajor}`,
  ].filter(Boolean);
  const profileForModel = confirmed.length
    ? `${documents}\n\nConfirmed by the student:\n${confirmed.join("\n")}`
    : documents;

  const config = getConfig();
  const scholarships = await loadScholarships(config);
  const candidates = pickCandidates(scholarships, profileForModel);
  const { ranked, facts: aiFacts } =
    candidates.length > 0
      ? await rankScholarships(config.ai, profileForModel, candidates)
      : { ranked: [], facts: { gpa: null, gpaScale: null, major: null } };

  // Trust the AI's GPA/major only if they actually appear in the documents;
  // otherwise fall back to a rule-based reading of the text.
  const ruleFacts = extractFactsFromText(documents);
  const aiGpaOk = aiFacts.gpa !== null && gpaAppearsInText(aiFacts.gpa, documents);
  const aiMajorOk = aiFacts.major !== null && majorAppearsInText(aiFacts.major, documents);
  const docGpa = aiGpaOk ? aiFacts.gpa : ruleFacts.gpa;
  const docScale = aiGpaOk ? aiFacts.gpaScale : ruleFacts.gpaScale;
  const docMajor = aiMajorOk ? aiFacts.major : ruleFacts.major;

  const profile: ResolvedProfile = {
    gpa: studentGpa?.gpa ?? docGpa,
    gpaScale: studentGpa ? studentGpa.scale : docScale,
    major: studentMajor ?? docMajor,
    gpaSource: studentGpa ? "student" : docGpa !== null ? "documents" : null,
    majorSource: studentMajor ? "student" : docMajor !== null ? "documents" : null,
  };
  const missing = { gpa: profile.gpa === null, major: profile.major === null };
  if (missing.gpa || missing.major) {
    return { profile, missing, matches: [] };
  }

  const byId = new Map(candidates.map((s) => [s.id, s]));
  const seen = new Set<number>();
  const results: ScholarshipMatch[] = [];

  for (const r of ranked) {
    const s = byId.get(r.id);
    if (!s || seen.has(r.id)) continue; // ignore ids the model made up or repeated
    if (r.match_score !== null && r.match_score < MIN_MATCH_SCORE) continue; // not eligible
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

  const matches = results
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0))
    .slice(0, MAX_MATCHES);
  return { profile, missing, matches };
}
