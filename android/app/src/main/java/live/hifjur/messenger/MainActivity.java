package live.hifjur.messenger;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.location.Location;
import android.location.LocationManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import com.google.android.gms.auth.api.identity.GetPhoneNumberHintIntentRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/**
 * Hifjur Messenger — WebView shell.
 *
 * Loads the bundled chat app from local assets (file:///android_asset/),
 * so the app works without any website or hosting. The chat itself talks
 * to Firebase (Auth + Firestore) and Cloudinary over the network from
 * inside the WebView.
 *
 * WebView behaviours handled here (a plain WebView would silently
 * break them):
 * 1) File chooser — the photo/video/audio attach buttons and the
 *    profile-photo picker are <input type="file"> elements; without a
 *    WebChromeClient onShowFileChooser they do nothing.
 * 2) Microphone + camera — voice messages and live calls use
 *    getUserMedia; the WebView must grant the audio/video capture
 *    permission requests (runtime permissions are requested first).
 * 3) Google login — tapping Google NEVER opens a website or browser
 *    login page. The page calls window.AndroidGoogleSignIn.signIn();
 *    this activity shows the native Google account picker and hands the
 *    ID token back into the WebView (window.__hmGoogleToken), where the
 *    page signs in to Firebase with it.
 * 4) Phone number — Firebase SMS OTP needs a PAID Blaze plan, so this
 *    app never sends an SMS for verification. Instead the page calls
 *    window.AndroidPhoneNumber.requestHint(); Play Services shows the
 *    system dialog with the number(s) of the SIM(s) in this phone, and
 *    the chosen number comes back (window.__hmPhoneHint). A number
 *    that comes from the SIM in the phone IS the proof of ownership —
 *    no SMS, no code, no cost. The web app then registers / logs in
 *    with that number + a password (see app.js).
 * 5) Contacts — the page calls window.AndroidContacts.getContacts();
 *    the phone's contacts (name + numbers) are read on-device and
 *    handed to the page as JSON. They are NEVER uploaded anywhere —
 *    matching against registered users happens inside the WebView.
 * 6) SMS invite — window.AndroidSms.sendSms(number, text) opens the
 *    phone's own SMS composer with a prefilled invite. The user sends
 *    it themself from their own SMS plan (free).
 * 7) Links — window.AndroidLinks.openUrl(url) opens a link in the
 *    phone's browser (the WebView itself never navigates away from
 *    the bundled app).
 * 8) Call speaker — window.AndroidAudio.setSpeakerphoneOn(bool)
 *    toggles the loudspeaker during a live call.
 * 9) Local scripts — the bundled chat page is file:// and loads the
 *    vendored Firebase compat scripts from the same file:// origin;
 *    setAllowFileAccessFromFileURLs + setAllowUniversalAccessFromFileURLs
 *    are enabled so no WebView refuses them.
 */
public class MainActivity extends AppCompatActivity {

    private static final String HOME_URL = "file:///android_asset/index.html";

    // ---- Native Google Sign-In (in-app, no browser) -----------------------
    // WEB client ID of the Firebase project "hifjur-messenger"
    // (Firebase console → Project settings → Your apps → Web app).
    // It MUST be the web client ID — the Android client ID will not
    // return an ID token.
    // The APK's signing keystore SHA-1 must also be registered in the
    // Firebase console (Project settings → Android app → SHA certificate
    // fingerprints); see README.md. The committed android/debug.keystore
    // keeps that SHA-1 stable across GitHub Actions builds.
    private static final String GOOGLE_WEB_CLIENT_ID = "1066232101866-ql4vf62u8kk49afja277df9irb72rdf1.apps.googleusercontent.com";

    private GoogleSignInClient googleSignInClient;

