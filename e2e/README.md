# E2E (Appium + WebdriverIO)

Separate Yarn project so Appium/WebdriverIO never enter the app bundle or root `node_modules`.

## Prerequisites
- Android SDK + an emulator running (`adb devices` shows it), JDK 17+.
- A build with the app's testIDs: `yarn expo prebuild -p android && (cd android && ./gradlew assembleRelease)`
  → `android/app/build/outputs/apk/release/app-release.apk` (Expo Go is not targetable by testID).
- A confirmed Supabase test user and a root `.env` filled from `.env.example` **before** building.

## Run
```bash
cd e2e
yarn install
yarn drivers                      # lists the UiAutomator2 driver (a Yarn devDependency, found by Appium locally)
APP_PATH=../android/app/build/outputs/apk/release/app-release.apk \
E2E_EMAIL=tester@example.com E2E_PASSWORD='********' \
yarn test
```
iOS (macOS only): `yarn drivers:ios` and `APP_PATH=<path>.app yarn test:ios`.

Camera shutter selectors default to the AOSP emulator camera; set `CAMERA_SHUTTER_ID` /
`CAMERA_DONE_ID` for physical devices. GPS is injected with `driver.setGeoLocation`.
