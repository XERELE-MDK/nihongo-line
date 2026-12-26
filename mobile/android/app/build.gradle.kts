import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    // After the Android and Kotlin plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val home = rootDir.resolve("../..")

android {
    // The name of the former app: this one installs over it and finds its progress.
    namespace = "line.nihongo"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    defaultConfig {
        applicationId = "line.nihongo"
        minSdk = 26
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }
    // The same files as the web app, taken where they are: lessons and voices sit at the root of the assets.
    sourceSets["main"].assets.srcDirs(home.resolve("public/data"), home.resolve("public/audio"))
    signingConfigs.create("home") {
        // Android only installs an update signed with the same key: keep data/android.keystore.
        storeFile = home.resolve("data/android.keystore")
        storePassword = "nihongo"
        keyAlias = "app"
        keyPassword = "nihongo"
    }
    buildTypes {
        release {
            signingConfig = signingConfigs["home"]
            isMinifyEnabled = false
            isShrinkResources = false
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
