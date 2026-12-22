plugins {
    id("com.android.application") version "8.11.0"
}

android {
    namespace = "br.dev.aztech.oficinademundos"
    compileSdk = 36

    defaultConfig {
        applicationId = "br.dev.aztech.oficinademundos"
        minSdk = 29
        targetSdk = 36
        versionCode = 5
        versionName = "0.2.3"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

val webAssets by tasks.registering(Sync::class) {
    val fontesWeb = rootProject.layout.projectDirectory.dir("../outputs")
    from(fontesWeb.dir("oficina-v3")) { into("oficina-v3") }
    from(fontesWeb.dir("oficina-v2")) {
        include("componentes/desenho.js", "componentes/universo.js", "componentes/astros.js")
        include("fontes/manrope*")
        into("oficina-v2")
    }
    into(layout.buildDirectory.dir("generated/oficina-assets"))
}

android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/oficina-assets"))
tasks.named("preBuild") { dependsOn(webAssets) }

dependencies {
    implementation("androidx.activity:activity:1.10.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
