plugins {
    id("com.android.application")
}

android {
    namespace = "com.corchosoft.emdviewer"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.corchosoft.emdviewer"
        minSdk = 26
        targetSdk = 35
        versionCode = 8
        versionName = "0.2.7"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("com.google.android.material:material:1.12.0")
}
