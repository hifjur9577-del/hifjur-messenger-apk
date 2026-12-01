# Hifjur Messenger (v1.3) — APK only

A WhatsApp-style messenger as an **Android app only. There is no website
and no Firebase Hosting** — the chat UI (HTML/JS/CSS) is bundled inside
the APK and loaded by a WebView from local files. It talks to Firebase
(Auth + Firestore) and Cloudinary over the network from inside the app.

## What v1.3 adds (the WhatsApp-copy batch)

- **Phone-number login + registration — NO SMS OTP.** Firebase phone
  auth (SMS) needs a PAID Blaze plan since September 2024, so this app
  never sends an SMS or a code. Instead the native bridge
  (`window.AndroidPhoneNumber`, Play Services phone-number hint) shows
  the system picker with the number(s) of the SIM(s) in this phone —
  a number that comes from the SIM in the phone IS the proof of
  ownership. The account is the number + a password, stored in
  Firebase Auth as a synthetic email (`<digits>@phone.hifjur.live`);
  Auth enforces its uniqueness, so one number can never own two
  accounts. If the hint cannot read a number on a device, the user
  registers with Gmail instead and can add a number later from
  Settings → Change number (which re-runs the SIM hint).
- **Contacts, WhatsApp-style.** The native bridge reads the phone's
  address book on-device and hands it to the app as JSON — the contact
  list is NEVER uploaded. Numbers are normalised to E.164 and matched
  against `wa_users.phone`; matched contacts show a Registered badge
  and open a chat, unmatched contacts show an Invite button that opens
  the user's own SMS app with a prefilled invite + the APK link (the
  user sends it from their own SMS plan — free). "Add by number" does
  the same check from a typed number.
- **All send options:** photo, video, audio/music file (Cloudinary
  "video" endpoint, 20 MB cap, playable bubble with the file name),
  voice message (60s cap), text, emoji.
- **Live 1:1 audio + video calls** (WebRTC via Firestore `wa_calls`:
  offer/answer/ICE candidates, ringing/answered/ended/declined/missed),
  incoming-call screen with ringtone, mute, camera on/off, speaker,
  end call, 45s no-answer → missed-call entry in Calls history.
  Calls are 1:1 only — no group calls.
- **WhatsApp-style Settings** (every row wired, no dead buttons):
  Profile (avatar/name/about); Account (Last seen Everyone/Contacts/
  Nobody, Read receipts on/off, Change number, Delete account);
  Chats (Dark/Light theme, wallpaper, font size); Notifications
  (message ding, call ringtone); Storage and data (storage used,
  Clear cache, media auto-download Wi-Fi/mobile data/Never);
  Help/About (version v1.3, releases link).
- **Chat features (long-press a message / chat):** reactions
  (❤️👍😂😮😢🙏, stored on the message doc, tap to see who reacted),
  reply (quote above the new message, tap to jump), forward (pick a
  chat or contact, "Forwarded" label), delete for everyone (sender
  only, message becomes "This message was deleted") and delete for me
  (local only), in-chat search (highlights + jumps), mute chat
  (🔇 icon, no notifications), block user (their messages stop
  arriving in 1:1 chats, unblock from Settings → Blocked list).
- **Stickers (8 packs, all local):** Salam, Islamic, Smileys, Love,
  Animals, Food, Eid/Ramadan, Funny — 6 SVG stickers each under
  `assets/stickers/`, plus a GIF tab with 6 local animated GIFs under
  `assets/gifs/`. Tap sends a `type: 'sticker'` / `type: 'gif'`
  message; nothing extra is stored in Firestore beyond the message.
- **WhatsApp parity:** polls (vote, live results), disappearing
  messages (per-chat Off/24h/7d/90d — messages are hidden after the
  timer; the rules forbid hard deletes), view-once photo/video (opens
  once, then "Opened"), edit message (own text, within 15 min,
  "Edited" label), pin chat (max 3) + archive chat (Archived
  section), starred messages (+ Starred list in the menu), pinned
  messages in a chat (view from Chat info), broadcast lists (one
  message arrives as a 1:1 message to each contact), document sending
  (any file via picker, Cloudinary "raw" endpoint — the preset may
  restrict this on the free plan), chat lock (on-device passcode,
  locked chats in their own section), two-step verification (optional
  6-digit account PIN, stored as a hash on `wa_users`, asked on
  sign-in from a new device — client-side gate, not server
  enforcement), status extras (voice status ≤60s, text status, emoji
  reactions on statuses, status privacy Everyone/My contacts/
  Nobody), group admin controls (add/remove members, make/remove
  admin, group description, group icon, admin-only send), @mentions
  in groups, per-chat wallpaper, media visibility toggle,
  enter-to-send toggle, custom notification tone per chat (4 built-in
  WebAudio tones), silence unknown callers, export chat (text file to
  Downloads) + chat backup (JSON of all chats, local only — no
  Google Drive), location sharing (native GPS bridge + Maps link),
  contact sharing (phone contact as a message card), built-in avatar
  choices in Profile (8 local SVGs, in addition to photo upload).
  NOT built (by design): end-to-end encryption, payments, linked
  devices, Meta AI, Channels, Google Drive backup, group calls,
  screen sharing, business tools.
