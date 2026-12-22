# Meeting Scheduler

App for an English teacher to schedule and reschedule classes and meetings with students.
Built step by step: only build what Guilherme asks for, and ask before adding features.

@AGENTS.md

## Stack

- Next.js 16 (App Router, `src/`, `cacheComponents` on), React 19, TypeScript.
- UI: HeroUI v3 (`@heroui/react`, React Aria) on Tailwind v4, lucide icons, eight classic color themes in `globals.css` that follow system light/dark, plus nine joke themes with their own fonts and CSS effects in `fun-themes.css` that ignore it (list in `src/lib/themes.ts`; `data-color` on `<html>`, saved in `localStorage`, picked in Settings). No shadcn/ui, no Mantine.
- Page changes animate with React `<ViewTransition>` in `(app)/layout.tsx`.
- Database: Neon Postgres through Drizzle ORM over `postgres.js` (v3; v4 breaks drizzle-kit).
- Server Components and Server Actions only. API routes only for what comes from outside: the return from Google and the cron.

## Layout

Layers, each one calling only the next: page or component -> `src/actions` (only to change data) -> `src/server/services` -> `src/server/data`. Pages read straight from the services. ESLint blocks `drizzle-orm` and `src/server/data` (except types) in `src/app`, `src/components` and `src/actions`.

- `src/actions/`: server actions, by subject. They only check the session, read the form, call a service and refresh (`changed()`) or redirect. No rules and no queries.
- `src/server/services/`: the rules. They take the `userId` first and never read forms. A plain query that a page needs is re-exported from here.
  - `auth.ts`: login, users, password, `currentUser()` (one query per request, shared by the layout and the page) and `requireUser()`.
  - `students.ts`, `classes.ts`: every change writes a row to `logs`.
  - `class-list.ts`: `classList()`, classes ready to show. `schedule.ts`: `fillSchedules()` turns weekly slots into classes from the student's start date up to the end of next month (pages call it before reading classes), `findConflicts()` and `findClassConflicts()`.
  - `history.ts`: `log()` saves a message key plus values, so History is translated by `logText()` (old rows are plain text). `google.ts`: Google Calendar sync.
