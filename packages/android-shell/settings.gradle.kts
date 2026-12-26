// The Gradle build that develops and tests the library on its own, in this repository. An app builds
// the library inside its own Gradle build instead (README "Using it"), so nothing here is published.
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "android-shell"
include(":android")
