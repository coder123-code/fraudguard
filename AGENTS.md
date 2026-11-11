# AGENTS.md

Guidance for coding agents working in this repository.

## What this is
NovaBank FraudGuard is a demo bank with a rule-based fraud engine.
- **Backend:** Flask + MySQL + Socket.IO, in `backend/`.
- **Frontend:** React + Vite + Tailwind, in `frontend/`.
- **Product spec and demo script:** `README.md`.

## Hard constraints
- Stack is fixed: JavaScript (no TypeScript), Flask, MySQL via PyMySQL, Flask-SocketIO with `async_mode="threading"`.
- Never add Kafka, Redis, Celery, SMTP/email, JWT libraries, ML models or TypeScript.
- Auth stays two hardcoded users (`admin`/`admin123`, `alex`/`alex123`) with in-memory tokens. Use the `@require_role` decorator in `backend/auth.py`.
- The fraud engine runs synchronously inside `POST /api/transactions`. No queues.
- The brand is the fictional "NovaBank". Never imitate a real bank. Card numbers are always masked.

## Commands
```bash
# backend (from backend/)
pip install -r requirements.txt
python seed.py          # drops + recreates tables; prints demo credentials
python app.py           # :5000
pytest                  # rules + engine tests; no MySQL needed

# frontend (from frontend/)
npm install
npm run dev             # :5173
npm run build
```
To run the backend without MySQL during development, set `DATABASE_URL=sqlite:///path/to/fg.db` before `seed.py` and `app.py`.

## Where things live
- **Rules:** `backend/fraud/rules.py`. Every rule is a pure `rule(txn, user, context) -> (fired, detail)` function with no DB access. Defaults are in `DEFAULT_THRESHOLDS` and `RULE_META`.
- **Engine:** `backend/fraud/engine.py`.
  - `build_context` precomputes everything the rules need from the DB.
  - `process_transaction` scores, persists, creates the alert and emits socket events.
  - `verify_otp` handles step-up verification.
- **Attack simulator:** `backend/simulator/scenarios.py`. Each scenario is a generator of steps, run through the real engine.
- **Chatbot:** `backend/chatbot/`. `agent.py` holds the manual Gemini function-calling loop (google-genai; function results go back as role `user`); `tools.py` holds the user-scoped tools. Tools must never move money.
- **Location:** `frontend/src/context/LocationContext.jsx` reads browser geolocation, reverse-geocodes it, and falls back to St. Joseph's College of Engineering, Chennai. Attach it to transactions with `txnLocation(location)`.
- **Frontend data layer:** `src/api/client.js` (axios, adds the Bearer token) and `src/context/AlertContext.jsx` (socket, toasts, bell count, `useSocketEvent`).
- **Shared UI primitives:** `src/components/ui.jsx`. Formatting, decision colors and the categorical palette are in `src/lib/format.js`.

## Conventions
- **New rules:** add the function plus a `RULES` entry and a `RULE_META` row. Add a firing and a non-firing test in `tests/test_rules.py`, then reseed so a `fraud_rules` row exists.
- **Rule detail strings** are shown to customers. Write them as plain English with concrete numbers, e.g. "Amount is 8.2x your 30-day average ($48.10)".
- **Timestamps** are stored as naive UTC and serialized with a trailing `Z` via `models.iso()`.
- **Audit log:** write an entry with `models.audit(actor, action, target, details)` for every state-changing action.
- **Frontend styling:** keep to the existing glass and indigo/violet/cyan language. Decision colors are reserved: green = allow, amber = OTP, red = block.
- **Chart category colors** come from `CATEGORY_COLORS`, in fixed slot order. Non-core categories fold into "Other".
- **Pages are lazy-loaded** in `App.jsx`. Every page needs a skeleton loading state and an empty state.
