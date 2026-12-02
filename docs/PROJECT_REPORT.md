# Saathi – Project Report

**Upgrading a senior-care web app into an AI-assisted, safety-focused Android app**

| | |
| --- | --- |
| Repository | https://github.com/rajatmishra1504/Senior_care |
| Based on | SAATHI senior support web app (Flask + Vue) |
| Work period | 1–2 December 2026 |
| Status | Feature-complete for a first release; hosting and Play Store listing pending |

---

## Abstract

Saathi connects older adults with their family and caregivers through
reminders, messaging, video calls and emergency alerts. This project took the
existing SAATHI web application, fixed its security problems and bugs, and
extended it into an app ready to publish on Google Play. The main additions
are:

- a voice assistant that understands spoken commands in English, Hindi and
  Hinglish and acts on them (natural language processing);
- a health-risk monitor that learns each senior's normal routine and alerts
  the family when it changes (statistical machine learning);
- location-based emergency help: nearby hospitals, doctors and pharmacies,
  city-wide recommendations, saved personal contacts and an SOS that shares
  the senior's location;
- an Android app, a production server setup and Google Play requirements
  (account deletion, privacy, signing).

The number of automated tests grew from 57 to 142. 130 pass; the 12 that fail
are original tests that were already failing before this work.

---

## 1. Problem

Older adults living alone, or apart from their children, face three
recurring problems:

1. **Missed medicines and routines** often go unnoticed until something goes
   wrong.
2. **In an emergency**, they may not know the nearest hospital, may not
   remember numbers, and family may not know where they are.
3. **Technology is hard to use**: small buttons, English-only menus and
   typing are barriers.

The original SAATHI app addressed parts of this (reminders, alerts, video
calls), but as a web project it was not ready for real users: secrets were in
the code, several features had bugs, and it had no mobile app.

## 2. Objectives

1. Make the app safe to run publicly (no secrets in code, production server).
2. Package it as an Android app that can be published on Google Play.
3. Add AI that helps seniors directly, by voice, in their own language.
4. Detect when a senior's health or routine is declining and tell the family.
5. Give fast, location-aware emergency help.
6. Meet Google Play rules for health apps (account deletion, data handling).

---

## 3. Starting point: audit findings

Before adding features, the existing code was reviewed and tested
(43 of 57 tests passing).

| Area | Finding | Risk |
| --- | --- | --- |
| Security | OpenRouter and AssemblyAI API keys written in the source code and git history | Keys usable by anyone; GitHub blocked the push |
| Security | Fixed placeholder secret keys (`your_secret_key`), debug mode on | Login tokens could be forged |
| Deployment | Frontend hard-coded to `http://localhost:5000` | Chat and medicine pages broke when hosted |
| Bug | Logout called a non-existent URL | Tokens were never revoked |
| Bug | Opening `/login` or `/register` directly showed Flask-Security's built-in pages | Wrong login screen on refresh or in the app |
| Bug | Login kept only in `sessionStorage` | Users logged out every time the app closed |
| Bug | Daily reminders' deadline computed from their start date | Marked "missed" every morning before they were due; false caregiver alerts |
| Bug | Emergency alert message sent only to the last connected person | Other family members never got the saved alert |
| Bug | Emergency with no connected family raised an error | Server error when pressing Emergency |
| Bug | Emergency contacts read a non-existent `phone` field | Phone numbers never shown |
| Bug | Speech-to-text language stored in a shared global | One user's language setting affected others |

All of these were fixed (see section 9).

---

## 4. Architecture

```mermaid
flowchart LR
  subgraph Phone["Android app (Capacitor)"]
    WV[WebView: Vue 2 single-page app]
  end
  Browser[Web browser] --> Flask
  WV -->|HTTPS + JWT| Flask
  WV <-->|Socket.IO /alerts| Flask

  subgraph Server["Flask server (eventlet, one instance)"]
    Flask[REST API /api/v1]
    Thread[Background thread<br/>missed reminders, history,<br/>hourly risk checks]
    AI[backend/ai<br/>assistant.py, health_risk.py]
    SVC[backend/services<br/>places.py, recommendations.py]
  end
  Flask --> DB[(SQLite / MySQL)]
  Thread --> DB
  Flask --> AI --> SVC
  AI -->|LLM + tool calls| OR[OpenRouter]
  Flask -->|speech to text| AAI[AssemblyAI]
  SVC --> OSM[OpenStreetMap<br/>Overpass + Nominatim]
  SVC -.optional.-> GP[Google Places]
  Flask --> Jitsi[Jitsi Meet]
```

