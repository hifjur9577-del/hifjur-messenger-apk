// Hifjur Messenger (v1.2) — APK only. No website, no hosting.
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
const APP_VERSION = "v1";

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
    noCalls: "No calls yet. Voice & video calls arrive in the next update.",
    message: "Message", recording: "Recording…", stop: "Stop", cancel: "Cancel",
    send: "Send", delete: "Delete", newChat: "New chat", newGroup: "👥 New group",
    groupName: "Group name", createGroup: "Create group",
    groupHint: "Tap contacts to add them to the group, then name it.",
    profile: "Profile", changePhoto: "Change photo", yourName2: "Name", about: "About",
    aboutPh: "Hey there! I am using Hifjur Messenger.",
    save: "Save", settings: "Settings", language: "Language", profileRow: "Profile",
    open: "Open", version: "Version", logout: "Log out",
    addStatus: "Add status", statusPh: "Write a status...",
    addPhotoStatus: "📷 Add a photo", postStatus: "Post status",
    statusHint: "Status disappears after 24 hours.",
    attachPhoto: "📷 Photo", attachVideo: "🎥 Video",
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
    noCalls: "এখনো কোনো কল নেই। ভয়েস ও ভিডিও কল পরের আপডেটে আসবে।",
    message: "মেসেজ", recording: "রেকর্ড হচ্ছে…", stop: "থামুন", cancel: "বাতিল",
    send: "পাঠান", delete: "মুছুন", newChat: "নতুন চ্যাট", newGroup: "👥 নতুন গ্রুপ",
    groupName: "গ্রুপের নাম", createGroup: "গ্রুপ বানান",
    groupHint: "গ্রুপে যোগ করতে পরিচিতদের চাপুন, তারপর নাম দিন।",
    profile: "প্রোফাইল", changePhoto: "ছবি বদলান", yourName2: "নাম", about: "সম্পর্কে",
    aboutPh: "Hey there! I am using Hifjur Messenger.",
    save: "সংরক্ষণ", settings: "সেটিংস", language: "ভাষা", profileRow: "প্রোফাইল",
    open: "খুলুন", version: "ভার্সন", logout: "লগ আউট",
    addStatus: "স্ট্যাটাস যোগ করুন", statusPh: "একটি স্ট্যাটাস লিখুন...",
    addPhotoStatus: "📷 একটি ছবি যোগ করুন", postStatus: "স্ট্যাটাস দিন",
    statusHint: "স্ট্যাটাস ২৪ ঘণ্টা পর মুছে যাবে।",
    attachPhoto: "📷 ছবি", attachVideo: "🎥 ভিডিও",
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
    lastMessage: "", lastMessageAt: 0, lastMessageSenderId: null,
    lastReadBy: [], lastDeliveredTo: [],
    typingUid: null, typingAt: 0, unread: {}
  };
}
function buildMessageDoc(chatId, senderId, senderName, fields) {
  const f = fields || {};
  return {
    chatId: chatId, senderId: senderId, senderName: senderName || "",
    text: f.text || "", type: f.type || "text",
    mediaUrl: f.mediaUrl || null, duration: f.duration || 0,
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
    type: f.mediaUrl ? "image" : "text",
    createdAt: ts, expiresAt: ts + STATUS_TTL_MS
  };
}

