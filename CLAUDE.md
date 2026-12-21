# Meeting Scheduler

App for an English teacher to schedule and reschedule classes and meetings with students.
Built step by step: only build what Guilherme asks for, and ask before adding features.

@AGENTS.md

## Stack

- Next.js 16 (App Router, `src/`, `cacheComponents` on), React 19, TypeScript.
- UI: HeroUI v3 (`@heroui/react`, React Aria) on Tailwind v4, lucide icons, warm orange theme in `globals.css`, follows system light/dark. No shadcn/ui, no Mantine.
- Page changes animate with React `<ViewTransition>` in `(app)/layout.tsx`.
- Database: Neon Postgres through Drizzle ORM over `postgres.js` (v3; v4 breaks drizzle-kit).
- Server Components and Server Actions only. No API routes unless needed.

## Layout

- `src/lib/db.ts`: Drizzle schema (users, sessions, login_failures, plans, students, classes, logs) and the `db` client.
- `src/lib/classes.ts`: `fillSchedules()` turns weekly slots into classes up to the end of next month, capped by the plan's lessons per month. Pages call it before reading classes.
- `src/lib/time.ts`: all dates are shown and entered in `APP_TIMEZONE` (default America/Sao_Paulo).
- `src/lib/google.ts` + `src/app/google/route.ts`: Google OAuth and Calendar events with Meet links (needs `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`).
- `src/app/(app)/actions.ts`: all server actions; every change writes a row to `logs` (shown on History).
- `src/lib/auth.ts`: `currentUser()` / `requireUser()` from the `session` cookie.
- `src/lib/password.ts`: scrypt hash and verify.
- `src/app/login/`: login page and login/logout actions.
- `src/app/(app)/`: pages behind login (Today, Calendar, Students, History, Settings). `layout.tsx` checks the session and renders the sidebar / mobile bottom bar (`nav.tsx`).
- `src/components/`: `ui.tsx` (Field, Choice, Submit, FormModal), `class-item.tsx` (class details modal and actions), `bits.tsx`.
- `scripts/create-user.mjs`: creates a user from the command line.

## Auth rules

- Email + password login. Users have name, email, password.
- Only logged-in users can register other users. No public sign-up, no password reset.
- Sessions never expire (token in an httpOnly cookie, row in `sessions`).
- Brute force: 5 failed logins per email or IP lock login for 15 minutes.
- Each student belongs to the user who created it (`students.user_id`); users only see their own students.

## Commands

- `npm run dev`: start locally (http://localhost:3000).
- `npm run db:push`: apply the schema in `src/lib/db.ts` to the database.
- `npm run create-user -- email password "Name"`: create a user.
- `npm run lint`, `npm run build`: checks before pushing.

`DATABASE_URL` lives only in `.env.local` (gitignored). Never commit it; the repo is public.

## How to write code here

- Simplest code possible, with as few lines as possible. No extra abstractions, helpers or config.
- No AI slop: no filler comments, no boilerplate, no unused code, no generic placeholder UI.
- UI must be simple, clean and easy on the eyes, but not look like a generic template.
- Most operations should take 3-4 clicks at most. Prefer forms and lists on the same page.
- Performance matters: fewer queries, no client JS unless needed, no heavy dependencies.

## Scheduling rules

- A plan sets lessons per month. A student has a plan, weekly slots (day + time), class length and an ordered list of subjects.
- Classes repeat weekly until the schedule changes. Saving a schedule deletes future untouched regular classes and regenerates them; moved, extra and make-up classes stay.
- Status: scheduled, done, missed (make-up owed until a class with `makeup_of` exists), lost (make-up waived). Missed and lost don't use a lesson.

## HeroUI with Server Components

- HeroUI components are client components. In server files use flat exports (`CardRoot`, `CardContent`), not `Card.Content`.
- For links styled as buttons, use `buttonVariants()` from `@heroui/styles` on a Next `<Link>`.
- The root layout wraps children in `<Suspense>` so request-time pages build with `cacheComponents`.

## Testing

- Keep testing during development minimal to save tokens: lint and build, plus a quick check of the changed page when needed.
- Real test coverage belongs in CI pipelines.