- **Backend:** Flask 3 with SQLAlchemy, Flask-Security and JWT login,
  Socket.IO for live alerts, an eventlet production server, and a background
  thread for reminders and risk checks.
- **Frontend:** Vue 2 single-page app served by Flask.
- **Mobile:** Capacitor Android shell loading the hosted server, so the web
  app and the Android app always match.
- **New code is kept separate:** AI in `backend/ai/`, external data in
  `backend/services/`, each with its own tests.

---

## 5. What was built

### 5.1 Security and production readiness
- All secrets, database, Redis, CORS, API keys and SMTP settings moved to
  environment variables, documented in `.env.example`.
- Leaked keys removed from all 150 commits of history in the new repository.
- Debug mode off by default; `wsgi.py` production server; `Dockerfile`.
- Frontend URLs made relative so the app works on any domain.

### 5.2 Android app and Google Play
- Capacitor 9 project (`mobile/`) with icons, splash screen, offline page and
  permissions for microphone (voice), camera (video calls) and location.
- GitHub Actions workflow builds a test APK on every push and a signed
  `.aab` when signing secrets are present; the version number increases
  automatically.
- `PLAYSTORE.md`: hosting, signing, Play Console checklist.

### 5.3 Accounts
- **Account deletion** (Google Play requirement): in-app section on all
  settings pages and a public `/delete-account` page. Removes the user's
  personal data and keeps other seniors' records a deleted caregiver created.
- **Stay logged in**: a small script restores the login from the 30-day
  refresh token and renews the access token in the background.

### 5.4 Voice assistant (NLP)
See section 6.1. Handles reminders, medicines, today's plan, nearby places,
city recommendations, saved contacts, emergency numbers and emergencies, in
English, Hindi and Hinglish, with or without an AI model.

### 5.5 Health-risk monitoring (ML)
See section 6.2. Daily reminder history, per-senior risk scoring, hourly
checks, alerts to family, and a Health check card on dashboards.

### 5.6 Nearby help and emergencies
- **Emergency numbers** by country (India: 108, 112, 14567, 100, 101, 1091, 104).
- **Nearby hospitals, doctors and pharmacies** from OpenStreetMap, using GPS
  or the profile city, with distance, phone, hours, Call and Directions.
- **Best in your city**: rated hospitals and 12 kinds of specialists and
  services via Google Places (optional), else unrated OpenStreetMap lists.
- **Saved contacts**: the senior's own doctor, hospital, ambulance and
  pharmacy, manageable by family and caregivers, shown first with Call buttons.
- **Location in emergencies**: the Emergency button and SOS send a map link
  and the saved doctor/hospital/ambulance numbers to all family and caregivers.

---

## 6. AI, ML and NLP methods

### 6.1 Voice assistant

**Pipeline**

```
speech ──AssemblyAI──▶ text ──▶ 1. emergency detector ──(yes)──▶ alert family + "call 112"
                                 │ no
                                 ▼
                          2. LLM with tools (if configured)
                                 │ fails / not configured
                                 ▼
                          3. rule-based intent parser ──▶ tool ──▶ templated reply
```

**1. Emergency detection.** 37 English, romanised Hindi and Devanagari
patterns ("I fell", "chest pain", "can't breathe", "bachao", "मैं गिर गया",
"need an ambulance"). A second set of patterns filters out informational
questions ("what is a heart attack", "how do I use the emergency button").
It runs before anything else and needs no network, so a failing AI service
can never block an emergency.

**2. LLM with tool calling.** The model receives a system prompt with the
senior's name, the date and time, their medicines and today's reminders, and
rules (reply in the user's language, 1–3 sentences for speech, never claim an
action without calling a tool, never diagnose). Available tools:
`create_reminder`, `list_reminders`, `list_medicines`, `find_nearby`,
`recommend_places`, `my_contacts`, `emergency_numbers`, `alert_family`.
Up to two rounds of tool calls are allowed before a final answer.

