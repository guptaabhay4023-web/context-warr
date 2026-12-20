# Context War — Deploy Guide (Hinglish)

Ye ZIP Lovable Cloud se independent setup ke liye prepare ki gayi hai. App ka database tumhare apne Supabase project par chalega, aur website Vercel par host hogi.

## A. ZIP open karo

1. ZIP extract karo.
2. Extracted `context-war` folder ko VS Code mein **File → Open Folder** se open karo.
3. Terminal mein confirm karo ki current folder wahi hai jahan `package.json` hai.

## B. Local Supabase keys ek baar set karo

1. VS Code terminal mein run karo:

   ```powershell
   Copy-Item .env.example .env
   ```

2. `.env` file open karo.
3. Supabase Dashboard → Project Settings → API Keys se **Publishable key** copy karo. Use `SUPABASE_PUBLISHABLE_KEY` aur `VITE_SUPABASE_PUBLISHABLE_KEY` dono jagah paste karo.
4. Usi page se **Secret key** copy karo. Use sirf `SUPABASE_SECRET_KEY` mein paste karo.
5. `SUPABASE_URL` aur `VITE_SUPABASE_URL` mein project URL pehle se bhara hua hai. Dashboard ka URL alag ho toh dono ko wahi set karo.
6. `Ctrl + S` dabao.

**Secret key kabhi `VITE_` ke saath mat likhna.** Screenshot, GitHub, chat ya frontend code mein secret key share mat karna.

## C. Database check

Supabase SQL Editor mein `drizzle/migrations/0000_create_context_war_tables.sql` ek baar run hona chahiye. Isse ye 4 tables banti hain:

- `analysis_cases`
- `case_documents`
- `analysis_results`
- `test_runs`

Table Editor mein chaaron tables dikhni chahiye. Agar migration pehle successfully run ho chuki hai, dobara run karne ki zaroorat nahi.

## D. Local run aur production build

```powershell
bun install
bun run dev
```

Browser mein `http://localhost:8080` open karo. Database connection verify karne ke liye `/api/health` open karo. Successful response:

```json
{"status":"ok","database":"connected"}
```

Uske baad:

```powershell
bun run typecheck
bun run test
bun run build
```

Build ya tests fail hon toh deploy se pehle error fix karo.

## E. GitHub par safe upload

1. GitHub par **Private** repository banao.
2. VS Code terminal mein check karo ki `.env` ignore ho rahi hai:

   ```powershell
   git check-ignore .env
   ```

   Output mein `.env` aana chahiye. Agar nahi aata toh `git add` mat chalana.

3. Phir run karo:

   ```powershell
   git init
   git add .
   git commit -m "Prepare Context War for production"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/context-war.git
   git push -u origin main
   ```

   GitHub URL mein apna username aur repository URL daalna.

## F. Vercel par deploy

1. https://vercel.com/new open karo aur GitHub se sign in karo.
2. `context-war` repository import karo.
3. Framework preset **TanStack Start** rehna chahiye. `vercel.json` is setting ko define karta hai.
4. Vercel Project → Settings → Environment Variables mein ye 5 variables add karo:

   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

5. `SUPABASE_SECRET_KEY` ko Production, Preview aur Development envs mein server-side variable ke roop mein add karo. Iska naam `VITE_` se start nahi hona chahiye.
6. Deploy click karo.
7. Live URL par `/api/health` check karo. `database: connected` aana chahiye. Phir Overview, Playground, Test Lab aur Document Explorer manually test karo.

Vercel mein environment variables ek baar save ho jaane ke baad har normal code deployment par dobara copy-paste nahi karne padte. Variable change karne par naya deployment trigger karna hota hai.

## Note

Is ZIP mein `.env` intentionally nahi hai, kyunki usmein private keys hoti hain. `.env.example` se apna local `.env` banao. `bun install`, tests aur build is environment mein run nahi ho paaye kyunki package registry connection timeout ho gaya; apne VS Code mein commands chala kar confirm karna zaroori hai.
