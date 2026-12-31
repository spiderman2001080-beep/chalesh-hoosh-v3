import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

initializeApp();

const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-088e4f77-4cc3-4aff-9d2f-23fb85a3787c';
const db = getFirestore(DATABASE_ID);

const OWNER_EMAILS = new Set([
  'spiderman.200.1080@gmail.com',
  'spiderman.2001080@gmail.com',
]);

function isVerifiedOwner(auth: { token?: Record<string, unknown> } | undefined): boolean {
  if (!auth?.token) return false;
  const email = String(auth.token.email || '').trim().toLowerCase();
  return OWNER_EMAILS.has(email) && auth.token.email_verified === true;
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) throw new HttpsError('invalid-argument', 'Invalid numeric value');
  return Math.max(min, Math.min(max, n));
}

function leagueFromScore(score: number): 'bronze' | 'silver' | 'gold' | 'diamond' | 'legendary' {
  if (score >= 100000) return 'legendary';
  if (score >= 40000) return 'diamond';
  if (score >= 15000) return 'gold';
  if (score >= 4000) return 'silver';
  return 'bronze';
}

function levelFromXp(xp: number): number {
  return Math.max(1, Math.min(999, Math.floor(Math.max(0, xp) / 250) + 1));
}

/**
 * Validates and applies match rewards (coins, XP, highScore, leaderboard) atomically.
 * Deploy on Firebase Blaze plan, then lock direct client writes to protected fields in firestore.rules.
 */
export const submitValidatedMatch = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const uid = request.auth.uid;
  const data = (request.data || {}) as Record<string, unknown>;

  const matchId = String(data.matchId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!matchId) throw new HttpsError('invalid-argument', 'Missing matchId.');

  const totalQuestions = clampInt(data.totalQuestions, 1, 100);
  const correctCount = clampInt(data.correctCount, 0, totalQuestions);
  const maxStreak = clampInt(data.maxStreak ?? 0, 0, totalQuestions);
  const difficulty = String(data.difficulty || 'medium');
  const multiplier = difficulty === 'hard' ? 1.5 : difficulty === 'easy' ? 1.0 : 1.25;

  // Server-authoritative reward calculation (ignores client-supplied score/coins/xp)
  const verifiedScore = Math.round((correctCount * 100 + maxStreak * 25) * multiplier);
  const verifiedXp = Math.round(correctCount * 20 * multiplier + 15);
  const verifiedCoins = Math.round(correctCount * 10 * multiplier + (correctCount === totalQuestions ? 25 : 5));
  const nowIso = new Date().toISOString();

  const userRef = db.collection('users').doc(uid);
  const historyRef = userRef.collection('history').doc(matchId);
  const lbRef = db.collection('leaderboard').doc(uid);

  return await db.runTransaction(async (tx) => {
    const existingMatch = await tx.get(historyRef);
    if (existingMatch.exists) {
      return { ok: true, duplicate: true, verifiedScore, verifiedXp, verifiedCoins };
    }

    const userSnap = await tx.get(userRef);
    const prev = userSnap.data() || {};
    const nextXp = Number(prev.xp || 0) + verifiedXp;
    const nextCoins = Number(prev.coins || 0) + verifiedCoins;
    const nextHighScore = Math.max(Number(prev.highScore || 0), verifiedScore);
    const nextTotalGames = Number(prev.totalGames || 0) + 1;
    const nextTotalCorrect = Number(prev.totalCorrect || 0) + correctCount;
    const nextTotalAnswered = Number(prev.totalAnswered || 0) + totalQuestions;
    const nextBestStreak = Math.max(Number(prev.bestStreak || 0), maxStreak);
    const playerName = String(prev.playerName || request.auth?.token.name || 'Player').slice(0, 24);

    tx.set(historyRef, {
      ownerId: uid,
      id: matchId,
      date: nowIso,
      category: String(data.category || 'mixed').slice(0, 40),
      difficulty: difficulty === 'easy' || difficulty === 'hard' ? difficulty : 'medium',
      score: verifiedScore,
      correctCount,
      totalQuestions,
      maxStreak,
      xpEarned: verifiedXp,
      coinsEarned: verifiedCoins,
      won: correctCount >= Math.ceil(totalQuestions * 0.5),
    });

    tx.set(
      userRef,
      {
        ownerId: uid,
        playerName,
        xp: nextXp,
        coins: nextCoins,
        chests: Number(prev.chests || 0),
        totalGames: nextTotalGames,
        totalCorrect: nextTotalCorrect,
        totalAnswered: nextTotalAnswered,
        bestStreak: nextBestStreak,
        highScore: nextHighScore,
        updatedAt: nowIso,
      },
      { merge: true },
    );

    const accuracy = nextTotalAnswered > 0 ? Math.round((nextTotalCorrect / nextTotalAnswered) * 100) : 0;
    tx.set(
      lbRef,
      {
        ownerId: uid,
        playerName,
        score: nextHighScore,
        level: levelFromXp(nextXp),
        accuracy,
        bestStreak: nextBestStreak,
        totalGames: nextTotalGames,
        isVerifiedOwner: isVerifiedOwner(request.auth),
        updatedAt: nowIso,
      },
      { merge: true },
    );

    return { ok: true, duplicate: false, verifiedScore, verifiedXp, verifiedCoins };
  });
});