- `src/server/data/`: `schema.ts` (Drizzle tables: users, sessions, login_failures, students, classes, google_deletions, meetings, logs, sync_logs), `db.ts` (client) and all the queries, by subject.
- `src/lib/time.ts`: all dates are shown and entered in `APP_TIMEZONE` (default America/Sao_Paulo).
- `src/messages/{en,pt,es}.ts`: every text shown to the user. Never hardcode UI text: add a key to all three (TypeScript checks it). `"one|many"` is picked by `{n}`.
- `src/lib/lang.ts`: `getI18n()` for server code (Settings choice in the `lang` cookie, else the browser language, else English). Client components use `useI18n()` from `src/components/i18n.tsx`.
- `src/app/c/[token]/`: public read-only calendar of one student.
- `src/lib/password.ts`: scrypt hash and verify.
- `src/app/login/`: login page.
- `src/app/(app)/`: pages behind login (Today, Calendar, Students, History, Users, Settings). `layout.tsx` checks the session and renders the sidebar / mobile bottom bar (`nav.tsx`).
- `src/components/`: `ui.tsx` (Field, Choice, Submit, FormModal), `class-item.tsx` (class details modal and actions), `schedule-form.tsx` (weekly schedule with conflict check), `when-modal.tsx` (day and time picker with conflict check), `meet.tsx` (create meeting, class Meet link, student link), `day-list.tsx` (classes grouped by day, on Today and the calendar's Agenda), `search-list.tsx` (instant search on Students, History and Users, 50 items per page), `student-fields.tsx` (student form, phone with country flag), `theme-picker.tsx`, `bits.tsx`.
- `scripts/create-user.mjs`: creates a user from the command line.

## Auth rules

- Email + password login. Users have name, email, password.
- Only logged-in users can register other users. No public sign-up, no password reset. Users change their own password in Settings, which logs out their other devices.
- Sessions never expire (token in an httpOnly cookie, row in `sessions`).
- Brute force: 5 failed logins per email or IP lock login for 15 minutes.
- Each student belongs to the user who created it (`students.user_id`); users only see their own students.

## Commands

- `npm run dev`: start locally (http://localhost:3000).
- `npm run db:generate -- --name what_changed`: after changing `src/server/data/schema.ts`, creates the migration in `drizzle/`. Read the SQL and commit it together; CI fails if it is missing.
- `npm run db:migrate`: applies the migrations not applied yet. Vercel runs it before each production build (`vercel-build`), and a failed migration stops the deploy. The old version is still online meanwhile, so only add things; remove a column in a later deploy. Never use `drizzle-kit push`: on the real database it offers to truncate `students`.
- `npm run create-user -- email password "Name"`: create a user.
- `npm run lint`, `npm test`, `npm run build`: checks before pushing. CI runs all of them on every push. `vercel-build` runs lint and tests before the migrations and the build, so nothing goes online when they fail. Only `main` is deployed: previews are off in `vercel.json`.

`DATABASE_URL` lives only in `.env.local` (gitignored). Vercel needs it too, or the build fails with "reading 'options'". Never commit it; the repo is public.

## How to write code here

- Simplest code possible, with as few lines as possible. No extra abstractions, helpers or config.
- No AI slop: no filler comments, no boilerplate, no unused code, no generic placeholder UI.
- UI must be simple, clean and easy on the eyes, but not look like a generic template.
- Most operations should take 3-4 clicks at most. Prefer forms and lists on the same page.
- Performance matters: fewer queries, `Promise.all` for the ones that do not depend on each other, no client JS unless needed, no heavy dependencies.

## Scheduling rules

- A student has weekly slots (day + time), a start date and class length. There are no plans.
- Each class has an optional subject, topic and notes. "Done" opens a modal to fill them; when the schedule changes, they move to the new classes in order.
- The student form asks for name, email and phone (both optional). `phone` is saved with its country code (`+55 (11) 98765-4321`) and used by the WhatsApp confirmation message in `whatsappLink()`.
- Saving a schedule opens a modal: the first time it asks for the start date on a calendar, later it warns that future classes will change. If it overlaps another student's classes, nothing is saved until they pick "Confirm anyway".
- Rescheduling, make-ups and new classes all use `WhenModal` (calendar + time) and `findClassConflicts()`: on overlap nothing is saved until "Confirm anyway".
- Students can be deactivated on their page (`students.active`): they leave the lists, Today and the calendar, keep their history, and get their weekly classes back when activated.
- Classes repeat weekly until the schedule changes. Saving a schedule deletes future untouched regular classes and regenerates them; moved, extra and make-up classes stay.
- Status: scheduled, done, missed (class lost, no make-up), makeup (gives the student a credit to schedule a make-up later, used once a class with `makeup_of` exists). Missed and makeup don't count in the month's classes.
- The calendar has Day, Week (default), Month and Agenda (30 days) views, set by `?view=` and `?date=`. Every view must fit a 360px wide phone without sideways scrolling.

## Class rows

- `ClassRow` (Today, Agenda and the student page) shows one class per line: status, WhatsApp, "Dar aula" (opens the Meet; without a link on the page, fetches or creates it on click), "Marcar como aula dada" and three dots for the details modal. On narrow rows the buttons go to a second line.

## Google Meet

- Needs `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `CRON_SECRET`. All Google calls run on the server (`src/server/data/google-api.ts`, tests beside it); the browser never gets a token.
- Connecting: `connectGoogle()` redirects to Google, which returns to `src/app/api/google/route.ts`. The refresh token is saved in `users.google_token`, encrypted with a key made from the client secret (changing the secret means connecting again), together with the language used in event titles. Never log it or send it to the client.
- Trying again reuses the same event id, so Google never gets a second event.
- Every future class gets a Meet link from the sync, saved in `classes.meet_link`. A link already in the event is reused, never replaced.
- Every class is an event in the user's Google Calendar, one way (app to Google). The queue is in the database: classes whose `google_synced` (what Google has now) differs from what it must show, plus `google_deletions` for deleted classes. Several changes to one class are sent once. Missed, make-up and deactivated students' classes are removed from Google.
- The job is `syncUser()` in `src/server/services/google.ts`: 25 events per batch, at most 2 per second (Google refuses fast changes to one calendar; `call()` tries again after 1, 2 and 4 seconds), one job per user (advisory lock), one `sync_logs` row per class sent or failed, shown in History under "Google Calendar". Actions that change students or classes call `changed(userId)`, which runs it after the answer is sent. `src/app/api/sync/route.ts` runs it for everyone once a day (Vercel cron in `vercel.json`), for what failed and for new months.
- When Google revokes the access, the token is erased and a notice asks to connect again. Code that deletes classes must call `deleteEvents()`.
- The student is a guest of the event when they have an email, and gets Google's emails about new, changed and cancelled classes.
- `users.google_email` is the Google account in use, shown in Settings. Connecting another account is refused; "Use another account" there switches (`switchGoogleAccount()`), which creates every future class again in the new calendar.
- `/c/<students.share_token>` is public: show only day, time and Meet link, never notes, email or phone. Inactive students get a 404.

## HeroUI with Server Components

- HeroUI components are client components. In server files use flat exports (`CardRoot`, `CardContent`), not `Card.Content`.
- A `<form>` inside `ModalDialog` needs `className="flex min-h-0 flex-col"`, or tall modals are cut off on phones instead of scrolling.
- For links styled as buttons, use `buttonVariants()` from `@heroui/styles` on a Next `<Link>`.
- The root layout wraps children in `<Suspense>` so request-time pages build with `cacheComponents`.

## Testing

- Keep testing during development minimal to save tokens: lint and build, plus a quick check of the changed page when needed.
- Real test coverage belongs in CI pipelines.
