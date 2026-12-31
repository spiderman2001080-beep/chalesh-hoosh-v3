import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ClanBannerId,
  ClanBannedUser,
  ClanChatMessage,
  ClanChatReport,
  ClanDetail,
  ClanEmblemId,
  ClanJoinMode,
  ClanJoinRequest,
  ClanLeague,
  ClanMember,
  ClanRole,
  ClanSummary,
  ClanWar,
} from '../types/game';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from './firebase';

const MAX_CLAN_MEMBERS = 50;
const WAR_WIN_BONUS_SCORE = 300;
const WAR_WIN_BONUS_XP = 400;
const WAR_DRAW_BONUS_SCORE = 100;
const WAR_DRAW_BONUS_XP = 150;
const OWNER_EMAILS = new Set(['spiderman.200.1080@gmail.com', 'spiderman.2001080@gmail.com']);

const processedClanMatches = new Set<string>();

export function computeClanLeague(score: number): ClanLeague {
  const s = Number.isFinite(score) ? Math.max(0, score) : 0;
  if (s >= 40000) return 'legendary';
  if (s >= 15000) return 'diamond';
  if (s >= 5000) return 'gold';
  if (s >= 1000) return 'silver';
  return 'bronze';
}

export function computeClanLevel(xp: number): number {
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  return Math.floor(Math.sqrt(safeXp / 200)) + 1;
}

