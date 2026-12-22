# Meeting Scheduler

## Setup

1. Put the Neon connection string in `.env.local`:
   `DATABASE_URL=postgresql://...`
   For Google Calendar and Meet, also add the OAuth web client and a random password for the daily job:
   `NEXT_PUBLIC_GOOGLE_CLIENT_ID=...apps.googleusercontent.com`
   `GOOGLE_CLIENT_SECRET=...`
   `CRON_SECRET=...` (letters and numbers only)
   In Google Cloud, add `http://localhost:3000/api/google` and `https://your-domain/api/google` as authorized redirect URIs, and publish the app: in "Testing", Google drops the access after 7 days.
2. Create the tables, then the first user:
   `npm run db:migrate`
   `npm run create-user -- you@example.com your-password "Your Name"`
3. `npm run dev` and log in at http://localhost:3000/login

Logged-in users can register other users from the top bar. Sessions never expire. Login is locked for 15 minutes after 5 failed attempts per email or IP.
