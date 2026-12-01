// Hifjur Messenger (v1.3) — APK only. No website, no hosting.
// The chat app is bundled inside the APK (file:///android_asset/) and
// talks to Firebase (Auth + Firestore) and Cloudinary over the network.
// Firebase project "hifjur-messenger" — the real web config is filled
// in below (see README.md). If the config is ever removed, the app
// shows a setup message and refuses auth until real config is in place.
// v1.2: the Firebase JS SDK 10.12.2 is VENDORED locally under
// assets/firebase/ as COMPAT (UMD) builds, loaded by index.html with
// classic <script> tags — no ES modules, no CDN import. v1.0 loaded
// the SDK from the Google CDN and the app hung on "Loading..." forever
// when that CDN could not load on the user's phone. v1.1 vendored the
// ES-module builds locally, but the app still never reached the login
// screen on the user's Vivo (module loading from file:// is suspect on
// its WebView), so v1.2 switches to the compat builds: the global
// `firebase` namespace, plain scripts, nothing for a module loader to
// stall on. Local files load with the APK, so the loading gate can no
// longer stall on a CDN fetch.
// v1.3: phone-number login (SIM hint, NO SMS OTP — Firebase phone
// auth needs a paid Blaze plan, so the number comes from the SIM in
// the phone via the native bridge and the account is number +
// password), device contacts with SMS invite, audio/music messages,
// live 1:1 audio/video calls (WebRTC via Firestore wa_calls), and a
// WhatsApp-style Settings screen (privacy, theme, wallpaper, font,
// notifications, storage, help).

// No imports: the compat builds (index.html, classic <script> tags)
// define the global `firebase` namespace used below.
// ---- Firebase config -------------------------------------------------
// Real web config of the Firebase project "hifjur-messenger"
// (Firebase console → Project settings → Your apps → Web app).
const firebaseConfig = {
  apiKey: "AIzaSyAiDj_dVDBNKGB2KHPGY2eXNbUXCdF8aXY",
  authDomain: "hifjur-messenger.firebaseapp.com",
  projectId: "hifjur-messenger",
  storageBucket: "hifjur-messenger.firebasestorage.app",
  messagingSenderId: "1066232101866",
  appId: "1:1066232101866:web:5c9f9206e65c69b5bad093"
};

function firebaseConfigured() {
  return firebaseConfig.apiKey !== "FIREBASE_API_KEY_PLACEHOLDER"
    && firebaseConfig.appId !== "FIREBASE_APP_ID_PLACEHOLDER";
}

const app = firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
const db = firebase.firestore();

// ---- Cloudinary (free, unsigned upload — proven in Hifjur Live Chat) --
const CLOUDINARY_CLOUD_NAME = "roizfy1e";
const CLOUDINARY_UPLOAD_PRESET = "hifjur-video";

function cloudinaryConfigured() {
  return !!CLOUDINARY_CLOUD_NAME && CLOUDINARY_CLOUD_NAME !== "REPLACE_ME"
    && !!CLOUDINARY_UPLOAD_PRESET && CLOUDINARY_UPLOAD_PRESET !== "REPLACE_ME";
}
function cloudinaryUploadUrl(kind) {
  return "https://api.cloudinary.com/v1_1/" + CLOUDINARY_CLOUD_NAME
    + "/" + (kind === "image" ? "image" : "video") + "/upload";
}
async function uploadToCloudinary(file, kind) {
  if (!cloudinaryConfigured()) { toast(t("mediaNotSetup")); return null; }
  try {
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    const res = await fetch(cloudinaryUploadUrl(kind), { method: "POST", body: form });
    if (!res || !res.ok) { toast(t("uploadFailed")); return null; }
    const data = await res.json();
    if (!data || !data.secure_url) { toast(t("uploadFailed")); return null; }
    return data.secure_url;
  } catch (e) { toast(t("uploadFailed")); return null; }
}

// ---- Constants --------------------------------------------------------
const VOICE_MAX_SEC = 60;                    // voice messages: max 60 seconds
const STATUS_TTL_MS = 24 * 60 * 60 * 1000;   // status disappears after 24h
const ONLINE_WINDOW_MS = 3 * 60 * 1000;      // "online" = lastSeen within 3 min
const TYPING_TTL_MS = 5000;                  // typing indicator lives 5s
const APP_VERSION = "v1.3";

// ---- i18n (English + Bengali) -----------------------------------------
const STRINGS = {
  en: {
    tagline: "Chat with your people — free, fast, simple.",
    setupMsg: "This app is not connected to Firebase yet. The deploy step fills in the real Firebase config.",
    yourName: "Your name", email: "Email", password: "Password",
    login: "Log in", signup: "Create account", forgot: "Forgot password?",
    searchChats: "Search chats...", tabChats: "Chats", tabStatus: "Status", tabCalls: "Calls",
    noChats: "No chats yet — tap + to start one.",
    myStatus: "My status", tapToAddStatus: "Tap to add a status update",
    recentUpdates: "Recent updates", noStatus: "No status updates in the last 24 hours.",
    noCalls: "No calls yet.",
    message: "Message", recording: "Recording…", stop: "Stop", cancel: "Cancel",
    send: "Send", delete: "Delete", newChat: "New chat", newGroup: "👥 New group",
    groupName: "Group name", createGroup: "Create group",
    groupHint: "Tap contacts to add them to the group, then name it.",
    profile: "Profile", changePhoto: "Change photo", yourName2: "Name", about: "About",
    aboutPh: "Hey there! I am using Hifjur Messenger.",
    save: "Save", settings: "Settings", language: "Language", profileRow: "Profile",
    open: "Open", version: "Version", logout: "Log out",
    saved: "Saved",
    addStatus: "Add status", statusPh: "Write a status...",
    addPhotoStatus: "📷 Add a photo", postStatus: "Post status",
    statusHint: "Status disappears after 24 hours.",
    attachPhoto: "📷 Photo", attachVideo: "🎥 Video", attachAudio: "🎵 Audio / Music",
    // v1.3 — phone login, contacts, calls, settings
    authEmailTab: "Email", authPhoneTab: "Phone", authGoogleTab: "Google",
    phoneNumber: "Mobile number", useSimNumber: "📱 Use my SIM number",
    signupPhone: "Create account with this number",
    phoneHintNote: "Your number comes from your phone's SIM — no SMS, no code needed.",
    phoneInvalid: "Enter a valid mobile number.",
    phoneTaken: "This number is already registered — please log in.",
    phoneNeedPass: "Choose a password (at least 6 characters).",
    phoneHintFailed: "Could not read your SIM number — please register with Gmail instead.",
    phoneHintUnavailable: "Your phone could not share its SIM number — please register with Gmail instead.",
    phoneHintCancelled: "SIM number not picked.",
    numberChanged: "Number changed.",
    numberChangeFailed: "Could not change the number. Log out and log in again, then try.",
    deleteAccountConfirm: "Delete your account and profile? This cannot be undone.",
    accountDeleted: "Account deleted.",
    addByNumber: "Add by number", add: "Add",
    onMessenger: "On Hifjur Messenger", notOnMessenger: "Not on Messenger",
    invite: "Invite", inviteSent: "Invite opened — send the SMS to invite them.",
    registered: "Registered", tapToLoad: "Tap to download",
    audioTooBig: "That audio file is too big (max 20 MB).",
    calling: "Calling…", connecting: "Connecting…", connected: "Connected",
    noAnswer: "No answer.", declined: "Declined.", missedCall: "Missed call",
    callEnded: "Call ended.", callFailed: "Call failed. Try again.",
    callStartFail: "Could not start the call.",
    callConnectFail: "Could not connect the call.",
    noCameraSupport: "Calls are not supported on this phone.",
    alreadyInCall: "You are already in a call.",
    incomingVoice: "Incoming voice call", incomingVideo: "Incoming video call",
    accept: "Accept", decline: "Decline",
    settingsProfile: "Profile", settingsAccount: "Account",
    settingsChats: "Chats", settingsNotifications: "Notifications",
    settingsStorage: "Storage and data", settingsHelp: "Help",
    lastSeen: "Last seen", lsEveryone: "Everyone", lsContacts: "My contacts", lsNobody: "Nobody",
    readReceipts: "Read receipts (blue ticks)",
    changeNumber: "Change number", change: "Change",
    deleteAccount: "Delete my account", delete: "Delete", edit: "Edit",
    theme: "Theme", themeLight: "Light", themeDark: "Dark",
    wallpaper: "Wallpaper", fontSize: "Font size",
    fontSmall: "Small", fontMedium: "Medium", fontLarge: "Large",
    msgNotifications: "Message notifications", callRingtone: "Call ringtone",
    storageUsed: "Storage used", clearCache: "Clear cache", clear: "Clear",
    cacheCleared: "Cache cleared.",
    autoDownload: "Media auto-download",
    adBoth: "Wi-Fi and mobile data", adWifi: "Wi-Fi only", adNever: "Never",
    aboutText: "Hifjur Messenger — free chats, voice messages and live audio & video calls. No ads, no fees.",
    releases: "⬇ Download / releases",
    missed: "Missed", outgoing: "Outgoing", incoming: "Incoming",
    voiceCall: "Voice call", videoCall: "Video call",
    micUnavailable: "Microphone is not available.",
    audioLabel: "Audio", musicLabel: "Music",
    // v1.3 — reactions / reply / forward / delete / search / mute / block
    reply: "↩️ Reply", forward: "➡️ Forward", star: "⭐ Star", unstar: "⭐ Unstar",
    pin: "📌 Pin", unpin: "📌 Unpin", editMessage: "✏️ Edit",
    deleteForEveryone: "🗑 Delete for everyone", deleteForMe: "🗑 Delete for me",
    editedLabel: "Edited",
    forwarded: "Forwarded", forwardTo: "Forward to…", forwardedMsg: "Forwarded",
    replyingTo: "Replying to", searchInChat: "Search in chat",
    noResults: "No results", mute: "🔇 Mute", unmute: "🔔 Unmute",
    muted: "Muted", chatMuted: "Chat muted.", chatUnmuted: "Chat unmuted.",
    block: "🚫 Block", unblock: "Unblock", blocked: "Blocked",
    noBlocked: "No blocked contacts.", userBlocked: "Blocked.",
    userUnblocked: "Unblocked.", youAreBlocked: "You are blocked by this contact.",
    pinChat: "📌 Pin chat", unpinChat: "📌 Unpin chat", archiveChat: "📦 Archive chat",
    unarchiveChat: "📦 Unarchive chat", archived: "Archived", chatPinned: "Chat pinned.",
    chatUnpinned: "Chat unpinned.", chatArchived: "Chat archived.",
    chatUnarchived: "Chat unarchived.", tooManyPins: "You can pin up to 3 chats.",
    lockChat: "🔒 Lock chat", unlockChat: "🔓 Unlock chat", lockedChats: "Locked chats",
    lockedChat: "Locked chat", chatLocked: "Chat locked.", chatUnlocked: "Chat unlocked.",
    enterPin: "Enter your PIN", setPin: "Set PIN", wrongPin: "Wrong PIN.",
    pinTooShort: "PIN must be 4–6 digits.", pinMismatch: "PINs do not match.",
    twoStep: "Two-step verification", twoStepOn: "Two-step verification is ON",
    twoStepOff: "Two-step verification is OFF", twoStepSet: "Two-step PIN set.",
    twoStepRemoved: "Two-step verification removed.",
    twoStepCheck: "Enter your two-step PIN to continue.",
    chatLockPin: "Chat lock PIN", chatLockSet: "Chat lock PIN set.",
    chatLockRemoved: "Chat lock PIN removed.", setChatLockPinFirst: "Set a chat lock PIN in Settings first.",
    confirm: "Confirm", starredMessages: "Starred messages", noStarred: "No starred messages yet.",
    starredAdded: "Message starred.", starredRemoved: "Star removed.",
    pinnedMessages: "Pinned messages", noPinned: "No pinned messages.",
    msgPinned: "Message pinned.", msgUnpinned: "Message pin removed.",
    viewOnce: "View once", viewOncePhoto: "👁 View-once photo", viewOnceVideo: "👁 View-once video",
    tapToViewOnce: "Tap to view once", viewedOnce: "Opened", viewOnceOpened: "Viewed once — it is gone now.",
    pollQuestion: "Question", createPoll: "Create poll", pollNeed: "Add a question and at least 2 options.",
    pollCreated: "Poll sent.", voteCount: "votes", tapToVote: "Tap an option to vote",
    disappearing: "⏳ Disappearing messages", dmOff: "Off", dm24h: "24 hours", dm7d: "7 days", dm90d: "90 days",
    disappearingSet: "Disappearing messages updated.",
    attachDoc: "📄 Document", attachPoll: "📊 Poll", attachLocation: "📍 Location", attachContact: "👤 Contact",
    attachViewOncePhoto: "👁 View-once photo", attachViewOnceVideo: "👁 View-once video",
    docTooBig: "That file is too big (max 20 MB).", docLabel: "Document",
    locationSent: "Location sent.", locationFailed: "Could not get your location.",
    openInMaps: "Open in Maps", contactSent: "Contact sent.", shareContact: "Share contact",
    messageContact: "Message", callContact: "Call",
    sticker: "Sticker", stickers: "Stickers", gifTab: "GIFs", tapToView: "Tap to view",
    chooseAvatar: "Or pick a built-in avatar", avatarSet: "Avatar set.",
    addVoiceStatus: "🎤 Add a voice status", voiceStatusPosted: "Voice status posted.",
    statusPrivacy: "Status privacy", statusReacted: "Reaction sent.",
    members: "Members", groupDesc: "Group description", adminOnlySend: "Only admins can send",
    addMembers: "➕ Add members", makeAdmin: "Make admin", removeAdmin: "Remove admin",
    removeMember: "Remove", adminBadge: "Admin", groupAdminOnly: "Only group admins can do that.",
    adminOnlySendOn: "Only admins can send in this group now.",
    chatInfo: "Chat info", exportChat: "⬇ Export chat", exported: "Chat exported to Downloads.",
    exportFailed: "Export failed.", chatBackup: "Chat backup", backup: "Backup",
    backupDone: "Backup saved to Downloads.", backupFailed: "Backup failed.",
    mediaVisibility: "Media visibility", enterToSend: "Enter to send",
    silenceUnknown: "Silence unknown callers", notifTone: "🔔 Notification tone",
    toneDefault: "Default", toneChime: "Chime", toneBell: "Bell", tonePop: "Pop",
    wallDefault: "Default", wallGreen: "Green", wallBlue: "Blue", wallPink: "Pink", wallDark: "Dark",
    newBroadcast: "New broadcast", broadcastName: "Broadcast list name",
    pickContacts: "Pick contacts", sendBroadcast: "Create & send",
    yourBroadcasts: "Your broadcast lists", broadcastNeed: "Pick at least one contact and write a message.",
    broadcastSent: "Broadcast sent.", mentionYou: "@You",
    editTooLate: "Messages can only be edited within 15 minutes.",
    canEditOnlyOwn: "You can only edit your own messages.",
    copyText: "Copy", copied: "Copied.",
    online: "Online", typing: "typing…", yesterday: "Yesterday",
    lastSeenToday: "last seen today at ", lastSeenYesterday: "last seen yesterday at ",
    lastSeenOn: "last seen ",
    deletedMsg: "This message was deleted",
    sent: "Sent", needLogin: "Please log in first.",
    openChatFirst: "Open a chat first.", voiceMic: "Microphone not allowed.",
    voiceFailed: "Voice recording failed.", voiceTooBig: "Voice message is too long (max 60s).",
    uploadFailed: "Upload failed. Try again.", mediaNotSetup: "Media upload is not set up yet.",
    groupNeedName: "Give the group a name.", groupNeedMembers: "Add at least one person to the group.",
    profileSaved: "Profile saved.", statusPosted: "Status posted.",
    msgSent: "Message sent.", resetSent: "Password reset email sent.",
    googleInAppOnly: "Google login works inside the app. Please log in with email here.",
    googleNotSetup: "Google login is not set up in this app yet.",
    googleFailed: "Google login failed. Try again.",
    photoTooBig: "That photo is too big (max 10 MB).", videoTooBig: "That video is too big (max 100 MB).",
    noContacts: "No contacts yet.", members: "members",
    you: "You", isTyping: " is typing…"
  },
  bn: {
    tagline: "তোমার মানুষদের সাথে চ্যাট করো — ফ্রি, দ্রুত, সহজ।",
    setupMsg: "এই অ্যাপটি এখনো Firebase-এর সাথে যুক্ত হয়নি। সেটআপের সময় আসল Firebase config বসানো হবে।",
    yourName: "তোমার নাম", email: "ইমেইল", password: "পাসওয়ার্ড",
    login: "লগ ইন", signup: "অ্যাকাউন্ট খুলুন", forgot: "পাসওয়ার্ড ভুলে গেছ?",
    searchChats: "চ্যাট খুঁজুন...", tabChats: "চ্যাট", tabStatus: "স্ট্যাটাস", tabCalls: "কল",
    noChats: "এখনো কোনো চ্যাট নেই — শুরু করতে + চাপুন।",
    myStatus: "আমার স্ট্যাটাস", tapToAddStatus: "স্ট্যাটাস যোগ করতে চাপুন",
    recentUpdates: "সাম্প্রতিক আপডেট", noStatus: "গত ২৪ ঘণ্টায় কোনো স্ট্যাটাস নেই।",
    noCalls: "এখনো কোনো কল নেই।",
    message: "মেসেজ", recording: "রেকর্ড হচ্ছে…", stop: "থামুন", cancel: "বাতিল",
    send: "পাঠান", delete: "মুছুন", newChat: "নতুন চ্যাট", newGroup: "👥 নতুন গ্রুপ",
    groupName: "গ্রুপের নাম", createGroup: "গ্রুপ বানান",
    groupHint: "গ্রুপে যোগ করতে পরিচিতদের চাপুন, তারপর নাম দিন।",
    profile: "প্রোফাইল", changePhoto: "ছবি বদলান", yourName2: "নাম", about: "সম্পর্কে",
    aboutPh: "Hey there! I am using Hifjur Messenger.",
    save: "সংরক্ষণ", settings: "সেটিংস", language: "ভাষা", profileRow: "প্রোফাইল",
    open: "খুলুন", version: "ভার্সন", logout: "লগ আউট",
    saved: "সংরক্ষিত হয়েছে",
    addStatus: "স্ট্যাটাস যোগ করুন", statusPh: "একটি স্ট্যাটাস লিখুন...",
    addPhotoStatus: "📷 একটি ছবি যোগ করুন", postStatus: "স্ট্যাটাস দিন",
    statusHint: "স্ট্যাটাস ২৪ ঘণ্টা পর মুছে যাবে।",
    attachPhoto: "📷 ছবি", attachVideo: "🎥 ভিডিও", attachAudio: "🎵 অডিও / গান",
    // v1.3 — ফোন লগইন, পরিচিতি, কল, সেটিংস
    authEmailTab: "ইমেইল", authPhoneTab: "ফোন", authGoogleTab: "Google",
    phoneNumber: "মোবাইল নম্বর", useSimNumber: "📱 আমার SIM নম্বর ব্যবহার করুন",
    signupPhone: "এই নম্বর দিয়ে অ্যাকাউন্ট খুলুন",
    phoneHintNote: "আপনার নম্বর আপনার ফোনের SIM থেকে আসে — কোনো SMS বা কোড লাগে না।",
    phoneInvalid: "একটি সঠিক মোবাইল নম্বর দিন।",
    phoneTaken: "এই নম্বর দিয়ে ইতিমধ্যে অ্যাকাউন্ট আছে — লগ ইন করুন।",
    phoneNeedPass: "একটি পাসওয়ার্ড দিন (অন্তত ৬ অক্ষর)।",
    phoneHintFailed: "SIM নম্বর পড়া যায়নি — Gmail দিয়ে অ্যাকাউন্ট খুলুন।",
    phoneHintUnavailable: "আপনার ফোন SIM নম্বর দিতে পারেনি — Gmail দিয়ে অ্যাকাউন্ট খুলুন।",
    phoneHintCancelled: "SIM নম্বর বেছে নেওয়া হয়নি।",
    numberChanged: "নম্বর বদলে গেছে।",
    numberChangeFailed: "নম্বর বদলানো যায়নি। লগ আউট করে আবার লগ ইন করুন, তারপর চেষ্টা করুন।",
    deleteAccountConfirm: "আপনার অ্যাকাউন্ট ও প্রোফাইল মুছে ফেলবেন? এটি ফেরানো যাবে না।",
    accountDeleted: "অ্যাকাউন্ট মুছে ফেলা হয়েছে।",
    addByNumber: "নম্বর দিয়ে যোগ করুন", add: "যোগ করুন",
    onMessenger: "Hifjur Messenger-এ আছে", notOnMessenger: "Messenger-এ নেই",
    invite: "আমন্ত্রণ", inviteSent: "আমন্ত্রণ খুলেছে — SMS পাঠিয়ে আমন্ত্রণ জানান।",
    registered: "রেজিস্টার্ড", tapToLoad: "ডাউনলোড করতে চাপুন",
    audioTooBig: "অডিও ফাইলটি অনেক বড় (সর্বোচ্চ ২০ MB)।",
    calling: "কল হচ্ছে…", connecting: "সংযোগ হচ্ছে…", connected: "সংযুক্ত",
    noAnswer: "কেউ ধরেনি।", declined: "প্রত্যাখ্যান করা হয়েছে।", missedCall: "মিসড কল",
    callEnded: "কল শেষ।", callFailed: "কল হয়নি। আবার চেষ্টা করুন।",
    callStartFail: "কল শুরু করা যায়নি।",
    callConnectFail: "কল সংযুক্ত করা যায়নি।",
    noCameraSupport: "এই ফোনে কল চলে না।",
    alreadyInCall: "আপনি ইতিমধ্যে কলে আছেন।",
    incomingVoice: "ভয়েস কল আসছে", incomingVideo: "ভিডিও কল আসছে",
    accept: "ধরুন", decline: "প্রত্যাখ্যান",
    settingsProfile: "প্রোফাইল", settingsAccount: "অ্যাকাউন্ট",
    settingsChats: "চ্যাট", settingsNotifications: "নোটিফিকেশন",
    settingsStorage: "স্টোরেজ ও ডেটা", settingsHelp: "সাহায্য",
    lastSeen: "শেষ দেখা", lsEveryone: "সবাই", lsContacts: "আমার পরিচিতরা", lsNobody: "কেউ না",
    readReceipts: "পড়ার রসিদ (নীল টিক)",
    changeNumber: "নম্বর বদলান", change: "বদলান",
    deleteAccount: "আমার অ্যাকাউন্ট মুছুন", delete: "মুছুন", edit: "সম্পাদনা",
    theme: "থিম", themeLight: "হালকা", themeDark: "গাঢ়",
    wallpaper: "ওয়ালপেপার", fontSize: "অক্ষরের আকার",
    fontSmall: "ছোট", fontMedium: "মাঝারি", fontLarge: "বড়",
    msgNotifications: "মেসেজ নোটিফিকেশন", callRingtone: "কলের রিংটোন",
    storageUsed: "ব্যবহৃত স্টোরেজ", clearCache: "ক্যাশ পরিষ্কার", clear: "পরিষ্কার",
    cacheCleared: "ক্যাশ পরিষ্কার হয়েছে।",
    autoDownload: "মিডিয়া অটো-ডাউনলোড",
    adBoth: "Wi-Fi ও মোবাইল ডেটা", adWifi: "শুধু Wi-Fi", adNever: "কখনো না",
    aboutText: "Hifjur Messenger — ফ্রি চ্যাট, ভয়েস মেসেজ ও লাইভ অডিও-ভিডিও কল। কোনো বিজ্ঞাপন নেই, কোনো ফি নেই।",
    releases: "⬇ ডাউনলোড / রিলিজ",
    missed: "মিসড", outgoing: "আউটগোয়িং", incoming: "ইনকামিং",
    voiceCall: "ভয়েস কল", videoCall: "ভিডিও কল",
    micUnavailable: "মাইক্রোফোন পাওয়া যাচ্ছে না।",
    audioLabel: "অডিও", musicLabel: "গান",
    // v1.3 — রিঅ্যাকশন / রিপ্লাই / ফরওয়ার্ড / মুছুন / খোঁজ / মিউট / ব্লক
    reply: "↩️ জবাব", forward: "➡️ ফরওয়ার্ড", star: "⭐ তারকা", unstar: "⭐ তারকা তুলুন",
    pin: "📌 পিন", unpin: "📌 পিন তুলুন", editMessage: "✏️ সম্পাদনা",
    deleteForEveryone: "🗑 সবার জন্য মুছুন", deleteForMe: "🗑 আমার জন্য মুছুন",
    editedLabel: "সম্পাদিত",
    forwarded: "ফরওয়ার্ড করা", forwardTo: "ফরওয়ার্ড করুন…", forwardedMsg: "ফরওয়ার্ড করা",
    replyingTo: "জবাব দিচ্ছেন", searchInChat: "চ্যাটে খুঁজুন",
    noResults: "কিছু পাওয়া যায়নি", mute: "🔇 মিউট", unmute: "🔔 আনমিউট",
    muted: "মিউট করা", chatMuted: "চ্যাট মিউট করা হয়েছে।", chatUnmuted: "চ্যাট আনমিউট করা হয়েছে।",
    block: "🚫 ব্লক", unblock: "আনব্লক", blocked: "ব্লক করা",
    noBlocked: "কোনো ব্লক করা পরিচিতি নেই।", userBlocked: "ব্লক করা হয়েছে।",
    userUnblocked: "আনব্লক করা হয়েছে।", youAreBlocked: "এই পরিচিতি আপনাকে ব্লক করেছে।",
    pinChat: "📌 চ্যাট পিন করুন", unpinChat: "📌 চ্যাট আনপিন করুন", archiveChat: "📦 চ্যাট আর্কাইভ করুন",
    unarchiveChat: "📦 চ্যাট আনআর্কাইভ করুন", archived: "আর্কাইভ", chatPinned: "চ্যাট পিন করা হয়েছে।",
    chatUnpinned: "চ্যাট আনপিন করা হয়েছে।", chatArchived: "চ্যাট আর্কাইভ করা হয়েছে।",
    chatUnarchived: "চ্যাট আনআর্কাইভ করা হয়েছে।", tooManyPins: "সর্বোচ্চ ৩টি চ্যাট পিন করা যায়।",
    lockChat: "🔒 চ্যাট লক করুন", unlockChat: "🔓 চ্যাট আনলক করুন", lockedChats: "লক করা চ্যাট",
    lockedChat: "লক করা চ্যাট", chatLocked: "চ্যাট লক করা হয়েছে।", chatUnlocked: "চ্যাট আনলক করা হয়েছে।",
    enterPin: "আপনার PIN দিন", setPin: "PIN সেট করুন", wrongPin: "ভুল PIN।",
    pinTooShort: "PIN ৪–৬ সংখ্যার হতে হবে।", pinMismatch: "PIN মিলছে না।",
    twoStep: "দুই ধাপে যাচাই", twoStepOn: "দুই ধাপে যাচাই চালু আছে",
    twoStepOff: "দুই ধাপে যাচাই বন্ধ আছে", twoStepSet: "দুই ধাপের PIN সেট হয়েছে।",
    twoStepRemoved: "দুই ধাপে যাচাই বন্ধ করা হয়েছে।",
    twoStepCheck: "চালিয়ে যেতে আপনার দুই ধাপের PIN দিন।",
    chatLockPin: "চ্যাট লক PIN", chatLockSet: "চ্যাট লক PIN সেট হয়েছে।",
    chatLockRemoved: "চ্যাট লক PIN সরানো হয়েছে।", setChatLockPinFirst: "আগে সেটিংসে চ্যাট লক PIN সেট করুন।",
    confirm: "নিশ্চিত করুন", starredMessages: "তারকাযুক্ত মেসেজ", noStarred: "এখনো কোনো তারকাযুক্ত মেসেজ নেই।",
    starredAdded: "মেসেজে তারকা দেওয়া হয়েছে।", starredRemoved: "তারকা তোলা হয়েছে।",
    pinnedMessages: "পিন করা মেসেজ", noPinned: "কোনো পিন করা মেসেজ নেই।",
    msgPinned: "মেসেজ পিন করা হয়েছে।", msgUnpinned: "মেসেজের পিন তোলা হয়েছে।",
    viewOnce: "একবার দেখুন", viewOncePhoto: "👁 একবার দেখার ছবি", viewOnceVideo: "👁 একবার দেখার ভিডিও",
    tapToViewOnce: "একবার দেখতে চাপুন", viewedOnce: "দেখা হয়েছে", viewOnceOpened: "একবার দেখা হয়েছে — এখন আর নেই।",
    pollQuestion: "প্রশ্ন", createPoll: "পোল বানান", pollNeed: "একটি প্রশ্ন ও অন্তত ২টি অপশন দিন।",
    pollCreated: "পোল পাঠানো হয়েছে।", voteCount: "ভোট", tapToVote: "ভোট দিতে অপশনে চাপুন",
    disappearing: "⏳ অদৃশ্য মেসেজ", dmOff: "বন্ধ", dm24h: "২৪ ঘণ্টা", dm7d: "৭ দিন", dm90d: "৯০ দিন",
    disappearingSet: "অদৃশ্য মেসেজ আপডেট হয়েছে।",
    attachDoc: "📄 ডকুমেন্ট", attachPoll: "📊 পোল", attachLocation: "📍 লোকেশন", attachContact: "👤 পরিচিতি",
    attachViewOncePhoto: "👁 একবার দেখার ছবি", attachViewOnceVideo: "👁 একবার দেখার ভিডিও",
    docTooBig: "ফাইলটি অনেক বড় (সর্বোচ্চ ২০ MB)।", docLabel: "ডকুমেন্ট",
    locationSent: "লোকেশন পাঠানো হয়েছে।", locationFailed: "আপনার লোকেশন পাওয়া যায়নি।",
    openInMaps: "ম্যাপে খুলুন", contactSent: "পরিচিতি পাঠানো হয়েছে।", shareContact: "পরিচিতি শেয়ার করুন",
    messageContact: "মেসেজ", callContact: "কল",
    sticker: "স্টিকার", stickers: "স্টিকার", gifTab: "GIF", tapToView: "দেখতে চাপুন",
    chooseAvatar: "অথবা বিল্ট-ইন অবতার বেছে নিন", avatarSet: "অবতার সেট হয়েছে।",
    addVoiceStatus: "🎤 ভয়েস স্ট্যাটাস যোগ করুন", voiceStatusPosted: "ভয়েস স্ট্যাটাস দেওয়া হয়েছে।",
    statusPrivacy: "স্ট্যাটাস গোপনীয়তা", statusReacted: "প্রতিক্রিয়া পাঠানো হয়েছে।",
    members: "সদস্য", groupDesc: "গ্রুপের বিবরণ", adminOnlySend: "শুধু অ্যাডমিন পাঠাতে পারবে",
    addMembers: "➕ সদস্য যোগ করুন", makeAdmin: "অ্যাডমিন বানান", removeAdmin: "অ্যাডমিন তুলুন",
    removeMember: "সরান", adminBadge: "অ্যাডমিন", groupAdminOnly: "এটি শুধু গ্রুপ অ্যাডমিন করতে পারে।",
    adminOnlySendOn: "এই গ্রুপে এখন শুধু অ্যাডমিন পাঠাতে পারবে।",
    chatInfo: "চ্যাটের তথ্য", exportChat: "⬇ চ্যাট এক্সপোর্ট", exported: "চ্যাট Downloads-এ এক্সপোর্ট হয়েছে।",
    exportFailed: "এক্সপোর্ট হয়নি।", chatBackup: "চ্যাট ব্যাকআপ", backup: "ব্যাকআপ",
    backupDone: "ব্যাকআপ Downloads-এ সংরক্ষিত হয়েছে।", backupFailed: "ব্যাকআপ হয়নি।",
    mediaVisibility: "মিডিয়া দৃশ্যমানতা", enterToSend: "Enter দিয়ে পাঠান",
    silenceUnknown: "অচেনা কলারদের কল নীরব করুন", notifTone: "🔔 নোটিফিকেশন টোন",
    toneDefault: "ডিফল্ট", toneChime: "চাইম", toneBell: "ঘণ্টা", tonePop: "পপ",
    wallDefault: "ডিফল্ট", wallGreen: "সবুজ", wallBlue: "নীল", wallPink: "গোলাপি", wallDark: "গাঢ়",
    newBroadcast: "নতুন ব্রডকাস্ট", broadcastName: "ব্রডকাস্ট তালিকার নাম",
    pickContacts: "পরিচিতি বেছে নিন", sendBroadcast: "বানান ও পাঠান",
    yourBroadcasts: "আপনার ব্রডকাস্ট তালিকা", broadcastNeed: "অন্তত একজন পরিচিতি বেছে নিন ও মেসেজ লিখুন।",
    broadcastSent: "ব্রডকাস্ট পাঠানো হয়েছে।", mentionYou: "@আপনি",
    editTooLate: "মেসেজ শুধু ১৫ মিনিটের মধ্যে সম্পাদনা করা যায়।",
    canEditOnlyOwn: "শুধু নিজের মেসেজ সম্পাদনা করা যায়।",
    copyText: "কপি", copied: "কপি হয়েছে।",
    online: "অনলাইন", typing: "টাইপ করছে…", yesterday: "গতকাল",
    lastSeenToday: "আজ দেখা গেছে ", lastSeenYesterday: "গতকাল দেখা গেছে ",
    lastSeenOn: "দেখা গেছে ",
    deletedMsg: "এই মেসেজটি মুছে ফেলা হয়েছে",
    sent: "পাঠানো হয়েছে", needLogin: "আগে লগ ইন করুন।",
    openChatFirst: "আগে একটি চ্যাট খুলুন।", voiceMic: "মাইক্রোফোনের অনুমতি নেই।",
    voiceFailed: "ভয়েস রেকর্ড হয়নি।", voiceTooBig: "ভয়েস মেসেজ অনেক বড় (সর্বোচ্চ ৬০ সেকেন্ড)।",
    uploadFailed: "আপলোড হয়নি। আবার চেষ্টা করুন।", mediaNotSetup: "মিডিয়া আপলোড এখনো সেট হয়নি।",
    groupNeedName: "গ্রুপের একটি নাম দিন।", groupNeedMembers: "গ্রুপে অন্তত একজনকে যোগ করুন।",
    profileSaved: "প্রোফাইল সংরক্ষিত হয়েছে।", statusPosted: "স্ট্যাটাস দেওয়া হয়েছে।",
    msgSent: "মেসেজ পাঠানো হয়েছে।", resetSent: "পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।",
    googleInAppOnly: "Google লগইন অ্যাপের ভিতরে কাজ করে। এখানে ইমেইল দিয়ে লগ ইন করুন।",
    googleNotSetup: "এই অ্যাপে Google লগইন এখনো সেট হয়নি।",
    googleFailed: "Google লগইন হয়নি। আবার চেষ্টা করুন।",
    photoTooBig: "ছবিটি অনেক বড় (সর্বোচ্চ ১০ MB)।", videoTooBig: "ভিডিওটি অনেক বড় (সর্বোচ্চ ১০০ MB)।",
    noContacts: "এখনো কোনো পরিচিত নেই।", members: "জন সদস্য",
    you: "তুমি", isTyping: " টাইপ করছে…"
  }
};