function clampStr(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function clampNum(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  return Math.max(min, Math.min(max, n));
}

function isCurrentUserVerifiedOwner(): boolean {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) return false;
  return OWNER_EMAILS.has(user.email.trim().toLowerCase());
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

function generateInviteCode(existingCodes: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = 'CLN-';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `CLN-${Date.now().toString(36).slice(-6).toUpperCase()}`;
}

function mapClanDoc(
  docId: string,
  d: Record<string, unknown>,
  rank = 0,
): ClanSummary {
  const score = Math.max(0, Math.round(clampNum(d.score, 0, 100000000)));
  const xp = Math.max(0, Math.round(clampNum(d.xp, 0, 100000000)));
  const level = Math.max(1, Math.min(999, Math.round(clampNum(d.level, 1, 999, computeClanLevel(xp)))));
  const leagueRaw = d.league;
  const league: ClanLeague =
    leagueRaw === 'silver' ||
    leagueRaw === 'gold' ||
    leagueRaw === 'diamond' ||
    leagueRaw === 'legendary'
      ? leagueRaw
      : computeClanLeague(score);
  const updatedAt = typeof d.updatedAt === 'string' && d.updatedAt ? d.updatedAt : new Date().toISOString();
  const createdAt = typeof d.createdAt === 'string' && d.createdAt ? d.createdAt : updatedAt;
  return {
    id: typeof d.id === 'string' && d.id ? d.id : docId,
    name: clampStr(d.name, 32, 'اتحاد'),
    description: clampStr(d.description, 320, ''),
    emblem: (clampStr(d.emblem, 24, 'shield') as ClanEmblemId),
    banner: (clampStr(d.banner, 24, 'royal_purple') as ClanBannerId),
    inviteCode: clampStr(d.inviteCode, 20, ''),
    joinMode: d.joinMode === 'approval' ? 'approval' : 'open',
    leaderId: clampStr(d.leaderId, 128, ''),
    leaderName: clampStr(d.leaderName, 24, 'رهبر'),
    leaderIsOwner: Boolean(d.leaderIsOwner),
    score,
    xp,
    level,
    league,
    memberCount: Math.max(1, Math.min(MAX_CLAN_MEMBERS, Math.round(clampNum(d.memberCount, 1, MAX_CLAN_MEMBERS, 1)))),
    maxMembers: MAX_CLAN_MEMBERS,
    warsWon: Math.max(0, Math.round(clampNum(d.warsWon, 0, 100000))),
    warsPlayed: Math.max(0, Math.round(clampNum(d.warsPlayed, 0, 100000))),
    rank,
    createdAt,
    updatedAt,
  };
}

function mapMemberDoc(docId: string, d: Record<string, unknown>): ClanMember {
  const roleRaw = d.role;
  const role: ClanRole = roleRaw === 'leader' || roleRaw === 'manager' ? roleRaw : 'member';
  return {
    userId: clampStr(d.userId, 128, docId),
    playerName: clampStr(d.playerName, 24, 'بازیکن'),
    role,
    joinedAt: typeof d.joinedAt === 'string' && d.joinedAt ? d.joinedAt : new Date().toISOString(),
    contributedScore: Math.max(0, Math.round(clampNum(d.contributedScore, 0, 100000000))),
    contributedXp: Math.max(0, Math.round(clampNum(d.contributedXp, 0, 100000000))),
    matchesPlayed: Math.max(0, Math.round(clampNum(d.matchesPlayed, 0, 1000000))),
    skinId: clampStr(d.skinId, 32, 'classic'),
    frameId: clampStr(d.frameId, 32, 'frame_default'),
    isVerifiedOwner: Boolean(d.isVerifiedOwner),
    isVip: Boolean(d.isVip),
  };
}

function mapWarDoc(docId: string, d: Record<string, unknown>): ClanWar {
  const statusRaw = d.status;
  const status: ClanWar['status'] =
    statusRaw === 'active' || statusRaw === 'finished' ? statusRaw : 'pending';
  return {
    id: clampStr(d.id, 64, docId),
    challengerClanId: clampStr(d.challengerClanId, 64),
    challengerName: clampStr(d.challengerName, 32, 'اتحاد'),
    challengerEmblem: clampStr(d.challengerEmblem, 24, 'shield') as ClanEmblemId,
    challengerBanner: clampStr(d.challengerBanner, 24, 'royal_purple') as ClanBannerId,
    challengerScore: Math.max(0, Math.round(clampNum(d.challengerScore, 0, 100000000))),
    challengerMatches: Math.max(0, Math.round(clampNum(d.challengerMatches, 0, 1000000))),
    opponentClanId: clampStr(d.opponentClanId, 64),
    opponentName: clampStr(d.opponentName, 32, 'اتحاد'),
    opponentEmblem: clampStr(d.opponentEmblem, 24, 'shield') as ClanEmblemId,
    opponentBanner: clampStr(d.opponentBanner, 24, 'royal_purple') as ClanBannerId,
    opponentScore: Math.max(0, Math.round(clampNum(d.opponentScore, 0, 100000000))),
    opponentMatches: Math.max(0, Math.round(clampNum(d.opponentMatches, 0, 1000000))),
    status,
    durationHours: Math.max(1, Math.min(168, Math.round(clampNum(d.durationHours, 1, 168, 24)))),
    winnerClanId: typeof d.winnerClanId === 'string' && d.winnerClanId ? d.winnerClanId : null,
    createdBy: clampStr(d.createdBy, 128),
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    startedAt: typeof d.startedAt === 'string' ? d.startedAt : null,
    endsAt: typeof d.endsAt === 'string' ? d.endsAt : null,
    finishedAt: typeof d.finishedAt === 'string' ? d.finishedAt : null,
  };
}

function mapChatDoc(docId: string, d: Record<string, unknown>, fallbackClanId: string): ClanChatMessage {
  const roleRaw = d.role;
  const role: ClanRole = roleRaw === 'leader' || roleRaw === 'manager' ? roleRaw : 'member';
  return {
    id: clampStr(d.id, 64, docId),
    clanId: clampStr(d.clanId, 64, fallbackClanId),
    userId: clampStr(d.userId, 128),
    playerName: clampStr(d.playerName, 24, 'بازیکن'),
    role,
    isVerifiedOwner: Boolean(d.isVerifiedOwner),
    isVip: Boolean(d.isVip),
    text: Boolean(d.deleted) ? '' : clampStr(d.text, 400, ''),
    deleted: Boolean(d.deleted),
    ...(typeof d.deletedAt === 'string' && d.deletedAt ? { deletedAt: d.deletedAt } : {}),
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
  };
}

function mapReportDoc(docId: string, d: Record<string, unknown>, fallbackClanId: string): ClanChatReport {
  const statusRaw = d.status;
  const status: ClanChatReport['status'] =
    statusRaw === 'resolved_deleted' || statusRaw === 'resolved_dismissed' ? statusRaw : 'open';
  return {
    id: clampStr(d.id, 64, docId),
    clanId: clampStr(d.clanId, 64, fallbackClanId),
    messageId: clampStr(d.messageId, 64),
    messageText: clampStr(d.messageText, 400, ''),
    targetUserId: clampStr(d.targetUserId, 128),
    targetPlayerName: clampStr(d.targetPlayerName, 24, 'بازیکن'),
    reporterUserId: clampStr(d.reporterUserId, 128),
    reporterPlayerName: clampStr(d.reporterPlayerName, 24, 'بازیکن'),
    reason: clampStr(d.reason, 260, 'محتوای نامناسب'),
    status,
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    ...(typeof d.resolvedAt === 'string' && d.resolvedAt ? { resolvedAt: d.resolvedAt } : {}),
    ...(typeof d.resolvedBy === 'string' && d.resolvedBy ? { resolvedBy: d.resolvedBy } : {}),
  };
}

function toClanDocPayload(clan: ClanSummary) {
  return {
    id: clan.id,
    name: clampStr(clan.name, 32, 'اتحاد'),
    description: clampStr(clan.description, 320, ''),
    emblem: clan.emblem,
    banner: clan.banner,
    inviteCode: clampStr(clan.inviteCode, 20, ''),
    joinMode: clan.joinMode,
    leaderId: clan.leaderId,
    leaderName: clampStr(clan.leaderName, 24, 'رهبر'),
    leaderIsOwner: Boolean(clan.leaderIsOwner),
    score: Math.max(0, Math.round(clan.score)),
    xp: Math.max(0, Math.round(clan.xp)),
    level: Math.max(1, Math.min(999, Math.round(clan.level))),
    league: clan.league,
    memberCount: Math.max(1, Math.min(MAX_CLAN_MEMBERS, Math.round(clan.memberCount))),
    warsWon: Math.max(0, Math.round(clan.warsWon)),
    warsPlayed: Math.max(0, Math.round(clan.warsPlayed)),
    createdAt: (clan.createdAt || new Date().toISOString()).slice(0, 40),
    updatedAt: (clan.updatedAt || new Date().toISOString()).slice(0, 40),
  };
}

async function saveClanProfilePointer(
  uid: string,
  clanId: string | null,
  clanName: string,
  role: ClanRole | 'none',
): Promise<void> {
  try {
    await setDoc(doc(db, 'clanProfiles', uid), {
      ownerId: uid,
      clanId,
      clanName: clampStr(clanName, 32, ''),
      role,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('saveClanProfilePointer warning:', err);
  }
}

async function getDisplayNameForUid(uid: string): Promise<{ name: string; skinId: string; frameId: string; isVip: boolean }> {
  const user = auth.currentUser;
  let name = clampStr(user?.displayName, 24, '');
  let skinId = 'classic';
  let frameId = 'frame_default';
  let isVip = isCurrentUserVerifiedOwner();
  try {
    const lbSnap = await getDoc(doc(db, 'leaderboard', uid));
    if (lbSnap.exists()) {
      const lb = lbSnap.data() as Record<string, unknown>;
      if (!name) name = clampStr(lb.playerName, 24, '');
      skinId = clampStr(lb.skinId, 32, skinId);
      frameId = clampStr(lb.frameId, 32, frameId);
      if (lb.isVip === true) isVip = true;
    }
  } catch {
    // non-fatal
  }
  return { name: name || 'رهبر', skinId, frameId, isVip };
}

async function fetchAllClanSummariesInternal(): Promise<ClanSummary[]> {
  try {
    const q = query(collection(db, 'clans'), where('score', '>=', 0), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapClanDoc(d.id, d.data() as Record<string, unknown>, 0));
    list.sort((a, b) => b.score - a.score || b.xp - a.xp || a.createdAt.localeCompare(b.createdAt));
    return list.map((c, idx) => ({ ...c, rank: idx + 1 }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clans');
  }
}

async function buildClanDetail(clanSummary: ClanSummary, callerUid: string): Promise<ClanDetail> {
  const isOwnerRole = isCurrentUserVerifiedOwner();
  let members: ClanMember[] = [];
  try {
    const memSnap = await getDocs(query(collection(db, 'clans', clanSummary.id, 'members'), limit(MAX_CLAN_MEMBERS)));
    members = memSnap.docs.map((d) => mapMemberDoc(d.id, d.data() as Record<string, unknown>));
  } catch {
    members = [];
  }

  // Automatic safe recovery: if caller is the recorded leader and their member subdoc is missing, recreate ONLY the member doc without overwriting the clan itself!
  if (clanSummary.leaderId === callerUid && !members.some((m) => m.userId === callerUid)) {
    const profileInfo = await getDisplayNameForUid(callerUid);
    const recoveredMember: ClanMember = {
      userId: callerUid,
      playerName: profileInfo.name,
      role: 'leader',
      joinedAt: clanSummary.createdAt || clanSummary.updatedAt || new Date().toISOString(),
      contributedScore: 0,
      contributedXp: 0,
      matchesPlayed: 0,
      skinId: profileInfo.skinId,
      frameId: profileInfo.frameId,
      isVerifiedOwner: isOwnerRole,
      isVip: profileInfo.isVip,
    };
    try {
      await setDoc(doc(db, 'clans', clanSummary.id, 'members', callerUid), {
        ...recoveredMember,
        updatedAt: new Date().toISOString(),
      });
      members.push(recoveredMember);
      await saveClanProfilePointer(callerUid, clanSummary.id, clanSummary.name, 'leader');
    } catch (err) {
      console.warn('Leader member recovery warning:', err);
      members.push(recoveredMember);
    }
  }

  members.sort((a, b) => {
    const rankMap: Record<ClanRole, number> = { leader: 0, manager: 1, member: 2 };
    return rankMap[a.role] - rankMap[b.role] || b.contributedScore - a.contributedScore;
  });

  const me = members.find((m) => m.userId === callerUid);
  const myRole: ClanRole | null =
    me?.role ?? (clanSummary.leaderId === callerUid ? 'leader' : null);
  const leaderMember = members.find((m) => m.role === 'leader') || members.find((m) => m.userId === clanSummary.leaderId);

  const isStaff = isOwnerRole || myRole === 'leader' || myRole === 'manager';
  let joinRequests: ClanJoinRequest[] | undefined;
  let bannedUsers: ClanBannedUser[] | undefined;

  if (isStaff) {
    try {
      const reqSnap = await getDocs(query(collection(db, 'clans', clanSummary.id, 'joinRequests'), limit(50)));
      joinRequests = reqSnap.docs.map((d) => {
        const r = d.data() as Record<string, unknown>;
        return {
          userId: clampStr(r.userId, 128, d.id),
          playerName: clampStr(r.playerName, 24, 'بازیکن'),
          skinId: clampStr(r.skinId, 32, 'classic'),
          note: clampStr(r.note, 200, ''),
          requestedAt: typeof r.requestedAt === 'string' ? r.requestedAt : new Date().toISOString(),
        };
      });
    } catch {
      joinRequests = [];
    }
    try {
      const banSnap = await getDocs(query(collection(db, 'clans', clanSummary.id, 'bannedUsers'), limit(50)));
      bannedUsers = banSnap.docs.map((d) => {
        const b = d.data() as Record<string, unknown>;
        return {
          userId: clampStr(b.userId, 128, d.id),
          playerName: clampStr(b.playerName, 24, 'کاربر'),
          bannedBy: clampStr(b.bannedBy, 128, ''),
          reason: clampStr(b.reason, 200, ''),
          bannedAt: typeof b.bannedAt === 'string' ? b.bannedAt : new Date().toISOString(),
        };
      });
    } catch {
      bannedUsers = [];
    }
  }

  let activeWar: ClanWar | null = null;
  try {
    const allWars = await fetchClanWars();
    activeWar =
      allWars.find(
        (w) =>
          w.status === 'active' &&
          (w.challengerClanId === clanSummary.id || w.opponentClanId === clanSummary.id),
      ) || null;
  } catch {
    activeWar = null;
  }

  return {
    ...clanSummary,
    leaderName: leaderMember?.playerName || clanSummary.leaderName || 'رهبر',
    leaderIsOwner: Boolean(leaderMember?.isVerifiedOwner ?? clanSummary.leaderIsOwner),
    inviteCode: clanSummary.inviteCode || '',
    memberCount: Math.max(clanSummary.memberCount, members.length || 1),
    myRole,
    members,
    isMember: Boolean(myRole),
    ...(joinRequests ? { joinRequests } : {}),
    ...(bannedUsers ? { bannedUsers } : {}),
    activeWar,
  };
}

async function fetchSingleClanOrThrow(clanId: string): Promise<ClanSummary> {
  try {
    const snap = await getDoc(doc(db, 'clans', clanId));
    if (!snap.exists()) throw new Error('اتحاد موردنظر پیدا نشد.');
    const ranked = await fetchAllClanSummariesInternal();
    const match = ranked.find((c) => c.id === clanId);
    return match || mapClanDoc(snap.id, snap.data() as Record<string, unknown>, ranked.length + 1);
  } catch (err) {
    if (err instanceof Error && err.message === 'اتحاد موردنظر پیدا نشد.') throw err;
    handleFirestoreError(err, OperationType.GET, `clans/${clanId}`);
  }
}

export async function fetchClansList(params?: {
  q?: string;
  league?: ClanLeague | 'all';
}): Promise<ClanSummary[]> {
  const all = await fetchAllClanSummariesInternal();
  const uid = auth.currentUser?.uid;
  let myClanId: string | null = null;

  if (uid) {
    try {
      const cpSnap = await getDoc(doc(db, 'clanProfiles', uid));
      if (cpSnap.exists()) {
        const cid = cpSnap.data()?.clanId;
        if (typeof cid === 'string' && cid) myClanId = cid;
      }
    } catch {
      // non-fatal
    }
    if (!myClanId) {
      const led = all.find((c) => c.leaderId === uid);
      if (led) myClanId = led.id;
    }
  }

  let rows = all;
  if (params?.league && params.league !== 'all') {
    rows = rows.filter((c) => c.league === params.league);
  }
  const term = params?.q?.trim().toLowerCase();
  if (term) {
    rows = rows.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.description.toLowerCase().includes(term) ||
        (c.inviteCode || '').toLowerCase().includes(term),
    );
  }

  return rows.map((c) => ({
    ...c,
    isMember: myClanId ? c.id === myClanId : c.leaderId === uid,
  }));
}

export async function fetchClanLeaderboard(
  league: ClanLeague | 'all' = 'all',
): Promise<{ rankings: ClanSummary[]; totalClans: number }> {
  const all = await fetchAllClanSummariesInternal();
  const rankings = league === 'all' ? all : all.filter((c) => c.league === league);
  return {
    rankings,
    totalClans: all.length,
  };
}

export async function fetchMyClan(): Promise<ClanDetail | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;

  // 1. Check cross-device pointer in clanProfiles/{uid}
  let candidateClanId: string | null = null;
  try {
    const cpSnap = await getDoc(doc(db, 'clanProfiles', uid));
    if (cpSnap.exists()) {
      const cid = cpSnap.data()?.clanId;
      if (typeof cid === 'string' && cid.trim()) {
        candidateClanId = cid.trim();
      }
    }
  } catch (err) {
    console.warn('fetchMyClan clanProfiles read warning:', err);
  }

  // Verify candidateClanId still exists & user is still a member or leader
  if (candidateClanId) {
    try {
      const clanSnap = await getDoc(doc(db, 'clans', candidateClanId));
      if (clanSnap.exists()) {
        const summary = mapClanDoc(clanSnap.id, clanSnap.data() as Record<string, unknown>, 1);
        const memSnap = await getDoc(doc(db, 'clans', candidateClanId, 'members', uid));
        if (memSnap.exists() || summary.leaderId === uid) {
          const all = await fetchAllClanSummariesInternal();
          const ranked = all.find((c) => c.id === candidateClanId) || summary;
          return await buildClanDetail(ranked, uid);
        }
      }
      // Pointer is stale (clan deleted or user kicked) -> clear safely
      await saveClanProfilePointer(uid, null, '', 'none');
      candidateClanId = null;
    } catch (err) {
      console.warn('fetchMyClan candidate verification warning:', err);
    }
  }

  // 2. Fallback discovery (recovers pre-existing clans created before Firestore became authoritative, e.g. leaderId match!)
  const all = await fetchAllClanSummariesInternal();
  const ledClan = all.find((c) => c.leaderId === uid);
  if (ledClan) {
    return await buildClanDetail(ledClan, uid);
  }

  // 3. Check membership in any clan doc (small bounded scan for non-leader members missing clanProfiles pointer)
  for (const clan of all) {
    try {
      const memSnap = await getDoc(doc(db, 'clans', clan.id, 'members', uid));
      if (memSnap.exists()) {
        const roleRaw = memSnap.data()?.role;
        const role: ClanRole = roleRaw === 'leader' || roleRaw === 'manager' ? roleRaw : 'member';
        await saveClanProfilePointer(uid, clan.id, clan.name, role);
        return await buildClanDetail(clan, uid);
      }
    } catch {
      // Not a member of this clan (expected PERMISSION_DENIED) — continue
    }
  }

  return null;
}

export async function createClan(payload: {
  name: string;
  description: string;
  emblem: ClanEmblemId;
  banner: ClanBannerId;
  joinMode: ClanJoinMode;
  playerName: string;
  skinId: string;
  frameId: string;
  isVip?: boolean;
}): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('برای ساخت اتحاد ابتدا وارد حساب کاربری شو.');

  const existingMine = await fetchMyClan();
  if (existingMine) {
    throw new Error(`شما هم‌اکنون عضو اتحاد «${existingMine.name}» هستید.`);
  }

  const name = clampStr(payload.name, 32, '');
  if (name.length < 2) throw new Error('نام اتحاد باید حداقل ۲ کاراکتر باشد.');

  const all = await fetchAllClanSummariesInternal();
  if (all.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('اتحادی با این نام قبلاً ثبت شده است.');
  }

  const existingCodes = new Set(all.map((c) => c.inviteCode || ''));
  const inviteCode = generateInviteCode(existingCodes);
  const nowIso = new Date().toISOString();
  const clanId = generateId('clan');
  const isOwnerVerified = isCurrentUserVerifiedOwner();
  const safePlayerName = clampStr(payload.playerName, 24, 'رهبر');

  const clanSummary: ClanSummary = {
    id: clanId,
    name,
    description: clampStr(payload.description, 320, ''),
    emblem: payload.emblem,
    banner: payload.banner,
    inviteCode,
    joinMode: payload.joinMode === 'approval' ? 'approval' : 'open',
    leaderId: uid,
    leaderName: safePlayerName,
    leaderIsOwner: isOwnerVerified,
    score: 0,
    xp: 0,
    level: 1,
    league: 'bronze',
    memberCount: 1,
    maxMembers: MAX_CLAN_MEMBERS,
    warsWon: 0,
    warsPlayed: 0,
    rank: all.length + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const leaderMember: ClanMember = {
    userId: uid,
    playerName: safePlayerName,
    role: 'leader',
    joinedAt: nowIso,
    contributedScore: 0,
    contributedXp: 0,
    matchesPlayed: 0,
    skinId: clampStr(payload.skinId, 32, 'classic'),
    frameId: clampStr(payload.frameId, 32, 'frame_default'),
    isVerifiedOwner: isOwnerVerified,
    isVip: Boolean(payload.isVip || isOwnerVerified),
  };

  try {
    await setDoc(doc(db, 'clans', clanId), toClanDocPayload(clanSummary));
    await setDoc(doc(db, 'clans', clanId, 'members', uid), {
      ...leaderMember,
      updatedAt: nowIso,
    });
    await saveClanProfilePointer(uid, clanId, name, 'leader');
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clans/${clanId}`);
  }

  return await buildClanDetail(clanSummary, uid);
}

export async function updateClanSettings(
  clanId: string,
  payload: {
    name: string;
    description: string;
    emblem: ClanEmblemId;
    banner: ClanBannerId;
    joinMode: ClanJoinMode;
  },
): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');

  const name = clampStr(payload.name, 32, '');
  if (name.length < 2) throw new Error('نام اتحاد باید حداقل ۲ کاراکتر باشد.');

  const nowIso = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'clans', clanId), {
      name,
      description: clampStr(payload.description, 320, ''),
      emblem: payload.emblem,
      banner: payload.banner,
      joinMode: payload.joinMode === 'approval' ? 'approval' : 'open',
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clans/${clanId}`);
  }

  const updated = await fetchSingleClanOrThrow(clanId);
  await saveClanProfilePointer(uid, clanId, updated.name, (await buildClanDetail(updated, uid)).myRole || 'leader');
  return await buildClanDetail(updated, uid);
}

export async function joinClanById(
  clanId: string,
  payload: {
    playerName: string;
    skinId: string;
    frameId: string;
    isVip?: boolean;
    note?: string;
  },
): Promise<{ status: 'joined'; clan: ClanDetail } | { status: 'requested'; clanName: string }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('برای عضویت در اتحاد ابتدا وارد حساب کاربری شو.');

  const mine = await fetchMyClan();
  if (mine) throw new Error(`ابتدا از اتحاد فعلی خود («${mine.name}») خارج شوید.`);

  const clan = await fetchSingleClanOrThrow(clanId);
  const banSnap = await getDoc(doc(db, 'clans', clanId, 'bannedUsers', uid)).catch(() => null);
  if (banSnap?.exists()) {
    throw new Error('شما از عضویت در این اتحاد مسدود شده‌اید.');
  }

  const nowIso = new Date().toISOString();
  const safeName = clampStr(payload.playerName, 24, 'بازیکن');

  if (clan.joinMode === 'approval') {
    try {
      await setDoc(doc(db, 'clans', clanId, 'joinRequests', uid), {
        userId: uid,
        playerName: safeName,
        skinId: clampStr(payload.skinId, 32, 'classic'),
        note: clampStr(payload.note, 200, ''),
        requestedAt: nowIso,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `clans/${clanId}/joinRequests/${uid}`);
    }
    return { status: 'requested', clanName: clan.name };
  }

  if (clan.memberCount >= MAX_CLAN_MEMBERS) {
    throw new Error('ظرفیت این اتحاد تکمیل است.');
  }

  const isOwnerVerified = isCurrentUserVerifiedOwner();
  const member: ClanMember = {
    userId: uid,
    playerName: safeName,
    role: 'member',
    joinedAt: nowIso,
    contributedScore: 0,
    contributedXp: 0,
    matchesPlayed: 0,
    skinId: clampStr(payload.skinId, 32, 'classic'),
    frameId: clampStr(payload.frameId, 32, 'frame_default'),
    isVerifiedOwner: isOwnerVerified,
    isVip: Boolean(payload.isVip || isOwnerVerified),
  };

  try {
    await setDoc(doc(db, 'clans', clanId, 'members', uid), { ...member, updatedAt: nowIso });
    await updateDoc(doc(db, 'clans', clanId), {
      memberCount: Math.min(MAX_CLAN_MEMBERS, clan.memberCount + 1),
      updatedAt: nowIso,
    });
    await saveClanProfilePointer(uid, clanId, clan.name, 'member');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `clans/${clanId}/members/${uid}`);
  }

  const refreshed = await fetchSingleClanOrThrow(clanId);
  return { status: 'joined', clan: await buildClanDetail(refreshed, uid) };
}

export async function joinClanByInviteCode(
  inviteCode: string,
  payload: {
    playerName: string;
    skinId: string;
    frameId: string;
    isVip?: boolean;
  },
): Promise<{ status: 'joined'; clan: ClanDetail } | { status: 'requested'; clanName: string }> {
  const code = inviteCode.trim().toUpperCase();
  if (!code) throw new Error('کد دعوت را وارد کنید.');
  const all = await fetchAllClanSummariesInternal();
  const target = all.find((c) => (c.inviteCode || '').toUpperCase() === code);
  if (!target) throw new Error('اتحادی با این کد دعوت پیدا نشد.');
  return await joinClanById(target.id, payload);
}

export async function reviewClanJoinRequest(
  clanId: string,
  targetUid: string,
  decision: 'approve' | 'reject',
): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');

  const reqRef = doc(db, 'clans', clanId, 'joinRequests', targetUid);
  const reqSnap = await getDoc(reqRef);
  if (!reqSnap.exists()) throw new Error('درخواست عضویت پیدا نشد.');

  const reqData = reqSnap.data() as Record<string, unknown>;
  const nowIso = new Date().toISOString();

  try {
    if (decision === 'approve') {
      const clan = await fetchSingleClanOrThrow(clanId);
      if (clan.memberCount >= MAX_CLAN_MEMBERS) {
        throw new Error('ظرفیت اتحاد تکمیل است.');
      }
      await setDoc(doc(db, 'clans', clanId, 'members', targetUid), {
        userId: targetUid,
        playerName: clampStr(reqData.playerName, 24, 'بازیکن'),
        role: 'member',
        joinedAt: nowIso,
        contributedScore: 0,
        contributedXp: 0,
        matchesPlayed: 0,
        skinId: clampStr(reqData.skinId, 32, 'classic'),
        frameId: 'frame_default',
        isVerifiedOwner: false,
        isVip: false,
        updatedAt: nowIso,
      });
      await updateDoc(doc(db, 'clans', clanId), {
        memberCount: Math.min(MAX_CLAN_MEMBERS, clan.memberCount + 1),
        updatedAt: nowIso,
      });
    }
    await deleteDoc(reqRef);
  } catch (err) {
    if (err instanceof Error && err.message.includes('ظرفیت')) throw err;
    handleFirestoreError(err, OperationType.WRITE, `clans/${clanId}/joinRequests/${targetUid}`);
  }

  return await buildClanDetail(await fetchSingleClanOrThrow(clanId), uid);
}

