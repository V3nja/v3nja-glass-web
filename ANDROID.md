# BILIONMAIL Android app

The Android shell is a Capacitor app (`com.bigboywrld.bilionmail`) that bundles the BILIONMAIL email inbox and BILION CHAT web build. The supplied BIGBOY logo is used for the launcher icon and splash screen. The web footer links to V3NJA's creator site.

## Build locally

Requirements: Node 24+, Java 21, Android SDK 36, and Android build tools.

```sh
npm ci
npm run android:sync
cd android && ./gradlew assembleDebug
```

The installable debug-signed APK is created at `android/app/build/outputs/apk/debug/app-debug.apk`. It is a single APK containing Android's supported ABIs; it is suitable for sideload testing, not Play Store publishing.

## CI artifact

Pushing this branch runs `.github/workflows/android-apk.yml`. Download the `BIGBOY-WRLD-BILIONMAIL-universal-apk` artifact from the Actions run. The workflow builds the web bundle with the public Supabase client configuration, syncs Capacitor, then builds and uploads the APK.

## Network and release notes

Email and chat require internet access. The app does not send SMS; cellular data can still be billed by the carrier. Supabase credentials in the web bundle are publishable client credentials, not service-role keys. Chat messages are not end-to-end encrypted. A Play Store release requires a private signing key and store listing; do not commit signing keys to Git.

The app points to the creator website `https://v3njamusic.web.app/` for current social links. Individual social URLs have not been copied into the app.