let currentLang = "en";
try { currentLang = localStorage.getItem("hm_lang") || "en"; } catch (e) {}
if (!STRINGS[currentLang]) currentLang = "en";
function t(key) {
  return (STRINGS[currentLang] && STRINGS[currentLang][key])
    || STRINGS.en[key] || key;
}
function applyLang() {
  document.documentElement.lang = currentLang === "bn" ? "bn" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
    el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph")));
  });
  const sel = $("langSelect");
  if (sel) sel.value = currentLang;
}

// ---- Settings (v1.3, WhatsApp-style) --------------------------------------
// Device settings live in localStorage; account settings (privacy,
// read receipts, phone) also live on the wa_users doc so they travel
// with the account. Everything here is honoured by real code —
// theme/wallpaper/font change the UI, privacy gates what others see,
// the notification toggles gate the ding/ringtone, auto-download
// gates media loading.
const SETTINGS_KEY = "hm_settings_v1";
const DEFAULT_SETTINGS = {
  theme: "light", wallpaper: "default", fontSize: "medium",
  msgNotif: true, callRingtone: true, autoDownload: "wifi-data",
  lastSeenPrivacy: "everyone", readReceipts: true,
  mediaVisibility: true, enterToSend: true, silenceUnknownCallers: false
};
const WALLPAPERS = ["default", "green", "blue", "pink", "dark"];
function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw);
    return Object.assign({}, DEFAULT_SETTINGS, parsed || {});
  } catch (e) { return Object.assign({}, DEFAULT_SETTINGS); }
}
let appSettings = loadSettings();
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(appSettings)); } catch (e) {}
  applySettings();
}
function applySettings() {
  const s = appSettings || DEFAULT_SETTINGS;
  document.body.classList.toggle("dark-theme", s.theme === "dark");
  document.body.setAttribute("data-wallpaper", WALLPAPERS.indexOf(s.wallpaper) !== -1 ? s.wallpaper : "default");
  document.body.setAttribute("data-font-size",
    (s.fontSize === "small" || s.fontSize === "large") ? s.fontSize : "medium");
  syncSettingsControls();
}
function syncSettingsControls() {
  const s = appSettings || DEFAULT_SETTINGS;
  const setVal = (id, v) => { const el = $(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = $(id); if (el) el.checked = !!v; };
  setVal("themeSelect", s.theme);
  setVal("fontSizeSelect", s.fontSize);
  setVal("autoDownloadSelect", s.autoDownload);
  setVal("lastSeenSelect", s.lastSeenPrivacy);
  setChk("readReceiptsToggle", s.readReceipts !== false);
  setChk("msgNotifToggle", s.msgNotif !== false);
  setChk("callRingtoneToggle", s.callRingtone !== false);
  document.querySelectorAll("#wallpaperSwatches .wall-swatch").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-wallpaper") === s.wallpaper);
  });
  syncSettingsExtras();
}

// ---- Small DOM helpers -------------------------------------------------
function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
let toastTimer = null;
function toast(msg) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.style.display = "block";
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = "none"; }, 2500);
}
function fmtClock(ms) {
  const d = new Date(ms);
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return h + ":" + m;
}
function fmtDate(ms) {
  const d = new Date(ms);
  return String(d.getDate()).padStart(2, "0") + "/"
    + String(d.getMonth() + 1).padStart(2, "0") + "/"
    + d.getFullYear();
}
function sameDay(a, b) {
  const da = new Date(a), db = new Date(b);
  return da.getFullYear() === db.getFullYear()
    && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}
function fmtChatTime(ts, now) {
  if (!ts) return "";
  const n = now == null ? Date.now() : now;
  if (sameDay(ts, n)) return fmtClock(ts);
  const y = new Date(n); y.setDate(y.getDate() - 1);
  if (sameDay(ts, y.getTime())) return t("yesterday");
  const diffDays = Math.floor((n - ts) / 86400000);
  if (diffDays < 7 && diffDays >= 0) {
    return new Date(ts).toLocaleDateString(currentLang === "bn" ? "bn-IN" : "en-GB", { weekday: "long" });
  }
  return fmtDate(ts);
}
function fmtVoiceTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ":" + String(s).padStart(2, "0");
}

// ---- Pure logic (covered by jsdom tests) -------------------------------
// Tick states: sent = on the server only; delivered = the other side's
// device got it (deliveredTo); read = the other side opened it (readBy).
// Blue ticks only when EVERY other member has read it.
function tickState(msg, otherUids) {
  if (!msg) return "sent";
  const others = otherUids || [];
  if (!others.length) return "sent";
  const readBy = msg.readBy || [];
  const deliveredTo = msg.deliveredTo || [];
  if (others.every((u) => readBy.indexOf(u) !== -1)) return "read";
  if (others.every((u) => deliveredTo.indexOf(u) !== -1)) return "delivered";
  return "sent";
}
function tickHtml(state) {
  if (state === "read") return '<span class="ticks read">✓✓</span>';
  if (state === "delivered") return '<span class="ticks">✓✓</span>';
  return '<span class="ticks">✓</span>';
}
function isOnlineNow(user, now) {
  if (!user) return false;
  const n = now == null ? Date.now() : now;
  return user.online === true
    && typeof user.lastSeen === "number"
    && (n - user.lastSeen) <= ONLINE_WINDOW_MS;
}
function onlineLabel(user, now) {
  if (!user) return "";
  const n = now == null ? Date.now() : now;
  if (isOnlineNow(user, n)) return t("online");
  // v1.3 privacy: honour the peer's Last-seen setting.
  const me = currentUser ? currentUser.uid : "";
  if (!canSeeLastSeen(user.uid, user, me)) return "";
  const ls = user.lastSeen;
  if (typeof ls !== "number" || !ls) return "";
  if (sameDay(ls, n)) return t("lastSeenToday") + fmtClock(ls);
  const y = new Date(n); y.setDate(y.getDate() - 1);
  if (sameDay(ls, y.getTime())) return t("lastSeenYesterday") + fmtClock(ls);
  return t("lastSeenOn") + fmtDate(ls);
}
function statusExpired(st, now) {
  if (!st) return true;
  const n = now == null ? Date.now() : now;
  const created = typeof st.createdAt === "number" ? st.createdAt : 0;
  return (n - created) > STATUS_TTL_MS;
}
function voiceDurationOk(sec) {
  return typeof sec === "number" && sec >= 1 && sec <= VOICE_MAX_SEC;
}
function chatTitle(chat, me, usersById) {
  if (!chat) return "";
  if (chat.isGroup) return chat.name || "";
  const peerId = (chat.members || []).filter((u) => u !== me)[0];
  const peer = peerId ? usersById[peerId] : null;
  return peer ? (peer.name || "") : "";
}
function chatAvatar(chat, me, usersById) {
  if (!chat) return { photo: null, initials: "?" };
  if (chat.isGroup) {
    return { photo: chat.photo || null, initials: (chat.name || "?").slice(0, 1).toUpperCase() };
  }
  const peerId = (chat.members || []).filter((u) => u !== me)[0];
  const peer = peerId ? usersById[peerId] : null;
  if (!peer) return { photo: null, initials: "?" };
  return { photo: peer.photo || null, initials: (peer.name || "?").slice(0, 1).toUpperCase() };
}
function chatAvatarInitials(chat, me, usersById) {
  return chatAvatar(chat, me, usersById).initials;
}
function unreadCount(chat, me) {
  if (!chat || !chat.unread) return 0;
  return chat.unread[me] || 0;
}
function sortChats(chats) {
  return (chats || []).slice().sort((a, b) => {
    const ta = a.lastMessageAt || a.createdAt || 0;
    const tb = b.lastMessageAt || b.createdAt || 0;
    return tb - ta;
  });
}
function typingLabel(chat, me, usersById, now) {
  if (!chat || !chat.typingUid || chat.typingUid === me) return null;
  const n = now == null ? Date.now() : now;
  if (typeof chat.typingAt !== "number" || (n - chat.typingAt) > TYPING_TTL_MS) return null;
  if (chat.isGroup) {
    const u = usersById[chat.typingUid];
    return (u ? u.name : "") + t("isTyping");
  }
  return t("typing");
}
function searchChats(chats, q, me, usersById) {
  const needle = String(q || "").trim().toLowerCase();
  if (!needle) return chats || [];
  return (chats || []).filter((c) => {
    const title = chatTitle(c, me, usersById).toLowerCase();
    const last = String(c.lastMessage || "").toLowerCase();
    return title.indexOf(needle) !== -1 || last.indexOf(needle) !== -1;
  });
}
// Builders — the exact Firestore doc shapes. buildChatDoc returns null
// for an invalid chat (1:1 needs exactly 2 members, a group needs a name).
function buildChatDoc(members, isGroup, name, createdBy, now) {
  const ms = Array.from(new Set(members || []));
  if (ms.length < 2) return null;
  if (isGroup) {
    if (!name || !String(name).trim()) return null;
  } else {
    if (ms.length !== 2) return null;
  }
  const ts = now == null ? Date.now() : now;
  return {
    members: ms, isGroup: !!isGroup,
    name: isGroup ? String(name).trim() : null,
    photo: null, createdBy: createdBy || null, createdAt: ts,
    // v1.3 group admin: the creator starts as the only admin; admins
    // manage members / description / photo / admin-only send.
    description: "", admins: isGroup ? [createdBy] : [], adminOnlySend: false,
    // v1.3 parity: per-chat disappearing timer (seconds, 0 = off) and
    // pinned message ids.
    disappearingTimer: 0, pinnedMessages: [],
    lastMessage: "", lastMessageAt: 0, lastMessageSenderId: null,
    lastMessageMentions: [],
    lastReadBy: [], lastDeliveredTo: [],
    typingUid: null, typingAt: 0, unread: {}
  };
}
function buildMessageDoc(chatId, senderId, senderName, fields) {
  const f = fields || {};
  return {
    chatId: chatId, senderId: senderId, senderName: senderName || "",
    text: f.text || "", type: f.type || "text",
    mediaUrl: f.mediaUrl || null, fileName: f.fileName || null, fileSize: f.fileSize || 0,
    duration: f.duration || 0,
    // v1.3 chat features + parity: reply quote, forwarded flag, reactions,
    // poll, view-once, sticker, mentions, contact card, location.
    replyTo: f.replyTo || null, forwarded: !!f.forwarded,
    reactions: f.reactions || {},
    pollQuestion: f.pollQuestion || null, pollOptions: f.pollOptions || null,
    viewOnce: !!f.viewOnce, viewedOnce: false,
    stickerPack: f.stickerPack || null, stickerName: f.stickerName || null,
    mentions: f.mentions || [],
    contactName: f.contactName || null, contactPhone: f.contactPhone || null,
    lat: typeof f.lat === "number" ? f.lat : null,
    lng: typeof f.lng === "number" ? f.lng : null,
    createdAt: Date.now(), readBy: [senderId], deliveredTo: [senderId],
    deleted: false, edited: false, editedAt: 0
  };
}
function buildStatusDoc(userId, userName, userPhoto, fields, now) {
  const f = fields || {};
  const ts = now == null ? Date.now() : now;
  return {
    userId: userId, userName: userName || "", userPhoto: userPhoto || null,
    text: f.text || "", mediaUrl: f.mediaUrl || null,
    // v1.3: voice status (audio + duration) and reactions on statuses.
    type: f.type || (f.mediaUrl ? "image" : "text"),
    duration: f.duration || 0,
    reactions: f.reactions || {},
    createdAt: ts, expiresAt: ts + STATUS_TTL_MS
  };
}
async function postStatus(fields) {
  if (!currentUser || !userDoc) return null;
  const data = buildStatusDoc(currentUser.uid, userDoc.name, userDoc.photo, fields);
  const ref = await db.collection("wa_status").add(data);
  showView("mainView");
  switchTab("status");
  return ref;
}

// ---- Phone numbers (v1.3, SIM hint — NO SMS OTP) --------------------------
// Firebase SMS OTP needs a paid Blaze plan, so this app never sends an
// SMS for verification. The number comes from the SIM in the phone
// (native bridge, Play Services phone-number hint) — that IS the proof
// of ownership. The account itself is the number + a password, stored
// in Firebase Auth as a synthetic email (Auth enforces its uniqueness,
// so one number can never own two accounts).
const PHONE_EMAIL_DOMAIN = "phone.hifjur.live";
const INVITE_APK_URL = "https://github.com/hifjur9577-del/hifjur-messenger-apk/releases/download/v1.2/Hifjur-Messenger-v1.2.apk";
const RELEASES_URL = "https://github.com/hifjur9577-del/hifjur-messenger-apk/releases";
function normalizePhone(raw, defaultCc) {
  if (raw == null) return null;
  let d = String(raw).replace(/[()\s\-.]/g, "");
  if (!d) return null;
  if (d.indexOf("+") === 0) {
    d = "+" + d.slice(1).replace(/\D/g, "");
  } else if (d.indexOf("00") === 0) {
    d = "+" + d.slice(2).replace(/\D/g, "");
  } else {
    d = d.replace(/\D/g, "");
    if (d.charAt(0) === "0") d = d.slice(1);
    const cc = defaultCc || "+91";
    if (d.indexOf(cc.replace("+", "")) === 0) d = "+" + d;
    else d = cc + d;
  }
  const digits = d.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return "+" + digits;
}
function phoneToEmail(e164) {
  if (!e164) return null;
  return e164.replace(/\D/g, "") + "@" + PHONE_EMAIL_DOMAIN;
}
function phoneFromEmail(email) {
  if (!email || email.indexOf("@" + PHONE_EMAIL_DOMAIN) === -1) return null;
  return "+" + email.split("@")[0].replace(/\D/g, "");
}

// ---- Contacts matching (v1.3, on-device only) -----------------------------
// Device contacts are matched against the registered-users list the app
// already reads (usersCache). The contact list is NEVER uploaded.
// matchContacts returns [{ name, numbers, e164, uid|null, user|null }]
// — one row per contact, first matching number wins.
function matchContacts(deviceContacts, usersByPhone) {
  const byPhone = usersByPhone || {};
  return (deviceContacts || []).map((c) => {
    const numbers = (c.numbers || c.phones || []).filter(Boolean);
    let e164 = null, uid = null;
    for (const raw of numbers) {
      const n = normalizePhone(raw, "+91");
      if (!n) continue;
      if (!e164) e164 = n;
      if (byPhone[n]) { uid = byPhone[n]; e164 = n; break; }
    }
    return {
      name: c.name || "", numbers: numbers,
      e164: e164, uid: uid || null,
      user: uid ? (usersCache[uid] || null) : null
    };
  });
}
function usersByPhoneMap(usersById) {
  const map = {};
  Object.values(usersById || {}).forEach((u) => {
    if (u && u.phone) map[u.phone] = u.uid;
  });
  return map;
}
function inviteText() {
  return "Hi! Join me on Hifjur Messenger — free chats, voice messages and live audio & video calls: " + INVITE_APK_URL;
}

