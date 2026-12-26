// Where the bundled site is served from inside the WebView, and the URL parsing the pure parts
// share. appassets.androidplatform.net is the host Android reserves for an app's own files: it
// never reaches the network, and pages on it get a normal https origin (ES modules and storage work
// as on a website).
package com.akshayanimateddsa.androidshell

import java.net.URI
import java.net.URISyntaxException

internal const val BUNDLED_HOST = "appassets.androidplatform.net"
internal const val BUNDLED_ORIGIN = "https://$BUNDLED_HOST"

/** `url` parsed, or null when it isn't a valid URI. */
internal fun parsedOrNull(url: String): URI? =
    try {
        URI(url)
    } catch (_: URISyntaxException) {
        null
    }

/** Whether `uri` points at the bundled site. */
internal fun isBundled(uri: URI): Boolean = uri.scheme == "https" && uri.host == BUNDLED_HOST
