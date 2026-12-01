package live.hifjur.messenger;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

/**
 * Hifjur Messenger — WebView shell.
 *
 * Loads the bundled chat app from local assets (file:///android_asset/),
 * so the app works without any website or hosting. The chat itself talks
 * to Firebase (Auth + Firestore) and Cloudinary over the network from
 * inside the WebView.
 *
 * Two WebView behaviours matter for the chat features and are handled
 * here (a plain WebView would silently break them):
 * 1) File chooser — the photo/video attach buttons and the profile-photo
 *    picker are <input type="file"> elements; without a WebChromeClient
 *    onShowFileChooser they do nothing.
 * 2) Microphone — voice messages use getUserMedia; the WebView must
 *    grant the audio-capture permission request.
 * 3) Google login — tapping Google NEVER opens a website or browser
 *    login page. The page calls window.AndroidGoogleSignIn.signIn();
 *    this activity shows the native Google account picker and hands the
 *    ID token back into the WebView (window.__hmGoogleToken), where the
 *    page signs in to Firebase with it.
 * 4) Local scripts — the bundled chat page is file:// and loads the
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

    private final ActivityResultLauncher<String> micPermissionLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.RequestPermission(),
                    granted -> {
                        // The in-page recorder shows its own error if the
                        // permission was denied; nothing more to do here.
                    });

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
                // Voice messages need the microphone. Grant audio capture
                // when the page asks; anything else is denied.
                String[] resources = request.getResources();
                boolean audioOnly = true;
                for (String r : resources) {
                    if (!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                        audioOnly = false;
                    }
                }
                if (audioOnly) {
                    if (ContextCompat.checkSelfPermission(MainActivity.this,
                            Manifest.permission.RECORD_AUDIO)
                            == PackageManager.PERMISSION_GRANTED) {
                        request.grant(request.getResources());
                    } else {
                        micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO);
                        request.deny();
                    }
                } else {
                    request.deny();
                }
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
