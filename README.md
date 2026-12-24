# PipJournal web app
Frontend: `public/`. Backend: `api/` (Vercel functions). Database: Postgres (`schema.sql`).

## Run locally (Node 20+)
    npm install
    npm run dev      # http://localhost:3000

## Deploy to Vercel
1. `npx vercel` to create the project.
2. In the Vercel dashboard, open Storage, add a Postgres database (Neon) and connect it to the project. This sets `DATABASE_URL`.
3. Run `schema.sql` in the database's SQL editor.
4. Add an environment variable `SESSION_SECRET` with a long random value (`openssl rand -base64 32`).
5. `npx vercel --prod`

## Not included yet
Password reset, email verification, and a signup limit (anyone with the link can create an account).
If two devices edit the same trade, the last save wins.
