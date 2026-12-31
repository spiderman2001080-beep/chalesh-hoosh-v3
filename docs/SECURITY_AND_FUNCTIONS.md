# Firestore Security Hardening & Cloud Functions Deployment Guide

## 1. Current Hardening Deployed in `firestore.rules`
Without breaking existing Starter-Tier gameplay, the live `firestore.rules` now enforce:
- **Global default-deny** safety net (`match /{document=**} { allow read, write: if false; }`).
- **Owner/VIP badge protection:** Only verified owner accounts (`email_verified == true` + owner email allowlist) can set `isVerifiedOwner: true` or `leaderIsOwner: true`. Only verified owners or active subscriptions can set `isVip: true`.
- **Clan chat role integrity:** Message creation verifies `incoming().role` matches the sender's actual clan role (`leader`, `manager`, or `member`) — members cannot forge leader messages.
- **Bounded delta & monotonicity guards (active now):**
  - `users/{uid}`: Caps initial `coins`/`xp`/`highScore` (`<= 50,000`), caps single-update deltas (`coins <= +100,000`, `xp <= +50,000`, `highScore <= +25,000`), prevents shrinking `totalGames`, `ownedItems`, or `appliedCoinTxIds`, and bounds map key counts. (Verified owners are exempt for legitimate owner coin grants.)
  - `leaderboard/{uid}`: Caps initial `score <= 50,000` / `level <= 50`; enforces non-decreasing `score`, `level`, `bestStreak`, `totalGames` with bounded per-update deltas.
  - `clans/{clanId}`: Regular member updates enforce non-decreasing `score`/`xp`/`level`/`warsWon`/`warsPlayed`, per-update caps (`+15,000` score/XP, `+5` level, `±1` memberCount, `+1` war count).
  - `clanWars/{warId}`: Member updates enforce non-decreasing scores (`+15,000` cap) and matches (`+5` cap).
- **PII isolation:** Private emails, avatars, support reports, VIP requests, coin transactions, subscriptions, and preferences are strictly isolated to the owner of the record and verified app owners.

## 2. Full Server-Authoritative Cloud Functions (Included in `/functions/`)
On Google-hosted Starter Tier projects, the Express server (`server.ts`) has no IAM access to write to Firestore via `firebase-admin`. Therefore, full zero-trust economy/score enforcement requires upgrading the Firebase project to **Blaze** and deploying the provided Cloud Functions in `/functions/src/index.ts`:
- `submitValidatedMatch`: Computes verified score, XP, and coins server-side inside a Firestore transaction (idempotent per `matchId`), updates user stats, match history, and public leaderboard.
- `recordClanMatchContribution`: Validates clan membership, prevents duplicate receipts, and atomically updates clan score, XP, level, league, and member contribution.
- `ownerGrantCoins`: Server-verified owner coin grant with immutable `coinTransactions` audit entry.

### Deployment Steps (Blaze Plan Required)
```bash
cd functions
npm install
npm run build
npx firebase-tools deploy --only functions --project gen-lang-client-0388050585
```
After switching client calls to invoke these callable functions, tighten `firestore.rules` so `users/{uid}`, `leaderboard/{uid}`, `clans/{clanId}` score fields, and `clanWars/{warId}` score fields deny direct client mutation (`allow update: if isOwnerRole();` or restricted non-economy profile fields only).

*Always review `firestore.rules` thoroughly before broad public release.*
