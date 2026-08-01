package com.kidsbrain.games;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * 思维乐园 - 原生壳 Activity
 * 架构：原生壳 + WebView 加载本地游戏页面（assets/www/index.html）
 * 职责：WebView 配置、JS Bridge（进度持久化 / 震动 / 返回主页）、按键处理
 */
public class MainActivity extends Activity {

    public static final String PROGRESS_KEY = "game_progress";
    private WebView webView;
    private SharedPreferences prefs;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PROGRESS_KEY, MODE_PRIVATE);
        setContentView(R.layout.activity_main);

        // 保持屏幕常亮（儿童长时间游玩）
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        webView = findViewById(R.id.webview);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);

        webView.setBackgroundColor(0xFFFFF8E7);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // 仅允许加载本地资源，拦截外部跳转（防广告/防误触）
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() == null ? "" : uri.getScheme();
                if ("file".equals(scheme) || "http".equals(scheme) || "https".equals(scheme)) {
                    return false;
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                // 页面加载中不响应返回键
                setCanGoBackFlag(false);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                setCanGoBackFlag(view.canGoBack());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                // 静默处理资源级错误，避免弹窗打断儿童操作
            }
        });
        webView.setWebChromeClient(new WebChromeClient());

        // JS Bridge：H5 页面通过 window.AndroidBridge.xxx() 调用原生
        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.loadUrl("file:///android_asset/www/index.html");
    }

    /** 标记当前是否处于可返回的 H5 页面层级 */
    private volatile boolean canGoBackFlag = false;

    private void setCanGoBackFlag(boolean v) {
        canGoBackFlag = v;
    }

    /**
     * JS Bridge —— 暴露给 H5 的原生能力
     */
    public class AndroidBridge {

        /** 保存游戏进度：key = 游戏名，value = 已解锁的最高关卡数 */
        @JavascriptInterface
        public void saveProgress(String gameKey, int level) {
            prefs.edit().putInt(gameKey, level).apply();
        }

        /** 读取游戏进度（未通关返回 0） */
        @JavascriptInterface
        public int loadProgress(String gameKey) {
            return prefs.getInt(gameKey, 0);
        }

        /** 清除全部进度 */
        @JavascriptInterface
        public void clearAllProgress() {
            prefs.edit().clear().apply();
        }

        /** 触发手机震动（正确反馈增强，长 30ms 轻震） */
        @JavascriptInterface
        public void vibrate() {
            android.os.Vibrator v = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                try {
                    v.vibrate(30);
                } catch (Exception ignored) {
                }
            }
        }
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            if (webView != null && webView.canGoBack()) {
                webView.goBack();
                return true;
            }
            // H5 已回到主页：再按一次退出
            finish();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
