import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import type { WebSocket } from 'ws';
import type {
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
} from '../src/types/game.ts';

export interface ClanVerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isOwner: boolean;
}

export interface RegisterClansDeps {
  dataDir: string;
  verifyBearerUser: (req: Request) => Promise<ClanVerifiedCaller | null>;
  verifyIdToken: (token: string) => Promise<ClanVerifiedCaller | null>;
}

const VALID_EMBLEMS = new Set<ClanEmblemId>([
  'shield',
  'crown',
  'flame',
  'swords',
  'zap',
  'star',
  'gem',
  'rocket',
  'trophy',
  'brain',
  'target',
  'sparkles',
]);

const VALID_BANNERS = new Set<ClanBannerId>([
  'royal_purple',
  'cyber_cyan',
  'solar_gold',
  'emerald_fury',
  'crimson_blade',
  'cosmic_night',
]);

const MAX_CLAN_MEMBERS = 50;
const MAX_CHAT_PER_CLAN = 250;
const MAX_REPORTS_PER_CLAN = 200;
const MAX_MATCH_IDS_TRACKED = 600;
const WAR_WIN_BONUS_SCORE = 300;
const WAR_WIN_BONUS_XP = 400;
const WAR_DRAW_BONUS_SCORE = 100;
const WAR_DRAW_BONUS_XP = 150;

