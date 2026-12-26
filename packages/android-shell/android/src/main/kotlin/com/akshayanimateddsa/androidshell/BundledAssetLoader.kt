// Answers the WebView's requests to the bundled site from the app's assets (AssetPaths decides
// which file and content type). A missing file is a 404, as on a website, so the page's own error
// handling runs.
package com.akshayanimateddsa.androidshell

import android.content.res.AssetManager
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.FileNotFoundException

private const val NOT_FOUND = 404
private const val ENCODING = "utf-8"

internal class BundledAssetLoader(private val assets: AssetManager) {
    /** The response for `url`, or null to let the WebView fetch it from the network. */
    fun responseFor(url: String): WebResourceResponse? {
        val assetPath = assetPathFor(url) ?: return null
        return try {
            WebResourceResponse(mimeTypeFor(assetPath), ENCODING, assets.open(assetPath))
        } catch (_: FileNotFoundException) {
            notFound(assetPath)
        }
    }

    private fun notFound(assetPath: String): WebResourceResponse {
        val body = ByteArrayInputStream("Not in the app: $assetPath".toByteArray())
        return WebResourceResponse("text/plain", ENCODING, NOT_FOUND, "Not Found", emptyMap(), body)
    }
}
