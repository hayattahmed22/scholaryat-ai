# 🎓 Scholaryat AI (In Progress 🚧)

🚀 AI-powered scholarship matching platform that analyzes student resumes and transcripts to deliver **highly personalized scholarship recommendations**.

🌐 **Live Demo:** https://scholaryat-ai.vercel.app/ 
📂 **GitHub Repo:** https://github.com/hayattahmed22/scholaryat-ai

---

## 🚧 Project Status

This project is **actively in development**.  
Core functionality is working, but improvements are being made to:

- 📄 Resume parsing accuracy  
- 🎯 Scholarship relevance & filtering  
- ⚡ Performance and reliability  
- 💳 Monetization (premium unlocks)

---

## ✨ Current Features

- 📄 Upload Resume + Transcript (both required, validated in the browser and on the server)
- 🎓 GPA and major are read from the documents, verified against the text, and shown at the top of the results ("GPA 4.0 · Major Information Technology")
- ❓ If the GPA or major isn't clear, the student is asked for it before any matching happens
- 🎯 Personalized scholarship matching that checks eligibility (major, GPA, citizenship, level of study)
- ⚡ Real-time matching via a Next.js API route (Supabase + Google Gemini)
- 📅 "Add deadline to calendar" links (Google Calendar)
- 🔒 Freemium model:
  - Free → 5 scholarships
  - Paid → unlock all matches (UI ready)

---

## 🧠 How It Works

1. User uploads or pastes a resume **and** a transcript (PDF, DOCX, or TXT) – both are required  
2. Text is extracted on the server (`/api/extract-file`)  
3. The input is validated in the browser and again on the server (see **Data Validation** below)  
4. `/api/find-scholarships` loads open scholarships from Supabase and asks an AI model (Gemini, or OpenAI) to read the student's **GPA and major** and rank the scholarships against the profile, in one call  
5. GPA and major are verified (see **GPA & Major Check** below). If either is missing, the student is asked for it and no matches are shown yet  
6. Links, amounts, and deadlines come straight from the database, so the AI can't invent them, and scholarships the student isn't eligible for (scored below 40%) are never shown  
7. Results are displayed with the GPA and major at the top  

---

## ✅ Data Validation

Before any matching runs, the student's input is checked. The same rules (`lib/profile-validation.ts`) run in two places:

- **In the browser**, when the student clicks *Find My Scholarships*, so mistakes show up instantly under the right field
- **On the server** (`/api/find-scholarships`), so the checks can't be skipped by calling the API directly

| Check | Rule | Message shown |
| --- | --- | --- |
| Resume present | Required | "Please add your resume: upload a file or paste the text." |
| Transcript present | Required | "Please add your transcript: upload a file or paste the text." |
| Enough content | At least 50 characters each | "Your resume/transcript looks too short…" |
| Not too long | At most 20,000 characters each | "Your resume/transcript is too long…" |
| Different documents | Transcript can't be identical to the resume | "Your transcript is the same as your resume…" |

File uploads are also checked before extraction:

- **File type:** PDF, DOCX, or TXT only
- **File size:** 4 MB maximum
- **Readable text:** scanned, image-only PDFs are rejected with a prompt to paste the text instead

Invalid requests return HTTP `400` with a `fieldErrors` object and never reach the AI model. They also don't count toward the rate limit (10 searches per visitor per 10 minutes).

---

## 🎓 GPA & Major Check

Almost every scholarship has GPA and major requirements, so Scholyat won't match without both. When the student clicks *Find My Scholarships*, the two values are shown at the top of the results, for example:

> **GPA** 4.0 / 4.0 · *from your documents* **Major** Information Technology · *from your documents*

How the values are decided (`lib/profile-facts.ts`, `lib/scholarship-matching.ts`):