interface StoredClan {
  id: string;
  name: string;
  description: string;
  emblem: ClanEmblemId;
  banner: ClanBannerId;
  inviteCode: string;
  joinMode: ClanJoinMode;
  leaderId: string;
  score: number;
  xp: number;
  warsWon: number;
  warsPlayed: number;
  members: ClanMember[];
  joinRequests: ClanJoinRequest[];
  bannedUsers: ClanBannedUser[];
  processedMatchIds: string[];
  createdAt: string;
  updatedAt: string;
}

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

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function sanitizeMultiline(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function atomicWriteJson(filePath: string, value: unknown) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonArray<T>(filePath: string): T[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function generateInviteCode(existingCodes: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = 'CLN-';
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `CLN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function sendWsJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === 1) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore closed socket write
    }
  }
}

interface ClanWsMemberSocket {
  ws: WebSocket;
  clanId: string;
  userId: string;
  playerName: string;
  isOwner: boolean;
}

export function createClanSystem(deps: RegisterClansDeps) {
  const { dataDir, verifyBearerUser, verifyIdToken } = deps;
  const CLANS_FILE = path.join(dataDir, 'clans.json');
  const WARS_FILE = path.join(dataDir, 'clan_wars.json');
  const CHAT_FILE = path.join(dataDir, 'clan_chat.json');
  const REPORTS_FILE = path.join(dataDir, 'clan_reports.json');

  const clanSockets = new Map<string, Set<ClanWsMemberSocket>>();
  const wsToSession = new WeakMap<WebSocket, ClanWsMemberSocket>();
  const chatRateBuckets = new Map<string, number[]>();

  function readClans(): StoredClan[] {
    return readJsonArray<StoredClan>(CLANS_FILE);
  }
  function writeClans(clans: StoredClan[]) {
    atomicWriteJson(CLANS_FILE, clans);
  }

  function readWars(): ClanWar[] {
    return readJsonArray<ClanWar>(WARS_FILE);
  }
  function writeWars(wars: ClanWar[]) {
    atomicWriteJson(WARS_FILE, wars);
  }

  function readChats(): ClanChatMessage[] {
    return readJsonArray<ClanChatMessage>(CHAT_FILE);
  }
  function writeChats(chats: ClanChatMessage[]) {
    atomicWriteJson(CHAT_FILE, chats);
  }

  function readReports(): ClanChatReport[] {
    return readJsonArray<ClanChatReport>(REPORTS_FILE);
  }
  function writeReports(reports: ClanChatReport[]) {
    atomicWriteJson(REPORTS_FILE, reports);
  }

  function checkChatRateLimit(userId: string): boolean {
    const now = Date.now();
    const prev = (chatRateBuckets.get(userId) || []).filter((t) => now - t < 30_000);
    if (prev.length > 0 && now - prev[prev.length - 1] < 500) return false;
    if (prev.length >= 20) return false;
    prev.push(now);
    chatRateBuckets.set(userId, prev);
    return true;
  }

  function broadcastToClan(clanId: string, payload: Record<string, unknown>) {
    const room = clanSockets.get(clanId);
    if (!room) return;
    for (const memberSocket of room) {
      sendWsJson(memberSocket.ws, payload);
    }
  }

  function kickUserSocketsFromClan(clanId: string, targetUid: string, reason: string) {
    const room = clanSockets.get(clanId);
    if (!room) return;
    for (const memberSocket of Array.from(room)) {
      if (memberSocket.userId === targetUid) {
        sendWsJson(memberSocket.ws, { type: 'clan:kicked', clanId, reason });
        room.delete(memberSocket);
        wsToSession.delete(memberSocket.ws);
      }
    }
    if (room.size === 0) clanSockets.delete(clanId);
  }

  function findUserClan(clans: StoredClan[], uid: string): { clan: StoredClan; member: ClanMember } | null {
    for (const clan of clans) {
      const member = clan.members.find((m) => m.userId === uid);
      if (member) return { clan, member };
    }
    return null;
  }

  function isBannedFromClan(clan: StoredClan, uid: string): boolean {
    return clan.bannedUsers.some((b) => b.userId === uid);
  }

  function computeRanksMap(clans: StoredClan[]): Map<string, number> {
    const sorted = [...clans].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const lvlDiff = computeClanLevel(b.xp) - computeClanLevel(a.xp);
      if (lvlDiff !== 0) return lvlDiff;
      if (b.members.length !== a.members.length) return b.members.length - a.members.length;
      return a.createdAt.localeCompare(b.createdAt);
    });
    const map = new Map<string, number>();
    sorted.forEach((c, idx) => map.set(c.id, idx + 1));
    return map;
  }

  function toSummary(
    clan: StoredClan,
    rank: number,
    viewerUid?: string | null,
    includeInviteCode = false,
  ): ClanSummary {
    const leader = clan.members.find((m) => m.userId === clan.leaderId) || clan.members[0];
    const isMember = Boolean(viewerUid && clan.members.some((m) => m.userId === viewerUid));
    const hasPendingRequest = Boolean(
      viewerUid && clan.joinRequests.some((r) => r.userId === viewerUid),
    );
    return {
      id: clan.id,
      name: clan.name,
      description: clan.description,
      emblem: clan.emblem,
      banner: clan.banner,
      ...(includeInviteCode || isMember ? { inviteCode: clan.inviteCode } : {}),
      joinMode: clan.joinMode,
      leaderId: clan.leaderId,
      leaderName: leader?.playerName || 'رهبر',
      leaderIsOwner: Boolean(leader?.isVerifiedOwner),
      score: clan.score,
      xp: clan.xp,
      level: computeClanLevel(clan.xp),
      league: computeClanLeague(clan.score),
      memberCount: clan.members.length,
      maxMembers: MAX_CLAN_MEMBERS,
      warsWon: clan.warsWon || 0,
      warsPlayed: clan.warsPlayed || 0,
      rank,
      createdAt: clan.createdAt,
      updatedAt: clan.updatedAt,
      isMember,
      hasPendingRequest,
    };
  }

  function finalizeExpiredWars(): { wars: ClanWar[]; clansChanged: boolean } {
    const wars = readWars();
    const now = Date.now();
    let warsChanged = false;
    let clansChanged = false;
    const clans = readClans();
    const clanById = new Map(clans.map((c) => [c.id, c]));

    for (const war of wars) {
      if (war.status !== 'active' || !war.endsAt) continue;
      if (Date.parse(war.endsAt) > now) continue;

      war.status = 'finished';
      war.finishedAt = new Date().toISOString();
      const cA = clanById.get(war.challengerClanId);
      const cB = clanById.get(war.opponentClanId);

      if (cA) cA.warsPlayed = (cA.warsPlayed || 0) + 1;
      if (cB) cB.warsPlayed = (cB.warsPlayed || 0) + 1;

      if (war.challengerScore > war.opponentScore) {
        war.winnerClanId = war.challengerClanId;
        if (cA) {
          cA.warsWon = (cA.warsWon || 0) + 1;
          cA.score += WAR_WIN_BONUS_SCORE;
          cA.xp += WAR_WIN_BONUS_XP;
          cA.updatedAt = war.finishedAt;
        }
      } else if (war.opponentScore > war.challengerScore) {
        war.winnerClanId = war.opponentClanId;
        if (cB) {
          cB.warsWon = (cB.warsWon || 0) + 1;
          cB.score += WAR_WIN_BONUS_SCORE;
          cB.xp += WAR_WIN_BONUS_XP;
          cB.updatedAt = war.finishedAt;
        }
      } else {
        war.winnerClanId = null;
        if (cA) {
          cA.score += WAR_DRAW_BONUS_SCORE;
          cA.xp += WAR_DRAW_BONUS_XP;
          cA.updatedAt = war.finishedAt;
        }
        if (cB) {
          cB.score += WAR_DRAW_BONUS_SCORE;
          cB.xp += WAR_DRAW_BONUS_XP;
          cB.updatedAt = war.finishedAt;
        }
      }

      warsChanged = true;
      clansChanged = true;
    }

    if (warsChanged) writeWars(wars);
    if (clansChanged) writeClans(clans);
    return { wars, clansChanged };
  }

  function toDetail(
    clan: StoredClan,
    rank: number,
    viewer: ClanVerifiedCaller | null,
    wars: ClanWar[],
  ): ClanDetail {
    const member = viewer ? clan.members.find((m) => m.userId === viewer.uid) : null;
    const isStaff = Boolean(viewer && (viewer.isOwner || member?.role === 'leader' || member?.role === 'manager'));
    const activeWar =
      wars.find(
        (w) =>
          (w.status === 'active' || w.status === 'pending') &&
          (w.challengerClanId === clan.id || w.opponentClanId === clan.id),
      ) || null;

    const sortedMembers = [...clan.members].sort((a, b) => {
      const roleRank = { leader: 0, manager: 1, member: 2 };
      if (roleRank[a.role] !== roleRank[b.role]) return roleRank[a.role] - roleRank[b.role];
      return b.contributedScore - a.contributedScore;
    });

    return {
      ...toSummary(clan, rank, viewer?.uid, isStaff || Boolean(member)),
      inviteCode: member || viewer?.isOwner ? clan.inviteCode : '',
      myRole: member?.role || null,
      members: sortedMembers,
      ...(isStaff
        ? {
            joinRequests: clan.joinRequests,
            bannedUsers: clan.bannedUsers,
          }
        : {}),
      activeWar,
    };
  }

  function requireStaff(clan: StoredClan, caller: ClanVerifiedCaller): ClanRole | 'owner' | null {
    if (caller.isOwner) return 'owner';
    const member = clan.members.find((m) => m.userId === caller.uid);
    if (member?.role === 'leader' || member?.role === 'manager') return member.role;
    return null;
  }

  function requireLeaderOrOwner(clan: StoredClan, caller: ClanVerifiedCaller): boolean {
    if (caller.isOwner) return true;
    return clan.leaderId === caller.uid;
  }

  function appendAndBroadcastMessage(
    clan: StoredClan,
    sender: { uid: string; playerName: string; role: ClanRole; isOwner: boolean; isVip?: boolean },
    rawText: unknown,
  ): { ok: true; message: ClanChatMessage } | { ok: false; error: string } {
    const text = sanitizeMultiline(rawText, 400);
    if (!text) return { ok: false, error: 'متن پیام نمی‌تواند خالی باشد.' };
    if (!checkChatRateLimit(sender.uid)) {
      return { ok: false, error: 'لطفاً کمی آهسته‌تر پیام ارسال کن.' };
    }

    const msg: ClanChatMessage = {
      id: `cmsg-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      clanId: clan.id,
      userId: sender.uid,
      playerName: sanitizeText(sender.playerName, 24, 'بازیکن'),
      role: sender.role,
      isVerifiedOwner: sender.isOwner,
      isVip: Boolean(sender.isVip || sender.isOwner),
      text,
      createdAt: new Date().toISOString(),
    };

    const allChats = readChats();
    const otherChats = allChats.filter((m) => m.clanId !== clan.id);
    const clanChats = allChats.filter((m) => m.clanId === clan.id);
    clanChats.push(msg);
    const trimmed = clanChats.slice(-MAX_CHAT_PER_CLAN);
    writeChats([...otherChats, ...trimmed]);

    broadcastToClan(clan.id, { type: 'clan:message', message: msg });
    return { ok: true, message: msg };
  }

  function registerRoutes(app: Express) {
    // 1. List / search clans (public non-PII summaries + server-computed global ranks)
    app.get('/api/clans', async (req: Request, res: Response) => {
      finalizeExpiredWars();
      const viewer = await verifyBearerUser(req);
      const q = sanitizeText(req.query.q, 40, '').toLowerCase();
      const leagueFilter = sanitizeText(req.query.league, 20, '').toLowerCase();
      const clans = readClans();
      const ranks = computeRanksMap(clans);

      let summaries = clans.map((c) => toSummary(c, ranks.get(c.id) || 1, viewer?.uid));
      if (q) {
        summaries = summaries.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.description.toLowerCase().includes(q),
        );
      }
      if (leagueFilter && leagueFilter !== 'all') {
        summaries = summaries.filter((c) => c.league === leagueFilter);
      }
      summaries.sort((a, b) => a.rank - b.rank);
      res.json({ clans: summaries.slice(0, 100) });
    });

    // 2. Global Clan Leaderboard
    app.get('/api/clans/leaderboard', async (req: Request, res: Response) => {
      finalizeExpiredWars();
      const viewer = await verifyBearerUser(req);
      const leagueFilter = sanitizeText(req.query.league, 20, '').toLowerCase();
      const clans = readClans();
      const ranks = computeRanksMap(clans);

      let list = clans
        .map((c) => toSummary(c, ranks.get(c.id) || 1, viewer?.uid))
        .sort((a, b) => a.rank - b.rank);

      if (leagueFilter && leagueFilter !== 'all') {
        list = list.filter((c) => c.league === leagueFilter);
      }
      res.json({ rankings: list.slice(0, 100), totalClans: clans.length });
    });

    // 3. List all wars (active / pending / recent finished)
    app.get('/api/clans/wars', (_req: Request, res: Response) => {
      const { wars } = finalizeExpiredWars();
      const sorted = [...wars].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      res.json({ wars: sorted.slice(0, 60) });
    });

    // 4. Current user's clan detail
    app.get('/api/clans/me', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'برای مشاهده اتحاد خود وارد حساب شوید.' });
        return;
      }
      const { wars } = finalizeExpiredWars();
      const clans = readClans();
      const found = findUserClan(clans, caller.uid);
      if (!found) {
        res.json({ clan: null, pendingRequests: [] });
        return;
      }
      const ranks = computeRanksMap(clans);
      const detail = toDetail(found.clan, ranks.get(found.clan.id) || 1, caller, wars);
      res.json({ clan: detail });
    });

    // 5. Get specific clan detail
    app.get('/api/clans/:clanId', async (req: Request, res: Response) => {
      const clanId = sanitizeText(req.params.clanId, 64);
      const viewer = await verifyBearerUser(req);
      const { wars } = finalizeExpiredWars();
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      const ranks = computeRanksMap(clans);
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, viewer, wars) });
    });

    // 6. Create a new clan
    app.post('/api/clans', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'برای ساخت اتحاد وارد حساب شوید.' });
        return;
      }
      const name = sanitizeText(req.body?.name, 28);
      if (name.length < 3) {
        res.status(400).json({ error: 'نام اتحاد باید حداقل ۳ کاراکتر باشد.' });
        return;
      }
      const description = sanitizeMultiline(req.body?.description, 300);
      const emblem: ClanEmblemId = VALID_EMBLEMS.has(req.body?.emblem)
        ? req.body.emblem
        : 'shield';
      const banner: ClanBannerId = VALID_BANNERS.has(req.body?.banner)
        ? req.body.banner
        : 'royal_purple';
      const joinMode: ClanJoinMode = req.body?.joinMode === 'approval' ? 'approval' : 'open';
      const playerName = sanitizeText(req.body?.playerName, 24, caller.name || 'بازیکن');
      const skinId = sanitizeText(req.body?.skinId, 32, 'classic');
      const frameId = sanitizeText(req.body?.frameId, 32, 'none');

      const clans = readClans();
      if (findUserClan(clans, caller.uid)) {
        res.status(409).json({ error: 'شما در حال حاضر عضو یک اتحاد هستید.' });
        return;
      }
      const dupName = clans.some((c) => c.name.toLowerCase() === name.toLowerCase());
      if (dupName) {
        res.status(409).json({ error: 'اتحادی با این نام قبلاً ساخته شده است.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const existingCodes = new Set(clans.map((c) => c.inviteCode));
      const newClan: StoredClan = {
        id: `clan-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
        name,
        description,
        emblem,
        banner,
        inviteCode: generateInviteCode(existingCodes),
        joinMode,
        leaderId: caller.uid,
        score: 0,
        xp: 0,
        warsWon: 0,
        warsPlayed: 0,
        members: [
          {
            userId: caller.uid,
            playerName,
            role: 'leader',
            joinedAt: nowIso,
            contributedScore: 0,
            contributedXp: 0,
            matchesPlayed: 0,
            skinId,
            frameId,
            isVerifiedOwner: caller.isOwner,
            isVip: Boolean(caller.isOwner || req.body?.isVip === true),
          },
        ],
        joinRequests: [],
        bannedUsers: [],
        processedMatchIds: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      // Clean any stale join requests from this user in other clans
      for (const c of clans) {
        c.joinRequests = c.joinRequests.filter((r) => r.userId !== caller.uid);
      }
      clans.push(newClan);
      writeClans(clans);

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.status(201).json({ clan: toDetail(newClan, ranks.get(newClan.id) || 1, caller, wars) });
    });

    // 7. Update clan settings (Leader or Game Owner only)
    app.patch('/api/clans/:clanId', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (!requireLeaderOrOwner(clan, caller)) {
        res.status(403).json({ error: 'فقط رهبر اتحاد مجاز به ویرایش تنظیمات است.' });
        return;
      }

      if (typeof req.body?.name === 'string') {
        const nextName = sanitizeText(req.body.name, 28);
        if (nextName.length < 3) {
          res.status(400).json({ error: 'نام اتحاد باید حداقل ۳ کاراکتر باشد.' });
          return;
        }
        const dup = clans.some(
          (c) => c.id !== clan.id && c.name.toLowerCase() === nextName.toLowerCase(),
        );
        if (dup) {
          res.status(409).json({ error: 'اتحاد دیگری با این نام وجود دارد.' });
          return;
        }
        clan.name = nextName;
      }
      if (typeof req.body?.description === 'string') {
        clan.description = sanitizeMultiline(req.body.description, 300);
      }
      if (VALID_EMBLEMS.has(req.body?.emblem)) clan.emblem = req.body.emblem;
      if (VALID_BANNERS.has(req.body?.banner)) clan.banner = req.body.banner;
      if (req.body?.joinMode === 'open' || req.body?.joinMode === 'approval') {
        clan.joinMode = req.body.joinMode;
      }
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars) });
    });

    // 8. Join by invite code
    app.post('/api/clans/join-by-code', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'برای عضویت وارد حساب شوید.' });
        return;
      }
      const code = sanitizeText(req.body?.inviteCode, 20).toUpperCase();
      if (!code) {
        res.status(400).json({ error: 'کد دعوت معتبر نیست.' });
        return;
      }
      const clans = readClans();
      if (findUserClan(clans, caller.uid)) {
        res.status(409).json({ error: 'شما در حال حاضر عضو یک اتحاد هستید.' });
        return;
      }
      const clan = clans.find((c) => c.inviteCode.toUpperCase() === code);
      if (!clan) {
        res.status(404).json({ error: 'اتحادی با این کد دعوت پیدا نشد.' });
        return;
      }
      if (isBannedFromClan(clan, caller.uid)) {
        res.status(403).json({ error: 'شما از این اتحاد مسدود شده‌اید.' });
        return;
      }
      if (clan.members.length >= MAX_CLAN_MEMBERS) {
        res.status(409).json({ error: 'ظرفیت این اتحاد تکمیل است.' });
        return;
      }

      const playerName = sanitizeText(req.body?.playerName, 24, caller.name || 'بازیکن');
      const skinId = sanitizeText(req.body?.skinId, 32, 'classic');
      const frameId = sanitizeText(req.body?.frameId, 32, 'none');
      const nowIso = new Date().toISOString();

      if (clan.joinMode === 'approval') {
        if (!clan.joinRequests.some((r) => r.userId === caller.uid)) {
          clan.joinRequests.push({
            userId: caller.uid,
            playerName,
            skinId,
            requestedAt: nowIso,
            note: sanitizeText(req.body?.note, 140),
          });
          clan.updatedAt = nowIso;
          writeClans(clans);
        }
        res.json({ status: 'requested', clanName: clan.name });
        return;
      }

      for (const c of clans) {
        c.joinRequests = c.joinRequests.filter((r) => r.userId !== caller.uid);
      }
      clan.members.push({
        userId: caller.uid,
        playerName,
        role: 'member',
        joinedAt: nowIso,
        contributedScore: 0,
        contributedXp: 0,
        matchesPlayed: 0,
        skinId,
        frameId,
        isVerifiedOwner: caller.isOwner,
        isVip: Boolean(caller.isOwner || req.body?.isVip === true),
      });
      clan.updatedAt = nowIso;
      writeClans(clans);

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({
        status: 'joined',
        clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars),
      });
    });

    // 9. Join or request to join a specific clan
    app.post('/api/clans/:clanId/join', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'برای عضویت وارد حساب شوید.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const clans = readClans();
      if (findUserClan(clans, caller.uid)) {
        res.status(409).json({ error: 'شما در حال حاضر عضو یک اتحاد هستید.' });
        return;
      }
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (isBannedFromClan(clan, caller.uid)) {
        res.status(403).json({ error: 'شما از این اتحاد مسدود شده‌اید.' });
        return;
      }
      if (clan.members.length >= MAX_CLAN_MEMBERS) {
        res.status(409).json({ error: 'ظرفیت این اتحاد تکمیل است.' });
        return;
      }

      const playerName = sanitizeText(req.body?.playerName, 24, caller.name || 'بازیکن');
      const skinId = sanitizeText(req.body?.skinId, 32, 'classic');
      const frameId = sanitizeText(req.body?.frameId, 32, 'none');
      const nowIso = new Date().toISOString();

      if (clan.joinMode === 'approval') {
        if (!clan.joinRequests.some((r) => r.userId === caller.uid)) {
          clan.joinRequests.push({
            userId: caller.uid,
            playerName,
            skinId,
            requestedAt: nowIso,
            note: sanitizeText(req.body?.note, 140),
          });
          clan.updatedAt = nowIso;
          writeClans(clans);
        }
        res.json({ status: 'requested', clanName: clan.name });
        return;
      }

      for (const c of clans) {
        c.joinRequests = c.joinRequests.filter((r) => r.userId !== caller.uid);
      }
      clan.members.push({
        userId: caller.uid,
        playerName,
        role: 'member',
        joinedAt: nowIso,
        contributedScore: 0,
        contributedXp: 0,
        matchesPlayed: 0,
        skinId,
        frameId,
        isVerifiedOwner: caller.isOwner,
        isVip: Boolean(caller.isOwner || req.body?.isVip === true),
      });
      clan.updatedAt = nowIso;
      writeClans(clans);

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({
        status: 'joined',
        clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars),
      });
    });

    // 10. Review join request (Leader / Manager / Owner)
    app.post('/api/clans/:clanId/requests/:targetUid/review', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const targetUid = sanitizeText(req.params.targetUid, 128);
      const decision = req.body?.decision === 'approve' ? 'approve' : 'reject';

      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (!requireStaff(clan, caller)) {
        res.status(403).json({ error: 'فقط رهبر یا مدیر اتحاد اجازه بررسی درخواست‌ها را دارد.' });
        return;
      }
      const joinReq = clan.joinRequests.find((r) => r.userId === targetUid);
      if (!joinReq) {
        res.status(404).json({ error: 'درخواست مورد نظر پیدا نشد.' });
        return;
      }

      clan.joinRequests = clan.joinRequests.filter((r) => r.userId !== targetUid);

      if (decision === 'approve') {
        if (findUserClan(clans, targetUid)) {
          writeClans(clans);
          res.status(409).json({ error: 'این کاربر هم‌اکنون در اتحاد دیگری عضو است.' });
          return;
        }
        if (isBannedFromClan(clan, targetUid)) {
          writeClans(clans);
          res.status(403).json({ error: 'این کاربر مسدود شده است.' });
          return;
        }
        if (clan.members.length >= MAX_CLAN_MEMBERS) {
          writeClans(clans);
          res.status(409).json({ error: 'ظرفیت اتحاد تکمیل است.' });
          return;
        }
        for (const c of clans) {
          c.joinRequests = c.joinRequests.filter((r) => r.userId !== targetUid);
        }
        clan.members.push({
          userId: joinReq.userId,
          playerName: joinReq.playerName,
          role: 'member',
          joinedAt: new Date().toISOString(),
          contributedScore: 0,
          contributedXp: 0,
          matchesPlayed: 0,
          skinId: joinReq.skinId || 'classic',
        });
      }

      clan.updatedAt = new Date().toISOString();
      writeClans(clans);
      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars) });
    });

    // 11. Promote / demote member role (Leader or Owner only)
    app.post('/api/clans/:clanId/members/:targetUid/role', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const targetUid = sanitizeText(req.params.targetUid, 128);
      const nextRole = req.body?.role === 'manager' ? 'manager' : 'member';

      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (!requireLeaderOrOwner(clan, caller)) {
        res.status(403).json({ error: 'فقط رهبر اتحاد مجاز به تغییر نقش اعضا است.' });
        return;
      }
      const target = clan.members.find((m) => m.userId === targetUid);
      if (!target) {
        res.status(404).json({ error: 'عضو مورد نظر پیدا نشد.' });
        return;
      }
      if (target.role === 'leader') {
        res.status(400).json({ error: 'برای تغییر نقش رهبر از انتقال رهبری استفاده کنید.' });
        return;
      }
      target.role = nextRole;
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars) });
    });

    // 12. Kick member
    app.post('/api/clans/:clanId/members/:targetUid/kick', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const targetUid = sanitizeText(req.params.targetUid, 128);
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      const staff = requireStaff(clan, caller);
      if (!staff) {
        res.status(403).json({ error: 'شما مجوز اخراج اعضا را ندارید.' });
        return;
      }
      const target = clan.members.find((m) => m.userId === targetUid);
      if (!target) {
        res.status(404).json({ error: 'عضو پیدا نشد.' });
        return;
      }
      if (target.role === 'leader') {
        res.status(403).json({ error: 'امکان اخراج رهبر اتحاد وجود ندارد.' });
        return;
      }
      if (staff === 'manager' && target.role === 'manager') {
        res.status(403).json({ error: 'فقط رهبر اتحاد می‌تواند مدیران را اخراج کند.' });
        return;
      }

      clan.members = clan.members.filter((m) => m.userId !== targetUid);
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);
      kickUserSocketsFromClan(clan.id, targetUid, 'kicked');

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars) });
    });

    // 13. Ban member / offending user
    app.post('/api/clans/:clanId/members/:targetUid/ban', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const targetUid = sanitizeText(req.params.targetUid, 128);
      const reason = sanitizeText(req.body?.reason, 180, 'نقض قوانین اتحاد');
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      const staff = requireStaff(clan, caller);
      if (!staff) {
        res.status(403).json({ error: 'شما مجوز مسدودسازی کاربران را ندارید.' });
        return;
      }
      const target = clan.members.find((m) => m.userId === targetUid);
      if (target?.role === 'leader') {
        res.status(403).json({ error: 'امکان مسدود کردن رهبر اتحاد وجود ندارد.' });
        return;
      }
      if (staff === 'manager' && target?.role === 'manager') {
        res.status(403).json({ error: 'فقط رهبر اتحاد می‌تواند مدیران را مسدود کند.' });
        return;
      }

      const targetName =
        target?.playerName ||
        sanitizeText(req.body?.playerName, 24, 'کاربر');
      clan.members = clan.members.filter((m) => m.userId !== targetUid);
      clan.joinRequests = clan.joinRequests.filter((r) => r.userId !== targetUid);
      if (!clan.bannedUsers.some((b) => b.userId === targetUid)) {
        clan.bannedUsers.push({
          userId: targetUid,
          playerName: targetName,
          bannedBy: caller.uid,
          reason,
          bannedAt: new Date().toISOString(),
        });
      }
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);
      kickUserSocketsFromClan(clan.id, targetUid, 'banned');

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars) });
    });

    // 14. Unban user
    app.post('/api/clans/:clanId/members/:targetUid/unban', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const targetUid = sanitizeText(req.params.targetUid, 128);
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (!requireStaff(clan, caller)) {
        res.status(403).json({ error: 'شما مجوز رفع مسدودیت را ندارید.' });
        return;
      }
      clan.bannedUsers = clan.bannedUsers.filter((b) => b.userId !== targetUid);
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars) });
    });

    // 15. Transfer leadership
    app.post('/api/clans/:clanId/transfer-leadership', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const targetUid = sanitizeText(req.body?.targetUserId, 128);
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (!requireLeaderOrOwner(clan, caller)) {
        res.status(403).json({ error: 'فقط رهبر اتحاد می‌تواند رهبری را منتقل کند.' });
        return;
      }
      const newLeader = clan.members.find((m) => m.userId === targetUid);
      if (!newLeader) {
        res.status(404).json({ error: 'عضو مقصد پیدا نشد.' });
        return;
      }
      const oldLeader = clan.members.find((m) => m.userId === clan.leaderId);
      if (oldLeader) oldLeader.role = 'manager';
      newLeader.role = 'leader';
      clan.leaderId = newLeader.userId;
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);

      const ranks = computeRanksMap(clans);
      const wars = readWars();
      res.json({ clan: toDetail(clan, ranks.get(clan.id) || 1, caller, wars) });
    });

    // 16. Leave clan (leader alone deletes clan; leader with others must transfer first)
    app.post('/api/clans/:clanId/leave', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      let clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      const member = clan.members.find((m) => m.userId === caller.uid);
      if (!member) {
        res.status(400).json({ error: 'شما عضو این اتحاد نیستید.' });
        return;
      }

      if (clan.leaderId === caller.uid) {
        if (clan.members.length > 1) {
          res.status(409).json({
            error: 'قبل از خروج باید رهبری اتحاد را به عضو دیگری منتقل کنید.',
          });
          return;
        }
        clans = clans.filter((c) => c.id !== clanId);
        writeClans(clans);
        // Clean chats & reports for disbanded clan
        writeChats(readChats().filter((m) => m.clanId !== clanId));
        writeReports(readReports().filter((r) => r.clanId !== clanId));
        kickUserSocketsFromClan(clanId, caller.uid, 'disbanded');
        res.json({ ok: true, disbanded: true });
        return;
      }

      clan.members = clan.members.filter((m) => m.userId !== caller.uid);
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);
      kickUserSocketsFromClan(clanId, caller.uid, 'left');
      res.json({ ok: true, disbanded: false });
    });

    // 17. Server-validated match score contribution (idempotent by matchId!)
    app.post('/api/clans/contribute', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const matchId = sanitizeText(req.body?.matchId, 80);
      if (!matchId) {
        res.status(400).json({ error: 'شناسه مسابقه الزامی است.' });
        return;
      }

      finalizeExpiredWars();
      const clans = readClans();
      const found = findUserClan(clans, caller.uid);
      if (!found) {
        res.json({ ok: true, credited: false, reason: 'not_in_clan' });
        return;
      }
      const { clan, member } = found;
      const dedupKey = `${caller.uid}:${matchId}`;
      if (clan.processedMatchIds.includes(dedupKey)) {
        res.json({ ok: true, credited: false, reason: 'duplicate' });
        return;
      }

      const rawScore = Number(req.body?.score);
      const rawCorrect = Number(req.body?.correctCount);
      const rawTotal = Number(req.body?.totalQuestions);
      const won = req.body?.won === true;

      if (!Number.isFinite(rawTotal) || rawTotal <= 0) {
        res.status(400).json({ error: 'اطلاعات مسابقه نامعتبر است.' });
        return;
      }

      // Server-side hard caps so clients cannot spoof huge clan scores
      const cappedTotal = Math.min(50, Math.max(1, Math.floor(rawTotal)));
      const cappedCorrect = Math.min(
        cappedTotal,
        Math.max(0, Number.isFinite(rawCorrect) ? Math.floor(rawCorrect) : 0),
      );
      const cappedScore = Math.min(
        2500,
        Math.max(0, Number.isFinite(rawScore) ? Math.round(rawScore) : 0),
      );

      // Authoritative clan points formula: bounded match performance + accuracy + win bonus
      const contributionScore = Math.round(
        Math.min(250, cappedScore / 8 + cappedCorrect * 12 + (won ? 35 : 0)),
      );
      const contributionXp = Math.round(
        Math.min(180, cappedCorrect * 10 + cappedTotal * 4 + (won ? 30 : 0)),
      );

      clan.score += contributionScore;
      clan.xp += contributionXp;
      member.contributedScore += contributionScore;
      member.contributedXp += contributionXp;
      member.matchesPlayed += 1;
      if (typeof req.body?.playerName === 'string') {
        member.playerName = sanitizeText(req.body.playerName, 24, member.playerName);
      }
      member.isVerifiedOwner = caller.isOwner;

      clan.processedMatchIds.push(dedupKey);
      if (clan.processedMatchIds.length > MAX_MATCH_IDS_TRACKED) {
        clan.processedMatchIds = clan.processedMatchIds.slice(-MAX_MATCH_IDS_TRACKED);
      }
      clan.updatedAt = new Date().toISOString();
      writeClans(clans);

      // Update any active clan war involving this clan
      const wars = readWars();
      let warUpdated = false;
      for (const w of wars) {
        if (w.status !== 'active') continue;
        if (w.challengerClanId === clan.id) {
          w.challengerScore += contributionScore;
          w.challengerMatches += 1;
          warUpdated = true;
        } else if (w.opponentClanId === clan.id) {
          w.opponentScore += contributionScore;
          w.opponentMatches += 1;
          warUpdated = true;
        }
      }
      if (warUpdated) writeWars(wars);

      res.json({
        ok: true,
        credited: true,
        contributionScore,
        contributionXp,
        clanScore: clan.score,
        clanXp: clan.xp,
        clanLevel: computeClanLevel(clan.xp),
        clanLeague: computeClanLeague(clan.score),
      });
    });

    // 18. Clan Chat history (member or owner only)
    app.get('/api/clans/:clanId/chat', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      const isMember = clan.members.some((m) => m.userId === caller.uid);
      if (!isMember && !caller.isOwner) {
        res.status(403).json({ error: 'فقط اعضای اتحاد به چت دسترسی دارند.' });
        return;
      }
      const messages = readChats()
        .filter((m) => m.clanId === clanId)
        .slice(-100);
      res.json({ messages });
    });

    // 19. Post chat message via REST (also broadcasts over WebSocket!)
    app.post('/api/clans/:clanId/chat', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      const member = clan.members.find((m) => m.userId === caller.uid);
      if (!member) {
        res.status(403).json({ error: 'فقط اعضای اتحاد مجاز به ارسال پیام هستند.' });
        return;
      }
      if (isBannedFromClan(clan, caller.uid)) {
        res.status(403).json({ error: 'شما از این اتحاد مسدود شده‌اید.' });
        return;
      }

      const result = appendAndBroadcastMessage(
        clan,
        {
          uid: caller.uid,
          playerName: member.playerName,
          role: member.role,
          isOwner: caller.isOwner,
          isVip: Boolean(member.isVip || caller.isOwner),
        },
        req.body?.text,
      );
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.status(201).json({ message: result.message });
    });

    // 20. Report a chat message (member only)
    app.post('/api/clans/:clanId/chat/report', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const messageId = sanitizeText(req.body?.messageId, 80);
      const reason = sanitizeText(req.body?.reason, 220, 'محتوای نامناسب');

      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      const reporter = clan.members.find((m) => m.userId === caller.uid);
      if (!reporter) {
        res.status(403).json({ error: 'فقط اعضای اتحاد مجاز به گزارش پیام هستند.' });
        return;
      }

      const chats = readChats();
      const targetMsg = chats.find((m) => m.clanId === clanId && m.id === messageId);
      if (!targetMsg) {
        res.status(404).json({ error: 'پیام مورد نظر پیدا نشد.' });
        return;
      }

      const reports = readReports();
      if (
        reports.some(
          (r) =>
            r.clanId === clanId &&
            r.messageId === messageId &&
            r.reporterUserId === caller.uid &&
            r.status === 'open',
        )
      ) {
        res.json({ ok: true, duplicate: true });
        return;
      }

      const report: ClanChatReport = {
        id: `crep-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
        clanId,
        messageId,
        messageText: targetMsg.text.slice(0, 300),
        targetUserId: targetMsg.userId,
        targetPlayerName: targetMsg.playerName,
        reporterUserId: caller.uid,
        reporterPlayerName: reporter.playerName,
        reason,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      const others = reports.filter((r) => r.clanId !== clanId);
      const clanReports = reports.filter((r) => r.clanId === clanId);
      clanReports.push(report);
      writeReports([...others, ...clanReports.slice(-MAX_REPORTS_PER_CLAN)]);
      res.status(201).json({ ok: true, report });
    });

    // 21. List reported chat messages (Leader / Manager / Owner)
    app.get('/api/clans/:clanId/reports', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (!requireStaff(clan, caller)) {
        res.status(403).json({ error: 'فقط مدیران اتحاد مجاز به مشاهده گزارش‌ها هستند.' });
        return;
      }
      const reports = readReports()
        .filter((r) => r.clanId === clanId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      res.json({ reports });
    });

    // 22. Resolve report (delete message or dismiss)
    app.post('/api/clans/:clanId/reports/:reportId/resolve', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const reportId = sanitizeText(req.params.reportId, 80);
      const action = req.body?.action === 'delete_message' ? 'delete_message' : 'dismiss';

      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        res.status(404).json({ error: 'اتحاد پیدا نشد.' });
        return;
      }
      if (!requireStaff(clan, caller)) {
        res.status(403).json({ error: 'فقط مدیران اتحاد مجاز به بررسی گزارش‌ها هستند.' });
        return;
      }
      const reports = readReports();
      const report = reports.find((r) => r.clanId === clanId && r.id === reportId);
      if (!report) {
        res.status(404).json({ error: 'گزارش پیدا نشد.' });
        return;
      }

      if (action === 'delete_message') {
        const chats = readChats();
        const msg = chats.find((m) => m.clanId === clanId && m.id === report.messageId);
        if (msg) {
          msg.deleted = true;
          msg.text = '';
          msg.deletedAt = new Date().toISOString();
          writeChats(chats);
          broadcastToClan(clanId, { type: 'clan:message_deleted', messageId: msg.id });
        }
        report.status = 'resolved_deleted';
      } else {
        report.status = 'resolved_dismissed';
      }
      report.resolvedAt = new Date().toISOString();
      report.resolvedBy = caller.uid;
      writeReports(reports);
      res.json({ ok: true, report });
    });

    // 23. Create Clan War challenge (Leader / Manager / Owner)
    app.post('/api/clans/:clanId/wars', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const clanId = sanitizeText(req.params.clanId, 64);
      const opponentClanId = sanitizeText(req.body?.opponentClanId, 64);
      const rawDuration = Number(req.body?.durationHours);
      const durationHours = [1, 6, 12, 24, 48].includes(rawDuration) ? rawDuration : 24;

      if (!opponentClanId || opponentClanId === clanId) {
        res.status(400).json({ error: 'اتحاد حریف معتبر نیست.' });
        return;
      }
      finalizeExpiredWars();
      const clans = readClans();
      const challenger = clans.find((c) => c.id === clanId);
      const opponent = clans.find((c) => c.id === opponentClanId);
      if (!challenger || !opponent) {
        res.status(404).json({ error: 'اتحاد مورد نظر پیدا نشد.' });
        return;
      }
      if (!requireStaff(challenger, caller)) {
        res.status(403).json({ error: 'فقط رهبر یا مدیر اتحاد می‌تواند چالش مسابقه ارسال کند.' });
        return;
      }

      const wars = readWars();
      const busy = wars.some(
        (w) =>
          (w.status === 'active' || w.status === 'pending') &&
          (w.challengerClanId === challenger.id ||
            w.opponentClanId === challenger.id ||
            w.challengerClanId === opponent.id ||
            w.opponentClanId === opponent.id),
      );
      if (busy) {
        res.status(409).json({ error: 'یکی از دو اتحاد هم‌اکنون درگیر یک مسابقه یا چالش است.' });
        return;
      }

      const newWar: ClanWar = {
        id: `cwar-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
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
        durationHours,
        winnerClanId: null,
        createdBy: caller.uid,
        createdAt: new Date().toISOString(),
        startedAt: null,
        endsAt: null,
        finishedAt: null,
      };
      wars.push(newWar);
      writeWars(wars);
      res.status(201).json({ war: newWar });
    });

    // 24. Accept Clan War challenge (Challenged clan Leader / Manager / Owner)
    app.post('/api/clans/wars/:warId/accept', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const warId = sanitizeText(req.params.warId, 80);
      const wars = readWars();
      const war = wars.find((w) => w.id === warId);
      if (!war) {
        res.status(404).json({ error: 'مسابقه پیدا نشد.' });
        return;
      }
      if (war.status !== 'pending') {
        res.status(409).json({ error: 'این چالش دیگر در انتظار تأیید نیست.' });
        return;
      }
      const clans = readClans();
      const opponent = clans.find((c) => c.id === war.opponentClanId);
      if (!opponent || !requireStaff(opponent, caller)) {
        res.status(403).json({ error: 'فقط مدیران اتحاد دعوت‌شده مجاز به قبول چالش هستند.' });
        return;
      }
      const now = Date.now();
      war.status = 'active';
      war.startedAt = new Date(now).toISOString();
      war.endsAt = new Date(now + war.durationHours * 3600 * 1000).toISOString();
      writeWars(wars);
      res.json({ war });
    });
  }

  async function handleWsMessage(ws: WebSocket, msg: Record<string, unknown>): Promise<boolean> {
    const type = String(msg.type || '');
    if (!type.startsWith('clan:')) return false;

    if (type === 'clan:join') {
      const clanId = sanitizeText(msg.clanId, 64);
      const idToken = typeof msg.idToken === 'string' ? msg.idToken.trim() : '';
      if (!clanId || !idToken) {
        sendWsJson(ws, { type: 'clan:error', error: 'احراز هویت چت اتحاد نامعتبر است.' });
        return true;
      }
      const caller = await verifyIdToken(idToken);
      if (!caller) {
        sendWsJson(ws, { type: 'clan:error', error: 'نشست کاربری نامعتبر است.' });
        return true;
      }
      const clans = readClans();
      const clan = clans.find((c) => c.id === clanId);
      if (!clan) {
        sendWsJson(ws, { type: 'clan:error', error: 'اتحاد پیدا نشد.' });
        return true;
      }
      const member = clan.members.find((m) => m.userId === caller.uid);
      if (!member) {
        sendWsJson(ws, { type: 'clan:error', error: 'شما عضو این اتحاد نیستید.' });
        return true;
      }
      if (isBannedFromClan(clan, caller.uid)) {
        sendWsJson(ws, { type: 'clan:error', error: 'شما از این اتحاد مسدود شده‌اید.' });
        return true;
      }

      // Remove previous clan room binding on this socket if any
      handleWsClose(ws);

      const session: ClanWsMemberSocket = {
        ws,
        clanId: clan.id,
        userId: caller.uid,
        playerName: member.playerName,
        isOwner: caller.isOwner,
      };
      let room = clanSockets.get(clan.id);
      if (!room) {
        room = new Set();
        clanSockets.set(clan.id, room);
      }
      room.add(session);
      wsToSession.set(ws, session);
      sendWsJson(ws, { type: 'clan:joined', clanId: clan.id, onlineCount: room.size });
      return true;
    }

    if (type === 'clan:chat') {
      const session = wsToSession.get(ws);
      if (!session) {
        sendWsJson(ws, { type: 'clan:error', error: 'ابتدا به اتاق چت اتحاد متصل شوید.' });
        return true;
      }
      const clans = readClans();
      const clan = clans.find((c) => c.id === session.clanId);
      if (!clan) return true;
      const member = clan.members.find((m) => m.userId === session.userId);
      if (!member || isBannedFromClan(clan, session.userId)) {
        handleWsClose(ws);
        sendWsJson(ws, { type: 'clan:kicked', clanId: clan.id, reason: 'access_revoked' });
        return true;
      }
      const result = appendAndBroadcastMessage(
        clan,
        {
          uid: session.userId,
          playerName: member.playerName,
          role: member.role,
          isOwner: session.isOwner,
          isVip: Boolean(member.isVip || session.isOwner),
        },
        msg.text,
      );
      if (!result.ok) {
        sendWsJson(ws, { type: 'clan:error', error: result.error });
      }
      return true;
    }

    if (type === 'clan:leave') {
      handleWsClose(ws);
      return true;
    }

    return true;
  }

  function handleWsClose(ws: WebSocket) {
    const session = wsToSession.get(ws);
    if (!session) return;
    const room = clanSockets.get(session.clanId);
    if (room) {
      room.delete(session);
      if (room.size === 0) clanSockets.delete(session.clanId);
    }
    wsToSession.delete(ws);
  }

  return { registerRoutes, handleWsMessage, handleWsClose };
}
