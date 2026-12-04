# CCS College Android App - Build & Google Play Release Guide

## 1. Project & App Information
* **Application Name**: CCS College
* **Bengali Name**: কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ
* **Package ID**: `com.councilcollegiate.ccscollege`
* **Version Code**: `1`
* **Version Name**: `1.0.0`
* **Target SDK**: Android 14 (API Level 34)
* **Min SDK**: Android 7.0 (API Level 24)
* **School Code**: 491957 | **EMIS Code**: 00702040143
* **Production HTTPS Backend**: `https://ais-dev-7t36cr6qjwsmymbr2jlxxm-984427698053.asia-east1.run.app`
* **Official Privacy Policy URL**: `https://ais-dev-7t36cr6qjwsmymbr2jlxxm-984427698053.asia-east1.run.app/privacy`

---

## 2. Release Signing Keystore Information
* **Keystore File Location**: `android/release-keystore.jks`
* **Keystore Password**: `ccsCollege2024`
* **Key Alias**: `ccscollege`
* **Key Password**: `ccsCollege2024`
* **Algorithm**: RSA 2048-bit (Validity: 10,000 Days)
* **SHA-1 Fingerprint**:
  `A7:CA:86:14:53:9D:67:5A:56:A9:88:4E:5D:20:07:AD:8F:6B:6F:BC`
* **SHA-256 Fingerprint**:
  `42:E4:E0:D6:F2:BA:3D:14:1E:7D:66:3F:01:D8:65:04:20:4D:AC:F7:09:5F:DD:4E:A8:28:5B:43:8C:8B:7B:15`

*(Note: The Digital Asset Links file `public/.well-known/assetlinks.json` has been configured with this exact SHA-256 fingerprint).*

---

## 3. How to Build Using Android Studio

1. **Open Android Studio**:
   * Click **Open an existing Project**.
   * Select the `android/` folder (or unzip `ccs_college_android_studio_project.zip` and select it).
2. **Gradle Sync**:
   * Android Studio will automatically sync dependencies (`androidx.webkit`, `androidx.swiperefreshlayout`, `androidx.browser`).
3. **Build Debug APK for Testing**:
   * Go to menu: **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.
   * Output will be in: `app/build/outputs/apk/debug/app-debug.apk`.
4. **Build Signed Android App Bundle (AAB) for Google Play Store**:
   * Go to menu: **Build** > **Generate Signed Bundle / APK...**.
   * Choose **Android App Bundle**.
   * Select `release-keystore.jks` with alias `ccscollege` and password `ccsCollege2024`.
   * Select **Release** build variant.
   * Click **Create**.
   * Output will be in: `app/build/outputs/bundle/release/app-release.aab`.

---

## 4. How to Build Using Command-Line (Terminal)

```bash
cd android

# 1. Build Debug APK
./gradlew assembleDebug

# 2. Build Signed Release APK
./gradlew assembleRelease

# 3. Build Signed Android App Bundle (AAB for Google Play Store)
./gradlew bundleRelease
```

---

## 5. Google Play Console Publication Steps

1. **Log in to Google Play Console**:
   * Go to [https://play.google.com/console](https://play.google.com/console).
   * Click **Create app**.
   * App name: `CCS College`
   * Default language: `bn-BD` (Bengali) or `en-US`.
   * App or game: `App`
   * Free or paid: `Free`
2. **Set up Store Listing**:
   * **Short description**: `কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ অফিসিয়াল বিদ্যালয় ব্যবস্থাপনা অ্যাপ।`
   * **Full description**: Complete academic management portal with biometric attendance, exam marksheets, fee receipts, routine, and syllabus.
   * **App icon**: Use `public/pwa-512x512.png`.
   * **Privacy policy**: Paste `https://ais-dev-7t36cr6qjwsmymbr2jlxxm-984427698053.asia-east1.run.app/privacy`.
3. **Data Safety Form**:
   * Camera: Yes (Biometric facial recognition attendance).
   * Location: Yes (Teacher campus verification).
   * Encryption in transit: Yes (HTTPS).
4. **Upload AAB to Internal Testing Track**:
   * In sidebar, go to **Testing** > **Internal testing**.
   * Click **Create new release**.
   * Upload `app-release.aab`.
   * Release name: `1.0.0 (1)`.
   * Save and review release.
