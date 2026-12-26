// The one screen of an app built on the shell: a full-screen WebView showing the site bundled in
// the app's assets. An app extends it and gives its ShellSettings; the app's manifest declares the
// activity with `android:configChanges` so turning the phone keeps the page (README "Using it").
package com.akshayanimateddsa.androidshell

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.webkit.WebView
import android.widget.Toast
import android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT

private val SYSTEM_BARS_AND_CUTOUT =
    WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()

public abstract class BundledSiteActivity : Activity() {
    protected abstract val shellSettings: ShellSettings
    private lateinit var webView: WebView
    private lateinit var chrome: FullscreenChromeClient

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setDecorFitsSystemWindows(false)
        chrome = FullscreenChromeClient(window)
        webView = createWebView()
        setContentView(webView)
        handleBackInPage()
        val restored = savedInstanceState?.let(webView::restoreState)
        if (restored == null) webView.loadUrl(shellSettings.startUrl())
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }

    @Deprecated("Android 13+ calls the callback registered in handleBackInPage instead.")
    override fun onBackPressed() {
        goBack()
    }

    private fun createWebView(): WebView = WebView(this).apply {
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.userAgentString = shellSettings.markedUserAgent(settings.userAgentString)
        setBackgroundColor(Color.TRANSPARENT)
        val router = LinkRouter(shellSettings)
        webViewClient = ShellWebViewClient(BundledAssetLoader(assets), router, ::openOutside)
        webChromeClient = chrome
        setOnApplyWindowInsetsListener { view, insets -> padForSystemBars(view, insets) }
    }

    private fun padForSystemBars(view: View, insets: WindowInsets): WindowInsets {
        val bars = insets.getInsets(SYSTEM_BARS_AND_CUTOUT)
        view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
        return WindowInsets.CONSUMED
    }

    private fun handleBackInPage() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        onBackInvokedDispatcher.registerOnBackInvokedCallback(PRIORITY_DEFAULT, ::goBack)
    }

    private fun goBack() {
        if (chrome.exitFullscreen()) return
        if (webView.canGoBack()) return webView.goBack()
        finish()
    }

    private fun openOutside(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "No app on this phone can open $url", Toast.LENGTH_LONG).show()
        }
    }
}
