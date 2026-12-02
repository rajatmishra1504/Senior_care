# Saathi – Senior Care App

Saathi ("companion" in Hindi) helps older adults live independently while
staying connected to the family members and caregivers who look after them.
The active release target is the responsive web application. The existing Android prototype is retained for development reference only; Google Play publication is out of scope.

It started as the SAATHI web project and has since been upgraded with an
AI voice assistant, health-risk alerts, nearby hospitals and doctors,
saved emergency contacts, an Android app and a production setup.
The full write-up is in [docs/PROJECT_REPORT.md](docs/PROJECT_REPORT.md).

---

## Contents

- [Who it is for](#who-it-is-for)
- [Features](#features)
- [AI, ML and NLP](#ai-ml-and-nlp)
- [Technology](#technology)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Web deployment](#web-deployment)
- [Project structure](#project-structure)
- [API overview](#api-overview)
- [Tests](#tests)
- [Privacy and data](#privacy-and-data)
- [Known limitations](#known-limitations)

---

## Who it is for

| Role | What they do in Saathi |
| --- | --- |
| **Senior** | Gets reminders, talks to the voice assistant, presses Emergency, finds help nearby, video-calls family |
| **Family member** | Sees how their senior is doing, gets alerts, manages the senior's doctors and contacts |
| **Caregiver** | Manages medicines, reminders and appointments, gets missed-reminder and emergency alerts |

People connect through email invitations with a named relationship (son,
daughter, caregiver and so on).

---

## Features

### Daily care
- **Reminders** for medicines, activities, events and appointments, with a
  grace period and alerts to the caregiver when one is missed.
- **Medicine manager** for caregivers (name, purpose, duration, photo).
- **Appointments and events** that can become reminders.
- **Messages and real-time alerts** between seniors, family and caregivers
  (Socket.IO).
- **Video calls** through Jitsi Meet, including scheduled calls.
- **Explore page** with news, weather, health tips and tutorials.
- **Display settings** for seniors: font size, colours, brightness, button size.

### Safety and emergencies
- **Emergency button**: starts a video call room and alerts every connected
  family member and caregiver, **with a map link to the senior's location**
  and the senior's **saved doctor, hospital and ambulance numbers**.
- **Nearby Help page**
  - Big tap-to-call buttons: **108 ambulance**, **112 emergency**, plus
    Elderline 14567, police 100, fire 101, women's helpline 1091 and health
    helpline 104 (US, UK and other countries get their own numbers).
  - **My doctors & contacts**: the senior's own family doctor, preferred
    hospital, private ambulance and pharmacy, with Call buttons. Family and
    caregivers can add these for the senior.
  - **Nearest hospitals, doctors and pharmacies** using the phone's GPS (or
    the city in the profile), with distance, phone, hours, Call and
    Directions.
  - **Best in your city**: top-rated hospitals and specialists
    (cardiologist, orthopaedic, eye, diabetes, geriatrician and more) with
    rating, reviews, phone, website and directions.
  - **Send SOS with my location** to all connected family and caregivers.

### Health monitoring
- **Health check** card on family and caregiver dashboards: each senior's
  risk level (Doing well / Keep an eye on / Needs attention), plain-language
  reasons and a 14-day chart of completed reminders.
- **Automatic alerts**: when a senior becomes high risk, family and
  caregivers get an urgent message (at most once a day).

### Accounts
- Stay logged in for up to 30 days (tokens refresh automatically).
- **Delete account** from Settings or from the public `/delete-account`
  page, as Google Play requires.

### Design
- One design system for the whole app (`frontend/static/css/saathi.css`):
  calm teal palette, Inter + Noto Sans Devanagari fonts, large text and
  44px+ touch targets, consistent cards, buttons and forms.
- App bar on every screen and a bottom tab bar on phones (Home, Assistant or
  Explore/Alerts, **Help** in red, Messages, Settings), different per role.
- Light and dark mode (follows the phone, or the switch in the app bar).
- Senior display settings scale the whole app: text size (small to extra
  large), accent colour, and a high-contrast mode.

### Android app
- Capacitor app in `mobile/` that opens your hosted Saathi server, with
  microphone, camera and location permissions, an offline page and app icons.
- GitHub Actions builds a test APK on every push, and a signed release
  bundle (`.aab`) for Google Play once signing secrets are added.

---

## AI, ML and NLP

### Voice assistant (NLP) – `backend/ai/assistant.py`
Speech is turned into text by AssemblyAI (10 Indian languages), then:

1. **Emergency detection first.** Phrases such as "I fell", "chest pain",
   "can't breathe", "bachao" or "मैं गिर गया" alert family and caregivers at
   once and tell the senior to call 112. Questions like "what is a heart
   attack?" do not trigger it. This works even if the AI service is down.
2. **AI model with tool calling** (any OpenRouter model, default
   `openai/gpt-4o-mini`). It is given the senior's medicines and today's
   reminders and can call tools to:
   create a reminder · list today's reminders · list medicines ·
   find nearby hospitals/doctors/pharmacies · recommend the best in a city ·
   read out the senior's saved doctor/hospital/ambulance · give emergency
   numbers · alert family.
   It replies in the user's language (Hindi, English, Hinglish…), briefly,
   for speech.
3. **Built-in rules** handle the same commands without an AI key, including
   times like "8 pm", "20:15", "in 30 minutes", "raat 9 baje", "रात 9 बजे".

Examples: *"Remind me to take my BP tablet at 8 pm every day"*,
*"What's on today?"*, *"Best cardiologist in Ranchi"*,
*"Mere doctor ka number batao"*, *"Where is the nearest hospital?"*

### Health-risk detection (ML) – `backend/ai/health_risk.py`
Each senior is compared with **their own** normal routine (last 3 days
against the previous 4 weeks) using per-person anomaly detection:

| Signal | Method |
| --- | --- |
| Fewer reminders done than usual | Bayesian beta-binomial comparison (flag only if the drop is ≥15 points and statistically significant) |
| Low medicine adherence | share of medicine doses taken |
| Missed doses in a row | streak of missed medicine reminders |
| Slower to respond | median delay vs. baseline median + 3×MAD |
| Inactivity | nothing marked done for 24 h while reminders were missed |
| Distress | emergency phrases said to the voice assistant this week |

Points add up to a 0–100 score and a level. Every flag has a readable reason.
There is no labelled outcome data yet, so this is anomaly detection rather
than a trained classifier; the app now records a daily reminder history
(`reminder_log`) that can train one later.

### Recommendations – `backend/services/recommendations.py`
"Best" is ranked by a **Bayesian average rating**, so 4.5★ from 6,000
reviews beats 4.9★ from 48. Closed places and places with fewer than 5
reviews are left out.

---

## Technology

| Part | Technology |
| --- | --- |
| Backend | Python 3.11, Flask 3, SQLAlchemy 2, Flask-Security, Flask-JWT-Extended, Flask-SocketIO (eventlet) |
| Database | SQLite for development; MySQL (or PostgreSQL) in production |
| Frontend | Vue 2 and Vue Router (CDN), Bootstrap 4.6, Font Awesome, Socket.IO client, Chart.js |
| Mobile | Capacitor 9 (Android) |
| AI and speech | OpenRouter (LLM with tool calling), AssemblyAI (speech to text), browser speech synthesis |
| Maps | OpenStreetMap Overpass and Nominatim (free); Google Places API (New), optional |
| Video | Jitsi Meet |
| Background jobs | Built-in reminder thread; Celery + Redis optional |
| Deployment | Docker, GitHub Actions |

---

## Run it locally

Requirements: Python 3.11 (3.10–3.12 work), Git. Node.js 24 only for the
Android app.

```bash
git clone https://github.com/rajatmishra1504/Senior_care.git
cd Senior_care
```

```bash
python -m venv venv
```

Windows: `venv\Scripts\activate` · Linux/Mac: `source venv/bin/activate`

```bash
pip install -r requirements_updated.txt
```

`mysqlclient` needs MySQL build tools. If it fails to install and you only
use SQLite, remove that line from the requirements file locally.

```bash
cp .env.example .env
```

Fill in at least `SECRET_KEY`, `JWT_SECRET_KEY` and `SECURITY_PASSWORD_SALT`
(see [Configuration](#configuration)). Then:

```bash
python app.py
```

Open http://127.0.0.1:5000 and register as a Senior, Family member or
Caregiver. The database tables are created automatically on first start.

Production-style server (port 8000):

```bash
python wsgi.py
```

---

## Configuration

All settings come from environment variables (or a `.env` file). See
[.env.example](.env.example).

| Variable | Needed | Purpose |
| --- | --- | --- |
| `SECRET_KEY`, `JWT_SECRET_KEY`, `SECURITY_PASSWORD_SALT` | **Yes** in production | Long random values: `python -c "import secrets; print(secrets.token_hex(32))"` |
| `DATABASE_URL` | Production | e.g. `mysql://user:pass@host:3306/saathi`. Default is a local SQLite file |
| `TZ` | Recommended | Users' time zone, e.g. `Asia/Kolkata` (reminders use server local time) |
| `OPENROUTER_API_KEY` | For the AI model | Without it the assistant uses built-in commands only |
| `AI_MODEL` | No | OpenRouter model with tool calling, default `openai/gpt-4o-mini` |
| `ASSEMBLYAI_API_KEY` | For voice input | Speech to text |
| `GOOGLE_PLACES_API_KEY` | No | Adds ratings and reviews to "Best in your city" |
| `MAPS_USER_AGENT` | Recommended | App name and contact for OpenStreetMap, e.g. `Saathi/1.0 (you@example.com)` |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | No | Emergency invitation emails (Gmail: use an App Password) |
| `CORS_ORIGINS` | No | Allowed API origins, default `*` |
| `REDIS_URL` | No | Only for the optional Celery worker |
| `FLASK_DEBUG` | No | `1` for debug mode (never in production) |

**Never commit `.env` or any key.** Keys that were once in the code have
been removed from the history of this repository and must be replaced with
new ones.

---

## Web deployment

The active hosted staging website is https://saathi-web-staging.up.railway.app. It runs on Railway with Docker, private MySQL and persistent media storage. Use synthetic data until production privacy, clinical, backup and operational review is complete.

For future web releases, follow [docs/PRODUCTION_RUNBOOK.md](docs/PRODUCTION_RUNBOOK.md), verify the exact revision, and run the hosted smoke tests. Keep AI usage bounded and review hosting and provider credits. No Play Console registration or Android release signing is required for this web-only plan. The existing Android prototype and [historical Android guide](PLAYSTORE.md) remain optional references, not launch prerequisites.

---

## Project structure

```
Senior_care/
├── app.py                    # Flask app and page routes (development server)
├── wsgi.py                   # Production server (eventlet) + reminder thread
├── Dockerfile, .env.example, requirements_updated.txt
├── PLAYSTORE.md              # Hosting, Android build and publishing guide
├── docs/PROJECT_REPORT.md    # Full project report
├── backend/
│   ├── __init__.py           # App factory
│   ├── config.py             # Settings from environment variables
│   ├── models.py             # Database tables
│   ├── socket_io.py          # Real-time events + background reminder/risk thread
│   ├── ai/
│   │   ├── assistant.py      # Voice assistant: NLP, tools, emergency detection
│   │   └── health_risk.py    # Health-risk scoring and alerts
│   ├── services/
│   │   ├── places.py         # OpenStreetMap search, emergency numbers
│   │   └── recommendations.py# Best-in-city (Google Places / OpenStreetMap)
│   └── routes/               # API endpoints (auth, account, reminders, emergency,
│                             #   nearby, saved_contacts, health_risk, voice assistant…)
├── frontend/
│   ├── templates/            # index.html (single-page app), voice-assistant.html
│   └── static/js/            # Vue components and pages
├── mobile/                   # Android app (Capacitor)
├── tests/                    # pytest tests
└── .github/workflows/android.yml
```

---

## API overview

All endpoints are under `/api/v1` and, except login/register/refresh and the
public account-deletion endpoint, need `Authorization: Bearer <token>`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/login`, `/auth/register`, `/auth/logout`, `/auth/refresh` |
| Account | `DELETE /account` (password), `POST /account/delete` (email + password) |
| Voice assistant | `POST /voice_assistant/` (audio or text), `GET /voice_assistant/response/<id>`, history and conversations |
| Emergency | `POST /emergency/` (optional `{"location": {"lat", "lon"}}`), `POST /emergency/invite`, `GET /emergency/contacts` |
| Nearby | `GET /nearby/places?type=hospital|doctor|pharmacy&lat&lon`, `/nearby/emergency-numbers`, `/nearby/recommendations?kind&city`, `/nearby/recommendation-kinds` |
| Saved contacts | `GET/POST /saved-contacts`, `PUT/DELETE /saved-contacts/<id>`, `GET /saved-contacts/seniors` |
| Health risk | `GET /health-risk/my-seniors`, `GET /health-risk/senior/<id>` |
| Reminders, medicines, appointments, events, messages, relationships, settings | see `backend/routes/` |

Socket.IO namespace `/alerts`: `emergency_alert` (with location),
`health_risk_alert`, `reminder_notification`, `alarm_notification`.

---

## Tests

```bash
pip install pytest
python -m pytest -q tests
```

Current result: **130 passed, 12 failed**. The 12 failures come from the
original project's tests (`test_api.py`, `test_appointments.py`,
`test_auth.py`) and were failing before the upgrade; all new tests pass.

**Warning:** the tests use the same local database file as the app
(`instance/saathi.db`) and some of them clear it. Don't run them against data
you want to keep.

---

## Privacy and data

- Location is read **only when used** (Nearby Help, Emergency/SOS, weather);
  there is no background tracking and no location history. Locations sent in
  emergencies are stored in the alert message to family.
- Health information (reminders, medicines, risk scores, voice chats) is
  visible only to the senior and their connected family and caregivers.
- Deleting an account removes the user's profile, messages, voice chats,
  reminders, medicines, reminder history, risk records and saved contacts.
- Outside services that receive data: OpenRouter and AssemblyAI (voice
  assistant), OpenStreetMap and optionally Google (place search), Open-Meteo
  and BigDataCloud (weather), Jitsi (video calls).

---

## Known limitations

- The health-risk check is anomaly detection, not a trained model, and is
  not a medical diagnosis.
- OpenStreetMap often lacks phone numbers and specialities for Indian
  clinics; add a Google Places key for better coverage.
- Live searches against Overpass and Google, and the real AI model, were
  tested with simulated responses only; check them once on your server.
- One server instance only (chat rooms and the reminder thread are in memory).
- The voice assistant reads out phone numbers but doesn't dial them.