export async function updateClanMemberRole(
  clanId: string,
  targetUid: string,
  role: 'manager' | 'member',
): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  try {
    await updateDoc(doc(db, 'clans', clanId, 'members', targetUid), {
      role,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clans/${clanId}/members/${targetUid}`);
  }
  return await buildClanDetail(await fetchSingleClanOrThrow(clanId), uid);
}

export async function kickClanMember(clanId: string, targetUid: string): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const clan = await fetchSingleClanOrThrow(clanId);
  try {
    await deleteDoc(doc(db, 'clans', clanId, 'members', targetUid));
    await updateDoc(doc(db, 'clans', clanId), {
      memberCount: Math.max(1, clan.memberCount - 1),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clans/${clanId}/members/${targetUid}`);
  }
  return await buildClanDetail(await fetchSingleClanOrThrow(clanId), uid);
}

export async function banClanMember(
  clanId: string,
  targetUid: string,
  reason = '',
  playerName = '',
): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'clans', clanId, 'bannedUsers', targetUid), {
      userId: targetUid,
      playerName: clampStr(playerName, 24, 'کاربر'),
      bannedBy: uid,
      reason: clampStr(reason, 200, 'نقض قوانین اتحاد'),
      bannedAt: nowIso,
    });
    const memSnap = await getDoc(doc(db, 'clans', clanId, 'members', targetUid));
    if (memSnap.exists()) {
      await deleteDoc(doc(db, 'clans', clanId, 'members', targetUid));
      const clan = await fetchSingleClanOrThrow(clanId);
      await updateDoc(doc(db, 'clans', clanId), {
        memberCount: Math.max(1, clan.memberCount - 1),
        updatedAt: nowIso,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `clans/${clanId}/bannedUsers/${targetUid}`);
  }
  return await buildClanDetail(await fetchSingleClanOrThrow(clanId), uid);
}