**3. Rule-based intent parser** (offline fallback):

| Intent | Example inputs |
| --- | --- |
| Create reminder | "remind me to take my BP tablet at 8 pm every day", "रात 9 बजे दवा लेने की याद दिलाओ" |
| Medicines | "what are my medicines", "meri dawai kya hai" |
| Today's plan | "what's on today" |
| Saved contact | "call my doctor", "mere doctor ka number batao", "mera aspatal kaunsa hai" |
| Nearby | "nearest hospital", "pharmacy near me", "मेरे पास अस्पताल कहाँ है" |
| Recommendation | "best cardiologist in Dhanbad", "achha eye doctor batao", "सबसे अच्छा दिल का डॉक्टर" |
| Emergency numbers | "ambulance number", "ambulance ka number batao" |

**Time expressions** are extracted with patterns for 12/24-hour times,
relative times ("in 30 minutes"), named times ("noon") and Hindi markers
("baje", "बजे", "subah", "raat", "रात"). A bare "at 3" is read as 3 PM.
Numbers that aren't times ("take 2 tablets") are ignored. A one-time reminder
whose time has passed is set for the next day.

**Hindi reminder titles** are cleaned ("रात 9 बजे दवा लेने की याद दिलाओ" →
"दवा लेना") and replies to Devanagari input are written in Hindi and read
aloud with a Hindi voice.

### 6.2 Health-risk detection

**Data.** A new `reminder_log` table stores one row per reminder per day
(done with timestamp, or missed). It is written when a senior marks a
reminder done and by the background thread once the grace period passes.

**Why anomaly detection.** There are no labelled outcomes (falls, hospital
visits) to train a classifier on. Seniors also differ widely: 70% adherence
is normal for one person and a warning sign for another. So each senior is
compared with their own baseline.

**Windows.** Recent = last 3 days; baseline = the 28 days before that.
At least 6 logged reminders are needed before judging.

**Signals and points**

| Signal | Test | Points |
| --- | --- | --- |
| Adherence drop | Posterior Beta(1+done, 1+missed) for recent and baseline; flag if mean difference ≥ 0.15 **and** z = Δ / √(Var_r + Var_b) ≥ 1.64 | 30 |
| Low medicine adherence | ≥3 doses in 3 days and rate < 0.6 (< 0.4 → more) | 20 / 30 |
| Missed doses in a row | streak ≥ 2 (≥ 3 → more) | 20 / 35 |
| Slower responses | median delay > baseline median + max(20 min, 3 × MAD) | 15 |
| Inactivity | ≥ 2 misses and nothing done for ≥ 24 h | 30 |
| Emergency phrases | said to the assistant in the last 7 days (1 / 2+) | 35 / 50 |

**Levels:** score ≥ 50 high, ≥ 25 medium, otherwise low (capped at 100).
Medicine reminders are recognised from their titles ("tablet", "insulin",
"दवा"…) or by matching the senior's medicine list.

**Alerts.** An hourly check saves an assessment when the level changes (or
once a day) and, when a senior becomes high risk, sends family and caregivers
an urgent message and live alert, at most once per 24 hours.

**Example output** (simulated declining senior):
> Needs attention
> – Completing fewer reminders than usual: 0 of 8 (0%) in the last 3 days, compared with 100% normally.
> – Took 0 of 5 medicine doses in the last 3 days.
> – Missed the last 5 medicine doses in a row.
> – No reminders marked done for 67 hours, and 8 were missed in that time.

### 6.3 Recommendation ranking

A plain average favours places with very few reviews. The Bayesian average
pulls small samples towards a typical rating:

  score = (v·R + m·C) / (v + m), with v = number of reviews, R = rating,
  C = 4.0 (prior rating), m = 50 (prior weight).

Example: 4.5★ from 6,120 reviews → 4.50; 4.9★ from 48 reviews → 4.44;
3.8★ from 4,210 reviews → 3.80. Places with fewer than 5 reviews or marked
closed are dropped. Results are cached for a day per city and category to
limit Google API cost. Without a Google key, OpenStreetMap results are shown,
clearly marked as unrated, with 24x7 emergency hospitals and places with a
phone number first.

---

## 7. Data model changes

