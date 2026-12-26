// What LinkRouter promises: in-app pages stay, the site's other pages open on the live site with
// their query and fragment, and every other address opens outside the app.
package com.akshayanimateddsa.androidshell

import org.junit.Assert.assertEquals
import org.junit.Test

class LinkRouterTest {
    private val router = LinkRouter(EXAMPLE)

    @Test
    fun `a page under an in-app path stays in the app`() {
        assertEquals(LinkRoute.InApp, router.routeFor("$BUNDLED_ORIGIN/lab/two-sum.html?full"))
    }

    @Test
    fun `another page of the site opens on the live site, query and fragment kept`() {
        assertEquals(
            LinkRoute.Outside("https://example.com/course.html?coupon=A%20B#faq"),
            router.routeFor("$BUNDLED_ORIGIN/course.html?coupon=A%20B#faq"),
        )
    }

    @Test
    fun `another site or app opens outside, unchanged`() {
        assertEquals(LinkRoute.Outside("https://youtu.be/x"), router.routeFor("https://youtu.be/x"))
        val whatsApp = "whatsapp://send?text=hi"
        assertEquals(LinkRoute.Outside(whatsApp), router.routeFor(whatsApp))
    }

    @Test
    fun `an address that isn't a valid URI opens outside, for the system to judge`() {
        val bad = "https://bad host/"
        assertEquals(LinkRoute.Outside(bad), router.routeFor(bad))
    }
}
