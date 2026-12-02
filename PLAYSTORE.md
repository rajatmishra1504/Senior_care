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
     delete their account, both in the app and from a web page. Saathi doesn't
     have this yet.
   - **Health apps declaration** and content rating questionnaire.
   - Store listing: icon (512×512), feature graphic (1024×500), at least 2
     phone screenshots, short and full description.
   - New personal developer accounts must run a **closed test with at least 12
     testers for 14 days** before production access.
4. Promote the release to **Production**.

The app ID is `com.rajatmishra.saathi` (in `mobile/capacitor.config.ts` and
`mobile/android/app/build.gradle`). **It can't be changed after the first upload**,
so change it now if you want a different one.