| Table | Purpose |
| --- | --- |
| `reminder_log` | Daily history of each reminder: done (with time) or missed |
| `risk_assessment` | Saved risk level, score, reasons and whether family was alerted |
| `saved_contact` | A senior's own doctor, hospital, ambulance, pharmacy, other |

New tables are created automatically on start; existing tables were not
changed, so existing databases keep working.

---

## 8. Security and privacy

- **Secrets:** only in environment variables; `.env` is git-ignored.
- **Access control:** health-risk data and saved contacts are visible only to
  the senior and their connected family and caregivers; everyone else gets
  "not found". Account deletion needs the password.
- **Location:** read only when used (Nearby Help, Emergency/SOS, weather), no
  background tracking or history. Coordinates sent to OpenStreetMap are
  rounded to about 1 km.
- **Data deletion:** account deletion removes profile, messages, voice chats,
  settings, connections, reminders, medicines, reminder history, risk records
  and saved contacts.
- **Third parties:** OpenRouter, AssemblyAI, OpenStreetMap, Google Places
  (optional), Open-Meteo, BigDataCloud, Jitsi. These must be listed in the
  privacy policy and the Play Data safety form.

---

## 9. Testing

### 9.1 Automated tests

| Test file | Tests | Covers |
| --- | --- | --- |
| `test_assistant.py` | 38 | time parsing, intents, emergency detection (and false alarms), reminders, Hindi, AI tool loop, fallback, end-to-end route |
| `test_saved_contacts.py` | 12 | add/edit/delete, family access, strangers blocked, validation, one main per type, duplicates, emergency message, assistant, account deletion |
| `test_nearby.py` | 11 | parsing OpenStreetMap results, caching, backup server, GPS and profile city, service down, location in emergencies, assistant |
| `test_health_risk.py` | 10 | Bayesian test, stable vs declining seniors, slow responses, emergencies, missed/late logging, alert cooldown, API permissions |
| `test_recommendations.py` | 8 | Bayesian ranking, Google request format, caching, fallback to OpenStreetMap, specialist filter, API, assistant |
| `test_account_deletion.py` | 6 | login required, wrong password, data removed, caregiver deletion keeps senior data, web page, refresh returns role |
| Original tests | 57 | auth, API, appointments, events, medicines, messages, reminders, emergency |
| **Total** | **142** | **130 pass, 12 fail** |

**Before vs after:** 43 of 57 passed at the start. Now 130 of 142 pass. The
two original emergency tests that failed now pass because the bugs they
caught were fixed. The remaining 12 failures (`test_api.py`,
`test_appointments.py`, `test_auth.py`) were failing before this work and are
not caused by it. The tests and the original code disagree: the tests expect
different error messages and status codes, a `created_at` field the user
table doesn't have, and users created with a different password-hashing
scheme than the app's login uses. Each needs a decision on whether the test
or the code is right.

### 9.2 Browser testing
Each feature was exercised in a real browser (Chromium, phone-sized screen):
logging in and reopening, expired-token refresh, deleting an account from
settings and from the web page, English and Hindi voice-assistant commands,
the health-check panel with a stable and a declining senior, Nearby Help with
simulated GPS (tabs, call links, directions, SOS), "Best in your city", and
a family member adding a doctor and saving a hospital for their senior.

### 9.3 What could not be tested live
The development sandbox could not reach the Overpass server, Google Places or
OpenRouter, and had no API keys. These were tested with realistic simulated
responses; city lookups (Nominatim) were tested live. They should be checked
once on the real server.

---

## 10. Bugs fixed (summary)

| # | Bug | Effect before | Fix |
| --- | --- | --- | --- |
| 1 | API keys in code | Keys leaked | Environment variables; history cleaned |
| 2 | Placeholder secret keys | Tokens forgeable | Required from environment |
| 3 | `localhost:5000` in frontend | Broken when hosted | Relative URLs |
| 4 | Logout URL wrong | Tokens not revoked | Correct endpoint |
| 5 | Flask-Security pages on `/login` | Wrong login screen | Moved under `/security` |
| 6 | Session-only login | Logged out on close | Persistent login with refresh |
| 7 | Daily reminder deadline | False "missed" alerts every morning | Use today's date |
| 8 | Emergency message loop | Only last person messaged | Message everyone |
| 9 | Emergency with no family | Server error | Handled |
| 10 | Contacts phone field | Numbers never shown | Use `contact_number` |
| 11 | Shared transcription config | Language leaked between users | Per-request config |

