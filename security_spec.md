# Security Specification — چالش هوش

## Data Invariants
1. **Owner-Only Private Data**: `/users/{userId}`, `/users/{userId}/private/{docId}`, and `/users/{userId}/history/{matchId}` are strictly readable and writable only when `request.auth.uid == userId`.
2. **No Plaintext Passwords**: Passwords are never stored in Firestore or localStorage; Firebase Authentication manages password hashing and verification exclusively.
3. **PII Isolation**: Email addresses live only inside `/users/{userId}/private/info` and never appear in `/leaderboard/{userId}`.
4. **Public Leaderboard Integrity**: Anyone may read `/leaderboard/{userId}` (non-PII display data only), and a signed-in user may only create/update their own document (`userId == request.auth.uid`) with bounded numeric fields.
5. **Support Report Privacy**: Signed-in users can create and read their own `/supportReports/{reportId}` entries; no user can read or alter another user's reports.
6. **Strict Validation**: Every write validates field types, string lengths, array sizes, ownerId matching `request.auth.uid`, and rejects unknown shadow fields.

## Dirty Dozen Adversarial Payloads
1. Read another user's `/users/otherUid` -> `PERMISSION_DENIED`.
2. Read another user's `/users/otherUid/private/info` -> `PERMISSION_DENIED`.
3. Write `/users/myUid` with `ownerId: "otherUid"` -> `PERMISSION_DENIED`.
4. Write `/users/myUid` with shadow field `isAdmin: true` -> `PERMISSION_DENIED`.
5. Write `/users/myUid` with `coins: -500` or `coins: 999999999` -> `PERMISSION_DENIED`.
6. Write `/users/myUid` with `playerName` length > 24 -> `PERMISSION_DENIED`.
7. Write `/users/myUid` with unbounded `ownedItems` (> 100 entries) -> `PERMISSION_DENIED`.
8. Write `/leaderboard/otherUid` as `myUid` -> `PERMISSION_DENIED`.
9. Write `/leaderboard/myUid` containing an `email` PII field -> `PERMISSION_DENIED`.
10. Write `/leaderboard/myUid` with `score: 99999999` -> `PERMISSION_DENIED`.
11. Read `/supportReports` belonging to another user -> `PERMISSION_DENIED`.
12. Write `/users/a_1500_char_invalid_id` -> `PERMISSION_DENIED`.