// ---- Live calls (v1.3, WebRTC via Firestore wa_calls) ----------------------
// One wa_calls doc per call. Caller writes offer + callerCandidates,
// callee writes answer + calleeCandidates. States: ringing → answered
// → ended; declined / missed are terminal states for history.
const CALL_NO_ANSWER_MS = 45000;
function buildCallDoc(callerId, callerName, calleeId, calleeName, kind, offer, now) {
  if (!callerId || !calleeId || callerId === calleeId) return null;
  if (kind !== "voice" && kind !== "video") return null;
  if (!offer || !offer.type || !offer.sdp) return null;
  return {
    callerId: callerId, callerName: callerName || "",
    calleeId: calleeId, calleeName: calleeName || "",
    kind: kind, state: "ringing",
    offer: { type: offer.type, sdp: offer.sdp }, answer: null,
    callerCandidates: [], calleeCandidates: [],
    createdAt: now == null ? Date.now() : now, endedAt: 0
  };
}
function callRowLabel(call, me) {
  if (!call) return "";
  const incoming = call.calleeId === me;
  const dir = incoming ? t("incoming") : t("outgoing");
  const kind = call.kind === "video" ? t("videoCall") : t("voiceCall");
  if (call.state === "missed") return kind + " · " + t("missed");
  if (call.state === "declined") return kind + " · " + t("declined");
  return kind + " · " + dir;
}
// Privacy: a peer's last-seen is hidden when they chose Nobody, and
// shown to "contacts" only when we share a 1:1 chat with them (the
// closest on-device stand-in for "in my contacts" — their real
// address book never leaves their phone).
function canSeeLastSeen(peerUid, peer, me) {
  if (!peer) return false;
  const p = peer.lastSeenPrivacy || "everyone";
  if (p === "nobody") return false;
  if (p === "contacts") {
    return (chatsCache || []).some((c) => !c.isGroup
      && (c.members || []).indexOf(me) !== -1
      && (c.members || []).indexOf(peerUid) !== -1);
  }
  return true;
}
// Read receipts: when I turn them off I stop sending read marks AND
// stop seeing blue ticks on my own messages (WhatsApp behaviour).
function readReceiptsOn() {
  if (userDoc && typeof userDoc.readReceipts === "boolean") return userDoc.readReceipts;
  return (appSettings || DEFAULT_SETTINGS).readReceipts !== false;
}
function visibleTickState(msg, otherUids) {
  const s = tickState(msg, otherUids);
  if (s === "read" && !readReceiptsOn()) return "delivered";
  return s;
}
// Media auto-download: 'never' always needs a tap; 'wifi' only loads
// automatically when the connection looks like Wi-Fi (unknown
// connection type is treated as Wi-Fi — the page cannot tell the
// transport on every WebView).
function shouldAutoDownload() {
  const mode = (appSettings || DEFAULT_SETTINGS).autoDownload || "wifi-data";
  if (mode === "never") return false;
  if (mode === "wifi-data") return true;
  try {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn || !conn.type) return true;
    return conn.type === "wifi" || conn.type === "ethernet";
  } catch (e) { return true; }
}

