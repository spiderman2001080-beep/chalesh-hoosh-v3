import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import type { WebSocket } from 'ws';
import type {
  ActiveEventInfo,
  AppLanguage,
  AppNotification,
  BannedAccountRecord,
  CategoryId,
  Difficulty,
  FriendEntry,
  Question,
  QuestionReportItem,
  UserQuestionSubmission,
} from '../src/types/game.ts';

export interface PlatformCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isOwner: boolean;
}

export interface PlatformDeps {
  dataDir: string;
  verifyBearerUser: (req: Request) => Promise<PlatformCaller | null>;
  allStaticQuestions: Question[];
}

const VALID_CATEGORIES = new Set<CategoryId>([
  'general',
  'science',
  'geography',
  'history',
  'movies',
  'games',
  'riddles',
  'sports',
]);

const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'medium', 'hard']);
const VALID_LANGS = new Set<AppLanguage>([
  'fa', 'en', 'ar', 'tr', 'fr', 'de', 'es', 'ru', 'zh', 'ja', 'ko', 'hi',
]);

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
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

interface StoredFriendEdge {
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  status: 'pending' | 'accepted';
  createdAt: string;
  updatedAt: string;
}

interface StoredNotification extends AppNotification {
  userId: string;
}

interface StoredSeasonEntry {
  userId: string;
  playerName: string;
  countryCode: string;
  seasonKey: string;
  score: number;
  matches: number;
  updatedAt: string;
}

interface StoredValidatedMatch {
  key: string;
  ts: number;
}

interface QueuePlayer {
  ws: WebSocket;
  playerId: string;
  playerName: string;
  skinId: string;
  outfitId: string;
  difficulty: Difficulty;
  queuedAt: number;
}

interface GroupRoomPlayer {
  id: string;
  name: string;
  score: number;
  correctCount: number;
  answers: Record<number, { optionIndex: number; isCorrect: boolean; gained: number }>;
  ws: WebSocket;
  connected: boolean;
}

interface GroupRoom {
  code: string;
  hostId: string;
  status: 'waiting' | 'playing' | 'finished';
  difficulty: Difficulty;
  questions: Question[];
  currentIndex: number;
  questionStartedAt: number;
  players: GroupRoomPlayer[];
  timer: NodeJS.Timeout | null;
}

const GROUP_QUESTION_MS = 15_000;
const MAX_GROUP_PLAYERS = 8;

function getCurrentSeasonKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function getCurrentWeekEvent(): ActiveEventInfo {
  const now = new Date();
  const end = new Date(now.getTime());
  const daysToSunday = (7 - now.getUTCDay()) % 7 || 7;
  end.setUTCDate(now.getUTCDate() + daysToSunday);
  end.setUTCHours(23, 59, 59, 0);

  const weekNum = Math.floor(now.getTime() / (7 * 24 * 3600 * 1000));
  const themes: { cat: CategoryId; fa: string; en: string; descFa: string; descEn: string }[] = [
    {
      cat: 'science',
      fa: 'جشنواره هفته علم و فضا',
      en: 'Science & Space Week',
      descFa: 'در مسابقات علمی این هفته امتیاز ۱.۵ برابر بگیر!',
      descEn: 'Earn 1.5x bonus score on science matches this week!',
    },
    {
      cat: 'geography',
      fa: 'چالش جهانگردی و پرچم‌ها',
      en: 'World Flags & Geography Event',
      descFa: 'پرچم‌ها و پایتخت‌ها را بشناس و جایزه فصلی بگیر.',
      descEn: 'Identify flags & capitals for seasonal rewards.',
    },
    {
      cat: 'history',
      fa: 'مناسبت تمدن‌های کهن',
      en: 'Ancient Civilizations Event',
      descFa: 'سفر در تاریخ جهان با امتیاز ویژه.',
      descEn: 'Journey through world history for bonus points.',
    },
    {
      cat: 'riddles',
      fa: 'المپیاد هوش و معما',
      en: 'Logic & Riddles Olympiad',
      descFa: 'ذهنت را با معماهای سخت بسنج!',
      descEn: 'Test your brain with sharp riddles!',
    },
  ];
  const pick = themes[weekNum % themes.length];
  return {
    id: `event-w-${weekNum}`,
    titleFa: pick.fa,
    titleEn: pick.en,
    descriptionFa: pick.descFa,
    descriptionEn: pick.descEn,
    category: pick.cat,
    difficulty: 'medium',
    bonusMultiplier: 1.5,
    seasonName: getCurrentSeasonKey(),
    endsAt: end.toISOString(),
  };
}