// ---- Rendering ---------------------------------------------------------
function avatarHtml(av, cls) {
  if (av.photo) return '<div class="avatar ' + (cls || "") + '"><img src="' + esc(av.photo) + '" alt=""></div>';
  return '<div class="avatar ' + (cls || "") + '">' + esc(av.initials) + "</div>";
}
function msgHtml(m, me, usersById) {
  const out = m.senderId === me;
  const others = currentChatMembers().filter((u) => u !== me);
  const tick = out ? tickHtml(tickState(m, others)) : "";
  let body = "";
  if (m.deleted) {
    body = '<div class="msg-deleted">' + esc(t("deletedMsg")) + "</div>";
  } else if (m.type === "image" && m.mediaUrl) {
    body = '<img class="msg-img" src="' + esc(m.mediaUrl) + '" alt="">'
      + (m.text ? '<div class="msg-text">' + esc(m.text) + "</div>" : "");
  } else if (m.type === "video" && m.mediaUrl) {
    body = '<video class="msg-video" src="' + esc(m.mediaUrl) + '" controls preload="metadata"></video>'
      + (m.text ? '<div class="msg-text">' + esc(m.text) + "</div>" : "");
  } else if (m.type === "voice" && m.mediaUrl) {
    body = '<audio class="msg-audio" src="' + esc(m.mediaUrl) + '" controls></audio>'
      + '<span class="msg-voice-dur">' + esc(fmtVoiceTime(m.duration || 0)) + "</span>";
  } else {
    body = '<div class="msg-text">' + esc(m.text || "") + "</div>";
  }
  const sender = (!out && currentChat() && currentChat().isGroup)
    ? '<div class="msg-sender">' + esc(m.senderName || "") + "</div>" : "";
  return '<div class="msg ' + (out ? "out" : "in") + '" data-mid="' + esc(m.id || "") + '">'
    + sender + body
    + '<div class="msg-meta"><span class="msg-time">' + esc(fmtClock(m.createdAt || Date.now()))
    + "</span>" + tick + "</div></div>";
}
function chatRowHtml(chat, me, usersById, now) {
  const av = chatAvatar(chat, me, usersById);
  const title = chatTitle(chat, me, usersById);
  const typing = typingLabel(chat, me, usersById, now);
  const unread = unreadCount(chat, me);
  let preview = typing || chat.lastMessage || "";
  if (!typing && chat.lastMessageSenderId === me && chat.lastMessage) {
    const others = (chat.members || []).filter((u) => u !== me);
    preview = tickHtml(tickState(
      { readBy: chat.lastReadBy || [], deliveredTo: chat.lastDeliveredTo || [] }, others))
      + " " + esc(chat.lastMessage);
  } else {
    preview = esc(preview);
  }
  const badge = unread > 0
    ? '<span class="unread-badge">' + (unread > 99 ? "99+" : unread) + "</span>" : "";
  return '<div class="chat-row" data-chat="' + esc(chat.id || "") + '">'
    + avatarHtml(av, "")
    + '<div class="chat-row-text"><div class="chat-row-top"><span class="chat-row-name">'
    + esc(title) + '</span><span class="chat-row-time">'
    + esc(fmtChatTime(chat.lastMessageAt || chat.createdAt || 0, now))
    + "</span></div><div class=\"chat-row-bottom\"><span class=\"chat-row-last"
    + (typing ? " typing" : "") + '">' + preview + "</span>" + badge + "</div></div></div>";
}
function renderChatList() {
  const list = $("chatList");
  if (!list) return;
  const q = $("searchInput") ? $("searchInput").value : "";
  const shown = searchChats(sortChats(chatsCache), q, currentUser ? currentUser.uid : "", usersCache);
  list.innerHTML = shown.map((c) => chatRowHtml(c, currentUser.uid, usersCache)).join("");
  $("chatListEmpty").style.display = shown.length ? "none" : "block";
  list.querySelectorAll(".chat-row").forEach((row) => {
    row.onclick = () => openChat(row.getAttribute("data-chat"));
  });
}
function renderMessages() {
  const list = $("msgList");
  if (!list || !currentChat()) return;
  const me = currentUser.uid;
  list.innerHTML = messagesCache.map((m) => msgHtml(m, me, usersCache)).join("");
  list.scrollTop = list.scrollHeight;
  updateChatPresence();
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
function renderStatus() {
  const list = $("statusList");
  if (!list) return;
  const now = Date.now();
  const live = (statusCache || []).filter((s) => !statusExpired(s, now));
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
// Calls tab (batch 1): history list UI only. There is no call history
// source yet — callsCache starts empty and renders the empty state.
// Real 1:1 voice/video calls arrive in batch 2. No call button is ever
// rendered here; nothing here pretends a call can be placed.
function renderCalls(calls) {
  const list = $("callList");
  const empty = $("callListEmpty");
  if (!list || !empty) return;
  const items = calls || [];
  if (!items.length) {
    list.innerHTML = "";
    empty.style.display = "block";
    return;
  }
  empty.style.display = "none";
  list.innerHTML = items.map((c) => {
    const av = { photo: c.photo || null, initials: (c.name || "?").slice(0, 1).toUpperCase() };
    return '<div class="call-row">' + avatarHtml(av, "")
      + '<div class="status-text"><div class="status-name">' + esc(c.name || "")
      + '</div><div class="status-sub">' + esc(c.kind || "")
      + " · " + esc(fmtChatTime(c.at || 0)) + "</div></div></div>";
  }).join("");
}
function renderContacts() {
  const list = $("contactList");
  if (!list) return;
  const me = currentUser.uid;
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
  list.querySelectorAll(".contact-row").forEach((row) => {
    row.onclick = () => {
      const uid = row.getAttribute("data-uid");
      if (groupMode) {
        if (groupPick.has(uid)) groupPick.delete(uid); else groupPick.add(uid);
        renderContacts();
      } else {
        openOrCreateDM(uid);
      }
    };
  });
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
    if (s.mediaUrl) return '<img class="status-view-img" src="' + esc(s.mediaUrl) + '" alt="">';
    return '<div class="status-view-text">' + esc(s.text || "") + "</div>";
  }).join("");
  $("statusViewer").style.display = "flex";
}

