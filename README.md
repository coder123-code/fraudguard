# NovaBank FraudGuard

A full-stack demo of a fictional online bank, **NovaBank**. Customers can check balances, send money and make card purchases. A rule-based fraud engine screens every transaction in real time, and suspicious ones raise live alerts for both the customer and a fraud-analyst console.

> NovaBank is fictional. All names, cards and money are fake. Card numbers are always masked.

| Layer | Stack |
|---|---|
| Frontend | React 18 + Vite, Tailwind CSS, Framer Motion, Recharts, React-Leaflet (OpenStreetMap tiles), react-globe.gl, socket.io-client, lucide-react, lottie-react, React Router v6, Axios |
| Backend | Python 3.10+, Flask, Flask-SQLAlchemy + PyMySQL, Flask-SocketIO (threading), Flask-CORS, python-dotenv, Faker, Google Gen AI SDK (Gemini chatbot) |
| Database | MySQL 8, database `fraudguard` |

---

## Prerequisites

- Python 3.10 or newer
- Node.js 18 or newer, plus npm
- MySQL 8.x running locally
- *(Optional)* A Gemini API key from https://aistudio.google.com/apikey, to enable the Nova chatbot

## 1. Create the database

```sql
CREATE DATABASE fraudguard;
```

For example: `mysql -u root -p -e "CREATE DATABASE fraudguard;"`

## 2. Backend setup

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate      macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # then edit DATABASE_URL with your MySQL user/password
python seed.py              # drops + recreates all tables and loads demo data
python app.py               # API + Socket.IO on http://localhost:5000
```

`backend/.env`:

```env
DATABASE_URL=mysql+pymysql://root:password@localhost:3306/fraudguard
SECRET_KEY=change-me
GEMINI_API_KEY=               # optional; without it the chatbot says "not configured"
GEMINI_MODEL=gemini-3.5-flash-lite
```

Run the tests (no MySQL needed; they use pure functions and in-memory SQLite):

```bash
pytest
```

## 3. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5000
npm run dev                 # http://localhost:5173
npm run build               # production build into dist/
```

## Demo credentials

| Role | Username | Password | Lands on |
|---|---|---|---|
| Customer (Alex Carter, Chennai) | `alex` | `alex123` | `/dashboard` |
| Fraud analyst | `admin` | `admin123` | `/admin` |

The one-time passcode (OTP) for step-up verification is always **`123456`**.

---

## Fraud rules

Each rule is a separate pure function, `rule(txn, user, context) -> (fired, detail)`, in `backend/fraud/rules.py`. The engine (`backend/fraud/engine.py`) reloads weights, thresholds and enabled flags from the `fraud_rules` table on every transaction, so Rule Builder edits apply to the very next payment.

| Code | Fires when | Default weight |
|---|---|---|
| `AMOUNT_SPIKE` | amount > 5× the customer's 30-day average | 30 |
| `VELOCITY` | more than 5 transactions in the last 2 minutes | 25 |
| `IMPOSSIBLE_TRAVEL` | more than 500 km from the previous transaction within 1 hour (haversine) | 40 |
| `CARD_TESTING` | 3 or more transactions under $2 within 10 minutes | 35 |
| `NEW_DEVICE` | device ID or IP never seen for this customer, or the device is untrusted | 15 |
| `ODD_HOURS` | made between 01:00 and 05:00 local time | 10 |
| `HIGH_RISK_MERCHANT` | category is crypto, gambling, gift_cards or wire_service | 20 |
| `NEW_PAYEE_LARGE` | payee added less than 24 h ago AND amount > $1,000 | 25 |
| `COUNTRY_MISMATCH` | country ≠ home country and no active travel notice | 20 |
| `BLACKLIST` | merchant or IP is on the blacklist | 100 |

**Risk score** = sum of the weights of fired rules, capped at 100.

| Score | Decision | Effect |
|---|---|---|
| < 30 | `ALLOW` | completed; balance deducted |
| 30–60 | `OTP_REQUIRED` | pending; OTP `123456` gives `APPROVED_AFTER_OTP`; 3 wrong tries give `OTP_FAILED` |
| > 60 | `BLOCKED` | declined; balance unchanged |

