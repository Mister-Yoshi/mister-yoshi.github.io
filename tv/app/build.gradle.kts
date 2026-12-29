plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

/* HS Reisinformatie op tv: een kleine Android TV-app (Chromecast met Google TV) die het kiesscherm hs_tv.html en de borden van de site
   in volledig scherm toont. Zelfde vaste sleutel als de horloge-app (geheimen WEAR_KEYSTORE_B64 / WEAR_KEYSTORE_PASS), zodat updates
   over de bestaande app heen gaan. */
android {
    namespace = "nl.hs.tv"
    compileSdk = 35

    defaultConfig {
        applicationId = "nl.hs.tv"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "1.1"
    }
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
}
