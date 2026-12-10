# TechПомощник for Android

This is an offline-first Android app containing the bilingual TechПомощник library inside a native Android shell. It bundles the Russian and English guides, diagnostics and reference pages, so the core library works without a network connection. The shell adds a responsive mobile layout with system-aware light/dark themes, a quick search overlay, swipeable feature cards, and a fixed five-tab bottom bar with labels constrained to their own tabs. Android's Back gesture closes an open search or More sheet first, then follows in-app page history instead of immediately exiting. External official-support links open in the user's browser.

## Build

Requirements: JDK 17, Android SDK Platform 35 and Gradle 8.9.

From the repository root:

```sh
python3 android-app/sync_site.py
gradle -p android-app --no-daemon assembleDebug
```

The installable, debug-signed APK is created at:

```text
android-app/app/build/outputs/apk/debug/app-debug.apk
```

The GitHub Actions workflow builds the same APK and uploads it as the `TechPomoshnik-APK` artifact. Successful builds on `main` also publish a versioned GitHub Release with the APK attached.
