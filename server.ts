import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApps, getApp, initializeApp as initAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import { WebSocket, WebSocketServer } from 'ws';
import { GENERAL_AND_SCIENCE_QUESTIONS } from './src/data/questions/generalAndScience.ts';
import { GEOGRAPHY_AND_HISTORY_QUESTIONS } from './src/data/questions/geographyAndHistory.ts';
import { MOVIES_AND_GAMES_QUESTIONS } from './src/data/questions/moviesAndGames.ts';
import { RIDDLES_AND_SPORTS_QUESTIONS } from './src/data/questions/riddlesAndSports.ts';
import { createClanSystem } from './server/clans.ts';
import { createPlatformSystem } from './server/platform.ts';
import { FLAG_QUESTIONS } from './src/data/questions/flagQuestions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load projectId and firestoreDatabaseId for IAM-free Firebase ID token verification & public config read
function loadFirebaseConfig(): { projectId: string; firestoreDatabaseId: string } {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) {
      return {
        projectId: process.env.FIREBASE_PROJECT_ID || '',
        firestoreDatabaseId: process.env.FIRESTORE_DATABASE_ID || '(default)',
      };
    }
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    return {
      projectId: raw.projectId || '',
      firestoreDatabaseId: raw.firestoreDatabaseId || '(default)',
    };
  } catch {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID || '',
      firestoreDatabaseId: '(default)',
    };
  }
}

const FIREBASE_CFG = loadFirebaseConfig();
const FIREBASE_PROJECT_ID = FIREBASE_CFG.projectId;
const FIRESTORE_DATABASE_ID = FIREBASE_CFG.firestoreDatabaseId;
const adminApp = getApps().length
  ? getApp()
  : initAdminApp(FIREBASE_PROJECT_ID ? { projectId: FIREBASE_PROJECT_ID } : undefined);
const adminAuth = getAdminAuth(adminApp);

// Exact canonical owner emails configured on server (never trusted from client).
// Both dot variants point to the same Gmail inbox; email_verified == true is ALWAYS required!
const OWNER_EMAIL_SET = new Set<string>(
  [
    'spiderman.200.1080@gmail.com',
    'spiderman.2001080@gmail.com',
    process.env.OWNER_EMAIL || '',
  ]
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'Spiderman.200.1080@gmail.com').trim().toLowerCase();
const SUPPORT_TO_EMAIL = (process.env.SUPPORT_TO_EMAIL || OWNER_EMAIL).trim();

function isOwnerEmailMatch(email: string): boolean {
  const norm = email.trim().toLowerCase();
  if (!norm) return false;
  return OWNER_EMAIL_SET.has(norm);
}