Some transactions are blocked whatever their score, with a clear reason:
- the card is frozen
- the card's daily limit would be exceeded
- international payments are off and the transaction is foreign
- online payments are off and the purchase is online
- the balance is insufficient

When a transaction scores 30 or more, the engine:
- saves the rule hits, each with a human-readable detail
- creates an alert (30–60 medium, 61–85 high, above 85 critical)
- emits `fraud_alert` to the rooms `user_<id>` and `admins`
- writes an audit-log entry

Every transaction also emits `new_transaction` to `admins` for the live feed.

---

## 2-minute demo script

Open two browser windows side by side, for example one normal window and one private window.

1. **(0:00) Landing page.** Open http://localhost:5173. Scroll through *How we protect you* and play the explainer.
2. **(0:15) Customer.** In window A, sign in as `alex` / `alex123`, and allow location access when the browser asks. The top bar shows your real city, and the dashboard shows the count-up balance, spending charts and recent transactions.
3. **(0:30) Analyst.** In window B, sign in as `admin` / `admin123`. The overview shows the 3D globe, the live feed and KPI tiles.
4. **(0:40) Step-up transfer.** In A, go to **Transfer**. Pick **Riley Brooks** (added 3 hours ago) and send **$1,500**. The result modal shows the risk gauge (55) and the rules fired (*Amount spike*, *New payee, large*). Enter OTP `123456` to complete it. In B, the transfer and its alert appear live.
5. **(1:00) Attack.** In B, open **Attack simulator**, keep *Alex Carter* selected, and click **Impossible travel**. Window A gets a red toast with a chime, and the bell count rises. Window B shows the animated log and an admin toast.
6. **(1:20) Customer response.** In A, open **Alerts**. Each alert shows a mini map and its rules. Click **No, freeze my card**. The **Cards** page now shows the card frozen.
7. **(1:35) Triage.** In B, open the **Case queue** and click the newest case. The drawer shows the map, rules, timeline and notes. Click **Mark fraud**.
8. **(1:45) Tune a rule.** In **Rule builder**, drag *High-risk merchant* to weight 45. In A, open **Simulate purchase** and pick the **Crypto** preset. It now needs an OTP.
9. **(1:55) Account takeover.** Click **Full account takeover** for a critical, score-100 block. If an API key is configured, ask Nova *"Why was my payment blocked?"*

---

## Project structure

```
fraudguard/
├── backend/
│   ├── app.py              create_app, Socket.IO handlers, blueprints
│   ├── config.py           .env loading
│   ├── extensions.py       db, socketio
│   ├── auth.py             hardcoded credentials, in-memory tokens, @require_role
│   ├── models/             SQLAlchemy models (all tables)
│   ├── routes/             auth, user, transactions, cards, alerts, admin, chat
│   ├── fraud/              rules.py (10 pure rules), engine.py, geo.py (haversine)
│   ├── simulator/          scenarios.py (8 attack scenarios)
│   ├── chatbot/            agent.py (Claude tool-use loop), tools.py, faq.py
│   ├── seed.py             demo data
│   └── tests/              test_rules.py (each rule + thresholds), test_engine.py
└── frontend/src/
    ├── api/                axios client, socket client
    ├── context/            AuthContext, AlertContext (socket, toasts, bell count)
    ├── components/         Sidebar, Topbar, ChatPanel, AlertToast, RiskGauge, CreditCard3D,
    │                       TxnMap, Globe, StatTile, TxnResultModal, ExplainerPlayer, ...
    ├── pages/              Landing, Login, user/*, admin/*
    └── lib/                formatting, palettes, nav helpers
```

## API overview (prefix `/api`)

- **Auth:** `POST /login`, `POST /logout`, `GET /me`
- **User:**
  - `GET /dashboard`, `GET /accounts`
  - `GET|POST /transactions` (filters: `search`, `category`, `decision`, `from`, `to`)
  - `POST /transactions/<id>/verify-otp`
  - `GET|POST /payees`
  - `GET /cards`, `PATCH /cards/<id>`
  - `GET /alerts`, `POST /alerts/<id>/respond`
  - `GET|POST|DELETE /travel-notices`
  - `GET /devices`, `PATCH /devices/<id>`
  - `GET /login-activity`
  - `POST /chat`, `GET|DELETE /chat/history`
