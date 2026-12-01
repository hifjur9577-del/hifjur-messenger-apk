# Hifjur Messenger (v1.2) — APK only

A WhatsApp-style messenger as an **Android app only. There is no website
and no Firebase Hosting** — the chat UI (HTML/JS/CSS) is bundled inside
the APK and loaded by a WebView from local files. It talks to Firebase
(Auth + Firestore) and Cloudinary over the network from inside the app.

## What batch 1 includes

- Chats list (avatar, name, last message, time, unread badge, ticks on
  the last outgoing message), 1:1 chat + group chat
- Chat screen: bubbles, ticks (✓ sent, ✓✓ delivered, blue ✓✓ read),
  typing indicator, online / last seen under the name
- Text + photo/video messages (Cloudinary, free unsigned upload:
  cloud `roizfy1e`, preset `hifjur-video` — already proven in
  Hifjur Live Chat), voice messages (max 60s, MediaRecorder)
- Emoji picker, profile (name/photo/about), search, settings with
  English + Bengali language toggle
- Google login is NATIVE and in-app: tapping Google shows the system
  account picker — it NEVER opens a website or browser login page
  (see "Google login" below). Email/password stays as fallback.
- Status tab (24h stories, text or photo), Calls tab (history list UI
  only in batch 1 — **no call buttons; real 1:1 voice/video calls
  come in batch 2**)
- Loading gate: "Loading..." stays until Firebase auth settles — the
  login screen never flashes while still loading
