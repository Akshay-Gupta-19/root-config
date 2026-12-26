// What ShellSettings promises: good settings are accepted, and each wrong value stops the app with
// a message naming the field and how to fix it.
package com.akshayanimateddsa.androidshell

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

internal val EXAMPLE = ShellSettings(
    startPage = "lab/index.html",
    inAppPaths = listOf("lab/"),
    websiteOrigin = "https://example.com",
    userAgentToken = "ExampleApp/1",
)

class ShellSettingsTest {
    private fun refusal(build: () -> ShellSettings): String =
        assertThrows(IllegalArgumentException::class.java) { build() }.message.orEmpty()

    @Test
    fun `the start url is the start page on the bundled site`() {
        assertEquals("https://appassets.androidplatform.net/lab/index.html", EXAMPLE.startUrl())
    }

    @Test
    fun `the user agent keeps the WebView's own and adds the token after it`() {
        val marked = EXAMPLE.markedUserAgent("Mozilla/5.0 Chrome")
        assertEquals("Mozilla/5.0 Chrome ExampleApp/1", marked)
    }

    @Test
    fun `a start page outside the in-app paths is refused`() {
        val message = refusal { EXAMPLE.copy(startPage = "other/index.html") }
        assertTrue(message.contains("ShellSettings.startPage"))
    }

    @Test
    fun `an absolute or climbing path is refused`() {
        assertTrue(refusal { EXAMPLE.copy(startPage = "/lab/index.html") }.contains("startPage"))
        assertTrue(refusal { EXAMPLE.copy(inAppPaths = listOf("../lab/")) }.contains("inAppPaths"))
    }

    @Test
    fun `an in-app path must be a folder ending in a slash`() {
        assertTrue(refusal { EXAMPLE.copy(inAppPaths = listOf("lab")) }.contains("ending in /"))
    }

    @Test
    fun `the website origin must be https with no path`() {
        for (origin in listOf("http://example.com", "https://example.com/")) {
            assertTrue(refusal { EXAMPLE.copy(websiteOrigin = origin) }.contains("websiteOrigin"))
        }
    }

    @Test
    fun `a user agent token with spaces is refused`() {
        val message = refusal { EXAMPLE.copy(userAgentToken = "Example App") }
        assertTrue(message.contains("userAgentToken"))
    }
}
