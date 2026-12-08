plugins {
    id("com.android.application")
}

android {
    namespace = "no.techpomoshnik.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "no.techpomoshnik.app"
        minSdk = 23
        targetSdk = 34
        versionCode = providers.gradleProperty("appVersionCode").getOrElse("2").toInt()
        versionName = providers.gradleProperty("appVersionName").getOrElse("1.1.0")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
