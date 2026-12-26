# AGENTS.md — packages/android-shell (`@akshayanimateddsa/android-shell`)

Read the root [`../../AGENTS.md`](../../AGENTS.md) first; these rules add to it. What the package is
and how to use it: [`README.md`](README.md), whose "Public types" table is the package's index.

## Purpose
The broad package for generic **Android** pieces: an app that shows a site bundled in it. Kotlin,
built inside the app's own Gradle build from `node_modules` (no Maven publishing). A new generic
Android piece goes here, not into a new package.

Not responsible for: a site's pages, its sign-in or what is free or paid (the site's own code
decides, reading the user-agent token), signing or publishing an app.

## Invariants
- Generic only: no site's names, hosts, colours or paths; an app passes them in `ShellSettings`.
- No runtime dependencies, only the Android platform (minSdk 30): no AndroidX.
- Pure core, thin edges: `ShellSettings`, `LinkRouter`, `AssetPaths` and `BundledOrigin` import
  nothing from `android.*` and are unit tested; the activity and the WebView clients only wire them.
- Small public surface: `explicitApi()` is on; only the types in the README's table are `public`, and
  a new public type gets a line there.
- The page is served only from the app's assets: no file or content access in the WebView.
- Kotlin follows the same clean code rules as the JavaScript, the measurable ones held by detekt
  with root-config's `detekt.yml`.

## Gotchas
- The library's `android/build.gradle.kts` names plugins without versions: the app's build (or this
  folder's own `build.gradle.kts`) declares them, so both must use plugin versions the library builds with.
- Only `android/build.gradle.kts` and `android/src/main` are in the npm package (`files`); the
  Gradle wrapper and the tests stay in the repository.
- Android 13+ sends back to the `OnBackInvokedCallback`, older versions to `onBackPressed`: both call `goBack`.

## Testing
`npm run test:android` (root, or here): JUnit tests of the pure parts and detekt. CI runs it.
