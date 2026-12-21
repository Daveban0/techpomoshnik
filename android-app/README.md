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

The website and APK must contain the **same checked source revision**. The workflow `.github/workflows/release-android-apk.yml` is manually dispatched only after the matching website revision is on `main` and GitHub Pages has deployed it. It selects the next Android version, builds the APK, compares its packaged assets with the live website, checks the package/version/signing identity against the latest public APK, runs an Android emulator smoke test, then publishes a GitHub release.

If the signing certificate matches and the version code increases, the release is labelled as an update. If only the certificate differs, the workflow labels the release **fresh installation required** and warns that uninstalling the old app erases its local data. Export notes and favorites outside the app before uninstalling. A matching certificate is not a substitute for a stable owner-controlled release key; this repository does not contain signing secrets. Never send signing keys or passwords through chat, upload them as artifacts, or commit them.

The published GitHub release, not a test artifact, is the public APK. After release, run the regular APK workflow on `main` to confirm its release-cadence gate passes.

### Check a candidate before any publication

With Android SDK Build Tools on the path (or specify their executable paths explicitly):

```sh
python3 android-app/verify_apk_update.py previous-public.apk candidate.apk
```

This conservative check rejects changed certificates (including unverified rotation), different package IDs, non-increasing version codes and unrecognized results. A pass is not proof of data retention. On a disposable emulator, install the exact old public APK, save a guide note and a favorite, install the candidate with `adb -s emulator-5554 install -r candidate.apk` without clearing data, reopen it and confirm both entries. If these checks fail, do not call the candidate an update. A separately verified fresh-install candidate may be released only under the explicit fresh-install path above.


### Moving local data between installations

Before removing a version with a different signature, open **More → Privacy → Backup** in that version. Save a JSON file in shared Downloads or Documents if available, or copy the backup text to a private file outside Tech Helper. Check that the copy opens before uninstalling. In the new app, open the file or paste the text, review the counts and confirm only if they look right. Existing notes and checked steps are not overwritten. If the previous version can export only notes and guides, it cannot recover a saved-app shortlist.

The Android controls use the system document picker for the selected file, without broad storage permission. Browser download/upload and older WebView copy/paste remain separate from this path. Use `bash android-app/test_backup_document.sh` to test the size-bounded UTF-8 codec. The website regression tests cover the merge preview and simulated native bridge; physical-device picker behavior should still be exercised on a supported test phone.

### Local camera and microphone tests

The packaged diagnostics pages use the same permission-based tests as the website. Android asks for the chosen resource only when the user starts its test. The app allows one known resource from the exact packaged diagnostics origin and refuses other pages, combined requests and new resource types. Neither feature is required to install. No media is recorded or sent and the app still has no internet permission. Tests release devices on Stop, timeout, switching test, navigation or leaving the app. A real network request is still a separate website-only check reached in the browser.
