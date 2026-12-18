package no.techpomoshnik.app;

import android.Manifest;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.pm.PackageManager;
import android.content.pm.ProviderInfo;
import android.database.Cursor;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Process;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.PathInterpolator;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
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

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

import java.util.ArrayList;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.List;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String SITE_BASE_URL = "https://appassets.androidplatform.net/assets/site/";
    private static final String START_URL = SITE_BASE_URL + "index.html";
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String SAVED_URL = "saved_internal_url";

    private WebView webView;
    private ProgressBar progressBar;
    private BottomNavigationView bottomNavigation;
    private final List<LinearLayout> bottomNavItems = new ArrayList<>();
    private final List<NavIconView> bottomNavIcons = new ArrayList<>();
    private final List<TextView> bottomNavLabels = new ArrayList<>();
    private WebViewAssetLoader assetLoader;
    private boolean lightTheme;
    private boolean activityVisible;
    private static final int BACKUP_PICKER = 4081;
    private int pageGeneration;
    private final ExecutorService documentIo = Executors.newSingleThreadExecutor();
    private BackupRequest backupRequest;
    private boolean backupFileBusy;
    private static final int INSPECT_FILE_PICKER = 4082;
    private final ExecutorService fileInspector = Executors.newSingleThreadExecutor();
    private InspectRequest inspectPicker;
    private Uri inspectedDocument;
    private Long inspectedLength;
    private boolean inspectBusy;
    private long inspectRevision;
    private static final int CAPTURE_PERMISSION = 4083;
    private CaptureRequest pendingCapture;

    private static final class CaptureRequest {
        final PermissionRequest request;
        final int generation;
        final String resource;
        final String permission;

        CaptureRequest(PermissionRequest request, int generation, String resource, String permission) {
            this.request = request;
            this.generation = generation;
            this.resource = resource;
            this.permission = permission;
        }
    }

    private static final class InspectRequest {
        final String id;
        final int generation;
        final long revision;
        final JavaScriptReplyProxy channel;
        InspectRequest(String id, int generation, long revision, JavaScriptReplyProxy channel) {
            this.id = id;
            this.generation = generation;
            this.revision = revision;
            this.channel = channel;
        }
    }

    private static final class FileMetadata {
        final String name;
        final Long length;
        final byte[] prefix;
        FileMetadata(String name, Long length, byte[] prefix) {
            this.name = name;
            this.length = length;
            this.prefix = prefix;
        }
    }

    private static final class BackupRequest {
        final String id;
        final boolean saving;
        final String pendingText;
        final JavaScriptReplyProxy channel;
        final int generation;

        BackupRequest(String id, boolean saving, String text, JavaScriptReplyProxy channel, int generation) {
            this.id = id;
            this.saving = saving;
            this.pendingText = text;
            this.channel = channel;
            this.generation = generation;
        }
    }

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
        connectBackupDocuments();
        connectLocalFiles();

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
                pageGeneration++;
                denyPendingCapture();
                // A previously selected grant may never be reused across pages.
                inspectPicker = null;
                discardInspectedDocument();
                updateBottomNavigation(url);
                super.onPageStarted(view, url, favicon);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                updateBottomNavigation(url);
                view.evaluateJavascript("document.documentElement.dataset.theme || 'dark'", value -> {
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
            public void onPermissionRequest(PermissionRequest request) {
                handleCaptureRequest(request);
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingCapture != null && pendingCapture.request == request) pendingCapture = null;
            }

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
                ViewGroup.LayoutParams.MATCH_PARENT, dp(66), Gravity.BOTTOM));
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

    private BottomNavigationView buildBottomNavigation() {
        BottomNavigationView navigation = new BottomNavigationView();
        navigation.setOrientation(LinearLayout.HORIZONTAL);
        navigation.setGravity(Gravity.CENTER_VERTICAL);
        navigation.setElevation(dp(10));
        bottomNavigation = navigation;

        for (int index = 0; index < 5; index++) {
            final int itemIndex = index;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER);
            item.setClickable(true);
            item.setFocusable(true);
            item.setPadding(dp(2), 0, dp(2), 0);
            item.setForeground(tabFeedback());

            NavIconView symbol = new NavIconView(index);
            symbol.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            TextView label = new TextView(this);
            label.setTextSize(10);
            label.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
            label.setGravity(Gravity.CENTER);
            label.setSingleLine(true);
            label.setEllipsize(TextUtils.TruncateAt.END);
            label.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            label.setIncludeFontPadding(false);

            item.addView(symbol, new LinearLayout.LayoutParams(
                    dp(44), dp(29)));
            item.addView(label, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            item.setOnClickListener(view -> {
                if (itemIndex == 4) {
                    webView.evaluateJavascript(
                            "document.querySelectorAll('.app-tab')[4]?.click()", null);
                } else {
                    String[] destinations = {"index.html", "diagnostics.html", "apps.html", "devices.html"};
                    String current = webView.getUrl();
                    String localePrefix = current != null && current.startsWith(SITE_BASE_URL + "en/") ? "en/" : "";
                    String next = SITE_BASE_URL + localePrefix + destinations[itemIndex];
                    updateBottomNavigation(next);
                    webView.loadUrl(next);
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
        String normalizedUrl = url == null ? "" : Uri.parse(url).getPath();
        if (normalizedUrl == null) normalizedUrl = "";
        boolean english = normalizedUrl.contains("/assets/site/en/");
        int selected = (normalizedUrl.endsWith("/diagnostics.html")
                || normalizedUrl.endsWith("/connection-help.html") || normalizedUrl.endsWith("/tools.html")) ? 1
                : normalizedUrl.endsWith("/apps.html") ? 2
                : normalizedUrl.endsWith("/devices.html") ? 3 : 0;
        String[][] labels = english
                ? new String[][] {{"Home", "Home"}, {"Tests", "Diagnostics"}, {"Apps", "Apps"}, {"Devices", "Devices"}, {"More", "More"}}
                : new String[][] {{"Главная", "Главная"}, {"Тесты", "Диагностика"}, {"Прилож.", "Приложения"}, {"Устройства", "Устройства"}, {"Ещё", "Ещё"}};
        int activeColor = lightTheme ? Color.rgb(30, 70, 168) : Color.rgb(177, 201, 255);
        int idleColor = lightTheme ? Color.rgb(67, 83, 107) : Color.rgb(174, 188, 210);
        int indicator = lightTheme ? Color.rgb(233, 239, 255) : Color.rgb(36, 54, 80);
        bottomNavigation.selectTab(selected, indicator);
        for (int index = 0; index < bottomNavItems.size(); index++) {
            boolean active = index == selected;
            bottomNavItems.get(index).setSelected(active);
            bottomNavItems.get(index).setContentDescription(labels[index][1]);
            bottomNavLabels.get(index).setText(labels[index][0]);
            int color = active ? activeColor : idleColor;
            bottomNavIcons.get(index).applyColor(color);
            bottomNavLabels.get(index).setTextColor(color);
        }
    }

    private RippleDrawable tabFeedback() {
        GradientDrawable mask = new GradientDrawable();
        mask.setColor(Color.WHITE);
        mask.setCornerRadius(dp(16));
        int color = lightTheme ? Color.rgb(30, 70, 168) : Color.rgb(177, 201, 255);
        // Press and keyboard feedback remain visible without motion.
        return new RippleDrawable(ColorStateList.valueOf((color & 0x00ffffff) | 0x26000000), null, mask);
    }

    private boolean canAnimateNavigation() {
        if (!activityVisible || bottomNavigation == null || !bottomNavigation.isShown()
                || !bottomNavigation.isLaidOut()) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) return ValueAnimator.areAnimatorsEnabled();
        return Settings.Global.getFloat(getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f;
    }

    private final class BottomNavigationView extends LinearLayout {
        private final Paint indicatorPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private ValueAnimator slide;
        private float position;
        private float stretch;
        private int selectedTab = -1;

        BottomNavigationView() {
            super(MainActivity.this);
            setWillNotDraw(false);
        }

        void selectTab(int tab, int color) {
            indicatorPaint.setColor(color);
            if (tab == selectedTab) {
                if (!canAnimateNavigation()) finishMotion();
                invalidate();
                return;
            }

            boolean animate = selectedTab >= 0 && canAnimateNavigation();
            selectedTab = tab;
            cancelSlide();
            if (!animate || Math.abs(position - tab) < .01f) {
                finishMotion();
                return;
            }

            final float from = position;
            slide = ValueAnimator.ofFloat(0f, 1f);
            slide.setDuration(320);
            slide.setInterpolator(new PathInterpolator(.22f, .68f, .2f, 1f));
            slide.addUpdateListener(animation -> {
                float fraction = (float) animation.getAnimatedValue();
                position = from + (tab - from) * fraction;
                stretch = (float) Math.sin(Math.PI * fraction);
                invalidate();
            });
            slide.start();
        }

        private void cancelSlide() {
            if (slide != null) {
                slide.cancel();
                slide.removeAllUpdateListeners();
                slide = null;
            }
        }

        void finishMotion() {
            cancelSlide();
            position = selectedTab;
            stretch = 0f;
            invalidate();
        }

        private float iconCenter(int index) {
            LinearLayout item = bottomNavItems.get(index);
            NavIconView icon = bottomNavIcons.get(index);
            return item.getLeft() + icon.getLeft() + icon.getWidth() / 2f;
        }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            if (selectedTab < 0 || bottomNavItems.isEmpty()) return;
            int left = Math.min((int) position, bottomNavItems.size() - 1);
            int right = Math.min(left + 1, bottomNavItems.size() - 1);
            float start = iconCenter(left);
            float center = start + (iconCenter(right) - start) * (position - left);
            NavIconView icon = bottomNavIcons.get(selectedTab);
            float top = bottomNavItems.get(selectedTab).getTop() + icon.getTop() + dp(1);
            float radius = (icon.getHeight() - dp(2)) / 2f;
            if (radius <= 0f) return;
            float half = icon.getWidth() / 2f + dp(10) * stretch;
            canvas.drawRoundRect(center - half, top, center + half, top + 2 * radius,
                    radius, radius, indicatorPaint);
        }

        @Override
        protected void onDetachedFromWindow() {
            finishMotion();
            super.onDetachedFromWindow();
        }
    }

    private final class NavIconView extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        private final int type;
        private int ink;

        NavIconView(int type) {
            super(MainActivity.this);
            this.type = type;
        }

        void applyColor(int ink) {
            this.ink = ink;
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            canvas.save();
            float size = dp(22);
            canvas.translate((getWidth() - size) / 2f, (getHeight() - size) / 2f);
            canvas.scale(size / 24f, size / 24f);
            paint.setColor(ink);
            paint.setStrokeWidth(1.75f);
            paint.setStrokeCap(Paint.Cap.ROUND);
            paint.setStrokeJoin(Paint.Join.ROUND);
            paint.setStyle(Paint.Style.STROKE);
            path.rewind();
            switch (type) {
                case 0:
                    path.moveTo(3, 10); path.lineTo(12, 3); path.lineTo(21, 10);
                    path.moveTo(5, 9); path.lineTo(5, 21); path.lineTo(10, 21); path.lineTo(10, 15);
                    path.lineTo(14, 15); path.lineTo(14, 21); path.lineTo(19, 21); path.lineTo(19, 9);
                    canvas.drawPath(path, paint);
                    break;
                case 1:
                    canvas.drawCircle(12, 12, 9, paint);
                    path.moveTo(15.5f, 8.5f); path.lineTo(13.7f, 13.7f);
                    path.lineTo(8.5f, 15.5f); path.lineTo(10.3f, 10.3f); path.close();
                    canvas.drawPath(path, paint);
                    break;
                case 2:
                    for (int x : new int[]{3, 14}) for (int y : new int[]{3, 14}) {
                        canvas.drawRoundRect(x, y, x + 7, y + 7, 1.3f, 1.3f, paint);
                    }
                    break;
                case 3:
                    canvas.drawRoundRect(3, 5, 17, 15, 1.5f, 1.5f, paint);
                    canvas.drawLine(7, 19, 13, 19, paint);
                    canvas.drawLine(10, 15, 10, 19, paint);
                    canvas.drawRoundRect(18, 10, 22, 21, 1.2f, 1.2f, paint);
                    break;
                default:
                    paint.setStyle(Paint.Style.FILL);
                    for (int x : new int[]{5, 12, 19}) canvas.drawCircle(x, 12, 1.45f, paint);
            }
            canvas.restore();
        }
    }

    private void applyBottomNavigationTheme(boolean light) {
        boolean themeChanged = lightTheme != light;
        lightTheme = light;
        if (bottomNavigation == null) return;
        if (themeChanged) for (LinearLayout item : bottomNavItems) item.setForeground(tabFeedback());
        int background = light ? Color.WHITE : Color.rgb(22, 31, 49);
        int border = light ? Color.rgb(219, 227, 238) : Color.rgb(42, 56, 82);
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(background);
        drawable.setStroke(dp(1), border);
        bottomNavigation.setBackground(drawable);
        int systemBarColor = light && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? Color.WHITE : Color.rgb(11, 18, 32);
        getWindow().setNavigationBarColor(systemBarColor);
        getWindow().setStatusBarColor(light ? Color.rgb(244, 246, 250) : Color.rgb(14, 21, 36));
        int systemFlags = light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0;
        if (light && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) systemFlags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(systemFlags);
        updateBottomNavigation(webView == null ? START_URL : webView.getUrl());
    }

    @Override
    public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        if (webView != null && webView.getUrl() != null && webView.getUrl().startsWith(SITE_BASE_URL)) {
            // Keep the current page and unsaved text when Android changes its color mode.
            webView.evaluateJavascript("window.dispatchEvent(new Event('techpomoshnik-system-theme-change'))", null);
        }
    }

    private boolean isTrustedFileToolsPage() {
        if (webView == null || webView.getUrl() == null) return false;
        Uri page = Uri.parse(webView.getUrl());
        return LocalFileReport.isFileToolsPage(page.getScheme(), page.getHost(), page.getPort(), page.getEncodedPath());
    }

    private void discardInspectedDocument() {
        inspectRevision++;
        inspectedDocument = null;
        inspectedLength = null;
    }

    private boolean isPermittedUserDocument(Uri uri) {
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
                || uri.getAuthority() == null) return false;
        try {
            ProviderInfo provider = getPackageManager().resolveContentProvider(uri.getAuthority(), 0);
            if (provider == null || provider.applicationInfo == null
                    || provider.applicationInfo.uid == Process.myUid()) return false;
            return DocumentsContract.isDocumentUri(this, uri)
                    && checkUriPermission(uri, Process.myPid(), Process.myUid(),
                            Intent.FLAG_GRANT_READ_URI_PERMISSION) == PackageManager.PERMISSION_GRANTED;
        } catch (RuntimeException invalid) {
            return false;
        }
    }

    private void connectLocalFiles() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(webView, "TechPomoshnikLocalFile",
                Collections.singleton("https://" + ASSET_HOST),
                (view, message, origin, mainFrame, reply) -> {
                    if (view != webView || !mainFrame || !activityVisible || !isTrustedFileToolsPage()
                            || !"https".equals(origin.getScheme()) || !ASSET_HOST.equals(origin.getHost())
                            || (origin.getPort() != -1 && origin.getPort() != 443)) return;
                    String raw;
                    try { raw = message.getData(); }
                    catch (IllegalStateException wrongType) { return; }
                    if (raw == null || raw.length() > 20 || !raw.matches("(?:pick|hash|clear):[0-9]{1,10}")) return;
                    int cut = raw.indexOf(':');
                    String operation = raw.substring(0, cut), id = raw.substring(cut + 1);
                    if ("clear".equals(operation)) {
                        discardInspectedDocument();
                        replyInspection(new InspectRequest(id, pageGeneration, inspectRevision, reply),
                                "cleared", null, null);
                        return;
                    }
                    InspectRequest request = new InspectRequest(id, pageGeneration, inspectRevision, reply);
                    if (inspectPicker != null || inspectBusy || backupRequest != null) {
                        replyInspection(request, "busy", null, null);
                        return;
                    }
                    if ("pick".equals(operation)) showInspectPicker(request);
                    else if (inspectedDocument == null) replyInspection(request, "error", null, null);
                    else if (inspectedLength != null && inspectedLength > LocalFileReport.MAX_HASH_BYTES)
                        replyInspection(request, "large", null, null);
                    else hashInspectedDocument(request, inspectedDocument);
                });
    }

    @SuppressWarnings("deprecation")
    private void showInspectPicker(InspectRequest request) {
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType("*/*");
        picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        inspectPicker = request;
        try {
            startActivityForResult(picker, INSPECT_FILE_PICKER);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            inspectPicker = null;
            replyInspection(request, "error", null, null);
        }
    }

    private boolean currentInspection(InspectRequest request) {
        return request != null && request.generation == pageGeneration
                && request.revision == inspectRevision && isTrustedFileToolsPage();
    }

    private void selectedInspectFile(int resultCode, Intent result) {
        InspectRequest request = inspectPicker;
        inspectPicker = null;
        if (!currentInspection(request)) return;
        if (resultCode != RESULT_OK) {
            replyInspection(request, "cancel", null, null);
            return;
        }
        Uri uri = result == null ? null : result.getData();
        if (!isPermittedUserDocument(uri)) {
            replyInspection(request, "error", null, null);
            return;
        }
        inspectBusy = true;
        fileInspector.execute(() -> {
            try {
                FileMetadata meta = inspectMetadata(uri);
                runOnUiThread(() -> {
                    inspectBusy = false;
                    if (!currentInspection(request)) return;
                    inspectedDocument = uri;
                    inspectedLength = meta.length;
                    replyInspection(request, "picked", meta, null);
                });
            } catch (IOException | RuntimeException refused) {
                runOnUiThread(() -> {
                    inspectBusy = false;
                    replyInspection(request, "error", null, null);
                });
            }
        });
    }

    private FileMetadata inspectMetadata(Uri uri) throws IOException {
        String name = "";
        Long length = null;
        String[] projection = {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        try (Cursor row = getContentResolver().query(uri, projection, null, null, null)) {
            if (row != null && row.moveToFirst()) {
                int nameIndex = row.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameIndex >= 0 && !row.isNull(nameIndex)) {
                    String display = row.getString(nameIndex);
                    if (display != null) name = display.substring(0, Math.min(display.length(), 180))
                            .replaceAll("[\\p{Cntrl}]", " ");
                }
                int sizeIndex = row.getColumnIndex(OpenableColumns.SIZE);
                if (sizeIndex >= 0 && !row.isNull(sizeIndex) && row.getLong(sizeIndex) >= 0)
                    length = row.getLong(sizeIndex);
            }
        }
        try (InputStream stream = getContentResolver().openInputStream(uri)) {
            if (stream == null) throw new IOException("document unavailable");
            byte[] prefix = LocalFileReport.readPrefix(stream);
            return new FileMetadata(name, length, prefix);
        }
    }

    private void hashInspectedDocument(InspectRequest request, Uri uri) {
        inspectBusy = true;
        fileInspector.execute(() -> {
            try {
                // The SHA operation reopens only the last document picked on this page.
                if (!isPermittedUserDocument(uri)) throw new IOException("document not permitted");
                String checksum;
                try (InputStream stream = getContentResolver().openInputStream(uri)) {
                    if (stream == null) throw new IOException("document unavailable");
                    checksum = LocalFileReport.sha256(stream, LocalFileReport.MAX_HASH_BYTES);
                }
                runOnUiThread(() -> {
                    inspectBusy = false;
                    replyInspection(request, "hashed", null, checksum);
                });
            } catch (IOException | RuntimeException refused) {
                runOnUiThread(() -> {
                    inspectBusy = false;
                    replyInspection(request, "error", null, null);
                });
            }
        });
    }

    private void replyInspection(InspectRequest request, String state, FileMetadata meta, String hash) {
        if (!currentInspection(request)) return;
        try {
            JSONObject response = new JSONObject().put("id", request.id).put("result", state);
            if (meta != null) {
                response.put("name", meta.name);
                response.put("size", meta.length == null ? JSONObject.NULL : meta.length);
                response.put("prefix", Base64.encodeToString(meta.prefix, Base64.NO_WRAP));
            }
            if (hash != null) response.put("hash", hash);
            request.channel.postMessage(response.toString());
        } catch (JSONException | IllegalStateException ignored) {
            // Never send an Android URI or file contents to the WebView.
        }
    }

    private boolean isBackupPage() {
        if (webView == null || webView.getUrl() == null) return false;
        Uri page = Uri.parse(webView.getUrl());
        String path = page.getPath();
        return "https".equals(page.getScheme()) && ASSET_HOST.equals(page.getHost())
                && (page.getPort() == -1 || page.getPort() == 443)
                && ("/assets/site/privacy.html".equals(path) || "/assets/site/en/privacy.html".equals(path));
    }

    private void connectBackupDocuments() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(webView, "TechPomoshnikBackup",
                Collections.singleton("https://" + ASSET_HOST), (view, message, origin, mainFrame, reply) -> {
                    if (view != webView || !mainFrame || !isBackupPage() || !activityVisible
                            || !"https".equals(origin.getScheme()) || !ASSET_HOST.equals(origin.getHost())
                            || (origin.getPort() != -1 && origin.getPort() != 443)) return;
                    String raw;
                    try { raw = message.getData(); }
                    catch (IllegalStateException wrongType) { return; }
                    if (raw == null || raw.length() > BackupDocumentCodec.MAX_CHARS + 32) return;
                    // The client chooses only the operation and a reply identifier, never a path or URI.
                    int first = raw.indexOf(':');
                    int second = raw.indexOf(':', first + 1);
                    if (first < 1 || second < first + 2 || second - first > 11) return;
                    String operation = raw.substring(0, first);
                    String id = raw.substring(first + 1, second);
                    if (!id.matches("[0-9]{1,10}") || !("open".equals(operation) || "save".equals(operation))) return;
                    boolean saving = "save".equals(operation);
                    String payload = raw.substring(second + 1);
                    if (saving ? payload.isEmpty() || payload.length() > BackupDocumentCodec.MAX_CHARS
                            : !payload.isEmpty()) return;
                    BackupRequest request = new BackupRequest(id, saving, payload, reply, pageGeneration);
                    if (backupRequest != null || backupFileBusy) {
                        replyBackup(request, "busy", null);
                        return;
                    }
                    openBackupPicker(request);
                });
    }

    @SuppressWarnings("deprecation")
    private void openBackupPicker(BackupRequest request) {
        Intent picker = new Intent(request.saving ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        if (request.saving) {
            picker.setType("application/json");
            picker.putExtra(Intent.EXTRA_TITLE, "techpomoshnik-backup.json");
        } else {
            picker.setType("*/*");
            picker.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
        }
        backupRequest = request;
        try {
            startActivityForResult(picker, BACKUP_PICKER);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            backupRequest = null;
            replyBackup(request, "error", null);
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent result) {
        super.onActivityResult(requestCode, resultCode, result);
        if (requestCode == INSPECT_FILE_PICKER) {
            selectedInspectFile(resultCode, result);
            return;
        }
        if (requestCode != BACKUP_PICKER) return;
        BackupRequest request = backupRequest;
        backupRequest = null;
        if (request == null || request.generation != pageGeneration || !isBackupPage()) return;
        if (resultCode != RESULT_OK) {
            replyBackup(request, "cancel", null);
            return;
        }
        Uri uri = result == null ? null : result.getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            replyBackup(request, "error", null);
            return;
        }
        backupFileBusy = true;
        documentIo.execute(() -> {
            try {
                if (request.saving) {
                    byte[] data = BackupDocumentCodec.encode(request.pendingText);
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IOException("unavailable");
                        out.write(data);
                    }
                    completeBackup(request, "saved", null);
                } else {
                    String text;
                    try (InputStream input = getContentResolver().openInputStream(uri)) {
                        text = BackupDocumentCodec.read(input);
                    }
                    completeBackup(request, "opened", text);
                }
            } catch (IOException | RuntimeException unreadable) {
                completeBackup(request, "error", null);
            }
        });
    }

    private void completeBackup(BackupRequest request, String result, String text) {
        runOnUiThread(() -> {
            backupFileBusy = false;
            replyBackup(request, result, text);
        });
    }

    private void replyBackup(BackupRequest request, String result, String text) {
        if (request.generation != pageGeneration || !isBackupPage()) return;
        try {
            JSONObject response = new JSONObject().put("id", request.id).put("result", result);
            if (text != null) response.put("text", text);
            request.channel.postMessage(response.toString());
        } catch (JSONException | IllegalStateException ignored) {
            // The originating frame may have been destroyed while the picker was open.
        }
    }

    private final class NativeBridge {
        /** Expose only this app's public version label, not device or account details. */
        @JavascriptInterface
        public String installedVersion() {
            try {
                String version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
                return version == null ? "" : version;
            } catch (PackageManager.NameNotFoundException | RuntimeException unavailable) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean usesNativeBottomNavigation() {
            return true;
        }

        /** A two-value UI preference only. Do not expose any other device configuration. */
        @JavascriptInterface
        public String systemTheme() {
            int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
            return mode == Configuration.UI_MODE_NIGHT_YES ? "dark" : "light";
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

    private void handleCaptureRequest(PermissionRequest request) {
        String resource = allowedCapture(request);
        if (resource == null || pendingCapture != null) {
            request.deny();
            return;
        }
        String permission = MediaCapturePolicy.VIDEO.equals(resource)
                ? Manifest.permission.CAMERA : Manifest.permission.RECORD_AUDIO;
        if (checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[] {resource});
            return;
        }
        CaptureRequest capture = new CaptureRequest(request, pageGeneration, resource, permission);
        pendingCapture = capture;
        try {
            // Android grants at most the single permission for the chosen test.
            requestPermissions(new String[] {permission}, CAPTURE_PERMISSION);
        } catch (IllegalStateException failure) {
            denyPendingCapture();
        }
    }

    private String allowedCapture(PermissionRequest request) {
        if (!activityVisible || webView == null || isFinishing() || request.getOrigin() == null) return null;
        return MediaCapturePolicy.allowedResource(
                request.getOrigin().toString(), webView.getUrl(), request.getResources());
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != CAPTURE_PERMISSION) return;
        CaptureRequest capture = pendingCapture;
        pendingCapture = null;
        if (capture == null) return;
        boolean granted = capture.generation == pageGeneration
                && capture.resource.equals(allowedCapture(capture.request))
                && permissions.length == 1 && capture.permission.equals(permissions[0])
                && results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED
                && checkSelfPermission(capture.permission) == PackageManager.PERMISSION_GRANTED;
        if (granted) capture.request.grant(new String[] {capture.resource});
        else capture.request.deny();
    }

    private void denyPendingCapture() {
        CaptureRequest capture = pendingCapture;
        pendingCapture = null;
        if (capture != null) capture.request.deny();
    }

    private void stopActiveCapture() {
        if (webView != null && MediaCapturePolicy.isDiagnostics(webView.getUrl())) {
            webView.evaluateJavascript(
                    "document.dispatchEvent(new Event('techpomoshnik:media-background'))", null);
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
    protected void onStart() {
        super.onStart();
        activityVisible = true;
    }

    @Override
    protected void onPause() {
        // A system permission dialog can pause this Activity. Do not silently
        // discard its pending request unless the Activity actually becomes hidden.
        if (pendingCapture == null) stopActiveCapture();
        super.onPause();
    }

    @Override
    protected void onStop() {
        activityVisible = false;
        denyPendingCapture();
        stopActiveCapture();
        if (bottomNavigation != null) bottomNavigation.finishMotion();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        denyPendingCapture();
        backupRequest = null;
        documentIo.shutdownNow();
        inspectPicker = null;
        discardInspectedDocument();
        fileInspector.shutdownNow();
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
