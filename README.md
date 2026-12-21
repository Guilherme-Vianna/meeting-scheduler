# Meeting Scheduler

## Setup

1. Put the Neon connection string in `.env.local`:
   `DATABASE_URL=postgresql://...`
2. Create the tables and the first user:
   `npm run setup -- you@example.com your-password`
3. `npm run dev` and log in at http://localhost:3000/login

Logged-in users can register other users from the top bar. Sessions never expire. Login is locked for 15 minutes after 5 failed attempts per email or IP.