const DATA_DIR = path.resolve(__dirname, 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');
const SUPPORT_REPORTS_FILE = path.join(DATA_DIR, 'support_reports.json');
const COIN_TX_FILE = path.join(DATA_DIR, 'coin_transactions.json');
const COIN_WALLETS_FILE = path.join(DATA_DIR, 'coin_wallets.json');

type CoinPackId = 'pack_500' | 'pack_1200' | 'pack_3000' | 'pack_7000' | 'pack_15000';
type CoinTxStatus = 'pending' | 'verified' | 'failed' | 'owner_grant';

interface ServerCoinPackDef {
  id: CoinPackId;
  title: string;
  coins: number;
}

const SERVER_COIN_PACKS: Record<CoinPackId, ServerCoinPackDef> = {
  pack_500: { id: 'pack_500', title: 'بسته کوچک', coins: 500 },
  pack_1200: { id: 'pack_1200', title: 'بسته متوسط', coins: 1200 },
  pack_3000: { id: 'pack_3000', title: 'بسته بزرگ', coins: 3000 },
  pack_7000: { id: 'pack_7000', title: 'بسته ویژه', coins: 7000 },
  pack_15000: { id: 'pack_15000', title: 'بسته افسانه‌ای', coins: 15000 },
};

interface StoredCoinTx {
  id: string;
  userId: string;
  playerName: string;
  userEmail: string;
  packId: CoinPackId | 'custom_owner';
  packTitle: string;
  coins: number;
  amountToman: number;
  gateway: 'zarinpal' | 'idpay' | 'owner_grant';
  status: CoinTxStatus;
  authority?: string;
  refId?: string;
  claimedInClient: boolean;
  failureReason?: string;
  createdAt: string;
  verifiedAt?: string;
  updatedAt: string;
}

interface StoredCoinWallet {
  userId: string;
  purchasedCoinsTotal: number;
  updatedAt: string;
}

interface LeaderboardEntry {
  playerId: string;
  playerName: string;
  score: number;
  level: number;
  accuracy: number;
  bestStreak: number;
  totalGames: number;
  skinId: string;
  frameId: string;
  isVerifiedOwner?: boolean;
  isVip?: boolean;
  updatedAt: string;
}

type SupportReportStatus = 'new' | 'in_progress' | 'resolved' | 'archived';

interface StoredSupportReport {
  id: string;
  ownerId: string | null;
  playerName: string;
  senderEmail: string;
  category: string;
  subject: string;
  message: string;
  status: SupportReportStatus;
  ownerNote: string;
  ownerReply: string;
  repliedAt: string;
  repliedByName: string;
  userReadReply: boolean;
  emailSent: boolean;
  emailProvider: 'smtp' | 'resend' | 'none';
  emailError: string;
  createdAt: string;
  updatedAt: string;
}

const SERVER_QUESTIONS = [
  ...GENERAL_AND_SCIENCE_QUESTIONS,
  ...GEOGRAPHY_AND_HISTORY_QUESTIONS,
  ...MOVIES_AND_GAMES_QUESTIONS,
  ...RIDDLES_AND_SPORTS_QUESTIONS,
  ...FLAG_QUESTIONS,
];

function readLeaderboard(): LeaderboardEntry[] {
  try {
    if (!fs.existsSync(LEADERBOARD_FILE)) return [];
    const raw = fs.readFileSync(LEADERBOARD_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(entries, null, 2), 'utf8');
  } catch {
    // Ignore write failure in read-only env
  }
}

function readSupportReports(): StoredSupportReport[] {
  try {
    if (!fs.existsSync(SUPPORT_REPORTS_FILE)) return [];
    const raw = fs.readFileSync(SUPPORT_REPORTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSupportReports(reports: StoredSupportReport[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(SUPPORT_REPORTS_FILE, JSON.stringify(reports, null, 2), 'utf8');
  } catch {
    // Ignore write failure in read-only env
  }
}

function readCoinTransactions(): StoredCoinTx[] {
  try {
    if (!fs.existsSync(COIN_TX_FILE)) return [];
    const raw = fs.readFileSync(COIN_TX_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCoinTransactions(txs: StoredCoinTx[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${COIN_TX_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(txs, null, 2), 'utf8');
  fs.renameSync(tmpPath, COIN_TX_FILE);
}

function readCoinWallets(): Record<string, StoredCoinWallet> {
  try {
    if (!fs.existsSync(COIN_WALLETS_FILE)) return {};
    const raw = fs.readFileSync(COIN_WALLETS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeCoinWallets(wallets: Record<string, StoredCoinWallet>): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${COIN_WALLETS_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(wallets, null, 2), 'utf8');
  fs.renameSync(tmpPath, COIN_WALLETS_FILE);
}

function getPaymentGatewayConfig(): {
  configured: boolean;
  provider: 'zarinpal' | 'idpay' | 'none';
  sandbox: boolean;
  zarinpalMerchantId: string;
  idpayApiKey: string;
} {
  const zarinpalMerchantId = (process.env.ZARINPAL_MERCHANT_ID || '').trim();
  const idpayApiKey = (process.env.IDPAY_API_KEY || '').trim();
  if (zarinpalMerchantId) {
    return {
      configured: true,
      provider: 'zarinpal',
      sandbox: (process.env.ZARINPAL_SANDBOX || '').trim().toLowerCase() === 'true',
      zarinpalMerchantId,
      idpayApiKey: '',
    };
  }
  if (idpayApiKey) {
    return {
      configured: true,
      provider: 'idpay',
      sandbox: (process.env.IDPAY_SANDBOX || '').trim().toLowerCase() === 'true',
      zarinpalMerchantId: '',
      idpayApiKey,
    };
  }
  return { configured: false, provider: 'none', sandbox: false, zarinpalMerchantId: '', idpayApiKey: '' };
}

function parseFirestoreNumberField(field: unknown): number | null {
  if (!field || typeof field !== 'object') return null;
  const f = field as { integerValue?: string; doubleValue?: number };
  if (typeof f.doubleValue === 'number' && Number.isFinite(f.doubleValue) && f.doubleValue > 0) {
    return Math.round(f.doubleValue);
  }
  if (typeof f.integerValue === 'string') {
    const n = Number(f.integerValue);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  return null;
}

async function fetchCanonicalCoinPackPrices(): Promise<Record<CoinPackId, number | null>> {
  const prices: Record<CoinPackId, number | null> = {
    pack_500: null,
    pack_1200: null,
    pack_3000: null,
    pack_7000: null,
    pack_15000: null,
  };
  if (!FIREBASE_PROJECT_ID) return prices;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/appConfig/global`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!resp.ok) return prices;
    const json = (await resp.json()) as {
      fields?: { coinPackPrices?: { mapValue?: { fields?: Record<string, unknown> } } };
    };
    const mapFields = json.fields?.coinPackPrices?.mapValue?.fields;
    if (!mapFields) return prices;
    for (const id of Object.keys(SERVER_COIN_PACKS) as CoinPackId[]) {
      const val = parseFirestoreNumberField(mapFields[id]);
      prices[id] = val && val <= 100_000_000 ? val : null;
    }
    return prices;
  } catch {
    return prices;
  }
}

function getSafeCallbackBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(envUrl)) {
    return envUrl;
  }
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const proto = protoHeader === 'https' ? 'https' : 'http';
  const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(hostHeader) ? hostHeader : 'localhost:3000';
  return `${proto}://${safeHost}`;
}

function creditWalletOnce(txs: StoredCoinTx[], txId: string, refId?: string): {
  credited: boolean;
  reason?: string;
  tx?: StoredCoinTx;
} {
  const idx = txs.findIndex((t) => t.id === txId);
  if (idx < 0) return { credited: false, reason: 'not_found' };
  const target = txs[idx];
  if (target.status === 'verified' || target.status === 'owner_grant') {
    return { credited: false, reason: 'already_verified', tx: target };
  }
  if (refId) {
    const duplicateRef = txs.some(
      (other) => other.id !== txId && other.refId && other.refId === refId && (other.status === 'verified' || other.status === 'owner_grant'),
    );
    if (duplicateRef) {
      target.status = 'failed';
      target.failureReason = 'شماره مرجع تراکنش تکراری است.';
      target.updatedAt = new Date().toISOString();
      writeCoinTransactions(txs);
      return { credited: false, reason: 'duplicate_ref', tx: target };
    }
  }
  const nowIso = new Date().toISOString();
  target.status = target.gateway === 'owner_grant' ? 'owner_grant' : 'verified';
  if (refId) target.refId = refId;
  target.verifiedAt = nowIso;
  target.updatedAt = nowIso;
  writeCoinTransactions(txs);

  const wallets = readCoinWallets();
  const prev = wallets[target.userId];
  wallets[target.userId] = {
    userId: target.userId,
    purchasedCoinsTotal: (prev?.purchasedCoinsTotal ?? 0) + target.coins,
    updatedAt: nowIso,
  };
  writeCoinWallets(wallets);
  return { credited: true, tx: target };
}

const verifyingOrders = new Set<string>();
const paymentRateMap = new Map<string, number[]>();
function checkPaymentRateLimit(uidOrIp: string): boolean {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const list = (paymentRateMap.get(uidOrIp) || []).filter((t) => now - t < windowMs);
  if (list.length >= 12) return false;
  list.push(now);
  paymentRateMap.set(uidOrIp, list);
  return true;
}

function sanitizeText(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  matchesOwnerEmail: boolean;
  name: string;
  isOwner: boolean;
}

async function verifyRawIdToken(token: string): Promise<VerifiedCaller | null> {
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').trim().toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    const matchesOwnerEmail = isOwnerEmailMatch(email);
    return {
      uid: decoded.uid,
      email,
      emailVerified,
      matchesOwnerEmail,
      name: typeof decoded.name === 'string' ? decoded.name : '',
      isOwner: Boolean(matchesOwnerEmail && emailVerified),
    };
  } catch {
    return null;
  }
}

async function verifyBearerUser(req: Request): Promise<VerifiedCaller | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return verifyRawIdToken(token);
}

function isEmailDeliveryConfigured(): { configured: boolean; provider: 'smtp' | 'resend' | 'none' } {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
    return { configured: true, provider: 'resend' };
  }
  if (process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

async function sendSupportEmail(report: StoredSupportReport): Promise<{
  configured: boolean;
  sent: boolean;
  provider: 'smtp' | 'resend' | 'none';
  error: string;
}> {
  const cfg = isEmailDeliveryConfigured();
  if (!cfg.configured) {
    return {
      configured: false,
      sent: false,
      provider: 'none',
      error: 'سرویس ایمیل سرور هنوز پیکربندی نشده است.',
    };
  }

  const safeSubject = `[چالش هوش - ${report.category}] ${report.subject}`.slice(0, 140);
  const textBody = [
    `گزارش جدید از بخش پشتیبانی بازی چالش هوش`,
    `کد پیگیری: ${report.id}`,
    `دسته‌بندی: ${report.category}`,
    `موضوع: ${report.subject}`,
    `نام بازیکن: ${report.playerName}`,
    `ایمیل فرستنده: ${report.senderEmail || 'ثبت نشده'}`,
    `شناسه کاربری: ${report.ownerId || 'کاربر مهمان'}`,
    `زمان ثبت: ${report.createdAt}`,
    ``,
    `متن پیام:`,
    report.message,
  ].join('\n');

  const htmlBody = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; background: #1e114d; color: #fff; padding: 20px; border-radius: 16px;">
      <h2 style="color: #fde047; margin-top: 0;">پیام جدید پشتیبانی — چالش هوش</h2>
      <p style="margin: 6px 0;"><strong>کد پیگیری:</strong> ${escapeHtml(report.id)}</p>
      <p style="margin: 6px 0;"><strong>دسته‌بندی:</strong> ${escapeHtml(report.category)}</p>
      <p style="margin: 6px 0;"><strong>موضوع:</strong> ${escapeHtml(report.subject)}</p>
      <p style="margin: 6px 0;"><strong>نام بازیکن:</strong> ${escapeHtml(report.playerName)}</p>
      <p style="margin: 6px 0;"><strong>ایمیل فرستنده:</strong> ${escapeHtml(report.senderEmail || 'ثبت نشده')}</p>
      <p style="margin: 6px 0;"><strong>شناسه کاربری:</strong> ${escapeHtml(report.ownerId || 'کاربر مهمان')}</p>
      <div style="margin-top: 16px; padding: 14px; background: #2e1a6e; border-radius: 12px; white-space: pre-wrap; line-height: 1.7;">
        ${escapeHtml(report.message)}
      </div>
    </div>
  `;

  if (cfg.provider === 'resend') {
    try {
      const fromAddr = (process.env.RESEND_FROM || 'Chalesh Hoosh <onboarding@resend.dev>').trim();
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [SUPPORT_TO_EMAIL],
          reply_to: isValidEmailFormat(report.senderEmail) ? report.senderEmail : undefined,
          subject: safeSubject,
          text: textBody,
          html: htmlBody,
        }),
      });
      if (!resp.ok) {
        const bodyTxt = await resp.text().catch(() => '');
        console.error('Resend email failed:', resp.status, bodyTxt.slice(0, 200));
        return {
          configured: true,
          sent: false,
          provider: 'resend',
          error: 'ارسال ایمیل از طریق Resend انجام نشد.',
        };
      }
      return { configured: true, sent: true, provider: 'resend', error: '' };
    } catch (err) {
      console.error('Resend network error:', err);
      return {
        configured: true,
        sent: false,
        provider: 'resend',
        error: 'خطای ارتباط با سرویس ایمیل Resend.',
      };
    }
  }

  // SMTP via nodemailer (supports Gmail App Password and standard SMTP)
  try {
    const user = process.env.SMTP_USER!.trim();
    const pass = process.env.SMTP_PASS!.trim();
    const host = (
      process.env.SMTP_HOST?.trim() ||
      (user.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '')
    );
    if (!host) {
      return {
        configured: false,
        sent: false,
        provider: 'none',
        error: 'متغیر SMTP_HOST تنظیم نشده است.',
      };
    }
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE.toLowerCase() !== 'false'
      : port === 465;
    const from = (process.env.SMTP_FROM || `"پشتیبانی چالش هوش" <${user}>`).trim();

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: SUPPORT_TO_EMAIL,
      replyTo: isValidEmailFormat(report.senderEmail) ? report.senderEmail : undefined,
      subject: safeSubject,
      text: textBody,
      html: htmlBody,
    });
    return { configured: true, sent: true, provider: 'smtp', error: '' };
  } catch (err) {
    console.error('SMTP send failed:', err instanceof Error ? err.message : String(err));
    return {
      configured: true,
      sent: false,
      provider: 'smtp',
      error: 'ارسال ایمیل از طریق سرور SMTP ناموفق بود.',
    };
  }
}

// Simple per-IP support submission rate limit (8 per 10 minutes)
const supportRateMap = new Map<string, number[]>();
function checkSupportRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const list = (supportRateMap.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= 8) return false;
  list.push(now);
  supportRateMap.set(ip, list);
  return true;
}

// --- Real WebSocket Multiplayer Room Engine ---
interface RoomPlayer {
  id: string;
  name: string;
  skinId: string;
  outfitId: string;
  score: number;
  correctCount: number;
  answers: Record<number, { optionIndex: number; isCorrect: boolean; gained: number }>;
  ws: WebSocket;
  connected: boolean;
}

interface OnlineQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

interface OnlineRoom {
  code: string;
  status: 'waiting' | 'playing' | 'finished';
  difficulty: 'easy' | 'medium' | 'hard';
  questions: OnlineQuestion[];
  currentIndex: number;
  questionStartedAt: number;
  players: RoomPlayer[];
  timer: ReturnType<typeof setTimeout> | null;
  createdAt: number;
}

const rooms = new Map<string, OnlineRoom>();
const QUESTION_DURATION_MS = 16000;
const ROUND_LENGTH = 7;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickOnlineQuestions(difficulty: 'easy' | 'medium' | 'hard'): OnlineQuestion[] {
  let pool = SERVER_QUESTIONS.filter((q) => q.difficulty === difficulty);
  if (pool.length < ROUND_LENGTH) {
    pool = SERVER_QUESTIONS;
  }
  return shuffle(pool).slice(0, ROUND_LENGTH).map((q) => {
    const tagged = q.options.map((text, idx) => ({
      text,
      isCorrect: idx === q.correctIndex,
    }));
    const mixed = shuffle(tagged);
    const correctIndex = mixed.findIndex((t) => t.isCorrect) as 0 | 1 | 2 | 3;
    return {
      id: q.id,
      question: q.question,
      options: [mixed[0].text, mixed[1].text, mixed[2].text, mixed[3].text],
      correctIndex,
      explanation: q.explanation,
    };
  });
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function serializeRoom(room: OnlineRoom, forPlayerId?: string) {
  const currentQ = room.questions[room.currentIndex];
  const bothAnswered =
    room.status === 'playing' &&
    room.players.length === 2 &&
    room.players.every((p) => p.answers[room.currentIndex] !== undefined);

  const reveal = room.status === 'finished' || bothAnswered;

  return {
    code: room.code,
    status: room.status,
    difficulty: room.difficulty,
    totalQuestions: room.questions.length,
    currentIndex: room.currentIndex,
    questionStartedAt: room.questionStartedAt,
    questionDurationMs: QUESTION_DURATION_MS,
    question: currentQ
      ? {
          id: currentQ.id,
          question: currentQ.question,
          options: currentQ.options,
          correctIndex: reveal ? currentQ.correctIndex : null,
          explanation: reveal ? currentQ.explanation : null,
        }
      : null,
    reveal,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      skinId: p.skinId,
      outfitId: p.outfitId,
      score: p.score,
      correctCount: p.correctCount,
      connected: p.connected,
      hasAnsweredCurrent: p.answers[room.currentIndex] !== undefined,
      lastAnswer:
        reveal || p.id === forPlayerId ? p.answers[room.currentIndex] ?? null : null,
    })),
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: OnlineRoom, type = 'room:state'): void {
  for (const p of room.players) {
    sendJson(p.ws, {
      type,
      room: serializeRoom(room, p.id),
    });
  }
}

function clearRoomTimer(room: OnlineRoom): void {
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = null;
  }
}

function scheduleQuestionTimeout(room: OnlineRoom): void {
  clearRoomTimer(room);
  const idx = room.currentIndex;
  room.timer = setTimeout(() => {
    if (room.status !== 'playing' || room.currentIndex !== idx) return;
    // Mark unanswered players as timed out
    for (const p of room.players) {
      if (!p.answers[idx]) {
        p.answers[idx] = { optionIndex: -1, isCorrect: false, gained: 0 };
      }
    }
    broadcastRoom(room);
    room.timer = setTimeout(() => advanceRoom(room), 2200);
  }, QUESTION_DURATION_MS + 350);
}

function advanceRoom(room: OnlineRoom): void {
  clearRoomTimer(room);
  if (room.status !== 'playing') return;

  if (room.currentIndex + 1 >= room.questions.length) {
    room.status = 'finished';
    broadcastRoom(room, 'room:finished');
    return;
  }

  room.currentIndex += 1;
  room.questionStartedAt = Date.now();
  broadcastRoom(room);
  scheduleQuestionTimeout(room);
}

function cleanupOldRooms(): void {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected || room.createdAt < cutoff) {
      clearRoomTimer(room);
      rooms.delete(code);
    }
  }
}

setInterval(cleanupOldRooms, 60_000).unref();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  // Strict allowlist CORS for native Capacitor Android APK origins (never wildcard *)
  const allowedOrigins = new Set<string>([
    'https://localhost',
    'capacitor://localhost',
    'http://localhost',
  ]);
  const envAppUrl = (process.env.APP_URL || '').trim();
  if (envAppUrl) {
    try {
      allowedOrigins.add(new URL(envAppUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  app.use((req: Request, res: Response, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  // Real persisted leaderboard API (no fake players)
  app.get('/api/leaderboard', (_req, res) => {
    const entries = readLeaderboard()
      .sort((a, b) => b.score - a.score || b.level - a.level)
      .slice(0, 50);
    res.json({ entries });
  });

  app.post('/api/leaderboard', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const playerId = sanitizeText(body.playerId, 64, '');
    const playerName = sanitizeText(body.playerName, 24, 'بازیکن');
    const score = Number.isFinite(Number(body.score)) ? Math.max(0, Math.min(1_000_000, Math.floor(Number(body.score)))) : 0;
    const level = Number.isFinite(Number(body.level)) ? Math.max(1, Math.min(999, Math.floor(Number(body.level)))) : 1;
    const accuracy = Number.isFinite(Number(body.accuracy)) ? Math.max(0, Math.min(100, Math.round(Number(body.accuracy)))) : 0;
    const bestStreak = Number.isFinite(Number(body.bestStreak)) ? Math.max(0, Math.min(999, Math.floor(Number(body.bestStreak)))) : 0;
    const totalGames = Number.isFinite(Number(body.totalGames)) ? Math.max(0, Math.min(100_000, Math.floor(Number(body.totalGames)))) : 0;
    const skinId = sanitizeText(body.skinId, 32, 'classic');
    const frameId = sanitizeText(body.frameId, 32, 'default');

    if (!playerId || !/^[a-zA-Z0-9_-]{3,64}$/.test(playerId)) {
      res.status(400).json({ error: 'شناسه بازیکن نامعتبر است.' });
      return;
    }

    // Exclusive blue tick: verified strictly from Firebase ID token on server; NEVER trust request body!
    const caller = await verifyBearerUser(req);
    if (caller && caller.uid !== playerId && !caller.isOwner) {
      res.status(403).json({ error: 'دسترسی غیرمجاز برای تغییر رکورد کاربر دیگر.' });
      return;
    }

    const entries = readLeaderboard();
    const existingIdx = entries.findIndex((e) => e.playerId === playerId);
    const existing = existingIdx >= 0 ? entries[existingIdx] : null;
    if (existing?.isVerifiedOwner && !(caller?.isOwner && caller.uid === playerId)) {
      res.status(403).json({ error: 'به‌روزرسانی رکورد مالک تأییدشده نیازمند ورود حساب مالک است.' });
      return;
    }
    const verifiedOwner = Boolean(
      (caller?.isOwner && caller.uid === playerId) || existing?.isVerifiedOwner,
    );

    const updated: LeaderboardEntry = {
      playerId,
      playerName,
      score: existing ? Math.max(existing.score, score) : score,
      level: existing ? Math.max(existing.level, level) : level,
      accuracy,
      bestStreak: existing ? Math.max(existing.bestStreak, bestStreak) : bestStreak,
      totalGames: existing ? Math.max(existing.totalGames, totalGames) : totalGames,
      skinId,
      frameId,
      isVerifiedOwner: verifiedOwner,
      updatedAt: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      entries[existingIdx] = updated;
    } else {
      entries.push(updated);
    }

    entries.sort((a, b) => b.score - a.score || b.level - a.level);
    const trimmed = entries.slice(0, 100);
    writeLeaderboard(trimmed);

    const rank = trimmed.findIndex((e) => e.playerId === playerId) + 1;
    res.json({ entries: trimmed.slice(0, 50), rank, entry: updated });
  });

  // --- Server-Verified Owner Status ---
  app.get('/api/owner/status', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    const mailCfg = isEmailDeliveryConfigured();
    res.json({
      isAuthenticated: Boolean(caller),
      isOwner: Boolean(caller?.isOwner),
      matchesOwnerEmail: Boolean(caller?.matchesOwnerEmail),
      emailVerified: Boolean(caller?.emailVerified),
      emailConfigured: mailCfg.configured,
      emailProvider: mailCfg.provider,
    });
  });

  // --- VIP Gateway Configuration Status (Honest Server Check) ---
  app.get('/api/vip/config', (_req: Request, res: Response) => {
    const gw = getPaymentGatewayConfig();
    res.json({
      priceToman: 40000,
      monthlyDays: 30,
      gatewayConfigured: gw.configured,
      gatewayName: gw.provider,
    });
  });

  // --- Coin Pack Store Configuration (Server-read Canonical Prices, Zero Secrets) ---
  app.get('/api/payments/coins/config', async (_req: Request, res: Response) => {
    const gw = getPaymentGatewayConfig();
    const prices = await fetchCanonicalCoinPackPrices();
    res.json({
      gatewayConfigured: gw.configured,
      gatewayName: gw.provider,
      sandbox: gw.sandbox,
      packs: (Object.keys(SERVER_COIN_PACKS) as CoinPackId[]).map((id) => ({
        id,
        title: SERVER_COIN_PACKS[id].title,
        coins: SERVER_COIN_PACKS[id].coins,
        priceToman: prices[id],
      })),
    });
  });

  // --- Coin Pack Purchase History (Strict Auth, Own Records or Owner All) ---
  app.get('/api/payments/coins/history', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'برای مشاهده تاریخچه خرید ابتدا وارد حساب کاربری شو.' });
      return;
    }
    const wantAll = req.query.scope === 'all';
    if (wantAll && !caller.isOwner) {
      res.status(403).json({ error: 'دسترسی غیرمجاز! مشاهده همه تراکنش‌ها مخصوص مالک بازی است.' });
      return;
    }
    const all = readCoinTransactions();
    const list = wantAll ? all : all.filter((t) => t.userId === caller.uid);
    res.json({
      transactions: list
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, wantAll ? 200 : 100),
    });
  });

  // --- Server-Verified Wallet & Unclaimed Purchased Coins ---
  app.get('/api/payments/coins/wallet', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'احراز هویت لازم است.' });
      return;
    }
    const wallets = readCoinWallets();
    const txs = readCoinTransactions();
    const unclaimed = txs.filter(
      (t) =>
        t.userId === caller.uid &&
        !t.claimedInClient &&
        (t.status === 'verified' || t.status === 'owner_grant'),
    );
    const unclaimedCoins = unclaimed.reduce((acc, t) => acc + t.coins, 0);
    res.json({
      purchasedCoinsTotal: wallets[caller.uid]?.purchasedCoinsTotal ?? 0,
      unclaimedCoins,
      unclaimedTransactions: unclaimed,
    });
  });

  // --- Mark Verified Coins as Synced into Client Balance (Idempotent) ---
  app.post('/api/payments/coins/ack-claim', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'احراز هویت لازم است.' });
      return;
    }
    const rawIds = Array.isArray(req.body?.txIds) ? req.body.txIds : [];
    const txIds = rawIds
      .filter((x: unknown): x is string => typeof x === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(x))
      .slice(0, 50);
    if (txIds.length === 0) {
      res.json({ ok: true, claimedTxIds: [] });
      return;
    }
    const txs = readCoinTransactions();
    const claimedTxIds: string[] = [];
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const tx of txs) {
      if (
        txIds.includes(tx.id) &&
        tx.userId === caller.uid &&
        (tx.status === 'verified' || tx.status === 'owner_grant')
      ) {
        if (!tx.claimedInClient) {
          tx.claimedInClient = true;
          tx.updatedAt = nowIso;
          changed = true;
        }
        claimedTxIds.push(tx.id);
      }
    }
    if (changed) writeCoinTransactions(txs);
    res.json({ ok: true, claimedTxIds });
  });

  // --- Real Payment Gateway Initiation (Zero Client-Supplied Price/Coins Trust) ---
  app.post('/api/payments/coins/initiate', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'برای خرید بسته سکه ابتدا وارد حساب کاربری خود شو.' });
      return;
    }
    if (!checkPaymentRateLimit(caller.uid)) {
      res.status(429).json({ ok: false, error: 'تعداد درخواست‌های پرداخت زیاد بوده است. لطفاً چند دقیقه دیگر تلاش کن.' });
      return;
    }

    const packId = typeof req.body?.packId === 'string' ? req.body.packId.trim() : '';
    if (!(packId in SERVER_COIN_PACKS)) {
      res.status(400).json({ ok: false, error: 'بسته سکه انتخاب‌شده معتبر نیست.' });
      return;
    }
    const pack = SERVER_COIN_PACKS[packId as CoinPackId];
    const prices = await fetchCanonicalCoinPackPrices();
    const priceToman = prices[pack.id];
    if (!priceToman || priceToman <= 0) {
      res.status(400).json({
        ok: false,
        error: 'قیمت این بسته سکه هنوز توسط مالک بازی تعیین نشده است.',
      });
      return;
    }

    const gw = getPaymentGatewayConfig();
    if (!gw.configured || gw.provider === 'none') {
      res.status(503).json({
        ok: false,
        error:
          'درگاه پرداخت آنلاین هنوز روی سرور پیکربندی نشده است (نیاز به ZARINPAL_MERCHANT_ID یا IDPAY_API_KEY).',
      });
      return;
    }

    const orderId = `COIN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const callbackUrl = `${getSafeCallbackBaseUrl(req)}/api/payments/coins/callback?orderId=${encodeURIComponent(orderId)}`;
    const description = `خرید ${pack.title} (${pack.coins} سکه) در بازی چالش هوش`;
    const nowIso = new Date().toISOString();

    const newTx: StoredCoinTx = {
      id: orderId,
      userId: caller.uid,
      playerName: sanitizeText(caller.name || req.body?.playerName, 24, 'بازیکن'),
      userEmail: caller.email || '',
      packId: pack.id,
      packTitle: pack.title,
      coins: pack.coins,
      amountToman: priceToman,
      gateway: gw.provider,
      status: 'pending',
      claimedInClient: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      if (gw.provider === 'zarinpal') {
        const zpBase = gw.sandbox ? 'https://sandbox.zarinpal.com' : 'https://api.zarinpal.com';
        const zpPayBase = gw.sandbox
          ? 'https://sandbox.zarinpal.com/pg/StartPay/'
          : 'https://www.zarinpal.com/pg/StartPay/';
        const zpResp = await fetch(`${zpBase}/pg/v4/payment/request.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            merchant_id: gw.zarinpalMerchantId,
            amount: priceToman * 10, // Zarinpal v4 expects IRR (Rials)
            currency: 'IRR',
            description,
            callback_url: callbackUrl,
            metadata: {
              order_id: orderId,
              email: caller.email || undefined,
            },
          }),
          signal: AbortSignal.timeout(12000),
        });
        const zpJson = (await zpResp.json().catch(() => ({}))) as {
          data?: { code?: number; authority?: string; message?: string };
        };
        if (!zpResp.ok || zpJson.data?.code !== 100 || !zpJson.data?.authority) {
          res.status(502).json({
            ok: false,
            error: 'ایجاد تراکنش در درگاه زرین‌پال ناموفق بود.',
          });
          return;
        }
        newTx.authority = zpJson.data.authority;
        const txs = readCoinTransactions();
        txs.unshift(newTx);
        writeCoinTransactions(txs.slice(0, 1000));
        res.json({
          ok: true,
          orderId,
          gateway: 'zarinpal',
          paymentUrl: `${zpPayBase}${encodeURIComponent(zpJson.data.authority)}`,
        });
        return;
      }

      // IDPay v1.1
      const idpResp = await fetch('https://api.idpay.ir/v1.1/payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': gw.idpayApiKey,
          'X-SANDBOX': gw.sandbox ? '1' : '0',
        },
        body: JSON.stringify({
          order_id: orderId,
          amount: priceToman * 10, // IDPay expects IRR (Rials)
          name: newTx.playerName,
          mail: caller.email || undefined,
          desc: description,
          callback: callbackUrl,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const idpJson = (await idpResp.json().catch(() => ({}))) as {
        id?: string;
        link?: string;
      };
      if (!idpResp.ok || !idpJson.id || !idpJson.link || !/^https:\/\//.test(idpJson.link)) {
        res.status(502).json({
          ok: false,
          error: 'ایجاد تراکنش در درگاه آیدی‌پی ناموفق بود.',
        });
        return;
      }
      newTx.authority = idpJson.id;
      const txs = readCoinTransactions();
      txs.unshift(newTx);
      writeCoinTransactions(txs.slice(0, 1000));
      res.json({
        ok: true,
        orderId,
        gateway: 'idpay',
        paymentUrl: idpJson.link,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'ارتباط با درگاه پرداخت برقرار نشد. هیچ مبلغی کسر یا سکه‌ای اضافه نشده است.',
      });
    }
  });

  // --- Server-Side Payment Callback & Idempotent Verification ---
  const handlePaymentCallback = async (req: Request, res: Response) => {
    const rawOrderId = String(req.query.orderId || req.body?.order_id || '').trim();
    const orderId = /^[a-zA-Z0-9_-]{6,64}$/.test(rawOrderId) ? rawOrderId : '';
    if (!orderId) {
      res.redirect('/?payment_status=invalid');
      return;
    }

    if (verifyingOrders.has(orderId)) {
      res.redirect(`/?payment_status=pending&orderId=${encodeURIComponent(orderId)}`);
      return;
    }
    verifyingOrders.add(orderId);
    try {
      const txs = readCoinTransactions();
      const idx = txs.findIndex((t) => t.id === orderId);
      if (idx < 0) {
        res.redirect('/?payment_status=not_found');
        return;
      }
      const order = txs[idx];

      // Prevent double-verification / replay attacks
      if (order.status === 'verified' || order.status === 'owner_grant') {
        res.redirect(`/?payment_status=already_verified&orderId=${encodeURIComponent(orderId)}`);
        return;
      }
      if (order.status === 'failed') {
        res.redirect(`/?payment_status=failed&orderId=${encodeURIComponent(orderId)}`);
        return;
      }

      const gw = getPaymentGatewayConfig();
      if (order.gateway === 'zarinpal') {
        const zpStatus = String(req.query.Status || '').trim();
        const authority = String(req.query.Authority || '').trim();
        if (zpStatus !== 'OK' || !authority || authority !== order.authority) {
          order.status = 'failed';
          order.failureReason = 'پرداخت توسط کاربر لغو یا ناموفق بود.';
          order.updatedAt = new Date().toISOString();
          writeCoinTransactions(txs);
          res.redirect(`/?payment_status=failed&orderId=${encodeURIComponent(orderId)}`);
          return;
        }
        const zpBase = gw.sandbox ? 'https://sandbox.zarinpal.com' : 'https://api.zarinpal.com';
        const vResp = await fetch(`${zpBase}/pg/v4/payment/verify.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            merchant_id: gw.zarinpalMerchantId,
            amount: order.amountToman * 10,
            authority,
          }),
          signal: AbortSignal.timeout(12000),
        });
        const vJson = (await vResp.json().catch(() => ({}))) as {
          data?: { code?: number; ref_id?: number | string };
        };
        const code = vJson.data?.code;
        if (vResp.ok && (code === 100 || code === 101)) {
          const refId = String(vJson.data?.ref_id || authority);
          const result = creditWalletOnce(txs, orderId, refId);
          if (result.credited) {
            res.redirect(`/?payment_status=success&orderId=${encodeURIComponent(orderId)}`);
            return;
          }
          res.redirect(`/?payment_status=${result.reason === 'already_verified' ? 'already_verified' : 'failed'}&orderId=${encodeURIComponent(orderId)}`);
          return;
        }
        order.status = 'failed';
        order.failureReason = 'تأیید پرداخت توسط زرین‌پال رد شد.';
        order.updatedAt = new Date().toISOString();
        writeCoinTransactions(txs);
        res.redirect(`/?payment_status=failed&orderId=${encodeURIComponent(orderId)}`);
        return;
      }

      if (order.gateway === 'idpay') {
        const idpStatus = Number(req.body?.status ?? req.query.status ?? 0);
        const idpId = String(req.body?.id ?? req.query.id ?? '').trim();
        if (idpStatus !== 10 || !idpId || idpId !== order.authority) {
          order.status = 'failed';
          order.failureReason = 'پرداخت در آیدی‌پی تأیید نشد.';
          order.updatedAt = new Date().toISOString();
          writeCoinTransactions(txs);
          res.redirect(`/?payment_status=failed&orderId=${encodeURIComponent(orderId)}`);
          return;
        }
        const vResp = await fetch('https://api.idpay.ir/v1.1/payment/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-KEY': gw.idpayApiKey,
            'X-SANDBOX': gw.sandbox ? '1' : '0',
          },
          body: JSON.stringify({ id: idpId, order_id: orderId }),
          signal: AbortSignal.timeout(12000),
        });
        const vJson = (await vResp.json().catch(() => ({}))) as {
          status?: number;
          amount?: number;
          track_id?: string | number;
        };
        const expectedRial = order.amountToman * 10;
        if (
          vResp.ok &&
          (vJson.status === 100 || vJson.status === 101) &&
          Number(vJson.amount) === expectedRial
        ) {
          const refId = String(vJson.track_id || idpId);
          const result = creditWalletOnce(txs, orderId, refId);
          if (result.credited) {
            res.redirect(`/?payment_status=success&orderId=${encodeURIComponent(orderId)}`);
            return;
          }
          res.redirect(`/?payment_status=${result.reason === 'already_verified' ? 'already_verified' : 'failed'}&orderId=${encodeURIComponent(orderId)}`);
          return;
        }
        order.status = 'failed';
        order.failureReason = 'تأیید نهایی آیدی‌پی ناموفق بود.';
        order.updatedAt = new Date().toISOString();
        writeCoinTransactions(txs);
        res.redirect(`/?payment_status=failed&orderId=${encodeURIComponent(orderId)}`);
        return;
      }

      res.redirect(`/?payment_status=failed&orderId=${encodeURIComponent(orderId)}`);
    } catch {
      res.redirect(`/?payment_status=failed&orderId=${encodeURIComponent(orderId)}`);
    } finally {
      verifyingOrders.delete(orderId);
    }
  };

  app.get('/api/payments/coins/callback', (req, res) => {
    void handlePaymentCallback(req, res);
  });
  app.post('/api/payments/coins/callback', (req, res) => {
    void handlePaymentCallback(req, res);
  });

  // --- Owner-Only Free Coin Grant (Any Amount, Recorded as owner_grant) ---
  app.post('/api/owner/coins/grant', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'احراز هویت لازم است.' });
      return;
    }
    if (!caller.isOwner) {
      res.status(403).json({ ok: false, error: 'دسترسی غیرمجاز! فقط مالک اصلی بازی مجاز به دریافت رایگان سکه است.' });
      return;
    }
    const rawPackId = typeof req.body?.packId === 'string' ? req.body.packId.trim() : '';
    const isValidPack = rawPackId in SERVER_COIN_PACKS;
    const rawAmount = isValidPack
      ? SERVER_COIN_PACKS[rawPackId as CoinPackId].coins
      : Number(req.body?.coins);
    if (!Number.isFinite(rawAmount) || Math.floor(rawAmount) < 1 || Math.floor(rawAmount) > 1_000_000) {
      res.status(400).json({ ok: false, error: 'تعداد سکه باید عددی بین ۱ تا ۱٬۰۰۰٬۰۰۰ باشد.' });
      return;
    }
    const coins = Math.floor(rawAmount);
    const nowIso = new Date().toISOString();
    const txId = `OWN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const tx: StoredCoinTx = {
      id: txId,
      userId: caller.uid,
      playerName: sanitizeText(caller.name || req.body?.playerName, 24, 'مالک بازی'),
      userEmail: caller.email,
      packId: isValidPack ? (rawPackId as CoinPackId) : 'custom_owner',
      packTitle: isValidPack ? SERVER_COIN_PACKS[rawPackId as CoinPackId].title : 'دریافت اختصاصی مالک',
      coins,
      amountToman: 0,
      gateway: 'owner_grant',
      status: 'owner_grant',
      refId: txId,
      claimedInClient: true,
      createdAt: nowIso,
      verifiedAt: nowIso,
      updatedAt: nowIso,
    };
    const txs = readCoinTransactions();
    txs.unshift(tx);
    writeCoinTransactions(txs.slice(0, 1000));

    const wallets = readCoinWallets();
    wallets[caller.uid] = {
      userId: caller.uid,
      purchasedCoinsTotal: (wallets[caller.uid]?.purchasedCoinsTotal ?? 0) + coins,
      updatedAt: nowIso,
    };
    writeCoinWallets(wallets);

    res.status(201).json({ ok: true, transaction: tx });
  });

  // --- Support Form Submission (Persisted + Real Email Dispatch) ---
  app.post('/api/support', async (req: Request, res: Response) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    if (!checkSupportRateLimit(ip)) {
      res.status(429).json({
        ok: false,
        error: 'تعداد پیام‌های ارسالی زیاد بوده است. لطفاً چند دقیقه دیگر دوباره تلاش کن.',
      });
      return;
    }

    const body = req.body ?? {};
    const category = sanitizeText(body.category, 60, 'پیام عمومی');
    const subject = sanitizeText(body.subject, 120, '');
    const message = sanitizeText(body.message, 2000, '');
    const playerName = sanitizeText(body.playerName, 24, 'بازیکن');
    const rawSenderEmail = sanitizeText(body.senderEmail, 180, '');

    if (subject.length < 2) {
      res.status(400).json({ ok: false, error: 'لطفاً موضوع پیام را وارد کن.' });
      return;
    }
    if (message.length < 5) {
      res.status(400).json({ ok: false, error: 'متن پیام باید حداقل ۵ کاراکتر باشد.' });
      return;
    }
    if (rawSenderEmail && !isValidEmailFormat(rawSenderEmail)) {
      res.status(400).json({ ok: false, error: 'نشانی ایمیل واردشده معتبر نیست.' });
      return;
    }

    const caller = await verifyBearerUser(req);
    const nowIso = new Date().toISOString();
    const rawRequestedId = typeof body.reportId === 'string' ? body.reportId.trim() : '';
    const id = /^[a-zA-Z0-9_-]{4,64}$/.test(rawRequestedId)
      ? rawRequestedId
      : `SUP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const report: StoredSupportReport = {
      id,
      ownerId: caller?.uid ?? null,
      playerName: caller?.name ? sanitizeText(caller.name, 24, playerName) : playerName,
      senderEmail: caller?.email || rawSenderEmail,
      category,
      subject,
      message,
      status: 'new',
      ownerNote: '',
      ownerReply: '',
      repliedAt: '',
      repliedByName: '',
      userReadReply: true,
      emailSent: false,
      emailProvider: 'none',
      emailError: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const emailResult = await sendSupportEmail(report);
    report.emailSent = emailResult.sent;
    report.emailProvider = emailResult.provider;
    report.emailError = emailResult.error;

    const existing = readSupportReports().filter((r) => r.id !== report.id);
    existing.unshift(report);
    writeSupportReports(existing.slice(0, 500));

    res.status(201).json({
      ok: true,
      id: report.id,
      saved: true,
      emailSent: emailResult.sent,
      emailConfigured: emailResult.configured,
      emailProvider: emailResult.provider,
      emailError: emailResult.error || undefined,
      message: emailResult.sent
        ? 'پیامت با موفقیت ثبت شد و ایمیل آن برای تیم پشتیبانی ارسال گردید.'
        : emailResult.configured
          ? 'پیامت با موفقیت در پنل پشتیبانی مالک ذخیره شد، اما در ارسال ایمیل خطایی رخ داد.'
          : 'پیامت با موفقیت ثبت شد و در پنل مدیریت مالک قابل مشاهده است. برای ارسال خودکار ایمیل، تنظیمات SMTP یا Resend را در سرور فعال کنید.',
    });
  });

  // --- Protected Owner Management Endpoints (Strict Firebase ID Token Check) ---
  app.get('/api/owner/reports', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'برای دسترسی به پنل مدیریت ابتدا وارد حساب کاربری شو.' });
      return;
    }
    if (!caller.isOwner) {
      res.status(403).json({ error: 'دسترسی غیرمجاز! این بخش فقط مخصوص مالک اصلی بازی است.' });
      return;
    }

    const reports = readSupportReports();
    const mailCfg = isEmailDeliveryConfigured();
    res.json({
      reports,
      stats: {
        total: reports.length,
        newCount: reports.filter((r) => r.status === 'new').length,
        inProgressCount: reports.filter((r) => r.status === 'in_progress').length,
        resolvedCount: reports.filter((r) => r.status === 'resolved').length,
        archivedCount: reports.filter((r) => r.status === 'archived').length,
        emailSentCount: reports.filter((r) => r.emailSent).length,
      },
      emailConfigured: mailCfg.configured,
      emailProvider: mailCfg.provider,
    });
  });

  app.patch('/api/owner/reports/:id', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'احراز هویت لازم است.' });
      return;
    }
    if (!caller.isOwner) {
      res.status(403).json({ error: 'دسترسی غیرمجاز! فقط مالک بازی مجاز به تغییر گزارش‌ها است.' });
      return;
    }

    const reportId = sanitizeText(req.params.id, 64, '');
    const body = req.body ?? {};
    const reports = readSupportReports();
    const idx = reports.findIndex((r) => r.id === reportId);
    if (idx < 0) {
      res.status(404).json({ error: 'گزارش موردنظر پیدا نشد.' });
      return;
    }

    const allowedStatuses: SupportReportStatus[] = ['new', 'in_progress', 'resolved', 'archived'];
    if (typeof body.status === 'string' && allowedStatuses.includes(body.status as SupportReportStatus)) {
      reports[idx].status = body.status as SupportReportStatus;
    }
    if (typeof body.ownerNote === 'string') {
      reports[idx].ownerNote = body.ownerNote.trim().slice(0, 1000);
    }
    if (typeof body.ownerReply === 'string') {
      const nextReply = body.ownerReply.trim().slice(0, 2000);
      reports[idx].ownerReply = nextReply;
      if (nextReply) {
        reports[idx].repliedAt = typeof body.repliedAt === 'string' ? body.repliedAt.slice(0, 40) : new Date().toISOString();
        reports[idx].repliedByName = sanitizeText(body.repliedByName, 24, 'مالک بازی');
        reports[idx].userReadReply = false;
      }
    }
    reports[idx].updatedAt = new Date().toISOString();
    writeSupportReports(reports);
    res.json({ ok: true, report: reports[idx] });
  });

  app.delete('/api/owner/reports/:id', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'احراز هویت لازم است.' });
      return;
    }
    if (!caller.isOwner) {
      res.status(403).json({ error: 'دسترسی غیرمجاز! فقط مالک بازی مجاز به حذف گزارش‌ها است.' });
      return;
    }

    const reportId = sanitizeText(req.params.id, 64, '');
    const reports = readSupportReports();
    const next = reports.filter((r) => r.id !== reportId);
    if (next.length === reports.length) {
      res.status(404).json({ error: 'گزارش موردنظر پیدا نشد.' });
      return;
    }
    writeSupportReports(next);
    res.json({ ok: true });
  });

  const clanSystem = createClanSystem({
    dataDir: DATA_DIR,
    verifyBearerUser,
    verifyIdToken: verifyRawIdToken,
  });
  clanSystem.registerRoutes(app);

  const platformSystem = createPlatformSystem({
    dataDir: DATA_DIR,
    verifyBearerUser,
    allStaticQuestions: SERVER_QUESTIONS,
  });
  platformSystem.registerRoutes(app);

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const socketRoomBindings = new WeakMap<WebSocket, { code: string; playerId: string }>();

  wss.on('connection', (ws) => {
    let joinedRoomCode: string | null = null;
    let joinedPlayerId: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type.startsWith('clan:')) {
        void clanSystem.handleWsMessage(ws, msg);
        return;
      }

      if (type.startsWith('match:') || type.startsWith('group:')) {
        const handled = platformSystem.handleWsMessage(ws, msg, (a, b) => {
          const code = generateRoomCode();
          const room: OnlineRoom = {
            code,
            status: 'playing',
            difficulty: a.difficulty,
            questions: pickOnlineQuestions(a.difficulty),
            currentIndex: 0,
            questionStartedAt: Date.now(),
            players: [
              {
                id: a.playerId,
                name: a.playerName,
                skinId: a.skinId,
                outfitId: a.outfitId,
                score: 0,
                correctCount: 0,
                answers: {},
                ws: a.ws,
                connected: true,
              },
              {
                id: b.playerId,
                name: b.playerName,
                skinId: b.skinId,
                outfitId: b.outfitId,
                score: 0,
                correctCount: 0,
                answers: {},
                ws: b.ws,
                connected: true,
              },
            ],
            timer: null,
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          socketRoomBindings.set(a.ws, { code, playerId: a.playerId });
          socketRoomBindings.set(b.ws, { code, playerId: b.playerId });
          joinedRoomCode = code;
          joinedPlayerId = b.playerId;
          broadcastRoom(room, 'room:started');
          scheduleQuestionTimeout(room);
        });
        if (handled) return;
      }

      if (type === 'room:create') {
        const playerId = sanitizeText(msg.playerId, 64, `p-${Date.now()}`);
        const name = sanitizeText(msg.playerName, 20, 'بازیکن');
        const skinId = sanitizeText(msg.skinId, 32, 'classic');
        const outfitId = sanitizeText(msg.outfitId, 32, 'none');
        const difficulty =
          msg.difficulty === 'easy' || msg.difficulty === 'medium' || msg.difficulty === 'hard'
            ? msg.difficulty
            : 'medium';

        const code = generateRoomCode();
        const room: OnlineRoom = {
          code,
          status: 'waiting',
          difficulty,
          questions: pickOnlineQuestions(difficulty),
          currentIndex: 0,
          questionStartedAt: 0,
          players: [
            {
              id: playerId,
              name,
              skinId,
              outfitId,
              score: 0,
              correctCount: 0,
              answers: {},
              ws,
              connected: true,
            },
          ],
          timer: null,
          createdAt: Date.now(),
        };

        rooms.set(code, room);
        joinedRoomCode = code;
        joinedPlayerId = playerId;

        sendJson(ws, { type: 'room:created', room: serializeRoom(room, playerId) });
        return;
      }

      if (type === 'room:join') {
        const code = sanitizeText(msg.code, 6, '').replace(/[^\d۰-۹]/g, '').replace(/[۰-۹]/g, (d) =>
          String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)),
        );
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: 'اتاقی با این کد پیدا نشد.' });
          return;
        }
        const playerId = sanitizeText(msg.playerId, 64, `p-${Date.now()}`);
        const name = sanitizeText(msg.playerName, 20, 'بازیکن');
        const skinId = sanitizeText(msg.skinId, 32, 'classic');
        const outfitId = sanitizeText(msg.outfitId, 32, 'none');

        const existingPlayer = room.players.find((p) => p.id === playerId);
        if (existingPlayer) {
          existingPlayer.ws = ws;
          existingPlayer.connected = true;
          existingPlayer.name = name;
          joinedRoomCode = code;
          joinedPlayerId = playerId;
          broadcastRoom(room);
          return;
        }

        if (room.players.length >= 2) {
          sendJson(ws, { type: 'room:error', message: 'این اتاق تکمیل شده است.' });
          return;
        }

        room.players.push({
          id: playerId,
          name,
          skinId,
          outfitId,
          score: 0,
          correctCount: 0,
          answers: {},
          ws,
          connected: true,
        });
        joinedRoomCode = code;
        joinedPlayerId = playerId;

        // Start match immediately when both real players are present!
        room.status = 'playing';
        room.currentIndex = 0;
        room.questionStartedAt = Date.now();
        broadcastRoom(room, 'room:started');
        scheduleQuestionTimeout(room);
        return;
      }

      if (type === 'room:answer') {
        const bound = socketRoomBindings.get(ws) || (joinedRoomCode && joinedPlayerId ? { code: joinedRoomCode, playerId: joinedPlayerId } : null);
        if (!bound) return;
        const room = rooms.get(bound.code);
        if (!room || room.status !== 'playing') return;

        const qIdx = Number(msg.questionIndex);
        const optIdx = Number(msg.optionIndex);
        if (qIdx !== room.currentIndex || ![0, 1, 2, 3].includes(optIdx)) return;

        const player = room.players.find((p) => p.id === bound.playerId);
        if (!player || player.answers[qIdx] !== undefined) return;

        const question = room.questions[qIdx];
        const isCorrect = optIdx === question.correctIndex;
        const elapsed = Math.max(0, Date.now() - room.questionStartedAt);
        const speedRatio = Math.max(0, 1 - elapsed / QUESTION_DURATION_MS);
        const gained = isCorrect ? Math.round(120 + speedRatio * 80) : 0;

        player.answers[qIdx] = { optionIndex: optIdx, isCorrect, gained };
        if (isCorrect) {
          player.score += gained;
          player.correctCount += 1;
        }

        const bothAnswered =
          room.players.length === 2 &&
          room.players.every((p) => p.answers[qIdx] !== undefined);

        broadcastRoom(room);

        if (bothAnswered) {
          clearRoomTimer(room);
          room.timer = setTimeout(() => advanceRoom(room), 2000);
        }
        return;
      }

      if (type === 'room:leave' && joinedRoomCode && joinedPlayerId) {
        const room = rooms.get(joinedRoomCode);
        if (room) {
          const p = room.players.find((pl) => pl.id === joinedPlayerId);
          if (p) p.connected = false;
          broadcastRoom(room);
        }
        joinedRoomCode = null;
        joinedPlayerId = null;
      }
    });

    ws.on('close', () => {
      clanSystem.handleWsClose(ws);
      platformSystem.handleWsClose(ws);
      if (!joinedRoomCode || !joinedPlayerId) return;
      const room = rooms.get(joinedRoomCode);
      if (!room) return;
      const p = room.players.find((pl) => pl.id === joinedPlayerId);
      if (p) {
        p.connected = false;
        broadcastRoom(room);
      }
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Chalesh Hoosh server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