/**
 * Records a validated clan match contribution atomically and updates clan league/level.
 */
export const recordClanMatchContribution = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const uid = request.auth.uid;
  const data = (request.data || {}) as Record<string, unknown>;
  const clanId = String(data.clanId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const matchId = String(data.matchId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!clanId || !matchId) throw new HttpsError('invalid-argument', 'Missing clanId or matchId.');

  const totalQuestions = clampInt(data.totalQuestions, 1, 100);
  const correctCount = clampInt(data.correctCount, 0, totalQuestions);
  const scoreGain = Math.min(5000, correctCount * 100);
  const xpGain = Math.min(2000, correctCount * 20);
  const nowIso = new Date().toISOString();

  const clanRef = db.collection('clans').doc(clanId);
  const memberRef = clanRef.collection('members').doc(uid);
  const receiptRef = clanRef.collection('matchReceipts').doc(`${uid}_${matchId}`);

  return await db.runTransaction(async (tx) => {
    const receiptSnap = await tx.get(receiptRef);
    if (receiptSnap.exists) return { ok: true, credited: false };

    const memberSnap = await tx.get(memberRef);
    if (!memberSnap.exists) throw new HttpsError('permission-denied', 'Not a member of this clan.');

    const clanSnap = await tx.get(clanRef);
    if (!clanSnap.exists) throw new HttpsError('not-found', 'Clan not found.');

    const cData = clanSnap.data() || {};
    const nextScore = Number(cData.score || 0) + scoreGain;
    const nextXp = Number(cData.xp || 0) + xpGain;
    const nextLevel = Math.max(1, Math.min(999, Math.floor(Math.sqrt(nextXp / 200)) + 1));

    tx.set(receiptRef, { uid, matchId, scoreGain, xpGain, createdAt: nowIso });
    tx.update(clanRef, {
      score: nextScore,
      xp: nextXp,
      level: nextLevel,
      league: leagueFromScore(nextScore),
      updatedAt: nowIso,
    });
    tx.update(memberRef, {
      contributedScore: FieldValue.increment(scoreGain),
      contributedXp: FieldValue.increment(xpGain),
      matchesPlayed: FieldValue.increment(1),
      updatedAt: nowIso,
    });

    return { ok: true, credited: true, scoreGain, xpGain, nextScore, nextLevel };
  });
});

/**
 * Owner-only server-side coin grant (audit-logged).
 */
export const ownerGrantCoins = onCall(async (request) => {
  if (!isVerifiedOwner(request.auth)) {
    throw new HttpsError('permission-denied', 'Owner verification required.');
  }
  const uid = request.auth!.uid;
  const data = (request.data || {}) as Record<string, unknown>;
  const targetUid = String(data.targetUid || uid).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const amount = clampInt(data.coins, 1, 1000000);
  const nowIso = new Date().toISOString();
  const txId = `OWN-${Date.now().toString(36).toUpperCase()}`;

  await db.runTransaction(async (tx) => {
    const userRef = db.collection('users').doc(targetUid);
    const txRef = db.collection('coinTransactions').doc(txId);
    tx.set(userRef, { coins: FieldValue.increment(amount), updatedAt: nowIso }, { merge: true });
    tx.set(txRef, {
      id: txId,
      userId: targetUid,
      packId: 'custom_owner',
      packTitle: 'Owner Grant',
      coins: amount,
      amountToman: 0,
      gateway: 'owner_grant',
      status: 'owner_grant',
      refId: txId,
      createdAt: nowIso,
      verifiedAt: nowIso,
      updatedAt: nowIso,
    });
  });

  return { ok: true, txId, amount };
});
