package com.dalilaliyada.app;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private static final String HOME = "https://dalil-aliyada.vercel.app/";
    private static final String VERSION_URL = "https://dalil-aliyada.vercel.app/version.json";
    private static final int FILE_CHOOSER = 1001;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private LinearLayout errorBox, updateBox;
    private TextView updateMsg;
    private long updateDownloadId = -1;
    private int pendingVersionCode = 0;
    private BroadcastReceiver downloadReceiver;

    public class IyadaBridge {
        @JavascriptInterface public int appVersionCode() { return currentVersionCode(); }
        @JavascriptInterface public void checkUpdate() { runOnUiThread(() -> checkForUpdate()); }
    }

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0e7c86"));

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.clearCache(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);
        web.addJavascriptInterface(new IyadaBridge(), "DalilIyadaApp");

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String host = u.getHost() == null ? "" : u.getHost();
                if (host.equals("dalil-aliyada.vercel.app")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) errorBox.setVisibility(View.VISIBLE);
            }
            @Override public void onPageFinished(WebView view, String url) {
                errorBox.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                try { startActivityForResult(params.createIntent(), FILE_CHOOSER); }
                catch (Exception e) { fileCallback = null; return false; }
                return true;
            }
        });
        web.setDownloadListener((url, ua, cd, mime, len) -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));

        errorBox = new LinearLayout(this);
        errorBox.setOrientation(LinearLayout.VERTICAL);
        errorBox.setGravity(android.view.Gravity.CENTER);
        errorBox.setBackgroundColor(Color.parseColor("#0e7c86"));
        errorBox.setVisibility(View.GONE);
        TextView msg = new TextView(this);
        msg.setText("ما كاينش اتصال بالإنترنت\nتحقق من الاتصال وعاود المحاولة");
        msg.setTextColor(Color.WHITE); msg.setTextSize(18);
        msg.setGravity(android.view.Gravity.CENTER);
        Button retry = new Button(this);
        retry.setText("عاود المحاولة");
        retry.setOnClickListener(v -> { errorBox.setVisibility(View.GONE); web.reload(); });
        errorBox.addView(msg); errorBox.addView(retry);
        root.addView(errorBox, new FrameLayout.LayoutParams(-1, -1));

        updateBox = new LinearLayout(this);
        updateBox.setOrientation(LinearLayout.HORIZONTAL);
        updateBox.setGravity(android.view.Gravity.CENTER_VERTICAL);
        updateBox.setBackgroundColor(Color.parseColor("#0a5c66"));
        updateBox.setPadding(24, 16, 24, 16);
        updateBox.setVisibility(View.GONE);
        updateMsg = new TextView(this);
        updateMsg.setTextColor(Color.WHITE); updateMsg.setTextSize(15);
        updateMsg.setLayoutParams(new LinearLayout.LayoutParams(0, -2, 1));
        Button updateBtn = new Button(this);
        updateBtn.setText("حدّث دابا");
        updateBtn.setOnClickListener(v -> installUpdate());
        Button later = new Button(this);
        later.setText("من بعد");
        later.setOnClickListener(v -> updateBox.setVisibility(View.GONE));
        updateBox.addView(updateMsg); updateBox.addView(updateBtn); updateBox.addView(later);
        FrameLayout.LayoutParams up = new FrameLayout.LayoutParams(-1, -2);
        up.gravity = android.view.Gravity.BOTTOM;
        root.addView(updateBox, up);

        setContentView(root);
        web.loadUrl(HOME);
        checkForUpdate();
    }

    private int currentVersionCode() {
        try {
            if (Build.VERSION.SDK_INT >= 28)
                return (int) getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode();
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
        } catch (Exception e) { return 1; }
    }

    private void checkForUpdate() {
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(VERSION_URL).openConnection();
                c.setConnectTimeout(8000); c.setReadTimeout(8000);
                c.setUseCaches(false);
                c.setRequestProperty("Cache-Control", "no-cache");
                BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
                StringBuilder sb = new StringBuilder(); String line;
                while ((line = r.readLine()) != null) sb.append(line);
                JSONObject j = new JSONObject(sb.toString());
                int vc = j.optInt("versionCode", 0);
                String apk = j.optString("apkUrl", "");
                String notes = j.optString("notes", "");
                if (vc > currentVersionCode() && apk.startsWith("https://dalil-aliyada.vercel.app/")) {
                    SharedPreferences prefs = getSharedPreferences("update", MODE_PRIVATE);
                    long savedId = prefs.getLong("downloadId", -1);
                    int savedVc = prefs.getInt("versionCode", 0);
                    pendingVersionCode = vc;
                    if (savedId > 0 && savedVc == vc && downloadStatus(savedId) == DownloadManager.STATUS_SUCCESSFUL) {
                        updateDownloadId = savedId;
                        runOnUiThread(() -> showUpdateReady(notes));
                    } else {
                        startDownload(apk, vc, notes);
                    }
                }
            } catch (Exception ignored) {}
        }).start();
    }

    private void startDownload(String apkUrl, int vc, String notes) {
        runOnUiThread(() -> {
            try {
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(apkUrl));
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_HIDDEN);
                req.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "dalil-aliyada-update.apk");
                updateDownloadId = dm.enqueue(req);
                getSharedPreferences("update", MODE_PRIVATE).edit()
                    .putLong("downloadId", updateDownloadId).putInt("versionCode", vc).apply();
                if (downloadReceiver != null) { try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) {} }
                downloadReceiver = new BroadcastReceiver() {
                    @Override public void onReceive(Context ctx, Intent intent) {
                        long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                        if (id == updateDownloadId && downloadStatus(id) == DownloadManager.STATUS_SUCCESSFUL)
                            showUpdateReady(notes);
                    }
                };
                registerReceiver(downloadReceiver,
                    new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
                    Build.VERSION.SDK_INT >= 33 ? Context.RECEIVER_EXPORTED : 0);
            } catch (Exception ignored) {}
        });
    }

    private int downloadStatus(long id) {
        try {
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            try (Cursor cur = dm.query(new DownloadManager.Query().setFilterById(id))) {
                if (cur != null && cur.moveToFirst())
                    return cur.getInt(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            }
        } catch (Exception ignored) {}
        return -1;
    }

    private void showUpdateReady(String notes) {
        updateMsg.setText("كاينة نسخة جديدة من دليل العيادة" + (notes.isEmpty() ? "" : ": " + notes));
        updateBox.setVisibility(View.VISIBLE);
    }

    private void installUpdate() {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                Toast.makeText(this, "سمح بتثبيت التحديثات من دليل العيادة وعاود ضغط حدّث", Toast.LENGTH_LONG).show();
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getPackageName())));
                return;
            }
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            Uri uri = dm.getUriForDownloadedFile(updateDownloadId);
            if (uri == null) { checkForUpdate(); return; }
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, "ما قدرناش نبداو التثبيت، عاود المحاولة", Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER && fileCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null)
                result = new Uri[]{data.getData()};
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (downloadReceiver != null) { try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) {} }
        super.onDestroy();
    }
}
