package com.speakalong.practice;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.util.Comparator;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public final class ReaderSpeech {
    private final Activity activity;
    private final WebView view;
    private final TextToSpeech engine;
    private final boolean recordingEnabled;
    private boolean initialized;
    private boolean available;
    private boolean closed;
    private Runnable pending;
    private boolean allowOnline;
    private volatile String diagnosis = "{}";

    ReaderSpeech(Activity activity, WebView view, boolean recordingEnabled) {
        this.activity = activity;
        this.view = view;
        this.recordingEnabled = recordingEnabled;
        engine = new TextToSpeech(activity, status -> view.post(() -> initialize(status)));
    }

    @JavascriptInterface
    public boolean recordingEnabled() { return recordingEnabled; }

    private void initialize(int status) {
        if (closed) return;
        initialized = true;
        available = status == TextToSpeech.SUCCESS;
        if (available) {
            engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {}
                @Override public void onDone(String id) { event(id, "done"); }
                @Override public void onStop(String id, boolean interrupted) { event(id, "stopped"); }
                @Override public void onError(String id) { event(id, "error"); }
            });
            refreshDiagnosis();
        }
        Runnable request = pending;
        pending = null;
        if (request != null) request.run();
    }

    @JavascriptInterface
    public void speak(String text, double rate, String id) {
        if (id == null || !id.matches("[0-9]{1,12}")) return;
        view.post(() -> {
            Runnable request = () -> speakOnDevice(text, (float) rate, id);
            if (initialized) request.run();
            else pending = request;
        });
    }

    private void speakOnDevice(String text, float rate, String id) {
        if (!available) {
            refreshDiagnosis();
            event(id, "missing");
            return;
        }
        Voice voice = findVoice(allowOnline);
        boolean useDefaultLanguage = false;
        if (voice == null && allowOnline) {
            // Some vendor engines expose no Voice objects but still support
            // setLanguage. Only take this route after the user explicitly
            // allows online/default speech, because it may use the network.
            int language = engine.setLanguage(Locale.US);
            if (language >= TextToSpeech.LANG_AVAILABLE) useDefaultLanguage = true;
        }
        if (voice != null && engine.setVoice(voice) != TextToSpeech.SUCCESS) {
            refreshDiagnosis();
            event(id, "missing");
            return;
        }
        if (voice == null && !useDefaultLanguage) {
            refreshDiagnosis();
            event(id, "missing");
            return;
        }
        if (text == null || text.trim().isEmpty() || text.length() > TextToSpeech.getMaxSpeechInputLength()) {
            event(id, "error");
            return;
        }
        engine.setSpeechRate(rate == 0.8f ? 0.8f : 1.0f);
        if (engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) event(id, "error");
    }

    private boolean isUsableEnglish(Voice voice) {
        Locale locale = voice.getLocale();
        return "en".equals(locale.getLanguage()) && "US".equals(locale.getCountry())
                && (voice.getFeatures() == null || !voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
    }

    private Voice pickVoice(boolean network) {
        Set<Voice> voices;
        try {
            voices = engine.getVoices();
        } catch (RuntimeException error) {
            return null;
        }
        if (voices == null) return null;
        List<Voice> candidates = new ArrayList<>();
        for (Voice voice : voices) {
            if (isUsableEnglish(voice) && voice.isNetworkConnectionRequired() == network) candidates.add(voice);
        }
        return candidates.stream()
                .max(Comparator.comparingInt(Voice::getQuality).thenComparingInt(voice -> -voice.getLatency()))
                .orElse(null);
    }

    private Voice findVoice(boolean includeNetwork) {
        Voice offline = pickVoice(false);
        if (offline != null) return offline;
        return includeNetwork ? pickVoice(true) : null;
    }

    private void refreshDiagnosis() {
        JSONObject info = new JSONObject();
        try {
            info.put("initialized", initialized);
            info.put("available", available);
            if (available) {
                try { info.put("engine", engine.getDefaultEngine()); } catch (RuntimeException ignored) {}
                int offline = 0;
                int network = 0;
                try {
                    Set<Voice> voices = engine.getVoices();
                    if (voices != null) {
                        for (Voice voice : voices) {
                            if (!isUsableEnglish(voice)) continue;
                            if (voice.isNetworkConnectionRequired()) network += 1;
                            else offline += 1;
                        }
                    }
                } catch (RuntimeException ignored) {}
                boolean legacy = false;
                if (offline == 0) {
                    try {
                        int language = engine.setLanguage(Locale.US);
                        if (language >= TextToSpeech.LANG_AVAILABLE) {
                            Voice selected = engine.getVoice();
                            if (selected == null) legacy = true;
                            else if (selected.isNetworkConnectionRequired()) {
                                if (network == 0) network = 1;
                            } else if (isUsableEnglish(selected)) {
                                offline = 1;
                            }
                        }
                    } catch (RuntimeException ignored) {}
                }
                info.put("offline", offline);
                info.put("network", network);
                info.put("legacy", legacy);
            }
        } catch (Exception ignored) {}
        diagnosis = info.toString();
    }

    @JavascriptInterface
    public String diagnose() {
        return diagnosis;
    }

    @JavascriptInterface
    public void setAllowOnline(boolean allow) {
        view.post(() -> allowOnline = allow);
    }

    @JavascriptInterface
    public void stop() { view.post(this::stopNow); }

    void stopNow() {
        pending = null;
        if (available && !closed) engine.stop();
    }

    @JavascriptInterface
    public void openSettings() {
        view.post(() -> {
            if (closed) return;
            try {
                activity.startActivity(new Intent("com.android.settings.TTS_SETTINGS"));
            } catch (ActivityNotFoundException error) {
                activity.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
            }
        });
    }

    private void event(String id, String name) {
        view.post(() -> {
            if (!closed) view.evaluateJavascript("window.readerSpeechEvent && window.readerSpeechEvent("
                    + JSONObject.quote(id) + "," + JSONObject.quote(name) + ")", null);
        });
    }

    void close() {
        stopNow();
        closed = true;
        engine.shutdown();
    }
}
