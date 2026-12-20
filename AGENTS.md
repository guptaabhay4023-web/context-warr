# Context War — project rules

- The decision engine in `src/lib/engine/` stays pure TypeScript with no I/O, secrets, or randomness.
- The public API routes (`/api/context-war` and `/api/public/context-war`) return only `{ decision, evidence }` and do not read or write saved data.
- Saved records are accessed only from server-side functions through the Supabase server client. Never import the server client into browser code.
- Keep Supabase secret keys unprefixed (for example `SUPABASE_SECRET_KEY`). Never use a `VITE_` prefix for a secret.
- The four application tables are protected by Row Level Security and are not granted to `anon` or `authenticated`; trusted server functions use the Supabase secret key.
