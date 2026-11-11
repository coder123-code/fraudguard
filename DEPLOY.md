# Deploying NovaBank FraudGuard (free tier)

| Part | Host | Notes |
|---|---|---|
| Database | TiDB Cloud Serverless (MySQL-compatible) | Free tier, TLS required |
| Backend (Flask + Socket.IO) | Render free web service | Sleeps after 15 min idle; first request takes ~50 s |
| Frontend (React) | Vercel | Root directory `frontend` |

Tokens live in memory, so users must sign in again whenever the Render service restarts or wakes up.

## 1. Database: TiDB Cloud
1. Sign up at https://tidbcloud.com and create a **Serverless** cluster.
2. Open **Connect** and choose the **General** connection type. Generate a password and note the host, port (4000), user and password.
3. In the SQL editor, run `CREATE DATABASE fraudguard;`
4. Build the URL. Percent-encode any `@` in the password as `%40`:
   ```
   mysql+pymysql://<user>:<password>@<host>:4000/fraudguard
   ```
5. Seed it once from your machine, in `backend/`:
   ```powershell
   $env:DATABASE_URL="mysql+pymysql://..."; $env:DB_SSL="true"; python seed.py
   ```
   Close the terminal afterwards so that local runs go back to `.env`.

## 2. Backend: Render
1. Push this repo to GitHub.
2. In Render, choose **New → Blueprint** and pick the repo. It reads `render.yaml`.
3. When prompted, set `DATABASE_URL` (from step 1) and `GEMINI_API_KEY`.
4. When it's live, open `https://<service>.onrender.com/api/health` to check it.

## 3. Frontend: Vercel
1. In Vercel, choose **Add New → Project**, pick the repo and set **Root Directory** to `frontend`. Vite is auto-detected.
2. Add the environment variable `VITE_API_URL=https://<service>.onrender.com` (no trailing slash).
3. Deploy. `frontend/vercel.json` makes page reloads on routes like `/cards` work.

If you change `VITE_API_URL` later, redeploy. Vite bakes it in at build time.
