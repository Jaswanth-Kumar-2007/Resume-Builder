<p align="center"><img src="docs/banner.svg" alt="Resume Builder" width="100%"></p>

<h1 align="center">Resume Builder</h1>

<p align="center">
  Build a resume by clicking on the page itself. Check it against ATS rules, match it to a job description, and export a real-text PDF or a Word file.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white" alt="Vercel">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white" alt="Prisma">
  <img src="https://img.shields.io/badge/License-MIT-green" alt="MIT license">
</p>

## Tech stack

| Layer | What it uses |
|---|---|
| **Interface** | React 19, Vite, plain CSS. Drag and drop with dnd-kit. Fonts from Fontsource (Computer Modern serif). |
| **Backend** | Vercel serverless Node functions in `api/` (Node 24), no Express server. Validation with Zod. |
| **Database** | PostgreSQL through Prisma 7 and the `pg` adapter. Users and resumes (flexible JSON content). |
| **Accounts** | bcrypt password hashes, signed HTTP-only SameSite cookie sessions with `jose`. |
| **Export** | `@react-pdf/renderer` for ATS-safe text PDFs, `docx` for Word files. |
| **AI (optional)** | Google Gemini: bullet rewrites, job keyword extraction, tailoring tips, full review, job assistant. Resume text is never sent to the job assistant. |
| **Jobs** | The open [Job Radar](https://github.com/Jaswanth-Kumar-2007/Job-Radar) API for company career-page jobs. |
| **Tests** | Vitest. |

## Features

- Edit anywhere on the live resume, undo and redo, drag to reorder sections, entries and bullets.
- ATS checks: placeholders, dates, contact format, weak wording, duplicates, page count, skills coverage.
- Job match: paste a job description to see covered and missing keywords.
- PDF with real text, or Word (.docx), in one click.
- Accounts with resumes saved to PostgreSQL, plus a local per-account cache.

## Run it

```
npm install
npm run db:generate
npm run dev              # Vite UI + local middleware for the /api functions
npm test                 # unit tests
npm run build            # production build
```

## Accounts and PostgreSQL
- The Vercel Node functions in `api/` handle registration, login, sessions, and resume persistence; there is no Express server.
- Prisma uses PostgreSQL. `User` stores a display name, email, and bcrypt password hash. `Resume` stores a title and flexible JSON resume content, including variable sections and experience bullet lists.
- Add `DATABASE_URL`, `DIRECT_URL`, and a randomly generated `SESSION_SECRET` (at least 32 characters) to `.env` locally and to Vercel project environment variables. Keep the existing Gemini key in `.env`; do not commit it.
- Use the provider's pooled connection string for `DATABASE_URL` when available, and its direct or session-mode connection string for `DIRECT_URL` (not transaction-pool mode). Prisma uses the latter for migrations because migrations need PostgreSQL advisory locks. The runtime Prisma client uses the PostgreSQL driver adapter and a one-connection pool per serverless instance.
- Prisma 7's generated client uses TypeScript modules directly; `package.json` pins the Vercel runtime to Node.js 24.x, which supports them.
- `vercel.json` generates the Prisma client during deployment and includes its generated files in the serverless API functions.
- Apply the included schema migration with `npm run db:migrate`, then deploy. Run migrations against the target database before deploying schema changes.
- Passwords are never stored in localStorage. Login uses a signed, HTTP-only, SameSite cookie; resume drafts are cached per account and resume in localStorage and synchronized to PostgreSQL.
- New and reset resumes use the Puneti Hemanth Kumar Reddy starter resume. Resume titles can be renamed in the editor and saved manually or through autosave.
- Registration confirms the password; email/password changes and account deletion require the current password. Account deletion also removes the account's resumes.
- Signed-out visitors see a home screen with direct login/signup actions and an animated resume preview whose sample lines can be highlighted by hover, keyboard focus, or touch.
- `npm run dev` runs the Vercel API handlers through a Vite development-only middleware, so local login works without a separate Express server or Vercel CLI. Production still uses the Vercel functions in `api/`.

## Use
- **Edit anywhere:** click any text in the live resume, or use the sidebar (hamburger button opens/closes it).
- **Reorder:** drag the ⠿ handle for sections, entries, bullets and links.
- **Bold keywords:** wrap words in `**double asterisks**`.
- **Undo / redo:** buttons in the top bar, Ctrl+Z / Ctrl+Y.
- **Download PDF** (real text, ATS-safe, one click) or **Word (.docx)** from Data. *Print…* is a fallback.
- **Job match tab:** paste a job description to see covered / missing keywords. With a Gemini key you also get smarter keyword extraction, tailoring tips and a full AI review.
- **✨ on a bullet:** asks Gemini for 3 stronger rewrites (never invents facts; check everything).
- **ATS tab:** submission checks (placeholders, dates, contact format, weak wording, duplicates, page count, skills coverage…).
- The dashboard job search uses the **Job Radar** API (official career-page jobs from about 2,000 companies, with real deadlines and disclosed salaries; set `JOB_RADAR_URL` to use your own deployment, no key needed) and, as extras, the public Jobicy and Arbeitnow feeds. Job Radar results are listed first and win when the same opening appears twice. Each listing links to its source. Jobicy's public no-key feed is used; its optional paid key is deliberately not sent. Arbeitnow's public API does not require a key. Results are cached briefly per server instance, and availability/coverage depends on each provider.
- The floating job assistant uses the authenticated `/api/jobs/chat` endpoint and sends only the conversation plus a small selection of job listing details to Gemini; resume contents are not included. It uses `VITE_GEMINI_API_KEY` and `VITE_GEMINI_MODEL` from the server environment. No admin panel is provided; update deployment environment variables in Vercel settings.

## Gemini / AI
Put the key in `.env` locally and in Vercel's server environment (never commit it, see `.gitignore`):
```
GEMINI_API_KEY=your_key
# GEMINI_MODEL=gemini-2.5-flash
```
(`VITE_GEMINI_API_KEY` / `VITE_GEMINI_MODEL` are still read server-side as fallbacks.) All AI actions go through the authenticated, rate-limited `/api/ai` and `/api/jobs/chat` routes, so the key is never shipped to the browser. Remove any `VITE_` copy of the key from deployment environments. Resume text is sent to Google only when you press an AI button, after a one-time confirmation.

The hiring icon is served from `public/hiring.png`. The resume image kept for local reference is ignored by Git and is not included in the deployed site.

## Code map
`src/lib/` model, checks (ATS), match (job matcher), gemini, sanitize, history (undo), blocks/docx/exporters ·
`src/pdf/` PDF document · `src/components/` Resume (preview + inline edit), Editor, JobMatch, AiContext, ErrorBoundary · `src/App.jsx` shell.

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Jaswanth Kumar.
