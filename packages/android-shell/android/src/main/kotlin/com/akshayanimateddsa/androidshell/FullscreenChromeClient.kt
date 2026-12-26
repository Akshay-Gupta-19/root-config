// Makes a page's fullscreen (the Fullscreen API) fill the phone's screen: the WebView hands over
// the fullscreen element as a view, shown above everything with the system bars hidden until it
// ends.
package com.akshayanimateddsa.androidshell

import android.view.View
import android.view.ViewGroup
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.Window
import android.view.WindowInsets
import android.webkit.WebChromeClient

internal class FullscreenChromeClient(private val window: Window) : WebChromeClient() {
    private var shown: Shown? = null

    private class Shown(val view: View, val callback: CustomViewCallback)

    override fun onShowCustomView(view: View, callback: CustomViewCallback) {
        if (shown != null) return callback.onCustomViewHidden()
        shown = Shown(view, callback)
        (window.decorView as ViewGroup).addView(view, matchParent())
        window.insetsController?.hide(WindowInsets.Type.systemBars())
    }

    override fun onHideCustomView() {
        val leaving = shown ?: return
        shown = null
        (window.decorView as ViewGroup).removeView(leaving.view)
        window.insetsController?.show(WindowInsets.Type.systemBars())
        leaving.callback.onCustomViewHidden()
    }

    /** Leaves fullscreen; false when the page wasn't in fullscreen. */
    fun exitFullscreen(): Boolean {
        if (shown == null) return false
        onHideCustomView()
        return true
    }

    private fun matchParent() = ViewGroup.LayoutParams(MATCH_PARENT, MATCH_PARENT)
}
