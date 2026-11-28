plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "nl.hs.indienst"
    compileSdk = 35

    defaultConfig {
        applicationId = "nl.hs.indienst"
        minSdk = 30
        targetSdk = 34
        versionCode = 4
        versionName = "1.3"
    }
    // Vaste sleutel, zodat updates over de bestaande app heen passen (en je dienst bewaard blijft).
    // Sleutel en wachtwoord staan als geheimen in GitHub (WEAR_KEYSTORE_B64, WEAR_KEYSTORE_PASS); de build zet het bestand klaar.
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
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.wear.compose:compose-material:1.4.0")
    implementation("androidx.wear.compose:compose-foundation:1.4.0")
    implementation("androidx.wear:wear-input:1.1.0")
    implementation("androidx.wear.tiles:tiles:1.4.1")
    implementation("androidx.wear.protolayout:protolayout:1.2.1")
    implementation("androidx.wear.protolayout:protolayout-material:1.2.1")
    implementation("androidx.wear.protolayout:protolayout-expression:1.2.1")
    implementation("androidx.concurrent:concurrent-futures-ktx:1.2.0")
    implementation("androidx.wear.watchface:watchface-complications-data-source-ktx:1.2.1")
}