// ---- App state ----------------------------------------------------------
let currentUser = null;      // Firebase user
let userDoc = null;          // wa_users doc
let usersCache = {};         // uid -> wa_users doc
let chatsCache = [];         // wa_chats docs (mine)
let messagesCache = [];      // wa_messages of the open chat
let statusCache = [];        // wa_status docs
let callsCache = [];         // batch 1: no call history source yet (empty)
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
   "profileView", "settingsView", "statusComposer"].forEach((v) => {
    const el = $(v);
    // The chat screen is a flex column (msgList flex:1) — it must be
    // shown as flex, never block, or the message list collapses.
    if (el) el.style.display = v === id ? (v === "chatView" ? "flex" : "block") : "none";
  });
  if (id !== "chatView") { $("menuSheet").style.display = "none"; }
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
    closeChat();
    showView("authView");
    if (!firebaseConfigured()) $("firebaseSetupMsg").style.display = "block";
    return;
  }
  await ensureUserDoc(user);
  setOnline(true);
  if (presenceTimer) clearInterval(presenceTimer);
  presenceTimer = setInterval(() => setOnline(true), 60000);
  subscribeChats();
  subscribeStatus();
  applyLang();
  showView("mainView");
  switchTab("chats");
});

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
    online: true, lastSeen: Date.now(), createdAt: Date.now()
  };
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
async function doLogout() {
  try { await setOnline(false); } catch (e) {}
  await auth.signOut();
}
$("logoutBtn").onclick = doLogout;
$("menuLogout").onclick = doLogout;

