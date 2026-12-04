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
import java.util.Locale;
import java.util.Set;

public final class ReaderSpeech {
    private final Activity activity;
    private final WebView view;
    private final TextToSpeech engine;
    private boolean initialized;
    private boolean available;
    private boolean closed;
    private Runnable pending;

    ReaderSpeech(Activity activity, WebView view) {
        this.activity = activity;
        this.view = view;
        engine = new TextToSpeech(activity, status -> view.post(() -> initialize(status)));
    }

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
        Voice voice = available ? findVoice() : null;
        if (voice == null || engine.setVoice(voice) != TextToSpeech.SUCCESS) {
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

    private Voice findVoice() {
        Set<Voice> voices = engine.getVoices();
        if (voices == null) return null;
        return voices.stream().filter(voice -> {
            Locale locale = voice.getLocale();
            return "en".equals(locale.getLanguage()) && "US".equals(locale.getCountry())
                    && !voice.isNetworkConnectionRequired()
                    && (voice.getFeatures() == null || !voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
        }).max(Comparator.comparingInt(Voice::getQuality).thenComparingInt(voice -> -voice.getLatency())).orElse(null);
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