export async function unbanClanUser(clanId: string, targetUid: string): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  try {
    await deleteDoc(doc(db, 'clans', clanId, 'bannedUsers', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clans/${clanId}/bannedUsers/${targetUid}`);
  }
  return await buildClanDetail(await fetchSingleClanOrThrow(clanId), uid);
}

export async function transferClanLeadership(
  clanId: string,
  targetUserId: string,
): Promise<ClanDetail> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const targetSnap = await getDoc(doc(db, 'clans', clanId, 'members', targetUserId));
  if (!targetSnap.exists()) throw new Error('عضو مقصد پیدا نشد.');
  const targetName = clampStr(targetSnap.data()?.playerName, 24, 'رهبر');
  const nowIso = new Date().toISOString();

  try {
    await updateDoc(doc(db, 'clans', clanId, 'members', targetUserId), { role: 'leader', updatedAt: nowIso });
    if (uid !== targetUserId) {
      await updateDoc(doc(db, 'clans', clanId, 'members', uid), { role: 'manager', updatedAt: nowIso });
    }
    await updateDoc(doc(db, 'clans', clanId), {
      leaderId: targetUserId,
      leaderName: targetName,
      updatedAt: nowIso,
    });
    const clan = await fetchSingleClanOrThrow(clanId);
    await saveClanProfilePointer(uid, clanId, clan.name, uid === targetUserId ? 'leader' : 'manager');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clans/${clanId}`);
  }
  return await buildClanDetail(await fetchSingleClanOrThrow(clanId), uid);
}

