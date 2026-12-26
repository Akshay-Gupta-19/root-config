// Connects the WebView to the shell: requests to the bundled site are answered from the assets, and
// each link a page follows goes where LinkRouter says.
package com.akshayanimateddsa.androidshell

import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient

internal class ShellWebViewClient(
    private val loader: BundledAssetLoader,
    private val router: LinkRouter,
    private val openOutside: (url: String) -> Unit,
) : WebViewClient() {
    override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest,
    ): WebResourceResponse? = loader.responseFor(request.url.toString())

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
        when (val route = router.routeFor(request.url.toString())) {
            LinkRoute.InApp -> false
            is LinkRoute.Outside -> {
                openOutside(route.url)
                true
            }
        }
}
