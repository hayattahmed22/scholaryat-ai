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