export async function leaveClan(clanId: string): Promise<{ ok: boolean; disbanded: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const clan = await fetchSingleClanOrThrow(clanId);
  const detail = await buildClanDetail(clan, uid);
  const otherMembers = detail.members.filter((m) => m.userId !== uid);

  if (detail.myRole === 'leader' && otherMembers.length > 0) {
    throw new Error('ابتدا مدیریت اتحاد را به عضو دیگری منتقل کنید.');
  }

  try {
    if (otherMembers.length === 0) {
      await deleteDoc(doc(db, 'clans', clanId, 'members', uid)).catch(() => {});
      await deleteDoc(doc(db, 'clans', clanId));
      await saveClanProfilePointer(uid, null, '', 'none');
      return { ok: true, disbanded: true };
    }
    await deleteDoc(doc(db, 'clans', clanId, 'members', uid));
    await updateDoc(doc(db, 'clans', clanId), {
      memberCount: Math.max(1, otherMembers.length),
      updatedAt: new Date().toISOString(),
    });
    await saveClanProfilePointer(uid, null, '', 'none');
    return { ok: true, disbanded: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clans/${clanId}`);
  }
}

export async function contributeClanMatchScore(payload: {
  matchId: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  won?: boolean;
  playerName?: string;
}): Promise<{
  ok: boolean;
  credited: boolean;
  contributionScore?: number;
  contributionXp?: number;
}> {
  const uid = auth.currentUser?.uid;
  if (!uid || !payload.matchId) return { ok: false, credited: false };
  const dedupKey = `${uid}:${payload.matchId}`;
  if (processedClanMatches.has(dedupKey)) return { ok: true, credited: false };

  try {
    const mine = await fetchMyClan();
    if (!mine) return { ok: true, credited: false };

    const safeTotal = Math.max(1, Math.min(50, Math.floor(payload.totalQuestions || 1)));
    const safeCorrect = Math.max(0, Math.min(safeTotal, Math.floor(payload.correctCount || 0)));
    const maxScore = safeCorrect * 300 + 200;
    const verifiedScore = Math.max(0, Math.min(maxScore, 2500, Math.round(payload.score || 0)));
    const contributionScore = Math.max(10, Math.round(verifiedScore * 0.25 + safeCorrect * 8 + (payload.won ? 40 : 0)));
    const contributionXp = Math.max(15, Math.round(safeCorrect * 12 + (payload.won ? 35 : 10)));
    const nowIso = new Date().toISOString();

    const member = mine.members.find((m) => m.userId === uid);
    if (member) {
      await updateDoc(doc(db, 'clans', mine.id, 'members', uid), {
        contributedScore: member.contributedScore + contributionScore,
        contributedXp: member.contributedXp + contributionXp,
        matchesPlayed: member.matchesPlayed + 1,
        ...(payload.playerName ? { playerName: clampStr(payload.playerName, 24, member.playerName) } : {}),
        updatedAt: nowIso,
      });
    }

    const nextScore = mine.score + contributionScore;
    const nextXp = mine.xp + contributionXp;
    await updateDoc(doc(db, 'clans', mine.id), {
      score: nextScore,
      xp: nextXp,
      level: computeClanLevel(nextXp),
      league: computeClanLeague(nextScore),
      updatedAt: nowIso,
    });

    // Update active clan war score if applicable
    if (mine.activeWar && mine.activeWar.status === 'active') {
      const war = mine.activeWar;
      const isChallenger = war.challengerClanId === mine.id;
      const nextChScore = isChallenger ? war.challengerScore + contributionScore : war.challengerScore;
      const nextOpScore = !isChallenger ? war.opponentScore + contributionScore : war.opponentScore;
      const nextChMatches = isChallenger ? war.challengerMatches + 1 : war.challengerMatches;
      const nextOpMatches = !isChallenger ? war.opponentMatches + 1 : war.opponentMatches;
      const expired = war.endsAt ? Date.now() >= Date.parse(war.endsAt) : false;

      if (expired) {
        const winnerClanId =
          nextChScore > nextOpScore
            ? war.challengerClanId
            : nextOpScore > nextChScore
              ? war.opponentClanId
              : null;
        await updateDoc(doc(db, 'clanWars', war.id), {
          challengerScore: nextChScore,
          challengerMatches: nextChMatches,
          opponentScore: nextOpScore,
          opponentMatches: nextOpMatches,
          status: 'finished',
          winnerClanId,
          finishedAt: nowIso,
        });
        const bonusScore = winnerClanId === mine.id ? WAR_WIN_BONUS_SCORE : winnerClanId === null ? WAR_DRAW_BONUS_SCORE : 0;
        const bonusXp = winnerClanId === mine.id ? WAR_WIN_BONUS_XP : winnerClanId === null ? WAR_DRAW_BONUS_XP : 0;
        if (bonusScore > 0 || bonusXp > 0) {
          await updateDoc(doc(db, 'clans', mine.id), {
            score: nextScore + bonusScore,
            xp: nextXp + bonusXp,
            level: computeClanLevel(nextXp + bonusXp),
            league: computeClanLeague(nextScore + bonusScore),
            warsPlayed: mine.warsPlayed + 1,
            warsWon: mine.warsWon + (winnerClanId === mine.id ? 1 : 0),
            updatedAt: nowIso,
          });
        }
      } else {
        await updateDoc(doc(db, 'clanWars', war.id), {
          challengerScore: nextChScore,
          challengerMatches: nextChMatches,
          opponentScore: nextOpScore,
          opponentMatches: nextOpMatches,
        });
      }
    }

    processedClanMatches.add(dedupKey);
    return { ok: true, credited: true, contributionScore, contributionXp };
  } catch (err) {
    console.warn('contributeClanMatchScore warning:', err);
    return { ok: false, credited: false };
  }
}

function dedupeChatMessages(rows: ClanChatMessage[]): ClanChatMessage[] {
  const seen = new Set<string>();
  const out: ClanChatMessage[] = [];
  for (const row of rows) {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      out.push(row);
    }
  }
  return out;
}

export async function fetchClanChatMessages(clanId: string): Promise<ClanChatMessage[]> {
  try {
    const q = query(
      collection(db, 'clans', clanId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(120),
    );
    const snap = await getDocs(q);
    return dedupeChatMessages(
      snap.docs.map((d) => mapChatDoc(d.id, d.data() as Record<string, unknown>, clanId)),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `clans/${clanId}/messages`);
  }
}

export function subscribeClanChatMessages(
  clanId: string,
  onMessages: (msgs: ClanChatMessage[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'clans', clanId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(120),
  );
  return onSnapshot(
    q,
    (snap) => {
      onMessages(
        dedupeChatMessages(
          snap.docs.map((d) => mapChatDoc(d.id, d.data() as Record<string, unknown>, clanId)),
        ),
      );
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function sendClanChatMessageRest(
  clanId: string,
  text: string,
): Promise<ClanChatMessage> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const cleanText = clampStr(text, 400, '');
  if (!cleanText) throw new Error('متن پیام نمی‌تواند خالی باشد.');

  let role: ClanRole = 'member';
  let playerName = clampStr(auth.currentUser?.displayName, 24, 'بازیکن');
  let isVip = false;
  let foundMember = false;
  try {
    const memSnap = await getDoc(doc(db, 'clans', clanId, 'members', uid));
    if (memSnap.exists()) {
      const m = mapMemberDoc(memSnap.id, memSnap.data() as Record<string, unknown>);
      role = m.role;
      playerName = m.playerName;
      isVip = Boolean(m.isVip);
      foundMember = true;
    }
  } catch {
    // fallback defaults
  }
  if (!foundMember) {
    try {
      const clanSnap = await getDoc(doc(db, 'clans', clanId));
      if (clanSnap.exists() && clanSnap.data()?.leaderId === uid) {
        role = 'leader';
      }
    } catch {
      // non-fatal
    }
  }

  const msgId = generateId('msg');
  const nowIso = new Date().toISOString();
  const isOwnerVerified = isCurrentUserVerifiedOwner();
  const msg: ClanChatMessage = {
    id: msgId,
    clanId,
    userId: uid,
    playerName,
    role,
    isVerifiedOwner: isOwnerVerified,
    isVip: isVip || isOwnerVerified,
    text: cleanText,
    deleted: false,
    createdAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'clans', clanId, 'messages', msgId), msg);
    return msg;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clans/${clanId}/messages/${msgId}`);
  }
}