- **Admin:**
  - `GET /admin/stats`, `GET /admin/globe`, `GET /admin/transactions`
  - `GET /admin/alerts`, `GET|PATCH /admin/alerts/<id>`
  - `GET /admin/rules`, `PATCH /admin/rules/<id>`
  - `GET|POST|DELETE /admin/blacklist`
  - `GET /admin/customers`, `GET /admin/customers/<id>`
  - `GET /admin/audit-log`
  - `GET /admin/simulate/scenarios`, `POST /admin/simulate`
- **Socket.IO:** the client connects with `auth: { token }`. The server joins it to `user_<id>` or `admins`. Events: `fraud_alert`, `new_transaction`, `transaction_updated`, `alert_updated`.

---

## Design decisions and notes

- **Auth is intentionally minimal.** There are two hardcoded logins and random tokens kept in an in-memory dict. Restarting the backend signs everyone out; the frontend then redirects to `/login`.
- **Odd hours.** The rule uses the server's local clock. The simulator and the *Simulate purchase* page can pass `local_hour` to demo a 3 AM payment at any time of day.
- **New device.** The rule also fires for known but **untrusted** devices. Answering "Yes, it was me" on an alert trusts that device, which makes the feedback loop visible.
- **Amount spike** needs at least 3 completed transactions in the last 30 days, so brand-new customers aren't flagged on their first purchase.
- **Simulator realism.** Scenarios go through the real engine, so running several back-to-back compounds signals, for example a Lagos purchase followed by an SF purchase triggers impossible travel. Before each run, the simulator unfreezes the target's card, raises its daily limit to $10,000 and tops up checking below $8,000. This keeps the demo repeatable, and each change is logged as `SIMULATOR_PREP`.
- **Daily limit** counts completed and pending card transactions since midnight UTC.
- **Chatbot.** Nova uses Google Gemini (`gemini-3.5-flash-lite` by default; change it with `GEMINI_MODEL`) through the `google-genai` SDK, with a manual function-calling loop. Each answer usually takes two model calls, so replies take about 10–25 seconds. Older models such as `gemini-2.5-flash` and `gemini-2.5-flash-lite` are refused for new API keys. Every tool is scoped to the logged-in user, and none can move money. `freeze_card` and `unfreeze_card` are enforced server-side: they only run when the customer's latest message starts with "yes". Without `GEMINI_API_KEY` the endpoint returns a friendly "not configured" reply.
- **Media.** The hero uses a free Mixkit stock video (override it with `VITE_HERO_VIDEO_URL`) over an animated-gradient fallback. The explainer "video" is a scripted Framer Motion sequence built from live app components, so it needs no external media. The landing-page Lottie shield is hand-authored in `components/shieldLottie.js`.
- **Charts.** Category colors use a colorblind-checked categorical palette validated against the navy surface. Decision colors (green, amber, red) are reserved for allow, OTP and block.
- **Globe and three.js.** globe.gl imports `three`, `three/webgpu` and `three/tsl`. `vite.config.js` dedupes `three` and pre-bundles those entry points together. Without that, the dev server can inline duplicate three cores and the globe renders blank.
- **Real location.** The frontend reads the device position with the browser's Geolocation API (`navigator.geolocation`), then turns it into a city name with BigDataCloud's free, keyless reverse-geocoding endpoint. If permission is denied or unavailable, it falls back to St. Joseph's College of Engineering, OMR, Chennai (12.8698, 80.2187). Transfers and "My location" purchases are tagged with this position, so the impossible-travel and country checks use where you really are. Security Center → *Your location* → **Set as home** saves it as the customer's home (`PATCH /api/me/home`). Alex is seeded with a Chennai home.
- **Maps** use Leaflet (open source, free) with OpenStreetMap's standard tiles. No API key is needed, only the on-map attribution. A CSS filter (`.map-tiles-dark` in `index.css`) darkens just the tile images to match the theme. CARTO's dark tiles were dropped because they now require an API key.
- **Login activity** in the Security Center combines your real logins (from the audit log) with a few illustrative historical entries.
