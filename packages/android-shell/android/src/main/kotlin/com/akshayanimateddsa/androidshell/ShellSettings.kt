// What an app tells the shell: the page that opens first, which pages stay inside the app, where
// the rest of the site lives, and the token that marks the app in the user agent. Checked once,
// when the app builds it, so a wrong value stops the app at start with a message saying what to
// fix.
package com.akshayanimateddsa.androidshell

private val USER_AGENT_TOKEN = Regex("[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)?")
private val ORIGIN = Regex("https://[a-z0-9.-]+")

public data class ShellSettings(
    /** The first page, as a path inside the app's assets: `"lab/index.html"`. */
    val startPage: String,
    /** Path prefixes whose pages open in the app (`"lab/"`); others open on [websiteOrigin]. */
    val inAppPaths: List<String>,
    /** The live site, for pages that aren't in the app: `"https://example.com"`. */
    val websiteOrigin: String,
    /** Added to the WebView's user agent so the page knows it runs in the app: `"ExampleApp/1"`. */
    val userAgentToken: String,
) {
    init {
        inAppPaths.forEach(::checkInAppPath)
        checkStartPage()
        require(ORIGIN.matches(websiteOrigin)) {
            problem("websiteOrigin", websiteOrigin, HTTPS_ORIGIN)
        }
        require(USER_AGENT_TOKEN.matches(userAgentToken)) {
            problem("userAgentToken", userAgentToken, ONE_WORD)
        }
    }

    /** The WebView's own user agent with [userAgentToken] after it. */
    internal fun markedUserAgent(webViewUserAgent: String): String =
        "$webViewUserAgent $userAgentToken"

    internal fun startUrl(): String = "$BUNDLED_ORIGIN/$startPage"

    private fun checkInAppPath(path: String) {
        require(isRelative(path) && path.endsWith("/")) { problem("inAppPaths", path, FOLDER) }
    }

    private fun checkStartPage() {
        require(isRelative(startPage)) { problem("startPage", startPage, RELATIVE_FILE) }
        require(inAppPaths.any(startPage::startsWith)) {
            problem("startPage", startPage, "inside one of inAppPaths $inAppPaths")
        }
    }
}

private const val HTTPS_ORIGIN = "an https origin with no path"
private const val ONE_WORD = "one word (letters, digits . _ -) with an optional /version"
private const val FOLDER = "a relative folder path ending in /"
private const val RELATIVE_FILE = "a relative path inside the app's assets"

private fun problem(field: String, value: String, expected: String): String =
    "ShellSettings.$field is \"$value\" but must be $expected: " +
        "fix it where the app builds its ShellSettings."

private fun isRelative(path: String): Boolean =
    path.isNotBlank() && !path.startsWith("/") && !path.contains("..")
