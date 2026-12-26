package line.nihongo;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Hosts the bundled web app and lends it what a page cannot do alone: LAN access, system voice, speech recognition. */
public class MainActivity extends Activity {
    private static final String HOST = "nihongo-line.localhost";
    private static final int PORT = 5858, MIC = 1;
    private final ExecutorService io = Executors.newFixedThreadPool(3);
    private final Map<String, String> speaking = new ConcurrentHashMap<>();
    private final List<String> micWaiting = new ArrayList<>();
    private WebView web;
    private FrameLayout frame;
    private TextToSpeech tts;
    private volatile int ttsState = 0;   // 0 starting, 1 Japanese ready, -1 unavailable
    private SpeechRecognizer recognizer;
    private int topInset = 0, sky = Color.parseColor("#86CBEB"), paper = Color.parseColor("#FFFEFA");

    /** Sky behind the status bar, tab-bar paper behind the navigation bar. */
    private void paintBars() {
        android.graphics.drawable.LayerDrawable d = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[]{new android.graphics.drawable.ColorDrawable(paper), new android.graphics.drawable.ColorDrawable(sky)});
        d.setLayerGravity(1, android.view.Gravity.TOP); d.setLayerHeight(1, topInset);
        frame.setBackground(d);
        if (android.os.Build.VERSION.SDK_INT < 35) { getWindow().setStatusBarColor(sky); getWindow().setNavigationBarColor(paper); }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#FFF5E1"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        frame = new FrameLayout(this);   // a WebView ignores its own padding, so the frame carries the insets
        frame.addView(web);
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((v, in) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom); topInset = b.top; paintBars();
                return WindowInsets.CONSUMED;
            }
            return v.onApplyWindowInsets(in);
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "JapNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String scheme = r.getUrl().getScheme();
                if ("blob".equals(scheme) || "data".equals(scheme)) return null;
                return HOST.equals(r.getUrl().getHost()) ? asset(r.getUrl()) : blocked();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                boolean ours = HOST.equals(r.getOrigin().getHost()) && r.getResources().length == 1 && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r.getResources()[0]);
                if (ours && micAllowed()) r.grant(r.getResources()); else r.deny();
            }
        });
        tts = new TextToSpeech(this, st -> {
            if (tts == null) { ttsState = -1; return; }   // no engine installed: called from the constructor itself
            int l = st == TextToSpeech.SUCCESS ? tts.setLanguage(Locale.JAPAN) : TextToSpeech.LANG_NOT_SUPPORTED;
            ttsState = l >= TextToSpeech.LANG_AVAILABLE ? 1 : -1;
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { end(id); }
                @Override public void onError(String id) { end(id); }
                @Override public void onStop(String id, boolean interrupted) { end(id); }
                private void end(String id) { if (speaking.remove(id) != null) reply(id, "true"); }
            });
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/index.html");
    }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { super.onPause(); tts.stop(); web.evaluateJavascript("document.querySelectorAll('audio').forEach(a=>a.pause())", null); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { tts.shutdown(); if (recognizer != null) recognizer.destroy(); io.shutdownNow(); web.destroy(); super.onDestroy(); }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    // ---------- bundled files
    private static WebResourceResponse blocked() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0])); }
    private WebResourceResponse asset(Uri u) {
        String p = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
        String x = p.substring(p.lastIndexOf('.') + 1), type;
        switch (x) {
            case "html": type = "text/html"; break;
            case "js": type = "text/javascript"; break;
            case "css": type = "text/css"; break;
            case "json": type = "application/json"; break;
            case "png": type = "image/png"; break;
            case "woff2": type = "font/woff2"; break;
            case "mp3": type = "audio/mpeg"; break;
            default: type = "application/octet-stream";
        }
        try { return new WebResourceResponse(type, type.startsWith("text") || x.equals("json") ? "utf-8" : null, 200, "OK", Collections.emptyMap(), getAssets().open("web" + p)); }
        catch (IOException e) { return blocked(); }
    }

    // ---------- replies to the page
    private void reply(String id, String json) { call(id, true, json); }
    private void fail(String id, String message) { call(id, false, message); }
    private void call(String id, boolean ok, String payload) { runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("__jap(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(payload) + ")", null); }); }
    private boolean micAllowed() { return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED; }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code != MIC) return;
        for (String id : micWaiting) if (micAllowed()) reply(id, "true"); else fail(id, "Micro refusé. Autorisez-le dans les réglages d’Android.");
        micWaiting.clear();
    }

    private class Bridge {
        @JavascriptInterface public void http(String id, String method, String url, String headers, String body) {
            io.execute(() -> {
                HttpURLConnection c = null;
                try {
                    URL u = new URL(url);
                    if (!u.getProtocol().equals("http") && !u.getProtocol().equals("https")) throw new IOException("protocol");
                    c = (HttpURLConnection) u.openConnection();
                    c.setConnectTimeout(4000); c.setReadTimeout(20000); c.setRequestMethod(method); c.setInstanceFollowRedirects(false);
                    JSONObject h = new JSONObject(headers);
                    for (Iterator<String> k = h.keys(); k.hasNext(); ) { String n = k.next(); c.setRequestProperty(n, h.getString(n)); }
                    if (!body.isEmpty()) { c.setDoOutput(true); c.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8)); }
                    int status = c.getResponseCode();
                    InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
                    ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384];
                    if (in != null) for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                    reply(id, new JSONObject().put("status", status).put("text", o.toString("UTF-8")).toString());
                } catch (IOException | JSONException | RuntimeException e) { fail(id, "PC injoignable. Vérifiez qu’il est allumé et sur le même Wi-Fi."); }
                finally { if (c != null) c.disconnect(); }
            });
        }
        /** Asks the local network which PC runs the server. */
        @JavascriptInterface public void discover(String id) {
            io.execute(() -> {
                try (DatagramSocket s = new DatagramSocket()) {
                    s.setBroadcast(true); s.setSoTimeout(700);
                    byte[] ask = "nihongo-line?".getBytes(StandardCharsets.UTF_8);
                    List<InetAddress> to = new ArrayList<>(); to.add(InetAddress.getByName("255.255.255.255"));
                    for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces()))
                        if (n.isUp() && !n.isLoopback()) for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) to.add(a.getBroadcast());
                    for (int t = 0; t < 5; t++) {
                        for (InetAddress a : to) try { s.send(new DatagramPacket(ask, ask.length, a, PORT)); } catch (IOException ignored) { }
                        DatagramPacket p = new DatagramPacket(new byte[64], 64);
                        try { s.receive(p); } catch (SocketTimeoutException e) { continue; }
                        String m = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                        if (m.matches("nihongo-line!\\d{2,5}")) { reply(id, JSONObject.quote("http://" + p.getAddress().getHostAddress() + ":" + m.substring(13))); return; }
                    }
                    fail(id, "PC introuvable");
                } catch (IOException e) { fail(id, "PC introuvable"); }
            });
        }
        @JavascriptInterface public void speak(String id, String text, float rate) {
            if (ttsState != 1) { fail(id, "Aucune voix japonaise sur ce téléphone. Installez-la depuis Profil, « Régler la voix d’Android »."); return; }
            tts.setSpeechRate(rate); speaking.put(id, "");
            if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) { speaking.remove(id); fail(id, "La voix d’Android n’a pas répondu."); }
        }
        @JavascriptInterface public void stopSpeak() { tts.stop(); }
        @JavascriptInterface public void openVoiceSettings() {
            runOnUiThread(() -> { try { startActivity(new Intent("com.android.settings.TTS_SETTINGS")); } catch (ActivityNotFoundException e) { startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS)); } });
        }
        @JavascriptInterface public void askMic(String id) {
            runOnUiThread(() -> { if (micAllowed()) reply(id, "true"); else { micWaiting.add(id); requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC); } });
        }
        /** Leaves the app for a YouTube address, and for nothing else. */
        @JavascriptInterface public void openVideo(String url) {
            Uri u = Uri.parse(url);
            if (!"https".equals(u.getScheme()) || !"www.youtube.com".equals(u.getHost())) return;
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); }
                catch (ActivityNotFoundException e) { android.widget.Toast.makeText(MainActivity.this, "Aucune application ne peut ouvrir YouTube sur ce téléphone.", android.widget.Toast.LENGTH_LONG).show(); }
            });
        }
        /** Follows the colour theme of the page. */
        @JavascriptInterface public void setColors(boolean dark, String top, String bottom, String page) {
            runOnUiThread(() -> {
                int c;
                try { sky = Color.parseColor(top); paper = Color.parseColor(bottom); c = Color.parseColor(page); } catch (IllegalArgumentException e) { return; }
                paintBars();
                web.setBackgroundColor(c); getWindow().getDecorView().setBackgroundColor(c);
                if (android.os.Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
                    int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    getWindow().getInsetsController().setSystemBarsAppearance(dark ? 0 : m, m);
                }
            });
        }
        @JavascriptInterface public void listen(String id) {
            runOnUiThread(() -> {
                if (!micAllowed()) { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC); fail(id, "Autorisez le micro, puis recommencez."); return; }
                if (!SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) { fail(id, "Ce téléphone n’a pas de reconnaissance vocale."); return; }
                if (recognizer != null) recognizer.destroy();
                recognizer = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
                recognizer.setRecognitionListener(new RecognitionListener() {
                    @Override public void onResults(Bundle b) {
                        ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (r == null || r.isEmpty()) fail(id, "Rien n’a été reconnu. Parlez plus près du micro."); else reply(id, new JSONArray(r).toString());
                    }
                    @Override public void onError(int e) {
                        boolean lang = e == 12 || e == 13;   // language not supported / not downloaded
                        fail(id, lang ? "Le japonais hors ligne n’est pas installé pour la reconnaissance vocale." : e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || e == SpeechRecognizer.ERROR_SERVER ? "La reconnaissance vocale demande Internet, ou le japonais hors ligne dans les réglages vocaux d’Android." : "Rien n’a été reconnu. Parlez plus près du micro.");
                    }
                    @Override public void onReadyForSpeech(Bundle b) { } @Override public void onBeginningOfSpeech() { } @Override public void onRmsChanged(float v) { }
                    @Override public void onBufferReceived(byte[] b) { } @Override public void onEndOfSpeech() { } @Override public void onPartialResults(Bundle b) { } @Override public void onEvent(int t, Bundle b) { }
                });
                recognizer.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ja-JP").putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5));
            });
        }
    }
}
