# Iran Network Connectivity & Android Authentication Report

## 1. Audited External Dependencies in Current Codebase
Based on source grep across `src/`, `server/`, `server.ts`, `index.html`, and `firebase-applet-config.json`:

| Service / Domain | Purpose | Likely VPN-Free Status in Iran |
| --- | --- | --- |
| `firestore.googleapis.com` | Cloud Firestore database (users, clans, chat, leaderboard) | Frequently throttled or blocked without VPN |
| `identitytoolkit.googleapis.com` / `securetoken.googleapis.com` | Firebase Authentication (login, signup, token refresh) | Frequently throttled or blocked without VPN |
| `gen-lang-client-0388050585.firebaseapp.com` | Firebase Auth handler / Google OAuth popup/redirect | Frequently throttled or blocked without VPN |
| `fonts.googleapis.com` / `fonts.gstatic.com` | Vazirmatn & Lalezar web fonts (`index.html`) | Intermittent throttling/blocking (CSS falls back to system fonts) |
| `api.zarinpal.com` / `www.zarinpal.com` | Zarinpal Iranian payment gateway (server-side) | Accessible directly on Iranian networks |
| `api.idpay.ir` | IDPay Iranian payment gateway (server-side) | Accessible directly on Iranian networks |
| `api.resend.com` | Optional transactional email (server-side) | May face restrictions; SMTP alternative supported |

**Honest test status:** This audit environment runs in `europe-west1`. **VPN-free login from inside Iran was NOT tested and is NOT claimed to work.**

## 2. Legally Supported Infrastructure Options for VPN-Free Access in Iran
To support Iranian players reliably without a VPN (and without insecure proxies or fake auth):
1. **Self-hosted Backend + Relational DB in Iran (Recommended long-term for Iranian distribution):** Host the Express/Node.js API + PostgreSQL on a compliant Iranian cloud provider (e.g., ArvanCloud, Liara, Abr Arvan, or ParsPack) behind your own HTTPS domain (`VITE_API_BASE_URL`).
2. **Self-host Fonts:** Bundle `Vazirmatn` and `Lalezar` `.woff2` files locally under `public/fonts/` so typography works 100% offline and inside Iran without hitting `fonts.googleapis.com`.
3. **Authentication Migration Path:** Keep Firebase Auth for international users; for VPN-free Iranian login, add a compliant server-side email/password (Argon2/scrypt + JWT) or Iranian SMS OTP authentication service on your Iranian backend while migrating existing user records via verified UID/email mapping.

## 3. External Firebase Console Setup Required for Native Android Auth
Before shipping Google Sign-In in the Android APK:
1. Place `google-services.json` from Firebase Console in `android/app/google-services.json` (do NOT commit private credentials publicly).
2. Add your Debug and Release **SHA-1** and **SHA-256** fingerprints in Firebase Console → Project Settings → Android App (`ir.chaleshhoosh.app`).
3. Ensure **Email/Password** and **Google** providers are enabled under Firebase Console → Authentication → Sign-in method.
4. Add `localhost` and your production backend domain to **Authorized domains** in Firebase Console → Authentication → Settings.
5. Note: In the current app code, `src/lib/firebase.ts` explicitly sets persistent storage (`indexedDBLocalPersistence` with `browserLocalPersistence` fallback) and falls back to `signInWithRedirect` on native platforms when popups are blocked. Full native Google Credential Manager sign-in requires installing `@capacitor-firebase/authentication` alongside `google-services.json` and SHA fingerprints.
