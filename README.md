# AshaVani 🎙️

**Offline-capable, hands-free voice field logger for India's ASHA and Anganwadi frontline health workers.**

> Built for Scaler × Wispr Flow Hackathon Round 2 — Healthcare Access
> Records save offline; browser speech recognition usually needs a connection (with typed & manual fallback).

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

## Supported Languages

The prototype supports **three languages**:

1. **Hindi / Hinglish** (`hi-IN`)
2. **Telugu / Tenglish** (`te-IN`)
3. **English** (`en-IN`)

> **Testing note:** All three languages have been tested on sample sentences only, not on real field audio. In addition, the Telugu UI and readback strings need native-speaker review before field deployment.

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
├── style.css       Warm Paper & Forest Register CSS (no framework)
├── parser.js       Mixed & native-script parser + clinical risk rules
├── assistant.js    Rule-based offline assistant
├── storage.js      localStorage persistence & offline sync helpers
├── app.js          Main app logic, voice flow, modals, SMS & UI
├── sw.js           Service worker (offline cache fallback)
├── icon.svg        App icon
└── manifest.json   PWA manifest

tests/
├── parser.test.js  Parser, clinical risk & export unit tests
├── storage.test.js Draft persistence, corruption, quota & offline sync tests
└── app.test.js     SpeechRecognition, TTS, clipboard, UI & assistant tests

nginx/
└── default.conf    Nginx config (serves app/ at /, SPA fallback)

docker-compose.yml  Port 8080:80
Dockerfile          nginx:alpine, no build step
AshaVani_Pitch_Deck.pdf  13-slide submission pitch deck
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

## Offline Behaviour & Manual Verification

1. **Initial cache (Service Worker):** Open `http://localhost:8080` once while online so `sw.js` caches all assets (`/`, `/index.html`, `/style.css`, `/parser.js`, `/storage.js`, `/assistant.js`, `/app.js`, `/icon.svg`, `/manifest.json`).
2. **Offline load:** Open browser DevTools → **Network** → switch throttling to **Offline**, then reload the page. The app loads cleanly from the Service Worker cache.
3. **Offline visit capture:** While offline (or with **Settings → Simulate Offline** checked), run Test Scenario 1 or enter a visit and confirm (**"Haan — Save"**). The saved card displays `⏳ Waiting to sync (Demo)`.
4. **Sync when back online:** Switch DevTools Network back to **Online** (or uncheck **Simulate Offline**). Pending visits automatically transition to `✓ Synced (Demo)` and persist across reload.

---

## Error Handling & Fallbacks

- **Accessible Error Banner (`#error-banner`):** Fixed top alert banner (`role="alert"`) with a `48px` dismiss button (`#error-close`) visible over drawers and modals.
- **Voice & Mic Fallbacks:** Unsupported browsers, denied microphone permissions (`NotAllowedError`), missing mic hardware, or `SpeechRecognition` errors show a clear banner message and open the typed quick-input bar (`#quick-input-row`).
- **Storage Guards:** `app/storage.js` catches corrupted JSON and `QuotaExceededError` failures, resets unreadable keys safely, and triggers `Storage.onError` → `showError(...)`.
- **TTS, Clipboard & Exports:** `speak()` recovers cleanly via error/timeout cleanup; clipboard rejections keep the SMS preview modal open for manual copying; CSV/FHIR exports return `{ ok, error }` and report failures to the user.

---

## License

MIT — built with ❤️ for India's frontline health heroes.