// ---- Reactions / reply / forward / delete / search / mute / block ---------
// v1.3 chat features + WhatsApp parity. All pure helpers are tested.
const REACTION_EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🙏"];
function toggleReactionMap(reactions, emoji, uid) {
  const next = {};
  Object.keys(reactions || {}).forEach((k) => { next[k] = (reactions[k] || []).slice(); });
  const list = next[emoji] || [];
  const i = list.indexOf(uid);
  if (i !== -1) list.splice(i, 1); else list.push(uid);
  if (list.length) next[emoji] = list; else delete next[emoji];
  return next;
}
function reactionNames(reactions, emoji, usersById) {
  const uids = (reactions || {})[emoji] || [];
  return uids.map((u) => ((usersById || {})[u] || {}).name || u).join(", ");
}
function searchMessagesInChat(messages, query) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return [];
  return (messages || []).filter((m) => {
    if (m.deleted) return false;
    const hay = ((m.text || "") + " " + (m.fileName || "")).toLowerCase();
    return hay.indexOf(q) !== -1;
  }).map((m) => m.id);
}
function isExpiredByTimer(msg, timerSec, now) {
  if (!timerSec || !msg || typeof msg.createdAt !== "number") return false;
  return (now == null ? Date.now() : now) - msg.createdAt > timerSec * 1000;
}
function canEditMessage(msg, me, now) {
  if (!msg || msg.senderId !== me || msg.deleted) return false;
  if (msg.type !== "text") return false;
  const n = now == null ? Date.now() : now;
  return n - (msg.createdAt || 0) <= 15 * 60 * 1000;
}
// @mentions in groups: "@Karima" tokens match member display names
// (case-insensitive, longest name first so "Karima Begum" beats "Karima").
function parseMentions(text, members, usersById) {
  if (!text || !members || !members.length) return [];
  const found = [];
  members.forEach((uid) => {
    const name = ((usersById || {})[uid] || {}).name || "";
    if (!name) return;
    if (text.toLowerCase().indexOf(("@" + name).toLowerCase()) !== -1) found.push(uid);
  });
  return found;
}
function highlightMentionsHtml(escapedText, mentions, usersById) {
  let out = escapedText;
  (mentions || []).forEach((uid) => {
    const name = ((usersById || {})[uid] || {}).name || "";
    if (!name) return;
    out = out.split("@" + esc(name)).join('<span class="mention">@' + esc(name) + "</span>");
  });
  return out;
}
// ---- Stickers / GIFs / avatars (local assets only) ------------------------
const STICKER_PACKS = [
  { id: "salam", name: "Salam", stickers: ["salam-1", "salam-2", "salam-3", "salam-4", "salam-5", "salam-6"] },
  { id: "islamic", name: "Islamic", stickers: ["islamic-1", "islamic-2", "islamic-3", "islamic-4", "islamic-5", "islamic-6"] },
  { id: "smileys", name: "Smileys", stickers: ["smileys-1", "smileys-2", "smileys-3", "smileys-4", "smileys-5", "smileys-6"] },
  { id: "love", name: "Love", stickers: ["love-1", "love-2", "love-3", "love-4", "love-5", "love-6"] },
  { id: "animals", name: "Animals", stickers: ["animals-1", "animals-2", "animals-3", "animals-4", "animals-5", "animals-6"] },
  { id: "food", name: "Food", stickers: ["food-1", "food-2", "food-3", "food-4", "food-5", "food-6"] },
  { id: "eid", name: "Eid", stickers: ["eid-1", "eid-2", "eid-3", "eid-4", "eid-5", "eid-6"] },
  { id: "funny", name: "Funny", stickers: ["funny-1", "funny-2", "funny-3", "funny-4", "funny-5", "funny-6"] }
];
const GIF_STICKERS = ["heart-beat", "star-twinkle", "crescent", "bounce", "laugh", "party"];
const AVATAR_CHOICES = ["avatar-1", "avatar-2", "avatar-3", "avatar-4", "avatar-5", "avatar-6", "avatar-7", "avatar-8"];
function stickerPath(pack, name) { return "stickers/" + pack + "/" + name + ".svg"; }
function avatarPath(name) { return "avatars/" + name + ".svg"; }
function gifPath(name) { return "gifs/" + name + ".gif"; }
// ---- Notification tones (built-in WebAudio patterns) -----------------------
const NOTIF_TONES = {
  default: [[880, 120], [1175, 120]],
  chime: [[1319, 200], [988, 250]],
  bell: [[1047, 350]],
  pop: [[600, 70], [900, 70]]
};
// ---- PIN hashing (two-step verification) -----------------------------------
// SHA-256 when the WebView offers it; a deterministic simple hash
// otherwise (jsdom tests, old WebViews). The PIN itself is never
// stored — only the hash, on the wa_users doc.
function simpleHash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
}
async function hashPin(pin) {
  try {
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest) {
      const buf = await window.crypto.subtle.digest("SHA-256",
        new TextEncoder().encode("hm2sv:" + pin));
      return "sha256:" + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch (e) {}
  return "simple:" + simpleHash("hm2sv:" + pin);
}
// ---- Per-user chat lists (wa_users doc) ------------------------------------
function userList(field) { return (userDoc && userDoc[field]) || []; }
function isMuted(chatId) { return userList("mutedChats").indexOf(chatId) !== -1; }
function isPinnedChat(chatId) { return userList("pinnedChats").indexOf(chatId) !== -1; }
function isArchived(chatId) { return userList("archivedChats").indexOf(chatId) !== -1; }
function isLockedChat(chatId) { return userList("lockedChats").indexOf(chatId) !== -1; }
function isBlocked(uid) { return userList("blockedUids").indexOf(uid) !== -1; }
function amIBlockedBy(peerUid) {
  const peer = usersCache[peerUid] || null;
  if (!peer || !currentUser) return false;
  return (peer.blockedUids || []).indexOf(currentUser.uid) !== -1;
}
function peerUidOf(chat, me) {
  if (!chat || chat.isGroup) return null;
  return (chat.members || []).filter((u) => u !== me)[0] || null;
}
function isGroupAdmin(chat, uid) {
  if (!chat || !chat.isGroup) return false;
  return (chat.admins || []).indexOf(uid) !== -1;
}
function canSendInGroup(chat, uid) {
  if (!chat || !chat.isGroup) return true;
  if (!chat.adminOnlySend) return true;
  return isGroupAdmin(chat, uid);
}
// ---- Delete-for-me (local only) --------------------------------------------
const DELETED_FOR_ME_KEY = "hm_deleted_for_me_v1";
function deletedForMeSet() {
  try {
    const raw = localStorage.getItem(DELETED_FOR_ME_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}
function isDeletedForMe(msgId) { return !!deletedForMeSet()[msgId]; }
function markDeletedForMe(msgId) {
  const set = deletedForMeSet();
  set[msgId] = true;
  try { localStorage.setItem(DELETED_FOR_ME_KEY, JSON.stringify(set)); } catch (e) {}
}
// ---- Per-chat wallpaper / tone (device-local) -------------------------------
function chatWallpapers() {
  try { return JSON.parse(localStorage.getItem("hm_chat_wallpapers") || "{}"); } catch (e) { return {}; }
}
function chatWallpaperFor(chatId) { return chatWallpapers()[chatId] || null; }
function setChatWallpaper(chatId, wp) {
  const all = chatWallpapers();
  if (wp === "default") delete all[chatId]; else all[chatId] = wp;
  try { localStorage.setItem("hm_chat_wallpapers", JSON.stringify(all)); } catch (e) {}
}
function chatTones() {
  try { return JSON.parse(localStorage.getItem("hm_chat_tones") || "{}"); } catch (e) { return {}; }
}
function chatToneFor(chatId) { return chatTones()[chatId] || "default"; }
function setChatTone(chatId, tone) {
  const all = chatTones();
  if (tone === "default") delete all[chatId]; else all[chatId] = tone;
  try { localStorage.setItem("hm_chat_tones", JSON.stringify(all)); } catch (e) {}
}
// Messages actually shown in the open chat: hides delete-for-me,
// blocked 1:1 senders and disappearing-timer-expired messages.
function visibleMessages() {
  const chat = currentChat();
  const timer = chat ? (chat.disappearingTimer || 0) : 0;
  const peerUid = chat && !chat.isGroup ? peerUidOf(chat, currentUser ? currentUser.uid : "") : null;
  const peerBlocked = peerUid ? isBlocked(peerUid) : false;
  const now = Date.now();
  return (messagesCache || []).filter((m) => {
    if (isDeletedForMe(m.id)) return false;
    if (peerBlocked && m.senderId === peerUid) return false;
    if (isExpiredByTimer(m, timer, now)) return false;
    return true;
  });
}

// ---- Rendering ---------------------------------------------------------
function avatarHtml(av, cls) {
  if (av.photo) return '<div class="avatar ' + (cls || "") + '"><img src="' + esc(av.photo) + '" alt=""></div>';
  return '<div class="avatar ' + (cls || "") + '">' + esc(av.initials) + "</div>";
}
function msgHtml(m, me, usersById) {
  const out = m.senderId === me;
  const others = currentChatMembers().filter((u) => u !== me);
  const tick = out ? tickHtml(visibleTickState(m, others)) : "";
  // v1.3 auto-download: when it is off, received media renders as a
  // tap-to-download button instead of loading by itself. Media
  // visibility off forces the same tap-to-load behaviour.
  const autoDl = out || (shouldAutoDownload() && (appSettings || DEFAULT_SETTINGS).mediaVisibility !== false);
  const pinned = currentChat() && (currentChat().pinnedMessages || []).indexOf(m.id) !== -1;
  let body = "";
  if (m.deleted) {
    body = '<div class="msg-deleted">' + esc(t("deletedMsg")) + "</div>";
  } else if (m.type === "sticker" && m.stickerPack && m.stickerName) {
    body = '<img class="msg-sticker" src="' + esc(stickerPath(m.stickerPack, m.stickerName)) + '" alt="sticker">';
  } else if (m.type === "gif" && m.mediaUrl) {
    body = '<img class="msg-gif" src="' + esc(m.mediaUrl) + '" alt="GIF">';
  } else if (m.type === "poll" && m.pollQuestion) {
    body = pollHtml(m, me);
  } else if (m.type === "location" && typeof m.lat === "number") {
    body = '<div class="msg-location">📍 ' + esc(t("attachLocation")) + '<br><span class="muted">'
      + esc(m.lat.toFixed(5) + ", " + m.lng.toFixed(5)) + '</span><br>'
      + '<button class="btn-small msg-maps-btn" data-lat="' + m.lat + '" data-lng="' + m.lng + '">'
      + esc(t("openInMaps")) + "</button></div>";
  } else if (m.type === "contact" && m.contactName) {
    body = '<div class="msg-contact"><div class="avatar">' + esc((m.contactName || "?").slice(0, 1).toUpperCase()) + '</div>'
      + '<div class="status-text"><div class="status-name">' + esc(m.contactName) + '</div>'
      + '<div class="status-sub">' + esc(m.contactPhone || "") + "</div></div></div>"
      + '<div class="msg-contact-btns"><button class="btn-small msg-contact-msg" data-phone="' + esc(m.contactPhone || "") + '">'
      + esc(t("messageContact")) + '</button> <button class="btn-small msg-contact-call" data-phone="' + esc(m.contactPhone || "") + '">'
      + esc(t("callContact")) + "</button></div>";
  } else if (m.type === "document" && m.mediaUrl) {
    body = '<div class="msg-doc">📄 ' + esc(m.fileName || t("docLabel"))
      + (m.fileSize ? ' <span class="muted">(' + esc(formatBytes(m.fileSize)) + ")</span>" : "")
      + '<br><button class="btn-small msg-doc-dl" data-url="' + esc(m.mediaUrl) + '">⬇ ' + esc(t("open")) + "</button></div>";
  } else if ((m.type === "image" || m.type === "video") && m.viewOnce) {
    // View-once: a placeholder until opened once, then "Opened" forever.
    body = m.viewedOnce
      ? '<div class="msg-viewonce-opened">👁 ' + esc(t("viewedOnce")) + "</div>"
      : '<button class="msg-viewonce-btn" data-mid="' + esc(m.id || "") + '">👁 ' + esc(t("tapToViewOnce")) + "</button>";
  } else if (m.type === "image" && m.mediaUrl) {
    body = autoDl
      ? '<img class="msg-img" src="' + esc(m.mediaUrl) + '" alt="">'
      : '<button class="msg-load-btn" data-load-url="' + esc(m.mediaUrl) + '" data-load-kind="image">📷 ' + esc(t("tapToLoad")) + "</button>"
      + (m.text ? '<div class="msg-text">' + esc(m.text) + "</div>" : "");
  } else if (m.type === "video" && m.mediaUrl) {
    body = autoDl
      ? '<video class="msg-video" src="' + esc(m.mediaUrl) + '" controls preload="metadata"></video>'
      : '<button class="msg-load-btn" data-load-url="' + esc(m.mediaUrl) + '" data-load-kind="video">🎥 ' + esc(t("tapToLoad")) + "</button>"
      + (m.text ? '<div class="msg-text">' + esc(m.text) + "</div>" : "");
  } else if (m.type === "voice" && m.mediaUrl) {
    body = '<audio class="msg-audio" src="' + esc(m.mediaUrl) + '" controls></audio>'
      + '<span class="msg-voice-dur">' + esc(fmtVoiceTime(m.duration || 0)) + "</span>";
  } else if (m.type === "audio" && m.mediaUrl) {
    body = autoDl
      ? '<div class="msg-audio-label">🎵 ' + esc(m.fileName || t("audioLabel")) + '</div>'
        + '<audio class="msg-audio" src="' + esc(m.mediaUrl) + '" controls></audio>'
      : '<button class="msg-load-btn" data-load-url="' + esc(m.mediaUrl) + '" data-load-kind="audio">🎵 ' + esc(m.fileName || t("audioLabel")) + " — " + esc(t("tapToLoad")) + "</button>";
  } else {
    const textHtml = (m.mentions && m.mentions.length)
      ? highlightMentionsHtml(esc(m.text || ""), m.mentions, usersById)
      : esc(m.text || "");
    body = '<div class="msg-text">' + textHtml + "</div>";
  }
  // Reply quote + forwarded label sit above the body.
  let head = "";
  if (!m.deleted) {
    if (m.forwarded) head += '<div class="msg-forwarded">' + esc(t("forwarded")) + "</div>";
    if (m.replyTo) {
      head += '<div class="msg-quote" data-quote-mid="' + esc(m.replyTo.messageId || "") + '">'
        + '<div class="msg-quote-name">' + esc(m.replyTo.senderName || "") + "</div>"
        + '<div class="msg-quote-text">' + esc(replySnippet(m.replyTo)) + "</div></div>";
    }
  }
  // Reactions row under the bubble (tap a chip to see who reacted).
  let react = "";
  const rkeys = Object.keys(m.reactions || {});
  if (!m.deleted && rkeys.length) {
    react = '<div class="msg-reactions">' + rkeys.map((e) => {
      const n = (m.reactions[e] || []).length;
      return '<button class="reaction-chip" data-emoji="' + esc(e) + '" data-mid="' + esc(m.id || "") + '">'
        + esc(e) + " " + n + "</button>";
    }).join("") + "</div>";
  }
  const sender = (!out && currentChat() && currentChat().isGroup)
    ? '<div class="msg-sender">' + esc(m.senderName || "") + "</div>" : "";
  const edited = (!m.deleted && m.edited) ? ' <span class="msg-edited">' + esc(t("editedLabel")) + "</span>" : "";
  const pinMark = (!m.deleted && pinned) ? ' <span class="msg-pin-mark">📌</span>' : "";
  return '<div class="msg ' + (out ? "out" : "in") + '" data-mid="' + esc(m.id || "") + '">'
    + sender + head + body + react
    + '<div class="msg-meta"><span class="msg-time">' + esc(fmtClock(m.createdAt || Date.now()))
    + "</span>" + edited + pinMark + tick + "</div></div>";
}
function replySnippet(replyTo) {
  if (!replyTo) return "";
  if (replyTo.text) return replyTo.text;
  if (replyTo.type === "image") return "📷 Photo";
  if (replyTo.type === "video") return "🎥 Video";
  if (replyTo.type === "voice") return "🎤 Voice message";
  if (replyTo.type === "audio") return "🎵 Audio";
  if (replyTo.type === "sticker") return "🎨 Sticker";
  if (replyTo.type === "gif") return "🎬 GIF";
  if (replyTo.type === "document") return "📄 Document";
  if (replyTo.type === "location") return "📍 Location";
  if (replyTo.type === "contact") return "👤 Contact";
  if (replyTo.type === "poll") return "📊 Poll";
  return "";
}
function pollHtml(m, me) {
  const opts = m.pollOptions || [];
  const total = opts.reduce((n, o) => n + ((o.votes || []).length), 0);
  const rows = opts.map((o, i) => {
    const votes = (o.votes || []).length;
    const pct = total ? Math.round((votes / total) * 100) : 0;
    const mine = (o.votes || []).indexOf(me) !== -1;
    return '<button class="poll-option' + (mine ? " voted" : "") + '" data-poll-mid="' + esc(m.id || "") + '" data-poll-i="' + i + '">'
      + '<span class="poll-bar" style="width:' + pct + '%"></span>'
      + '<span class="poll-text">' + esc(o.text || "") + "</span>"
      + '<span class="poll-count">' + votes + "</span></button>";
  }).join("");
  return '<div class="msg-poll"><div class="poll-q">📊 ' + esc(m.pollQuestion || "") + "</div>"
    + rows + '<div class="poll-total">' + total + " " + esc(t("voteCount")) + " · " + esc(t("tapToVote")) + "</div></div>";
}
function chatRowHtml(chat, me, usersById, now) {
  const av = chatAvatar(chat, me, usersById);
  const title = chatTitle(chat, me, usersById);
  const typing = typingLabel(chat, me, usersById, now);
  const unread = unreadCount(chat, me);
  const locked = isLockedChat(chat.id) && !unlockedChats.has(chat.id);
  let preview = typing || chat.lastMessage || "";
  if (!typing && chat.lastMessageSenderId === me && chat.lastMessage) {
    const others = (chat.members || []).filter((u) => u !== me);
    preview = tickHtml(visibleTickState(
      { readBy: chat.lastReadBy || [], deliveredTo: chat.lastDeliveredTo || [] }, others))
      + " " + esc(chat.lastMessage);
  } else {
    preview = esc(preview);
  }
  if (locked) preview = esc(t("lockedChat"));
  const badge = unread > 0
    ? '<span class="unread-badge">' + (unread > 99 ? "99+" : unread) + "</span>" : "";
  const mentionBadge = !typing && (chat.lastMessageMentions || []).indexOf(me) !== -1 && chat.lastMessageSenderId !== me
    ? '<span class="mention-badge">@</span>' : "";
  const muteIcon = isMuted(chat.id) ? '<span class="mute-icon">🔇</span>' : "";
  const pinIcon = isPinnedChat(chat.id) ? '<span class="pin-icon">📌</span>' : "";
  return '<div class="chat-row" data-chat="' + esc(chat.id || "") + '">'
    + avatarHtml(av, "")
    + '<div class="chat-row-text"><div class="chat-row-top"><span class="chat-row-name">'
    + esc(title) + '</span><span class="chat-row-time">' + pinIcon + muteIcon
    + esc(fmtChatTime(chat.lastMessageAt || chat.createdAt || 0, now))
    + "</span></div><div class=\"chat-row-bottom\"><span class=\"chat-row-last"
    + (typing ? " typing" : "") + '">' + preview + "</span>" + mentionBadge + badge + "</div></div></div>";
}
function renderChatList() {
  const list = $("chatList");
  if (!list) return;
  const q = $("searchInput") ? $("searchInput").value : "";
  const me = currentUser ? currentUser.uid : "";
  const all = searchChats(sortChats(chatsCache), q, me, usersCache);
  const shown = all.filter((c) => !isArchived(c.id));
  const archivedCount = all.filter((c) => isArchived(c.id)).length;
  // Pinned chats stay at the top, in pin order.
  const pinned = userList("pinnedChats");
  shown.sort((a, b) => {
    const pa = pinned.indexOf(a.id), pb = pinned.indexOf(b.id);
    if (pa !== -1 && pb !== -1) return pa - pb;
    if (pa !== -1) return -1;
    if (pb !== -1) return 1;
    return 0;
  });
  // Locked chats sit in their own section at the bottom of the list.
  const open = shown.filter((c) => !isLockedChat(c.id) || unlockedChats.has(c.id));
  const locked = shown.filter((c) => isLockedChat(c.id) && !unlockedChats.has(c.id));
  let html = open.map((c) => chatRowHtml(c, me, usersCache)).join("");
  if (locked.length) {
    html += '<div class="status-section">🔒 ' + esc(t("lockedChats")) + "</div>"
      + locked.map((c) => chatRowHtml(c, me, usersCache)).join("");
  }
  if (archivedCount) {
    html += '<div class="chat-row" id="archivedRow"><div class="avatar">📦</div>'
      + '<div class="status-text"><div class="status-name">' + esc(t("archived")) + '</div>'
      + '<div class="status-sub">' + archivedCount + "</div></div></div>";
  }
  list.innerHTML = html;
  $("chatListEmpty").style.display = shown.length || archivedCount ? "none" : "block";
  list.querySelectorAll(".chat-row[data-chat]").forEach((row) => {
    row.onclick = () => {
      if (Date.now() < suppressClickUntil) return;
      openChat(row.getAttribute("data-chat"));
    };
  });
  const archRow = $("archivedRow");
  if (archRow) archRow.onclick = () => { renderArchivedList(); showView("archivedView"); };
  bindLongPress(list, ".chat-row[data-chat]", (row) => {
    listActionChatId = row.getAttribute("data-chat");
    updateChatListSheetLabels();
    $("chatListSheet").style.display = "block";
  });
}
function renderArchivedList() {
  const list = $("archivedList");
  if (!list) return;
  const me = currentUser ? currentUser.uid : "";
  const items = (chatsCache || []).filter((c) => isArchived(c.id));
  list.innerHTML = items.length
    ? items.map((c) => chatRowHtml(c, me, usersCache)).join("")
    : '<div class="empty">' + esc(t("archived")) + "</div>";
  list.querySelectorAll(".chat-row[data-chat]").forEach((row) => {
    row.onclick = () => {
      if (Date.now() < suppressClickUntil) return;
      openChat(row.getAttribute("data-chat"));
    };
  });
  bindLongPress(list, ".chat-row[data-chat]", (row) => {
    listActionChatId = row.getAttribute("data-chat");
    updateChatListSheetLabels();
    $("chatListSheet").style.display = "block";
  });
}
function renderMessages() {
  const list = $("msgList");
  if (!list || !currentChat()) return;
  const me = currentUser.uid;
  list.innerHTML = visibleMessages().map((m) => msgHtml(m, me, usersCache)).join("");
  list.scrollTop = list.scrollHeight;
  updateChatPresence();
  applyChatWallpaper();
  // Tap-to-download (auto-download off): load the media on tap.
  list.querySelectorAll(".msg-load-btn").forEach((btn) => {
    btn.onclick = () => {
      if (Date.now() < suppressClickUntil) return;
      const url = btn.getAttribute("data-load-url");
      const kind = btn.getAttribute("data-load-kind");
      if (!url) return;
      if (kind === "image") {
        btn.outerHTML = '<img class="msg-img" src="' + esc(url) + '" alt="">';
      } else if (kind === "video") {
        btn.outerHTML = '<video class="msg-video" src="' + esc(url) + '" controls preload="metadata"></video>';
      } else {
        btn.outerHTML = '<audio class="msg-audio" src="' + esc(url) + '" controls></audio>';
      }
    };
  });
  // Reaction chips: tap to see who reacted.
  list.querySelectorAll(".reaction-chip").forEach((chip) => {
    chip.onclick = () => {
      const m = messagesCache.filter((x) => x.id === chip.getAttribute("data-mid"))[0];
      if (!m) return;
      const names = reactionNames(m.reactions || {}, chip.getAttribute("data-emoji"), usersCache);
      toast(chip.getAttribute("data-emoji") + " " + (names || ""));
    };
  });
  // Reply quote: tap to jump to the original message.
  list.querySelectorAll(".msg-quote").forEach((q) => {
    q.onclick = () => scrollToMessage(q.getAttribute("data-quote-mid"));
  });
  // Poll options: tap to vote.
  list.querySelectorAll(".poll-option").forEach((btn) => {
    btn.onclick = () => votePoll(btn.getAttribute("data-poll-mid"), parseInt(btn.getAttribute("data-poll-i"), 10));
  });
  // View-once: tap to open once.
  list.querySelectorAll(".msg-viewonce-btn").forEach((btn) => {
    btn.onclick = () => openViewOnce(btn.getAttribute("data-mid"));
  });
  // Location / document / contact card buttons.
  list.querySelectorAll(".msg-maps-btn").forEach((btn) => {
    btn.onclick = () => openMapsLink(parseFloat(btn.getAttribute("data-lat")), parseFloat(btn.getAttribute("data-lng")));
  });
  list.querySelectorAll(".msg-doc-dl").forEach((btn) => {
    btn.onclick = () => openExternalUrl(btn.getAttribute("data-url"));
  });
  list.querySelectorAll(".msg-contact-msg").forEach((btn) => {
    btn.onclick = () => messageContactNumber(btn.getAttribute("data-phone"));
  });
  list.querySelectorAll(".msg-contact-call").forEach((btn) => {
    btn.onclick = () => openExternalUrl("tel:" + (btn.getAttribute("data-phone") || ""));
  });
  // Sticker / GIF: tap to view larger.
  list.querySelectorAll(".msg-sticker, .msg-gif").forEach((img) => {
    img.onclick = () => showMediaViewer(img.getAttribute("src"), "image");
  });
}
function updateChatPresence() {
  const chat = currentChat();
  if (!chat) return;
  const me = currentUser.uid;
  const typing = typingLabel(chat, me, usersCache);
  if (typing) {
    $("chatPresence").textContent = typing;
    $("typingRow").style.display = "block";
    $("typingRow").textContent = typing;
    return;
  }
  $("typingRow").style.display = "none";
  if (chat.isGroup) {
    $("chatPresence").textContent = (chat.members || []).length + " " + t("members");
    return;
  }
  const peerId = (chat.members || []).filter((u) => u !== me)[0];
  $("chatPresence").textContent = onlineLabel(usersCache[peerId] || null);
}
// Long-press (500ms) on a list container: fires cb(row) and suppresses
// the click that follows. Bound once per container — re-renders only
// swap the callback. Pointer events work for touch and mouse.
function bindLongPress(container, selector, cb) {
  if (!container) return;
  container.__lpCb = cb;
  container.__lpSelector = selector;
  if (container.__lpBound) return;
  container.__lpBound = true;
  let timer = null;
  container.addEventListener("pointerdown", (e) => {
    const row = e.target && e.target.closest ? e.target.closest(container.__lpSelector) : null;
    if (!row) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      suppressClickUntil = Date.now() + 600;
      if (container.__lpCb) container.__lpCb(row);
    }, 500);
  });
  ["pointerup", "pointermove", "pointercancel", "pointerleave"].forEach((ev) => {
    container.addEventListener(ev, () => { if (timer) { clearTimeout(timer); timer = null; } });
  });
  container.addEventListener("contextmenu", (e) => { e.preventDefault(); });
}
function scrollToMessage(mid) {
  if (!mid) return;
  const list = $("msgList");
  if (!list) return;
  const el = list.querySelector('[data-mid="' + mid + '"]');
  if (!el) return;
  try { el.scrollIntoView({ block: "center" }); } catch (e) {}
  el.classList.add("msg-highlight");
  setTimeout(() => el.classList.remove("msg-highlight"), 1500);
}
function showMediaViewer(src, kind) {
  const viewer = $("statusViewer");
  if (!viewer) return;
  $("statusViewerName").textContent = t("tapToView");
  $("statusViewerTime").textContent = "";
  $("statusViewerBody").innerHTML = '<img class="status-view-img" src="' + esc(src) + '" alt="">';
  $("statusReactRow").style.display = "none";
  $("statusReactCounts").textContent = "";
  viewer.style.display = "flex";
}
function openExternalUrl(url) {
  if (!url) return;
  const bridge = window.AndroidLinks;
  if (bridge && typeof bridge.openUrl === "function") {
    try { bridge.openUrl(url); return; } catch (e) {}
  }
  try { window.open(url, "_blank"); } catch (e) {}
}
function openMapsLink(lat, lng) {
  openExternalUrl("https://maps.google.com/?q=" + lat + "," + lng);
}
function messageContactNumber(phone) {
  if (!phone) return;
  const e164 = normalizePhone(phone, "+91");
  if (!e164) { toast(t("phoneInvalid")); return; }
  const uid = usersByPhoneMap(usersCache)[e164];
  if (uid) { openOrCreateDM(uid); return; }
  sendInvite(e164);
}
function applyChatWallpaper() {
  const el = $("msgList");
  if (!el || !currentChat()) return;
  const wp = chatWallpaperFor(currentChat().id);
  const map = {
    default: "", green: "#d1f2eb",
    blue: "linear-gradient(160deg, #d6eaf8, #aed6f1)",
    pink: "linear-gradient(160deg, #fadbd8, #f5cba7)", dark: "#1f2c34"
  };
  el.style.background = wp ? (map[wp] || "") : "";
}
function renderStatus() {
  const list = $("statusList");
  if (!list) return;
  const now = Date.now();
  const me = currentUser ? currentUser.uid : "";
  // Status privacy: hide statuses I am not allowed to see (Everyone /
  // My contacts / Nobody on the owner's wa_users doc).
  const live = (statusCache || []).filter((s) => !statusExpired(s, now)
    && canSeeStatus(usersCache[s.userId] || { uid: s.userId }, me, usersCache));
  // Group by user, newest first.
  const byUser = {};
  live.forEach((s) => {
    (byUser[s.userId] = byUser[s.userId] || []).push(s);
  });
  const users = Object.keys(byUser).sort((a, b) => {
    const ma = Math.max.apply(null, byUser[a].map((s) => s.createdAt));
    const mb = Math.max.apply(null, byUser[b].map((s) => s.createdAt));
    return mb - ma;
  });
  list.innerHTML = users.map((uid) => {
    const items = byUser[uid].sort((a, b) => b.createdAt - a.createdAt);
    const first = items[0];
    const av = { photo: first.userPhoto || null, initials: (first.userName || "?").slice(0, 1).toUpperCase() };
    return '<div class="status-row" data-status-user="' + esc(uid) + '">'
      + avatarHtml(av, "status-ring")
      + '<div class="status-text"><div class="status-name">' + esc(first.userName || "")
      + '</div><div class="status-sub">' + esc(fmtChatTime(first.createdAt, now))
      + "</div></div></div>";
  }).join("");
  $("statusEmpty").style.display = users.length ? "none" : "block";
  list.querySelectorAll(".status-row").forEach((row) => {
    row.onclick = () => openStatusViewer(row.getAttribute("data-status-user"));
  });
}
// Calls tab (v1.3): real 1:1 call history from wa_calls. Each row
// shows who, voice/video, direction and outcome (missed / declined).
function renderCalls(calls) {
  const list = $("callList");
  const empty = $("callListEmpty");
  if (!list || !empty) return;
  const items = (calls || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (!items.length) {
    list.innerHTML = "";
    empty.style.display = "block";
    return;
  }
  empty.style.display = "none";
  const me = currentUser ? currentUser.uid : "";
  list.innerHTML = items.map((c) => {
    const peerId = c.callerId === me ? c.calleeId : c.callerId;
    const name = c.callerId === me ? (c.calleeName || "") : (c.callerName || "");
    const peer = usersCache[peerId] || null;
    const av = { photo: peer ? peer.photo : null, initials: (name || "?").slice(0, 1).toUpperCase() };
    const icon = c.kind === "video" ? "📹" : "📞";
    const missed = c.state === "missed" && c.calleeId === me;
    return '<div class="call-row' + (missed ? " missed" : "") + '">' + avatarHtml(av, "")
      + '<div class="status-text"><div class="status-name">' + esc(name)
      + '</div><div class="status-sub">' + icon + " " + esc(callRowLabel(c, me))
      + " · " + esc(fmtChatTime(c.createdAt || 0)) + "</div></div></div>";
  }).join("");
}
// ---- Contacts (v1.3, device contacts + SMS invite) -----------------------
// deviceContacts is null until the native bridge returns the phone's
// address book (or fails). Matching happens ON-DEVICE against the
// registered-users list the app already reads — the contact list is
// never uploaded anywhere. Matched contacts open a chat; unmatched
// contacts get an Invite button that opens the user's own SMS app
// with a prefilled invite (sent from their own SMS plan).
let deviceContacts = null;
function loadDeviceContacts() {
  const bridge = window.AndroidContacts;
  if (bridge && typeof bridge.getContacts === "function") {
    try { bridge.getContacts(); } catch (e) { deviceContacts = []; renderContacts(); }
  } else {
    deviceContacts = [];
    renderContacts();
  }
}
window.__hmContacts = (json) => {
  try {
    const raw = JSON.parse(json || "[]");
    const byPhone = usersByPhoneMap(usersCache);
    const grouped = {};
    raw.forEach((c) => {
      const key = (c.name || "").trim() || (c.number || "");
      (grouped[key] = grouped[key] || { name: c.name || "", numbers: [] }).numbers.push(c.number);
    });
    deviceContacts = matchContacts(Object.values(grouped), byPhone);
  } catch (e) { deviceContacts = []; }
  renderContacts();
};
window.__hmContactsError = () => { deviceContacts = []; renderContacts(); };
window.__hmSmsError = () => { toast(t("invite")); };
function sendInvite(number) {
  const bridge = window.AndroidSms;
  if (bridge && typeof bridge.sendSms === "function") {
    try {
      bridge.sendSms(number, inviteText());
      toast(t("inviteSent"));
      return;
    } catch (e) {}
  }
  toast(inviteText());
}
function contactRowHtml(c) {
  const me = currentUser ? currentUser.uid : "";
  if (c.uid) {
    const u = c.user || usersCache[c.uid] || {};
    const sel = groupPick.has(c.uid) ? " selected" : "";
    return '<div class="contact-row' + sel + '" data-uid="' + esc(c.uid) + '">'
      + avatarHtml({ photo: u.photo || null, initials: ((u.name || c.name || "?").slice(0, 1).toUpperCase()) }, "")
      + '<div class="status-text"><div class="status-name">' + esc(u.name || c.name || "")
      + '</div><div class="status-sub">' + esc(t("registered")) + " · " + esc(onlineLabel(u)) + "</div></div>"
      + (groupMode ? '<span class="pick-mark">' + (groupPick.has(c.uid) ? "✓" : "") + "</span>" : "")
      + "</div>";
  }
  const num = c.e164 || (c.numbers && c.numbers[0]) || "";
  return '<div class="contact-row invite-row" data-number="' + esc(num) + '">'
    + avatarHtml({ photo: null, initials: ((c.name || "?").slice(0, 1).toUpperCase()) }, "")
    + '<div class="status-text"><div class="status-name">' + esc(c.name || num)
    + '</div><div class="status-sub">' + esc(num) + "</div></div>"
    + '<button class="btn-small invite-btn" data-invite="' + esc(num) + '">' + esc(t("invite")) + "</button>"
    + "</div>";
}
function renderContacts() {
  const list = $("contactList");
  if (!list) return;
  const me = currentUser.uid;
  if (deviceContacts && deviceContacts.length) {
    const matched = deviceContacts.filter((c) => c.uid);
    const unmatched = groupMode ? [] : deviceContacts.filter((c) => !c.uid);
    let html = "";
    if (matched.length) {
      html += '<div class="status-section">' + esc(t("onMessenger")) + "</div>";
      html += matched.map((c) => contactRowHtml(c)).join("");
    }
    if (unmatched.length) {
      html += '<div class="status-section">' + esc(t("notOnMessenger")) + "</div>";
      html += unmatched.map((c) => contactRowHtml(c)).join("");
    }
    if (!matched.length && !unmatched.length) {
      html = '<div class="empty">' + esc(t("noContacts")) + "</div>";
    }
    list.innerHTML = html;
  } else {
    // Fallback (no device contacts — bridge missing or permission
    // denied): every registered user, as before.
    const others = Object.values(usersCache).filter((u) => u.uid !== me);
    if (!others.length) {
      list.innerHTML = '<div class="empty">' + esc(t("noContacts")) + "</div>";
      return;
    }
    list.innerHTML = others.map((u) => {
      const sel = groupPick.has(u.uid) ? " selected" : "";
      return '<div class="contact-row' + sel + '" data-uid="' + esc(u.uid) + '">'
        + avatarHtml({ photo: u.photo || null, initials: (u.name || "?").slice(0, 1).toUpperCase() }, "")
        + '<div class="status-text"><div class="status-name">' + esc(u.name || "")
        + '</div><div class="status-sub">' + esc(onlineLabel(u)) + "</div></div>"
        + (groupMode ? '<span class="pick-mark">' + (groupPick.has(u.uid) ? "✓" : "") + "</span>" : "")
        + "</div>";
    }).join("");
  }
  list.querySelectorAll(".contact-row[data-uid]").forEach((row) => {
    row.onclick = (ev) => {
      if (ev.target && ev.target.classList && ev.target.classList.contains("invite-btn")) return;
      const uid = row.getAttribute("data-uid");
      if (groupMode) {
        if (groupPick.has(uid)) groupPick.delete(uid); else groupPick.add(uid);
        renderContacts();
      } else {
        openOrCreateDM(uid);
      }
    };
  });
  list.querySelectorAll(".invite-btn").forEach((btn) => {
    btn.onclick = (ev) => {
      ev.stopPropagation();
      sendInvite(btn.getAttribute("data-invite"));
    };
  });
}
function addByNumber() {
  const raw = $("addNumberInput").value.trim();
  const cc = $("addNumberCc").value || "+91";
  const result = $("addNumberResult");
  const e164 = normalizePhone(raw, cc);
  if (!e164) { if (result) result.textContent = t("phoneInvalid"); return; }
  const uid = usersByPhoneMap(usersCache)[e164];
  if (uid) {
    if (result) result.textContent = "";
    openOrCreateDM(uid);
    return;
  }
  if (result) {
    result.innerHTML = esc(t("notOnMessenger")) + " — "
      + '<button class="btn-small invite-btn">' + esc(t("invite")) + "</button>";
    const btn = result.querySelector(".invite-btn");
    if (btn) btn.onclick = () => sendInvite(e164);
  }
}
function openStatusViewer(uid) {
  const items = (statusCache || [])
    .filter((s) => s.userId === uid && !statusExpired(s))
    .sort((a, b) => b.createdAt - a.createdAt);
  if (!items.length) return;
  const first = items[0];
  $("statusViewerAvatar").textContent = (first.userName || "?").slice(0, 1).toUpperCase();
  $("statusViewerName").textContent = first.userName || "";
  $("statusViewerTime").textContent = fmtChatTime(first.createdAt);
  const body = $("statusViewerBody");
  body.innerHTML = items.map((s) => {
    if (s.type === "voice" && s.mediaUrl) {
      return '<div class="status-view-voice">🎤 <audio src="' + esc(s.mediaUrl) + '" controls></audio>'
        + '<span class="muted">' + esc(fmtVoiceTime(s.duration || 0)) + "</span></div>";
    }
    if (s.mediaUrl) return '<img class="status-view-img" src="' + esc(s.mediaUrl) + '" alt="">';
    return '<div class="status-view-text">' + esc(s.text || "") + "</div>";
  }).join("");
  // Reactions on someone else's status (the newest one shown).
  const reactRow = $("statusReactRow");
  const counts = $("statusReactCounts");
  if (first.userId !== (currentUser && currentUser.uid)) {
    reactRow.style.display = "flex";
    reactRow.querySelectorAll("[data-emoji]").forEach((b) => {
      b.onclick = () => reactToStatus(first.id, b.getAttribute("data-emoji"));
    });
    const rkeys = Object.keys(first.reactions || {});
    counts.textContent = rkeys.length
      ? rkeys.map((e) => e + " " + ((first.reactions[e] || []).length)).join("  ") : "";
  } else {
    reactRow.style.display = "none";
    const rkeys = Object.keys(first.reactions || {});
    counts.textContent = rkeys.length
      ? rkeys.map((e) => e + " " + ((first.reactions[e] || []).length)).join("  ") : "";
  }
  $("statusViewer").style.display = "flex";
}

// ---- App state ----------------------------------------------------------
let currentUser = null;      // Firebase user
let userDoc = null;          // wa_users doc
let usersCache = {};         // uid -> wa_users doc
let chatsCache = [];         // wa_chats docs (mine)
let messagesCache = [];      // wa_messages of the open chat
let statusCache = [];        // wa_status docs
let callsCache = [];         // wa_calls history (mine, caller or callee)
let pendingPhone = null;    // v1.3: SIM-verified number being registered
let incomingCall = null;    // wa_calls doc awaiting accept/decline
let incomingUnsub = null;
let callsHistoryUnsub = null;
let currentCall = null;     // { id, pc, stream, timer, kind, peerUid, peerName, role, callDoc }
let notifiedMsgIds = new Set();
let suppressClickUntil = 0; // set after a long-press so the following click is ignored
let actionMsgId = null;     // message the action sheet is open for
let listActionChatId = null; // chat the list action sheet is open for
let replyContext = null;    // { messageId, senderId, senderName, text, type }
let editMsgId = null;       // message being edited
let chatSearch = { query: "", matches: [], idx: -1 };
let unlockedChats = new Set(); // locked chats unlocked this session
let pendingViewOnce = false;   // next picked photo/video is view-once
let currentStickerPack = "salam";
let statusVoiceBlob = null, statusVoiceDurationSec = 0;
let twoStepPending = null;  // function to continue login after the 2SV PIN
let pinMode = null;         // 'set-2sv' | 'check-2sv' | 'set-chatlock' | 'unlock-chat'
let pinUnlockChatId = null;
let chatContext = null;      // { chatId }
let messagesUnsub = null;
let chatsUnsub = null;
let statusUnsub = null;
let authReady = false;
let groupMode = false;
let groupPick = new Set();
let presenceTimer = null;

function currentChat() {
  if (!chatContext) return null;
  return chatsCache.filter((c) => c.id === chatContext.chatId)[0] || null;
}
function currentChatMembers() {
  const c = currentChat();
  return c ? (c.members || []) : [];
}
function showView(id) {
  ["loadingView", "authView", "mainView", "chatView", "newChatView",
   "profileView", "settingsView", "statusComposer", "forwardView",
   "archivedView", "starredView", "chatInfoView", "pollView",
   "broadcastView", "contactShareView"].forEach((v) => {
    const el = $(v);
    // The chat screen is a flex column (msgList flex:1) — it must be
    // shown as flex, never block, or the message list collapses.
    if (el) el.style.display = v === id ? (v === "chatView" ? "flex" : "block") : "none";
  });
  if (id !== "chatView") { $("menuSheet").style.display = "none"; hideAllSheets(); }
}
function switchTab(tab) {
  document.querySelectorAll("#tabBar .tab").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-tab") === tab);
  });
  $("chatsView").style.display = tab === "chats" ? "block" : "none";
  $("statusView").style.display = tab === "status" ? "block" : "none";
  $("callsView").style.display = tab === "calls" ? "block" : "none";
  $("newChatFab").style.display = tab === "chats" ? "block" : "none";
  if (tab === "status") renderStatus();
  if (tab === "calls") renderCalls(callsCache);
}

// ---- Auth + loading gate -------------------------------------------------
// The loading view stays until the FIRST onAuthStateChanged fires —
// never show the login screen while Firebase is still initialising.
auth.onAuthStateChanged(async (user) => {
  currentUser = user;
  if (!authReady) {
    authReady = true;
    const lv = $("loadingView");
    if (lv) lv.style.display = "none";
  }
  if (!user) {
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
    if (chatsUnsub) { chatsUnsub(); chatsUnsub = null; }
    if (statusUnsub) { statusUnsub(); statusUnsub = null; }
    unsubscribeCalls();
    closeChat();
    showView("authView");
    if (!firebaseConfigured()) $("firebaseSetupMsg").style.display = "block";
    return;
  }
  await ensureUserDoc(user);
  // Two-step verification: on a device that has not passed the PIN
  // yet, pause the login behind the PIN overlay. This is a
  // client-side gate (the hash is on the user doc) — it stops the
  // app opening on a new device, it is not server enforcement.
  let verified2sv = false;
  try { verified2sv = localStorage.getItem("hm_2sv_" + user.uid) === "1"; } catch (e) {}
  if (userDoc && userDoc.twoStepPinHash && !verified2sv) {
    twoStepPending = finishLogin;
    openPinOverlay("check-2sv");
    return;
  }
  finishLogin();
});
function finishLogin() {
  setOnline(true);
  if (presenceTimer) clearInterval(presenceTimer);
  presenceTimer = setInterval(() => setOnline(true), 60000);
  subscribeChats();
  subscribeStatus();
  subscribeCallsHistory();
  subscribeIncomingCalls();
  applySettings();
  applyLang();
  showView("mainView");
  switchTab("chats");
}

async function ensureUserDoc(user) {
  const ref = db.doc("wa_users/" + user.uid);
  const snap = await ref.get();
  if (snap.exists) {
    userDoc = snap.data();
    return;
  }
  const name = ($("authName") && $("authName").value.trim())
    || user.displayName || (user.email || "").split("@")[0] || "User";
  userDoc = {
    uid: user.uid, name: name, photo: user.photoURL || null,
    about: "Hey there! I am using Hifjur Messenger.",
    online: true, lastSeen: Date.now(), createdAt: Date.now(),
    lastSeenPrivacy: (appSettings || DEFAULT_SETTINGS).lastSeenPrivacy || "everyone",
    readReceipts: (appSettings || DEFAULT_SETTINGS).readReceipts !== false
  };
  // v1.3 phone registration: the number verified from the SIM (see
  // pendingPhone, set before createUserWithEmailAndPassword) is saved
  // on the account so contacts can match it. A phone account created
  // from a synthetic email also records the number from the email.
  const ph = pendingPhone || phoneFromEmail(user.email);
  if (ph) {
    userDoc.phone = ph;
    userDoc.phoneVerified = !!pendingPhone;
    userDoc.phoneAuth = !!pendingPhone;
  }
  pendingPhone = null;
  await ref.set(userDoc);
}
async function setOnline(on) {
  if (!currentUser) return;
  try {
    await db.doc("wa_users/" + currentUser.uid).update({
      online: on, lastSeen: Date.now()
    });
  } catch (e) { /* best effort — presence must never break chat */ }
}
window.addEventListener("beforeunload", () => { setOnline(false); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) setOnline(false); else setOnline(true);
});