export async function deleteClanChatMessage(clanId: string, messageId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const nowIso = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'clans', clanId, 'messages', messageId), {
      deleted: true,
      deletedAt: nowIso,
      text: '',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clans/${clanId}/messages/${messageId}`);
  }
}

export async function reportClanChatMessage(
  clanId: string,
  messageId: string,
  reason: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const msgSnap = await getDoc(doc(db, 'clans', clanId, 'messages', messageId));
  if (!msgSnap.exists()) throw new Error('پیام موردنظر پیدا نشد.');
  const m = mapChatDoc(msgSnap.id, msgSnap.data() as Record<string, unknown>, clanId);
  const myInfo = await getDisplayNameForUid(uid);
  const reportId = generateId('rep');
  const report: ClanChatReport = {
    id: reportId,
    clanId,
    messageId,
    messageText: m.text.slice(0, 400),
    targetUserId: m.userId,
    targetPlayerName: m.playerName,
    reporterUserId: uid,
    reporterPlayerName: myInfo.name,
    reason: clampStr(reason, 260, 'محتوای نامناسب'),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'clans', clanId, 'reports', reportId), report);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clans/${clanId}/reports/${reportId}`);
  }
}

export async function fetchClanReports(clanId: string): Promise<ClanChatReport[]> {
  try {
    const q = query(
      collection(db, 'clans', clanId, 'reports'),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReportDoc(d.id, d.data() as Record<string, unknown>, clanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `clans/${clanId}/reports`);
  }
}

export async function resolveClanReport(
  clanId: string,
  reportId: string,
  action: 'delete_message' | 'dismiss',
): Promise<ClanChatReport> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const repRef = doc(db, 'clans', clanId, 'reports', reportId);
  const repSnap = await getDoc(repRef);
  if (!repSnap.exists()) throw new Error('گزارش پیدا نشد.');
  const rep = mapReportDoc(repSnap.id, repSnap.data() as Record<string, unknown>, clanId);
  const nowIso = new Date().toISOString();
  const nextStatus: ClanChatReport['status'] =
    action === 'delete_message' ? 'resolved_deleted' : 'resolved_dismissed';

  try {
    if (action === 'delete_message') {
      await updateDoc(doc(db, 'clans', clanId, 'messages', rep.messageId), {
        deleted: true,
        deletedAt: nowIso,
        text: '',
      }).catch(() => {});
    }
    await updateDoc(repRef, {
      status: nextStatus,
      resolvedAt: nowIso,
      resolvedBy: uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clans/${clanId}/reports/${reportId}`);
  }

  return { ...rep, status: nextStatus, resolvedAt: nowIso, resolvedBy: uid };
}

export async function fetchClanWars(): Promise<ClanWar[]> {
  try {
    const q = query(
      collection(db, 'clanWars'),
      where('status', 'in', ['pending', 'active', 'finished']),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapWarDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clanWars');
  }
}

export async function createClanWar(
  clanId: string,
  opponentClanId: string,
  durationHours: number,
): Promise<ClanWar> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  if (clanId === opponentClanId) throw new Error('نمی‌توانید اتحاد خودتان را به مبارزه دعوت کنید.');

  const challenger = await fetchSingleClanOrThrow(clanId);
  const opponent = await fetchSingleClanOrThrow(opponentClanId);
  const hours = Math.max(1, Math.min(168, Math.round(durationHours || 24)));
  const warId = generateId('war');
  const nowIso = new Date().toISOString();

  const war: ClanWar = {
    id: warId,
    challengerClanId: challenger.id,
    challengerName: challenger.name,
    challengerEmblem: challenger.emblem,
    challengerBanner: challenger.banner,
    challengerScore: 0,
    challengerMatches: 0,
    opponentClanId: opponent.id,
    opponentName: opponent.name,
    opponentEmblem: opponent.emblem,
    opponentBanner: opponent.banner,
    opponentScore: 0,
    opponentMatches: 0,
    status: 'pending',
    durationHours: hours,
    winnerClanId: null,
    createdBy: uid,
    createdAt: nowIso,
    startedAt: null,
    endsAt: null,
    finishedAt: null,
  };

  try {
    await setDoc(doc(db, 'clanWars', warId), war);
    return war;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clanWars/${warId}`);
  }
}

export async function acceptClanWar(warId: string): Promise<ClanWar> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری شو.');
  const warRef = doc(db, 'clanWars', warId);
  const snap = await getDoc(warRef);
  if (!snap.exists()) throw new Error('درخواست مسابقه گروهی پیدا نشد.');
  const war = mapWarDoc(snap.id, snap.data() as Record<string, unknown>);
  if (war.status !== 'pending') return war;

  const nowMs = Date.now();
  const startedAt = new Date(nowMs).toISOString();
  const endsAt = new Date(nowMs + war.durationHours * 3600 * 1000).toISOString();
  try {
    await updateDoc(warRef, {
      status: 'active',
      startedAt,
      endsAt,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clanWars/${warId}`);
  }
  return { ...war, status: 'active', startedAt, endsAt };
}
