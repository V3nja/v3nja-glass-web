# Native Android apps

This repository is moving away from the earlier Capacitor/WebView proof of concept. **Do not distribute the older artifact** `BIGBOY-WRLD-BILIONMAIL-universal-apk`; it bundles the website and is not the native app requested.

The native project is `native-android/`, with two separate Android application IDs and Gradle modules:

- BILIONMAIL — `com.bigboywrld.bilionmail`
- BILIGRAM — `com.bigboywrld.biligram`

They are separate launcher apps and produce separate APK artifacts. They do not embed the Vite website. The V3NJA artist profile opens in the device's external browser.

## Build locally

Requires JDK 17+ and Android SDK 36:

```sh
cd native-android
./gradlew :bilionmail:assembleDebug :biligram:assembleDebug
```

Outputs:

- `bilionmail/build/outputs/apk/debug/bilionmail-debug.apk`
- `biligram/build/outputs/apk/debug/biligram-debug.apk`

The `Build separate native Android APKs` GitHub Actions workflow builds both and publishes separate artifacts.

## Current native preview vs. production scope

- **BILIONMAIL:** native Compose UI; creates and refreshes a temporary mailbox through Guerrilla Mail; remembers the mailbox session on-device; lists messages and extracts/copies likely verification codes. The mailbox remains subject to Guerrilla Mail's own retention, availability, and privacy rules. It is not suitable for sensitive or long-term accounts. No temporary phone/SMS receiving is implemented.
- **BILIGRAM:** separate native Compose preview; profile name/photo, story photo, and post drafts are copied into app-private local storage. These drafts are local-only and do not appear to other users. The chat tab is intentionally disabled.
- **Not yet production-ready:** BILIGRAM accounts, server-backed feed/stories, contacts/following, realtime chat, push notifications, encrypted media upload/download, key backup/recovery, moderation/report/block flows, and verified end-to-end encryption. The existing Supabase chat schema is plaintext and is deliberately not used by this native preview. Do not tell users that BILIGRAM currently has E2EE or that media syncs between devices.
- The debug APKs are for testing. They are not Play Store release-signed builds.

A native app uses Android launcher/adaptive icons, not a browser favicon. Both native modules currently use the supplied BIGBOY WRLD launcher art; BILIGRAM still needs its own distinct final launcher artwork.
