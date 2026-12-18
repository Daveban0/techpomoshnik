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

The GitHub Actions workflow builds the same APK and uploads it as the `TechPomoshnik-APK` **test artifact**. A debug artifact is not a public update.

## Release cadence

Prepare one public Android version after every three website updates published from `main`. Count one production website change per first-parent commit, even if it changes both languages or includes several files. Docs, CI, Android-only changes and cache-version-only edits do not count. The current cycle starts after the camera test commit; Actions shows the progress in the build summary.

After three published site changes, review the APK and publish it separately from the build. Prefer a verified in-place update using a stable key under the owner's control. Test that path in an emulator with a saved note and a favorite. If the owner accepts a fresh installation and the certificates differ, publish only a verified APK marked as a **fresh installation**, not an in-place update. Warn users to preserve notes and favorites outside the app before removing an older version; not every old version has a backup button. Do not send signing keys or passwords through chat, upload them as artifacts, or commit them. Move the `START` checkpoint in `release_cadence.py` to the released source commit only after the public APK is available and its download is verified.

### Check a candidate before any publication

With Android SDK Build Tools on the path (or specify their executable paths explicitly):

```sh
python3 android-app/verify_apk_update.py previous-public.apk candidate.apk
```

This conservative check rejects changed certificates (including unverified rotation), different package IDs, non-increasing version codes and unrecognized results. A pass is not proof of data retention. On a disposable emulator, install the exact old public APK, save a guide note and a favorite, install the candidate with `adb -s emulator-5554 install -r candidate.apk` without clearing data, reopen it and confirm both entries. Keep the existing public version if any check fails.
