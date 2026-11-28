# AshaVani 🎙️

**Offline-first, hands-free voice field logger for India's ASHA and Anganwadi frontline health workers.**

> Built for Scaler × Wispr Flow Hackathon Round 2 — Healthcare Access

---

## Quick Start

### Docker (recommended)

```bash
docker compose up --build
# → Open http://localhost:8080
```

No `.env` file, no API keys, no build step required.

### Local (Node ≥ 18)

```bash
# Just serve the app/ folder with any static server:
npx serve app -l 3000
# → Open http://localhost:3000
```

### Run Tests

```bash
npm test
```

---

## How It Works

### Step 1 — Capture
Worker speaks:
> "Sunita Devi, Ward 4, saatwan mahina. BP 140 by 90, pair mein sujan hai. Iron tablets de di, next visit Friday."

### Step 2 — Extract & Readback
App extracts 7 fields, evaluates risk rules, and reads back:
> "Sunita Devi, Ward 4, 7 mahina, BP 140 by 90, swelling. High BP + Swelling — PHC Doctor Review Needed. Sahi hai?"

### Step 3 — Confirm, Correct, or Escalate
- **"Haan"** → Saves to localStorage
- **"Nahi, BP 120 by 80 hai"** → Updates only BP, recalculates risk
- **"SMS bhejo"** → Opens PHC doctor SMS with pre-filled alert (Demo)

### Step 4 — End-of-Day
> "Aaj ka summary batao?" → Shows daily visit count, alerts, offline queue

---

## Safety Disclaimer

> ⚠️ Records & flags for PHC doctor review only. Not a medical diagnosis.
> AshaVani ONLY records visit data and flags alerts. It NEVER diagnoses or prescribes.

---

## Architecture

```
app/
├── index.html      Single-page HTML
├── style.css       Mobile-first CSS (no framework)
├── parser.js       Mixed-language parser + risk rules
├── app.js          Main app logic, voice flow, storage
├── sw.js           Service worker (offline-first)
├── icon.svg        App icon
└── manifest.json   PWA manifest

tests/
└── parser.test.js  Node 18 test runner

nginx/
└── default.conf    Nginx config

docker-compose.yml  Port 8080
Dockerfile          nginx:alpine, no build step
```

---

## Test Scenarios

| # | Scenario | What it Tests |
|---|----------|---------------|
| 1 | 🔴 High-Risk Hinglish | BP 140/90 + swelling → PHC alert |
| 2 | 🔴 High-Risk Tenglish | Telugu: BP 150/95 + foot swelling |
| 3 | 🟡 Noisy / Missing BP | Low confidence → noise warning + manual fallback |
| 4 | 🔧 Voice Correction | "Nahi, BP 120 by 80" → field patch + risk recalc |
| 5 | 📊 Daily Summary | Opens summary with live counts |

---

## Clinical Alert Rules

Flags `high_risk = true` when:
- **BP ≥ 160 systolic** → "Severely Elevated BP — PHC Doctor Review Needed"
- **BP ≥ 140/90 + swelling** → "High BP + Swelling — PHC Doctor Review Needed"
- **Symptoms: bleeding, fits, blurred vision** → Immediate PHC alert

---

## Tech Stack

| Technology | Purpose |
|-----------|---------|
| Plain HTML/CSS/JS | No framework, no build step |
| Web Speech API | Voice capture & TTS |
| localStorage | Offline data storage |
| Service Worker | Offline caching |
| nginx + Docker | Production serving |

---

## Environment Variables (Optional)

```bash
cp .env.example .env
```

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SARVAM_API_KEY` | No | Sarvam AI Indic ASR/TTS key |
| `VITE_BHASHINI_API_KEY` | No | BHASHINI MeitY Indic Voice key |

> The app works 100% end-to-end with zero API keys.

---

## License

MIT — built with ❤️ for India's frontline health heroes.