1. **AI reading:** the model returns `gpa`, `gpa_scale`, and `major` alongside the matches, and is told to return `null` rather than guess
2. **Anti-hallucination check:** an AI value is only accepted if it actually appears in the resume or transcript (the GPA number must be in the text, and the major's key words must be too)
3. **Rule-based fallback:** if the AI value is missing or rejected, regular expressions read common formats such as `GPA: 3.8/4.0`, `3.6 GPA`, `B.S. in Information Technology`, `Computer Science major`, and `plans to major in Nursing`
4. **Ask the student:** if the GPA or major is still unclear, the API responds `422` with `needs: { gpa, major }`. The page then shows *"We need your GPA and major to find scholarships"* with a box only for the missing value(s)

| Input typed by the student | Rule | Message shown |
| --- | --- | --- |
| GPA | A number from 0.1 to 5.0, optionally with a scale (`3.6` or `3.6/4.0`) | "Enter your GPA as a number between 0.1 and 5.0…" |
| Major | 2–60 characters, must contain letters | "Enter your major (or intended major)…" |

Values typed by the student always override what was read from the documents, and each value is labelled with its source (*from your documents* or *entered by you*). Students can correct either value later with **Edit**.

---

## 🎨 Design

The interface is hand-built rather than a generated template:

- **Look:** warm paper background, ink typography, and the marigold and cobalt from the logo. Fraunces (serif) for headings, IBM Plex Sans for text, IBM Plex Mono for data such as GPA, awards, and deadlines
- **Motion** (pure CSS, switched off for users who prefer reduced motion):
  - organic shapes that slowly morph
  - upload boxes that collapse into a compact file bar once read
  - a search button that morphs into a progress bar narrating each step
  - GPA and major "stamps" that press into place
  - match cards that rise in one after another, with a score ring that fills to the match percentage
- **Honest content:** no made-up statistics or "trusted by" logos. The example card in the hero is labelled as an example

---

## 🛠 Tech Stack

### Frontend
- Next.js (App Router)
- TypeScript
- Tailwind CSS

### Backend / Logic
- Next.js API routes
- Google Gemini (reasoning + matching); OpenAI supported as an alternative
- n8n (legacy workflows in `app/n8n-workflows/`, no longer required)

### Database
- Supabase (PostgreSQL), table `scholarships` with `title`, `amount`, `deadline`, `eligibility`, `link`

---

## ⚙️ Setup

Add these environment variables (in Vercel: **Settings → Environment Variables**, then redeploy; locally: a `.env.local` file):

| Variable | Value |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) (free tier available). Used when set. |
| `OPENAI_API_KEY` | Alternative to Gemini: an OpenAI API key (used only when `GEMINI_API_KEY` isn't set) |
| `SUPABASE_URL` | Your Supabase project URL, e.g. `https://xxxx.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase secret key (`sb_secret_...`, from **Project Settings → API Keys**). Server-only. Legacy projects can use `SUPABASE_SERVICE_ROLE_KEY` instead. |
| `GEMINI_MODEL` / `OPENAI_MODEL` | Optional, default `gemini-3.8-flash` / `gpt-4o-mini` |
| `GEMINI_FALLBACK_MODELS` | Optional, comma-separated models tried when the main one is overloaded (default `gemini-3.6-flash,gemini-3.5-flash-lite`) |
| `SUPABASE_SCHOLARSHIPS_TABLE` | Optional, defaults to `scholarships` |

```bash
pnpm install
pnpm dev
```

---

## 🔥 What Makes This Different

❌ Most platforms:
- Show generic “no essay” scholarships  
- Don’t use actual student data  

✅ Scholaryat AI:
- Reads real resumes  
- Extracts structured student profiles  
- Matches based on **actual eligibility + relevance**

---

## ⚠️ Current Limitations

- Scanned (image-only) PDFs can't be read; students need to paste the text  
- Some matches may still be generic (improving filtering logic)  
- Dataset still being refined  

---

## 🚀 Planned Improvements

- 📄 Full automatic resume parsing  
- 🎯 Strong filtering (major, GPA, citizenship)  
- 💳 Stripe integration for premium  
- 📧 Scholarship alerts (email system)  
- 🤖 Better ranking algorithm (ML-based scoring)

---

## 🧪 Example Use Case

A student with:
- GPA: 3.8  
- Major: Computer Science  
- Interests: AI, Cybersecurity  

➡️ Gets scholarships tailored to:
- Tech fields  
- Women in STEM  
- High academic performers  