- **App logo:** `assets/app-logo.png` (1600×1600 PNG — green chat
  bubble with a white phone handset + small white crescent moon,
  WhatsApp-style). It is the Android launcher icon (scaled into
  `res/mipmap-*/ic_launcher.png` at 48/72/96/144/192 px) and is shown
  on the login/loading screen, in the app header, and in the Settings
  profile area.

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
  (see "Google login" below). Email/password stays as fallback, and
  phone-number login (SIM hint, no SMS) is the third option.
- Status tab (24h stories, text or photo), Calls tab (real 1:1
  voice/video call history in v1.3)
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
│           ├── AndroidManifest.xml   INTERNET + RECORD_AUDIO + CAMERA + READ_CONTACTS
│           ├── java/live/hifjur/messenger/MainActivity.java
│           │                        WebView shell: loads
│           │                        file:///android_asset/index.html;
│           │                        file chooser for photo/video pickers,
│           │                        mic + camera permission for voice messages and calls,
│           │                        native Google Sign-In bridge
│           │                        (window.AndroidGoogleSignIn)
│           ├── assets/         the chat app itself (local files only)
│           │   ├── index.html  all screens, relative paths only
│           │   ├── app.js      Firebase + chat logic (v1.3)
│           │   ├── app-logo.png  the app logo (1600×1600; also the
│           │   │               launcher icon source, see assets/ at
│           │   │               the project root)
│           │   ├── stickers/   8 packs × 6 local SVG stickers
│           │   ├── gifs/       6 local animated GIFs
│           │   ├── avatars/    8 built-in avatar SVGs
│           │   ├── firebase/   Firebase JS SDK 10.12.2 COMPAT builds,
│           │   │               vendored locally (no CDN — v1.0 hung on
│           │   │               "Loading..." when the Google CDN
│           │   │               could not load on the phone; v1.2 uses
│           │   │               classic scripts, no ES modules)
│           │   └── style.css   WhatsApp theme
│           └── res/            layout, green theme, launcher icons
├── assets/                     logo source (app-logo.png, 1600×1600)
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
   (`Hifjur-Messenger-v1.3.apk`, debug build — signed with the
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

- `wa_users/{uid}` — name, photo, about, online, lastSeen, phone
  (E.164, from the SIM hint), phoneVerified, phoneAuth,
  lastSeenPrivacy, readReceipts, statusPrivacy,
  twoStepPinHash (SHA-256 hash of the 6-digit PIN, never the PIN),
  mutedChats[], blockedUids[], pinnedChats[] (max 3),
  archivedChats[], starredMsgs[], lockedChats[], broadcasts[]
- `wa_chats/{id}` — members[], isGroup, name, photo, description,
  admins[] (group), adminOnlySend, disappearingTimer (seconds,
  0 = off), pinnedMessages[], lastMessage, lastMessageAt,
  lastMessageMentions[], typingUid/typingAt, unread{}
- `wa_messages/{id}` — chatId, senderId, text, type
  (text/image/video/voice/audio/sticker/gif/poll/document/location/
  contact), mediaUrl, fileName, fileSize, duration, createdAt,
  readBy[], deliveredTo[], deleted, edited, editedAt, replyTo{},
  forwarded, reactions{} (emoji → [uid]), pollQuestion,
  pollOptions[] ({text, votes[]}), viewOnce, viewedOnce,
  stickerPack, stickerName, mentions[], contactName, contactPhone,
  lat, lng
- `wa_status/{id}` — userId, text, mediaUrl, type
  (text/image/voice), duration, reactions{}, createdAt,
  expiresAt (createdAt + 24h)
- `wa_calls/{id}` — callerId, callerName, calleeId, calleeName, kind
  (voice/video), state (ringing/answered/ended/declined/missed),
  offer, answer, callerCandidates[], calleeCandidates[], createdAt,
  endedAt

Rules: signed-in users read only chats they are members of; messages
are editable/deletable by the sender only (delete is a tombstone —
no hard delete); any member may update only `reactions`,
`pollOptions` or `viewedOnce` on a message; group admins may update
members/admins/description/photo/adminOnlySend; admin-only-send
groups reject non-admin sends; 1:1 sends are rejected when the peer
has blocked the sender; status is owner-only to post/delete (anyone
may update only `reactions`); calls are readable only by
caller/callee, created only by the caller in state "ringing" with an
offer, and only the signalling fields may change.

## Tests

jsdom tests (run on this machine, no device needed):
`~/workspace/.test-tools/jsdom-test/hifjur-messenger-test.js`
— `node hifjur-messenger-test.js` — 145 tests, all passing. Covers
tick states, online/last-seen, group vs 1:1 creation, message
send/render, voice 60s cap, status 24h expiry, rules sanity, loading
gate, Calls empty state, the Android project files, native in-app
Google Sign-In (bridge present / bridge absent / no browser login),
phone login via SIM hint (NO SMS OTP), device contacts + SMS invite,
audio/music messages, live 1:1 calls, WhatsApp-style Settings, chat
features (reactions/reply/forward/delete/search/mute/block), stickers
+ GIFs + avatars, WhatsApp parity (polls, disappearing messages,
view-once, edit, pin/archive, starred, pinned messages, broadcast,
documents, chat lock, two-step PIN, status extras, group admin,
mentions, settings extras, export/backup, location, contact), and
the app logo (asset + launcher icons + in-app use).
