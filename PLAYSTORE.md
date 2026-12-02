# Taking Saathi to the Google Play Store

The Android app (`mobile/`) is a Capacitor app that opens your **hosted** Saathi
server. So there are three stages:

1. Host the backend on the internet (HTTPS).
2. Build the Android app pointing at that address.
3. Publish it on Google Play.

---

## 1. Host the backend

The repo includes a `Dockerfile`, so any host that runs Docker works
(Render, Railway, Fly.io, a VPS, etc.).

1. Create a new **Web Service** from this GitHub repo and choose Docker.
2. Add environment variables from `.env.example`. At minimum:
   - `SECRET_KEY`, `JWT_SECRET_KEY`, `SECURITY_PASSWORD_SALT`: long random values
     (`python -c "import secrets; print(secrets.token_hex(32))"`)
   - `OPENROUTER_API_KEY`, `ASSEMBLYAI_API_KEY`: your **new** keys
   - `DATABASE_URL`: a real database (MySQL works out of the box). The default
     SQLite file is wiped whenever a cloud container restarts.
   - `TZ`: your users' time zone (reminders use server local time)
   - `SMTP_USERNAME` / `SMTP_PASSWORD` for emergency emails (optional)
   - `MAPS_USER_AGENT`: your app name and a contact, e.g. `Saathi/1.0 (you@example.com)`.
     Nearby hospitals use the free OpenStreetMap services, which ask for this.
     For heavy traffic, run your own Overpass server or switch to a paid places API.
   - `GOOGLE_PLACES_API_KEY` (optional): turns on rated "Best in your city" lists.
     Create it in Google Cloud Console, enable **Places API (New)**, and restrict
     the key to that API and your server's IP. Rating fields are billed per
     request after the monthly free allowance; results are cached for a day per
     city and category to keep costs down.
3. Deploy, then open the HTTPS address it gives you (for example
   `https://saathi.onrender.com`) and check that you can log in.

Run only **one** instance: chat rooms and the reminder checker are kept in memory.

### Running locally

```bash
pip install -r requirements_updated.txt
cp .env.example .env     # then fill it in
python app.py            # development, http://127.0.0.1:5000
python wsgi.py           # production server, port 8000
```

## 2. Build the Android app

### On GitHub (no Android Studio needed)

1. In the GitHub repo go to **Settings → Secrets and variables → Actions →
   Variables** and add `SAATHI_SERVER_URL` = your HTTPS address from step 1.
2. Go to **Actions → Android build → Run workflow**.
3. When it finishes, download **saathi-debug-apk** from the run page, copy the
   APK to an Android phone and install it to test.

### On your laptop (Android Studio)

Needs Node.js 24+, JDK 21 and Android Studio.

```bash
cd mobile
npm install
set SAATHI_SERVER_URL=https://your-server-address   # PowerShell: $env:SAATHI_SERVER_URL="https://..."
npx cap sync android
npx cap open android
```

## 3. Publish on Google Play

### Create an upload key (once, keep it safe forever)

```bash
keytool -genkey -v -keystore saathi-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias saathi
```

**Do not commit this file or lose it.** Back it up with its passwords.

Then add these as GitHub **Secrets** (same settings page, Secrets tab):

| Secret | Value |
| --- | --- |
| `SAATHI_KEYSTORE_BASE64` | the `.jks` file encoded as base64 (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("saathi-release.jks"))`) |
| `SAATHI_KEYSTORE_PASSWORD` | keystore password |
| `SAATHI_KEY_ALIAS` | `saathi` |
| `SAATHI_KEY_PASSWORD` | key password |

Re-run the workflow. It now also produces **saathi-release-aab**, the file you
upload to Play. The version number increases automatically on every run.

### Play Console

1. Create a developer account at play.google.com/console (one-time fee).
2. **Create app**, then upload the `.aab` to **Internal testing** first.
3. Google requires these before you can go public. Saathi handles health
   data, so expect a careful review:
   - **Privacy policy URL**: a public page explaining what data you collect
     (health records, medicines, messages, voice recordings) and why.
   - **Data safety form**: declare the same data, including **precise location**
     (used for nearby hospitals and shared with family only when the senior
     sends an SOS).
   - **Account deletion**: apps that let people create accounts must let them
     delete their account, both in the app and from a web page. Saathi implements in-app and web account deletion; verify both on the deployed build.
   - **Health apps declaration** and content rating questionnaire.
   - Store listing: icon (512×512), feature graphic (1024×500), at least 2
     phone screenshots, short and full description.
   - Personal developer accounts created after 13 November 2023 must run a closed test with at least 12 continuously opted-in testers for 14 days before applying for production access.
4. Apply for production access when eligible and promote only after passing every launch gate below.

The app ID is `com.rajatmishra.saathi` (in `mobile/capacitor.config.ts` and
`mobile/android/app/build.gradle`). **It can't be changed after the first upload**,
so change it now if you want a different one.


## Release gates (reviewed 2 December 2026)

- The mobile project currently declares target API 37. Google Play currently requires at least API 36 for new phone apps and updates; confirm the effective target in the built AAB and check current policy before submission.
- Docker enables `SAATHI_PRODUCTION=1`. Configure distinct strong signing secrets, a persistent database, restricted CORS, HTTPS APP_BASE_URL, operator name and support email before starting it. Never commit credentials.
- Deploy staging first. Check database migration/backup/restore, real SMTP, revoked accounts, consent, SOS failure cases, care-team permissions and real-device calls. Emergency services are NOT dispatched by this app.
- Verify signing configuration and HTTPS host before generating the AAB; install and test on representative older and current Android phones, including TalkBack, font scaling, weak connectivity, permissions, and offline fallback.
- Complete Health apps declaration, Data safety form, privacy policy URL, deletion URL and app access instructions using actual deployed data flows, including optional personal health readings and consented check-ins. Review with qualified medical and privacy professionals. No clinical monitoring or medical device functionality is claimed.

### Draft store listing (verify against the signed build)

Short description: Medication reminders, personal health journal and family care coordination.

Full description: Saathi helps older adults organize everyday routines, record personal health measurements, stay connected with their chosen care team and find nearby help. Users can manage reminders, view saved contacts, and send voluntary wellness check-ins. Supported features depend on network access, device permissions and server availability. Saathi is not a medical device and does not diagnose, treat, cure or prevent any medical condition. It does not replace professional medical care or emergency services. Consult a qualified healthcare professional for medical advice.

### Official policy references

- Target API: https://support.google.com/googleplay/android-developer/answer/11926878
- Health content and services: https://support.google.com/googleplay/android-developer/answer/16679511
- Health declaration: https://support.google.com/googleplay/android-developer/answer/14738291
- User data: https://support.google.com/googleplay/android-developer/answer/10144311
- Closed testing: https://support.google.com/googleplay/android-developer/answer/14151465
