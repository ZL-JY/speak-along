package com.speakalong.practice;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String READER_PAGE = "https://" + HOST + "/assets/reader.html";
    private static final String LIBRARY_PAGE = "file:///android_asset/index.html";
    private WebView practice;
    private ReaderSpeech speech;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        int background = Color.rgb(248, 247, 241);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(background);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        practice = new WebView(this);
        practice.setBackgroundColor(background);
        practice.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings settings = practice.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // A tap starts the guide. Its following clips play after a timed practice pause.
        settings.setMediaPlaybackRequiresUserGesture(false);
        speech = new ReaderSpeech(this, practice);
        practice.addJavascriptInterface(speech, "ReaderVoice");
        practice.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (READER_PAGE.equals(url.toString()) || LIBRARY_PAGE.equals(url.toString())) return false;
                if ("file:///android_asset/reader.html".equals(url.toString())) {
                    speech.stopNow();
                    view.loadUrl(READER_PAGE);
                } else if (isAppOrigin(url) && "/assets/index.html".equals(url.getPath())) {
                    // Keep the original file origin for saved example progress and favorites.
                    speech.stopNow();
                    view.loadUrl(LIBRARY_PAGE);
                } else if (request.isForMainFrame() && request.hasGesture() && isNewsSource(url)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url));
                    } catch (ActivityNotFoundException ignored) {}
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!isAppOrigin(url)) return null;
                String path = url.getPath();
                if (!"GET".equals(request.getMethod()) || path == null || !path.startsWith("/assets/")
                        || !path.matches("[a-zA-Z0-9/._-]+") || path.contains("..")) return notFound();
                return openAsset(path.substring("/assets/".length()));
            }
        });

        root.addView(practice, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        practice.loadUrl(READER_PAGE);
    }

    private static boolean isAppOrigin(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost()) && url.getPort() == -1;
    }

    private static boolean isNewsSource(Uri url) {
        return "https".equals(url.getScheme());
    }

    private WebResourceResponse openAsset(String file) {
        try {
            InputStream stream = getAssets().open(file, AssetManager.ACCESS_STREAMING);
            return new WebResourceResponse(mime(file), null, 200, "OK",
                    Collections.singletonMap("Content-Length", Integer.toString(stream.available())), stream);
        } catch (IOException error) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), null);
    }

    private static String mime(String file) {
        if (file.endsWith(".html")) return "text/html";
        if (file.endsWith(".css")) return "text/css";
        if (file.endsWith(".js") || file.endsWith(".mjs")) return "text/javascript";
        if (file.endsWith(".json")) return "application/json";
        if (file.endsWith(".webmanifest")) return "application/manifest+json";
        if (file.endsWith(".png")) return "image/png";
        if (file.endsWith(".dict")) return "text/plain";
        if (file.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    @Override
    protected void onPause() {
        speech.stopNow();
        practice.evaluateJavascript("window.dispatchEvent(new Event('speak-app-paused'))", null);
        practice.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        practice.onResume();
    }

    @Override
    protected void onDestroy() {
        speech.close();
        ((FrameLayout) practice.getParent()).removeView(practice);
        practice.destroy();
        super.onDestroy();
    }
}