$("loginBtn").onclick = async () => {
  if (!firebaseConfigured()) { toast(t("setupMsg")); return; }
  try {
    await auth.signInWithEmailAndPassword($("authEmail").value.trim(), $("authPass").value);
  } catch (e) { $("authErr").textContent = e.message || String(e); }
};
$("signupBtn").onclick = async () => {
  if (!firebaseConfigured()) { toast(t("setupMsg")); return; }
  try {
    await auth.createUserWithEmailAndPassword($("authEmail").value.trim(), $("authPass").value);
  } catch (e) { $("authErr").textContent = e.message || String(e); }
};
// ---- Google login: NATIVE, inside the app only --------------------------
// Tapping Google NEVER opens a website or browser login page. The Android
// shell (MainActivity) shows the native Google account picker and hands
// the ID token back to this page (window.__hmGoogleToken), which signs in
// to Firebase with it. If the native bridge is missing (this page opened
// outside the APK), Google login is refused with a plain in-app message —
// no URL ever opens.
window.__hmGoogleToken = async (idToken) => {
  if (!idToken) { $("authErr").textContent = t("googleFailed"); return; }
  try {
    await auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(idToken));
  } catch (e) { $("authErr").textContent = (e && e.message) || String(e); }
};
window.__hmGoogleError = (reason) => {
  $("authErr").textContent = reason === "not-configured" ? t("googleNotSetup") : t("googleFailed");
};
$("googleBtn").onclick = () => {
  if (!firebaseConfigured()) { toast(t("setupMsg")); return; }
  const bridge = window.AndroidGoogleSignIn;
  if (bridge && typeof bridge.signIn === "function") {
    try { bridge.signIn(); } catch (e) { $("authErr").textContent = t("googleFailed"); }
  } else {
    toast(t("googleInAppOnly"));
  }
};
$("forgotBtn").onclick = async () => {
  const email = $("authEmail").value.trim();
  if (!email) { toast(t("email")); return; }
  try {
    await auth.sendPasswordResetEmail(email);
    toast(t("resetSent"));
  } catch (e) { $("authErr").textContent = e.message || String(e); }
};
// ---- Phone login / registration (v1.3, SIM hint — NO SMS OTP) -----------
// Firebase SMS OTP needs a paid Blaze plan, so this app never sends an
// SMS or a code. The number comes from the SIM in the phone: the native
// bridge (window.AndroidPhoneNumber) shows the system picker with the
// SIM's number, and the chosen number is the proof of ownership — it
// can only come from a SIM that is in this phone. The account itself is
// number + password: Firebase Auth stores it as a synthetic email
// (<digits>@phone.hifjur.live); Auth enforces email uniqueness, so one
// number can never own two accounts. If the SIM hint cannot read a
// number on a device, the user registers with Gmail instead (the
// fallback the brief asks for) and can add a number later from Settings.
function showAuthTab(tab) {
  document.querySelectorAll(".auth-tab").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-auth-tab") === tab);
  });
  $("authEmailPanel").style.display = tab === "email" ? "block" : "none";
  $("authPhonePanel").style.display = tab === "phone" ? "block" : "none";
  $("authGooglePanel").style.display = tab === "google" ? "block" : "none";
  $("authErr").textContent = "";
  $("phoneErr").textContent = "";
}
document.querySelectorAll(".auth-tab").forEach((b) => {
  b.onclick = () => showAuthTab(b.getAttribute("data-auth-tab"));
});
let simHintVerified = false;
window.__hmPhoneHint = (number) => {
  const e164 = normalizePhone(number, ($("phoneCc") && $("phoneCc").value) || "+91");
  if (!e164) { $("phoneErr").textContent = t("phoneInvalid"); return; }
  $("phoneNumber").value = e164.replace(/^\+91/, "").replace(/^\+880/, "").replace(/^\+92/, "");
  $("phoneNumber").dataset.e164 = e164;
  simHintVerified = true;
  $("phoneErr").textContent = "";
};
window.__hmPhoneHintError = (reason) => {
  simHintVerified = false;
  $("phoneErr").textContent = reason === "cancelled" ? t("phoneHintCancelled")
    : reason === "unavailable" ? t("phoneHintUnavailable") : t("phoneHintFailed");
};
$("phoneHintBtn").onclick = () => {
  if (!firebaseConfigured()) { toast(t("setupMsg")); return; }
  const bridge = window.AndroidPhoneNumber;
  if (bridge && typeof bridge.requestHint === "function") {
    try { bridge.requestHint(); } catch (e) { $("phoneErr").textContent = t("phoneHintFailed"); }
  } else {
    $("phoneErr").textContent = t("phoneHintUnavailable");
  }
};
function phoneFormValues() {
  const cc = ($("phoneCc") && $("phoneCc").value) || "+91";
  const raw = ($("phoneNumber") && $("phoneNumber").value.trim()) || "";
  const e164 = $("phoneNumber").dataset && $("phoneNumber").dataset.e164
    && normalizePhone(raw, cc) === $("phoneNumber").dataset.e164
    ? $("phoneNumber").dataset.e164 : normalizePhone(raw, cc);
  const pass = ($("phonePass") && $("phonePass").value) || "";
  return { e164: e164, pass: pass };
}
$("phoneLoginBtn").onclick = async () => {
  if (!firebaseConfigured()) { toast(t("setupMsg")); return; }
  const f = phoneFormValues();
  if (!f.e164) { $("phoneErr").textContent = t("phoneInvalid"); return; }
  if (!f.pass) { $("phoneErr").textContent = t("password"); return; }
  try {
    await auth.signInWithEmailAndPassword(phoneToEmail(f.e164), f.pass);
  } catch (e) { $("phoneErr").textContent = e.message || String(e); }
};
$("phoneSignupBtn").onclick = async () => {
  if (!firebaseConfigured()) { toast(t("setupMsg")); return; }
  const f = phoneFormValues();
  if (!f.e164) { $("phoneErr").textContent = t("phoneInvalid"); return; }
  if (f.pass.length < 6) { $("phoneErr").textContent = t("phoneNeedPass"); return; }
  try {
    const snap = await db.collection("wa_users").where("phone", "==", f.e164).limit(1).get();
    if (snap.docs && snap.docs.length) { $("phoneErr").textContent = t("phoneTaken"); return; }
  } catch (e) { /* uniqueness check is best-effort; Auth enforces the synthetic email */ }
  pendingPhone = simHintVerified ? f.e164 : null;
  try {
    await auth.createUserWithEmailAndPassword(phoneToEmail(f.e164), f.pass);
  } catch (e) {
    pendingPhone = null;
    $("phoneErr").textContent = e.message || String(e);
  }
};
async function doLogout() {
  try { await setOnline(false); } catch (e) {}
  await auth.signOut();
}
$("logoutBtn").onclick = doLogout;
$("menuLogout").onclick = doLogout;

// ---- Firestore subscriptions ---------------------------------------------
// ---- Sounds & message notifications (v1.3) --------------------------------
// The message ding and the call ringtone are both gated on the
// Notifications settings; the ringtone code lives with the calls below.
let audioCtx = null;
function getAudioCtx() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}
function playDing(toneId) {
  if ((appSettings || DEFAULT_SETTINGS).msgNotif === false) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const pattern = NOTIF_TONES[toneId || "default"] || NOTIF_TONES.default;
  try {
    pattern.forEach((step, i) => {
      const freq = step[0], dur = step[1];
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.12 + dur / 1000);
      o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.12); o.stop(ctx.currentTime + i * 0.12 + dur / 1000 + 0.05);
    });
  } catch (e) {}
}
function notifyNewMessage(chat, preview) {
  if (!chat || !currentUser) return;
  const key = chat.id + ":" + (chat.lastMessageAt || 0);
  if (notifiedMsgIds.has(key)) return;
  notifiedMsgIds.add(key);
  // Muted chats and blocked senders never notify.
  if (isMuted(chat.id)) return;
  const peer = peerUidOf(chat, currentUser.uid);
  if (peer && isBlocked(peer)) return;
  if ((appSettings || DEFAULT_SETTINGS).msgNotif === false) return;
  const name = chatTitle(chat, currentUser.uid, usersCache);
  playDing(chatToneFor(chat.id));
  toast(name + ": " + (preview || ""));
}
function subscribeChats() {
  if (chatsUnsub) chatsUnsub();
  const q = db.collection("wa_chats")
    .where("members", "array-contains", currentUser.uid);
  chatsUnsub = q.onSnapshot((snap) => {
    const before = {};
    chatsCache.forEach((c) => { before[c.id] = c.lastMessageAt || 0; });
    chatsCache = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    renderChatList();
    if (chatContext) renderMessages();
    // A new message in a chat I am NOT looking at: ding + toast.
    chatsCache.forEach((c) => {
      if (!c.lastMessageAt || c.lastMessageAt === before[c.id]) return;
      if (c.lastMessageSenderId === currentUser.uid) return;
      if (chatContext && chatContext.chatId === c.id) return;
      notifyNewMessage(c, c.lastMessage || "");
    });
  }, () => {});
}
function subscribeStatus() {
  if (statusUnsub) statusUnsub();
  const q = db.collection("wa_status").orderBy("createdAt", "desc").limit(50);
  statusUnsub = q.onSnapshot((snap) => {
    statusCache = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    renderStatus();
  }, () => {});
}
async function loadUsersCache() {
  try {
    const snap = await db.collection("wa_users").get();
    snap.docs.forEach((d) => { usersCache[d.id] = Object.assign({ uid: d.id }, d.data()); });
  } catch (e) { /* contacts load lazily on demand */ }
}
loadUsersCache();

// ---- Open / create chats ---------------------------------------------------
async function getOrCreateDM(peerUid) {
  const me = currentUser.uid;
  const existing = chatsCache.filter((c) => !c.isGroup
    && c.members && c.members.length === 2
    && c.members.indexOf(me) !== -1 && c.members.indexOf(peerUid) !== -1)[0];
  if (existing) return existing.id;
  const data = buildChatDoc([me, peerUid], false, null, me);
  if (!data) return null;
  const ref = await db.collection("wa_chats").add(data);
  // Optimistic: the snapshot may not have arrived yet — put the new
  // chat in the cache now so openChat can find it immediately.
  chatsCache.push(Object.assign({ id: ref.id }, data));
  return ref.id;
}
async function openOrCreateDM(peerUid) {
  const id = await getOrCreateDM(peerUid);
  if (id) openChat(id);
}
async function createGroup() {
  const name = $("groupNameInput").value.trim();
  if (!name) { toast(t("groupNeedName")); return; }
  if (groupPick.size < 1) { toast(t("groupNeedMembers")); return; }
  const members = [currentUser.uid].concat(Array.from(groupPick));
  const data = buildChatDoc(members, true, name, currentUser.uid);
  if (!data) return;
  const ref = await db.collection("wa_chats").add(data);
  chatsCache.push(Object.assign({ id: ref.id }, data));
  groupMode = false; groupPick = new Set();
  $("groupNameRow").style.display = "none";
  $("groupHint").style.display = "none";
  showView("mainView");
  openChat(ref.id);
}
function openChat(chatId) {
  // v1.3 chat lock: a locked chat only opens after the on-device PIN.
  if (isLockedChat(chatId) && !unlockedChats.has(chatId)) {
    if (!localStorage.getItem("hm_chatlock_pin")) {
      toast(t("setChatLockPinFirst"));
      return;
    }
    openPinOverlay("unlock-chat", chatId);
    return;
  }
  chatContext = { chatId: chatId };
  const chat = currentChat();
  if (!chat) { chatContext = null; return; }
  clearReplyContext(); editMsgId = null;
  const eb = $("editBar"); if (eb) eb.style.display = "none";
  hideChatSearch();
  const av = chatAvatar(chat, currentUser.uid, usersCache);
  if (av.photo) {
    $("chatAvatar").innerHTML = '<img src="' + esc(av.photo) + '" alt="">';
  } else {
    $("chatAvatar").textContent = av.initials;
  }
  $("chatName").textContent = chatTitle(chat, currentUser.uid, usersCache);
  updateChatPresence();
  // v1.3 live calls are 1:1 only — hide the call buttons in groups.
  const is1to1 = !chat.isGroup;
  $("voiceCallBtn").style.display = is1to1 ? "inline-flex" : "none";
  $("videoCallBtn").style.display = is1to1 ? "inline-flex" : "none";
  showView("chatView");
  $("msgInput").value = "";
  updateSendBtn();
  updateChatMenuLabels();
  subscribeMessages(chatId);
  markChatRead(chatId);
}
function closeChat() {
  if (messagesUnsub) { messagesUnsub(); messagesUnsub = null; }
  chatContext = null;
  messagesCache = [];
  clearReplyContext(); editMsgId = null;
  const eb = $("editBar"); if (eb) eb.style.display = "none";
  hideChatSearch();
  hideAllSheets();
}
function subscribeMessages(chatId) {
  if (messagesUnsub) messagesUnsub();
  // No orderBy here on purpose: where(chatId ==) + orderBy(createdAt)
  // would need a Firestore composite index. Sort client-side instead.
  const q = db.collection("wa_messages")
    .where("chatId", "==", chatId).limit(200);
  messagesUnsub = q.onSnapshot((snap) => {
    messagesCache = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()))
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    renderMessages();
    markChatRead(chatId);
    markDelivered(chatId);
  }, () => {});
}
async function markDelivered(chatId) {
  if (!currentUser) return;
  const me = currentUser.uid;
  for (const m of messagesCache) {
    if (m.senderId !== me && (m.deliveredTo || []).indexOf(me) === -1) {
      try {
        await db.doc("wa_messages/" + m.id).update({ deliveredTo: firebase.firestore.FieldValue.arrayUnion(me) });
      } catch (e) {}
    }
  }
}
async function markChatRead(chatId) {
  if (!currentUser) return;
  const me = currentUser.uid;
  // v1.3 read receipts: when I turn them off I stop sending read marks
  // (my own unread count still clears, below — that is my own list).
  if (readReceiptsOn()) {
    for (const m of messagesCache) {
      if (m.senderId !== me && (m.readBy || []).indexOf(me) === -1) {
        try {
          await db.doc("wa_messages/" + m.id).update({ readBy: firebase.firestore.FieldValue.arrayUnion(me) });
        } catch (e) {}
      }
    }
  }
  try {
    // Preserve the other members' unread counts — never wipe the map.
    const chat = chatsCache.filter((c) => c.id === chatId)[0];
    const unread = Object.assign({}, chat ? chat.unread : {});
    unread[me] = 0;
    await db.doc("wa_chats/" + chatId).update({ unread: unread });
  } catch (e) {}
}

// ---- Send messages ---------------------------------------------------------
// postMessageToChat is the single write path: forward, broadcast and
// the composer all go through it (message doc + chat lastMessage /
// unread / mentions). Blocked-by-peer and admin-only-send are enforced
// here (and again by the Firestore rules).
function messagePreview(data) {
  return data.type === "text" ? data.text
    : data.type === "voice" ? "🎤 " + fmtVoiceTime(data.duration || 0)
    : data.type === "image" ? "📷 Photo"
    : data.type === "audio" ? "🎵 " + (data.fileName || "Audio")
    : data.type === "sticker" ? "🎨 Sticker"
    : data.type === "gif" ? "🎬 GIF"
    : data.type === "poll" ? "📊 " + (data.pollQuestion || "Poll")
    : data.type === "document" ? "📄 " + (data.fileName || "Document")
    : data.type === "location" ? "📍 Location"
    : data.type === "contact" ? "👤 " + (data.contactName || "Contact")
    : "🎥 Video";
}
async function postMessageToChat(chat, fields) {
  if (!chat || !currentUser) return null;
  if (chat.isGroup && !canSendInGroup(chat, currentUser.uid)) { toast(t("groupAdminOnly")); return null; }
  if (!chat.isGroup) {
    const peer = peerUidOf(chat, currentUser.uid);
    if (peer && amIBlockedBy(peer)) { toast(t("youAreBlocked")); return null; }
  }
  const data = buildMessageDoc(chat.id, currentUser.uid,
    (userDoc && userDoc.name) || "", fields);
  const ref = await db.collection("wa_messages").add(data);
  const preview = messagePreview(data);
  const unread = Object.assign({}, chat.unread || {});
  (chat.members || []).forEach((u) => {
    if (u !== currentUser.uid) unread[u] = (chat.unread && chat.unread[u] || 0) + 1;
    else unread[u] = chat.unread && chat.unread[u] || 0;
  });
  try {
    await db.doc("wa_chats/" + chat.id).update({
      lastMessage: preview, lastMessageAt: data.createdAt,
      lastMessageSenderId: currentUser.uid, unread: unread,
      lastReadBy: [currentUser.uid], lastDeliveredTo: [currentUser.uid],
      lastMessageMentions: data.mentions || []
    });
  } catch (e) {}
  return ref;
}
async function sendMessage(fields) {
  const chat = currentChat();
  if (!chat || !currentUser) { toast(t("openChatFirst")); return null; }
  const f = Object.assign({}, fields);
  // A pending reply attaches to the next message of any kind.
  if (replyContext && !f.replyTo) {
    f.replyTo = {
      messageId: replyContext.messageId, senderId: replyContext.senderId,
      senderName: replyContext.senderName, text: replyContext.text, type: replyContext.type
    };
  }
  if (chat.isGroup && !f.mentions && typeof f.text === "string" && f.text) {
    f.mentions = parseMentions(f.text, chat.members || [], usersCache);
  }
  const ref = await postMessageToChat(chat, f);
  if (ref) clearReplyContext();
  return ref;
}

// ---- Message actions: reactions, reply, forward, edit, delete, star, pin --
// Long-press a bubble (500ms) opens the action sheet; the sheet is also
// opened directly by the test hook (openMessageMenu).
function openMessageMenu(msgId) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  if (!m || !currentUser) return;
  actionMsgId = msgId;
  const mine = m.senderId === currentUser.uid;
  $("msgDeleteAllBtn").style.display = mine ? "block" : "none";
  $("msgEditBtn").style.display = canEditMessage(m, currentUser.uid) ? "block" : "none";
  $("msgStarBtn").textContent = isStarred(msgId) ? t("unstar") : t("star");
  const chat = currentChat();
  const pinned = chat && (chat.pinnedMessages || []).indexOf(msgId) !== -1;
  $("msgPinBtn").textContent = pinned ? t("unpin") : t("pin");
  $("msgActionSheet").style.display = "block";
}
function hideMessageMenu() { $("msgActionSheet").style.display = "none"; actionMsgId = null; }
async function toggleReaction(msgId, emoji) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  if (!m || !currentUser) return;
  const next = toggleReactionMap(m.reactions || {}, emoji, currentUser.uid);
  try { await db.doc("wa_messages/" + msgId).update({ reactions: next }); } catch (e) {}
}
function setReplyContext(m) {
  replyContext = {
    messageId: m.id, senderId: m.senderId, senderName: m.senderName || "",
    text: m.text || replySnippet({ type: m.type }), type: m.type
  };
  $("replyToName").textContent = t("replyingTo") + " " + (m.senderName || "");
  $("replyToText").textContent = replyContext.text;
  $("replyBar").style.display = "flex";
}
function clearReplyContext() {
  replyContext = null;
  const bar = $("replyBar");
  if (bar) bar.style.display = "none";
}
async function deleteForEveryone(msgId) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  if (!m || !currentUser || m.senderId !== currentUser.uid) return;
  try { await db.doc("wa_messages/" + msgId).update({ text: "", deleted: true }); } catch (e) {}
}
function deleteForMe(msgId) { markDeletedForMe(msgId); renderMessages(); }
function isStarred(msgId) { return userList("starredMsgs").some((s) => s.id === msgId); }
async function toggleStar(msgId) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  if (!m || !currentUser) return;
  let list = userList("starredMsgs").slice();
  if (isStarred(msgId)) {
    list = list.filter((s) => s.id !== msgId);
    toast(t("starredRemoved"));
  } else {
    list.push({
      chatId: currentChat() ? currentChat().id : "", id: msgId,
      text: m.text || replySnippet({ type: m.type }), senderName: m.senderName || "",
      createdAt: m.createdAt || Date.now(), type: m.type
    });
    toast(t("starredAdded"));
  }
  await saveAccountSetting({ starredMsgs: list });
  renderStarredList();
}
async function togglePinMessage(msgId) {
  const chat = currentChat();
  if (!chat) return;
  const pinned = (chat.pinnedMessages || []).slice();
  const i = pinned.indexOf(msgId);
  if (i !== -1) pinned.splice(i, 1); else pinned.push(msgId);
  try { await db.doc("wa_chats/" + chat.id).update({ pinnedMessages: pinned }); } catch (e) {}
  chat.pinnedMessages = pinned;
  toast(i !== -1 ? t("msgUnpinned") : t("msgPinned"));
  renderMessages();
}
function startEditMessage(msgId) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  if (!m || !currentUser) return;
  if (!canEditMessage(m, currentUser.uid)) {
    toast(m.senderId !== currentUser.uid ? t("canEditOnlyOwn") : t("editTooLate"));
    return;
  }
  editMsgId = msgId;
  $("editInput").value = m.text || "";
  $("editBar").style.display = "flex";
  $("replyBar").style.display = "none";
}
async function saveEditMessage() {
  if (!editMsgId) return;
  const text = $("editInput").value.trim();
  if (!text) return;
  try {
    await db.doc("wa_messages/" + editMsgId).update({ text: text, edited: true, editedAt: Date.now() });
  } catch (e) {}
  editMsgId = null;
  $("editBar").style.display = "none";
}
let forwardSourceChatId = null;
function openForwardPicker(msgId) {
  forwardSourceChatId = currentChat() ? currentChat().id : null;
  actionMsgId = msgId;
  renderForwardList();
  showView("forwardView");
}
function renderForwardList() {
  const list = $("forwardList");
  if (!list || !currentUser) return;
  const me = currentUser.uid;
  let html = "";
  if (chatsCache.length) {
    html += '<div class="status-section">' + esc(t("tabChats")) + "</div>";
    html += sortChats(chatsCache).map((c) => {
      const av = chatAvatar(c, me, usersCache);
      return '<div class="contact-row" data-forward-chat="' + esc(c.id) + '">' + avatarHtml(av, "")
        + '<div class="status-text"><div class="status-name">' + esc(chatTitle(c, me, usersCache)) + "</div></div></div>";
    }).join("");
  }
  const others = Object.values(usersCache).filter((u) => u.uid !== me);
  if (others.length) {
    html += '<div class="status-section">' + esc(t("newChat")) + "</div>";
    html += others.map((u) => '<div class="contact-row" data-forward-uid="' + esc(u.uid) + '">'
      + avatarHtml({ photo: u.photo || null, initials: (u.name || "?").slice(0, 1).toUpperCase() }, "")
      + '<div class="status-text"><div class="status-name">' + esc(u.name || "") + "</div></div></div>").join("");
  }
  list.innerHTML = html;
  list.querySelectorAll("[data-forward-chat]").forEach((row) => {
    row.onclick = () => forwardMessageTo(actionMsgId, row.getAttribute("data-forward-chat"));
  });
  list.querySelectorAll("[data-forward-uid]").forEach((row) => {
    row.onclick = async () => {
      const chatId = await getOrCreateDM(row.getAttribute("data-forward-uid"));
      if (chatId) forwardMessageTo(actionMsgId, chatId);
    };
  });
}
async function forwardMessageTo(msgId, chatId) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  const chat = chatsCache.filter((c) => c.id === chatId)[0];
  if (!m || !chat) return;
  const fields = {
    text: m.text || "", type: m.type, mediaUrl: m.mediaUrl || null,
    fileName: m.fileName || null, fileSize: m.fileSize || 0,
    duration: m.duration || 0, forwarded: true,
    stickerPack: m.stickerPack || null, stickerName: m.stickerName || null,
    contactName: m.contactName || null, contactPhone: m.contactPhone || null,
    lat: m.lat, lng: m.lng,
    pollQuestion: m.pollQuestion || null, pollOptions: m.pollOptions || null
  };
  await postMessageToChat(chat, fields);
  toast(t("forwardedMsg"));
  if (forwardSourceChatId) openChat(forwardSourceChatId);
  else showView("mainView");
}
async function votePoll(msgId, optionIndex) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  if (!m || !currentUser || !m.pollOptions) return;
  const opts = m.pollOptions.map((o) => ({ text: o.text, votes: (o.votes || []).slice() }));
  opts.forEach((o) => { const i = o.votes.indexOf(currentUser.uid); if (i !== -1) o.votes.splice(i, 1); });
  if (opts[optionIndex]) opts[optionIndex].votes.push(currentUser.uid);
  try { await db.doc("wa_messages/" + msgId).update({ pollOptions: opts }); } catch (e) {}
}
async function openViewOnce(msgId) {
  const m = messagesCache.filter((x) => x.id === msgId)[0];
  if (!m || m.viewedOnce || !m.mediaUrl) return;
  showMediaViewer(m.mediaUrl, m.type);
  try { await db.doc("wa_messages/" + msgId).update({ viewedOnce: true }); } catch (e) {}
}
function renderStarredList() {
  const list = $("starredList");
  if (!list) return;
  const items = userList("starredMsgs");
  if (!items.length) { list.innerHTML = '<div class="empty">' + esc(t("noStarred")) + "</div>"; return; }
  list.innerHTML = items.map((s) => '<div class="star-row" data-star-chat="' + esc(s.chatId) + '" data-star-mid="' + esc(s.id) + '">'
    + '<div class="status-text"><div class="status-name">' + esc(s.senderName || "") + '</div>'
    + '<div class="status-sub">' + esc(s.text || "") + " · " + esc(fmtChatTime(s.createdAt || 0)) + "</div></div></div>").join("");
  list.querySelectorAll(".star-row").forEach((row) => {
    row.onclick = () => {
      const chatId = row.getAttribute("data-star-chat"), mid = row.getAttribute("data-star-mid");
      if (!chatId) return;
      openChat(chatId);
      setTimeout(() => scrollToMessage(mid), 300);
    };
  });
}
$("sendBtn").onclick = async () => {
  const text = $("msgInput").value.trim();
  if (!text) return;
  $("msgInput").value = "";
  updateSendBtn();
  await sendMessage({ text: text, type: "text" });
};
$("msgInput").addEventListener("input", () => {
  updateSendBtn();
  sendTyping();
  updateMentionList();
});
$("msgInput").addEventListener("keydown", (e) => {
  // Enter-to-send is a setting (off = Enter makes a new line).
  if (e.key === "Enter" && (appSettings || DEFAULT_SETTINGS).enterToSend !== false) {
    e.preventDefault(); $("sendBtn").click();
  }
});
// @-mentions in groups: typing @ opens a member picker; picking one
// inserts "@Name " and the send path records the mention uids.
function updateMentionList() {
  const list = $("mentionList");
  const chat = currentChat();
  if (!list || !chat || !chat.isGroup) { if (list) list.style.display = "none"; return; }
  const val = $("msgInput").value;
  const at = val.lastIndexOf("@");
  if (at === -1) { list.style.display = "none"; return; }
  const q = val.slice(at + 1).split(/\s/)[0].toLowerCase();
  const members = (chat.members || []).filter((u) => u !== currentUser.uid)
    .map((u) => usersCache[u]).filter((u) => u && (!q || (u.name || "").toLowerCase().indexOf(q) === 0));
  if (!members.length) { list.style.display = "none"; return; }
  list.innerHTML = members.map((u) => '<div class="mention-row" data-uid="' + esc(u.uid) + '">@' + esc(u.name || "") + "</div>").join("");
  list.style.display = "block";
  list.querySelectorAll(".mention-row").forEach((row) => {
    row.onclick = () => {
      const u = usersCache[row.getAttribute("data-uid")];
      const input = $("msgInput");
      const atIdx = input.value.lastIndexOf("@");
      input.value = input.value.slice(0, atIdx) + "@" + (u ? u.name : "") + " ";
      list.style.display = "none";
      input.focus();
      updateSendBtn();
    };
  });
}
function updateSendBtn() {
  const hasText = $("msgInput").value.trim().length > 0;
  $("sendBtn").style.display = hasText ? "block" : "none";
  $("voiceMsgBtn").style.display = hasText ? "none" : "block";
}
let typingSentAt = 0;
async function sendTyping() {
  const chat = currentChat();
  if (!chat || !currentUser) return;
  const now = Date.now();
  if (now - typingSentAt < 3000) return;
  typingSentAt = now;
  try {
    await db.doc("wa_chats/" + chat.id).update({
      typingUid: currentUser.uid, typingAt: now
    });
  } catch (e) {}
}

