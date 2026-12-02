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

- 📄 Upload Resume + Transcript
- 🧠 AI extracts:
  - GPA
  - Major
  - Skills
  - Citizenship
- 🎯 Personalized scholarship matching (basic version)
- ⚡ Real-time matching via a Next.js API route (Supabase + Google Gemini)
- 📅 "Add deadline to calendar" links (Google Calendar)
- 🔒 Freemium model:
  - Free → 5 scholarships
  - Paid → unlock all matches (UI ready)

---

## 🧠 How It Works

1. User uploads resume + transcript (PDF, DOCX, or TXT)  
2. Text is extracted on the server (`/api/extract-file`)  
3. `/api/find-scholarships` loads open scholarships from Supabase and asks an AI model (Gemini, or OpenAI) to rank them against the profile  
4. Links, amounts, and deadlines come straight from the database, so the AI can't invent them  
5. Results are displayed in the UI  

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
