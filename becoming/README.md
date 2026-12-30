# Becoming — Interactive Vision Map

A multi-user annual vision board in the original twilight-village style. The public sample
world is a temporary interactive preview. Each signed-in user's account is isolated by
Firebase Authentication and Firestore rules. No personal seed or preset account email is
included in the public app.

## 1. Run locally
Use Node 24 (22.18+ supported). In the folder containing package.json:

    npm ci
    npm run dev

Open http://localhost:3000. Without Firebase configuration, the sample map, milestone
editing, temporary photo uploads and map PDF export work. Year Wrapped requires sign-in. Sign-in will display a
configuration notice.

## 2. Configure Google sign-in and private cloud storage

Use a NEW Firebase project that you control, separate from Developer Cafe. Do not deploy
these rules into a project containing another app's database: doing so may replace its
existing rules. This project does not depend on the Google AI Studio provisioned project.

1. Go to https://console.firebase.google.com and create a project, e.g. becoming.
2. Register a Web app (Project settings > Your apps > Web). Copy the web config values
   to a private .env file copied from .env.example, mapping apiKey to VITE_FIREBASE_API_KEY,
   authDomain to VITE_FIREBASE_AUTH_DOMAIN, projectId to VITE_FIREBASE_PROJECT_ID, appId to
   VITE_FIREBASE_APP_ID, and messagingSenderId to VITE_FIREBASE_MESSAGING_SENDER_ID.
   These client config identifiers are not server secrets; access control comes from rules.
3. Authentication > Sign-in method: enable Google. Select the required support email.
   Authentication > Settings > Authorized domains: add localhost for local testing.
4. Build > Firestore Database: create the default database in Production mode. In Rules,
   replace the default rules with the full included firestore.rules, click Publish.
   Alternatively: firebase deploy --only firestore:rules --project YOUR_PROJECT_ID
   from this folder, using Firebase CLI signed in to your own project.
5. For the MVP, leave VITE_FIREBASE_PHOTO_STORAGE=firestore and storageBucket blank.
   Authenticated compressed JPEGs, up to 700,000 base64 characters each, are saved in
   separate protected Firestore documents. This avoids needing a Cloud Storage bucket.
   Firestore usage quotas apply; this is not unlimited free storage. Each destination
   supports up to 40 photo slots, 50 milestones and a world up to 100 destinations.
6. Restart npm run dev (VITE_* variables are read when the client starts/builds).
   Sign in and complete onboarding, then test adding a vision, marking a milestone,
   adding a photo, signing out and signing back in. Test another Google account: it
   must start with its own empty onboarding, not show the first user's worlds.

**Import previous local progress:** On first sign-in, the onboarding screen offers
"Import a saved world from this browser." The prior Becoming version must have been
used in the SAME browser profile and origin (localhost:3000). Import requires explicit
confirmation, copies the selected active local world and photos into the signed-in
account, and leaves the original browser data untouched. Guest-preview edits after this
upgrade are temporary. The original world is never uploaded automatically.

## Optional Firebase Storage photo mode

The MVP works without Cloud Storage. If you explicitly want a Firebase Storage bucket,
enable it in your own project (Firebase requires a Blaze billing plan for Cloud Storage).
Configure spending alerts and quotas; monitor actual usage. Publish storage.rules in
Firebase Storage > Rules, put the bucket name in VITE_FIREBASE_STORAGE_BUCKET and set
VITE_FIREBASE_PHOTO_STORAGE=storage. Photos use authenticated SDK downloads rather than
public bearer download URLs. Set the bucket CORS config: edit cors.json to include the
exact production origin, then run:

    gcloud storage buckets update gs://YOUR_BUCKET --cors-file=cors.json

Do not publish storage rules unless you actually use the Storage option. The default
Firestore photo mode needs no bucket and no CORS setup. Existing photos retain their
original storage mode.

## Optional Gemini recap
Regular recap, PDF and village-card exports need no API key. For AI, set GEMINI_API_KEY
in .env from your own Google AI Studio API key; never commit it or put it into VITE_*.
The AI button asks before transmitting text to Gemini; photos are not sent. The default
model is configurable in GEMINI_MODEL. AI_DAILY_LIMIT defaults to 25 per running server
process, resets on restart, and is not a provider-side spend limit. Set it to 0 to disable
AI. Live Gemini and live Google account sign-in require your own configuration and
connection; the public demo works without them.

## Deploy on Render
Create a NEW private GitHub repository and push this source (gitignore excludes .env and
node_modules). Use a Render Node Web Service, not Static Site, for the optional AI endpoint.

    Build command: npm ci && npm run build
    Start command: npm start

Set NODE_ENV=production and all populated VITE_FIREBASE_* variables from your .env as
Render environment variables BEFORE building. Optional GEMINI_API_KEY belongs only in
Render environment variables; omit if not needed. Add the deployed hostname to Firebase
Authentication authorized domains. Health check: /api/health. Test deployed app in a
second browser profile. Never commit .env or server credentials.

## Persistence and limits
Signed-in worlds load from the user's own Firestore paths. Text edits are queued and
debounced to reduce writes; sign-out waits for queued saves and warns if a save fails.
A tab closed immediately after editing may interrupt a save; allow a moment for changes
to sync. Multiple devices can access saved worlds; this MVP does not perform real-time
collaborative merge/conflict resolution, so avoid simultaneously editing the same world
on multiple devices. Future worlds open on January 1 local device time; 2027 is available
as a challenge preview in 2026. Only explicitly selected carry/rewrite visions transfer;
photos and completed milestones remain in the old world.

## Verification
Run `npm run lint`, `npm test` (calendar tests), and `npm run build`.
The included `tests/firestore.rules.mjs` is an executable rules test, not a list of planned
cases. To rerun it with Firebase CLI and a compatible Java runtime:

    firebase emulators:exec --only firestore --project demo-becoming "npm run test:rules"

This tests an owner's create/read/edit/delete operations and denies guest and
cross-account access. Use the demo project ID only; the test creates synthetic data.