// ---- Attach: photo / video / audio -----------------------------------------
$("attachBtn").onclick = () => {
  const s = $("attachSheet");
  s.style.display = s.style.display === "none" ? "block" : "none";
};
$("attachPhotoBtn").onclick = () => {
  $("attachSheet").style.display = "none";
  $("photoMsgInput").click();
};
$("attachVideoBtn").onclick = () => {
  $("attachSheet").style.display = "none";
  $("videoMsgInput").click();
};
$("attachAudioBtn").onclick = () => {
  $("attachSheet").style.display = "none";
  $("audioMsgInput").click();
};
$("photoMsgInput").onchange = async () => {
  const file = $("photoMsgInput").files && $("photoMsgInput").files[0];
  $("photoMsgInput").value = "";
  if (!file || !currentChat()) return;
  if (file.size > 10 * 1024 * 1024) { toast(t("photoTooBig")); return; }
  toast(t("sent"));
  const vo = pendingViewOnce; pendingViewOnce = false;
  const url = await uploadToCloudinary(file, "image");
  if (url) await sendMessage({ text: "", type: "image", mediaUrl: url, viewOnce: vo });
};
$("videoMsgInput").onchange = async () => {
  const file = $("videoMsgInput").files && $("videoMsgInput").files[0];
  $("videoMsgInput").value = "";
  if (!file || !currentChat()) return;
  if (file.size > 100 * 1024 * 1024) { toast(t("videoTooBig")); return; }
  toast(t("sent"));
  const vo = pendingViewOnce; pendingViewOnce = false;
  const url = await uploadToCloudinary(file, "video");
  if (url) await sendMessage({ text: "", type: "video", mediaUrl: url, viewOnce: vo });
};
// v1.3 audio / music: same Cloudinary path as video (Cloudinary's
// "video" endpoint accepts audio). 20 MB cap; the bubble shows a
// playable <audio> with the file name.
$("audioMsgInput").onchange = async () => {
  const file = $("audioMsgInput").files && $("audioMsgInput").files[0];
  $("audioMsgInput").value = "";
  if (!file || !currentChat()) return;
  if (file.size > 20 * 1024 * 1024) { toast(t("audioTooBig")); return; }
  toast(t("sent"));
  const url = await uploadToCloudinary(file, "video");
  if (url) await sendMessage({ text: "", type: "audio", mediaUrl: url, fileName: file.name || null });
};

// ---- Voice messages (max 60s) ----------------------------------------------
let voiceStream = null;
let voiceRecorder = null;
let voiceChunks = [];
let voiceStartTime = 0;
let voiceTimer = null;
let voiceBlob = null;
let voiceDurationSec = 0;
function stopVoiceTracks() {
  if (voiceStream) { voiceStream.getTracks().forEach((tr) => tr.stop()); voiceStream = null; }
  if (voiceTimer) { clearInterval(voiceTimer); voiceTimer = null; }
}
$("voiceMsgBtn").onclick = async () => {
  if (!currentChat()) { toast(t("openChatFirst")); return; }
  if (voiceRecorder && voiceRecorder.state === "recording") return;
  try {
    voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) { toast(t("voiceMic")); return; }
  try {
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus" : "audio/webm";
    voiceRecorder = new MediaRecorder(voiceStream, { mimeType: mime, audioBitsPerSecond: 16000 });
  } catch (e) {
    voiceRecorder = new MediaRecorder(voiceStream);
  }
  voiceChunks = [];
  voiceRecorder.ondataavailable = (e) => { if (e.data && e.data.size) voiceChunks.push(e.data); };
  voiceRecorder.onstop = () => {
    stopVoiceTracks();
    $("voiceRecBar").style.display = "none";
    $("voiceMsgBtn").classList.remove("recording");
    voiceDurationSec = Math.max(1, Math.round((Date.now() - voiceStartTime) / 1000));
    voiceBlob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || "audio/webm" });
    if (!voiceBlob.size) { toast(t("voiceFailed")); return; }
    $("voicePreviewAudio").src = URL.createObjectURL(voiceBlob);
    $("voicePreviewBar").style.display = "flex";
  };
  voiceRecorder.start();
  voiceStartTime = Date.now();
  $("voiceRecTime").textContent = "0:00";
  $("voiceRecBar").style.display = "flex";
  $("voicePreviewBar").style.display = "none";
  $("voiceMsgBtn").classList.add("recording");
  voiceTimer = setInterval(() => {
    const sec = Math.floor((Date.now() - voiceStartTime) / 1000);
    $("voiceRecTime").textContent = fmtVoiceTime(sec);
    if (sec >= VOICE_MAX_SEC) $("voiceStopBtn").click(); // 60s cap: auto-stop
  }, 500);
};
$("voiceStopBtn").onclick = () => {
  $("voiceMsgBtn").classList.remove("recording");
  if (voiceRecorder && voiceRecorder.state === "recording") voiceRecorder.stop();
};
$("voiceCancelBtn").onclick = () => {
  $("voiceMsgBtn").classList.remove("recording");
  if (voiceRecorder && voiceRecorder.state === "recording") {
    voiceRecorder.onstop = null; voiceRecorder.stop();
  }
  stopVoiceTracks();
  $("voiceRecBar").style.display = "none";
  voiceBlob = null;
};
$("voiceDeleteBtn").onclick = () => {
  $("voicePreviewBar").style.display = "none";
  voiceBlob = null;
};
$("voiceSendBtn").onclick = async () => {
  if (!voiceBlob || !currentChat()) return;
  const durSec = voiceDurationSec || 1;
  if (!voiceDurationOk(durSec)) { toast(t("voiceTooBig")); return; }
  $("voiceSendBtn").disabled = true;
  try {
    const file = new File([voiceBlob], "voice.webm", { type: voiceBlob.type || "audio/webm" });
    const url = await uploadToCloudinary(file, "video");
    if (url) {
      await sendMessage({ text: "", type: "voice", mediaUrl: url, duration: durSec });
      $("voicePreviewBar").style.display = "none";
      voiceBlob = null;
    }
  } finally {
    $("voiceSendBtn").disabled = false;
  }
};

// ---- Emoji picker ------------------------------------------------------------
const EMOJIS = ["😀","😁","😂","🤣","😊","😍","😘","😎","🤔","😢","😭","😡","👍","👎","🙏","👏","💪","❤️","💔","🔥","🎉","🎂","🌹","⭐","✨","💬","📷","🎥","🎤","🙌","👋","🤝","😴","🤒","🥳","😇","🤗","😅","😉","😋","🤫","🤭","😷","🥺","😤","👀","💯","✅","❌"];
$("emojiBtn").onclick = () => {
  const p = $("emojiPanel");
  if (p.style.display === "none") {
    if (!p.innerHTML) {
      p.innerHTML = EMOJIS.map((e) => '<button class="emoji" type="button">' + e + "</button>").join("");
      p.querySelectorAll(".emoji").forEach((b) => {
        b.onclick = () => {
          $("msgInput").value += b.textContent;
          updateSendBtn();
          $("msgInput").focus();
        };
      });
    }
    p.style.display = "grid";
  } else {
    p.style.display = "none";
  }
};

// ---- Tabs / search / menu ------------------------------------------------------
document.querySelectorAll("#tabBar .tab").forEach((b) => {
  b.onclick = () => switchTab(b.getAttribute("data-tab"));
});
$("searchToggleBtn").onclick = () => {
  const bar = $("searchBar");
  bar.style.display = bar.style.display === "none" ? "block" : "none";
  if (bar.style.display === "block") $("searchInput").focus();
};
$("searchInput").addEventListener("input", () => renderChatList());
$("menuBtn").onclick = () => {
  const s = $("menuSheet");
  s.style.display = s.style.display === "none" ? "block" : "none";
};
$("menuProfile").onclick = () => { $("menuSheet").style.display = "none"; openProfile(); };
$("menuSettings").onclick = () => {
  $("menuSheet").style.display = "none";
  refreshSettingsProfile();
  refreshStorageUsed();
  showView("settingsView");
};

