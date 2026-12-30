package com.corchosoft.emdviewer;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends AppCompatActivity {

    private static final String VIRTUAL_HOST = "emd.local";
    private static final String VIRTUAL_ORIGIN = "https://" + VIRTUAL_HOST;

    private FrameLayout container;
    private WebView webView;
    private boolean pageReady = false;
    private boolean isFullscreenMode = false;
    private int lastCutLeftDp = 0;
    private int lastCutRightDp = 0;
    private int lastNavBottomDp = 0;
    private String pendingDocName = null;
    private String pendingDocContent = null;

    private final ActivityResultLauncher<String[]> openDocLauncher =
            registerForActivityResult(new ActivityResultContracts.OpenDocument(), uri -> {
                if (uri != null) {
                    loadFromContentUri(uri);
                }
            });

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Allow drawing truly edge-to-edge behind status bar and display cutout on all Android devices
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowManager.LayoutParams wlp = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            wlp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            wlp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        getWindow().setAttributes(wlp);

        container = new FrameLayout(this);
        container.setBackgroundColor(0xFFF2EFE9);

        webView = new WebView(this);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        );
        container.addView(webView, lp);
        setContentView(container);

        // Portrait normal: keep WebView clear of status bar / cutout / nav bar.
        // Landscape normal & Fullscreen: 0px container padding so the app fills 100% edge-to-edge
        // across the entire physical screen; expose cutout & nav-bar insets as CSS vars so text
        // and bottom toolbar clear punch-hole cameras and gesture/3-button navigation cleanly.
        ViewCompat.setOnApplyWindowInsetsListener(container, (v, insets) -> {
            float density = getResources().getDisplayMetrics().density;
            var cut = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            var nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars());

            if (isFullscreenMode) {
                v.setPadding(0, 0, 0, 0);
                lastCutLeftDp = Math.round(cut.left / density);
                lastCutRightDp = Math.round(cut.right / density);
                lastNavBottomDp = 0;
            } else if (isLandscapeOrientation()) {
                v.setPadding(0, 0, 0, 0);
                lastCutLeftDp = Math.round(Math.max(cut.left, nav.left) / density);
                lastCutRightDp = Math.round(Math.max(cut.right, nav.right) / density);
                lastNavBottomDp = Math.round(nav.bottom / density);
            } else {
                var sys = insets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                v.setPadding(sys.left, sys.top, sys.right, sys.bottom);
                lastCutLeftDp = 0;
                lastCutRightDp = 0;
                lastNavBottomDp = 0;
            }
            pushInsetCssVars();
            return insets;
        });

        // Back button exits fullscreen slides first instead of closing the app
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (isFullscreenMode) {
                    applyFullscreen(false);
                    webView.evaluateJavascript("if (window.__emdExitFullscreen) window.__emdExitFullscreen();", null);
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        webView.addJavascriptInterface(new EmdBridge(), "AndroidEmd");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                // Keep internal app navigation & anchor jumps inside WebView
                if (VIRTUAL_HOST.equals(uri.getHost())) {
                    return false;
                }
                // Open external links (https, http, mailto, tel, etc.) in default Android app/browser
                try {
                    Intent external = new Intent(Intent.ACTION_VIEW, uri);
                    external.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(external);
                } catch (Exception e) {
                    Toast.makeText(
                            MainActivity.this,
                            getString(R.string.err_open_link, uri.toString()),
                            Toast.LENGTH_SHORT
                    ).show();
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && VIRTUAL_HOST.equals(uri.getHost())) {
                    String path = uri.getPath();
                    if (path == null || path.equals("/") || path.isEmpty()) {
                        path = "/index.html";
                    }
                    String assetPath = "www" + path;
                    try {
                        InputStream is = getAssets().open(assetPath);
                        java.util.Map<String, String> headers = new java.util.HashMap<>();
                        headers.put("Access-Control-Allow-Origin", "*");
                        return new WebResourceResponse(guessMime(assetPath), "UTF-8", 200, "OK", headers, is);
                    } catch (IOException e) {
                        return null;
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageReady = true;
                pushInsetCssVars();
                deliverPendingDocument();
            }
        });

        updateSystemBarsForState();
        handleIncomingIntent(getIntent());
        webView.loadUrl(VIRTUAL_ORIGIN + "/index.html");
    }

    private boolean isLandscapeOrientation() {
        return getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
    }

    private void pushInsetCssVars() {
        if (!pageReady || webView == null) return;
        String js = "document.documentElement.style.setProperty('--emd-cutout-left','" + lastCutLeftDp + "px');"
                + "document.documentElement.style.setProperty('--emd-cutout-right','" + lastCutRightDp + "px');"
                + "document.documentElement.style.setProperty('--emd-nav-bottom','" + lastNavBottomDp + "px');";
        webView.evaluateJavascript(js, null);
    }

    private void updateSystemBarsForState() {
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (isFullscreenMode) {
            controller.setSystemBarsBehavior(
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.systemBars());
        } else if (isLandscapeOrientation()) {
            controller.setSystemBarsBehavior(
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.statusBars());
            controller.show(WindowInsetsCompat.Type.navigationBars());
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars());
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        updateSystemBarsForState();
        ViewCompat.requestApplyInsets(container);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            updateSystemBarsForState();
        }
    }

    private void applyFullscreen(boolean enabled) {
        isFullscreenMode = enabled;
        if (enabled) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        } else {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        }
        updateSystemBarsForState();
        ViewCompat.requestApplyInsets(container);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
        deliverPendingDocument();
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_VIEW.equals(action)) {
            Uri uri = intent.getData();
            if (uri != null) {
                loadFromContentUri(uri);
            }
        } else if (Intent.ACTION_SEND.equals(action)) {
            Uri streamUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (streamUri != null) {
                loadFromContentUri(streamUri);
            } else {
                String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
                if (sharedText != null && !sharedText.trim().isEmpty()) {
                    String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
                    queueDocument(subject != null && !subject.isEmpty() ? subject + ".emd" : getString(R.string.default_shared_name), sharedText);
                }
            }
        }
    }

    private void loadFromContentUri(Uri uri) {
        try {
            String name = queryDisplayName(uri);
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) return;
                String content = readUtf8(in);
                queueDocument(name, content);
            }
        } catch (Exception e) {
            runOnUiThread(() ->
                    Toast.makeText(this, getString(R.string.err_read_file, String.valueOf(e.getMessage())), Toast.LENGTH_SHORT).show());
        }
    }

    private void queueDocument(String name, String content) {
        pendingDocName = name;
        pendingDocContent = content;
        if (pageReady) {
            deliverPendingDocument();
        }
    }

    private void deliverPendingDocument() {
        if (!pageReady || pendingDocContent == null) return;
        final String name = pendingDocName != null ? pendingDocName : getString(R.string.default_doc_name);
        final String content = pendingDocContent;
        pendingDocName = null;
        pendingDocContent = null;

        String js = "if (window.__emdLoadDocument) { window.__emdLoadDocument("
                + JSONObject.quote(name) + ", " + JSONObject.quote(content)
                + "); } else { window.__EMD_INITIAL_DOC__ = { name: "
                + JSONObject.quote(name) + ", content: " + JSONObject.quote(content) + " }; }";

        runOnUiThread(() -> webView.evaluateJavascript(js, null));
    }

    private String queryDisplayName(Uri uri) {
        if ("content".equals(uri.getScheme())) {
            try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    String n = c.getString(0);
                    if (n != null && !n.isEmpty()) return n;
                }
            } catch (Exception ignored) {
            }
        }
        String last = uri.getLastPathSegment();
        return (last != null && !last.isEmpty()) ? last : getString(R.string.default_doc_name);
    }

    private static String readUtf8(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) != -1) {
            out.write(buf, 0, n);
        }
        return out.toString(StandardCharsets.UTF_8);
    }

    private static String guessMime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".md") || path.endsWith(".emd")) return "text/markdown";
        return "application/octet-stream";
    }

    private void shareFileBytes(String rawFileName, byte[] data, String mimeType) {
        try {
            String safeName = rawFileName.replaceAll("[^a-zA-Z0-9._-]", "_");
            if (safeName.isEmpty()) safeName = getString(R.string.default_doc_name);
            File dir = new File(getCacheDir(), "shared");
            if (!dir.exists()) dir.mkdirs();
            File outFile = new File(dir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(data);
            }

            Uri uri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    outFile
            );
            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType(mimeType);
            shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
            shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(shareIntent, getString(R.string.share_chooser_title, safeName)));
        } catch (Exception e) {
            Toast.makeText(this, getString(R.string.err_share_file, String.valueOf(e.getMessage())), Toast.LENGTH_SHORT).show();
        }
    }

    private class EmdBridge {
        @JavascriptInterface
        public boolean isAndroid() {
            return true;
        }

        @JavascriptInterface
        public String getDeviceLocale() {
            return Locale.getDefault().toLanguageTag();
        }

        @JavascriptInterface
        public void hapticTick() {
            runOnUiThread(() -> webView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK));
        }

        @JavascriptInterface
        public void setFullscreen(boolean enabled) {
            runOnUiThread(() -> applyFullscreen(enabled));
        }

        @JavascriptInterface
        public void openFilePicker() {
            runOnUiThread(() -> openDocLauncher.launch(new String[]{
                    "text/markdown",
                    "text/plain",
                    "application/octet-stream",
                    "*/*"
            }));
        }

        @JavascriptInterface
        public void printDocument(String title) {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (pm == null) {
                    Toast.makeText(MainActivity.this, getString(R.string.err_print_unavailable), Toast.LENGTH_SHORT).show();
                    return;
                }
                String jobName = (title != null && !title.trim().isEmpty()) ? title.trim() : getString(R.string.default_print_job);
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(jobName);
                PrintAttributes attrs = new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.NA_LETTER)
                        .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .build();
                pm.print(jobName, adapter, attrs);
            });
        }

        @JavascriptInterface
        public void shareTextFile(String fileName, String content, String mimeType) {
            runOnUiThread(() ->
                    shareFileBytes(
                            fileName,
                            content.getBytes(StandardCharsets.UTF_8),
                            mimeType != null && !mimeType.isEmpty() ? mimeType : "text/markdown"
                    ));
        }

        @JavascriptInterface
        public void shareBase64File(String fileName, String base64, String mimeType) {
            runOnUiThread(() -> {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                shareFileBytes(
                        fileName,
                        bytes,
                        mimeType != null && !mimeType.isEmpty() ? mimeType : "application/octet-stream"
                );
            });
        }
    }
}
