# Meeting Scheduler

## Setup

1. Put the Neon connection string in `.env.local`:
   `DATABASE_URL=postgresql://...`
   To create Google Meet links, also add the OAuth web client ID:
   `NEXT_PUBLIC_GOOGLE_CLIENT_ID=...apps.googleusercontent.com`
2. Create the tables, then the first user:
   `npm run db:migrate`
   `npm run create-user -- you@example.com your-password "Your Name"`
3. `npm run dev` and log in at http://localhost:3000/login

Logged-in users can register other users from the top bar. Sessions never expire. Login is locked for 15 minutes after 5 failed attempts per email or IP.
