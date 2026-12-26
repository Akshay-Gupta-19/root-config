// The plugin versions for building the library here, and detekt with root-config's clean code limits
// (`../../detekt.yml`). An app that uses the library declares the same plugins in its own build.
plugins {
    id("com.android.library") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("io.gitlab.arturbosch.detekt") version "1.23.8"
}

detekt {
    config.setFrom("../../detekt.yml")
    buildUponDefaultConfig = true
    source.setFrom("android/src")
}