export function createPlatformSystem(deps: PlatformDeps) {
  const { dataDir, verifyBearerUser, allStaticQuestions } = deps;
  const SUBMISSIONS_FILE = path.join(dataDir, 'question_submissions.json');
  const REPORTS_FILE = path.join(dataDir, 'question_reports.json');
  const BANS_FILE = path.join(dataDir, 'banned_users.json');
  const FRIENDS_FILE = path.join(dataDir, 'friends.json');
  const NOTIFS_FILE = path.join(dataDir, 'notifications.json');
  const SEASON_FILE = path.join(dataDir, 'season_scores.json');
  const VALIDATED_MATCHES_FILE = path.join(dataDir, 'validated_matches.json');

  const matchmakingQueue: QueuePlayer[] = [];
  const groupRooms = new Map<string, GroupRoom>();

  function isUserBanned(uid: string): BannedAccountRecord | null {
    const bans = readJsonArray<BannedAccountRecord>(BANS_FILE);
    return bans.find((b) => b.userId === uid) || null;
  }

  function pushNotification(
    userId: string,
    type: AppNotification['type'],
    title: string,
    message: string,
    roomCode?: string,
  ) {
    const all = readJsonArray<StoredNotification>(NOTIFS_FILE);
    all.push({
      id: `ntf-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      userId,
      type,
      title: title.slice(0, 80),
      message: message.slice(0, 260),
      ...(roomCode ? { roomCode } : {}),
      read: false,
      createdAt: new Date().toISOString(),
    });
    atomicWriteJson(NOTIFS_FILE, all.slice(-600));
  }

  function pickQuestions(diff: Difficulty, count = 7): Question[] {
    const pool = allStaticQuestions.filter((q) => !q.visual && !q.audio && q.difficulty === diff);
    const source = pool.length >= count ? pool : allStaticQuestions.filter((q) => !q.visual && !q.audio);
    const copy = [...source];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count);
  }

  function serializeGroupRoom(room: GroupRoom) {
    const q = room.questions[room.currentIndex];
    const allAnswered =
      room.players.length > 0 &&
      room.players.every((p) => !p.connected || p.answers[room.currentIndex] !== undefined);
    const elapsed = Date.now() - room.questionStartedAt;
    const reveal = room.status === 'playing' && (allAnswered || elapsed >= GROUP_QUESTION_MS);
    return {
      code: room.code,
      hostId: room.hostId,
      status: room.status,
      difficulty: room.difficulty,
      totalQuestions: room.questions.length,
      currentIndex: room.currentIndex,
      questionStartedAt: room.questionStartedAt,
      questionDurationMs: GROUP_QUESTION_MS,
      reveal,
      question:
        room.status === 'playing' && q
          ? {
              id: q.id,
              question: q.question,
              options: q.options,
              correctIndex: reveal ? q.correctIndex : null,
              explanation: reveal ? q.explanation : null,
            }
          : null,
      players: [...room.players]
        .sort((a, b) => b.score - a.score)
        .map((p) => ({
          id: p.id,
          name: p.name,
          score: p.score,
          correctCount: p.correctCount,
          connected: p.connected,
          hasAnsweredCurrent: p.answers[room.currentIndex] !== undefined,
        })),
    };
  }

  function broadcastGroupRoom(room: GroupRoom, eventType = 'group:state') {
    const payload = JSON.stringify({ type: eventType, room: serializeGroupRoom(room) });
    for (const p of room.players) {
      if (p.ws.readyState === 1) {
        try {
          p.ws.send(payload);
        } catch {
          // ignore
        }
      }
    }
  }

  function advanceGroupRoom(room: GroupRoom) {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
    if (room.currentIndex + 1 >= room.questions.length) {
      room.status = 'finished';
      broadcastGroupRoom(room, 'group:finished');
      return;
    }
    room.currentIndex += 1;
    room.questionStartedAt = Date.now();
    broadcastGroupRoom(room, 'group:state');
    room.timer = setTimeout(() => {
      broadcastGroupRoom(room, 'group:state');
      room.timer = setTimeout(() => advanceGroupRoom(room), 2000);
    }, GROUP_QUESTION_MS);
  }

  function registerRoutes(app: Express) {
    // 1. Approved user-submitted questions (public read)
    app.get('/api/questions/approved', (_req: Request, res: Response) => {
      const subs = readJsonArray<UserQuestionSubmission>(SUBMISSIONS_FILE).filter(
        (s) => s.status === 'approved',
      );
      const questions: Question[] = subs.map((s) => ({
        id: `usr-${s.id}`,
        category: s.category,
        difficulty: s.difficulty,
        question: s.question,
        options: s.options,
        correctIndex: s.correctIndex,
        explanation: s.explanation,
        ...(s.hint ? { hint: s.hint } : {}),
      }));
      res.json({ questions, count: questions.length });
    });

    // 2. Submit a new community question (signed-in, not banned)
    app.post('/api/questions/submit', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'برای ارسال سؤال وارد حساب شوید.' });
        return;
      }
      if (isUserBanned(caller.uid)) {
        res.status(403).json({ error: 'حساب شما مسدود شده است.' });
        return;
      }
      const category = VALID_CATEGORIES.has(req.body?.category)
        ? (req.body.category as CategoryId)
        : 'general';
      const difficulty = VALID_DIFFICULTIES.has(req.body?.difficulty)
        ? (req.body.difficulty as Difficulty)
        : 'medium';
      const language = VALID_LANGS.has(req.body?.language)
        ? (req.body.language as AppLanguage)
        : 'fa';
      const question = sanitizeText(req.body?.question, 260);
      const explanation = sanitizeText(req.body?.explanation, 320);
      const hint = sanitizeText(req.body?.hint, 160);
      const rawOpts = Array.isArray(req.body?.options) ? req.body.options : [];
      if (question.length < 8 || rawOpts.length !== 4) {
        res.status(400).json({ error: 'متن سؤال و ۴ گزینه معتبر الزامی است.' });
        return;
      }
      const options = rawOpts.map((o: unknown) => sanitizeText(o, 120)) as [
        string,
        string,
        string,
        string,
      ];
      if (options.some((o) => !o) || new Set(options.map((o) => o.toLowerCase())).size < 4) {
        res.status(400).json({ error: 'همه ۴ گزینه باید غیرتکراری و پر باشند.' });
        return;
      }
      const correctIndex = Number(req.body?.correctIndex);
      if (![0, 1, 2, 3].includes(correctIndex)) {
        res.status(400).json({ error: 'گزینه صحیح نامعتبر است.' });
        return;
      }

      const subs = readJsonArray<UserQuestionSubmission>(SUBMISSIONS_FILE);
      const entry: UserQuestionSubmission = {
        id: `qsub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        authorUid: caller.uid,
        authorName: sanitizeText(req.body?.authorName, 24, caller.name || 'بازیکن'),
        category,
        difficulty,
        language,
        question,
        options,
        correctIndex: correctIndex as 0 | 1 | 2 | 3,
        explanation: explanation || 'ثبت‌شده توسط کاربران و تأییدشده توسط مدیریت.',
        ...(hint ? { hint } : {}),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      subs.push(entry);
      atomicWriteJson(SUBMISSIONS_FILE, subs.slice(-500));
      res.status(201).json({ ok: true, submission: entry });
    });

    // 3. Report a bad/ambiguous question
    app.post('/api/questions/report', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'برای گزارش سؤال وارد حساب شوید.' });
        return;
      }
      if (isUserBanned(caller.uid)) {
        res.status(403).json({ error: 'حساب شما مسدود شده است.' });
        return;
      }
      const questionId = sanitizeText(req.body?.questionId, 80);
      const questionText = sanitizeText(req.body?.questionText, 240);
      const reason = sanitizeText(req.body?.reason, 260, 'ایراد در سؤال یا پاسخ');
      if (!questionId) {
        res.status(400).json({ error: 'شناسه سؤال الزامی است.' });
        return;
      }
      const reports = readJsonArray<QuestionReportItem>(REPORTS_FILE);
      const report: QuestionReportItem = {
        id: `qrep-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        questionId,
        questionText,
        reporterUid: caller.uid,
        reporterName: sanitizeText(req.body?.reporterName, 24, caller.name || 'بازیکن'),
        reason,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      reports.push(report);
      atomicWriteJson(REPORTS_FILE, reports.slice(-400));
      res.status(201).json({ ok: true, report });
    });

    // 4. Owner Moderation: question submissions & reports & user bans
    app.get('/api/owner/questions/submissions', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller || !caller.isOwner) {
        res.status(403).json({ error: 'فقط مالک بازی مجاز است.' });
        return;
      }
      const subs = readJsonArray<UserQuestionSubmission>(SUBMISSIONS_FILE).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
      res.json({ submissions: subs });
    });

    app.post('/api/owner/questions/submissions/:id/review', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller || !caller.isOwner) {
        res.status(403).json({ error: 'فقط مالک بازی مجاز است.' });
        return;
      }
      const id = sanitizeText(req.params.id, 80);
      const decision = req.body?.decision === 'approve' ? 'approved' : 'rejected';
      const note = sanitizeText(req.body?.note, 220);
      const subs = readJsonArray<UserQuestionSubmission>(SUBMISSIONS_FILE);
      const target = subs.find((s) => s.id === id);
      if (!target) {
        res.status(404).json({ error: 'سؤال پیدا نشد.' });
        return;
      }
      target.status = decision;
      target.moderatorNote = note;
      target.reviewedAt = new Date().toISOString();
      atomicWriteJson(SUBMISSIONS_FILE, subs);
      pushNotification(
        target.authorUid,
        'moderation',
        decision === 'approved' ? 'سؤال تو تأیید شد!' : 'نتیجه بررسی سؤال ارسالی',
        decision === 'approved'
          ? `سؤال «${target.question.slice(0, 60)}» تأیید و به بازی اضافه شد!`
          : `سؤال ارسالی رد شد.${note ? ` دلیل: ${note}` : ''}`,
      );
      res.json({ ok: true, submission: target });
    });

    app.get('/api/owner/questions/reports', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller || !caller.isOwner) {
        res.status(403).json({ error: 'فقط مالک بازی مجاز است.' });
        return;
      }
      const reports = readJsonArray<QuestionReportItem>(REPORTS_FILE).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
      res.json({ reports });
    });

    app.post('/api/owner/questions/reports/:id/resolve', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller || !caller.isOwner) {
        res.status(403).json({ error: 'فقط مالک بازی مجاز است.' });
        return;
      }
      const id = sanitizeText(req.params.id, 80);
      const status = req.body?.action === 'resolve' ? 'resolved' : 'dismissed';
      const reports = readJsonArray<QuestionReportItem>(REPORTS_FILE);
      const rep = reports.find((r) => r.id === id);
      if (!rep) {
        res.status(404).json({ error: 'گزارش پیدا نشد.' });
        return;
      }
      rep.status = status;
      rep.moderatorNote = sanitizeText(req.body?.note, 200);
      rep.resolvedAt = new Date().toISOString();
      atomicWriteJson(REPORTS_FILE, reports);
      res.json({ ok: true, report: rep });
    });

    app.get('/api/owner/bans', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller || !caller.isOwner) {
        res.status(403).json({ error: 'فقط مالک بازی مجاز است.' });
        return;
      }
      res.json({ bans: readJsonArray<BannedAccountRecord>(BANS_FILE) });
    });

    app.post('/api/owner/bans', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller || !caller.isOwner) {
        res.status(403).json({ error: 'فقط مالک بازی مجاز است.' });
        return;
      }
      const userId = sanitizeText(req.body?.userId, 128);
      if (!userId || userId === caller.uid) {
        res.status(400).json({ error: 'شناسه کاربر نامعتبر است.' });
        return;
      }
      const bans = readJsonArray<BannedAccountRecord>(BANS_FILE).filter((b) => b.userId !== userId);
      const rec: BannedAccountRecord = {
        userId,
        playerName: sanitizeText(req.body?.playerName, 24, 'کاربر'),
        reason: sanitizeText(req.body?.reason, 200, 'نقض قوانین بازی'),
        bannedBy: caller.uid,
        bannedAt: new Date().toISOString(),
      };
      bans.push(rec);
      atomicWriteJson(BANS_FILE, bans);
      res.status(201).json({ ok: true, ban: rec });
    });

    app.delete('/api/owner/bans/:userId', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller || !caller.isOwner) {
        res.status(403).json({ error: 'فقط مالک بازی مجاز است.' });
        return;
      }
      const userId = sanitizeText(req.params.userId, 128);
      const bans = readJsonArray<BannedAccountRecord>(BANS_FILE).filter((b) => b.userId !== userId);
      atomicWriteJson(BANS_FILE, bans);
      res.json({ ok: true });
    });

    // 5. Server-side anti-cheat match validation & seasonal standings update
    app.post('/api/matches/validate', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      if (isUserBanned(caller.uid)) {
        res.status(403).json({ error: 'حساب شما مسدود شده است.' });
        return;
      }
      const matchId = sanitizeText(req.body?.matchId, 80);
      if (!matchId) {
        res.status(400).json({ error: 'شناسه مسابقه الزامی است.' });
        return;
      }
      const validated = readJsonArray<StoredValidatedMatch>(VALIDATED_MATCHES_FILE);
      const key = `${caller.uid}:${matchId}`;
      if (validated.some((v) => v.key === key)) {
        res.json({ ok: true, accepted: false, reason: 'duplicate' });
        return;
      }

      const rawScore = Number(req.body?.score);
      const rawCorrect = Number(req.body?.correctCount);
      const rawTotal = Number(req.body?.totalQuestions);
      if (!Number.isFinite(rawTotal) || rawTotal <= 0) {
        res.status(400).json({ error: 'داده مسابقه نامعتبر است.' });
        return;
      }
      const cappedTotal = Math.min(50, Math.max(1, Math.floor(rawTotal)));
      const cappedCorrect = Math.min(cappedTotal, Math.max(0, Math.floor(rawCorrect || 0)));
      const maxTheoreticalScore = cappedCorrect * 300 + 200;
      const verifiedScore = Math.min(maxTheoreticalScore, 2500, Math.max(0, Math.round(rawScore || 0)));

      validated.push({ key, ts: Date.now() });
      atomicWriteJson(VALIDATED_MATCHES_FILE, validated.slice(-1000));

      const seasonKey = getCurrentSeasonKey();
      const countryCode = sanitizeText(req.body?.countryCode, 10, 'IR').toUpperCase();
      const playerName = sanitizeText(req.body?.playerName, 24, caller.name || 'بازیکن');
      const seasons = readJsonArray<StoredSeasonEntry>(SEASON_FILE);
      let entry = seasons.find((s) => s.userId === caller.uid && s.seasonKey === seasonKey);
      if (!entry) {
        entry = {
          userId: caller.uid,
          playerName,
          countryCode,
          seasonKey,
          score: 0,
          matches: 0,
          updatedAt: new Date().toISOString(),
        };
        seasons.push(entry);
      }
      entry.score += verifiedScore;
      entry.matches += 1;
      entry.playerName = playerName;
      entry.countryCode = countryCode;
      entry.updatedAt = new Date().toISOString();
      atomicWriteJson(SEASON_FILE, seasons.slice(-1000));

      res.json({ ok: true, accepted: true, verifiedScore, seasonScore: entry.score, seasonKey });
    });

    // 6. Competitions, Active Event, and Seasonal Rankings
    app.get('/api/competitions', (req: Request, res: Response) => {
      const seasonKey = getCurrentSeasonKey();
      const country = sanitizeText(req.query.country, 10, '').toUpperCase();
      let entries = readJsonArray<StoredSeasonEntry>(SEASON_FILE).filter(
        (s) => s.seasonKey === seasonKey,
      );
      if (country && country !== 'ALL') {
        entries = entries.filter((s) => s.countryCode === country);
      }
      entries.sort((a, b) => b.score - a.score);
      res.json({
        event: getCurrentWeekEvent(),
        seasonKey,
        seasonRankings: entries.slice(0, 50).map((e, i) => ({ ...e, rank: i + 1 })),
        seasonPrizes: [
          { rank: 1, titleFa: 'قهرمان فصل', coins: 2000, badge: 'season_gold' },
          { rank: 2, titleFa: 'نایب‌قهرمان', coins: 1200, badge: 'season_silver' },
          { rank: 3, titleFa: 'نفر سوم', coins: 700, badge: 'season_bronze' },
        ],
      });
    });

    // 7. Friends System (real persisted edges)
    app.get('/api/friends', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'برای مشاهده دوستان وارد حساب شوید.' });
        return;
      }
      const edges = readJsonArray<StoredFriendEdge>(FRIENDS_FILE);
      const seasons = readJsonArray<StoredSeasonEntry>(SEASON_FILE);
      const currentSeason = getCurrentSeasonKey();

      const friends: FriendEntry[] = [];
      for (const e of edges) {
        if (e.fromUid !== caller.uid && e.toUid !== caller.uid) continue;
        const otherUid = e.fromUid === caller.uid ? e.toUid : e.fromUid;
        const otherName = e.fromUid === caller.uid ? e.toName : e.fromName;
        const stat = seasons.find((s) => s.userId === otherUid && s.seasonKey === currentSeason);
        friends.push({
          userId: otherUid,
          playerName: otherName,
          countryCode: stat?.countryCode || 'IR',
          score: stat?.score || 0,
          level: Math.max(1, Math.floor(Math.sqrt((stat?.score || 0) / 300)) + 1),
          status:
            e.status === 'accepted'
              ? 'accepted'
              : e.fromUid === caller.uid
                ? 'pending_outgoing'
                : 'pending_incoming',
          updatedAt: e.updatedAt,
        });
      }
      res.json({ friends });
    });

    app.post('/api/friends/request', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const targetUid = sanitizeText(req.body?.targetUid, 128);
      if (!targetUid || targetUid === caller.uid) {
        res.status(400).json({ error: 'شناسه دوست نامعتبر است.' });
        return;
      }
      const fromName = sanitizeText(req.body?.playerName, 24, caller.name || 'بازیکن');
      const toName = sanitizeText(req.body?.targetName, 24, 'بازیکن');
      const edges = readJsonArray<StoredFriendEdge>(FRIENDS_FILE);
      const existing = edges.find(
        (e) =>
          (e.fromUid === caller.uid && e.toUid === targetUid) ||
          (e.fromUid === targetUid && e.toUid === caller.uid),
      );
      if (existing) {
        res.json({ ok: true, status: existing.status });
        return;
      }
      const now = new Date().toISOString();
      edges.push({
        fromUid: caller.uid,
        fromName,
        toUid: targetUid,
        toName,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      });
      atomicWriteJson(FRIENDS_FILE, edges.slice(-1000));
      pushNotification(
        targetUid,
        'friend_request',
        'درخواست دوستی جدید',
        `${fromName} برای تو درخواست دوستی ارسال کرد.`,
      );
      res.status(201).json({ ok: true, status: 'pending' });
    });

    app.post('/api/friends/:targetUid/respond', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const targetUid = sanitizeText(req.params.targetUid, 128);
      const accept = req.body?.accept === true;
      let edges = readJsonArray<StoredFriendEdge>(FRIENDS_FILE);
      const edge = edges.find((e) => e.fromUid === targetUid && e.toUid === caller.uid);
      if (!edge) {
        res.status(404).json({ error: 'درخواست دوستی پیدا نشد.' });
        return;
      }
      if (accept) {
        edge.status = 'accepted';
        edge.toName = sanitizeText(req.body?.playerName, 24, edge.toName);
        edge.updatedAt = new Date().toISOString();
      } else {
        edges = edges.filter((e) => e !== edge);
      }
      atomicWriteJson(FRIENDS_FILE, edges);
      res.json({ ok: true });
    });

    app.delete('/api/friends/:targetUid', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const targetUid = sanitizeText(req.params.targetUid, 128);
      const edges = readJsonArray<StoredFriendEdge>(FRIENDS_FILE).filter(
        (e) =>
          !(
            (e.fromUid === caller.uid && e.toUid === targetUid) ||
            (e.fromUid === targetUid && e.toUid === caller.uid)
          ),
      );
      atomicWriteJson(FRIENDS_FILE, edges);
      res.json({ ok: true });
    });

    // 8. Notifications Inbox & Match Invites
    app.get('/api/notifications', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const list = readJsonArray<StoredNotification>(NOTIFS_FILE)
        .filter((n) => n.userId === caller.uid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 50);
      res.json({ notifications: list, unreadCount: list.filter((n) => !n.read).length });
    });

    app.post('/api/notifications/:id/read', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const id = sanitizeText(req.params.id, 80);
      const list = readJsonArray<StoredNotification>(NOTIFS_FILE);
      for (const n of list) {
        if (n.userId === caller.uid && (id === 'all' || n.id === id)) {
          n.read = true;
        }
      }
      atomicWriteJson(NOTIFS_FILE, list);
      res.json({ ok: true });
    });

    app.post('/api/notifications/match-invite', async (req: Request, res: Response) => {
      const caller = await verifyBearerUser(req);
      if (!caller) {
        res.status(401).json({ error: 'احراز هویت الزامی است.' });
        return;
      }
      const targetUid = sanitizeText(req.body?.targetUid, 128);
      const roomCode = sanitizeText(req.body?.roomCode, 12);
      const senderName = sanitizeText(req.body?.playerName, 24, caller.name || 'بازیکن');
      if (!targetUid || !roomCode) {
        res.status(400).json({ error: 'اطلاعات دعوت ناقص است.' });
        return;
      }
      pushNotification(
        targetUid,
        'match_invite',
        'دعوت به مسابقه آنلاین',
        `${senderName} تو را به اتاق مسابقه ${roomCode} دعوت کرد!`,
        roomCode,
      );
      res.json({ ok: true });
    });
  }

  function handleWsMessage(
    ws: WebSocket,
    msg: Record<string, unknown>,
    createQuickDuel?: (a: QueuePlayer, b: QueuePlayer) => void,
  ): boolean {
    const type = String(msg.type || '');

    // Random Online Matchmaking
    if (type === 'match:queue') {
      const playerId = sanitizeText(msg.playerId, 64, `p-${Date.now()}`);
      const playerName = sanitizeText(msg.playerName, 24, 'بازیکن');
      const difficulty: Difficulty =
        msg.difficulty === 'easy' || msg.difficulty === 'medium' || msg.difficulty === 'hard'
          ? msg.difficulty
          : 'medium';
      const skinId = sanitizeText(msg.skinId, 32, 'classic');
      const outfitId = sanitizeText(msg.outfitId, 32, 'none');

      // Remove stale or self entries
      for (let i = matchmakingQueue.length - 1; i >= 0; i--) {
        if (matchmakingQueue[i].ws.readyState !== 1 || matchmakingQueue[i].playerId === playerId) {
          matchmakingQueue.splice(i, 1);
        }
      }

      const peerIdx = matchmakingQueue.findIndex((p) => p.difficulty === difficulty);
      if (peerIdx >= 0 && createQuickDuel) {
        const peer = matchmakingQueue.splice(peerIdx, 1)[0];
        createQuickDuel(peer, {
          ws,
          playerId,
          playerName,
          skinId,
          outfitId,
          difficulty,
          queuedAt: Date.now(),
        });
        return true;
      }

      matchmakingQueue.push({
        ws,
        playerId,
        playerName,
        skinId,
        outfitId,
        difficulty,
        queuedAt: Date.now(),
      });
      ws.send(JSON.stringify({ type: 'match:queued', difficulty }));
      return true;
    }

    if (type === 'match:cancel') {
      for (let i = matchmakingQueue.length - 1; i >= 0; i--) {
        if (matchmakingQueue[i].ws === ws) matchmakingQueue.splice(i, 1);
      }
      ws.send(JSON.stringify({ type: 'match:cancelled' }));
      return true;
    }

    // Group Tournament Room (up to 8 players)
    if (type === 'group:create') {
      const playerId = sanitizeText(msg.playerId, 64, `p-${Date.now()}`);
      const name = sanitizeText(msg.playerName, 24, 'بازیکن');
      const difficulty: Difficulty =
        msg.difficulty === 'easy' || msg.difficulty === 'medium' || msg.difficulty === 'hard'
          ? msg.difficulty
          : 'medium';
      const code = `G${crypto.randomInt(1000, 9999)}`;
      const room: GroupRoom = {
        code,
        hostId: playerId,
        status: 'waiting',
        difficulty,
        questions: pickQuestions(difficulty, 7),
        currentIndex: 0,
        questionStartedAt: 0,
        players: [{ id: playerId, name, score: 0, correctCount: 0, answers: {}, ws, connected: true }],
        timer: null,
      };
      groupRooms.set(code, room);
      broadcastGroupRoom(room, 'group:created');
      return true;
    }

    if (type === 'group:join') {
      const code = sanitizeText(msg.code, 10).toUpperCase();
      const room = groupRooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'group:error', message: 'اتاق گروهی پیدا نشد.' }));
        return true;
      }
      const playerId = sanitizeText(msg.playerId, 64, `p-${Date.now()}`);
      const name = sanitizeText(msg.playerName, 24, 'بازیکن');
      const existing = room.players.find((p) => p.id === playerId);
      if (existing) {
        existing.ws = ws;
        existing.connected = true;
        existing.name = name;
        broadcastGroupRoom(room);
        return true;
      }
      if (room.players.length >= MAX_GROUP_PLAYERS) {
        ws.send(JSON.stringify({ type: 'group:error', message: 'ظرفیت اتاق گروهی تکمیل است.' }));
        return true;
      }
      if (room.status !== 'waiting') {
        ws.send(JSON.stringify({ type: 'group:error', message: 'این مسابقه گروهی قبلاً شروع شده است.' }));
        return true;
      }
      room.players.push({ id: playerId, name, score: 0, correctCount: 0, answers: {}, ws, connected: true });
      broadcastGroupRoom(room);
      return true;
    }

    if (type === 'group:start') {
      const code = sanitizeText(msg.code, 10).toUpperCase();
      const playerId = sanitizeText(msg.playerId, 64);
      const room = groupRooms.get(code);
      if (!room || room.hostId !== playerId || room.status !== 'waiting') return true;
      room.status = 'playing';
      room.currentIndex = 0;
      room.questionStartedAt = Date.now();
      broadcastGroupRoom(room, 'group:started');
      room.timer = setTimeout(() => {
        broadcastGroupRoom(room, 'group:state');
        room.timer = setTimeout(() => advanceGroupRoom(room), 2000);
      }, GROUP_QUESTION_MS);
      return true;
    }

    if (type === 'group:answer') {
      const code = sanitizeText(msg.code, 10).toUpperCase();
      const playerId = sanitizeText(msg.playerId, 64);
      const room = groupRooms.get(code);
      if (!room || room.status !== 'playing') return true;
      const qIdx = Number(msg.questionIndex);
      const optIdx = Number(msg.optionIndex);
      if (qIdx !== room.currentIndex || ![0, 1, 2, 3].includes(optIdx)) return true;
      const player = room.players.find((p) => p.id === playerId);
      if (!player || player.answers[qIdx] !== undefined) return true;
      const q = room.questions[qIdx];
      const isCorrect = optIdx === q.correctIndex;
      const elapsed = Math.max(0, Date.now() - room.questionStartedAt);
      const gained = isCorrect ? Math.round(120 + Math.max(0, 1 - elapsed / GROUP_QUESTION_MS) * 80) : 0;
      player.answers[qIdx] = { optionIndex: optIdx, isCorrect, gained };
      if (isCorrect) {
        player.score += gained;
        player.correctCount += 1;
      }
      broadcastGroupRoom(room);
      if (room.players.every((p) => !p.connected || p.answers[qIdx] !== undefined)) {
        if (room.timer) clearTimeout(room.timer);
        room.timer = setTimeout(() => advanceGroupRoom(room), 1800);
      }
      return true;
    }

    return false;
  }

  function handleWsClose(ws: WebSocket) {
    for (let i = matchmakingQueue.length - 1; i >= 0; i--) {
      if (matchmakingQueue[i].ws === ws) matchmakingQueue.splice(i, 1);
    }
    for (const room of groupRooms.values()) {
      for (const p of room.players) {
        if (p.ws === ws) {
          p.connected = false;
          broadcastGroupRoom(room);
        }
      }
    }
  }

  return { registerRoutes, handleWsMessage, handleWsClose };
}
