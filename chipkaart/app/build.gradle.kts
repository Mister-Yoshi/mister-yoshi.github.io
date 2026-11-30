plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "nl.hs.chipkaart"
    compileSdk = 35

    defaultConfig {
        applicationId = "nl.hs.chipkaart"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }
    // Zelfde vaste HS-sleutel als de horloge-app (GitHub-geheimen WEAR_KEYSTORE_B64 / WEAR_KEYSTORE_PASS)
    val ksPass = System.getenv("WEAR_KEYSTORE_PASS") ?: ""
    signingConfigs {
        create("hs") {
            storeFile = rootProject.file("hs-release.p12")
            storeType = "pkcs12"
            storePassword = ksPass
            keyAlias = "hs"
            keyPassword = ksPass
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (ksPass.isNotEmpty()) signingConfigs.getByName("hs") else signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.13.1")
}