// ---- Live 1:1 audio & video calls (v1.3) ------------------------------------
// WebRTC, signalling over Firestore (wa_calls). One doc per call; the
// caller writes the offer + callerCandidates, the callee writes the
// answer + calleeCandidates. States: ringing → answered → ended, or
// declined / missed. 1:1 only — no group calls.
// Pattern follows the proven 1:1 calls in the Hifjur Live Chat app:
// Google STUN, onicecandidate → Firestore, ontrack → remote video,
// 45s no-answer → missed, ringtone gated on the call-ringtone setting.
const ICE_SERVERS = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
let ringOsc = null, ringGain = null, ringTimer = null, ringbackTimer = null;
function ringtoneAllowed() { return (appSettings || DEFAULT_SETTINGS).callRingtone !== false; }
function beginTone(freq, durMs, gapMs, ctx) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "sine"; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durMs / 1000);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + durMs / 1000 + 0.05);
  return { osc: o, gain: g };
}
function startRinging() {
  stopRinging();
  if (!ringtoneAllowed()) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const ring = () => { try { beginTone(1250, 400, 0, ctx); setTimeout(() => beginTone(1250, 400, 0, ctx), 500); } catch (e) {} };
  ring();
  ringTimer = setInterval(ring, 1800);
  try { if (navigator.vibrate) navigator.vibrate([400, 300, 400]); } catch (e) {}
}
function stopRinging() {
  if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
  if (ringOsc) { try { ringOsc.stop(); } catch (e) {} ringOsc = null; }
}
function startRingback() {
  stopRingback();
  if (!ringtoneAllowed()) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  ringbackTimer = setInterval(() => { try { beginTone(950, 350, 0, ctx); } catch (e) {} }, 1500);
}
function stopRingback() { if (ringbackTimer) { clearInterval(ringbackTimer); ringbackTimer = null; } }
function setCallStatus(text) { const el = $("callStatus"); if (el) el.textContent = text; }
function showCallView(peerUid, peerName, kind, stateText) {
  const peer = usersCache[peerUid] || null;
  $("callAvatar").textContent = (peerName || "?").slice(0, 1).toUpperCase();
  $("callName").textContent = peerName || "";
  $("callView").style.display = "flex";
  $("localVideo").style.display = kind === "video" ? "block" : "none";
  $("remoteVideo").style.display = kind === "video" ? "block" : "none";
  $("camToggleBtn").style.display = kind === "video" ? "inline-flex" : "none";
  $("speakerBtn").style.display = window.AndroidAudio ? "inline-flex" : "none";
  setCallStatus(stateText || "");
}
function hideCallView() {
  $("callView").style.display = "none";
  const rv = $("remoteVideo"), lv = $("localVideo");
  if (rv) rv.srcObject = null;
  if (lv) lv.srcObject = null;
}
async function getCallMedia(kind) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
  try {
    return await navigator.mediaDevices.getUserMedia(
      kind === "video" ? { audio: true, video: { width: { ideal: 640 }, height: { ideal: 480 } } } : { audio: true });
  } catch (e) { return null; }
}
function makePeerConnection(callState, role, onRemoteStream) {
  if (typeof RTCPeerConnection === "undefined") return null;
  const pc = new RTCPeerConnection(ICE_SERVERS);
  const field = role === "caller" ? "callerCandidates" : "calleeCandidates";
  pc.onicecandidate = (e) => {
    if (!e.candidate) return;
    const json = e.candidate.toJSON();
    // Candidates that arrive before the wa_calls doc exists are
    // buffered and flushed once it does — nothing is lost.
    if (callState.id) {
      try {
        db.doc("wa_calls/" + callState.id).update({
          [field]: firebase.firestore.FieldValue.arrayUnion(json)
        });
      } catch (err) {}
    } else {
      callState.pendingCandidates.push(json);
    }
  };
  pc.ontrack = (e) => {
    if (e.streams && e.streams[0]) onRemoteStream(e.streams[0]);
  };
  return pc;
}
function flushRemoteCandidates(pc, callDoc, role) {
  const list = role === "caller" ? (callDoc.calleeCandidates || []) : (callDoc.callerCandidates || []);
  list.forEach((c) => {
    try { pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
  });
}
async function startCall(kind) {
  const chat = currentChat();
  if (!chat || chat.isGroup || !currentUser) return;
  const peerUid = (chat.members || []).filter((u) => u !== currentUser.uid)[0];
  if (!peerUid) return;
  if (currentCall || incomingCall) { toast(t("alreadyInCall")); return; }
  if (typeof RTCPeerConnection === "undefined") { toast(t("noCameraSupport")); return; }
  const peerName = chatTitle(chat, currentUser.uid, usersCache);
  const stream = await getCallMedia(kind);
  if (!stream) { toast(t("callStartFail")); return; }
  const callState = { id: null, pendingCandidates: [] };
  const pc = makePeerConnection(callState, "caller", (s) => { $("remoteVideo").srcObject = s; });
  if (!pc) { toast(t("callStartFail")); return; }
  stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
  $("localVideo").srcObject = stream;
  let offer;
  try { offer = await pc.createOffer(); await pc.setLocalDescription(offer); }
  catch (e) { toast(t("callStartFail")); return; }
  const doc = buildCallDoc(currentUser.uid, (userDoc && userDoc.name) || "",
    peerUid, peerName, kind, offer, Date.now());
  if (!doc) { toast(t("callStartFail")); return; }
  let ref;
  try { ref = await db.collection("wa_calls").add(doc); }
  catch (e) { toast(t("callStartFail")); return; }
  const callId = ref.id;
  callState.id = callId;
  // Flush any candidates gathered before the doc existed.
  if (callState.pendingCandidates.length) {
    db.doc("wa_calls/" + callId).update({
      callerCandidates: firebase.firestore.FieldValue.arrayUnion.apply(null, callState.pendingCandidates)
    }).catch(() => {});
    callState.pendingCandidates = [];
  }
  const added = new Set();
  const unsub = db.doc("wa_calls/" + callId).onSnapshot((snap) => {
    const d = snap.data();
    if (!d) { endCallLocal(); return; }
    (d.calleeCandidates || []).forEach((c) => {
      const key = JSON.stringify(c);
      if (added.has(key)) return;
      added.add(key);
      try { pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
    });
    if (d.answer && !pc.remoteDescription) {
      try {
        pc.setRemoteDescription(new RTCSessionDescription(d.answer));
        setCallStatus(t("connected"));
        stopRingback();
        startCallTimer();
      } catch (e) { toast(t("callConnectFail")); }
    }
    if (d.state === "declined") { toast(t("declined")); endCallLocal(); }
    else if (d.state === "ended" || d.state === "missed") { endCallLocal(); }
  }, () => {});
  currentCall = {
    id: callId, pc: pc, stream: stream, kind: kind,
    peerUid: peerUid, peerName: peerName, role: "caller", unsub: unsub,
    noAnswerTimer: setTimeout(() => {
      db.doc("wa_calls/" + callId).update({ state: "missed", endedAt: Date.now() }).catch(() => {});
      toast(t("noAnswer"));
      endCallLocal();
    }, CALL_NO_ANSWER_MS),
    timer: null, startedAt: 0
  };
  showCallView(peerUid, peerName, kind, t("calling"));
  startRingback();
}
function startCallTimer() {
  if (!currentCall) return;
  currentCall.startedAt = Date.now();
  if (currentCall.timer) clearInterval(currentCall.timer);
  currentCall.timer = setInterval(() => {
    if (!currentCall) return;
    const s = Math.floor((Date.now() - currentCall.startedAt) / 1000);
    setCallStatus(t("connected") + " " + String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"));
  }, 1000);
}
function endCallLocal() {
  stopRinging(); stopRingback();
  if (currentCall) {
    if (currentCall.noAnswerTimer) clearTimeout(currentCall.noAnswerTimer);
    if (currentCall.timer) clearInterval(currentCall.timer);
    if (currentCall.unsub) currentCall.unsub();
    try { currentCall.pc.close(); } catch (e) {}
    if (currentCall.stream) currentCall.stream.getTracks().forEach((tr) => { try { tr.stop(); } catch (e) {} });
    currentCall = null;
  }
  hideCallView();
  try {
    const am = window.AndroidAudio;
    if (am && typeof am.setSpeakerphoneOn === "function") am.setSpeakerphoneOn(false);
  } catch (e) {}
}
async function endCall() {
  if (!currentCall) return;
  const id = currentCall.id;
  const wasAnswered = !!currentCall.startedAt;
  try {
    await db.doc("wa_calls/" + id).update({ state: wasAnswered ? "ended" : "missed", endedAt: Date.now() });
  } catch (e) {}
  endCallLocal();
}
function isKnownCaller(callerId) {
  if (!callerId || !currentUser) return false;
  if ((chatsCache || []).some((c) => !c.isGroup && (c.members || []).indexOf(callerId) !== -1)) return true;
  const peer = usersCache[callerId];
  if (peer && peer.phone && deviceContacts) {
    return deviceContacts.some((c) => (c.phones || []).some((p) => normalizePhone(p, "+91") === peer.phone));
  }
  return false;
}
function subscribeIncomingCalls() {
  if (incomingUnsub) incomingUnsub();
  if (!currentUser) return;
  const q = db.collection("wa_calls")
    .where("calleeId", "==", currentUser.uid)
    .where("state", "==", "ringing").limit(5);
  incomingUnsub = q.onSnapshot((snap) => {
    snap.docChanges().forEach((ch) => {
      if (ch.type !== "added") return;
      const d = Object.assign({ id: ch.doc.id }, ch.doc.data());
      if (Date.now() - (d.createdAt || 0) > 60000) return; // stale ring
      if (currentCall || incomingCall) {
        db.doc("wa_calls/" + d.id).update({ state: "missed", endedAt: Date.now() }).catch(() => {});
        return;
      }
      // Silence unknown callers: a caller with no 1:1 chat history
      // and not in my device contacts goes straight to missed,
      // without ringing or showing the incoming screen.
      if ((appSettings || DEFAULT_SETTINGS).silenceUnknownCallers === true && !isKnownCaller(d.callerId)) {
        db.doc("wa_calls/" + d.id).update({ state: "missed", endedAt: Date.now() }).catch(() => {});
        return;
      }
      incomingCall = d;
      const name = d.callerName || "";
      $("incomingAvatar").textContent = (name || "?").slice(0, 1).toUpperCase();
      $("incomingCallText").textContent = (d.kind === "video" ? t("incomingVideo") : t("incomingVoice")) + ": " + name;
      $("incomingCallModal").style.display = "flex";
      startRinging();
    });
  }, () => {});
}
async function acceptCall() {
  const d = incomingCall;
  if (!d) return;
  incomingCall = null;
  $("incomingCallModal").style.display = "none";
  stopRinging();
  if (typeof RTCPeerConnection === "undefined") { toast(t("noCameraSupport")); return; }
  const stream = await getCallMedia(d.kind);
  if (!stream) {
    db.doc("wa_calls/" + d.id).update({ state: "declined", endedAt: Date.now() }).catch(() => {});
    toast(t("callStartFail"));
    return;
  }
  const pc = makePeerConnection({ id: d.id, pendingCandidates: [] }, "callee", (s) => { $("remoteVideo").srcObject = s; });
  if (!pc) { toast(t("callStartFail")); return; }
  stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
  $("localVideo").srcObject = stream;
  try {
    await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
    flushRemoteCandidates(pc, d, "callee");
  } catch (e) { toast(t("callConnectFail")); return; }
  let answer;
  try { answer = await pc.createAnswer(); await pc.setLocalDescription(answer); }
  catch (e) { toast(t("callStartFail")); return; }
  try {
    await db.doc("wa_calls/" + d.id).update({
      answer: { type: answer.type, sdp: answer.sdp }, state: "answered"
    });
  } catch (e) { toast(t("callStartFail")); return; }
  const added = new Set();
  const unsub = db.doc("wa_calls/" + d.id).onSnapshot((snap) => {
    const dd = snap.data();
    if (!dd) { endCallLocal(); return; }
    (dd.callerCandidates || []).forEach((c) => {
      const key = JSON.stringify(c);
      if (added.has(key)) return;
      added.add(key);
      try { pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
    });
    if (dd.state === "ended" || dd.state === "missed") endCallLocal();
  }, () => {});
  currentCall = {
    id: d.id, pc: pc, stream: stream, kind: d.kind,
    peerUid: d.callerId, peerName: d.callerName, role: "callee", unsub: unsub,
    noAnswerTimer: null, timer: null, startedAt: 0
  };
  showCallView(d.callerId, d.callerName, d.kind, t("connected"));
  startCallTimer();
}
function declineCall() {
  const d = incomingCall;
  incomingCall = null;
  $("incomingCallModal").style.display = "none";
  stopRinging();
  if (d) db.doc("wa_calls/" + d.id).update({ state: "declined", endedAt: Date.now() }).catch(() => {});
}
function subscribeCallsHistory() {
  if (callsHistoryUnsub) callsHistoryUnsub();
  if (!currentUser) return;
  const q = db.collection("wa_calls").where("callerId", "==", currentUser.uid).limit(50);
  callsHistoryUnsub = q.onSnapshot((snap) => {
    const mine = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    const q2 = db.collection("wa_calls").where("calleeId", "==", currentUser.uid).limit(50);
    q2.get().then((snap2) => {
      const all = mine.concat(snap2.docs.map((d) => Object.assign({ id: d.id }, d.data())));
      callsCache = all.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 50);
      renderCalls(callsCache);
    }).catch(() => { callsCache = mine; renderCalls(callsCache); });
  }, () => {});
}
function unsubscribeCalls() {
  if (incomingUnsub) { incomingUnsub(); incomingUnsub = null; }
  if (callsHistoryUnsub) { callsHistoryUnsub(); callsHistoryUnsub = null; }
  if (currentCall) endCallLocal();
  incomingCall = null;
  const m = $("incomingCallModal");
  if (m) m.style.display = "none";
}
$("voiceCallBtn").onclick = () => startCall("voice");
$("videoCallBtn").onclick = () => startCall("video");
$("acceptCallBtn").onclick = acceptCall;
$("declineCallBtn").onclick = declineCall;
$("endCallBtn").onclick = endCall;
$("micToggleBtn").onclick = () => {
  if (!currentCall || !currentCall.stream) return;
  const tr = currentCall.stream.getAudioTracks()[0];
  if (!tr) return;
  tr.enabled = !tr.enabled;
  $("micToggleBtn").textContent = tr.enabled ? "🎤" : "🔇";
};
$("camToggleBtn").onclick = () => {
  if (!currentCall || !currentCall.stream) return;
  const tr = currentCall.stream.getVideoTracks()[0];
  if (!tr) return;
  tr.enabled = !tr.enabled;
  $("camToggleBtn").textContent = tr.enabled ? "📹" : "🚫";
};
let speakerOn = false;
$("speakerBtn").onclick = () => {
  speakerOn = !speakerOn;
  $("speakerBtn").textContent = speakerOn ? "🔊" : "🔈";
  try {
    const am = window.AndroidAudio;
    if (am && typeof am.setSpeakerphoneOn === "function") am.setSpeakerphoneOn(speakerOn);
  } catch (e) {}
};

// ---- New chat / group ------------------------------------------------------------
$("newChatFab").onclick = () => {
  groupMode = false; groupPick = new Set();
  $("groupNameRow").style.display = "none";
  $("groupHint").style.display = "none";
  if ($("addNumberResult")) $("addNumberResult").textContent = "";
  loadDeviceContacts(); // device contacts first; falls back to the users list
  renderContacts();
  showView("newChatView");
};
$("addNumberBtn").onclick = addByNumber;
$("addNumberInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); addByNumber(); }
});
$("newChatBackBtn").onclick = () => showView("mainView");
$("newGroupBtn").onclick = () => {
  groupMode = true; groupPick = new Set();
  $("groupNameRow").style.display = "block";
  $("groupHint").style.display = "block";
  renderContacts();
};
$("createGroupBtn").onclick = createGroup;

// ---- Chat screen -------------------------------------------------------------------
$("chatBackBtn").onclick = () => { closeChat(); showView("mainView"); renderChatList(); };
$("chatInfoBtn").onclick = () => { renderChatInfo(); showView("chatInfoView"); };

// ---- Chat features wiring (v1.3): search, menus, sheets, stickers, polls --
function hideAllSheets() {
  ["menuSheet", "attachSheet", "emojiPanel", "stickerPanel", "msgActionSheet",
   "chatMenuSheet", "chatListSheet", "disappearingSheet", "wallpaperSheet",
   "toneSheet"].forEach((id) => { const el = $(id); if (el) el.style.display = "none"; });
}
document.querySelectorAll(".sheet-close").forEach((b) => {
  b.onclick = hideAllSheets;
});
// -- In-chat search --
function showChatSearch() {
  hideAllSheets();
  $("chatSearchBar").style.display = "flex";
  $("chatSearchInput").focus();
  runChatSearch();
}
function hideChatSearch() {
  const bar = $("chatSearchBar");
  if (bar) bar.style.display = "none";
  chatSearch = { query: "", matches: [], idx: -1 };
  document.querySelectorAll(".msg-highlight").forEach((el) => el.classList.remove("msg-highlight"));
}
function runChatSearch() {
  const q = $("chatSearchInput").value;
  chatSearch.query = q;
  chatSearch.matches = searchMessagesInChat(visibleMessages(), q);
  chatSearch.idx = chatSearch.matches.length ? 0 : -1;
  updateChatSearchCount();
  if (chatSearch.idx !== -1) scrollToMessage(chatSearch.matches[0]);
}
function updateChatSearchCount() {
  const n = chatSearch.matches.length;
  $("chatSearchCount").textContent = n ? (chatSearch.idx + 1) + "/" + n : (chatSearch.query ? t("noResults") : "");
}
function chatSearchJump(dir) {
  if (!chatSearch.matches.length) return;
  chatSearch.idx = (chatSearch.idx + dir + chatSearch.matches.length) % chatSearch.matches.length;
  updateChatSearchCount();
  scrollToMessage(chatSearch.matches[chatSearch.idx]);
}
$("chatSearchBtn").onclick = showChatSearch;
$("chatSearchClose").onclick = hideChatSearch;
$("chatSearchInput").addEventListener("input", runChatSearch);
$("chatSearchPrev").onclick = () => chatSearchJump(-1);
$("chatSearchNext").onclick = () => chatSearchJump(1);
// -- Chat header menu (⋮) --
function updateChatMenuLabels() {
  const chat = currentChat();
  if (!chat) return;
  $("chatMenuMuteBtn").textContent = isMuted(chat.id) ? t("unmute") : t("mute");
  $("chatMenuPinBtn").textContent = isPinnedChat(chat.id) ? t("unpinChat") : t("pinChat");
  $("chatMenuArchiveBtn").textContent = isArchived(chat.id) ? t("unarchiveChat") : t("archiveChat");
  $("chatMenuLockBtn").textContent = isLockedChat(chat.id) ? t("unlockChat") : t("lockChat");
  const peer = peerUidOf(chat, currentUser.uid);
  $("chatMenuBlockBtn").style.display = peer ? "block" : "none";
  if (peer) $("chatMenuBlockBtn").textContent = isBlocked(peer) ? t("unblock") : t("block");
}
$("chatMenuBtn").onclick = () => {
  updateChatMenuLabels();
  const s = $("chatMenuSheet");
  s.style.display = s.style.display === "none" ? "block" : "none";
};
$("chatMenuMuteBtn").onclick = () => { hideAllSheets(); toggleMute(currentChat().id); };
$("chatMenuPinBtn").onclick = () => { hideAllSheets(); togglePinChat(currentChat().id); };
$("chatMenuArchiveBtn").onclick = () => {
  hideAllSheets(); toggleArchive(currentChat().id);
  closeChat(); showView("mainView"); renderChatList();
};
$("chatMenuLockBtn").onclick = () => { hideAllSheets(); toggleLockChat(currentChat().id); };
$("chatMenuWallpaperBtn").onclick = () => { hideAllSheets(); $("wallpaperSheet").style.display = "block"; };
$("chatMenuToneBtn").onclick = () => { hideAllSheets(); $("toneSheet").style.display = "block"; };
$("chatMenuDisappearingBtn").onclick = () => { hideAllSheets(); $("disappearingSheet").style.display = "block"; };
$("chatMenuBlockBtn").onclick = () => {
  hideAllSheets();
  const chat = currentChat();
  const peer = chat ? peerUidOf(chat, currentUser.uid) : null;
  if (!peer) return;
  if (isBlocked(peer)) unblockUser(peer); else blockUser(peer);
  updateChatMenuLabels();
};
$("chatMenuSearchBtn").onclick = showChatSearch;
$("chatMenuExportBtn").onclick = () => { hideAllSheets(); exportChat(); };
$("chatMenuInfoBtn").onclick = () => { hideAllSheets(); renderChatInfo(); showView("chatInfoView"); };
// -- Chat list long-press sheet --
function updateChatListSheetLabels() {
  if (!listActionChatId) return;
  $("chatListMuteBtn").textContent = isMuted(listActionChatId) ? t("unmute") : t("mute");
  $("chatListPinBtn").textContent = isPinnedChat(listActionChatId) ? t("unpinChat") : t("pinChat");
  $("chatListArchiveBtn").textContent = isArchived(listActionChatId) ? t("unarchiveChat") : t("archiveChat");
  $("chatListLockBtn").textContent = isLockedChat(listActionChatId) ? t("unlockChat") : t("lockChat");
}
$("chatListMuteBtn").onclick = () => { hideAllSheets(); toggleMute(listActionChatId); };
$("chatListPinBtn").onclick = () => { hideAllSheets(); togglePinChat(listActionChatId); };
$("chatListArchiveBtn").onclick = () => { hideAllSheets(); toggleArchive(listActionChatId); };
$("chatListLockBtn").onclick = () => { hideAllSheets(); toggleLockChat(listActionChatId); };
// -- Message action sheet (long-press a bubble) --
bindLongPress($("msgList"), ".msg", (row) => openMessageMenu(row.getAttribute("data-mid")));
document.querySelectorAll("#msgReactRow .react-btn").forEach((b) => {
  b.onclick = () => { toggleReaction(actionMsgId, b.getAttribute("data-emoji")); hideMessageMenu(); };
});
$("msgReplyBtn").onclick = () => {
  const m = messagesCache.filter((x) => x.id === actionMsgId)[0];
  hideMessageMenu();
  if (m) setReplyContext(m);
};
$("msgForwardBtn").onclick = () => { hideMessageMenu(); openForwardPicker(actionMsgId); };
$("msgStarBtn").onclick = () => { toggleStar(actionMsgId); hideMessageMenu(); };
$("msgPinBtn").onclick = () => { togglePinMessage(actionMsgId); hideMessageMenu(); };
$("msgEditBtn").onclick = () => { hideMessageMenu(); startEditMessage(actionMsgId); };
$("msgDeleteAllBtn").onclick = () => { deleteForEveryone(actionMsgId); hideMessageMenu(); };
$("msgDeleteMeBtn").onclick = () => { deleteForMe(actionMsgId); hideMessageMenu(); };
$("replyCancelBtn").onclick = clearReplyContext;
$("editSaveBtn").onclick = saveEditMessage;
$("editCancelBtn").onclick = () => { editMsgId = null; $("editBar").style.display = "none"; };
// -- Attach extras: document / poll / location / contact / view-once --
$("attachDocBtn").onclick = () => { $("attachSheet").style.display = "none"; $("docMsgInput").click(); };
$("attachPollBtn").onclick = () => { $("attachSheet").style.display = "none"; showView("pollView"); };
$("attachLocationBtn").onclick = () => { $("attachSheet").style.display = "none"; shareLocation(); };
$("attachContactBtn").onclick = () => {
  $("attachSheet").style.display = "none";
  renderContactShareList();
  showView("contactShareView");
};
$("attachViewOncePhotoBtn").onclick = () => {
  pendingViewOnce = true;
  $("attachSheet").style.display = "none";
  $("photoMsgInput").click();
};
$("attachViewOnceVideoBtn").onclick = () => {
  pendingViewOnce = true;
  $("attachSheet").style.display = "none";
  $("videoMsgInput").click();
};
$("docMsgInput").onchange = async () => {
  const file = $("docMsgInput").files && $("docMsgInput").files[0];
  $("docMsgInput").value = "";
  if (!file || !currentChat()) return;
  if (file.size > 20 * 1024 * 1024) { toast(t("docTooBig")); return; }
  toast(t("sent"));
  // Documents go through Cloudinary's raw endpoint; the preset may
  // restrict this on the free plan, so the result is checked honestly.
  const url = await uploadToCloudinary(file, "raw");
  if (url) await sendMessage({ text: "", type: "document", mediaUrl: url, fileName: file.name, fileSize: file.size });
};
window.__hmLocation = (lat, lng) => {
  if (typeof lat !== "number" || typeof lng !== "number") { toast(t("locationFailed")); return; }
  sendMessage({ text: "", type: "location", lat: lat, lng: lng });
  toast(t("locationSent"));
};
window.__hmLocationError = () => { toast(t("locationFailed")); };
async function shareLocation() {
  const bridge = window.AndroidLocation;
  if (bridge && typeof bridge.getLocation === "function") {
    try { bridge.getLocation(); return; } catch (e) {}
  }
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (p) => window.__hmLocation(p.coords.latitude, p.coords.longitude),
      () => toast(t("locationFailed")),
      { timeout: 15000 });
  } else {
    toast(t("locationFailed"));
  }
}
function renderContactShareList() {
  const list = $("contactShareList");
  if (!list) return;
  const rows = (deviceContacts || []).slice(0, 200);
  if (!rows.length) {
    list.innerHTML = '<div class="empty">' + esc(t("noContacts")) + "</div>";
    return;
  }
  list.innerHTML = rows.map((c, i) => '<div class="contact-row" data-contact-share="' + i + '">'
    + avatarHtml({ photo: null, initials: (c.name || "?").slice(0, 1).toUpperCase() }, "")
    + '<div class="status-text"><div class="status-name">' + esc(c.name || "")
    + '</div><div class="status-sub">' + esc((c.phones || [])[0] || "") + "</div></div></div>").join("");
  list.querySelectorAll("[data-contact-share]").forEach((row) => {
    row.onclick = async () => {
      const c = rows[parseInt(row.getAttribute("data-contact-share"), 10)];
      if (!c) return;
      await sendMessage({
        text: "", type: "contact",
        contactName: c.name || "", contactPhone: (c.phones || [])[0] || ""
      });
      toast(t("contactSent"));
      showView("chatView");
    };
  });
}
// -- Sticker / GIF picker --
function renderStickerPanel() {
  const tabs = $("stickerTabs"), grid = $("stickerGrid");
  if (!tabs || !grid) return;
  tabs.innerHTML = STICKER_PACKS.map((p) => '<button class="sticker-tab' + (p.id === currentStickerPack ? " active" : "") + '" data-pack="' + p.id + '">' + esc(p.name) + "</button>").join("")
    + '<button class="sticker-tab' + (currentStickerPack === "__gif" ? " active" : "") + '" data-pack="__gif">GIF</button>';
  tabs.querySelectorAll(".sticker-tab").forEach((b) => {
    b.onclick = () => { currentStickerPack = b.getAttribute("data-pack"); renderStickerPanel(); };
  });
  if (currentStickerPack === "__gif") {
    grid.innerHTML = GIF_STICKERS.map((g) => '<img class="sticker-img" src="' + esc(gifPath(g)) + '" data-gif="' + esc(g) + '" alt="GIF">').join("");
    grid.querySelectorAll("[data-gif]").forEach((img) => {
      img.onclick = async () => {
        $("stickerPanel").style.display = "none";
        await sendMessage({ text: "", type: "gif", mediaUrl: gifPath(img.getAttribute("data-gif")) });
      };
    });
    return;
  }
  const pack = STICKER_PACKS.filter((p) => p.id === currentStickerPack)[0] || STICKER_PACKS[0];
  grid.innerHTML = pack.stickers.map((s) => '<img class="sticker-img" src="' + esc(stickerPath(pack.id, s)) + '" data-pack="' + pack.id + '" data-sticker="' + esc(s) + '" alt="sticker">').join("");
  grid.querySelectorAll("[data-sticker]").forEach((img) => {
    img.onclick = async () => {
      $("stickerPanel").style.display = "none";
      await sendMessage({ text: "", type: "sticker", stickerPack: img.getAttribute("data-pack"), stickerName: img.getAttribute("data-sticker") });
    };
  });
}
$("stickerBtn").onclick = () => {
  const p = $("stickerPanel");
  if (p.style.display === "none") { renderStickerPanel(); p.style.display = "block"; }
  else p.style.display = "none";
};
// -- Poll composer --
$("pollBackBtn").onclick = () => showView("chatView");
$("pollCreateBtn").onclick = async () => {
  const question = $("pollQuestionInput").value.trim();
  const options = Array.from(document.querySelectorAll(".poll-option-input"))
    .map((i) => i.value.trim()).filter((v) => v.length);
  if (!question || options.length < 2) { toast(t("pollNeed")); return; }
  await sendMessage({
    text: "", type: "poll", pollQuestion: question,
    pollOptions: options.map((o) => ({ text: o, votes: [] }))
  });
  $("pollQuestionInput").value = "";
  document.querySelectorAll(".poll-option-input").forEach((i) => { i.value = ""; });
  toast(t("pollCreated"));
  showView("chatView");
};
// -- Disappearing / wallpaper / tone sheets --
document.querySelectorAll("#disappearingSheet [data-timer]").forEach((b) => {
  b.onclick = async () => {
    const chat = currentChat();
    hideAllSheets();
    if (!chat) return;
    const timer = parseInt(b.getAttribute("data-timer"), 10);
    try { await db.doc("wa_chats/" + chat.id).update({ disappearingTimer: timer }); } catch (e) {}
    chat.disappearingTimer = timer;
    toast(t("disappearingSet"));
    renderMessages();
  };
});
document.querySelectorAll("#wallpaperSheet [data-wallpaper]").forEach((b) => {
  b.onclick = () => {
    const chat = currentChat();
    hideAllSheets();
    if (!chat) return;
    setChatWallpaper(chat.id, b.getAttribute("data-wallpaper"));
    applyChatWallpaper();
  };
});
document.querySelectorAll("#toneSheet [data-tone]").forEach((b) => {
  b.onclick = () => {
    const chat = currentChat();
    hideAllSheets();
    if (!chat) return;
    setChatTone(chat.id, b.getAttribute("data-tone"));
    playDing(chatToneFor(chat.id));
  };
});

