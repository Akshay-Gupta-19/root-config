// What AssetPaths promises: a request to the bundled site names the asset that answers it (a folder
// its index.html), nothing outside the site or above it is served, and each file gets its content
// type.
package com.akshayanimateddsa.androidshell

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AssetPathsTest {
    @Test
    fun `a file on the bundled site is the asset at the same path, query left out`() {
        assertEquals("lab/js/main.js", assetPathFor("$BUNDLED_ORIGIN/lab/js/main.js?v=2"))
    }

    @Test
    fun `a folder is answered by its index page`() {
        assertEquals("lab/index.html", assetPathFor("$BUNDLED_ORIGIN/lab/"))
        assertEquals("index.html", assetPathFor("$BUNDLED_ORIGIN/"))
    }

    @Test
    fun `an encoded name is decoded to the file's real name`() {
        assertEquals("lab/my file.css", assetPathFor("$BUNDLED_ORIGIN/lab/my%20file.css"))
    }

    @Test
    fun `another site is left to the network`() {
        assertNull(assetPathFor("https://fonts.googleapis.com/css2"))
    }

    @Test
    fun `a path that climbs out of the site is refused`() {
        assertNull(assetPathFor("$BUNDLED_ORIGIN/lab/../../secret.txt"))
    }

    @Test
    fun `ES modules are served as JavaScript, whatever the case of the extension`() {
        assertEquals("text/javascript", mimeTypeFor("lab/main.js"))
        assertEquals("text/javascript", mimeTypeFor("lab/MAIN.MJS"))
    }

    @Test
    fun `an unknown extension is served as plain bytes`() {
        assertEquals("application/octet-stream", mimeTypeFor("lab/data.bin"))
        assertEquals("application/octet-stream", mimeTypeFor("lab/LICENSE"))
    }
}