---

## 11. Deployment and release checklist

| Step | Status |
| --- | --- |
| Secrets out of code, production server, Docker | Done |
| Android project, icons, permissions | Done |
| Automatic APK/AAB build on GitHub | Done (APK build verified) |
| Account deletion in app and on the web | Done |
| Host backend with HTTPS and a real database | **To do** |
| Set `SAATHI_SERVER_URL`, create signing key, add secrets | **To do** |
| Replace leaked API keys with new ones | **To do** |
| Privacy policy page | **To do** (needs owner's name and contact) |
| Play Console: Data safety, health declaration, listing, closed test (12 testers × 14 days) | **To do** |

---

## 12. Limitations

- The risk score is anomaly detection with hand-set weights, not a validated
  clinical model, and must not be presented as a diagnosis.
- OpenStreetMap data in India often lacks phone numbers and specialities.
- Ratings come from the public and can be biased or manipulated.
- Reminders use the server's local time, so all users share one time zone.
- One server instance only (in-memory chat rooms and background thread).
- The frontend loads libraries from public CDNs; a build step would make the
  app faster and work offline.
- The voice assistant reads phone numbers but cannot dial.

## 13. Future work

1. **Mood detection** from conversations, feeding the health check.
2. **Weekly summary** for families, written by the AI.
3. **Prescription scanning**: photo → medicines and timings.
4. **Train a supervised risk model** once outcomes are recorded alongside
   `reminder_log`.
5. **Live location during emergencies** for a limited time, with consent.
6. **Fall detection** with phone sensors in the Android app.
7. **Per-user time zones** and push notifications (Firebase).

---

## Appendix: change log

| Commit | Change |
| --- | --- |
| `ccd1a2e` | OpenRouter key read from environment |
| `340eec2` | Secrets to environment variables, production server, Docker |
| `cfdb0c6` | Android app and Play Store build workflow |
| `f466ca4` | GitHub Actions updated |
| `77ed08c` | Account deletion, persistent login, login page and logout fixes |
| `a40aac1` | Voice assistant: commands, tools, emergency detection, Hindi |
| `2a020e9` | Health-risk alerts and daily reminder history |
| `c794974` | Nearby Help: places, emergency numbers, SOS with location |
| `bf96c4f` | Best in your city recommendations |
| `683cf9f` | Saved doctors, hospitals, ambulances and pharmacies |


## Release engineering update — 2 December 2026

Status: **development candidate; not approved for production or Play submission**.

### Implemented on the release-hardening branch (runtime tests pending)
- Removed fabricated contact fallbacks and online status indicators.
- Emergency email now uses the configured SMTP sender; submission is not delivery confirmation.
- Randomized emergency room identifiers, validated invitation inputs and restricted personal alert-room joins.
- Reject deleted/flagged users in JWT checks, reject refresh/revoked tokens at new socket connections, validate login input and restrict public registration roles.
- Added source-level contact regression checks.

### Release gates (all require evidence before launch)
| Priority | Work | Acceptance evidence |
| --- | --- | --- |
| P0 | Emergency delivery, consent, recipient authorization and acknowledgement | Real device tests, offline/failure tests, no claim of dispatch or guaranteed delivery |
| P0 | REST and socket authorization, token lifecycle, secrets and upload privacy | Cross-account tests, revoked sessions, security review |
| P0 | Database isolation, migrations, backup and restore | CI against disposable database; restore drill |
| P0 | Medical safety | Clinician review of content and AI; no diagnosis or medication changes; escalation guidance |
| P0 | Android and Play | Signed AAB, current target API and policy verification, device tests, privacy and health declarations |
| P0 | Production operations | HTTPS, monitoring, incident response, configured support, tested SMTP and notifications |
| P1 | Health journal | User-entered measurements, units, history, consent-based sharing; no automatic diagnosis |
| P1 | Medication management | Confirmed schedules, timezone handling, missed-dose escalation without dosing advice |
| P1 | Care coordination | Shared tasks, check-ins, appointments, permission revocation and audit history |
| P1 | Accessibility | TalkBack, large fonts, contrast, keyboard, localization, low bandwidth |
| P1 | Notifications | Native push, permission handling, delivery status, retry and acknowledgement |
| P2 | Prescription OCR, fall detection, AI summaries | Explicit opt-in, human confirmation, clinical and device validation before enabling |

Owner inputs: verified operator and grievance contacts, domain/hosting, production credentials via secret storage, Play developer account and signing setup, clinical/legal review. Do not commit secrets. Existing historical claims above are not fresh verification. No new medical feature is claimed implemented by this update.


### Second development increment (2 December 2026)

Implemented, committed, awaiting runtime validation:
- Personal health journal: blood pressure, pulse, oxygen saturation, glucose, weight and temperature; explicit units, manual entry, server timestamps, paginated history and deletion. REST API is restricted to the senior's own account. No diagnosis, medical interpretation, caregiver access or AI transfer. Account deletion removes journal rows. UI linked from senior dashboard; privacy notice updated. New table is created by the existing startup schema initialization; production migration and rollback must be verified before deployment.
- Health journal tests cover successful record/list/delete, cross-account isolation, non-senior access, malformed readings and account cleanup.
- Test setup overrides inherited DATABASE_URL with an in-memory SQLite database before imports to reduce risk of destructive fixture cleanup on real data. Test suite still needs execution.
- CI workflow adds dependency installation, Python and JS syntax checks and pytest on development branches and pull requests.
- Emergency invite records are committed before socket/email attempts; failed socket delivery does not prevent retrieval of the saved records. Flagged recipients excluded. SMTP submission does not imply recipient acknowledgement.
- Password-reset email HTML escapes user names and reset links; malformed authentication and account-deletion requests are handled more safely.
- Explore chat button now uses the existing local logo rather than the 2.98 MB GIF (original asset retained pending provenance/history review).

**Outstanding release blockers:** actual CI results; browser and Android device validation; production DB migration and backup; complete authorization audit (including caregiver-selected senior context in call scheduler and established socket sessions); durable push/notification acknowledgement; consent and privacy review; actual HTTPS deployment; signing and Play Console; clinician-reviewed content. Do not submit as production-ready yet. Health journal is a manual personal log, not a medical device or monitored care service.


### Third development increment — release security and wellness (2 December 2026)

Implemented on release-hardening branch:
- New voluntary daily check-in sends a message to each active accepted care-team member only after the senior confirms sharing; no clinical interpretation, automatic monitoring or confirmed delivery claim.
- Caregiver call scheduler resolves the selected senior only through an accepted relationship; emergency recipients exclude flagged accounts, arbitrary third-party email recipients are rejected, and location can be shared only by the senior. SOS messages persist before socket delivery. UI distinguishes saved alerts from recipient receipt, asks before location sharing, and advises local emergency services when urgent.
- New chat sends require an accepted relationship; clients cannot set a privileged system message type. Direct WebRTC signaling is relationship-authorized; room signaling requires membership in a server-created room. Call listing and joins are restricted. Established socket-session expiry/revocation, concurrent membership changes and live WebRTC behavior still need independent verification.
- Voice input/output text is no longer printed by the authenticated assistant route, and the audio upload directory is created before writing. Threaded assistant integration test now uses disposable file-backed SQLite rather than a shared in-memory connection; production database concurrency still needs testing.
- Docker production startup rejects insecure default/short signing secrets, SQLite, missing HTTPS base URL, wildcard CORS and missing operator/support configuration. Production configuration is explicitly separate from development. Android disables cleartext and backup, adds an offline emergency warning, and signed builds require HTTPS. PR builds now attempt an unsigned debug APK without release signing.
- CI cancels obsolete runs. New regression tests cover relationship boundaries, invitation failure, privileged message spoofing, call room discovery, wellness consent and production preflight.
- PLAYSTORE.md includes the updated release gates, official policy references and a draft store description with the required non-medical-device disclaimer.

Validation evidence:
- Revision 2b11f58: 162 passed, 44 warnings (run 46869611693); a parallel run failed the threaded voice-assistant test. The failure log showed a missing Reminder row during concurrent work on in-memory SQLite.
- Revision 1a0afe5: 166 passed, 44 warnings (run 46878366740), after disposable file-backed assistant test and relationship authorization regression tests.
- Later changes (production preflight, wellness, Android) require their own successful CI results and on-device validation. Do not interpret these earlier counts as proof of current HEAD readiness.

Remaining go/no-go gates: signed AAB; production HTTPS host and persistent database credentials; migration/backup/restore drill; verified SMTP and native notification service; real-device permission, offline, accessibility and call tests; full cross-role access audit, secure upload/storage and session lifecycle; clinical review of health content and assistant; real operator/support contacts; Play Console health/data declarations and applicable closed test. Prescription OCR, validated fall detection and native push are not implemented in this increment. A public release is not approved.


### Fourth development increment — prescription notes, optional push and session safety

Verified baseline: revision d5e3de3 passed 168 tests (44 warnings) in run 46879049620, and Android debug APK build 46879049565 produced the saathi-debug-apk artifact. This is not a signed release.

Implemented in this increment:
- Private prescription note journal and optional local Tesseract OCR (English/Hindi). Image size, signature, decoded dimensions and processing time are bounded; files are re-encoded in a temporary directory and removed. OCR is draft transcription only, with mandatory human review before saving. No automatic dose, medicine or reminder decisions. Account deletion removes prescription notes. Added synthetic OCR and access-control tests.
- Optional Android FCM transport, native Capacitor bridge, permission handling, authenticated device registration and removal, UI opt-in and logout cleanup. Server polls durable inbox cursors, retries failed sends, removes unregistered or stale devices, and sends generic lock-screen text only. Requires owner's Firebase project, server credentials and matching Android configuration. No delivery guarantee, clinical alarm or offline scheduling. Tests mock provider delivery and validate private payloads. Device token refresh requires refresh registration when changed; active-device and background behavior must be tested with Firebase configured.
- Access/refresh JWT claims are tied to the password and account identity; password changes invalidate old tokens. Refresh-token revocation on navbar logout and per-event socket checks added. Existing logins issued before this change require reauthentication. Established sockets receiving passive events after expiry still require a full session lifecycle review.
- Medicine API validates new medication entries and denies disconnected former caregivers on list/removal endpoints. Other medical data access paths still need audit.
- Play Store guide updated with Firebase setup, OCR safety and live validation requirements. Dependencies and Android build configuration updated.

Validation: new tests and Android build are triggered by GitHub Actions, but the fourth increment is not approved until the exact final revision passes. Physical-device testing, actual Firebase delivery, SMTP, production database migration/restore, signed release, clinical review and Google Play submission remain outstanding. Fall detection is deliberately not exposed; it is not clinically or physically validated. Do not claim it exists as a reliable feature. Existing public repository uploads need separate provenance/privacy review. No production credentials were created or disclosed.


### Fifth development increment — care-data access control and appointment privacy

Verified baseline: revision a9c26fa passed 177 tests (52 warnings) in run 46889395104; Android build 46889394992 succeeded. These checks include the previous prescription OCR, notification transport and session regression tests. They do not prove real-device push delivery or clinical OCR accuracy.

New changes:
- Senior profile endpoint requires the senior or an accepted care-team connection before returning email, medication and appointment summaries. Removed fabricated positive health assessment; UI says "Not assessed". Removed profile token/data console logging and raw response disclosure.
- Role-compatible care invitations only (one senior and the selected caregiver/family role), with recipient/field validation, case-insensitive email matching, rate limits, and atomic acceptance and association insertion. Only the intended recipient may accept.
- New appointment groups restricted to one senior's accepted care team, with participant/type/length validation. Random meeting identifiers no longer disclose medical appointment titles. Appointment/reminder creation now commits together. Previously created appointments, cancellation permissions and removal of former participants require a separate migration/access review.
- Audited missed-reminder notification paths now require a current relationship with the creator-caregiver. Flagged users are excluded from health-risk recipients. Test system-message endpoint unavailable outside testing.
- Added four regression tests covering profile authorization, disconnect revocation, role-compatible invitation/acceptance, appointment group scoping and production demo-message suppression.
- Android workflow cancels superseded PR builds and limits permissions to read. One intermediate Android run (46889867067) failed resolving Gradle dependencies; earlier final baseline built successfully, and the new final revision must be checked again.

Remaining release gates: current HEAD CI and real-device testing; private upload/storage and existing Git-history provenance review; production database schema migration/restore and deployment; verified FCM/SMTP; established socket lifecycle and historical appointment access review; validated fall detection (not implemented); clinical and privacy review; signed Android bundle and Play Console requirements. Existing account data has not been migrated, erased or deployed by this development increment.


### Sixth development increment — emergency acknowledgements, private media and deployment checks

Verified baseline: revision 591479e passed 181 tests (59 warnings), run 46890366843. Android debug build at ab20091 succeeded (run 46890172148). Latest revision must pass its own CI checks.

Implemented:
- Durable per-recipient emergency acknowledgement records, recipient-only idempotent acknowledgement, sender/recipient history, current care-relationship authorization, account deletion cleanup and an accessible status page. Acknowledgement means someone explicitly confirmed seeing an alert, not emergency response or help arriving.
- New profile and medicine photos are size/dimension validated, re-encoded without original metadata and stored outside the public static directory. API responses disclose expiring signed bearer links (15 minutes). Direct legacy public upload paths are blocked; legacy profile images fall back to a placeholder. File replacement and account/medicine deletion remove new images. Medication photo upload uses multipart form data instead of storing an oversized data URL.
- Removed 21 previously tracked upload files from the current branch tree and excluded uploads from Git and Docker. Historical Git objects remain; provenance and history-removal review is outstanding. No history rewrite was performed.
- Production configuration requires an absolute private media directory outside static paths. Added non-destructive schema compatibility check and explicit additive table creation command, with production startup check and regression coverage. Existing column changes still require reviewed engine-specific migrations. Backup and restore procedure in docs/PRODUCTION_RUNBOOK.md.
- Added regression tests for acknowledgements, privacy, image validation/tampering/deletion and schema compatibility.

Remaining external gates: final exact-revision CI, restored staging database rehearsal, encrypted persistent storage and backups, verified SMTP/FCM, physical Android device and accessibility testing, qualified clinical/privacy review, signing and Play Console. Fall detection remains deliberately not implemented/advertised. Merge into main is a source-code milestone, not a deployment or launch approval.


### Hosted staging and release-validation update — 2 December 2026

- Source revision 6488d399 merged into main and passed 186 tests (66 warnings) in GitHub Actions run 46893158762; Android debug build 46893158797 succeeded.
- Railway Saathi staging project: Flask Docker service, private MySQL and separate persistent database/media volumes (500 MB each). Both services reached SUCCESS. Hosted staging URL: https://saathi-web-staging.up.railway.app. HTTPS /healthz, app-info staging identity and unknown API 404 checks passed.
- Isolated MySQL Docker backup/restore rehearsal succeeded at 5b8fbd5 (run 46893958027) and e8a94d4 (run 46895749732). Synthetic records and private image recovery, schema check, SOS acknowledgement and account deletion were verified after restoration. This is not evidence of recovery of Railway production data.
- Connected staging debug APK build succeeded (run 46895749906). This is not a production-signed AAB.
- Added a separate hosted synthetic smoke test with unique accounts and cleanup; latest execution pending at time of writing.
- Railway volume backups and backup schedules are not yet configured. Do not rely on this staging environment for actual care. Paid backup features require owner approval. Firebase project configuration, SMTP, verified operator identity, device testing, clinical/privacy review, signed AAB and Play Console submission remain outstanding. No fall detection or clinical monitoring is claimed.


### Release scope decision — 2 December 2026

Owner decision: web-only deployment and development; Google Play publication and Android release signing are deferred indefinitely. The existing Android prototype and build artifacts are retained, not a release requirement. The live Railway staging website is https://saathi-web-staging.up.railway.app. Revision 023f2387b316a243182ec94e96d95b23060361a4 passed 203 regression tests (66 warnings), the isolated MySQL recovery rehearsal, and live synthetic English speech transcription and AI reply (run 46906367821, attempt 3). Browser and real-device accessibility, Hindi speech, SMTP delivery, backup recovery on the actual host, verified operator information, clinical/privacy review and cost controls remain web release gates. Native FCM and Play Console are not requirements for the website. Staging remains pinned to the verified revision; no real care deployment is claimed. No new paid services or registration purchased.
