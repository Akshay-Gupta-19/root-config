// Where a link that a page follows opens: inside the app, or outside it (the browser, or the app
// that owns the address, such as WhatsApp). A page of the site that isn't in the app opens on the
// live site. Pure, so it is tested without a device.
package com.akshayanimateddsa.androidshell

import java.net.URI

internal sealed interface LinkRoute {
    data object InApp : LinkRoute

    data class Outside(val url: String) : LinkRoute
}

internal class LinkRouter(private val settings: ShellSettings) {
    fun routeFor(url: String): LinkRoute {
        val uri = parsedOrNull(url)?.takeIf(::isBundled) ?: return LinkRoute.Outside(url)
        return if (isInApp(uri)) LinkRoute.InApp else LinkRoute.Outside(onLiveSite(uri))
    }

    private fun isInApp(uri: URI): Boolean {
        val path = uri.path.removePrefix("/")
        return settings.inAppPaths.any(path::startsWith)
    }

    private fun onLiveSite(uri: URI): String {
        val query = uri.rawQuery?.let { "?$it" } ?: ""
        val fragment = uri.rawFragment?.let { "#$it" } ?: ""
        return settings.websiteOrigin + uri.rawPath + query + fragment
    }
}
