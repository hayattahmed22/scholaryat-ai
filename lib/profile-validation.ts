// Shared by the form (instant feedback) and the API route (the real check),
// so both apply exactly the same rules.

export const PROFILE_MIN_CHARS = 50;
export const PROFILE_MAX_CHARS = 20_000;

export interface ProfileErrors {
  resume?: string;
  transcript?: string;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function checkField(label: string, text: string): string | undefined {
  if (!text) {
    return `Please add your ${label}: upload a file or paste the text.`;
  }
  if (text.length < PROFILE_MIN_CHARS) {
    return `Your ${label} looks too short. Add more detail (at least ${PROFILE_MIN_CHARS} characters).`;
  }
  if (text.length > PROFILE_MAX_CHARS) {
    return `Your ${label} is too long. Keep it under ${PROFILE_MAX_CHARS.toLocaleString("en-US")} characters.`;
  }
  return undefined;
}

/** Both a resume and a transcript are required, with real content in each. */
export function validateProfile(resume: unknown, transcript: unknown): ProfileErrors {
  const r = clean(resume);
  const t = clean(transcript);
  const errors: ProfileErrors = {
    resume: checkField("resume", r),
    transcript: checkField("transcript", t),
  };

  if (!errors.resume && !errors.transcript && r.replace(/\s+/g, " ") === t.replace(/\s+/g, " ")) {
    errors.transcript = "Your transcript is the same as your resume. Please add your actual transcript.";
  }

  if (!errors.resume) delete errors.resume;
  if (!errors.transcript) delete errors.transcript;
  return errors;
}

export function hasProfileErrors(errors: ProfileErrors): boolean {
  return Boolean(errors.resume || errors.transcript);
}

// ---- GPA and major typed in by the student (used when the documents don't state them)

export interface FactErrors {
  gpa?: string;
  major?: string;
}

export const GPA_ERROR = "Enter your GPA as a number between 0.1 and 5.0, for example 3.6 or 3.6/4.0.";
export const MAJOR_ERROR = "Enter your major (or intended major), for example Computer Science.";

export function isValidGpaInput(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 && value <= 5;
  if (typeof value !== "string") return false;
  const m = value.trim().match(/^([0-5](?:\.\d{1,3})?)\s*(?:\/\s*(\d(?:\.\d+)?))?$/);
  if (!m) return false;
  const gpa = Number(m[1]);
  const scale = m[2] ? Number(m[2]) : null;
  return gpa > 0 && gpa <= 5 && (scale === null || (scale >= gpa && scale <= 5));
}

export function isValidMajorInput(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const major = value.trim();
  return major.length >= 2 && major.length <= 60 && /[a-z]/i.test(major);
}

/** Checks only the values the student actually typed; empty means "not provided". */
export function validateFactInputs(gpa: unknown, major: unknown): FactErrors {
  const errors: FactErrors = {};
  const gpaText = typeof gpa === "number" ? String(gpa) : typeof gpa === "string" ? gpa.trim() : "";
  const majorText = typeof major === "string" ? major.trim() : "";
  if (gpaText && !isValidGpaInput(gpaText)) errors.gpa = GPA_ERROR;
  if (majorText && !isValidMajorInput(majorText)) errors.major = MAJOR_ERROR;
  return errors;
}
