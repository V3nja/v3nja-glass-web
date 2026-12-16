# Android build status

The old Capacitor Android directory is a WebView wrapper and is **not the product target**. The user has clarified that BILIONMAIL and BILIGRAM must be separate, genuinely native Android apps. Do not ship the earlier `BIGBOY-WRLD-BILIONMAIL-universal-apk` artifact.

Use the separate Jetpack Compose applications in [`NATIVE-ANDROID.md`](./NATIVE-ANDROID.md):

- BILIONMAIL — native temporary-email client
- BILIGRAM — separate native social/chat app preview

Build both with:

```sh
cd native-android
./gradlew :bilionmail:assembleDebug :biligram:assembleDebug
```

GitHub Actions builds and publishes each APK as its own artifact. Read `NATIVE-ANDROID.md` for the accurate feature/security status: the BILIGRAM social preview stores drafts locally, while online feed/chat and end-to-end encryption are not implemented yet.
