# @akshayanimateddsa/android-shell

An Android app for a static site that ships inside the app: one full-screen WebView that serves the
site from the app's `assets/` at `https://appassets.androidplatform.net/` (a real https origin, so ES
modules and storage work as on the website, offline). Links to pages that aren't in the app open on
the live site, other addresses in the app that owns them; the page's fullscreen fills the screen, and
back goes back in the page. Kotlin sources, no runtime dependencies, Android 11 (API 30) and up.

## Public types (the index)
| Type | What it is |
| --- | --- |
| `BundledSiteActivity` | The app's one screen: extend it and give `shellSettings` |
| `ShellSettings` | The start page, the in-app paths, the live site's origin and the user-agent token; checked when built |

Everything else is `internal`: `LinkRouter` (where a link opens), `AssetPaths` (which asset and
content type answers a request), `BundledAssetLoader`, `ShellWebViewClient`, `FullscreenChromeClient`.

## Using it
The npm package carries the library's Gradle module (`android/`). An app's Gradle build includes it
from `node_modules`, so the version is the one in the app's `package.json`:

```kotlin
// settings.gradle.kts
include(":android-shell")
project(":android-shell").projectDir = file("../node_modules/@akshayanimateddsa/android-shell/android")

// build.gradle.kts (root): the plugins the library applies, with versions
plugins {
    id("com.android.application") version "8.7.3" apply false
    id("com.android.library") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}

// app/build.gradle.kts
dependencies { implementation(project(":android-shell")) }
```

```kotlin
class MainActivity : BundledSiteActivity() {
    override val shellSettings = ShellSettings(
        startPage = "lab/index.html",
        inAppPaths = listOf("lab/"),
        websiteOrigin = "https://example.com",
        userAgentToken = "ExampleApp/1",
    )
}
```

```xml
<!-- AndroidManifest.xml: configChanges keeps the page when the phone turns -->
<uses-permission android:name="android.permission.INTERNET" />
<activity android:name=".MainActivity" android:exported="true"
    android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden">
  <intent-filter>
    <action android:name="android.intent.action.MAIN" />
    <category android:name="android.intent.category.LAUNCHER" />
  </intent-filter>
</activity>
```

The page can tell it runs in the app from `navigator.userAgent`, which ends with `userAgentToken`.
`INTERNET` is only needed for what the site loads from other hosts (web fonts, videos).

## Developing
`npm run test:android` here (or `./gradlew test detekt`): the JUnit tests of the pure parts and detekt
with root-config's `detekt.yml`. Needs a JDK 17+ and the Android SDK (`ANDROID_HOME`).
