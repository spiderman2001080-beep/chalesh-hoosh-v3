# Release Signing Guide — Chalesh Housh (`ir.chaleshhoosh.app`)

Never commit `.jks` / `.keystore` files or `android/keystore.properties` to Git or share them in source ZIPs.

## 1. Generate a Release Keystore (Run Locally)
Requires JDK 21 (`keytool`):

```bash
keytool -genkey -v \
  -keystore android/chalesh-hoosh-release.jks \
  -alias chalesh-hoosh \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Keep a secure offline backup of `chalesh-hoosh-release.jks` and its passwords. Future app updates on Android/Google Play/Cafe Bazaar/Myket **must** be signed with this exact same key.

## 2. Extract SHA-1 & SHA-256 Fingerprints (for Firebase Console)
```bash
keytool -list -v \
  -keystore android/chalesh-hoosh-release.jks \
  -alias chalesh-hoosh
```
Add both **SHA-1** and **SHA-256** (plus debug keystore fingerprints from `cd android && ./gradlew signingReport`) inside Firebase Console → Project Settings → Your Android App (`ir.chaleshhoosh.app`).

## 3. Local Signed Release Build
1. Copy `android/keystore.properties.example` to `android/keystore.properties` (already in `.gitignore`).
2. Fill in real values:
   ```properties
   storeFile=chalesh-hoosh-release.jks
   storePassword=YOUR_STORE_PASSWORD
   keyAlias=chalesh-hoosh
   keyPassword=YOUR_KEY_PASSWORD
   ```
3. Build from the project root:
   ```bash
   npm install
   npm run build
   npx cap sync android
   cd android
   chmod +x gradlew
   ./gradlew assembleDebug assembleRelease bundleRelease
   ```
4. Outputs:
   - Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`
   - Signed Release APK: `android/app/build/outputs/apk/release/app-release.apk`
   - Signed Release AAB: `android/app/build/outputs/bundle/release/app-release.aab`

## 4. GitHub Actions Secrets (Automated CI/CD Signing)
Encode the keystore without line breaks:
```bash
base64 -w 0 android/chalesh-hoosh-release.jks
```
In GitHub Repository → Settings → Secrets and variables → Actions, add:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS` (`chalesh-hoosh`)
- `ANDROID_KEY_PASSWORD`
- `VITE_API_BASE_URL` (HTTPS origin of your live backend server)