// ---- Firestore subscriptions ---------------------------------------------
function subscribeChats() {
  if (chatsUnsub) chatsUnsub();
  const q = db.collection("wa_chats")
    .where("members", "array-contains", currentUser.uid);
  chatsUnsub = q.onSnapshot((snap) => {
    chatsCache = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    renderChatList();
    if (chatContext) renderMessages();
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
async function openOrCreateDM(peerUid) {
  const me = currentUser.uid;
  const existing = chatsCache.filter((c) => !c.isGroup
    && c.members && c.members.length === 2
    && c.members.indexOf(me) !== -1 && c.members.indexOf(peerUid) !== -1)[0];
  if (existing) { openChat(existing.id); return; }
  const data = buildChatDoc([me, peerUid], false, null, me);
  if (!data) return;
  const ref = await db.collection("wa_chats").add(data);
  // Optimistic: the snapshot may not have arrived yet — put the new
  // chat in the cache now so openChat can find it immediately.
  chatsCache.push(Object.assign({ id: ref.id }, data));
  openChat(ref.id);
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
  chatContext = { chatId: chatId };
  const chat = currentChat();
  if (!chat) { chatContext = null; return; }
  const av = chatAvatar(chat, currentUser.uid, usersCache);
  if (av.photo) {
    $("chatAvatar").innerHTML = '<img src="' + esc(av.photo) + '" alt="">';
  } else {
    $("chatAvatar").textContent = av.initials;
  }
  $("chatName").textContent = chatTitle(chat, currentUser.uid, usersCache);
  updateChatPresence();
  showView("chatView");
  $("msgInput").value = "";
  updateSendBtn();
  subscribeMessages(chatId);
  markChatRead(chatId);
}
function closeChat() {
  if (messagesUnsub) { messagesUnsub(); messagesUnsub = null; }
  chatContext = null;
  messagesCache = [];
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
  for (const m of messagesCache) {
    if (m.senderId !== me && (m.readBy || []).indexOf(me) === -1) {
      try {
        await db.doc("wa_messages/" + m.id).update({ readBy: firebase.firestore.FieldValue.arrayUnion(me) });
      } catch (e) {}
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
async function sendMessage(fields) {
  const chat = currentChat();
  if (!chat || !currentUser) { toast(t("openChatFirst")); return null; }
  const data = buildMessageDoc(chat.id, currentUser.uid,
    (userDoc && userDoc.name) || "", fields);
  const ref = await db.collection("wa_messages").add(data);
  const preview = data.type === "text" ? data.text
    : data.type === "voice" ? "🎤 " + fmtVoiceTime(data.duration || 0)
    : data.type === "image" ? "📷 Photo"
    : "🎥 Video";
  const unread = Object.assign({}, chat.unread || {});
  (chat.members || []).forEach((u) => {
    if (u !== currentUser.uid) unread[u] = (chat.unread && chat.unread[u] || 0) + 1;
    else unread[u] = chat.unread && chat.unread[u] || 0;
  });
  try {
    await db.doc("wa_chats/" + chat.id).update({
      lastMessage: preview, lastMessageAt: data.createdAt,
      lastMessageSenderId: currentUser.uid, unread: unread,
      lastReadBy: [currentUser.uid], lastDeliveredTo: [currentUser.uid]
    });
  } catch (e) {}
  return ref;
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
});
$("msgInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); $("sendBtn").click(); }
});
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

// ---- Attach: photo / video -------------------------------------------------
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
$("photoMsgInput").onchange = async () => {
  const file = $("photoMsgInput").files && $("photoMsgInput").files[0];
  $("photoMsgInput").value = "";
  if (!file || !currentChat()) return;
  if (file.size > 10 * 1024 * 1024) { toast(t("photoTooBig")); return; }
  toast(t("sent"));
  const url = await uploadToCloudinary(file, "image");
  if (url) await sendMessage({ text: "", type: "image", mediaUrl: url });
};
$("videoMsgInput").onchange = async () => {
  const file = $("videoMsgInput").files && $("videoMsgInput").files[0];
  $("videoMsgInput").value = "";
  if (!file || !currentChat()) return;
  if (file.size > 100 * 1024 * 1024) { toast(t("videoTooBig")); return; }
  toast(t("sent"));
  const url = await uploadToCloudinary(file, "video");
  if (url) await sendMessage({ text: "", type: "video", mediaUrl: url });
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
$("menuSettings").onclick = () => { $("menuSheet").style.display = "none"; showView("settingsView"); };

// ---- New chat / group ------------------------------------------------------------
$("newChatFab").onclick = () => {
  groupMode = false; groupPick = new Set();
  $("groupNameRow").style.display = "none";
  $("groupHint").style.display = "none";
  renderContacts();
  showView("newChatView");
};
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
$("chatInfoBtn").onclick = () => {
  const chat = currentChat();
  if (!chat) return;
  const title = chatTitle(chat, currentUser.uid, usersCache);
  toast(title + " · " + (chat.members || []).length + " " + t("members"));
};

// ---- Profile -------------------------------------------------------------------------
function openProfile() {
  if (!userDoc) return;
  $("profileAvatar").textContent = (userDoc.name || "?").slice(0, 1).toUpperCase();
  $("profileName").value = userDoc.name || "";
  $("profileAbout").value = userDoc.about || "";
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

// ---- Settings --------------------------------------------------------------------------
$("settingsBackBtn").onclick = () => showView("mainView");
$("langSelect").onchange = () => {
  currentLang = $("langSelect").value;
  try { localStorage.setItem("hm_lang", currentLang); } catch (e) {}
  applyLang();
  renderChatList(); renderStatus();
};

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
updateSendBtn();
renderCalls(callsCache);
