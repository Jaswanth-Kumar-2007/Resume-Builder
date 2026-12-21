# Resume Builder (React + Vite + Vercel Functions)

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

## Gemini / AI
Put the key in `.env` (never committed, see `.gitignore`):
```
VITE_GEMINI_API_KEY=your_key
# VITE_GEMINI_MODEL=gemini-2.5-flash
```
Restart `npm run dev` after editing `.env`. Resume text is sent to Google only when you press an AI button, after a one-time confirmation.
**Vite embeds `VITE_*` values in the built JavaScript**, so don't deploy a public site with a real key in it — for that, call Gemini from your own backend.

## Code map
`src/lib/` model, checks (ATS), match (job matcher), gemini, sanitize, history (undo), blocks/docx/exporters ·
`src/pdf/` PDF document · `src/components/` Resume (preview + inline edit), Editor, JobMatch, AiContext, ErrorBoundary · `src/App.jsx` shell.
