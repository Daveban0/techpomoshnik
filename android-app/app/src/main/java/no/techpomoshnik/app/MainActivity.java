package no.techpomoshnik.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String SITE_BASE_URL = "https://appassets.androidplatform.net/assets/site/";
    private static final String START_URL = SITE_BASE_URL + "index.html";
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String SAVED_URL = "saved_internal_url";

    private WebView webView;
    private ProgressBar progressBar;
    private LinearLayout bottomNavigation;
    private final List<LinearLayout> bottomNavItems = new ArrayList<>();
    private final List<TextView> bottomNavIcons = new ArrayList<>();
    private final List<TextView> bottomNavLabels = new ArrayList<>();
    private WebViewAssetLoader assetLoader;
    private boolean lightTheme;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(16, 35, 76));
        getWindow().setNavigationBarColor(Color.rgb(11, 18, 32));
        getWindow().getDecorView().setSystemUiVisibility(0);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        FrameLayout layout = new FrameLayout(this);
        layout.setBackgroundColor(Color.rgb(8, 14, 28));

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.GONE);
        progressBar.setProgressTintList(ColorStateList.valueOf(Color.rgb(77, 127, 255)));
        progressBar.setIndeterminateTintList(ColorStateList.valueOf(Color.rgb(77, 127, 255)));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(8, 14, 28));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setHorizontalScrollBarEnabled(false);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportZoom(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }
        webView.addJavascriptInterface(new NativeBridge(), "TechPomoshnikAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return assetLoader.shouldInterceptRequest(Uri.parse(url));
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                updateBottomNavigation(url);
                super.onPageStarted(view, url, favicon);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                updateBottomNavigation(url);
                view.evaluateJavascript("window.localStorage.getItem('techpomoshnik-theme') || 'dark'", value -> {
                    boolean light = "\"light\"".equals(value);
                    applyBottomNavigationTheme(light);
                });
                super.onPageFinished(view, url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutsideApp(request.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutsideApp(Uri.parse(url));
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }
        });
        // Keep page progress and native navigation as overlays so page changes never
        // resize the WebView or recreate the bottom buttons during a tab transition.
        layout.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        layout.addView(progressBar, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP));
        bottomNavigation = buildBottomNavigation();
        layout.addView(bottomNavigation, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(78), Gravity.BOTTOM));
        setContentView(layout);

        String initialUrl = START_URL;
        if (savedInstanceState != null) {
            String previous = savedInstanceState.getString(SAVED_URL);
            if (previous != null && previous.startsWith(START_URL.substring(0, START_URL.lastIndexOf('/') + 1))) {
                initialUrl = previous;
            }
        }
        webView.loadUrl(initialUrl);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    () -> handleBack());
        }
    }

    private LinearLayout buildBottomNavigation() {
        LinearLayout navigation = new LinearLayout(this);
        navigation.setOrientation(LinearLayout.HORIZONTAL);
        navigation.setGravity(Gravity.CENTER_VERTICAL);
        navigation.setElevation(dp(10));
        bottomNavigation = navigation;

        String[] symbols = {"⌂", "⌕", "▦", "▣", "⋯"};
        for (int index = 0; index < symbols.length; index++) {
            final int itemIndex = index;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER);
            item.setClickable(true);
            item.setFocusable(true);
            item.setPadding(dp(2), 0, dp(2), 0);

            TextView symbol = new TextView(this);
            symbol.setText(symbols[index]);
            symbol.setTextSize(23);
            symbol.setGravity(Gravity.CENTER);
            symbol.setIncludeFontPadding(false);
            TextView label = new TextView(this);
            label.setTextSize(10);
            label.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
            label.setGravity(Gravity.CENTER);
            label.setSingleLine(true);
            label.setIncludeFontPadding(false);

            item.addView(symbol, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, dp(29)));
            item.addView(label, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(17)));
            item.setOnClickListener(view -> {
                if (itemIndex == 4) {
                    webView.evaluateJavascript(
                            "document.querySelectorAll('.app-tab')[4]?.click()", null);
                } else {
                    String[] destinations = {"index.html", "diagnostics.html", "apps.html", "devices.html"};
                    updateBottomNavigation(SITE_BASE_URL + destinations[itemIndex]);
                    webView.loadUrl(SITE_BASE_URL + destinations[itemIndex]);
                }
            });
            navigation.addView(item, new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.MATCH_PARENT, 1f));
            bottomNavItems.add(item);
            bottomNavIcons.add(symbol);
            bottomNavLabels.add(label);
        }
        applyBottomNavigationTheme(false);
        updateBottomNavigation(START_URL);
        return navigation;
    }

    private void updateBottomNavigation(String url) {
        if (bottomNavigation == null) return;
        String normalizedUrl = url == null ? "" : url.toLowerCase(Locale.ROOT);
        boolean english = normalizedUrl.contains("/assets/site/en/");
        int selected = normalizedUrl.endsWith("/diagnostics.html") ? 1
                : normalizedUrl.endsWith("/apps.html") ? 2
                : normalizedUrl.endsWith("/devices.html") ? 3 : 0;
        String[][] labels = english
                ? new String[][] {{"Home", "⌂"}, {"Diagnose", "⌕"}, {"Apps", "▦"}, {"Devices", "▣"}, {"More", "⋯"}}
                : new String[][] {{"Главная", "⌂"}, {"Диагн.", "⌕"}, {"Прилож.", "▦"}, {"Устройства", "▣"}, {"Ещё", "⋯"}};
        int activeColor = lightTheme ? Color.rgb(37, 99, 235) : Color.rgb(109, 152, 255);
        int idleColor = lightTheme ? Color.rgb(115, 129, 153) : Color.rgb(136, 150, 175);
        for (int index = 0; index < bottomNavItems.size(); index++) {
            boolean active = index == selected;
            bottomNavItems.get(index).setSelected(active);
            bottomNavItems.get(index).setContentDescription(labels[index][0]);
            bottomNavIcons.get(index).setText(labels[index][1]);
            bottomNavLabels.get(index).setText(labels[index][0]);
            int color = active ? activeColor : idleColor;
            bottomNavIcons.get(index).setTextColor(color);
            bottomNavLabels.get(index).setTextColor(color);
        }
    }

    private void applyBottomNavigationTheme(boolean light) {
        lightTheme = light;
        if (bottomNavigation == null) return;
        int background = light ? Color.WHITE : Color.rgb(13, 22, 41);
        int border = light ? Color.rgb(219, 227, 238) : Color.rgb(42, 56, 82);
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(background);
        drawable.setStroke(dp(1), border);
        bottomNavigation.setBackground(drawable);
        int systemBarColor = light && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? Color.WHITE : Color.rgb(11, 18, 32);
        getWindow().setNavigationBarColor(systemBarColor);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getWindow().getDecorView().setSystemUiVisibility(
                    light ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        }
        updateBottomNavigation(webView == null ? START_URL : webView.getUrl());
    }

    private final class NativeBridge {
        @JavascriptInterface
        public boolean usesNativeBottomNavigation() {
            return true;
        }

        @JavascriptInterface
        public void setTheme(String theme) {
            runOnUiThread(() -> applyBottomNavigationTheme("light".equals(theme)));
        }

        @JavascriptInterface
        public void setTextZoom(int percentage) {
            if (percentage < 90 || percentage > 130 || percentage % 10 != 0) return;
            runOnUiThread(() -> {
                if (webView != null) webView.getSettings().setTextZoom(percentage);
            });
        }

        @JavascriptInterface
        public void shareGuide(String title, String url) {
            Uri sharedUri = publicShareUri(url);
            if (sharedUri == null) return;
            String safeTitle = safeShareText(title, "TechПомощник", 240);
            String chooserTitle = sharedUri.getPath() != null && sharedUri.getPath().contains("/en/")
                    ? "Share guide" : "Поделиться инструкцией";
            launchShareChooser(safeTitle, safeTitle + "\n" + sharedUri, chooserTitle);
        }

        @JavascriptInterface
        public void shareDiagnostic(String title, String message, String url) {
            Uri sharedUri = publicShareUri(url);
            if (sharedUri == null) return;
            String safeTitle = safeShareText(title, "TechПомощник", 240);
            String safeMessage = safeShareText(message, "", 4000);
            String content = safeTitle + (safeMessage.isEmpty() ? "" : "\n" + safeMessage)
                    + "\n" + sharedUri;
            String chooserTitle = sharedUri.getPath() != null && sharedUri.getPath().contains("/en/")
                    ? "Share diagnostic" : "Поделиться проверкой";
            launchShareChooser(safeTitle, content, chooserTitle);
        }

        private Uri publicShareUri(String url) {
            Uri sharedUri = Uri.parse(url == null ? "" : url);
            if (!"https".equals(sharedUri.getScheme())
                    || !"daveban0.github.io".equalsIgnoreCase(sharedUri.getHost())) return null;
            return sharedUri;
        }

        private String safeShareText(String value, String fallback, int maxLength) {
            if (value == null || value.trim().isEmpty()) return fallback;
            String trimmed = value.trim();
            return trimmed.substring(0, Math.min(trimmed.length(), maxLength));
        }

        private void launchShareChooser(String title, String text, String chooserTitle) {
            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType("text/plain");
            shareIntent.putExtra(Intent.EXTRA_SUBJECT, title);
            shareIntent.putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(shareIntent, chooserTitle)));
        }
    }

    private boolean openOutsideApp(Uri uri) {
        if (ASSET_HOST.equals(uri.getHost()) && "https".equals(uri.getScheme())) {
            return false;
        }
        String scheme = uri.getScheme();
        if (scheme == null || !(scheme.equals("https") || scheme.equals("http")
                || scheme.equals("mailto") || scheme.equals("tel"))) {
            return true;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException exception) {
            Toast.makeText(this, "Не удалось открыть ссылку", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    private void handleBack() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            finish();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (Build.VERSION.SDK_INT < 33) {
            handleBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null && webView.getUrl() != null
                && webView.getUrl().startsWith(START_URL.substring(0, START_URL.lastIndexOf('/') + 1))) {
            outState.putString(SAVED_URL, webView.getUrl());
        }
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
