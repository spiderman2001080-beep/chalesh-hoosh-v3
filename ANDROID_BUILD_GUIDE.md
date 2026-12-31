# راهنمای ساخت فایل APK اندروید بازی «چالش هوش»

پروژه «چالش هوش» به‌صورت کامل با **Capacitor 7** برای اندروید آماده شده و پوشه بومی `android/` ساخته و همگام‌سازی شده است.

## چرا APK مستقیماً در این محیط ساخته نشد؟
در محیط فعلی سرور، **Java JDK** و **Android SDK / Gradle** نصب نیستند؛ بنابراین خروجی نهایی `.apk` باید در **Android Studio**، روی سیستم خودتان یا از طریق **GitHub Actions** (که فایل آماده آن در `.github/workflows/android-apk.yml` ساخته شده) کامپایل شود.

## روش ۱: ساخت خودکار APK بدون نصب Android Studio (GitHub Actions)
1. پروژه را به مخزن GitHub خود Push کنید.
2. وارد تب **Actions** شوید و اجرای **Build Android APK** را باز کنید.
3. پس از اتمام ساخت، فایل‌های APK در بخش **Artifacts** (`chalesh-hoosh-android-apks`) قابل دانلود هستند.
4. (اختیاری برای امضای Release): در Secrets مخزن، مقادیر `ANDROID_KEYSTORE_BASE64`، `ANDROID_KEYSTORE_PASSWORD`، `ANDROID_KEY_ALIAS`، `ANDROID_KEY_PASSWORD` و همچنین `VITE_API_BASE_URL` (آدرس HTTPS سرور بازی برای دوئل آنلاین، پشتیبانی، لیدربرد و درگاه پرداخت) را ثبت کنید.

## روش ۲: ساخت محلی با Android Studio
1. پیش‌نیازها: **Node.js 22** و **Android Studio** (همراه JDK 21 و Android SDK API 35).
2. اگر می‌خواهید امکانات سرور (لیدربرد سرور، پشتیبانی، دوئل آنلاین، خرید سکه) داخل APK فعال باشند، قبل از بیلد متغیر `VITE_API_BASE_URL` را روی آدرس HTTPS سرور اصلی قرار دهید.
3. در ریشه پروژه اجرا کنید:
   ```bash
   npm install
   npm run android:prepare
   npx cap open android
   ```
4. برای نسخه **Release امضاشده**:
   - یک Keystore بسازید:
     ```bash
     keytool -genkey -v -keystore android/chalesh-hoosh-release.jks -alias chalesh-hoosh -keyalg RSA -keysize 2048 -validity 10000
     ```
   - فایل `android/keystore.properties.example` را با نام `android/keystore.properties` کپی و رمزها را وارد کنید (این فایل در `.gitignore` قرار دارد).
   - سپس در پوشه `android` اجرا کنید:
     ```bash
     ./gradlew assembleRelease
     ```
5. فایل APK نهایی در مسیر زیر ساخته می‌شود:
   `android/app/build/outputs/apk/release/app-release.apk`

## نکته درباره ورود با گوگل، ارتباط با سرور و پرداخت در APK
- ورود با ایمیل/رمز عبور و ذخیره‌سازی دائمی Firebase Firestore (از جمله اتحادها، چت، گزارش‌ها و پیشرفت کاربران) مستقیماً در APK کار می‌کنند.
- برای فعال‌شدن امکانات سرور (لیدربرد سرور، پشتیبانی، دوئل آنلاین، خرید سکه) در APK، مقدار `VITE_API_BASE_URL` را هنگام بیلد روی آدرس HTTPS سرور اصلی تنظیم کنید. سرور با لیست سفید CORS برای مبدأهای `https://localhost` و `capacitor://localhost` پیکربندی شده است.
- برای فعال‌شدن **Google Sign-In بومی** روی اندروید، فایل `google-services.json` پروژه Firebase را در مسیر `android/app/google-services.json` قرار دهید و SHA-1 / SHA-256 کلید امضای APK را در کنسول Firebase ثبت کنید.
- کلید امضای Release (`chalesh-hoosh-release.jks`) و `android/keystore.properties` نباید داخل مخزن عمومی Git یا فایل‌های اشتراک‌گذاری‌شده قرار گیرند. مسیر پیش‌فرض `storeFile` در `android/app/build.gradle` نسبت به پوشه `android/` حل می‌شود (و مسیرهای مطلق یا نسبت به `android/app/` نیز پشتیبانی می‌شوند).

## مسیر خروجی نهایی APK
- نسخه Release: `android/app/build/outputs/apk/release/app-release.apk`
- نسخه Debug: `android/app/build/outputs/apk/debug/app-debug.apk`

## چک‌لیست تحویل به سرویس ساخت APK
- شناسه بسته (`applicationId`): `ir.chaleshhoosh.app`
- نام برنامه: `چالش هوش` (`android:supportsRtl="true"`)
- حداقل نسخه اندروید (`minSdkVersion`): ۲۳ (Android 6.0)
- نسخه هدف (`targetSdkVersion` / `compileSdkVersion`): ۳۵ (Android 15)
- سازگاری Gradle / Java: Gradle `8.11.1`، AGP `8.7.2`، JDK `21`
- وابستگی‌ها: `npm install && npm run build && npx cap sync android`
- دستور ساخت Release: `cd android && chmod +x gradlew && ./gradlew assembleRelease`
