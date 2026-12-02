# Saathi — AI-Assisted Senior Care Web Application
## Consolidated project report

| Project information | Details |
| --- | --- |
| Project | Saathi (Senior_care) |
| Report date | 2 December 2026 |
| Repository | [Senior_care](https://github.com/rajatmishra1504/Senior_care) |
| Hosted website | [Saathi staging](https://saathi-web-staging.up.railway.app) |
| Release target | Responsive web application; Google Play publication deferred |
| Verified application revision | `023f2387b316a243182ec94e96d95b23060361a4` |
| Deployment | Railway staging — verified running |
| Regression result | 203 passed, 0 failed, 66 warnings |
| Release classification | Engineering-validated staging pilot; not approved for clinical or emergency dependence |

This report supersedes the earlier Android-first release plan. The [previous detailed development report and historical milestones](https://github.com/rajatmishra1504/Senior_care/blob/ccb37abead09c13352395cd4ea37773381a7bca6/docs/PROJECT_REPORT.md) remain available in Git history. Historical attribution is preserved; this report does not claim sole authorship of all repository contributions.

---

## Abstract

Saathi is a web-based senior-care coordination platform that connects older adults with their existing family members and caregivers. It combines medication and activity reminders, appointments, communication, wellness check-ins, a private health journal, human-reviewed prescription transcription and emergency alert acknowledgement in a responsive browser interface.

The application uses Flask and SQLAlchemy for backend services, Vue for its frontend, MySQL for persistent hosted data, Socket.IO for real-time updates, OpenRouter for AI-assisted conversation, and AssemblyAI for speech transcription. Its routine-change scoring uses reminder history and statistical rules to identify patterns that may warrant a care-team check-in. The system is designed for organization and communication rather than diagnosis, treatment decisions or emergency dispatch.

Development addressed access-control gaps, misleading demo data, session security, private media, provider failure handling, deployment checks and reproducible testing. The current verified release passed 203 regression tests and an isolated MySQL recovery rehearsal. Live tests established hosted account workflows, public AI connectivity, and English synthetic speech transcription followed by an authenticated AI reply. Saathi is accessible through an HTTPS Railway staging website. Remaining public-launch work includes browser/device accessibility, operating costs, email delivery, production backup recovery, privacy review and clinical review.

**Keywords:** senior care, accessible web application, Flask, Vue, MySQL, natural language processing, routine anomaly detection, OCR, care coordination.

## 1. Introduction and problem statement

Older adults may need help organizing daily activities, medicines and appointments, particularly when family members live elsewhere. Care information can become fragmented across calls, messages and paper prescriptions. Small interfaces, complex navigation and typing requirements can also make digital tools difficult to use.

Saathi provides a common space for a senior and an accepted care team. Its principal purpose is to reduce coordination friction while preserving the senior's control over personal information. It does not replace medical professionals, caregivers or local emergency services.

### 1.1 Objectives

1. Provide role-specific, mobile-friendly dashboards for seniors, family members and caregivers.
2. Organize daily reminders, medications and appointments with understandable status information.
3. Offer text and voice assistance with truthful capability limits and graceful service failure.
4. Enable voluntary wellness updates, communication, saved contacts and emergency acknowledgement.
5. Store private health readings and reviewed prescription notes without automated clinical interpretation.
6. Enforce authentication, accepted relationships, consent and data deletion.
7. Deploy the website over HTTPS with persistent storage and reproducible verification.
8. Keep the active release web-only and manage infrastructure and third-party usage costs.

### 1.2 Scope

The active product is the responsive website. The existing Capacitor Android prototype is retained for reference, but native push delivery, app signing, Play Console registration and app-store publication are not web-release requirements. The hosted service remains staging; synthetic test data is recommended until the public-launch gates in section 10 are satisfied.

## 2. Users and functional requirements

| Role | Main responsibilities |
| --- | --- |
| Senior | Manage personal reminders, record private readings, review prescription notes, initiate wellness or SOS updates, communicate with the accepted care team |
| Family | Accept invitations, view authorized care information, coordinate appointments and contacts, receive and acknowledge relevant alerts |
| Caregiver | Manage authorized care activities, medicines and appointments; communicate with assigned seniors and receive relevant alerts |

Care relationships require invitation and acceptance. Knowing a senior's account ID does not grant access. Role checks and relationship checks are applied to audited routes; historical records and established socket sessions still require additional lifecycle review.

## 3. System design and architecture

```mermaid
flowchart TD
    B["Mobile or desktop browser — Vue SPA"] -->|"HTTPS / REST / JWT"| F["Flask application — Railway Docker service"]
    B <-->|"Socket.IO updates"| F
    F --> D[("Private MySQL")]
    F --> M["Private media volume"]
    F --> W["Reminder and routine-check worker"]
    W --> D
    F --> A["AI assistant and local intent rules"]
    A --> O["OpenRouter"]
    F --> T["AssemblyAI speech-to-text"]
    F --> R["Local Tesseract OCR"]
    F --> P["OpenStreetMap / optional Google Places"]
    F --> J["Jitsi meeting links"]
    F -. "SMTP not configured" .-> E["Email provider"]
```

### 3.1 Technology stack

| Layer | Implementation |
| --- | --- |
| Frontend | Vue 2, Vue Router, Bootstrap, application design CSS, browser speech synthesis |
| API | Python 3.11, Flask 3, REST endpoints, Flask-JWT-Extended |
| Persistence | SQLAlchemy 2; SQLite in development/tests and MySQL on Railway |
| Real-time communication | Flask-SocketIO, eventlet, in-app inbox records |
| AI | OpenRouter model `openai/gpt-4o-mini`, tool calling and local rules |
| Speech recognition | AssemblyAI v2 HTTP transcription API, `universal-2` |
| OCR | Local Tesseract, English/Hindi recognition configuration |
| Geographic services | OpenStreetMap/Overpass/Nominatim; optional Google Places |
| Deployment and QA | Docker, Railway, GitHub Actions, pytest |
| Historical mobile prototype | Capacitor Android; outside active release scope |

The single-server deployment matches the current in-memory Socket.IO and reminder-worker design. Horizontal scaling requires shared state and worker coordination rather than simply starting more replicas.

## 4. Implemented modules

| Module | Implementation and boundaries |
| --- | --- |
| Authentication | Registration, login, refresh tokens, password-bound session validity, logout revocation and deletion |
| Care relationships | Role-compatible invitations, acceptance, disconnection and audited access enforcement |
| Daily care | Medicine management, recurring reminders, activity tracking, appointment management and missed-reminder notifications |
| Health journal | User-entered blood pressure, pulse, oxygen, glucose, weight and temperature; private to the senior |
| Prescription notes | Temporary image OCR and editable text; human review required before saving |
| Wellness check-in | Explicit consent to send a selected status to accepted contacts |
| Emergency help | Saved contact details, optional location sharing, in-app alerts and acknowledgement history |
| Communication | Messages, read status, Socket.IO updates and authorized call-room/appointment flows |
| AI assistant | Public FAQ/calculator and authenticated conversation with supported care tools |
| Nearby help | Geographic search and emergency numbers; provider data may be incomplete or stale |
| Accessibility | Responsive navigation, text scaling, contrast and display preferences; actual assistive-technology validation remains pending |
| Privacy controls | Private media, expiring links, account deletion, documented policies and configurable operator details |

### 4.1 Core care workflow

A senior registers, invites an existing family member or caregiver, and the recipient accepts. The authorized care team can coordinate reminders and appointments. A senior can mark activities completed, send a voluntary wellness update, and access their own journal. An emergency alert is recorded for eligible recipients; recipients can explicitly acknowledge seeing it.

Acknowledgement is not proof that assistance has arrived. Neither saved inbox messages nor network/provider acceptance proves delivery to a person.

### 4.2 Private health information

The journal validates measurement type, unit and broad input bounds. Those bounds are input checks, not clinically normal ranges. The journal does not issue diagnoses or medication advice. Prescription images are processed as temporary OCR inputs; editable notes are saved only after review. Scanned handwriting and clinical accuracy have not been independently validated.

## 5. AI, NLP and statistical methods

### 5.1 Voice assistant pipeline

```mermaid
flowchart LR
    I["Recorded audio"] --> S["AssemblyAI transcription"]
    X["Typed question"] --> N["Assistant intent processing"]
    S --> N
    N --> U["Urgent phrase checks / local rules"]
    U --> A["AI tool calling when applicable"]
    A --> C["Authorized application actions"]
    C --> R["Saved text response / browser speech"]
```

The backend accepts a bounded audio upload (5 MiB), sends it to AssemblyAI, polls for the transcript with timeouts, and attempts provider transcript deletion after processing. Empty audio, missing credentials, service errors and timeouts receive actionable responses. The transcription repair replaced the legacy SDK call that had returned HTTP 500.

The assistant includes rule-based intent parsing and optional model tool calls for reminders, medicines, saved contacts, nearby places and care alerts. Public chatbot questions use local arithmetic and feature-specific answers where appropriate, or the configured model. No live-news retrieval is implemented. Provider failures are reported rather than hidden behind generic greetings.

English speech and a correct AI answer were verified using synthetic audio. Hindi and other language selectors exist, but live accuracy across accents, languages and real microphones is not established. The assistant requires network access for cloud speech and AI; it is not a guaranteed emergency mechanism.

### 5.2 Routine-change scoring

The existing routine-check component compares recent reminder completion patterns with a senior's own history. The earlier design uses a three-day recent window and a 28-day preceding baseline, with adherence differences, repeated missed reminders, response delays, inactivity and recorded distress phrases as signals. A beta-binomial comparison is used for the adherence component, while other signals are rule-based.

This is an engineering heuristic for identifying routine changes, not a trained clinical predictor. No labeled clinical outcome dataset, sensitivity/specificity study or medical validation has been established. Scores should prompt human review, never imply disease or substitute for clinical evaluation.

### 5.3 Geographic ranking

When a Google Places key is configured, the earlier recommendation method uses a Bayesian weighted rating to reduce the influence of very small review samples:

`score = (v × R + m × C) / (v + m)`

Here `v` is the review count, `R` the average rating, `C` the prior rating and `m` the prior weight. Ratings are not measures of clinical quality. Google Places is optional and not verified in the current hosted setup. Unrated OpenStreetMap results must remain clearly identified.

## 6. Database and access model

| Entity or relationship | Purpose |
| --- | --- |
| User / Role | Account identity and senior, family or caregiver role |
| RelationshipInvitation / senior association | Consent and accepted care relationships |
| Reminder / ReminderLog | Schedules and completion/missed history |
| MedicineManager | Medication organization records |
| Appointments / Events | Care scheduling |
| Message | Communication and saved alerts |
| VoiceAssistantChat | Transcript and assistant reply history |
| UserSettings | User display and app preferences |
| RiskAssessment | Stored routine-change assessment |
| SavedContact | Personal doctor, hospital, pharmacy or emergency contacts |
| HealthReading | Private user-entered measurements |
| PrescriptionNote | Human-reviewed private prescription text |
| EmergencyReceipt | Per-recipient explicit SOS acknowledgement |
| RevokedToken | Invalidated JWT identifiers |
| PushDevice | Optional native notification registration; not required for web release |

The application enforces database relationships and authorization in the API. The production schema preflight detects missing tables and columns. It does not replace reviewed migrations or verify all constraints, data quality and indexes.

## 7. Security, privacy and reliability

Implemented safeguards include environment-based secrets, production configuration checks, HTTPS, restricted CORS, request size limits, rate limiting and security headers. Audited senior summaries, medication access, invitations and new appointment groups require appropriate care relationships. Password changes invalidate previously issued JWTs; account deletion removes relevant private records.

Profile and medication photos are re-encoded with source metadata removed and stored outside the public static directory. Signed image links expire after 15 minutes; they are bearer links and can be used by a recipient who obtains them before expiry. They are not equivalent to end-to-end encryption or an authenticated medical document vault. The prior public upload files were removed from the current release tree, but Git history still requires provenance and privacy review.

External services can receive user-submitted audio, text, context, location queries or meeting information as applicable. Provider deletion is best effort, not a guarantee of deletion from every external system. Actual privacy disclosures, data retention, consent, operator identity and support contact details must be reviewed before real care data is accepted.

The system does not provide 24/7 clinical monitoring, emergency dispatch, validated fall detection or guaranteed notification delivery. Do not present it as a medical device or a substitute for emergency services.

## 8. Verification and results

### 8.1 Automated regression evidence

| Milestone | Result |
| --- | --- |
| Earlier merged release | 186 tests passed |
| Public chatbot repair | 199 tests passed |
| Current verified transcription repair | 203 tests passed; 0 failed; 66 warnings |
| Final merged revision | 203 passed in 78.72 seconds |
| Isolated MySQL recovery rehearsal | Passed |

The regression suite covers application behavior, access restrictions, medical-note and journal handling, emergency receipts, private storage, authentication, AI fallback and mocked provider failures. Automated test counts are not a measure of clinical accuracy or complete system coverage.

- [Final merged regression run](https://github.com/rajatmishra1504/Senior_care/actions/runs/46912983067)
- [Final MySQL recovery rehearsal](https://github.com/rajatmishra1504/Senior_care/actions/runs/46912983672)

### 8.2 Hosted verification evidence

| Scenario | Evidence status |
| --- | --- |
| HTTPS health endpoint and database connectivity | Passed |
| Synthetic registration, login and accepted care connection | Passed |
| Private health journal and prescription notes | Passed |
| Unauthorized senior profile access blocked | Passed in hosted smoke flow |
| Private photo upload, retrieval and deletion | Passed |
| Emergency alert acknowledgement | Passed |
| Synthetic account deletion | Passed |
| Public calculator and general OpenRouter reply | Passed |
| Live English synthetic speech transcription | Passed |
| Authenticated AI response to spoken question | Passed |
| Physical microphone, audio playback, Hindi speech | Not yet verified |
| Real SMTP delivery and password reset email | Not configured/verified |
| Live map results and actual video-call quality | Not fully verified |

- [Hosted synthetic account smoke test](https://github.com/rajatmishra1504/Senior_care/actions/runs/46896502911)
- [Live public AI verification](https://github.com/rajatmishra1504/Senior_care/actions/runs/46902428350)
- [Live voice verification, successful third attempt](https://github.com/rajatmishra1504/Senior_care/actions/runs/46906367821/attempts/3)

The original live voice test returned HTTP 500. After the repair was merged and the exact revision deployed, the same synthetic speech scenario passed. The question asked the capital of France, the transcript matched the expected words, and the authenticated AI response contained “Paris.” The test account was deleted. These tests used synthetic information, not patient records.

### 8.3 Backup and recovery

The isolated Docker/MySQL rehearsal created test records and private media, backed them up, restored into a separate environment, checked schema compatibility, and verified recovered records, acknowledgement and account deletion. This is not a recovery drill of the actual Railway volumes. Production backup schedules and recovery evidence remain outstanding.

## 9. Deployment and operating costs

The verified staging revision is deployed on Railway using the existing Docker service, private MySQL and persistent media storage. Railway reported successful deployment of commit `023f2387b316a243182ec94e96d95b23060361a4`. Staging is pinned to that code revision; future automatic branch deployments require restoring branch tracking or explicitly deploying another reviewed revision.

| Integration | Current state |
| --- | --- |
| Railway HTTPS and MySQL | Running |
| OpenRouter | Configured and live response verified |
| AssemblyAI | Configured and synthetic transcription verified |
| Local OCR | Implemented; regression coverage |
| SMTP | Credentials and delivery test outstanding |
| Optional Google Places | Not configured/verified |
| Native FCM | Deferred for web-only release |
| Google Play and Android signing | Outside current scope |

The website avoids Google Play registration and publishing expenses. It still has recurring infrastructure and usage-based AI/speech costs. Monthly cost depends on hosting resources, model input/output tokens, audio duration and optional external services. Provider credit limits, quotas and monitoring should be set and reviewed before public traffic. No fixed recurring amount is guaranteed by this report. No additional paid service was purchased for this documentation update.

## 10. Limitations and web release gates

| Priority | Required work |
| --- | --- |
| P0 — privacy and medical safety | Review actual data flows, retention, clinical wording, emergency limitations and operator/support information; review historical uploads |
| P0 — operational reliability | Verify actual persistent-volume backup/recovery, monitoring, SMTP delivery, account recovery and incident response |
| P0 — cost and abuse control | Persistent per-account AI and speech quotas, provider spending caps, abuse monitoring and load tests |
| P0 — access review | Complete historical appointment access and established socket lifecycle audit |
| P1 — browser usability | Test mobile/desktop browsers, keyboard navigation, screen readers, microphone/camera permissions, font scaling, low bandwidth and offline failure states |
| P1 — care usability | Test real-world reminder timing, accessible emergency status, Hindi speech and actual video-call behavior |
| P1 — optional web features | Evaluate installable PWA, browser notifications, and offline shell with careful private-data caching rules |
| Deferred | Native Android publication, signed AAB, Firebase native push and unvalidated fall detection |

A public web release should follow these gates and the [production runbook](PRODUCTION_RUNBOOK.md). A successful code merge, staging deployment and test suite are necessary engineering milestones, not proof that the system is clinically suitable or ready to collect real patient data.

## 11. Reproducibility and repository organization

Key code locations:

- `backend/routes/` — authentication, care, medical notes, messaging, emergency and assistant endpoints.
- `backend/ai/` — assistant intents/tools and routine-change scoring.
- `backend/services/transcription.py` — current bounded speech-transcription integration.
- `backend/services/media.py` — private image processing and signed links.
- `frontend/static/` and `frontend/templates/` — browser interface.
- `tests/` — regression and security tests.
- `scripts/hosted_staging_smoke.py` — synthetic hosted account checks.
- `.github/workflows/` — CI, recovery rehearsal and live-provider checks.
- `docs/PRODUCTION_RUNBOOK.md` — release, migration and recovery procedure.

Local setup with Python 3.11:

```bash
git clone https://github.com/rajatmishra1504/Senior_care.git
cd Senior_care
python -m venv venv
# Windows: venv\Scripts\activate
# Linux/macOS: source venv/bin/activate
pip install -r requirements_updated.txt
# Configure a local .env using .env.example; never commit credentials.
python app.py
```

Use a disposable test database for `python -m pytest`. Do not point the tests at hosted or production data. For deployment follow the runbook, verify the intended commit and run the hosted synthetic checks after deployment.

## 12. Conclusion

Saathi has evolved from a senior-support web project into an integrated AI-assisted care coordination website with a hosted database, private health tools, explicit emergency acknowledgement, stronger permissions and reproducible regression and live-provider checks. The active delivery choice is now web-only, reducing publication overhead while preserving access from phones and desktops.

The demonstrated engineering results are 203 passing regression tests, a successful isolated MySQL recovery rehearsal, working hosted synthetic account workflows, and a verified live English speech-to-text and AI-response path. The next stage is to make the website safe, affordable and accessible for a limited real-world pilot after privacy, operational and clinical review, rather than treating a working staging deployment as a finished healthcare service.

---

**Supporting documents:** [README](../README.md) · [Production runbook](PRODUCTION_RUNBOOK.md) · [Historical Android guide](../PLAYSTORE.md) · [Previous development report](https://github.com/rajatmishra1504/Senior_care/blob/ccb37abead09c13352395cd4ea37773381a7bca6/docs/PROJECT_REPORT.md)
