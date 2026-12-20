# Context War

Evidence-based placement intelligence built with TanStack Start, React, TypeScript, and Supabase.

## Requirements

- Bun (the project includes `bun.lock`)
- A Supabase project that you control

## 1. Configure Supabase

This project stores saved analyses in four tables: `analysis_cases`, `case_documents`, `analysis_results`, and `test_runs`.

1. Open your Supabase project and go to **SQL Editor**.
2. Create a new query and run the complete contents of `drizzle/migrations/0000_create_context_war_tables.sql`.
3. In **Project Settings → API Keys**, copy the **Publishable key** and the **Secret key**. The Secret key is server-only.

The migration enables Row Level Security and does not grant table access to `anon` or `authenticated`. The application reads and writes saved data only from server functions using the server Secret key.

## 2. Configure local environment

Copy `.env.example` to `.env` and replace the placeholders:

- `SUPABASE_URL`: your Supabase Project URL.
- `SUPABASE_PUBLISHABLE_KEY`: your Supabase Publishable key.
- `SUPABASE_SECRET_KEY`: your Supabase Secret key. Keep it private; never prefix it with `VITE_`.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`: repeat the URL and Publishable key for the browser client.

The `.env` file is ignored by Git. Do not commit it or share screenshots containing the Secret key.

## 3. Install and run locally

```bash
bun install
bun run dev
```

Open `http://localhost:8080`.

Run the production build locally before deployment:

```bash
bun run build
```

## 4. Deploy to Vercel

1. Push this project to a **private** GitHub repository. Confirm `.env` is ignored before running `git add .`.
2. Import the repository at https://vercel.com/new.
3. Keep the Framework Preset as **TanStack Start** (also declared in `vercel.json`).
4. In Vercel → Project → Settings → Environment Variables, add the five variables listed below for Production, Preview, and Development as needed.
5. Deploy, then open the deployment URL and verify `/api/health` returns `{"status":"ok","database":"connected"}`. Also test the Overview, Playground, Test Lab, Document Explorer, and `/api/context-war`.

Required Vercel environment variables:

| Name | Value | Exposure |
| --- | --- | --- |
| `SUPABASE_URL` | Supabase Project URL | Server |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase Publishable key | Server |
| `SUPABASE_SECRET_KEY` | Supabase Secret key | Server only |
| `VITE_SUPABASE_URL` | Supabase Project URL | Browser-safe |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Publishable key | Browser-safe |

After changing Vercel environment variables, redeploy so the new deployment receives them. You do not need to re-enter keys for every visit or ordinary code update; keep the same values configured in the Vercel project.

## Database migration with Drizzle (optional)

The included SQL migration is the simplest initial setup. If you use Drizzle Kit directly, set `SUPABASE_DB_URL` locally to your private PostgreSQL connection string before running Drizzle commands. Never commit that connection string.

## Security notes

- `SUPABASE_SECRET_KEY` is a privileged server key. Never place it in a `VITE_` variable, source file, Git repository, or browser code.
- Keep `.env` private. Only `.env.example` belongs in Git.
- The public API endpoints intentionally do not read or write saved records; persistence happens in server functions.
