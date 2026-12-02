// GPA and major: the two facts every match depends on.
// The AI reads them from the documents; these helpers give a rule-based fallback
// and verify that whatever the AI reports really appears in the student's text.

export interface ProfileFacts {
  gpa: number | null;
  gpaScale: number | null;
  major: string | null;
}

const GPA_PATTERNS = [
  // "GPA: 3.8", "Cumulative GPA 3.75/4.0", "GPA of 3.9"
  /\b(?:cumulative|overall|cum\.?|major)?\s*GPA\s*(?:[:\-–]|of|is|=)?\s*([0-5](?:\.\d{1,3})?)(?:\s*(?:\/|out of)\s*(4(?:\.0+)?|4\.3|5(?:\.0+)?))?/i,
  // "3.8 GPA", "3.8/4.0 GPA"
  /\b([0-5]\.\d{1,3})\s*(?:\/\s*(4(?:\.0+)?|4\.3|5(?:\.0+)?))?\s*(?:cumulative\s+|overall\s+)?GPA\b/i,
];

const MAJOR_PATTERNS = [
  // "Major: Computer Science", "Major - Information Technology"
  /\bmajor\s*(?:[:\-–]|in)\s*([A-Za-z][A-Za-z&/,\- ]{1,60})/i,
  // "B.S. in Information Technology", "Bachelor of Science in Biology"
  /\b(?:B\.?\s?S\.?|B\.?\s?A\.?|B\.?\s?Eng\.?|BBA|Bachelor(?:'s)?(?:\s+of\s+(?:Science|Arts|Engineering|Business Administration|Fine Arts))?)\s*(?:degree\s+)?(?:in|,)\s+([A-Z][A-Za-z&/\- ]{2,60})/,
  // "majoring in Nursing", "plans to major in Computer Science"
  /\bmajor(?:ing)?\s+in\s+([A-Za-z][A-Za-z&/\- ]{2,60})/i,
  // "Computer Science major" (1-4 capitalized words right before "major")
  /\b((?:[A-Z][a-z]+(?:\s+&\s+|\s+and\s+|\s+)){0,3}[A-Z][a-z]+)\s+major\b/,
];

// Words that end a major phrase: "Computer Science at ASU", "Biology, minor in ...".
const MAJOR_STOP = /\s+(?:at|from|with|and minor|minor|expected|graduat\w*|gpa|class of|\d).*$/i;

function cleanMajor(raw: string): string | null {
  const major = raw
    .split(/[\n|•·;(]/)[0]
    .replace(MAJOR_STOP, "")
    .replace(/[,.\-–\s]+$/, "")
    .trim();
  if (major.length < 2 || major.length > 60 || !/[a-z]/i.test(major)) return null;
  return major;
}

export function parseGpa(value: unknown): { gpa: number; scale: number | null } | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 && value <= 5 ? { gpa: value, scale: null } : null;
  }
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^([0-5](?:\.\d{1,3})?)\s*(?:\/\s*(\d(?:\.\d+)?))?$/);
  if (!match) return null;
  const gpa = Number(match[1]);
  const scale = match[2] ? Number(match[2]) : null;
  if (!(gpa > 0 && gpa <= 5)) return null;
  if (scale !== null && (scale < gpa || scale > 5)) return null;
  return { gpa, scale };
}

/** Rule-based reading of GPA and major. Returns null for anything not clearly stated. */
export function extractFactsFromText(text: string): ProfileFacts {
  let gpa: number | null = null;
  let gpaScale: number | null = null;
  for (const pattern of GPA_PATTERNS) {
    const m = text.match(pattern);
    if (m) {
      const parsed = parseGpa(m[2] ? `${m[1]}/${m[2]}` : m[1]);
      if (parsed) {
        gpa = parsed.gpa;
        gpaScale = parsed.scale;
        break;
      }
    }
  }

  let major: string | null = null;
  for (const pattern of MAJOR_PATTERNS) {
    const m = text.match(pattern);
    const cleaned = m ? cleanMajor(m[1]) : null;
    if (cleaned) {
      major = cleaned;
      break;
    }
  }

  return { gpa, gpaScale, major };
}

/** True if this GPA value is written in the text (e.g. 4 matches "4.0", 3.8 matches "3.80"). */
export function gpaAppearsInText(gpa: number, text: string): boolean {
  const numbers = text.match(/\b[0-5](?:\.\d{1,3})?\b/g) ?? [];
  return numbers.some((n) => Math.abs(Number(n) - gpa) < 0.0005);
}

/** True if the major's words appear in the text (ignores case and filler words). */
export function majorAppearsInText(major: string, text: string): boolean {
  const haystack = text.toLowerCase();
  const words = major
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2 && !["and", "the", "for", "with", "science", "studies"].includes(w));
  if (words.length === 0) return haystack.includes(major.toLowerCase());
  return words.every((w) => haystack.includes(w));
}