// ---- Chat info (group admin controls + pinned messages) -------------------
function renderChatInfo() {
  const chat = currentChat();
  if (!chat) return;
  const me = currentUser.uid;
  const av = chatAvatar(chat, me, usersCache);
  $("chatInfoAvatar").textContent = av.initials;
  if (av.photo) $("chatInfoAvatar").innerHTML = '<img src="' + esc(av.photo) + '" alt="">';
  $("chatInfoName").textContent = chatTitle(chat, me, usersCache);
  $("chatInfoSub").textContent = chat.isGroup
    ? (chat.members || []).length + " " + t("members")
    : onlineLabel(usersCache[peerUidOf(chat, me)] || null);
  const isAdmin = isGroupAdmin(chat, me);
  $("chatInfoGroupFields").style.display = chat.isGroup ? "block" : "none";
  $("chatInfoMembersSection").style.display = chat.isGroup ? "block" : "none";
  if (chat.isGroup) {
    $("groupDescInput").value = chat.description || "";
    $("groupDescInput").disabled = !isAdmin;
    $("groupDescSaveBtn").style.display = isAdmin ? "inline-block" : "none";
    $("adminOnlySendToggle").checked = !!chat.adminOnlySend;
    $("adminOnlySendToggle").disabled = !isAdmin;
    $("addMembersBtn").style.display = isAdmin ? "inline-block" : "none";
    $("chatInfoMembers").innerHTML = (chat.members || []).map((uid) => {
      const u = usersCache[uid] || { name: uid };
      const admin = isGroupAdmin(chat, uid);
      let btns = "";
      if (isAdmin && uid !== me) {
        btns = '<button class="btn-small chat-info-make-admin" data-uid="' + esc(uid) + '">'
          + esc(admin ? t("removeAdmin") : t("makeAdmin")) + '</button> '
          + '<button class="btn-small chat-info-remove-member" data-uid="' + esc(uid) + '">'
          + esc(t("removeMember")) + "</button>";
      }
      return '<div class="contact-row">'
        + avatarHtml({ photo: u.photo || null, initials: (u.name || "?").slice(0, 1).toUpperCase() }, "")
        + '<div class="status-text"><div class="status-name">' + esc(u.name || "")
        + (admin ? ' <span class="admin-badge">' + esc(t("adminBadge")) + "</span>" : "")
        + '</div><div class="status-sub">' + esc(u.phone || u.email || "") + "</div></div>" + btns + "</div>";
    }).join("");
    $("chatInfoMembers").querySelectorAll(".chat-info-make-admin").forEach((b) => {
      b.onclick = () => toggleGroupAdmin(b.getAttribute("data-uid"));
    });
    $("chatInfoMembers").querySelectorAll(".chat-info-remove-member").forEach((b) => {
      b.onclick = () => removeGroupMember(b.getAttribute("data-uid"));
    });
  }
  const pinned = (chat.pinnedMessages || []).slice();
  $("pinnedList").innerHTML = pinned.length
    ? pinned.map((mid) => {
        const m = messagesCache.filter((x) => x.id === mid)[0];
        const text = m ? (m.text || replySnippet({ type: m.type })) : mid;
        return '<div class="star-row" data-pinned-mid="' + esc(mid) + '">'
          + '<div class="status-text"><div class="status-name">📌</div>'
          + '<div class="status-sub">' + esc(text) + "</div></div></div>";
      }).join("")
    : '<div class="empty">' + esc(t("noPinned")) + "</div>";
  $("pinnedList").querySelectorAll("[data-pinned-mid]").forEach((row) => {
    row.onclick = () => { showView("chatView"); setTimeout(() => scrollToMessage(row.getAttribute("data-pinned-mid")), 100); };
  });
}
$("chatInfoBackBtn").onclick = () => showView("chatView");
$("groupDescSaveBtn").onclick = async () => {
  const chat = currentChat();
  if (!chat || !isGroupAdmin(chat, currentUser.uid)) { toast(t("groupAdminOnly")); return; }
  try {
    await db.doc("wa_chats/" + chat.id).update({ description: $("groupDescInput").value.trim() });
    chat.description = $("groupDescInput").value.trim();
    toast(t("saved"));
  } catch (e) {}
};
$("adminOnlySendToggle").onchange = async () => {
  const chat = currentChat();
  if (!chat || !isGroupAdmin(chat, currentUser.uid)) { toast(t("groupAdminOnly")); return; }
  try {
    await db.doc("wa_chats/" + chat.id).update({ adminOnlySend: $("adminOnlySendToggle").checked });
    chat.adminOnlySend = $("adminOnlySendToggle").checked;
  } catch (e) {}
};
$("addMembersBtn").onclick = () => { showView("newChatView"); groupMode = true; groupPick = new Set(); $("groupNameRow").style.display = "none"; $("groupHint").style.display = "none"; renderContacts(); };
async function toggleGroupAdmin(uid) {
  const chat = currentChat();
  if (!chat || !isGroupAdmin(chat, currentUser.uid)) { toast(t("groupAdminOnly")); return; }
  const admins = (chat.admins || []).slice();
  const i = admins.indexOf(uid);
  if (i !== -1) admins.splice(i, 1); else admins.push(uid);
  try { await db.doc("wa_chats/" + chat.id).update({ admins: admins }); } catch (e) {}
  chat.admins = admins;
  renderChatInfo();
}
async function removeGroupMember(uid) {
  const chat = currentChat();
  if (!chat || !isGroupAdmin(chat, currentUser.uid)) { toast(t("groupAdminOnly")); return; }
  const members = (chat.members || []).filter((u) => u !== uid);
  try { await db.doc("wa_chats/" + chat.id).update({ members: members }); } catch (e) {}
  chat.members = members;
  renderChatInfo();
}
// ---- Broadcast lists ---------------------------------------------------------
let broadcastPick = new Set();
function renderBroadcastView() {
  const list = $("broadcastPickList");
  if (!list || !currentUser) return;
  const me = currentUser.uid;
  const others = Object.values(usersCache).filter((u) => u.uid !== me);
  list.innerHTML = others.length
    ? others.map((u) => '<div class="contact-row" data-bcast-uid="' + esc(u.uid) + '">'
        + avatarHtml({ photo: u.photo || null, initials: (u.name || "?").slice(0, 1).toUpperCase() }, "")
        + '<div class="status-text"><div class="status-name">' + esc(u.name || "") + "</div></div>"
        + '<span class="pick-check">' + (broadcastPick.has(u.uid) ? "✓" : "") + "</span></div>").join("")
    : '<div class="empty">' + esc(t("noContacts")) + "</div>";
  list.querySelectorAll("[data-bcast-uid]").forEach((row) => {
    row.onclick = () => {
      const uid = row.getAttribute("data-bcast-uid");
      if (broadcastPick.has(uid)) broadcastPick.delete(uid); else broadcastPick.add(uid);
      renderBroadcastView();
    };
  });
  const saved = userList("broadcasts");
  $("broadcastLists").innerHTML = saved.length
    ? saved.map((b) => '<div class="contact-row"><div class="status-text"><div class="status-name">📣 '
        + esc(b.name || "") + '</div><div class="status-sub">' + (b.members || []).length + " " + esc(t("members")) + "</div></div></div>").join("")
    : "";
}
$("newBroadcastBtn").onclick = () => {
  broadcastPick = new Set();
  renderBroadcastView();
  showView("broadcastView");
};
$("broadcastBackBtn").onclick = () => showView("mainView");
$("broadcastSendBtn").onclick = async () => {
  const name = $("broadcastNameInput").value.trim();
  const text = $("broadcastMsgInput").value.trim();
  if (!name || !text || !broadcastPick.size) { toast(t("broadcastNeed")); return; }
  const members = Array.from(broadcastPick);
  const lists = userList("broadcasts").slice();
  lists.push({ id: "b" + Date.now(), name: name, members: members });
  await saveAccountSetting({ broadcasts: lists });
  for (const uid of members) {
    const chatId = await getOrCreateDM(uid);
    if (!chatId) continue;
    const chat = chatsCache.filter((c) => c.id === chatId)[0];
    if (chat) await postMessageToChat(chat, { text: text, type: "text" });
  }
  $("broadcastNameInput").value = "";
  $("broadcastMsgInput").value = "";
  toast(t("broadcastSent"));
  showView("mainView");
};
// ---- Export chat / chat backup (local files, no Google Drive) ---------------
function exportText(chat) {
  const lines = (messagesCache || []).map((m) => {
    const when = fmtDate(m.createdAt || 0) + " " + fmtClock(m.createdAt || 0);
    const who = m.senderName || "";
    if (m.deleted) return "[" + when + "] " + who + ": " + t("deletedMsg");
    const body = m.type === "text" ? (m.text || "")
      : "[" + messagePreview(m) + "]";
    return "[" + when + "] " + who + ": " + body;
  });
  return "Hifjur Messenger — " + chatTitle(chat, currentUser.uid, usersCache) + "\n\n" + lines.join("\n");
}
function downloadTextFile(name, content) {
  const bridge = window.AndroidFiles;
  if (bridge && typeof bridge.saveTextFile === "function") {
    try { bridge.saveTextFile(name, content); return true; } catch (e) {}
  }
  try {
    const a = document.createElement("a");
    a.href = "data:text/plain;charset=utf-8," + encodeURIComponent(content);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch (e) { return false; }
}
window.__hmFileSaved = (name) => { toast(t("exported") + " " + (name || "")); };
window.__hmFileError = () => { toast(t("exportFailed")); };
async function exportChat() {
  const chat = currentChat();
  if (!chat) return;
  const ok = downloadTextFile("hifjur-chat-" + chat.id + ".txt", exportText(chat));
  if (!ok) toast(t("exportFailed"));
}
async function backupChats() {
  if (!currentUser) return;
  const data = { app: "Hifjur Messenger", version: "1.3", exportedAt: Date.now(), chats: [] };
  for (const c of chatsCache) {
    try {
      const snap = await db.collection("wa_messages").where("chatId", "==", c.id).limit(200).get();
      data.chats.push({
        chatId: c.id, title: chatTitle(c, currentUser.uid, usersCache), isGroup: !!c.isGroup,
        messages: snap.docs.map((d) => d.data())
      });
    } catch (e) {}
  }
  const ok = downloadTextFile("hifjur-backup-" + Date.now() + ".json", JSON.stringify(data, null, 2));
  toast(ok ? t("backupDone") : t("backupFailed"));
}
// ---- Mute / pin / archive / lock / block -------------------------------------
async function toggleMute(chatId) {
  if (!chatId || !currentUser) return;
  let list = userList("mutedChats").slice();
  const i = list.indexOf(chatId);
  if (i !== -1) list.splice(i, 1); else list.push(chatId);
  await saveAccountSetting({ mutedChats: list });
  toast(i !== -1 ? t("chatUnmuted") : t("chatMuted"));
  renderChatList();
}
async function togglePinChat(chatId) {
  if (!chatId || !currentUser) return;
  let list = userList("pinnedChats").slice();
  const i = list.indexOf(chatId);
  if (i !== -1) { list.splice(i, 1); toast(t("chatUnpinned")); }
  else {
    if (list.length >= 3) { toast(t("tooManyPins")); return; }
    list.push(chatId);
    toast(t("chatPinned"));
  }
  await saveAccountSetting({ pinnedChats: list });
  renderChatList();
}
async function toggleArchive(chatId) {
  if (!chatId || !currentUser) return;
  let list = userList("archivedChats").slice();
  const i = list.indexOf(chatId);
  if (i !== -1) { list.splice(i, 1); toast(t("chatUnarchived")); }
  else { list.push(chatId); toast(t("chatArchived")); }
  await saveAccountSetting({ archivedChats: list });
  renderChatList();
}
async function toggleLockChat(chatId) {
  if (!chatId || !currentUser) return;
  if (!localStorage.getItem("hm_chatlock_pin")) {
    toast(t("setChatLockPinFirst"));
    refreshSettingsProfile();
    showView("settingsView");
    return;
  }
  let list = userList("lockedChats").slice();
  const i = list.indexOf(chatId);
  if (i !== -1) { list.splice(i, 1); unlockedChats.delete(chatId); toast(t("chatUnlocked")); }
  else { list.push(chatId); toast(t("chatLocked")); }
  await saveAccountSetting({ lockedChats: list });
  renderChatList();
}
async function blockUser(uid) {
  if (!uid || !currentUser) return;
  const list = userList("blockedUids").slice();
  if (list.indexOf(uid) === -1) list.push(uid);
  await saveAccountSetting({ blockedUids: list });
  toast(t("userBlocked"));
  renderBlockedList();
  renderMessages();
}
async function unblockUser(uid) {
  if (!uid || !currentUser) return;
  const list = userList("blockedUids").filter((u) => u !== uid);
  await saveAccountSetting({ blockedUids: list });
  toast(t("userUnblocked"));
  renderBlockedList();
  renderMessages();
}
function renderBlockedList() {
  const list = $("blockedList");
  if (!list) return;
  const blocked = userList("blockedUids");
  if (!blocked.length) {
    list.innerHTML = '<div class="empty">' + esc(t("noBlocked")) + "</div>";
    return;
  }
  list.innerHTML = blocked.map((uid) => {
    const u = usersCache[uid] || { name: uid };
    return '<div class="contact-row">'
      + avatarHtml({ photo: u.photo || null, initials: (u.name || "?").slice(0, 1).toUpperCase() }, "")
      + '<div class="status-text"><div class="status-name">' + esc(u.name || "") + "</div></div>"
      + '<button class="btn-small blocked-unblock" data-uid="' + esc(uid) + '">' + esc(t("unblock")) + "</button></div>";
  }).join("");
  list.querySelectorAll(".blocked-unblock").forEach((b) => {
    b.onclick = () => unblockUser(b.getAttribute("data-uid"));
  });
}
// ---- Generic PIN overlay (two-step verification + chat lock) -----------------
// PINs are stored as hashes only (two-step: wa_users.twoStepPinHash;
// chat lock: device-local localStorage). The overlay is one screen
// with two modes: 'set' asks twice, 'check' asks once.
function openPinOverlay(mode, chatId) {
  pinMode = mode;
  pinUnlockChatId = chatId || null;
  const isSet = mode === "set-2sv" || mode === "set-chatlock";
  $("pinTitle").textContent = isSet ? t("setPin") : t("enterPin");
  $("pinHint").textContent = mode === "check-2sv" ? t("twoStepCheck")
    : (mode === "set-2sv" ? t("twoStep") : t("chatLockPin"));
  $("pinInput").value = "";
  $("pinConfirmInput").value = "";
  $("pinConfirmInput").style.display = isSet ? "block" : "none";
  $("pinError").textContent = "";
  $("pinOverlay").style.display = "flex";
  $("pinInput").focus();
}
$("pinCancelBtn").onclick = () => {
  $("pinOverlay").style.display = "none";
  pinMode = null;
  twoStepPending = null;
};
$("pinSubmitBtn").onclick = async () => {
  const pin = $("pinInput").value.trim();
  const err = $("pinError");
  if (!/^\d{4,6}$/.test(pin)) { err.textContent = t("pinTooShort"); return; }
  if (pinMode === "set-2sv" || pinMode === "set-chatlock") {
    const again = $("pinConfirmInput").value.trim();
    if (pin !== again) { err.textContent = t("pinMismatch"); return; }
    if (pinMode === "set-2sv") {
      const hash = await hashPin(pin);
      await saveAccountSetting({ twoStepPinHash: hash });
      toast(t("twoStepSet"));
    } else {
      try { localStorage.setItem("hm_chatlock_pin", await hashPin(pin)); } catch (e) {}
      toast(t("chatLockSet"));
    }
    $("pinOverlay").style.display = "none";
    pinMode = null;
    refreshSettingsProfile();
    return;
  }
  if (pinMode === "check-2sv") {
    const hash = await hashPin(pin);
    if (userDoc && userDoc.twoStepPinHash && hash === userDoc.twoStepPinHash) {
      try { localStorage.setItem("hm_2sv_" + currentUser.uid, "1"); } catch (e) {}
      $("pinOverlay").style.display = "none";
      pinMode = null;
      const next = twoStepPending;
      twoStepPending = null;
      if (next) next();
    } else {
      err.textContent = t("wrongPin");
    }
    return;
  }
  if (pinMode === "unlock-chat") {
    let stored = null;
    try { stored = localStorage.getItem("hm_chatlock_pin"); } catch (e) {}
    const hash = await hashPin(pin);
    if (stored && hash === stored) {
      $("pinOverlay").style.display = "none";
      pinMode = null;
      const chatId = pinUnlockChatId;
      pinUnlockChatId = null;
      if (chatId) {
        unlockedChats.add(chatId);
        chatContext = { chatId: chatId };
        const chat = currentChat();
        if (chat) {
          clearReplyContext(); editMsgId = null;
          const av = chatAvatar(chat, currentUser.uid, usersCache);
          if (av.photo) $("chatAvatar").innerHTML = '<img src="' + esc(av.photo) + '" alt="">';
          else $("chatAvatar").textContent = av.initials;
          $("chatName").textContent = chatTitle(chat, currentUser.uid, usersCache);
          const is1to1 = !chat.isGroup;
          $("voiceCallBtn").style.display = is1to1 ? "inline-flex" : "none";
          $("videoCallBtn").style.display = is1to1 ? "inline-flex" : "none";
          showView("chatView");
          updateSendBtn();
          updateChatMenuLabels();
          subscribeMessages(chatId);
          markChatRead(chatId);
        }
      }
    } else {
      err.textContent = t("wrongPin");
    }
  }
};
// ---- Avatars (built-in choices in Profile) ----------------------------------
function renderAvatarChoices() {
  const grid = $("avatarChoices");
  if (!grid) return;
  grid.innerHTML = AVATAR_CHOICES.map((a) => '<img class="avatar-choice" src="' + esc(avatarPath(a)) + '" data-avatar="' + esc(a) + '" alt="avatar">').join("");
  grid.querySelectorAll("[data-avatar]").forEach((img) => {
    img.onclick = async () => {
      if (!currentUser) return;
      const path = avatarPath(img.getAttribute("data-avatar"));
      await db.doc("wa_users/" + currentUser.uid).update({ photo: path });
      userDoc.photo = path;
      $ ("profileAvatar").innerHTML = '<img src="' + esc(path) + '" alt="">';
      toast(t("avatarSet"));
    };
  });
}
// ---- Status extras: voice status, reactions, privacy ------------------------
// Voice status: record up to 60s in the composer (same recorder as
// voice messages) and post it as a status of type 'voice'.
$("statusVoiceBtn").onclick = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((tr) => tr.stop());
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      const dur = Math.max(1, Math.round(blob.size / 16000));
      const file = new File([blob], "voice-status.webm", { type: blob.type });
      const url = await uploadToCloudinary(file, "video");
      if (url) {
        await postStatus({ type: "voice", mediaUrl: url, duration: dur });
        toast(t("voiceStatusPosted"));
      }
    };
    rec.start();
    toast(t("recording"));
    setTimeout(() => { if (rec.state === "recording") rec.stop(); }, 60000);
  } catch (e) { toast(t("micUnavailable")); }
};
function canSeeStatus(owner, me, usersById) {
  if (!owner || !me) return false;
  if (owner.uid === me) return true;
  const privacy = owner.statusPrivacy || "everyone";
  if (privacy === "nobody") return false;
  if (privacy === "everyone") return true;
  // 'contacts' = shares a 1:1 chat with the owner.
  return (chatsCache || []).some((c) => !c.isGroup && (c.members || []).indexOf(owner.uid) !== -1 && (c.members || []).indexOf(me) !== -1);
}
// Status reactions: tap an emoji under the viewer to react to the
// newest status of the person being viewed.
async function reactToStatus(statusId, emoji) {
  const s = statusCache.filter((x) => x.id === statusId)[0];
  if (!s || !currentUser) return;
  const next = toggleReactionMap(s.reactions || {}, emoji, currentUser.uid);
  try { await db.doc("wa_status/" + statusId).update({ reactions: next }); } catch (e) {}
  toast(t("statusReacted"));
}
// ---- Settings extras wiring --------------------------------------------------
function syncSettingsExtras() {
  const s = appSettings || DEFAULT_SETTINGS;
  const setVal = (id, v) => { const el = $(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = $(id); if (el) el.checked = !!v; };
  setVal("statusPrivacySelect", (userDoc && userDoc.statusPrivacy) || "everyone");
  setChk("mediaVisibilityToggle", s.mediaVisibility !== false);
  setChk("enterToSendToggle", s.enterToSend !== false);
  setChk("silenceUnknownToggle", s.silenceUnknownCallers === true);
  const two = $("twoStepBtn");
  if (two) two.textContent = (userDoc && userDoc.twoStepPinHash) ? t("twoStepOn") : t("setPin");
  const lock = $("chatLockPinBtn");
  let stored = null;
  try { stored = localStorage.getItem("hm_chatlock_pin"); } catch (e) {}
  if (lock) lock.textContent = stored ? t("chatLockPin") + " ✓" : t("setPin");
}
$("statusPrivacySelect").onchange = async () => {
  await saveAccountSetting({ statusPrivacy: $("statusPrivacySelect").value });
  renderStatus();
};
$("mediaVisibilityToggle").onchange = () => {
  saveSettings(Object.assign({}, appSettings, { mediaVisibility: $("mediaVisibilityToggle").checked }));
};
$("enterToSendToggle").onchange = () => {
  saveSettings(Object.assign({}, appSettings, { enterToSend: $("enterToSendToggle").checked }));
};
$("silenceUnknownToggle").onchange = () => {
  saveSettings(Object.assign({}, appSettings, { silenceUnknownCallers: $("silenceUnknownToggle").checked }));
};
$("twoStepBtn").onclick = () => {
  if (userDoc && userDoc.twoStepPinHash) {
    if (confirm(t("twoStepOff"))) saveAccountSetting({ twoStepPinHash: null }).then(() => { toast(t("twoStepRemoved")); syncSettingsExtras(); });
  } else {
    openPinOverlay("set-2sv");
  }
};
$("chatLockPinBtn").onclick = () => { openPinOverlay("set-chatlock"); };
$("backupBtn").onclick = backupChats;
$("menuStarred").onclick = () => {
  $("menuSheet").style.display = "none";
  renderStarredList();
  showView("starredView");
};
$("starredBackBtn").onclick = () => showView("mainView");
$("archivedBackBtn").onclick = () => showView("mainView");
$("forwardBackBtn").onclick = () => { if (forwardSourceChatId) openChat(forwardSourceChatId); else showView("mainView"); };
$("contactShareBackBtn").onclick = () => showView("chatView");

// ---- Profile -------------------------------------------------------------------------
function openProfile() {
  if (!userDoc) return;
  $("profileAvatar").textContent = (userDoc.name || "?").slice(0, 1).toUpperCase();
  $("profileName").value = userDoc.name || "";
  $("profileAbout").value = userDoc.about || "";
  renderAvatarChoices();
  showView("profileView");
}
$("openProfileBtn").onclick = openProfile;
$("profileBackBtn").onclick = () => showView("mainView");
$("profilePhotoBtn").onclick = () => $("profilePhotoInput").click();
$("profilePhotoInput").onchange = async () => {
  const file = $("profilePhotoInput").files && $("profilePhotoInput").files[0];
  $("profilePhotoInput").value = "";
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) { toast(t("photoTooBig")); return; }
  const url = await uploadToCloudinary(file, "image");
  if (url && currentUser) {
    await db.doc("wa_users/" + currentUser.uid).update({ photo: url });
    userDoc.photo = url;
    $("profileAvatar").innerHTML = '<img src="' + esc(url) + '" alt="">';
  }
};
$("profileSaveBtn").onclick = async () => {
  if (!currentUser) return;
  const name = $("profileName").value.trim();
  const about = $("profileAbout").value.trim();
  if (!name) return;
  await db.doc("wa_users/" + currentUser.uid).update({ name: name, about: about });
  userDoc.name = name; userDoc.about = about;
  toast(t("profileSaved"));
  showView("mainView");
};

// ---- Settings (v1.3, WhatsApp-style — every row is wired) -----------------
// Profile: the settings row shows the avatar/name/about and opens the
// profile view (photo upload via Cloudinary, name, About — saved to
// wa_users). Account: privacy + read receipts are saved to wa_users
// (and mirrored in localStorage) and honoured by onlineLabel /
// tickState; Change number re-runs the SIM hint; Delete account asks
// for confirmation, deletes the wa_users doc and signs out. Chats:
// theme/wallpaper/font apply immediately. Notifications: the toggles
// gate the ding and the ringtone. Storage: the used space comes from
// navigator.storage.estimate(); Clear cache drops the app's local
// cache (keeps settings); auto-download gates media loading.
function refreshSettingsProfile() {
  if (!userDoc) return;
  $("settingsAvatar").textContent = (userDoc.name || "?").slice(0, 1).toUpperCase();
  if (userDoc.photo) $("settingsAvatar").innerHTML = '<img src="' + esc(userDoc.photo) + '" alt="">';
  $("settingsName").textContent = userDoc.name || "";
  $("settingsAbout").textContent = (userDoc.about || "")
    + (userDoc.phone ? " · " + userDoc.phone : "");
  renderBlockedList();
  syncSettingsExtras();
}
$("settingsEditProfileBtn").onclick = openProfile;
$("settingsBackBtn").onclick = () => { refreshSettingsProfile(); showView("mainView"); };
$("langSelect").onchange = () => {
  currentLang = $("langSelect").value;
  try { localStorage.setItem("hm_lang", currentLang); } catch (e) {}
  applyLang();
  renderChatList(); renderStatus();
};
async function saveAccountSetting(patch) {
  if (!currentUser) return;
  try {
    await db.doc("wa_users/" + currentUser.uid).update(patch);
    userDoc = Object.assign({}, userDoc || {}, patch);
  } catch (e) {}
}
$("lastSeenSelect").onchange = async () => {
  appSettings.lastSeenPrivacy = $("lastSeenSelect").value;
  saveSettings();
  await saveAccountSetting({ lastSeenPrivacy: appSettings.lastSeenPrivacy });
};
$("readReceiptsToggle").onchange = async () => {
  appSettings.readReceipts = $("readReceiptsToggle").checked;
  saveSettings();
  await saveAccountSetting({ readReceipts: appSettings.readReceipts });
  renderMessages(); renderChatList();
};
$("themeSelect").onchange = () => {
  appSettings.theme = $("themeSelect").value;
  saveSettings();
};
document.querySelectorAll("#wallpaperSwatches .wall-swatch").forEach((b) => {
  b.onclick = () => {
    appSettings.wallpaper = b.getAttribute("data-wallpaper");
    saveSettings();
  };
});
$("fontSizeSelect").onchange = () => {
  appSettings.fontSize = $("fontSizeSelect").value;
  saveSettings();
};
$("msgNotifToggle").onchange = () => {
  appSettings.msgNotif = $("msgNotifToggle").checked;
  saveSettings();
};
$("callRingtoneToggle").onchange = () => {
  appSettings.callRingtone = $("callRingtoneToggle").checked;
  saveSettings();
};
$("autoDownloadSelect").onchange = () => {
  appSettings.autoDownload = $("autoDownloadSelect").value;
  saveSettings();
  renderMessages();
};
async function refreshStorageUsed() {
  const el = $("storageUsedText");
  if (!el) return;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      el.textContent = formatBytes(est.usage || 0);
    } else {
      el.textContent = "—";
    }
  } catch (e) { el.textContent = "—"; }
}
function formatBytes(n) {
  if (!n) return "0 B";
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / 1024 / 1024).toFixed(1) + " MB";
}
$("clearCacheBtn").onclick = () => {
  try {
    const keepSettings = localStorage.getItem(SETTINGS_KEY);
    const keepLang = localStorage.getItem("hm_lang");
    localStorage.clear();
    if (keepSettings) localStorage.setItem(SETTINGS_KEY, keepSettings);
    if (keepLang) localStorage.setItem("hm_lang", keepLang);
  } catch (e) {}
  notifiedMsgIds = new Set();
  toast(t("cacheCleared"));
  refreshStorageUsed();
};
$("releasesBtn").onclick = () => {
  const bridge = window.AndroidLinks;
  if (bridge && typeof bridge.openUrl === "function") {
    try { bridge.openUrl(RELEASES_URL); return; } catch (e) {}
  }
  toast(RELEASES_URL);
};
// Change number: re-run the SIM hint, then update the account. For a
// phone-registered account the synthetic email is derived from the
// number, so the Auth email changes too (may need a recent login — the
// error is shown plainly instead of failing silently).
window.__hmChangeNumberHint = (number) => {
  const e164 = normalizePhone(number, "+91");
  if (!e164 || !currentUser) { toast(t("phoneInvalid")); return; }
  changeNumberTo(e164);
};
window.__hmChangeNumberHintError = () => { toast(t("phoneHintFailed")); };
async function changeNumberTo(e164) {
  if (!currentUser) return;
  try {
    const snap = await db.collection("wa_users").where("phone", "==", e164).limit(1).get();
    if (snap.docs && snap.docs.length && snap.docs[0].id !== currentUser.uid) { toast(t("phoneTaken")); return; }
  } catch (e) {}
  const wasPhoneAuth = userDoc && userDoc.phoneAuth;
  try {
    if (wasPhoneAuth && currentUser.updateEmail) {
      await currentUser.updateEmail(phoneToEmail(e164));
    }
  } catch (e) {
    toast(t("numberChangeFailed"));
    return;
  }
  await saveAccountSetting({ phone: e164, phoneVerified: true, phoneAuth: !!wasPhoneAuth });
  toast(t("numberChanged"));
  refreshSettingsProfile();
}
$("changeNumberBtn").onclick = () => {
  const bridge = window.AndroidPhoneNumber;
  if (bridge && typeof bridge.requestHint === "function") {
    // The hint result is routed to __hmChangeNumberHint, not the
    // login-form handler, while a change is in progress.
    window.__hmPhoneHint = window.__hmChangeNumberHint;
    window.__hmPhoneHintError = window.__hmChangeNumberHintError;
    try { bridge.requestHint(); } catch (e) { toast(t("phoneHintFailed")); }
    setTimeout(() => {
      window.__hmPhoneHint = phoneHintLoginHandler;
      window.__hmPhoneHintError = phoneHintErrorHandler;
    }, 30000);
  } else {
    toast(t("phoneHintUnavailable"));
  }
};
// Delete account: confirm, delete the wa_users doc, sign out. (The
// Firebase Auth user itself is left alone — deleting it needs a
// recent login and is not part of this flow.)
$("deleteAccountBtn").onclick = async () => {
  if (!currentUser) return;
  if (!confirm(t("deleteAccountConfirm"))) return;
  try {
    await db.doc("wa_users/" + currentUser.uid).delete();
  } catch (e) {}
  toast(t("accountDeleted"));
  await doLogout();
};
// The login-form hint handlers are named so the change-number flow can
// swap them back after it finishes.
const phoneHintLoginHandler = window.__hmPhoneHint;
const phoneHintErrorHandler = window.__hmPhoneHintError;

// ---- Status -------------------------------------------------------------------------------
$("myStatusRow").onclick = () => showView("statusComposer");
$("statusComposerBackBtn").onclick = () => showView("mainView");
$("statusPhotoBtn").onclick = () => $("statusPhotoInput").click();
$("statusPostBtn").onclick = async () => {
  if (!currentUser || !userDoc) return;
  const text = $("statusTextInput").value.trim();
  const file = $("statusPhotoInput").files && $("statusPhotoInput").files[0];
  let mediaUrl = null;
  if (file) {
    if (file.size > 10 * 1024 * 1024) { toast(t("photoTooBig")); return; }
    mediaUrl = await uploadToCloudinary(file, "image");
    if (!mediaUrl) return;
  }
  if (!text && !mediaUrl) return;
  const data = buildStatusDoc(currentUser.uid, userDoc.name, userDoc.photo,
    { text: text, mediaUrl: mediaUrl });
  await db.collection("wa_status").add(data);
  $("statusTextInput").value = "";
  $("statusPhotoInput").value = "";
  toast(t("statusPosted"));
  showView("mainView");
  switchTab("status");
};
$("statusViewerClose").onclick = () => { $("statusViewer").style.display = "none"; };

// ---- Boot -----------------------------------------------------------------------------------
applyLang();
applySettings();
updateSendBtn();
renderCalls(callsCache);