    private final ActivityResultLauncher<Intent> googleSignInLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.StartActivityForResult(),
                    result -> {
                        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
                            callJs("window.__hmGoogleError('cancelled')");
                            return;
                        }
                        Task<GoogleSignInAccount> task =
                                GoogleSignIn.getSignedInAccountFromIntent(result.getData());
                        try {
                            GoogleSignInAccount account = task.getResult(ApiException.class);
                            String idToken = account != null ? account.getIdToken() : null;
                            if (idToken != null && !idToken.isEmpty()) {
                                callJs("window.__hmGoogleToken('" + jsEscape(idToken) + "')");
                            } else {
                                callJs("window.__hmGoogleError('no-token')");
                            }
                        } catch (ApiException e) {
                            callJs("window.__hmGoogleError('failed')");
                        }
                    });

    /** JavaScript bridge: the chat page calls window.AndroidGoogleSignIn.signIn(). */
    private class GoogleSignInBridge {
        @JavascriptInterface
        public void signIn() {
            runOnUiThread(() -> {
                if (GOOGLE_WEB_CLIENT_ID.startsWith("GOOGLE_WEB_CLIENT_ID")) {
                    callJs("window.__hmGoogleError('not-configured')");
                    return;
                }
                if (googleSignInClient == null) {
                    callJs("window.__hmGoogleError('not-configured')");
                    return;
                }
                try {
                    googleSignInLauncher.launch(googleSignInClient.getSignInIntent());
                } catch (Exception e) {
                    callJs("window.__hmGoogleError('failed')");
                }
            });
        }
    }

    // ---- SIM phone-number hint (no SMS, no OTP) ---------------------------
    // Play Services shows the system picker with the number(s) of the
    // SIM(s) in this phone. The chosen number is proof of ownership —
    // it can only come from a SIM that is in this phone.
    private final ActivityResultLauncher<ActivityResultContracts.IntentSenderRequest> phoneHintLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.StartIntentSenderForResult(),
                    result -> {
                        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
                            callJs("window.__hmPhoneHintError('cancelled')");
                            return;
                        }
                        try {
                            String number = Identity.getSignInClient(MainActivity.this)
                                    .getPhoneNumberFromIntent(result.getData());
                            if (number != null && !number.trim().isEmpty()) {
                                callJs("window.__hmPhoneHint('" + jsEscape(number.trim()) + "')");
                            } else {
                                callJs("window.__hmPhoneHintError('empty')");
                            }
                        } catch (Exception e) {
                            callJs("window.__hmPhoneHintError('failed')");
                        }
                    });

    /** JavaScript bridge: the chat page calls window.AndroidPhoneNumber.requestHint(). */
    private class PhoneNumberBridge {
        @JavascriptInterface
        public void requestHint() {
            runOnUiThread(() -> {
                try {
                    GetPhoneNumberHintIntentRequest request =
                            GetPhoneNumberHintIntentRequest.builder().build();
                    Identity.getSignInClient(MainActivity.this)
                            .getPhoneNumberHintIntent(request)
                            .addOnSuccessListener(pendingIntent -> {
                                ActivityResultContracts.IntentSenderRequest isr =
                                        new ActivityResultContracts.IntentSenderRequest.Builder(
                                                pendingIntent.getIntentSender()).build();
                                phoneHintLauncher.launch(isr);
                            })
                            .addOnFailureListener(e ->
                                    callJs("window.__hmPhoneHintError('unavailable')"));
                } catch (Exception e) {
                    callJs("window.__hmPhoneHintError('unavailable')");
                }
            });
        }
    }

    // ---- Contacts (read on-device, never uploaded) -------------------------
    private final ActivityResultLauncher<String> contactsPermissionLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.RequestPermission(),
                    granted -> {
                        if (Boolean.TRUE.equals(granted)) {
                            queryAndSendContacts();
                        } else {
                            callJs("window.__hmContactsError('denied')");
                        }
                    });

    /** JavaScript bridge: the chat page calls window.AndroidContacts.getContacts(). */
    private class ContactsBridge {
        @JavascriptInterface
        public void getContacts() {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this,
                        Manifest.permission.READ_CONTACTS)
                        == PackageManager.PERMISSION_GRANTED) {
                    queryAndSendContacts();
                } else {
                    contactsPermissionLauncher.launch(Manifest.permission.READ_CONTACTS);
                }
            });
        }
    }

    private void queryAndSendContacts() {
        new Thread(() -> {
            JSONArray arr = new JSONArray();
            try {
                Cursor c = getContentResolver().query(
                        ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                        new String[]{
                                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                                ContactsContract.CommonDataKinds.Phone.NUMBER},
                        null, null,
                        ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC");
                if (c != null) {
                    Set<String> seen = new HashSet<>();
                    int nameIdx = c.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                    int numIdx = c.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                    while (c.moveToNext() && arr.length() < 500) {
                        String name = nameIdx >= 0 ? c.getString(nameIdx) : "";
                        String num = numIdx >= 0 ? c.getString(numIdx) : "";
                        if (num == null || num.trim().isEmpty()) continue;
                        if (!seen.add((name == null ? "" : name) + "|" + num.trim())) continue;
                        JSONObject o = new JSONObject();
                        o.put("name", name == null ? "" : name);
                        o.put("number", num.trim());
                        arr.put(o);
                    }
                    c.close();
                }
            } catch (Exception e) {
                // Return whatever was collected (possibly empty); the
                // page shows its own fallback list in that case.
            }
            String json = arr.toString();
            runOnUiThread(() -> callJs("window.__hmContacts('" + jsEscape(json) + "')"));
        }).start();
    }

    // ---- SMS invite (user's own SMS app + plan) ----------------------------
    /** JavaScript bridge: window.AndroidSms.sendSms(number, text). */
    private class SmsBridge {
        @JavascriptInterface
        public void sendSms(String phoneNumber, String body) {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_SENDTO);
                    intent.setData(Uri.parse("smsto:" + Uri.encode(phoneNumber == null ? "" : phoneNumber)));
                    intent.putExtra("sms_body", body == null ? "" : body);
                    startActivity(intent);
                } catch (Exception e) {
                    callJs("window.__hmSmsError('no-sms-app')");
                }
            });
        }
    }

    // ---- Open a link in the phone's browser ---------------------------------
    /** JavaScript bridge: window.AndroidLinks.openUrl(url). */
    private class LinksBridge {
        @JavascriptInterface
        public void openUrl(String url) {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception e) {
                    // No browser available — nothing to do.
                }
            });
        }
    }

    // ---- Call loudspeaker -----------------------------------------------------
    /** JavaScript bridge: window.AndroidAudio.setSpeakerphoneOn(bool). */
    private class AudioBridge {
        @JavascriptInterface
        public void setSpeakerphoneOn(boolean on) {
            runOnUiThread(() -> {
                try {
                    AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                    if (am != null) {
                        am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                        am.setSpeakerphoneOn(on);
                    }
                } catch (Exception e) {
                    // Speaker toggle is best-effort.
                }
            });
        }
    }

    // ---- Save a text file to Downloads (chat export / backup) ---------------
    // The chat app builds the export text/JSON itself; this bridge writes
    // it to the phone's Downloads folder (MediaStore on Android 10+).
    // Result comes back as window.__hmFileSaved(name) /
    // window.__hmFileError(reason).
    /** JavaScript bridge: window.AndroidFiles.saveTextFile(name, content). */
    private class FilesBridge {
        @JavascriptInterface
        public void saveTextFile(String fileName, String content) {
            new Thread(() -> {
                try {
                    String name = (fileName == null || fileName.isEmpty())
                            ? "hifjur-messenger.txt" : fileName;
                    String text = content == null ? "" : content;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                        values.put(MediaStore.MediaColumns.MIME_TYPE, "text/plain");
                        values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                                Environment.DIRECTORY_DOWNLOADS);
                        Uri uri = getContentResolver().insert(
                                MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri == null) throw new Exception("no uri");
                        try (java.io.OutputStream out = getContentResolver().openOutputStream(uri)) {
                            if (out == null) throw new Exception("no stream");
                            out.write(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                        }
                    } else {
                        java.io.File dir = Environment.getExternalStoragePublicDirectory(
                                Environment.DIRECTORY_DOWNLOADS);
                        if (!dir.exists()) dir.mkdirs();
                        java.io.File file = new java.io.File(dir, name);
                        try (java.io.FileOutputStream out = new java.io.FileOutputStream(file)) {
                            out.write(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                        }
                    }
                    runOnUiThread(() -> callJs("window.__hmFileSaved('" + jsEscape(name) + "')"));
                } catch (Exception e) {
                    runOnUiThread(() -> callJs("window.__hmFileError('failed')"));
                }
            }).start();
        }
    }

    // ---- Current location (GPS) ----------------------------------------------
    // Used by "share location" in a chat. Last-known location first
    // (fast, no waiting); if nothing is known yet, one single fresh
    // fix is requested. Result comes back as
    // window.__hmLocation(lat, lng) / window.__hmLocationError(reason).
    private final ActivityResultLauncher<String> locationPermissionLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.RequestPermission(),
                    granted -> {
                        if (Boolean.TRUE.equals(granted)) {
                            fetchLocation();
                        } else {
                            callJs("window.__hmLocationError('denied')");
                        }
                    });

    /** JavaScript bridge: window.AndroidLocation.getLocation(). */
    private class LocationBridge {
        @JavascriptInterface
        public void getLocation() {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this,
                        Manifest.permission.ACCESS_FINE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED) {
                    fetchLocation();
                } else {
                    locationPermissionLauncher.launch(Manifest.permission.ACCESS_FINE_LOCATION);
                }
            });
        }
    }

    private void fetchLocation() {
        try {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) { callJs("window.__hmLocationError('unavailable')"); return; }
            Location best = null;
            for (String provider : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
                try {
                    Location l = lm.getLastKnownLocation(provider);
                    if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
                } catch (SecurityException ignored) {}
            }
            if (best != null) {
                callJs("window.__hmLocation(" + best.getLatitude() + ", " + best.getLongitude() + ")");
                return;
            }
            // No last-known fix: ask for one fresh fix (GPS first).
            try {
                lm.requestSingleUpdate(LocationManager.GPS_PROVIDER, location -> {
                    if (location != null) {
                        callJs("window.__hmLocation(" + location.getLatitude() + ", " + location.getLongitude() + ")");
                    } else {
                        callJs("window.__hmLocationError('unavailable')");
                    }
                }, null);
            } catch (Exception e) {
                callJs("window.__hmLocationError('unavailable')");
            }
        } catch (Exception e) {
            callJs("window.__hmLocationError('unavailable')");
        }
    }

    private void callJs(String script) {
        if (webView == null) return;
        webView.post(() -> {
            if (webView != null) webView.evaluateJavascript(script, null);
        });
    }

    private static String jsEscape(String s) {
        return s.replace("\\", "\\\\").replace("'", "\\'");
    }

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;

    private final ActivityResultLauncher<Intent> fileChooserLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.StartActivityForResult(),
                    result -> {
                        if (filePathCallback == null) return;
                        Uri[] results = null;
                        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                            Intent data = result.getData();
                            if (data.getClipData() != null) {
                                int count = data.getClipData().getItemCount();
                                results = new Uri[count];
                                for (int i = 0; i < count; i++) {
                                    results[i] = data.getClipData().getItemAt(i).getUri();
                                }
                            } else if (data.getData() != null) {
                                results = new Uri[]{data.getData()};
                            }
                        }
                        filePathCallback.onReceiveValue(results);
                        filePathCallback = null;
                    });

    // Camera + mic for live calls (and voice messages): the WebView asks
    // for capture permission; the missing Android runtime permissions
    // are requested first, and the WebView request is granted once the
    // user allows them. The request is held while the system dialog
    // is up, then granted or denied from the result.
    private PermissionRequest pendingPermissionRequest;

    private final ActivityResultLauncher<String[]> callPermissionLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.RequestMultiplePermissions(),
                    result -> {
                        if (pendingPermissionRequest == null) return;
                        PermissionRequest req = pendingPermissionRequest;
                        pendingPermissionRequest = null;
                        boolean allGranted = true;
                        for (String r : req.getResources()) {
                            String perm = PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)
                                    ? Manifest.permission.RECORD_AUDIO
                                    : PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)
                                            ? Manifest.permission.CAMERA : null;
                            if (perm == null || !Boolean.TRUE.equals(result.get(perm))) {
                                allGranted = false;
                                break;
                            }
                        }
                        if (allGranted) {
                            req.grant(req.getResources());
                        } else {
                            req.deny();
                        }
                    });

    private String permissionForResource(String resource) {
        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
            return Manifest.permission.RECORD_AUDIO;
        }
        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
            return Manifest.permission.CAMERA;
        }
        return null;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webview);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        // file:// page loading LOCAL scripts (the vendored Firebase
        // compat builds): file access from file URLs must be allowed
        // explicitly, or the WebView can refuse the local scripts on
        // some devices. Universal access is the broader switch — both
        // are set so the bundled app loads on every WebView.
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        // The bundled app (v1.2) loads the Firebase JS SDK from LOCAL
        // files inside the APK (assets/firebase/, COMPAT builds as
        // classic scripts) — no CDN. Mixed content stays allowed for
        // Cloudinary uploads over https.
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Keep every navigation inside the app.
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            // JS alert()/confirm()/prompt() need native dialogs — without
            // these the calls return null/false silently (the delete-
            // account confirm would never proceed). Keep them plain.
            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton(android.R.string.ok, (d, w) -> result.confirm())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton(android.R.string.ok, (d, w) -> result.confirm())
                        .setNegativeButton(android.R.string.cancel, (d, w) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView view, String url, String message,
                                      String defaultValue, JsPromptResult result) {
                final EditText input = new EditText(MainActivity.this);
                input.setText(defaultValue);
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setView(input)
                        .setPositiveButton(android.R.string.ok,
                                (d, w) -> result.confirm(input.getText().toString()))
                        .setNegativeButton(android.R.string.cancel, (d, w) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView webView,
                                             ValueCallback<Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = filePathCallback;
                Intent intent = fileChooserParams.createIntent();
                try {
                    fileChooserLauncher.launch(intent);
                } catch (Exception e) {
                    MainActivity.this.filePathCallback = null;
                    return false;
                }
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                // Voice messages need audio capture; live calls need
                // audio + video capture. Grant what is already allowed;
                // ask for the rest first and grant once allowed.
                String[] resources = request.getResources();
                String[] wanted = new String[resources.length];
                boolean allKnown = true;
                boolean allGranted = true;
                for (int i = 0; i < resources.length; i++) {
                    String perm = permissionForResource(resources[i]);
                    if (perm == null) { allKnown = false; break; }
                    wanted[i] = perm;
                    if (ContextCompat.checkSelfPermission(MainActivity.this, perm)
                            != PackageManager.PERMISSION_GRANTED) {
                        allGranted = false;
                    }
                }
                if (!allKnown) {
                    request.deny();
                    return;
                }
                if (allGranted) {
                    request.grant(resources);
                    return;
                }
                pendingPermissionRequest = request;
                callPermissionLauncher.launch(wanted);
            }
        });

        // Native Google Sign-In bridge — the page calls
        // window.AndroidGoogleSignIn.signIn(); the result comes back as
        // window.__hmGoogleToken(idToken) / window.__hmGoogleError(reason).
        if (!GOOGLE_WEB_CLIENT_ID.startsWith("GOOGLE_WEB_CLIENT_ID")) {
            GoogleSignInOptions gso = new GoogleSignInOptions.Builder(
                    GoogleSignInOptions.DEFAULT_SIGN_IN)
                    .requestIdToken(GOOGLE_WEB_CLIENT_ID)
                    .requestEmail()
                    .build();
            googleSignInClient = GoogleSignIn.getClient(this, gso);
        }
        webView.addJavascriptInterface(new GoogleSignInBridge(), "AndroidGoogleSignIn");
        // SIM phone-number hint — window.AndroidPhoneNumber.requestHint();
        // result comes back as window.__hmPhoneHint(number) /
        // window.__hmPhoneHintError(reason). No SMS, no OTP, no cost.
        webView.addJavascriptInterface(new PhoneNumberBridge(), "AndroidPhoneNumber");
        // Contacts — window.AndroidContacts.getContacts(); result comes
        // back as window.__hmContacts(json) / window.__hmContactsError(reason).
        webView.addJavascriptInterface(new ContactsBridge(), "AndroidContacts");
        // SMS invite — window.AndroidSms.sendSms(number, text).
        webView.addJavascriptInterface(new SmsBridge(), "AndroidSms");
        // Open a link in the browser — window.AndroidLinks.openUrl(url).
        webView.addJavascriptInterface(new LinksBridge(), "AndroidLinks");
        // Call loudspeaker — window.AndroidAudio.setSpeakerphoneOn(bool).
        webView.addJavascriptInterface(new AudioBridge(), "AndroidAudio");
        // Save a text file to Downloads — window.AndroidFiles.saveTextFile(name, content).
        webView.addJavascriptInterface(new FilesBridge(), "AndroidFiles");
        // Current location — window.AndroidLocation.getLocation().
        webView.addJavascriptInterface(new LocationBridge(), "AndroidLocation");

        if (savedInstanceState == null) {
            webView.loadUrl(HOME_URL);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
