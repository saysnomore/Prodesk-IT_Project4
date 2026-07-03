# Letterhead — AI Cover Letter Generator

A SaaS-style utility that turns a candidate's details (and optionally a resume)
into a tailored cover letter. Built in three phases per the sprint brief.

## Phase mapping

| Phase | What it is | Where |
|---|---|---|
| 1 — Base MVP | Form → state → hardcoded template string → render + copy | `lib/templateLetter.js`, `pages/index.js` |
| 2 — API Integration | Gemini/OpenAI call, prompt engineering, env-based key, "Generating…" state | `pages/api/generate-letter.js` |
| 3 — Stretch | PDF resume dropzone, `pdf-parse` extraction, resume-personalized prompt, markdown → HTML rendering | `pages/api/parse-resume.js`, `pages/index.js` |

If no API key is configured, `generate-letter` automatically falls back to the
Phase 1 template generator — the app is fully usable with zero setup, and
gains AI generation the moment a key is added.

## Setup

```bash
npm install
cp .env.example .env.local
# edit .env.local and paste in ONE key:
#   GEMINI_API_KEY=...   (free tier: https://aistudio.google.com/app/apikey)
#   OPENAI_API_KEY=...   (https://platform.openai.com/api-keys)
npm run dev
```

Open http://localhost:3000.

## Security — API key handling

- Keys are read only via `process.env` inside `pages/api/*` (server-side).
  They are never sent to or referenced by the browser bundle.
- `.env.local` is listed in `.gitignore` — it will never be committed.
- Before pushing to a public repo, double-check with:
  ```bash
  git status        # .env.local should NOT appear
  git log -p | grep -i "API_KEY"   # should return nothing
  ```
- For deployment (Vercel, etc.), set `GEMINI_API_KEY` or `OPENAI_API_KEY` as an
  environment variable in the platform's dashboard — never in code.

## Notes

- Resume upload accepts PDF only, capped at 8MB; extracted text is capped at
  ~12k characters before being sent to the model to keep prompts reasonable.
- The LLM response is requested in Markdown and parsed into clean HTML
  paragraphs client-side via `marked` before rendering.
- Switching providers is automatic: Gemini is preferred if both keys are set.
