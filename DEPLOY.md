# Deploying NovaBank FraudGuard (free tier)

| Part | Host | Notes |
|---|---|---|
| Backend (Flask + Socket.IO + SQLite) | Render free web service | Sleeps after 15 min idle; first request takes ~50 s |
| Frontend (React) | Vercel | Root directory `frontend` |

You don't need a database account. The deployed backend uses SQLite on Render's temporary disk, and `AUTO_SEED=true` refills the demo data whenever the service starts. Each wake-up or deploy starts with fresh demo data. Changes made during a session last until the service sleeps. Logins reset at the same time.

Local development still uses MySQL from `backend/.env`. Nothing changes there.

**Before a demo:** open `https://<service>.onrender.com/api/health` about a minute early to wake the backend.

## 1. Push to GitHub
Create an empty GitHub repo without a README, then run:
```powershell
git remote add origin https://github.com/<your-username>/fraudguard.git
git push -u origin main
```

## 2. Backend: Render
1. Sign in to https://render.com with GitHub.
2. Choose **New → Blueprint** and pick the repo. It reads `render.yaml`.
3. When prompted, set `GEMINI_API_KEY`. Leave it blank to deploy without the chatbot.
4. When it's live, open `https://<service>.onrender.com/api/health`. It should return `{"ok": true, ...}`.

## 3. Frontend: Vercel
1. Sign in to https://vercel.com with GitHub.
2. Choose **Add New → Project**, pick the repo and set **Root Directory** to `frontend`. Vite is auto-detected.
3. Add the environment variable `VITE_API_URL=https://<service>.onrender.com` (no trailing slash).
4. Deploy. `frontend/vercel.json` makes page reloads on routes like `/cards` work.

If you change `VITE_API_URL` later, redeploy. Vite bakes it in at build time.

## Demo logins
- Customer: `alex` / `alex123`
- Admin: `admin` / `admin123`
- OTP for step-up verification: `123456`