- Green WhatsApp theme (#075E54 header, #25D366 accents,
  #DCF8C6 outgoing bubbles)

## Layout

```
hifjur-messenger/
├── README.md                    this file
├── firestore.rules              Firestore security rules (member-only chats,
│                                sender-only edit/delete, no hard delete)
├── android/                     Android project (this is what builds)
│   ├── build.gradle             root Gradle (AGP 8.2.2)
│   ├── settings.gradle          includes :app
│   ├── gradle.properties
│   ├── debug.keystore           committed debug keystore (public debug
│   │                            key — keeps the SHA-1 stable so Firebase
│   │                            native Google Sign-In keeps working)
│   └── app/
│       ├── build.gradle         applicationId live.hifjur.messenger,
│       │                        minSdk 21 (Android 5.0+), targetSdk 34
│       ├── proguard-rules.pro
│       └── src/main/
│           ├── AndroidManifest.xml   INTERNET + RECORD_AUDIO permissions
│           ├── java/live/hifjur/messenger/MainActivity.java
│           │                        WebView shell: loads
│           │                        file:///android_asset/index.html;
│           │                        file chooser for photo/video pickers,
│           │                        mic permission for voice messages,
│           │                        native Google Sign-In bridge
│           │                        (window.AndroidGoogleSignIn)
│           ├── assets/         the chat app itself (local files only)
│           │   ├── index.html  all screens, relative paths only
│           │   ├── app.js      Firebase + chat logic (v1.2)
│           │   ├── firebase/   Firebase JS SDK 10.12.2 COMPAT builds,
│           │   │               vendored locally (no CDN — v1.0 hung on
│           │   │               "Loading..." when the Google CDN
│           │   │               could not load on the phone; v1.2 uses
│           │   │               classic scripts, no ES modules)
│           │   └── style.css   WhatsApp theme
│           └── res/            layout, green theme, launcher icons
└── .github/workflows/build-apk.yml   GitHub Actions: builds a DEBUG APK
```

The Android shell mirrors the structure of Hafiz's Live Chat APK repo
(github.com/hifjur9577-del/hifjur-live-chat-apk — WebView shell +
Gradle + Actions workflow). All files here were written fresh for this
app; nothing was copied from that repo.

## How the APK gets built

1. Create a GitHub repo (e.g. `hifjur-messenger-apk`) and push this
   whole folder to its `main` branch.
2. GitHub Actions runs `.github/workflows/build-apk.yml`: JDK 17,
   Android SDK 34, Gradle 8.7, `gradle assembleDebug`.
3. Download the APK from the workflow run's artifact
   (`Hifjur-Messenger-v1.2.apk`, debug build — signed with the
   committed debug keystore; the workflow prints the keystore SHA-1
   so a mismatch is visible immediately).
4. Install the APK on the phone. It needs internet (Firebase +
   Cloudinary) but no website.

No Gradle build or install test was run on this machine — the workflow
is the first real build. If Actions fails, its log names the step.

## Firebase setup (one time, before first login works)

The Firebase project **`hifjur-messenger` exists** (Spark free plan, no
billing; region `asia-south1`) and the real web config is already
filled in `android/app/src/main/assets/app.js` (apiKey,
authDomain `hifjur-messenger.firebaseapp.com`, projectId
`hifjur-messenger`, storageBucket
`hifjur-messenger.firebasestorage.app`, messagingSenderId
`1066232101866`, appId `1:1066232101866:web:5c9f9206e65c69b5bad093`).
The app shows a setup message and refuses auth only if the config is
ever removed. One-time console steps already done (re-check if login
ever fails):

1. Firebase console → project `hifjur-messenger` created.
2. Authentication → Email/Password + Google sign-in enabled.
3. Firestore → database created (production mode, `asia-south1`),
   then `firestore.rules` applied (console Rules tab, or
   `firebase deploy --only firestore:rules`).
4. Project settings → Your apps → Web app → config copied into
   `app.js` (done — values above); rebuild the APK after any change.
5. Google login (native, in-app — no browser): register the APK's
   SHA-1 and fill the web client ID — see "Google login" below.
   Without these two, tapping Google shows an error.

## Google login: native, inside the app (no browser)

Tapping "Google diye Login" NEVER opens a website or browser login
page. The flow is:
1. The page calls `window.AndroidGoogleSignIn.signIn()` (a JavaScript
   bridge in MainActivity.java).
2. Android shows the native Google account picker (the system dialog).
3. MainActivity gets the Google ID token and hands it back to the page
   (`window.__hmGoogleToken`), which signs in to Firebase with
   `signInWithCredential(GoogleAuthProvider.credential(idToken))`.
4. If the page is opened outside the APK (no bridge), Google login is
   refused with a plain in-app message — no URL ever opens.
   Email/password login stays as the in-app fallback.

Two one-time setup steps (both in the Firebase console):
- **SHA-1 fingerprint:** Project settings → Your apps → Android app
  `live.hifjur.messenger` → "SHA certificate fingerprints" → Add
  fingerprint:
  `5F:D1:48:14:20:EE:B0:8F:50:43:15:41:B9:83:B4:8A:04:D8:70:1E`
  (SHA-256:
  `E8:4E:6C:21:DF:B0:58:81:81:B1:44:14:E9:C7:43:75:BF:D1:F0:45:7F:1B:DF:B7:78:CA:3B:DC:A8:3B:21:DB`)
  This SHA-1 comes from the committed `android/debug.keystore`
  (standard public Android debug key: alias `androiddebugkey`,
  password `android` — debug-only, never for release signing).
  The keystore is committed on purpose: a runner-generated keystore
  would change the SHA-1 on every build and break Google login. The
  workflow prints the keystore SHA-1 on every run so a mismatch is
  visible immediately.
- **Web client ID:** already filled in MainActivity.java as
  `GOOGLE_WEB_CLIENT_ID` =
  `1066232101866-ql4vf62u8kk49afja277df9irb72rdf1.apps.googleusercontent.com`
  (Project settings → Your apps → Web app → Web client ID). It MUST
  be the web client ID — the Android client ID does not return an
  ID token.

## Data model (Firestore)

- `wa_users/{uid}` — name, photo, about, online, lastSeen
- `wa_chats/{id}` — members[], isGroup, name, photo, lastMessage,
  lastMessageAt, typingUid/typingAt, unread{}
- `wa_messages/{id}` — chatId, senderId, text, type
  (text/image/video/voice), mediaUrl, duration, createdAt,
  readBy[], deliveredTo[], deleted
- `wa_status/{id}` — userId, text, mediaUrl, createdAt,
  expiresAt (createdAt + 24h)

Rules: signed-in users read only chats they are members of; messages
are editable/deletable by the sender only (delete is a tombstone —
no hard delete); status is owner-only to post/delete.

## Tests

jsdom tests (run on this machine, no device needed):
`~/workspace/.test-tools/jsdom-test/hifjur-messenger-test.js`
— `node hifjur-messenger-test.js` — covers tick states,
online/last-seen, group vs 1:1 creation, message send/render,
voice 60s cap, status 24h expiry, rules sanity, loading gate,
Calls empty state, the Android project files, and native in-app
Google Sign-In (bridge present / bridge absent / no browser login).
