// Which file in the app's assets answers a request to the bundled site, and with which content
// type. Pure: BundledAssetLoader opens the file. A folder asks for its index.html, as a static host
// does.
package com.akshayanimateddsa.androidshell

private const val DEFAULT_MIME_TYPE = "application/octet-stream"

private val MIME_TYPES = mapOf(
    "html" to "text/html",
    "js" to "text/javascript",
    "mjs" to "text/javascript",
    "css" to "text/css",
    "json" to "application/json",
    "svg" to "image/svg+xml",
    "png" to "image/png",
    "jpg" to "image/jpeg",
    "jpeg" to "image/jpeg",
    "webp" to "image/webp",
    "gif" to "image/gif",
    "ico" to "image/x-icon",
    "woff" to "font/woff",
    "woff2" to "font/woff2",
    "ttf" to "font/ttf",
    "txt" to "text/plain",
    "xml" to "application/xml",
    "mp4" to "video/mp4",
    "webm" to "video/webm",
)

/** The asset that answers `url`; null when `url` isn't on the bundled site or climbs out of it. */
internal fun assetPathFor(url: String): String? {
    val uri = parsedOrNull(url)?.takeIf(::isBundled) ?: return null
    val path = uri.path.removePrefix("/")
    return when {
        path.split("/").contains("..") -> null
        path.isEmpty() || path.endsWith("/") -> "${path}index.html"
        else -> path
    }
}

internal fun mimeTypeFor(assetPath: String): String =
    MIME_TYPES[assetPath.substringAfterLast('.', "").lowercase()] ?: DEFAULT_MIME_TYPE
