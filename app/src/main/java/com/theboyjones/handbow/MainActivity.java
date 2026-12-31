package com.theboyjones.handbow;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.HashMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity implements SensorEventListener {
    /** Not a real website: every request to it is answered from the files inside the app. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final int ASK_CAMERA = 7;

    private WebView web;
    private FrameLayout root;
    private int top, bottom;
    private boolean pageReady;
    private SensorManager sensors;
    private Sensor turn;
    private boolean leanOnly;
    private volatile String aimNow = "";
    private PermissionRequest waiting;
    /** Saves are written one at a time, in order, off to one side, so the game never waits for them. */
    private static final ExecutorService DISK = Executors.newSingleThreadExecutor();
    private static final ConcurrentHashMap<String, String> SAVED = new ConcurrentHashMap<String, String>();

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        sensors = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensors != null) {
            turn = sensors.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
            if (turn == null) turn = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (turn == null) { leanOnly = true; turn = sensors.getDefaultSensor(Sensor.TYPE_GRAVITY); }
            if (turn == null) turn = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF161D17);
        web = new WebView(this);
        web.setBackgroundColor(0xFF161D17);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        root.setSystemUiVisibility(flags);
        registerBack();
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                float d = getResources().getDisplayMetrics().density;
                top = Math.round(in.getSystemWindowInsetTop() / d);
                bottom = Math.round(in.getSystemWindowInsetBottom() / d);
                sendInsets();
                return in.consumeSystemWindowInsets();
            }
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return answer(r.getUrl()); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(final PermissionRequest r) {
                runOnUiThread(new Runnable() { @Override public void run() { cameraWanted(r); } });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (waiting == r) waiting = null; }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        web.loadUrl("https://" + HOST + "/index.html");
    }

    /** The game's own files, or a refusal. Nothing is ever fetched from, or sent to, the internet. */
    private WebResourceResponse answer(Uri u) {
        String scheme = u.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme)) return null;
        String p = u.getPath();
        if (HOST.equals(u.getHost()) && p != null && !p.contains("..")) {
            try {
                WebResourceResponse r = new WebResourceResponse(type(p), text(p) ? "utf-8" : null, getAssets().open("www" + p));
                HashMap<String, String> h = new HashMap<String, String>();
                h.put("Cache-Control", "no-store");
                r.setResponseHeaders(h);
                return r;
            } catch (IOException ignored) { }
        }
        WebResourceResponse no = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        no.setStatusCodeAndReasonPhrase(404, "Not here");
        return no;
    }

    private static boolean text(String p) { return p.endsWith(".html") || p.endsWith(".js") || p.endsWith(".css") || p.endsWith(".txt"); }

    private static String type(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".txt")) return "text/plain";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".glb")) return "model/gltf-binary";
        return "application/octet-stream";
    }

    private void cameraWanted(PermissionRequest r) {
        boolean video = false;
        for (String s : r.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(s)) video = true;
        if (!video || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { grant(r); return; }
        if (waiting != null) waiting.deny();
        waiting = r;
        requestPermissions(new String[]{Manifest.permission.CAMERA}, ASK_CAMERA);
    }

    private static void grant(PermissionRequest r) { r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != ASK_CAMERA || waiting == null) return;
        PermissionRequest r = waiting;
        waiting = null;
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) grant(r); else r.deny();
    }

    /** Android 16 stops calling onBackPressed, so use the newer callback where it exists (API 33+). */
    private void registerBack() {
        if (Build.VERSION.SDK_INT < 33) return;
        try {
            Class<?> cb = Class.forName("android.window.OnBackInvokedCallback");
            Object me = Proxy.newProxyInstance(cb.getClassLoader(), new Class<?>[]{cb}, new InvocationHandler() {
                @Override public Object invoke(Object proxy, Method m, Object[] args) {
                    String n = m.getName();
                    if ("onBackInvoked".equals(n)) { onBackPressed(); return null; }
                    if ("equals".equals(n)) return proxy == args[0];
                    if ("hashCode".equals(n)) return System.identityHashCode(proxy);
                    return "toString".equals(n) ? "HandbowBack" : null;
                }
            });
            Object d = Activity.class.getMethod("getOnBackInvokedDispatcher").invoke(this);
            Class.forName("android.window.OnBackInvokedDispatcher").getMethod("registerOnBackInvokedCallback", int.class, cb).invoke(d, 0, me);
        } catch (ReflectiveOperationException ignored) { }
    }

    @Override public void onSensorChanged(SensorEvent e) {
        float[] v = e.values;
        if (leanOnly) { aimNow = v[0] + "," + v[1] + "," + v[2]; return; }
        double w = v.length > 3 ? v[3] : Math.sqrt(Math.max(0, 1 - v[0] * v[0] - v[1] * v[1] - v[2] * v[2]));
        aimNow = v[0] + "," + v[1] + "," + v[2] + "," + (float) w;
    }

    @Override public void onAccuracyChanged(Sensor s, int a) { }

    private void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null && pageReady) web.evaluateJavascript(code, null); } });
    }

    private void sendInsets() { js("HB.insets(" + top + "," + bottom + ")"); }

    // The camera permission box pauses the app for a moment. The page must not treat that as leaving.
    @Override protected void onPause() {
        if (waiting == null) js("HB.onPause()");
        if (sensors != null) sensors.unregisterListener(this);
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (sensors != null && turn != null) sensors.registerListener(this, turn, SensorManager.SENSOR_DELAY_GAME);
        js("HB.onResume()");
    }

    @Override protected void onDestroy() {
        if (web != null) { WebView w = web; web = null; w.destroy(); }
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (!pageReady || web == null) { finish(); return; }
        web.evaluateJavascript("HB.back()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    private File data(String k) { return new File(getFilesDir(), "s_" + k.replaceAll("[^A-Za-z0-9_]", "")); }

    private class Bridge {
        @JavascriptInterface public void ready() {
            runOnUiThread(new Runnable() { @Override public void run() { pageReady = true; sendInsets(); } });
        }
        /** How the phone is turned, "x,y,z,w", or "x,y,z" of gravity on a phone with no turning sensor. */
        @JavascriptInterface public String aim() { return aimNow; }
        @JavascriptInterface public String load(String k) {
            String now = SAVED.get(k);
            if (now != null) return now;
            File f = data(k);
            if (!f.isFile()) return null;
            try {
                FileInputStream in = new FileInputStream(f);
                try {
                    byte[] b = new byte[(int) f.length()];
                    int n = 0, r;
                    while (n < b.length && (r = in.read(b, n, b.length - n)) > 0) n += r;
                    return new String(b, 0, n, "UTF-8");
                } finally { in.close(); }
            } catch (IOException e) { return null; }
        }
        /** Writes to a spare file first, so a crash can never leave a half-written save. */
        @JavascriptInterface public void save(final String k, final String v) {
            if (v == null) return;
            SAVED.put(k, v);
            DISK.execute(new Runnable() { @Override public void run() { write(k, v); } });
        }
        private void write(String k, String v) {
            File f = data(k), t = new File(f.getPath() + ".tmp");
            try {
                FileOutputStream o = new FileOutputStream(t);
                try { o.write(v.getBytes("UTF-8")); o.getFD().sync(); } finally { o.close(); }
                t.renameTo(f);
            } catch (IOException ignored) { t.delete(); }
        }
        @JavascriptInterface public void keepOn(final boolean on) {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } });
        }
        @JavascriptInterface public void haptic(int kind) {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(kind == 2 ? 35 : kind == 1 ? 16 : 7);
        }
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; }
        }
        @JavascriptInterface public void settings() {
            try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); } catch (ActivityNotFoundException ignored) { }
        }
    }
}
