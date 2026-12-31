package com.openbrowser.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.GridLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {

    private static final int COL_BG = 0xFF0B0D12;
    private static final int COL_BAR = 0xFF121521;
    private static final int COL_FIELD = 0xFF1D2233;
    private static final int COL_TEXT = 0xFFF2F4FF;
    private static final int COL_MUTED = 0xFF9AA3C0;
    private static final int COL_ACCENT = 0xFF8F7BFF;
    private static final int COL_ACCENT_2 = 0xFF3F8CFF;
    private static final int COL_DIVIDER = 0x1AFFFFFF;
    private static final int COL_SELECTED = 0x338F7BFF;
    private static final int COL_CARD = 0xFF161A27;

    private static final String PREFS = "openbrowser";
    private static final String VERSION = "1.0.0";

    private static final String[] ENGINE_KEYS = {"google", "yandex", "duckduckgo", "bing"};
    private static final String[] ENGINE_LABELS = {"Google", "Яндекс", "DuckDuckGo", "Bing"};
    private static final String[] ENGINE_URLS = {
            "https://www.google.com/search?q=",
            "https://yandex.ru/search/?text=",
            "https://duckduckgo.com/?q=",
            "https://www.bing.com/search?q="
    };

    private static class Tab {
        String url = "";
        String title = "Новая вкладка";
    }

    private final List<Tab> tabs = new ArrayList<>();
    private int activeTab = 0;
    private boolean newTabVisible = true;
    private long lastBackPress = 0;

    private SharedPreferences prefs;
    private FrameLayout root;
    private FrameLayout content;
    private WebView webView;
    private View newTabOverlay;
    private EditText omnibox;
    private EditText ntSearch;
    private ProgressBar progress;
    private ImageView btnBack;
    private ImageView btnFwd;
    private TextView tabsCount;

    private View scrim;
    private LinearLayout leftDrawer;
    private LinearLayout rightDrawer;
    private LinearLayout tabsList;
    private int drawerWidth;
    private boolean leftOpen = false;
    private boolean rightOpen = false;

    private static final int REQ_SAVE_FILE = 4107;

    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private String pendingDownloadUrl;
    private String pendingDownloadUserAgent;
    private String pendingDownloadReferer;

    private Typeface brandFont;

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private int sp(int value) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, value, getResources().getDisplayMetrics());
    }

    private GradientDrawable rounded(int color, int radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(radiusDp));
        return g;
    }

    private GradientDrawable roundedStroke(int color, int strokeColor, int radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(radiusDp));
        g.setStroke(dp(1), strokeColor);
        return g;
    }

    private View rippleRow() {
        View v = new View(this);
        TypedValue tv = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackground, tv, true);
        v.setBackgroundResource(tv.resourceId);
        return v;
    }

    private View.OnClickListener closeDrawersClick() {
        return v -> closeDrawers();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        Window window = getWindow();
        window.setStatusBarColor(COL_BAR);
        window.setNavigationBarColor(COL_BAR);

        try {
            brandFont = Typeface.createFromAsset(getAssets(), "fonts/michroma.ttf");
        } catch (Exception e) {
            brandFont = Typeface.DEFAULT_BOLD;
        }

        drawerWidth = Math.min(dp(320), (int) (getResources().getDisplayMetrics().widthPixels * 0.84f));

        root = new FrameLayout(this);
        root.setBackgroundColor(COL_BG);

        content = new FrameLayout(this);
        FrameLayout.LayoutParams contentLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        contentLp.topMargin = dp(56);
        contentLp.bottomMargin = dp(54);
        root.addView(content, contentLp);

        buildWebView();
        buildNewTabOverlay();
        buildProgress();
        buildTopBar();
        buildBottomBar();
        buildScrimAndDrawers();

        setContentView(root);

        tabs.add(new Tab());
        activeTab = 0;
        showNewTab();
        updateNavButtons();

        if (Build.VERSION.SDK_INT <= 28) {
            if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 10);
            }
        }
    }

    /* ============================ WebView ============================ */

    @SuppressLint("SetJavaScriptEnabled")
    private void buildWebView() {
        webView = new WebView(this);
        webView.setBackgroundColor(COL_BG);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setJavaScriptCanOpenWindowsAutomatically(true);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request.getUrl().toString());
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (newTabVisible || url == null || url.startsWith("about:")) return;
                Tab tab = currentTab();
                tab.url = url;
                if (!omnibox.hasFocus()) omnibox.setText(prettyUrl(url));
                progress.setVisibility(View.VISIBLE);
                progress.setProgress(5);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (newTabVisible) return;
                progress.setVisibility(View.GONE);
                if (url == null || url.startsWith("about:")) return;
                Tab tab = currentTab();
                tab.url = url;
                String title = view.getTitle();
                if (!TextUtils.isEmpty(title)) tab.title = title;
                if (!omnibox.hasFocus()) omnibox.setText(prettyUrl(url));
                recordHistory(url, tab.title);
                updateTabsList();
                updateNavButtons();
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                updateNavButtons();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) {
                    progress.setVisibility(View.GONE);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newTabVisible) {
                    progress.setVisibility(View.GONE);
                    return;
                }
                progress.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
                progress.setProgress(Math.max(5, newProgress));
            }

            @Override
            public void onReceivedTitle(WebView view, String title) {
                if (newTabVisible || TextUtils.isEmpty(title)) return;
                Tab tab = currentTab();
                if (!TextUtils.isEmpty(tab.url) && !title.startsWith("http")) {
                    tab.title = title;
                    updateTabsList();
                }
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            try {
                if (url == null || url.startsWith("blob:") || url.startsWith("data:")) {
                    toast("Скачивание этого файла не поддерживается");
                    return;
                }
                String name = safeFileName(URLUtil.guessFileName(url, contentDisposition, mimetype));
                pendingDownloadUrl = url;
                pendingDownloadUserAgent = userAgent;
                pendingDownloadReferer = webView.getUrl();

                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(TextUtils.isEmpty(mimetype) ? "*/*" : mimetype);
                intent.putExtra(Intent.EXTRA_TITLE, name);
                startActivityForResult(intent, REQ_SAVE_FILE);
            } catch (Exception e) {
                toast("Не удалось открыть выбор файла");
            }
        });

        content.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private boolean handleUrl(String url) {
        if (url == null) return true;
        String lower = url.toLowerCase(Locale.ROOT);
        if (lower.startsWith("http://") || lower.startsWith("https://")) return false;
        if (lower.startsWith("about:blank")) return false;
        if (lower.startsWith("intent:")) {
            try {
                Intent intent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                startActivity(intent);
            } catch (Exception e) {
                String fallback = null;
                try {
                    fallback = Intent.parseUri(url, Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url");
                } catch (Exception ignored) {
                }
                if (fallback != null) navigateTo(fallback);
                else toast("Приложение не найдено");
            }
            return true;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            startActivity(intent);
        } catch (Exception e) {
            toast("Ссылка не поддерживается");
        }
        return true;
    }

    private void buildProgress() {
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setProgressTintList(ColorStateList.valueOf(COL_ACCENT));
        progress.setProgressBackgroundTintList(ColorStateList.valueOf(Color.TRANSPARENT));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(3));
        lp.gravity = Gravity.TOP;
        content.addView(progress, lp);
    }

    /* ============================ Top bar ============================ */

    private void buildTopBar() {
        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.setBackgroundColor(COL_BAR);
        top.setPadding(dp(6), 0, dp(10), 0);
        top.setElevation(dp(4));

        ImageView menu = new ImageView(this);
        menu.setImageResource(R.drawable.ic_menu);
        menu.setColorFilter(COL_TEXT);
        menu.setPadding(dp(10), dp(10), dp(10), dp(10));
        TypedValue tv = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, tv, true);
        menu.setBackgroundResource(tv.resourceId);
        menu.setOnClickListener(v -> {
            hideKeyboard();
            if (leftOpen) closeDrawers();
            else openLeftDrawer();
        });
        top.addView(menu, new LinearLayout.LayoutParams(dp(46), dp(46)));

        omnibox = new EditText(this);
        omnibox.setSingleLine(true);
        omnibox.setHint("Поиск или адрес");
        omnibox.setHintTextColor(COL_MUTED);
        omnibox.setTextColor(COL_TEXT);
        omnibox.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        omnibox.setBackground(roundedStroke(COL_FIELD, 0x22FFFFFF, 22));
        omnibox.setPadding(dp(14), 0, dp(12), 0);
        omnibox.setCompoundDrawablesRelativeWithIntrinsicBounds(R.drawable.ic_search, 0, 0, 0);
        omnibox.setCompoundDrawableTintList(ColorStateList.valueOf(COL_MUTED));
        omnibox.setCompoundDrawablePadding(dp(8));
        omnibox.setImeOptions(EditorInfo.IME_ACTION_GO);
        omnibox.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        omnibox.setSelectAllOnFocus(true);
        omnibox.setImeActionLabel("Перейти", EditorInfo.IME_ACTION_GO);
        omnibox.setOnEditorActionListener((v, actionId, event) -> {
            boolean enter = actionId == EditorInfo.IME_ACTION_GO
                    || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER && event.getAction() == KeyEvent.ACTION_DOWN);
            if (enter) {
                navigateTo(omnibox.getText().toString());
                return true;
            }
            return false;
        });
        LinearLayout.LayoutParams omniLp = new LinearLayout.LayoutParams(0, dp(42), 1f);
        omniLp.setMarginStart(dp(2));
        top.addView(omnibox, omniLp);

        root.addView(top, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(56), Gravity.TOP));
    }

    /* ============================ Bottom bar ============================ */

    private ImageView bottomButton(int iconRes, View.OnClickListener click) {
        ImageView b = new ImageView(this);
        b.setImageResource(iconRes);
        b.setColorFilter(COL_TEXT);
        b.setPadding(dp(11), dp(11), dp(11), dp(11));
        TypedValue tv = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, tv, true);
        b.setBackgroundResource(tv.resourceId);
        b.setOnClickListener(click);
        return b;
    }

    private void buildBottomBar() {
        LinearLayout bottom = new LinearLayout(this);
        bottom.setOrientation(LinearLayout.HORIZONTAL);
        bottom.setGravity(Gravity.CENTER_VERTICAL);
        bottom.setBackgroundColor(COL_BAR);
        bottom.setElevation(dp(8));

        btnBack = bottomButton(R.drawable.ic_back, v -> {
            if (webView.canGoBack()) webView.goBack();
        });
        btnFwd = bottomButton(R.drawable.ic_fwd, v -> {
            if (webView.canGoForward()) webView.goForward();
        });
        ImageView btnReload = bottomButton(R.drawable.ic_reload, v -> {
            if (newTabVisible) return;
            webView.reload();
        });
        ImageView btnHome = bottomButton(R.drawable.ic_home, v -> {
            closeDrawers();
            goHome();
        });

        FrameLayout tabsWrap = new FrameLayout(this);
        ImageView btnTabs = bottomButton(R.drawable.ic_tabs, v -> {
            hideKeyboard();
            if (rightOpen) closeDrawers();
            else openRightDrawer();
        });
        tabsWrap.addView(btnTabs, new FrameLayout.LayoutParams(dp(46), dp(46)));
        tabsCount = new TextView(this);
        tabsCount.setTextColor(COL_ACCENT);
        tabsCount.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        tabsCount.setTypeface(Typeface.DEFAULT_BOLD);
        tabsCount.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams cntLp = new FrameLayout.LayoutParams(dp(20), dp(16), Gravity.TOP | Gravity.END);
        cntLp.setMargins(0, dp(1), dp(1), 0);
        tabsWrap.addView(tabsCount, cntLp);

        LinearLayout.LayoutParams itemLp = new LinearLayout.LayoutParams(0, dp(46), 1f);
        itemLp.gravity = Gravity.CENTER;
        bottom.addView(btnBack, itemLp);
        bottom.addView(btnFwd, new LinearLayout.LayoutParams(0, dp(46), 1f));
        bottom.addView(btnReload, new LinearLayout.LayoutParams(0, dp(46), 1f));
        bottom.addView(btnHome, new LinearLayout.LayoutParams(0, dp(46), 1f));
        bottom.addView(tabsWrap, new LinearLayout.LayoutParams(0, dp(46), 1f));

        root.addView(bottom, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(54), Gravity.BOTTOM));
    }

    private void updateNavButtons() {
        boolean canBack = !newTabVisible && webView.canGoBack();
        boolean canFwd = !newTabVisible && webView.canGoForward();
        btnBack.setAlpha(canBack ? 1f : 0.35f);
        btnFwd.setAlpha(canFwd ? 1f : 0.35f);
        btnBack.setEnabled(canBack);
        btnFwd.setEnabled(canFwd);
        tabsCount.setText(String.valueOf(tabs.size()));
    }

    /* ============================ Drawers ============================ */

    private void buildScrimAndDrawers() {
        scrim = new View(this);
        scrim.setBackgroundColor(0x99000000);
        scrim.setVisibility(View.GONE);
        scrim.setOnClickListener(v -> closeDrawers());
        root.addView(scrim, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        /* --- left drawer: menu --- */
        leftDrawer = new LinearLayout(this);
        leftDrawer.setOrientation(LinearLayout.VERTICAL);
        leftDrawer.setBackgroundColor(COL_CARD);
        leftDrawer.setElevation(dp(16));
        leftDrawer.setPadding(0, dp(28), 0, dp(16));

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(20), dp(4), dp(20), dp(18));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo);
        header.addView(logo, new LinearLayout.LayoutParams(dp(40), dp(40)));
        TextView brand = new TextView(this);
        brand.setText("OPEN");
        brand.setTextColor(COL_TEXT);
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        brand.setTypeface(brandFont != null ? brandFont : Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams brandLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        brandLp.setMarginStart(dp(12));
        header.addView(brand, brandLp);
        leftDrawer.addView(header);

        leftDrawer.addView(divider());

        addMenuRow(leftDrawer, R.drawable.ic_add, "Новая вкладка", v -> {
            closeDrawers();
            newTab();
        });
        addMenuRow(leftDrawer, R.drawable.ic_history, "История", v -> {
            closeDrawers();
            openHistory();
        });
        addMenuRow(leftDrawer, R.drawable.ic_bookmark, "Закладки", v -> {
            closeDrawers();
            openBookmarks();
        });
        addMenuRow(leftDrawer, R.drawable.ic_star, "Добавить в закладки", v -> {
            closeDrawers();
            toggleBookmark();
        });
        leftDrawer.addView(divider());
        addMenuRow(leftDrawer, R.drawable.ic_settings, "Настройки", v -> {
            closeDrawers();
            openSettings();
        });
        addMenuRow(leftDrawer, R.drawable.ic_info, "О программе", v -> {
            closeDrawers();
            openAbout();
        });

        View spacer = new View(this);
        leftDrawer.addView(spacer, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        TextView footer = new TextView(this);
        footer.setText("Open Browser Mobile " + VERSION);
        footer.setTextColor(COL_MUTED);
        footer.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        footer.setPadding(dp(22), dp(8), dp(22), dp(4));
        leftDrawer.addView(footer);

        FrameLayout.LayoutParams leftLp = new FrameLayout.LayoutParams(
                drawerWidth, ViewGroup.LayoutParams.MATCH_PARENT);
        leftLp.gravity = Gravity.START;
        leftDrawer.setTranslationX(-drawerWidth);
        leftDrawer.setVisibility(View.GONE);
        root.addView(leftDrawer, leftLp);

        /* --- right drawer: tabs --- */
        rightDrawer = new LinearLayout(this);
        rightDrawer.setOrientation(LinearLayout.VERTICAL);
        rightDrawer.setBackgroundColor(COL_CARD);
        rightDrawer.setElevation(dp(16));
        rightDrawer.setPadding(0, dp(28), 0, dp(12));

        LinearLayout tabsHeader = new LinearLayout(this);
        tabsHeader.setOrientation(LinearLayout.HORIZONTAL);
        tabsHeader.setGravity(Gravity.CENTER_VERTICAL);
        tabsHeader.setPadding(dp(18), dp(4), dp(12), dp(10));
        TextView tabsTitle = new TextView(this);
        tabsTitle.setText("Вкладки");
        tabsTitle.setTextColor(COL_TEXT);
        tabsTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19);
        tabsTitle.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams ttLp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tabsHeader.addView(tabsTitle, ttLp);
        TextView addTab = new TextView(this);
        addTab.setText("+ Новая");
        addTab.setTextColor(COL_ACCENT);
        addTab.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        addTab.setTypeface(Typeface.DEFAULT_BOLD);
        addTab.setPadding(dp(10), dp(10), dp(10), dp(10));
        addTab.setOnClickListener(v -> {
            closeDrawers();
            newTab();
        });
        tabsHeader.addView(addTab);
        rightDrawer.addView(tabsHeader);

        ScrollView tabsScroll = new ScrollView(this);
        tabsList = new LinearLayout(this);
        tabsList.setOrientation(LinearLayout.VERTICAL);
        tabsScroll.addView(tabsList, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        rightDrawer.addView(tabsScroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        FrameLayout.LayoutParams rightLp = new FrameLayout.LayoutParams(
                drawerWidth, ViewGroup.LayoutParams.MATCH_PARENT);
        rightLp.gravity = Gravity.END;
        rightDrawer.setTranslationX(drawerWidth);
        rightDrawer.setVisibility(View.GONE);
        root.addView(rightDrawer, rightLp);
    }

    private View divider() {
        View d = new View(this);
        d.setBackgroundColor(COL_DIVIDER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(1));
        lp.setMargins(dp(18), dp(6), dp(18), dp(6));
        d.setLayoutParams(lp);
        return d;
    }

    private void addMenuRow(LinearLayout parent, int iconRes, String label, View.OnClickListener click) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(20), 0, dp(20), 0);
        row.setClickable(true);
        row.setFocusable(true);
        TypedValue tv = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackground, tv, true);
        row.setBackgroundResource(tv.resourceId);
        row.setOnClickListener(click);

        ImageView icon = new ImageView(this);
        icon.setImageResource(iconRes);
        icon.setColorFilter(COL_MUTED);
        row.addView(icon, new LinearLayout.LayoutParams(dp(22), dp(22)));

        TextView text = new TextView(this);
        text.setText(label);
        text.setTextColor(COL_TEXT);
        text.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        LinearLayout.LayoutParams tLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tLp.setMarginStart(dp(18));
        row.addView(text, tLp);

        parent.addView(row, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(50)));
    }

    private void openLeftDrawer() {
        if (rightOpen) closeRightInstant();
        leftOpen = true;
        leftDrawer.setVisibility(View.VISIBLE);
        scrim.setVisibility(View.VISIBLE);
        scrim.setAlpha(0f);
        scrim.animate().alpha(1f).setDuration(180).start();
        leftDrawer.animate().translationX(0f).setDuration(200).start();
    }

    private void openRightDrawer() {
        if (leftOpen) closeLeftInstant();
        updateTabsList();
        rightOpen = true;
        rightDrawer.setVisibility(View.VISIBLE);
        scrim.setVisibility(View.VISIBLE);
        scrim.setAlpha(0f);
        scrim.animate().alpha(1f).setDuration(180).start();
        rightDrawer.animate().translationX(0f).setDuration(200).start();
    }

    private void closeLeftInstant() {
        leftOpen = false;
        leftDrawer.animate().cancel();
        leftDrawer.setTranslationX(-drawerWidth);
        leftDrawer.setVisibility(View.GONE);
    }

    private void closeRightInstant() {
        rightOpen = false;
        rightDrawer.animate().cancel();
        rightDrawer.setTranslationX(drawerWidth);
        rightDrawer.setVisibility(View.GONE);
    }

    private void closeDrawers() {
        boolean any = false;
        if (leftOpen) {
            leftOpen = false;
            any = true;
            leftDrawer.animate().translationX(-drawerWidth).setDuration(180)
                    .withEndAction(() -> {
                        if (!leftOpen) leftDrawer.setVisibility(View.GONE);
                    }).start();
        }
        if (rightOpen) {
            rightOpen = false;
            any = true;
            rightDrawer.animate().translationX(drawerWidth).setDuration(180)
                    .withEndAction(() -> {
                        if (!rightOpen) rightDrawer.setVisibility(View.GONE);
                    }).start();
        }
        if (any) {
            scrim.animate().alpha(0f).setDuration(160)
                    .withEndAction(() -> {
                        if (!leftOpen && !rightOpen) scrim.setVisibility(View.GONE);
                    }).start();
        }
    }

    private void updateTabsList() {
        if (tabsList == null) return;
        tabsList.removeAllViews();
        for (int i = 0; i < tabs.size(); i++) {
            final int index = i;
            Tab tab = tabs.get(i);
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(16), dp(10), dp(8), dp(10));
            if (i == activeTab) {
                row.setBackground(rounded(COL_SELECTED, 12));
            }
            LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rowLp.setMargins(dp(10), dp(3), dp(10), dp(3));

            LinearLayout texts = new LinearLayout(this);
            texts.setOrientation(LinearLayout.VERTICAL);
            TextView title = new TextView(this);
            title.setText(TextUtils.isEmpty(tab.title) ? "Новая вкладка" : tab.title);
            title.setTextColor(COL_TEXT);
            title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            title.setTypeface(Typeface.DEFAULT_BOLD);
            title.setSingleLine(true);
            title.setEllipsize(TextUtils.TruncateAt.END);
            texts.addView(title);

            TextView sub = new TextView(this);
            sub.setText(TextUtils.isEmpty(tab.url) ? "Новая вкладка" : prettyUrl(tab.url));
            sub.setTextColor(COL_MUTED);
            sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            sub.setSingleLine(true);
            sub.setEllipsize(TextUtils.TruncateAt.END);
            texts.addView(sub);

            row.addView(texts, new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            ImageView close = new ImageView(this);
            close.setImageResource(R.drawable.ic_close);
            close.setColorFilter(COL_MUTED);
            close.setPadding(dp(9), dp(9), dp(9), dp(9));
            close.setOnClickListener(v -> closeTab(index));
            row.addView(close, new LinearLayout.LayoutParams(dp(36), dp(36)));

            row.setOnClickListener(v -> {
                closeDrawers();
                switchTab(index);
            });
            tabsList.addView(row, rowLp);
        }
    }

    /* ============================ New tab overlay ============================ */

    private void buildNewTabOverlay() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(COL_BG);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(22), dp(36), dp(22), dp(24));
        scroll.addView(box, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo);
        box.addView(logo, new LinearLayout.LayoutParams(dp(92), dp(92)));

        TextView brand = new TextView(this);
        brand.setText("OPEN");
        brand.setTextColor(COL_TEXT);
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 30);
        brand.setTypeface(brandFont != null ? brandFont : Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bLp.topMargin = dp(10);
        box.addView(brand, bLp);

        TextView subtitle = new TextView(this);
        subtitle.setText("Поиск, вкладки, история и закладки");
        subtitle.setTextColor(COL_MUTED);
        subtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sLp.topMargin = dp(4);
        box.addView(subtitle, sLp);

        ntSearch = new EditText(this);
        ntSearch.setSingleLine(true);
        ntSearch.setHint("Введите в поиск…");
        ntSearch.setHintTextColor(COL_MUTED);
        ntSearch.setTextColor(COL_TEXT);
        ntSearch.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        ntSearch.setBackground(roundedStroke(COL_FIELD, 0x33FFFFFF, 26));
        ntSearch.setPadding(dp(18), 0, dp(18), 0);
        ntSearch.setCompoundDrawablesRelativeWithIntrinsicBounds(R.drawable.ic_search, 0, 0, 0);
        ntSearch.setCompoundDrawableTintList(ColorStateList.valueOf(COL_MUTED));
        ntSearch.setCompoundDrawablePadding(dp(10));
        ntSearch.setImeOptions(EditorInfo.IME_ACTION_GO);
        ntSearch.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_WEB_EDIT_TEXT);
        ntSearch.setOnEditorActionListener((v, actionId, event) -> {
            boolean enter = actionId == EditorInfo.IME_ACTION_GO
                    || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER && event.getAction() == KeyEvent.ACTION_DOWN);
            if (enter) {
                navigateTo(ntSearch.getText().toString());
                ntSearch.setText("");
                return true;
            }
            return false;
        });
        LinearLayout.LayoutParams nLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(52));
        nLp.topMargin = dp(26);
        box.addView(ntSearch, nLp);

        GridLayout grid = new GridLayout(this);
        grid.setColumnCount(4);
        LinearLayout.LayoutParams gLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        gLp.topMargin = dp(26);
        box.addView(grid, gLp);

        String[][] links = {
                {"Google", "G", "#4285F4", "https://www.google.com"},
                {"YouTube", "Y", "#FF0033", "https://m.youtube.com"},
                {"Яндекс", "Я", "#FC3F1D", "https://ya.ru"},
                {"ВКонтакте", "VK", "#0077FF", "https://m.vk.com"},
                {"GitHub", "GH", "#6E7681", "https://github.com"},
                {"Википедия", "W", "#8A8A8A", "https://ru.m.wikipedia.org"},
                {"Telegram", "TG", "#2AABEE", "https://web.telegram.org"},
                {"AI Чат", "AI", "#10A37F", "https://chatgpt.com"}
        };

        for (String[] link : links) {
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER_HORIZONTAL);
            item.setClickable(true);
            TypedValue tv = new TypedValue();
            getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, tv, true);
            item.setBackgroundResource(tv.resourceId);

            TextView circle = new TextView(this);
            circle.setText(link[1]);
            circle.setTextColor(Color.WHITE);
            circle.setTextSize(TypedValue.COMPLEX_UNIT_SP, link[1].length() > 1 ? 14 : 18);
            circle.setTypeface(Typeface.DEFAULT_BOLD);
            circle.setGravity(Gravity.CENTER);
            GradientDrawable oval = new GradientDrawable();
            oval.setShape(GradientDrawable.OVAL);
            oval.setColor(Color.parseColor(link[2]));
            circle.setBackground(oval);
            item.addView(circle, new LinearLayout.LayoutParams(dp(50), dp(50)));

            TextView label = new TextView(this);
            label.setText(link[0]);
            label.setTextColor(COL_MUTED);
            label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            label.setGravity(Gravity.CENTER);
            label.setSingleLine(true);
            LinearLayout.LayoutParams lLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lLp.topMargin = dp(6);
            item.addView(label, lLp);

            item.setOnClickListener(v -> navigateTo(link[3]));

            GridLayout.LayoutParams lp = new GridLayout.LayoutParams();
            lp.width = 0;
            lp.columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f);
            lp.setGravity(Gravity.CENTER);
            lp.setMargins(dp(4), 0, dp(4), dp(16));
            grid.addView(item, lp);
        }

        newTabOverlay = scroll;
        content.addView(newTabOverlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /* ============================ Tabs & navigation ============================ */

    private Tab currentTab() {
        if (activeTab < 0 || activeTab >= tabs.size()) activeTab = 0;
        return tabs.get(activeTab);
    }

    private void showNewTab() {
        newTabVisible = true;
        newTabOverlay.setVisibility(View.VISIBLE);
        webView.setVisibility(View.GONE);
        progress.setVisibility(View.GONE);
        omnibox.setText("");
        omnibox.clearFocus();
        updateTabsList();
        updateNavButtons();
    }

    private void navigateTo(String raw) {
        String url = resolveInput(raw);
        if (url == null) return;
        hideKeyboard();
        closeDrawers();
        Tab tab = currentTab();
        tab.url = url;
        tab.title = prettyUrl(url);
        newTabVisible = false;
        newTabOverlay.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
        omnibox.clearFocus();
        omnibox.setText(prettyUrl(url));
        webView.loadUrl(url);
        updateTabsList();
        updateNavButtons();
    }

    private void goHome() {
        Tab tab = currentTab();
        tab.url = "";
        tab.title = "Новая вкладка";
        webView.stopLoading();
        webView.loadUrl("about:blank");
        showNewTab();
        updateTabsList();
    }

    private void newTab() {
        tabs.add(new Tab());
        activeTab = tabs.size() - 1;
        showNewTab();
    }

    private void switchTab(int index) {
        if (index < 0 || index >= tabs.size()) return;
        if (index == activeTab) return;
        activeTab = index;
        Tab tab = currentTab();
        if (TextUtils.isEmpty(tab.url)) {
            showNewTab();
        } else {
            newTabVisible = false;
            newTabOverlay.setVisibility(View.GONE);
            webView.setVisibility(View.VISIBLE);
            omnibox.setText(prettyUrl(tab.url));
            webView.stopLoading();
            webView.loadUrl(tab.url);
            updateNavButtons();
        }
        updateTabsList();
    }

    private void closeTab(int index) {
        if (index < 0 || index >= tabs.size()) return;
        if (tabs.size() == 1) {
            tabs.get(0).url = "";
            tabs.get(0).title = "Новая вкладка";
            webView.stopLoading();
            webView.loadUrl("about:blank");
            showNewTab();
            return;
        }
        tabs.remove(index);
        if (index < activeTab) {
            activeTab--;
            updateTabsList();
        } else if (index == activeTab) {
            activeTab = Math.min(activeTab, tabs.size() - 1);
            Tab tab = currentTab();
            if (TextUtils.isEmpty(tab.url)) {
                webView.stopLoading();
                webView.loadUrl("about:blank");
                showNewTab();
            } else {
                newTabVisible = false;
                newTabOverlay.setVisibility(View.GONE);
                webView.setVisibility(View.VISIBLE);
                omnibox.setText(prettyUrl(tab.url));
                webView.stopLoading();
                webView.loadUrl(tab.url);
                updateNavButtons();
            }
            updateTabsList();
        } else {
            updateTabsList();
        }
        updateNavButtons();
    }

    private String engineKey() {
        String key = prefs.getString("engine", "google");
        for (String k : ENGINE_KEYS) if (k.equals(key)) return key;
        return "google";
    }

    private String engineUrl(String query) {
        String key = engineKey();
        for (int i = 0; i < ENGINE_KEYS.length; i++) {
            if (ENGINE_KEYS[i].equals(key)) {
                try {
                    return ENGINE_URLS[i] + URLEncoder.encode(query, "UTF-8");
                } catch (Exception e) {
                    return ENGINE_URLS[i] + query;
                }
            }
        }
        return ENGINE_URLS[0] + query;
    }

    private String resolveInput(String raw) {
        String q = raw == null ? "" : raw.trim();
        if (q.isEmpty()) return null;
        String lower = q.toLowerCase(Locale.ROOT);
        if (lower.startsWith("http://") || lower.startsWith("https://")) return q;
        boolean hasSpace = q.contains(" ");
        boolean looksHost = !hasSpace && q.matches("^[\\w.-]+(:\\d+)?(/.*)?$")
                && (q.contains(".") || lower.startsWith("localhost"));
        if (looksHost) return "https://" + q;
        if (lower.matches("^[a-z][a-z0-9+.-]*:.*")) {
            toast("Ссылка не поддерживается");
            return null;
        }
        return engineUrl(q);
    }

    private String prettyUrl(String url) {
        if (url == null) return "";
        String s = url;
        if (s.startsWith("https://")) s = s.substring(8);
        else if (s.startsWith("http://")) s = s.substring(7);
        if (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        return s;
    }

    /* ============================ History & bookmarks ============================ */

    private JSONArray loadArray(String key) {
        try {
            return new JSONArray(prefs.getString(key, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private void saveArray(String key, JSONArray arr) {
        prefs.edit().putString(key, arr.toString()).apply();
    }

    private void recordHistory(String url, String title) {
        if (url == null || (!url.startsWith("http://") && !url.startsWith("https://"))) return;
        try {
            JSONArray arr = loadArray("history");
            JSONArray out = new JSONArray();
            out.put(new JSONObject()
                    .put("u", url)
                    .put("t", title == null || title.isEmpty() ? prettyUrl(url) : title)
                    .put("ts", System.currentTimeMillis()));
            for (int i = 0; i < arr.length() && out.length() < 200; i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                if (url.equals(o.optString("u"))) continue;
                out.put(o);
            }
            saveArray("history", out);
        } catch (Exception ignored) {
        }
    }

    private void openHistory() {
        JSONArray arr = loadArray("history");
        int n = Math.min(arr.length(), 100);
        if (n == 0) {
            toast("История пока пуста");
            return;
        }
        final String[] urls = new String[n];
        final String[] items = new String[n];
        for (int i = 0; i < n; i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) {
                urls[i] = "";
                items[i] = "";
                continue;
            }
            urls[i] = o.optString("u");
            items[i] = o.optString("t", prettyUrl(urls[i])) + "\n" + prettyUrl(urls[i]);
        }
        new AlertDialog.Builder(this)
                .setTitle("История")
                .setItems(items, (d, which) -> {
                    if (!TextUtils.isEmpty(urls[which])) navigateTo(urls[which]);
                })
                .setPositiveButton("Закрыть", null)
                .setNeutralButton("Очистить", (d, w) -> {
                    prefs.edit().remove("history").apply();
                    toast("История очищена");
                })
                .show();
    }

    private boolean isBookmarked(String url) {
        if (TextUtils.isEmpty(url)) return false;
        JSONArray arr = loadArray("bookmarks");
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o != null && url.equals(o.optString("u"))) return true;
        }
        return false;
    }

    private void toggleBookmark() {
        Tab tab = currentTab();
        if (newTabVisible || TextUtils.isEmpty(tab.url)
                || (!tab.url.startsWith("http://") && !tab.url.startsWith("https://"))) {
            toast("Сначала откройте сайт");
            return;
        }
        try {
            JSONArray arr = loadArray("bookmarks");
            JSONArray out = new JSONArray();
            boolean removed = false;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                if (tab.url.equals(o.optString("u"))) {
                    removed = true;
                    continue;
                }
                out.put(o);
            }
            if (!removed) {
                JSONArray next = new JSONArray();
                next.put(new JSONObject()
                        .put("u", tab.url)
                        .put("t", TextUtils.isEmpty(tab.title) ? prettyUrl(tab.url) : tab.title));
                for (int i = 0; i < out.length(); i++) next.put(out.opt(i));
                out = next;
            }
            saveArray("bookmarks", out);
            toast(removed ? "Удалено из закладок" : "Добавлено в закладки");
        } catch (Exception e) {
            toast("Не удалось сохранить закладку");
        }
    }

    private void openBookmarks() {
        JSONArray arr = loadArray("bookmarks");
        int n = arr.length();
        if (n == 0) {
            toast("Закладок пока нет");
            return;
        }
        final String[] urls = new String[n];
        final String[] items = new String[n];
        for (int i = 0; i < n; i++) {
            JSONObject o = arr.optJSONObject(i);
            urls[i] = o == null ? "" : o.optString("u");
            items[i] = (o == null ? "" : o.optString("t", prettyUrl(urls[i]))) + "\n" + prettyUrl(urls[i]);
        }
        new AlertDialog.Builder(this)
                .setTitle("Закладки")
                .setItems(items, (d, which) -> {
                    if (!TextUtils.isEmpty(urls[which])) navigateTo(urls[which]);
                })
                .setPositiveButton("Закрыть", null)
                .setNeutralButton("Очистить", (d, w) -> {
                    prefs.edit().remove("bookmarks").apply();
                    toast("Закладки очищены");
                })
                .show();
    }

    /* ============================ Settings & about ============================ */

    private void openSettings() {
        int current = 0;
        String key = engineKey();
        for (int i = 0; i < ENGINE_KEYS.length; i++) {
            if (ENGINE_KEYS[i].equals(key)) current = i;
        }
        new AlertDialog.Builder(this)
                .setTitle("Поисковая система")
                .setSingleChoiceItems(ENGINE_LABELS, current, (d, which) -> {
                    prefs.edit().putString("engine", ENGINE_KEYS[which]).apply();
                    toast("Поиск: " + ENGINE_LABELS[which]);
                    d.dismiss();
                })
                .setPositiveButton("Очистить данные", (d, w) -> clearBrowsingData())
                .setNegativeButton("Закрыть", null)
                .show();
    }

    private void clearBrowsingData() {
        try {
            CookieManager.getInstance().removeAllCookies(null);
            CookieManager.getInstance().flush();
            webView.clearCache(true);
            webView.clearHistory();
            WebStorage.getInstance().deleteAllData();
            prefs.edit().remove("history").apply();
            toast("История и данные сайтов очищены");
        } catch (Exception e) {
            toast("Не удалось очистить данные");
        }
    }

    private void openAbout() {
        new AlertDialog.Builder(this)
                .setTitle("Open Browser Mobile")
                .setMessage("Версия " + VERSION + "\n\nЛёгкий браузер для телефона: поиск, вкладки, история и закладки.\n\n"
                        + "github.com/viptopchick123-cmd/OpenBrowser")
                .setPositiveButton("ОК", null)
                .show();
    }

    /* ============================ Downloads ============================ */

    private String safeFileName(String name) {
        if (TextUtils.isEmpty(name)) return "download";
        String s = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (s.isEmpty() || s.equals(".") || s.equals("..")) s = "download";
        return s;
    }

    private String displayNameForUri(Uri uri, String fallback) {
        try (Cursor cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) {
                    String value = cursor.getString(index);
                    if (!TextUtils.isEmpty(value)) return value;
                }
            }
        } catch (Exception ignored) {
        }
        String last = uri.getLastPathSegment();
        return TextUtils.isEmpty(last) ? fallback : last;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_SAVE_FILE) return;
        String url = pendingDownloadUrl;
        String userAgent = pendingDownloadUserAgent;
        String referer = pendingDownloadReferer;
        pendingDownloadUrl = null;
        pendingDownloadUserAgent = null;
        pendingDownloadReferer = null;
        if (resultCode != RESULT_OK || data == null || data.getData() == null || TextUtils.isEmpty(url)) {
            return;
        }
        Uri destination = data.getData();
        String name = displayNameForUri(destination, "download");
        startFileDownload(url, userAgent, referer, destination, name);
    }

    private void startFileDownload(String url, String userAgent, String referer, Uri destination, String name) {
        toast("Скачивание: " + name);
        Context appContext = getApplicationContext();
        downloadExecutor.execute(() -> {
            HttpURLConnection connection = null;
            InputStream input = null;
            OutputStream output = null;
            boolean success = false;
            try {
                String currentUrl = url;
                int redirects = 0;
                while (true) {
                    URL target = new URL(currentUrl);
                    HttpURLConnection c = (HttpURLConnection) target.openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("User-Agent", userAgent != null ? userAgent : "Mozilla/5.0");
                    c.setRequestProperty("Accept", "*/*");
                    if (referer != null && (referer.startsWith("http://") || referer.startsWith("https://"))) {
                        c.setRequestProperty("Referer", referer);
                    }
                    String cookie = CookieManager.getInstance().getCookie(currentUrl);
                    if (cookie != null && !cookie.isEmpty()) c.setRequestProperty("Cookie", cookie);
                    c.connect();
                    int code = c.getResponseCode();
                    if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                        String location = c.getHeaderField("Location");
                        c.disconnect();
                        if (TextUtils.isEmpty(location) || ++redirects > 8) {
                            throw new IOException("Too many redirects");
                        }
                        currentUrl = new URL(target, location).toString();
                        continue;
                    }
                    if (code < 200 || code >= 300) {
                        c.disconnect();
                        throw new IOException("HTTP " + code);
                    }
                    connection = c;
                    input = c.getInputStream();
                    break;
                }
                output = appContext.getContentResolver().openOutputStream(destination, "w");
                if (output == null) throw new IOException("No output stream");
                byte[] buffer = new byte[65536];
                int read;
                while ((read = input.read(buffer)) != -1) {
                    output.write(buffer, 0, read);
                }
                output.flush();
                success = true;
            } catch (Exception ignored) {
                success = false;
            } finally {
                if (output != null) {
                    try {
                        output.close();
                    } catch (Exception ignored) {
                    }
                }
                if (input != null) {
                    try {
                        input.close();
                    } catch (Exception ignored) {
                    }
                }
                if (connection != null) connection.disconnect();
            }
            if (!success) {
                try {
                    appContext.getContentResolver().delete(destination, null, null);
                } catch (Exception ignored) {
                }
            }
            final boolean ok = success;
            runOnUiThread(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    toast(ok ? "Сохранено: " + name : "Не удалось скачать файл");
                }
            });
        });
    }

    /* ============================ Misc ============================ */

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    private void hideKeyboard() {
        View v = getCurrentFocus();
        if (v == null) return;
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null) imm.hideSoftInputFromWindow(v.getWindowToken(), 0);
        v.clearFocus();
    }

    @Override
    public void onBackPressed() {
        if (leftOpen || rightOpen) {
            closeDrawers();
            return;
        }
        if (newTabVisible) {
            if (tabs.size() > 1) {
                closeTab(activeTab);
                return;
            }
            long now = System.currentTimeMillis();
            if (now - lastBackPress < 2000) {
                super.onBackPressed();
            } else {
                lastBackPress = now;
                toast("Нажмите ещё раз для выхода");
            }
            return;
        }
        if (webView.canGoBack()) {
            webView.goBack();
            return;
        }
        if (tabs.size() > 1) {
            closeTab(activeTab);
            return;
        }
        goHome();
    }

    @Override
    protected void onDestroy() {
        downloadExecutor.shutdownNow();
        if (webView != null) {
            try {
                webView.stopLoading();
                webView.destroy();
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }
}
